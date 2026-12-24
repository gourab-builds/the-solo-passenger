/* Six deliberately different text effects from the supplied reference:
   1 split-flap, 3 scramble, 4 mask rise, 7 variable weight,
   12 outline-to-fill, and 14 circular text along a path.
   All copy stays readable, with no splash screen or focus interference. */
(()=>{
 'use strict';
 const app=document.getElementById('app');
 if(!app)return;
 const reduced=matchMedia('(prefers-reduced-motion: reduce)');
 let lastView='',played=false,decoding=0;
 const symbols='ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
 function splitFlap(name){
   const original=name.textContent;
   name.textContent='';
   const sr=document.createElement('span');sr.className='intro-sr';sr.textContent=original;name.append(sr);
   const visual=document.createElement('span');visual.setAttribute('aria-hidden','true');
   let index=0;
   original.split(' ').forEach((word,w)=>{
     if(w)visual.append(document.createTextNode(' '));
     const group=document.createElement('span');group.className='flap-word';
     for(const letter of word){
       const span=document.createElement('span');span.className='flap-letter';span.textContent=letter;
       span.style.setProperty('--flap-index',index++);group.append(span);
     }
     visual.append(group);
   });
   name.append(visual);
 }
 function decode(label){
   const original=label.textContent.trim();
   const sr=document.createElement('span');sr.className='intro-sr';sr.textContent=original;
   const visible=document.createElement('span');visible.setAttribute('aria-hidden','true');visible.textContent=original;
   label.replaceChildren(sr,visible);
   const started=performance.now(),duration=1200;
   let previous=0;
   function frame(now){
     if(!label.isConnected||reduced.matches){visible.textContent=original;decoding=0;return;}
     const progress=Math.max(0,Math.min(1,(now-started)/duration));
     if(progress>=1){visible.textContent=original;decoding=0;return;}
     if(now-previous>=42){
       previous=now;
       const solved=Math.floor(progress*original.length);
       visible.textContent=Array.from(original,(ch,i)=>i<solved||ch===' '?ch:symbols[Math.floor(Math.random()*symbols.length)]).join('');
     }
     decoding=requestAnimationFrame(frame);
   }
   decoding=requestAnimationFrame(frame);
 }
 function viewReady(){
   const horizon=app.querySelector('.horizon'),hero=app.querySelector('.hero');
   if(!horizon&&!hero)return;
   const view=horizon?'atlas':hero.dataset.introView||'other';
   if(view===lastView)return;
   lastView=view;
   if(decoding){cancelAnimationFrame(decoding);decoding=0}
   if(reduced.matches){played=true;return;}
   if(!played){
     played=true;
     document.body.classList.add('first-arrival');
     setTimeout(()=>document.body.classList.remove('first-arrival'),950);
   }
   if(horizon){
     // No replay when just editing/resetting atlas data within the same view.
     splitFlap(horizon.querySelector('.intro-flap'));
     const label=horizon.querySelector('.intro-decode');
     horizon.classList.add('intro-arrival');
     decode(label);
     setTimeout(()=>horizon.classList.remove('intro-arrival'),2450);
   }else{
     hero.classList.add('intro-page-arrival');
     const label=hero.querySelector('.intro-page-decode');
     if(label)decode(label);
     setTimeout(()=>hero.classList.remove('intro-page-arrival'),1850);
   }
 }
 const observer=new MutationObserver(viewReady);
 observer.observe(app,{childList:true});
 viewReady();
})();
