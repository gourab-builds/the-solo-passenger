/* Gentle native-document wheel glide. No custom page transforms or scroll traps.
   High-resolution trackpads and touch retain their native scrolling/inertia.
   Maps, dialogs, tables and other independently scrollable controls are excluded. */
(()=>{
 'use strict';
 const motion=matchMedia('(prefers-reduced-motion: reduce)');
 let animation=0,goal=window.scrollY,position=goal,lastFrame=0,lastApplied=goal,nativeUntil=0,lastDirection=0;
 const bounds=()=>Math.max(0,document.documentElement.scrollHeight-innerHeight);
 const clamp=(n,min,max)=>Math.min(max,Math.max(min,n));
 function cancel(){if(animation)cancelAnimationFrame(animation);animation=0;lastFrame=0;goal=window.scrollY;position=goal;lastApplied=goal;lastDirection=0}
 function tick(t){
   animation=0;
   const dt=lastFrame?Math.min(42,Math.max(7,t-lastFrame)):16.7;lastFrame=t;
   goal=clamp(goal,0,bounds());
   // Frame-rate independent exponential easing; the target accumulates wheel input.
   position+=(goal-position)*(1-Math.exp(-dt/100));
   if(Math.abs(goal-position)<.65){
     position=goal;lastApplied=Math.round(goal);window.scrollTo({top:goal,behavior:'instant'});lastFrame=0;lastDirection=0;return;
   }
   lastApplied=Math.round(position);window.scrollTo({top:lastApplied,behavior:'instant'});
   animation=requestAnimationFrame(tick);
 }
 function nativeTarget(node){
   if(!(node instanceof Element))return false;
   if(node.closest('.map-shell,#horizon-globe,dialog,.table-wrap,select,input,textarea,[contenteditable="true"],[data-native-scroll]'))return true;
   for(let p=node;p&&p!==document.body&&p!==document.documentElement;p=p.parentElement){
     if(p.scrollHeight>p.clientHeight+2 && /(auto|scroll)/.test(getComputedStyle(p).overflowY))return true;
   }
   return false;
 }
 window.addEventListener('wheel',e=>{
   if(motion.matches||e.ctrlKey||e.metaKey||e.shiftKey||!e.cancelable||Math.abs(e.deltaX)>Math.abs(e.deltaY)||nativeTarget(e.target)){cancel();return}
   const now=performance.now(),abs=Math.abs(e.deltaY);
   // Pixel streams with small or fractional deltas are typically a precision trackpad.
   // Preserve their natural momentum instead of adding a second layer of easing.
   if(e.deltaMode===0&&(abs<55||Math.abs(e.deltaY%1)>.001)){nativeUntil=now+200;cancel();return}
   if(now<nativeUntil){cancel();return}
   const delta=e.deltaMode===1?e.deltaY*22:e.deltaMode===2?e.deltaY*innerHeight:e.deltaY;
   if(!Number.isFinite(delta)||delta===0){return}
   const maximum=bounds();if(maximum<=0){return}
   const dir=Math.sign(delta), current=window.scrollY;
   if((dir>0&&current>=maximum-.5)||(dir<0&&current<=.5)){cancel();return}
   e.preventDefault();
   if(!animation){position=current;goal=current;lastApplied=current;lastFrame=0}
   if(animation&&lastDirection&&lastDirection!==dir)goal=current;
   lastDirection=dir;goal=clamp(goal+delta,0,maximum);
   if(!animation)animation=requestAnimationFrame(tick);
 },{passive:false,capture:true});
 // Any deliberate input supersedes the currently eased position.
 window.addEventListener('pointerdown',cancel,{passive:true,capture:true});
 window.addEventListener('touchstart',cancel,{passive:true,capture:true});
 window.addEventListener('keydown',e=>{if(['ArrowUp','ArrowDown','PageUp','PageDown','Home','End',' '].includes(e.key))cancel()},{capture:true});
 window.addEventListener('scroll',()=>{if(animation&&Math.abs(window.scrollY-lastApplied)>3)cancel()},{passive:true});
 window.addEventListener('resize',cancel,{passive:true});
 if(typeof motion.addEventListener==='function')motion.addEventListener('change',cancel);
})();
