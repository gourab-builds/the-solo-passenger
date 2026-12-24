import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const load=path=>fs.readFileSync(new URL('../'+path,import.meta.url),'utf8');
const script=load('dist/floating-glass.js');
function fixture(){
  const doc={},win={},mqEvents={},queue=new Map();
  let id=0,time=100,rectReads=0;
  const media={matches:true,addEventListener(n,fn){mqEvents[n]=fn}};
  const make=()=>{
    const flags=new Set(),attrs=new Map(),changes=[];
    const card={nodeType:1,isConnected:true,
      classList:{add(v){if(!flags.has(v))changes.push('add:'+v);flags.add(v)},remove(v){if(flags.has(v))changes.push('remove:'+v);flags.delete(v)}},
      style:{setProperty(k,v){attrs.set(k,v)}}};
    const shell={nodeType:1,isConnected:true,contains(n){return n===shell||n?.shell===shell},
      querySelector(sel){assert.equal(sel,'.social-card');return card},
      getBoundingClientRect(){rectReads++;return {left:10,top:20,width:320,height:460}}};
    const body={nodeType:1,shell,closest(sel){assert.equal(sel,'.social-card-hit');return shell}};
    const button={nodeType:1,shell,closest(sel){assert.equal(sel,'.social-card-hit');return shell}};
    return {shell,body,button,card,flags,attrs,changes};
  };
  const cards=[make(),make(),make()];
  vm.runInNewContext(script,{
    matchMedia:()=>media,document:{addEventListener(n,fn){doc[n]=fn}},
    window:{addEventListener(n,fn){win[n]=fn}},
    requestAnimationFrame(fn){queue.set(++id,fn);return id},cancelAnimationFrame(k){queue.delete(k);}
  });
  const move=(target,x=160,y=100,pointerType='mouse')=>doc.pointermove({target,clientX:x,clientY:y,pointerType});
  const tick=()=>{const tasks=[...queue];queue.clear();time+=16.67;for(const [,fn] of tasks)fn(time)};
  const settle=()=>{for(let i=0;i<100 && queue.size;i++)tick();assert.equal(queue.size,0,'stationary pointer must not leave a running animation loop')};
  return {cards,doc,win,media,mqEvents,queue,move,tick,settle,rectReads:()=>rectReads};
}

test('all 3 social cards keep a single lift when the pointer moves body → CTA → stationary → body',()=>{
  const f=fixture();
  for(const c of f.cards){
    f.move(c.body);
    assert(c.flags.has('is-floating'));
    f.doc.pointerout({relatedTarget:c.button});
    f.move(c.button,255,415);
    assert(c.flags.has('is-floating'));
    const reads=f.rectReads();
    f.settle();
    assert.equal(f.rectReads(),reads,'animation frames must not remeasure moving card geometry');
    assert(c.flags.has('is-floating'));
    assert.deepEqual(c.changes,['add:is-floating'],'nested CTA must not trigger a second lift/reset');
    f.doc.pointerout({relatedTarget:c.body});
    f.move(c.body,210,100);
    f.settle();
    assert.deepEqual(c.changes,['add:is-floating']);
    f.doc.pointerout({relatedTarget:null});
    assert.deepEqual(c.changes,['add:is-floating','remove:is-floating']);
  }
});

test('switching cards and touch/reduced motion clear hover safely',()=>{
  const f=fixture(),[a,b]=f.cards;
  f.move(a.body);f.move(b.body);
  assert(!a.flags.has('is-floating'));assert(b.flags.has('is-floating'));
  f.move(b.button,50,60,'touch');assert(!b.flags.has('is-floating'));
  f.move(a.body);f.media.matches=false;f.mqEvents.change();
  assert(!a.flags.has('is-floating'));assert.equal(f.queue.size,0);
  f.move(b.body);assert(!b.flags.has('is-floating'));
});

test('social markup supplies fixed hit areas without replacing functional channel links',()=>{
  const ctx=vm.createContext({URL,document:{addEventListener(){}},data:{socials:{}},window:{ATLAS_CONFIG:{licensedArtwork:false}},E:s=>String(s??'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/"/g,'&quot;')});
  vm.runInContext(load('dist/social.js'),ctx);
  const html=vm.runInContext('socialSection()',ctx);
  assert.equal((html.match(/class="social-card-hit social-card-hit-/g)||[]).length,3);
  assert.equal((html.match(/<\/article><\/div>/g)||[]).length,3);
  assert.match(html,/href="https:\/\/x\.com\/GourabAlive"[^>]*>Open X profile<\/a>/);
  assert.match(html,/href="https:\/\/www\.instagram\.com\/gourab_alive\/"[^>]*>Open Instagram<\/a>/);
  assert.match(html,/href="https:\/\/www\.youtube\.com\/@thesolopassengervlogs"[^>]*>Open YouTube<\/a>/);
  const css=load('dist/floating-glass.css');
  assert.match(css,/\.social-card-hit\s*\{\s*padding:30px 20px 12px;/);
  assert.match(css,/perspective\(1600px\) translate3d\(0,var\(--glass-lift\),0\)/);
  assert.match(css,/rotateX\(var\(--glass-rx\)\) rotateY\(var\(--glass-ry\)\)/);
  assert.doesNotMatch(css+script,/is-control-hover/);
});


test('pointer-responsive tilt changes continuously with real angles, including over every CTA, and rests exactly when held',()=>{
  const f=fixture(),num=(c,k)=>parseFloat(c.attrs.get(k));
  for(const c of f.cards){
    f.move(c.body,32,52); f.tick(); f.settle();
    const startRx=num(c,'--glass-rx'),startRy=num(c,'--glass-ry');
    assert(startRx>6 && startRy<-6,'upper left must tilt upward and left');
    assert.equal(num(c,'--glass-lift'),-9);
    assert(num(c,'--glass-scale')>1.02);
    f.doc.pointerout({relatedTarget:c.button});f.move(c.button,300,450);
    f.tick();
    const stepRx=num(c,'--glass-rx'),stepRy=num(c,'--glass-ry');
    assert(stepRx<startRx && stepRx>0,'rotation should ease, not snap');
    assert(stepRy>startRy && stepRy<0,'horizontal rotation should ease too');
    f.settle();
    const endRx=num(c,'--glass-rx'),endRy=num(c,'--glass-ry');
    assert(endRx<-5 && endRy>5,'lower right CTA must retain genuine tilt');
    assert(c.flags.has('is-floating'));
    assert.equal(num(c,'--glass-lift'),-9);
    assert.deepEqual(c.changes,['add:is-floating']);
    for(let i=0;i<8;i++)f.move(c.button,300,450);
    assert.equal(f.queue.size,0,'same stationary coordinates must not start new frames');
    assert.equal(num(c,'--glass-rx'),endRx);assert.equal(num(c,'--glass-ry'),endRy);
    f.doc.pointerout({relatedTarget:c.body});f.move(c.body,160,100);f.settle();
    assert.deepEqual(c.changes,['add:is-floating']);
    f.doc.pointerout({relatedTarget:null});f.settle();
    assert.equal(num(c,'--glass-rx'),0);assert.equal(num(c,'--glass-ry'),0);
    assert.equal(num(c,'--glass-lift'),0);assert.equal(num(c,'--glass-scale'),1);
  }
});
