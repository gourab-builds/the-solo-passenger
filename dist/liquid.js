/* Compositor-first liquid glass: a responsive lens that stays attached to the pointer.
   Animate transforms rather than layout width; commit expensive view changes only
   after the selection has visibly landed. */
(() => {
 'use strict';
 const nav=document.getElementById('liquid-nav');if(!nav)return;
 const buttons=[...nav.querySelectorAll('button[data-nav]')];
 const lens=document.createElement('span');lens.className='liquid-lens';lens.setAttribute('aria-hidden','true');nav.prepend(lens);
 for(const button of buttons){const label=document.createElement('span');label.className='liquid-label';label.textContent=button.textContent;button.replaceChildren(label)}
 const reduced=matchMedia('(prefers-reduced-motion: reduce)');
 const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
 let W=100;
 let metrics=[],active='atlas',visible=true,gesture=null,raf=0,prev=0,commitTimer=0,pending=null,suppressUntil=0,initialized=false;
 let s={x:0,w:W,y:1,vx:0,vw:0,vy:0},t={x:0,w:W,y:1};
 const byId=id=>metrics.find(m=>m.id===id);
 const current=()=>byId(active)||metrics[0];
 const nearest=x=>metrics.reduce((a,b)=>Math.abs(b.c-x)<Math.abs(a.c-x)?b:a,metrics[0]);
 function measure(){
  metrics=buttons.map(b=>({id:b.dataset.nav,l:b.offsetLeft,r:b.offsetLeft+b.offsetWidth,c:b.offsetLeft+b.offsetWidth/2,w:b.offsetWidth,h:b.offsetHeight,y:b.offsetTop}));
  if(!metrics.every(m=>m.w>0))return;
  const m=current(),base=Math.max(1,Math.round(metrics.reduce((a,b)=>a+b.w,0)/metrics.length)),resized=base!==W;
  W=base;lens.style.width=W+'px';lens.style.height=m.h+'px';lens.style.top=m.y+'px';
  if(!initialized||resized&&!gesture){initialized=true;s.x=t.x=m.c;s.w=t.w=m.w;s.y=t.y=1;s.vx=s.vw=s.vy=0;paint()}
  else if(!gesture){t.x=m.c;t.w=m.w;wake()}
 }
 function paint(){
  lens.style.transform='translate3d('+(s.x-W/2).toFixed(2)+'px,0,0) scale3d('+Math.max(.7,s.w/W).toFixed(4)+','+s.y.toFixed(4)+',1)';
  lens.style.opacity=visible?'1':'0';
  for(let i=0;i<buttons.length;i++){
   const m=metrics[i],b=buttons[i],proximity=visible?clamp(1-Math.abs(m.c-s.x)/(m.w*.55+s.w*.4),0,1):0;
   const scale=1+(reduced.matches?0:(gesture?.dragged ? .08 : .035))*Math.pow(proximity,2);
   const opacity=.74+.26*Math.pow(proximity,1.4);
   const label=b.firstElementChild;
   label.style.transform='scale('+scale.toFixed(3)+')';
   label.style.opacity=opacity.toFixed(3);
  }
 }
 // Exact critically damped spring integration, independent of refresh rate.
 function spring(pos,vel,goal,f,dt){
  const e=pos-goal,k=vel+f*e,decay=Math.exp(-f*dt);
  return [goal+(e+k*dt)*decay,(vel-f*k*dt)*decay];
 }
 function wake(){
  if(reduced.matches){s.x=t.x;s.w=t.w;s.y=t.y;s.vx=s.vw=s.vy=0;paint();return}
  if(!raf){prev=0;raf=requestAnimationFrame(step)}
 }
 function widthAt(x){
  if(x<=metrics[0].c)return metrics[0].w;
  for(let i=1;i<metrics.length;i++){
   const a=metrics[i-1],b=metrics[i];if(x<=b.c){const p=(x-a.c)/(b.c-a.c);return a.w+(b.w-a.w)*p}
  }
  return metrics.at(-1).w;
 }
 function step(now){
  raf=0;const dt=prev?clamp((now-prev)/1000,.001,.055):.0167;prev=now;
  if(gesture?.dragged){
   const speed=gesture.velocity*Math.exp(-Math.max(0,performance.now()-gesture.lastTime)/95);
   const base=widthAt(gesture.c);
   t.x=gesture.c+clamp(speed*5,-7,7);
   t.w=base+Math.min(base*.15,5+clamp(Math.abs(speed)*12,0,15));
   t.y=1.07;
  }
  const f=gesture?.dragged?49:28;
  [s.x,s.vx]=spring(s.x,s.vx,t.x,f,dt);
  [s.w,s.vw]=spring(s.w,s.vw,t.w,gesture?.dragged?31:24,dt);
  [s.y,s.vy]=spring(s.y,s.vy,t.y,23,dt);
  paint();
  if(Math.abs(s.x-t.x)+Math.abs(s.w-t.w)+Math.abs(s.y-t.y)*30>.13||Math.abs(s.vx)+Math.abs(s.vw)+Math.abs(s.vy)*25>1||gesture?.dragged)raf=requestAnimationFrame(step);
  else{s.x=t.x;s.w=t.w;s.y=t.y;s.vx=s.vw=s.vy=0;paint()}
 }
 function selectVisual(id){
  active=id;visible=!!byId(id);
  buttons.forEach(b=>{b.classList.toggle('active',b.dataset.nav===id);if(b.dataset.nav===id)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current')});
  const m=byId(id);if(m&&!gesture){t.x=m.c;t.w=m.w;t.y=1;wake()}else if(!gesture)wake();
 }
 function cancelCommit(){clearTimeout(commitTimer);pending=null;delete nav.dataset.settling;}
 function selectView(id){if(pending&&id!==pending)cancelCommit();selectVisual(id);}
 window.syncLiquidNav=selectView;
 function requestView(id,focus=false){
  if(!byId(id))return;
  cancelCommit();selectVisual(id);
  if(focus)buttons.find(b=>b.dataset.nav===id)?.focus({preventScroll:true});
  if(reduced.matches){navigate(id);return}
  if(typeof currentView!=='undefined'&&id===currentView){window.scrollTo({top:0,behavior:'instant'});return}
  pending=id;nav.dataset.settling='true';
  // Committing after the first 155ms of compositor animation avoids freezing the lens
  // during the expensive atlas rebuild. Rapid retargeting cancels the old commit.
  commitTimer=setTimeout(()=>{if(pending===id){pending=null;delete nav.dataset.settling;navigate(id)}},155);
 }
 function xOf(e,g){return e.clientX-g.left}
 // Choose from signed travel since the gesture started, not the cursor's final
 // alignment with the centre of a tab. This makes quick off-centre flicks reliable.
 function swipeDestination(g,x,y,now){
  const delta=x-g.x, distance=Math.abs(delta), vertical=Math.abs(y-g.y);
  const horizontal=(g.dragged||distance>7)&&distance>=vertical*.60;
  if(!horizontal)return byId(g.tapped)||metrics[g.anchorIndex];
  const dir=delta>=0?1:-1,start=clamp(g.anchorIndex,0,metrics.length-1);
  let index=start,next=index+dir;
  if(next<0||next>=metrics.length)return metrics[start];
  const gap=Math.abs(metrics[next].c-metrics[start].c);
  const elapsed=Math.max(16,now-g.started);
  const recent=now-g.lastTime<160;
  const speed=Math.max(distance/elapsed,recent?Math.abs(g.velocity):0);
  const threshold=clamp(gap*(speed>.42 ? .10 : .18),8,19);
  const excursion=dir>0?g.maxRight:-g.maxLeft;
  const intentional=distance>=threshold||(g.dragged&&distance>=8&&excursion>=threshold*1.25);
  if(!intentional)return metrics[start];
  index=next;
  // A long deliberate swipe can traverse two tabs; a short flick always advances one.
  const beyond=index+dir;
  if(beyond>=0&&beyond<metrics.length){
    const secondGap=Math.abs(metrics[beyond].c-metrics[index].c);
    if(distance>=gap+secondGap*.40)index=beyond;
  }
  return metrics[index];
 }
 function release(e,cancelled=false){
  if(!gesture||e.pointerId!==gesture.id)return;
  const g=gesture,now=performance.now();
  const x=Number.isFinite(e.clientX)?xOf(e,g):g.lastX,y=Number.isFinite(e.clientY)?e.clientY:g.lastY;
  const total=Math.abs(x-g.x),isHorizontal=g.dragged||total>7&&total>=Math.abs(y-g.y)*.75;
  gesture=null;delete nav.dataset.grabbing;
  if(nav.hasPointerCapture(e.pointerId))nav.releasePointerCapture(e.pointerId);
  suppressUntil=now+420;
  // A cancelled vertical scroll should never change the page. If a browser
  // interrupts an established horizontal drag, latch the intended neighbour.
  if(cancelled&&!isHorizontal){selectVisual(typeof currentView!=='undefined'?currentView:active);return}
  const dest=isHorizontal?swipeDestination(g,x,y,now):byId(g.tapped)||nearest(x);
  if(dest)requestView(dest.id,isHorizontal&&e.pointerType!=='touch');
 }
 nav.addEventListener('pointerdown',e=>{
  if(e.button!==0||!e.isPrimary||gesture||!metrics.length)return;
  if(pending)cancelCommit();
  const left=nav.getBoundingClientRect().left+nav.clientLeft,x=e.clientX-left,at=e.target.closest('button[data-nav]')?.dataset.nav||nearest(x).id;
  const anchor=byId(active)||byId(at)||nearest(x);
  gesture={id:e.pointerId,left,x,y:e.clientY,lastX:x,lastY:e.clientY,lastTime:performance.now(),started:performance.now(),velocity:0,dragged:false,tapped:at,c:s.x,anchorCenter:anchor.c,anchorIndex:metrics.indexOf(anchor),maxRight:0,maxLeft:0};
  nav.dataset.grabbing='true';nav.setPointerCapture(e.pointerId);
  if(visible&&at===active){t.y=1.06;wake()}
 });
 function track(e){
  if(!gesture||e.pointerId!==gesture.id)return;
  const g=gesture,x=xOf(e,g),now=performance.now(),delta=x-g.x;
  g.maxRight=Math.max(g.maxRight,delta);g.maxLeft=Math.min(g.maxLeft,delta);g.lastY=e.clientY;
  if(!g.dragged&&Math.abs(delta)>4&&Math.abs(delta)>Math.abs(e.clientY-g.y)*.70){g.dragged=true;visible=true}
  if(!g.dragged){g.lastX=x;g.lastTime=now;return}
  const speed=(x-g.lastX)/Math.max(5,now-g.lastTime);
  g.velocity=g.velocity*.30+speed*.70;g.lastX=x;g.lastTime=now;
  // Follow movement relative to the active lens, including grabs at either edge.
  g.c=clamp(g.anchorCenter+delta,metrics[0].c,metrics.at(-1).c);
  t.x=g.c;const base=widthAt(g.c);t.w=base+(reduced.matches?0:Math.min(base*.15,5+clamp(Math.abs(g.velocity)*12,0,15)));t.y=reduced.matches?1:1.07;wake();
 }
 // Listen at window capture level as well: right or left of the rail is still a valid swipe.
 window.addEventListener('pointermove',track,{capture:true,passive:true});
 window.addEventListener('pointerup',e=>release(e),true);
 window.addEventListener('pointercancel',e=>{if(gesture?.id===e.pointerId)release({pointerId:e.pointerId,clientX:gesture.lastX+gesture.left,clientY:gesture.lastY,pointerType:e.pointerType},true)},true);
 nav.addEventListener('lostpointercapture',e=>{
  if(gesture?.id===e.pointerId){
   const g=gesture;release({pointerId:g.id,clientX:g.lastX+g.left,clientY:g.lastY,pointerType:e.pointerType},true);
  }
 });
 nav.addEventListener('click',e=>{if(e.detail>0&&performance.now()<suppressUntil){e.preventDefault();e.stopImmediatePropagation()}else if(e.detail===0){const b=e.target.closest('button[data-nav]');if(b){e.preventDefault();e.stopImmediatePropagation();requestView(b.dataset.nav)}}},true);
 nav.addEventListener('keydown',e=>{
  const b=e.target.closest('button[data-nav]');if(!b||!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return;
  e.preventDefault();let i=buttons.indexOf(b);
  i=e.key==='Home'?0:e.key==='End'?buttons.length-1:e.key==='ArrowLeft'?Math.max(0,i-1):Math.min(buttons.length-1,i+1);
  requestView(buttons[i].dataset.nav,true);
 });
 const ro=new ResizeObserver(measure);ro.observe(nav);buttons.forEach(b=>ro.observe(b));
 reduced.addEventListener('change',()=>{if(reduced.matches){cancelAnimationFrame(raf);raf=0;wake()}});
 measure();selectVisual(document.querySelector('#liquid-nav button.active')?.dataset.nav||'atlas');
})();
