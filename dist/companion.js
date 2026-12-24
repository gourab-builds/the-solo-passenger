/* Chino: gentle gaze, contextual hover captions, and a local-only circular gesture.
   No pointer information is transmitted or stored. */
(() => {
  const root = document.querySelector('#atlas-companion');
  if (!root) return;
  if(window.ATLAS_CONFIG?.licensedArtwork===false){root.hidden=true;root.style.display="none";return;}
  const svg = root.querySelector('svg'), head = root.querySelector('#ac-head');
  const pupils = [...root.querySelectorAll('.ac-pupil')];
  const bubble = root.querySelector('#chino-bubble'), bubbleText=bubble.querySelector('p');
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  let angle=0,eyeX=0,eyeY=0,dx=0,dy=0,targetAngle=0,frame=0,previousFrame=0;
  let hoverTimer=0,hoverLabel='',dizzyUntil=0,dizzyTimer=0,trail=[];
  const clamp = (v,a,b) => Math.max(a,Math.min(b,v));

  function draw(now) {
    frame=0;const dt=previousFrame?Math.min(50,now-previousFrame):16.7;previousFrame=now;
    if(motion.matches) {angle=eyeX=eyeY=dx=dy=targetAngle=0;}
    const headEase=1-Math.exp(-dt/85),eyeEase=1-Math.exp(-dt/48);
    angle+=(targetAngle-angle)*headEase;eyeX+=(dx-eyeX)*eyeEase;eyeY+=(dy-eyeY)*eyeEase;
    head.setAttribute('transform','rotate('+angle.toFixed(2)+' 630 504)');
    pupils.forEach(g=>g.setAttribute('transform','translate('+eyeX.toFixed(2)+' '+eyeY.toFixed(2)+')'));
    if(!motion.matches&&Math.abs(targetAngle-angle)+Math.abs(dx-eyeX)+Math.abs(dy-eyeY)>.018) frame=requestAnimationFrame(draw);
  }
  const schedule=()=>{if(!frame){previousFrame=0;frame=requestAnimationFrame(draw)}};
  const clean=s=>String(s||'').replace(/\s+/g,' ').trim().slice(0,92);
  const caption=s=>{const t=clean(s);bubbleText.textContent=t;bubble.classList.toggle('visible',!!t);};
  // Short, quiet conversational reactions, chosen by the purpose of the hovered element.
  // All speech is local; no model or external service is needed.
  const messages={
    atlas:['Shall we explore the world together?','There’s so much of the world left to see.'],
    trips:['Where shall we go next?','Let’s look at the journeys.'],
    visits:['Your passport has stories to tell.','Let’s count the travel stamps.'],
    admin:['Ready to update your travel diary?','Time to add another little memory?'],
    social:['Want to follow Gourab’s adventures?','Let’s see what Gourab’s been sharing.'],
    x:['Want to see what Gourab is talking about?','Shall we visit his X profile?'],
    instagram:['Maybe there are some lovely travel photos!','Let’s look at the little moments he’s shared.'],
    youtube:['Want to watch one of his adventures?','A little travel film sounds nice.'],
    globe:['Go on, give the globe a spin!','The world looks so big from here.'],
    map:['Pick a country. I’m curious too.','Shall we find a place on the map?'],
    progress:['Every little stamp gets you closer.','One country at a time, right?'],
    location:['This is the last shared location.','I wonder where the next stop will be.'],
    itinerary:['Shall we see which stop comes next?','There’s a whole journey here.'],
    history:['Every visit has its own story.','Look how much can fit in a passport!'],
    clock:['That’s the time back in India.','What time is it in India now?'],
    home:['Shall we go back to the beginning?','Welcome back, traveller.'],
    zoomIn:['Let’s take a closer look.','A little closer, please.'],
    zoomOut:['Let’s see the bigger picture.','That’s a lot of places!'],
    reset:['Shall we start from the original view?','Back to the beginning, then.'],
    pause:['Need a moment to look at the globe?','We can slow down for a bit.'],
    resume:['Let’s give the world another spin.','Ready to keep exploring?'],
    add:['A new memory to save?','Let’s add it to the diary.'],
    edit:['Want to change something here?','We can update that.'],
    save:['Ready to save this little memory?','Let’s keep these changes.'],
    export:['A copy of your travel diary, just in case.','It’s nice to keep a backup.'],
    delete:['Hmm… make sure you want to remove that.','Careful, that removes a record.'],
    close:['All done here?','Let’s close this for now.'],
    select:['Which one would you like?','Go ahead, choose one.'],
    form:['You can fill this in. I’ll wait.','Take your time with the details.'],
    contact:['Have something to tell Gourab?','A little message would be lovely.'],
    source:['It’s good to know where the map comes from.','Want to check the original map source?']
  };
  const variants=new Map();
  // One welcome per full page load, never repeated by in-page navigation.
  let welcomeActive=true,welcomeTimer=0,welcomeHoverTimer=0,queuedWelcomeReaction=null;
  const welcomeStarted=performance.now();
  const finishWelcome=()=>{
    if(!welcomeActive)return;
    welcomeActive=false;clearTimeout(welcomeTimer);clearTimeout(welcomeHoverTimer);
    queuedWelcomeReaction=null;caption('');
  };
  requestAnimationFrame(()=>{
    if(welcomeActive)caption('Hi, I’m Chino! Welcome to The Solo Passenger.');
  });
  welcomeTimer=setTimeout(finishWelcome,3400);

  function voice(key,fallback) {
    const options=messages[key];
    // Keep the chosen phrase stable during the same hover, changing only when you return.
    return {key,lines:options||[fallback]};
  }
  const custom=(key,text)=>voice(key,text);
  function controlVoice(c) {
    if(c.classList.contains('brand'))return voice('home');
    if(c.hasAttribute('data-contact-open')||c.id==='contact-send')return voice('contact');
    const nav=c.dataset.nav;if(nav&&messages[nav])return voice(nav);
    const chapter=c.dataset.chapter;
    if(chapter){
      const key={'horizon-section':'home','atlas-section':'atlas','journeys-section':'trips','social-section':'social'}[chapter];
      if(key)return voice(key);
    }
    if(c.classList.contains('trip-card')){
      const trip=clean(c.querySelector('h3')?.innerText);if(trip)return custom('trip:'+trip,'Shall we follow the “'+trip+'” route?');
    }
    const action=c.dataset.action||'';
    if(action==='open-trip'){return voice('itinerary')}
    if(action==='country'){
      const name=clean(c.querySelector('strong')?.innerText);
      if(name)return custom('country:'+name,'Oh, '+name+'! Shall we look at it?');
    }
    if(action==='zoom-in')return voice('zoomIn');
    if(action==='zoom-out')return voice('zoomOut');
    if(action==='zoom-reset'||action==='reset')return voice('reset');
    if(action==='close-modal')return voice('close');
    if(action==='export')return voice('export');
    if(action.startsWith('new-'))return voice('add');
    if(action.startsWith('edit-'))return voice('edit');
    if(action.startsWith('delete-'))return voice('delete');
    if(c.matches('button[type=submit]'))return voice('save');
    if(c.matches('input,textarea,select')){
      if(c.id==='country-picker')return voice('map');
      if(c.id==='map-trip')return voice('itinerary');
      if(c.id==='visit-filter')return voice('history');
      return voice(c.matches('select,input[type=color],input[type=checkbox]')?'select':'form');
    }
    const name=clean(c.getAttribute('aria-label')||c.getAttribute('title')||c.innerText||c.textContent);
    const low=name.toLowerCase(),href=c.getAttribute('href')||'';
    if(/(?:x.com|twitter.com)/i.test(href)||/^(open x profile|x profile|x)$/.test(low))return voice('x');
    if(/instagram\.com/i.test(href)||low.includes('instagram'))return voice('instagram');
    if(/youtube\.com|youtu\.be/i.test(href)||low.includes('youtube'))return voice('youtube');
    if(/survey of india|india outline/i.test(name))return voice('source');
    if(/pause rotation/i.test(name))return voice('pause');
    if(/resume rotation/i.test(name))return voice('resume');
    if(/zoom in/i.test(name))return voice('zoomIn');
    if(/zoom out/i.test(name))return voice('zoomOut');
    if(/reset/i.test(name))return voice('reset');
    if(/close/i.test(name))return voice('close');
    if(/save/i.test(name))return voice('save');
    if(/new |add |log a /i.test(name))return voice('add');
    if(/edit/i.test(name))return voice('edit');
    if(/delete|remove/i.test(name))return voice('delete');
    if(/journey|trip/i.test(name))return voice('trips');
    if(/passport|visit|stamp/i.test(name))return voice('visits');
    if(/map|atlas|explore/i.test(name))return voice('map');
    if(/settings|preferences/i.test(name))return voice('admin');
    if(name)return custom('control:'+name,'Would you like to open “'+name+'”?');
    return null;
  }
  function labelOf(el) {
    if(!el?.closest||el.closest('#atlas-companion'))return null;
    if(el.closest('#ist-clock'))return voice('clock');
    const mapItem=el.closest('.country,.marker');
    if(mapItem){
      const raw=clean(mapItem.querySelector('title')?.textContent||mapItem.getAttribute('aria-label'));
      if(raw.startsWith('Last shared location'))return voice('location');
      const name=clean(raw.split(' · ')[0]);
      return name?custom('country:'+name,'Oh, '+name+'! Shall we explore it?'):voice('map');
    }
    if(el.closest('#horizon-globe'))return voice('globe');
    const control=el.closest('button,a,select,input,textarea,summary,[role=button]');
    if(control)return controlVoice(control);
    const social=el.closest('.social-card');
    if(social){
      if(social.classList.contains('social-x'))return voice('x');
      if(social.classList.contains('social-instagram'))return voice('instagram');
      if(social.classList.contains('social-youtube'))return voice('youtube');
    }
    if(el.closest('.location-card,.globe-glass.location'))return voice('location');
    if(el.closest('.stat,.metric,.stat-card,.globe-glass.progress-label'))return voice('progress');
    if(el.closest('.stop,.timeline,.trip-top'))return voice('itinerary');
    const card=el.closest('.panel');
    if(card){
      const name=clean(card.querySelector('h2,h3')?.innerText||card.querySelector('.kicker')?.textContent).toLowerCase();
      if(/history|stamp|passport/.test(name))return voice('history');
      if(/route|itinerary|journey/.test(name))return voice('itinerary');
      if(/map|travel atlas/.test(name))return voice('map');
      if(/preferences|settings|data/.test(name))return voice('admin');
    }
    if(el.closest('#contact-section'))return voice('contact');
    if(el.closest('.traveller-byline'))return custom('gourab','Gourab really loves to travel, doesn’t he?');
    return null;
  }
  function setHover(reaction) {
    if(Date.now()<dizzyUntil)return;
    if(welcomeActive){
      // Give visitors a brief chance to read the greeting. Then ordinary
      // hover reactions take over promptly, without waiting for the full timeout.
      clearTimeout(welcomeHoverTimer);
      queuedWelcomeReaction=reaction;
      if(!reaction)return;
      const remaining=1250-(performance.now()-welcomeStarted);
      if(remaining>0){
        welcomeHoverTimer=setTimeout(()=>{
          const next=queuedWelcomeReaction;finishWelcome();setHover(next);
        },remaining);return;
      }
      finishWelcome();
    }
    const key=reaction?.key||'';
    if(key===hoverLabel)return; // Small movements on the same control never restart the delay.
    hoverLabel=key;clearTimeout(hoverTimer);
    if(!reaction){caption('');return;}
    // A fast, deliberate 140ms pause avoids flashes while racing past several controls.
    hoverTimer=setTimeout(()=>{
      if(hoverLabel!==key||Date.now()<dizzyUntil)return;
      const i=variants.get(key)||0;
      caption(reaction.lines[i%reaction.lines.length]);
      variants.set(key,i+1);
    },140);
  }
  function spinDetected(points) {
    if(points.length<12||points.at(-1).t-points[0].t<300)return false;
    const xs=points.map(p=>p.x),ys=points.map(p=>p.y),w=Math.max(...xs)-Math.min(...xs),h=Math.max(...ys)-Math.min(...ys);
    if(Math.min(w,h)<55||Math.max(w,h)>450||Math.max(w,h)/Math.min(w,h)>2.3)return false;
    const cx=(Math.max(...xs)+Math.min(...xs))/2,cy=(Math.max(...ys)+Math.min(...ys))/2;
    let signed=0,total=0,travel=0,prev=Math.atan2(points[0].y-cy,points[0].x-cx);
    for(let i=1;i<points.length;i++){
      const v=points[i],p=points[i-1],a=Math.atan2(v.y-cy,v.x-cx);
      let delta=a-prev;
      while(delta>Math.PI)delta-=2*Math.PI;while(delta< -Math.PI)delta+=2*Math.PI;
      if(Math.hypot(v.x-cx,v.y-cy)>Math.min(w,h)*.12) {signed+=delta;total+=Math.abs(delta);}
      travel+=Math.hypot(v.x-p.x,v.y-p.y);prev=a;
    }
    return travel>420&&Math.abs(signed)>10.1&&Math.abs(signed)/Math.max(1,total)>.77;
  }
  function triggerDizzy() {
    finishWelcome();trail=[];dizzyUntil=Date.now()+2600;clearTimeout(hoverTimer);clearTimeout(dizzyTimer);
    root.classList.add('is-dizzy');caption('W-whoa… I’m dizzy!');
    dizzyTimer=setTimeout(()=>{root.classList.remove('is-dizzy');caption('');hoverLabel='';dizzyUntil=0;},2600);
  }
  function aim(e) {
    if(e.pointerType==='touch')return;
    const now=Date.now();
    const r=svg.getBoundingClientRect(), horizontal=e.clientX-(r.left+r.width*.5),vertical=e.clientY-(r.top+r.height*.43),d=Math.max(26,Math.hypot(horizontal,vertical));
    dx=clamp(horizontal/d*7.2,-7.2,7.2);dy=clamp(vertical/d*5.4,-5.4,5.4);targetAngle=clamp(horizontal/d*4.5,-4.5,4.5);schedule();
    setHover(labelOf(e.target));
    if(motion.matches||now<dizzyUntil)return;
    const last=trail.at(-1);
    if(!last||Math.hypot(e.clientX-last.x,e.clientY-last.y)>5){
      trail.push({x:e.clientX,y:e.clientY,t:now});
      trail=trail.filter(p=>now-p.t<2400).slice(-100);
      if(spinDetected(trail))triggerDizzy();
    }
  }
  function center(){dx=dy=targetAngle=0;schedule();trail=[];hoverLabel='';clearTimeout(hoverTimer);if(Date.now()>=dizzyUntil&&!welcomeActive)caption('');}
  document.addEventListener('pointermove',aim,{passive:true});
  document.addEventListener('scroll',()=>{if(!dizzyUntil&&!welcomeActive){clearTimeout(hoverTimer);hoverLabel='';caption('');}},{passive:true,capture:true});
  document.documentElement.addEventListener('pointerleave',center);
  window.addEventListener('blur',center);motion.addEventListener('change',center);
  document.addEventListener('click',()=>{finishWelcome();if(!dizzyUntil){clearTimeout(hoverTimer);hoverLabel='';caption('');}});
})();
