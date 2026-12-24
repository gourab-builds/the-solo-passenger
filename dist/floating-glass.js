/* Stable card hit-areas with pointer-responsive 3D tilt and optical sheen.
   Descendant links never switch the card's state. Coordinates are measured on
   the fixed wrapper; all transforms ease toward a target and stop at rest. */
(() => {
  const permitted = matchMedia('(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)');
  const states = new Map();
  const neutral = {x:50,y:25,rx:0,ry:0,lift:0,scale:1};
  const epsilon = {x:.16,y:.16,rx:.012,ry:.012,lift:.025,scale:.00015};
  const keys = Object.keys(neutral);
  let shell = null, current = null, frame = 0, previous = 0;
  const clamp = (value,min,max) => Math.min(max,Math.max(min,value));
  const smoothstep = value => {const t=clamp(value,0,1);return t*t*(3-2*t)};

  function paint(st) {
    const v=st.value,s=st.card.style;
    s.setProperty('--glass-x',v.x.toFixed(1)+'%');
    s.setProperty('--glass-y',v.y.toFixed(1)+'%');
    s.setProperty('--glass-rx',v.rx.toFixed(3)+'deg');
    s.setProperty('--glass-ry',v.ry.toFixed(3)+'deg');
    s.setProperty('--glass-lift',v.lift.toFixed(3)+'px');
    s.setProperty('--glass-scale',v.scale.toFixed(5));
  }
  const settled = st => keys.every(k=>Math.abs(st.target[k]-st.value[k])<=epsilon[k]);
  function wake(){if(!frame&&[...states.values()].some(st=>!settled(st)))frame=requestAnimationFrame(apply)}
  function deactivate(){
    if(current){
      current.card.classList.remove('is-floating');
      current.active=false;
      current.target={...current.value,rx:0,ry:0,lift:0,scale:1};
      if(settled(current)){current.value={...current.target};paint(current);states.delete(current.card)}
    }
    current=shell=null;wake();
  }
  function clear(){
    for(const st of states.values()){
      st.card.classList.remove('is-floating');
      st.value={...neutral};paint(st);
    }
    states.clear();current=shell=null;previous=0;
    if(frame)cancelAnimationFrame(frame);frame=0;
  }
  function apply(now){
    frame=0;
    if(!permitted.matches)return clear();
    const dt=previous?clamp(now-previous,0,50):16.7;
    previous=now;
    const step=1-Math.exp(-dt/92);
    let running=false;
    for(const [card,st] of states){
      if(!card.isConnected||!st.shell.isConnected){
        states.delete(card);
        if(st===current)current=shell=null;
        continue;
      }
      for(const k of keys){
        const gap=st.target[k]-st.value[k];
        st.value[k]=Math.abs(gap)<=epsilon[k]?st.target[k]:st.value[k]+gap*step;
      }
      const rest=settled(st);
      if(rest){st.value={...st.target};}
      paint(st);
      if(!rest)running=true;
      else if(!st.active)states.delete(card);
    }
    if(running)frame=requestAnimationFrame(apply);
    else previous=0; // A held pointer and settled card need no background frames.
  }
  function follow(e){
    if(!permitted.matches||e.pointerType==='touch')return clear();
    const next=e.target.closest?.('.social-card-hit');
    if(!next)return deactivate();
    // This is the untransformed hit area; the card's tilted geometry is never
    // used as input. Child-to-child movements keep one continuous state.
    const rect=next.getBoundingClientRect();
    if(!(rect.width>0&&rect.height>0))return deactivate();
    const nx=clamp((e.clientX-rect.left)/rect.width,0,1);
    const ny=clamp((e.clientY-rect.top)/rect.height,0,1);
    const size=clamp(Math.sqrt(500/Math.max(rect.width,rect.height)),.68,1);
    // Smoothly soften angles toward the CTA row, using fixed geometry rather
    // than the hovered element; the lower card still tilts.
    const lower=1-.22*smoothstep((ny-.58)/.42);
    const target={
      x:nx*100,y:ny*100,
      rx:(1-2*ny)*8.8*size*lower,
      ry:(2*nx-1)*9.6*size*lower,
      lift:-9,scale:1+.022*size
    };
    if(next!==shell){
      deactivate();
      shell=next;
      const card=shell.querySelector('.social-card');
      if(!card)return deactivate();
      current=states.get(card);
      if(!current){
        current={card,shell,active:true,value:{...neutral,x:target.x,y:target.y},target};
        states.set(card,current);
      }
      current.active=true;current.card.classList.add('is-floating');
    }
    current.target=target;wake();
  }
  document.addEventListener('pointermove',follow,{passive:true});
  document.addEventListener('pointerover',follow,{passive:true});
  document.addEventListener('pointerout',e=>{
    if(shell&&!shell.contains(e.relatedTarget?.nodeType?e.relatedTarget:null))deactivate();
  },{passive:true});
  document.addEventListener('pointercancel',clear,{passive:true});
  window.addEventListener('blur',clear);
  window.addEventListener('scroll',deactivate,{passive:true});
  permitted.addEventListener('change',clear);
})();
