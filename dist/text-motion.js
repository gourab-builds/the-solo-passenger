/* Text reference #7: local font-weight changes within a pointer-centred radius.
   #12: a responsive bottom-up fill that keeps cycling while hovered.
   No continuous animation work when the pointer is stationary or outside. */
(()=>{
 'use strict';
 const app=document.getElementById('app');
 if(!app)return;
 const reduced=matchMedia('(prefers-reduced-motion: reduce)');
 const hover=matchMedia('(hover:hover) and (pointer:fine)');
 const tracked=new WeakSet(),observed=new Set(),timers=new Map(),states=new WeakMap();
 const mix=(a,b,t)=>a+(b-a)*t,clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
 const smooth=t=>{t=clamp(t,0,1);return t*t*(3-2*t)};
 function cleanup(el){clearTimeout(timers.get(el));timers.delete(el);observed.delete(el);entryObserver.unobserve(el);}
 function prepareWeight(el){
   const original=el.textContent, sr=document.createElement('span');sr.className='intro-sr';sr.textContent=original;
   const visual=document.createElement('span');visual.className='weight-visual';visual.setAttribute('aria-hidden','true');
   const glyphs=[];
   original.split(/(\s+)/).forEach(part=>{
     if(/^\s+$/.test(part)){visual.append(document.createTextNode(part));return;}
     const word=document.createElement('span');word.className='weight-word';
     for(const letter of Array.from(part)){
       const cell=document.createElement('span');cell.className='weight-letter';
       const reserve=document.createElement('span');reserve.className='weight-reserve';reserve.textContent=letter;
       const glyph=document.createElement('span');glyph.className='weight-glyph';glyph.textContent=letter;
       cell.append(reserve,glyph);word.append(cell);glyphs.push(glyph);
     }
     visual.append(word);
   });
   el.replaceChildren(sr,visual);
   const base=parseFloat(getComputedStyle(el).fontWeight)||650;
   const current=glyphs.map(()=>base), desired=glyphs.map(()=>base);
   const st={el,glyphs,base,active:false,frame:0,pointer:null,last:0};
   states.set(el,st);
   const target=el.closest('.globe-glass,.location-card')||el;
   function reset(){
     current.fill(base);desired.fill(base);
     for(const glyph of glyphs)glyph.style.removeProperty('--glyph-weight');
     st.frame=0;st.last=0;
   }
   function step(now){
     st.frame=0;
     if(!el.isConnected||reduced.matches||!hover.matches){reset();return;}
     const dt=st.last?Math.min(.05,(now-st.last)/1000):.016;st.last=now;
     const amount=1-Math.exp(-dt/(st.active?.044:.09));
     let changing=false;
     glyphs.forEach((g,i)=>{
       const delta=desired[i]-current[i];
       if(Math.abs(delta)>1.25){
         current[i]+=delta*amount;changing=true;
       }else current[i]=desired[i];
       const weight=Math.round(current[i]);
       if(weight===base)g.style.removeProperty('--glyph-weight');
       else g.style.setProperty('--glyph-weight',String(weight));
     });
     // The calculation stops completely when the pointer holds still and
     // each letter has reached its target. Nothing sweeps across the text.
     if(changing)st.frame=requestAnimationFrame(step);else st.last=0;
   }
   function wake(){if(!st.frame){st.last=0;st.frame=requestAnimationFrame(step);}}
   function calculate(){
     if(!st.pointer||!el.classList.contains('text-motion-ready')||reduced.matches||!hover.matches)return;
     const {x,y}=st.pointer;
     // Compact round radius based on font size. Glyphs outside it remain
     // exactly at their original weight; reserved cells are stable on reflow.
     const radius=clamp(parseFloat(getComputedStyle(el).fontSize)*1.45,30,78);
     glyphs.forEach((g,i)=>{
       const rect=g.parentElement.getBoundingClientRect();
       const dx=x-(rect.left+rect.width/2),dy=y-(rect.top+rect.height/2);
       const distance=Math.hypot(dx,dy),ratio=clamp(distance/radius,0,1);
       const strength=distance>=radius?0:.5+.5*Math.cos(Math.PI*ratio);
       desired[i]=Math.round(base-(base-245)*strength);
     });
     st.active=true;wake();
   }
   st.start=calculate;
   function follow(e){
     if(e.pointerType==='touch')return;
     st.pointer={x:e.clientX,y:e.clientY};calculate();
   }
   target.addEventListener('pointerenter',follow);
   target.addEventListener('pointermove',follow,{passive:true});
   target.addEventListener('pointerleave',()=>{st.active=false;st.pointer=null;desired.fill(base);wake();});

 }
 function prepareOutline(el){
   const st={el,hovering:false,frame:0,fill:100,stroke:0,from:100,started:0,mode:'idle'};
   states.set(el,st);
   function paint(fill,stroke){
     st.fill=clamp(fill,0,100);st.stroke=clamp(stroke,0,1.25);
     el.style.setProperty('--contact-fill',st.fill.toFixed(2)+'%');
     el.style.setProperty('--contact-stroke',st.stroke.toFixed(3)+'px');
     el.classList.add('outline-active');
   }
   function reset(){st.mode='idle';st.frame=0;st.fill=100;st.stroke=0;el.classList.remove('outline-active');el.style.removeProperty('--contact-fill');el.style.removeProperty('--contact-stroke');}
   function tick(now){
     st.frame=0;
     if(!el.isConnected||reduced.matches){reset();return;}
     const t=(now-st.started)/1000;
     if(st.mode==='entry'){
       const p=smooth(t/1.12);
       paint(mix(st.from,100,p),mix(1.15,0,smooth((t-.72)/.40)));
       if(t>=1.12){reset();return;}
     }else if(st.mode==='hover'){
       // It stays active for as long as the pointer remains there:
       // fill drains, pauses as an outline, then rises from the bottom.
       const cycle=2.25,phase=t%cycle;
       let target;
       if(phase<.48)target=mix(t<cycle?st.from:100,0,smooth(phase/.48));
       else if(phase<.65)target=0;
       else if(phase<1.68)target=100*smooth((phase-.65)/1.03);
       else target=100;
       paint(target,mix(Math.max(st.fromStroke,.55),1.15,smooth(t/.18)));
     }else if(st.mode==='leave'){
       const p=smooth(t/.36);
       paint(mix(st.from,100,p),mix(st.fromStroke,0,p));if(t>=.36){reset();return;}
     }else{reset();return;}
     st.frame=requestAnimationFrame(tick);
   }
   function play(mode,from,stroke){
     cancelAnimationFrame(st.frame);st.mode=mode;st.from=from;st.fromStroke=stroke;st.started=performance.now();
     if(mode==='entry')paint(from,1.15);
     if(mode==='hover')paint(from,Math.max(stroke,.55));
     st.frame=requestAnimationFrame(tick);
   }
   st.entry=()=>{if(!reduced.matches&&!st.hovering)play('entry',0,1.15);};
   st.start=()=>{if(reduced.matches||!hover.matches||st.hovering)return;st.hovering=true;play('hover',st.fill,st.stroke);};
   el.addEventListener('pointerenter',e=>{if(e.pointerType!=='touch')st.start();});
   el.addEventListener('pointerleave',()=>{if(st.hovering){st.hovering=false;play('leave',st.fill,st.stroke);}});
 }
 function readyAfterEntrance(el){
   if(!el.isConnected||reduced.matches){cleanup(el);return;}
   if(el.closest('.pending,.intro-page-arrival')||app.querySelector('.intro-arrival')){
     timers.set(el,setTimeout(()=>readyAfterEntrance(el),100));return;
   }
   el.classList.add('text-motion-ready');cleanup(el);
   const target=el.dataset.textMotion==='weight'?(el.closest('.globe-glass,.location-card')||el):el;
   if(hover.matches&&target.matches(':hover'))states.get(el)?.start?.();
 }
 const entryObserver=new IntersectionObserver(entries=>{
   for(const entry of entries){
     if(!entry.isIntersecting)continue;
     const el=entry.target;entryObserver.unobserve(el);
     if(reduced.matches){cleanup(el);continue;}
     if(el.dataset.textMotion==='outline')states.get(el)?.entry?.();
     if(el.hasAttribute('data-page-reveal'))el.classList.add('text-page-reveal');
     timers.set(el,setTimeout(()=>readyAfterEntrance(el),el.dataset.textMotion==='outline'?1180:el.hasAttribute('data-page-reveal')?1020:680));
   }
 },{threshold:.12});
 function bind(){
   for(const el of Array.from(observed))if(!el.isConnected)cleanup(el);
   for(const el of app.querySelectorAll('[data-text-motion]')){
     if(tracked.has(el))continue;
     tracked.add(el);
     if(el.dataset.textMotion==='weight')prepareWeight(el);
     else prepareOutline(el);
     observed.add(el);entryObserver.observe(el);
   }
 }
 new MutationObserver(bind).observe(app,{childList:true,subtree:true});bind();
})();
