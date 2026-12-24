/* Keep anchor destinations clear of a wrapped header; allow mobile users
   to scroll over the map unless they explicitly enable pan/pinch gestures. */
(()=>{
  'use strict';
  const header=document.querySelector('.header');
  const update=()=>document.documentElement.style.setProperty('--header-height',Math.ceil(header.getBoundingClientRect().height)+'px');
  new ResizeObserver(update).observe(header);
  update();
  document.addEventListener('click',e=>{
    const b=e.target.closest('[data-map-touch]');
    if(!b)return;
    const shell=b.closest('.map-shell');
    if(!shell)return;
    const active=shell.classList.toggle('map-touch-active');
    b.setAttribute('aria-pressed',String(active));
    b.textContent=active?'Done exploring':'Explore map';
    shell.querySelector('.map-note-touch').textContent=active?'Drag or pinch the map · tap Done exploring to scroll':'Tap a country · enable map gestures to pan or pinch';
  });
})();
