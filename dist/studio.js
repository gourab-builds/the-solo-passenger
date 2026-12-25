/* Original globe, scroll chapters and motion. No external trackers. */
let globeFeatures=null, globeCleanup=null, globeLowresPromise=Promise.all([fetch('world-110.json').then(r=>{if(!r.ok)throw Error('Globe map unavailable');return r.json()}),fetch('india-110.json').then(r=>{if(!r.ok)throw Error('India boundary unavailable');return r.json()})]).then(([w,patch])=>{globeFeatures=indiaBoundaryFeatures(w,patch)}).catch(()=>{});
const motionReduced=()=>window.matchMedia('(prefers-reduced-motion: reduce)').matches;
function horizonMarkup(){
 const actual=countryTotal(actualCounts()),sample=countryTotal(demoCounts()),n=sample||actual;
 const l=data.location, hidden=l.visibility==='hidden';
 const socialLinks=[['YouTube','youtube'],['Instagram','instagram'],['X','x']].map(([label,k])=>data.socials[k]&&/^https?:\/\//i.test(data.socials[k])?'<a class="social-direct-link" href="'+E(data.socials[k])+'" target="_self" rel="noreferrer">'+label+'</a>':'<span>'+label+'</span>').join('');
 return '<section class="horizon" id="horizon-section"><div class="horizon-copy"><div class="edition"><i></i><span class="intro-decode">A PERSONAL TRAVEL ATLAS</span></div><div class="traveller-byline"><strong class="intro-flap">Gourab Dandapat</strong><span class="traveller-dot" aria-hidden="true"></span><span class="intro-weight">Traveller from India</span></div><h1 aria-label="Go further. Live more."><span class="intro-hero-line"><span class="intro-line-text">Go further.</span></span><span class="intro-hero-line intro-accent-line" data-outline="Live more."><span class="intro-line-text">Live more.</span></span></h1><p class="sub">One traveller. A whole world to discover. Explore journeys, crossings and routes around the world.</p><div class="horizon-actions"><button class="button primary" data-chapter="atlas-section">Explore the atlas</button><button class="button" data-nav="trips">Explore journeys</button></div><div class="hero-social"><button data-chapter="social-section">FOLLOW THE JOURNEY</button>'+socialLinks+'</div></div><div class="globe-stage"><div class="orbital-ring"></div><div class="orbital-ring second"></div><div class="globe-frame"><canvas id="horizon-globe" tabindex="0" role="img" aria-label="Interactive rotating globe. Drag or use left and right arrow keys to rotate."></canvas></div><svg class="intro-orbit" viewBox="0 0 400 400" aria-hidden="true"><defs><path id="intro-orbit-path" d="M 22 200 A 178 178 0 0 1 378 200"/></defs><text><textPath href="#intro-orbit-path" startOffset="50%" text-anchor="middle">A WORLD WAITING TO BE EXPLORED</textPath></text></svg><div class="globe-mode">HORIZON / 01</div><div class="globe-glass location"><small>'+(hidden?'Location private':'LAST SHARED')+'</small><strong data-text-motion="weight">'+(hidden?'Off the map':E(l.city))+'</strong><small>'+(hidden?'NOT SHARED':E(name(l.country)))+'</small></div><div class="globe-glass progress-label"><small>'+(sample?'ITINERARY COUNTRIES':'WORLD EXPLORED')+'</small><strong>'+n+' <span style="font-size:13px;color:#a4becf;letter-spacing:0">/ 195</span></strong><small>'+((n/195)*100).toFixed(1)+'% OF GOAL'+(sample?' · ACTUAL '+actual:'')+'</small></div><div class="globe-caption"><span>DRAG TO ROTATE</span><button id="globe-motion" aria-pressed="false" type="button">Pause rotation</button></div></div></section><div class="horizon-marker"><span>THE WORLD IS YOURS TO DISCOVER</span><button data-chapter="atlas-section">SCROLL TO EXPLORE</button></div>';
}
function scrollChapter(id){const el=document.getElementById(id);if(el)el.scrollIntoView({behavior:motionReduced()?'instant':'smooth',block:'start'})}
function startHorizon(){
 if(globeCleanup){globeCleanup();globeCleanup=null}
 const rail=document.getElementById('chapter-rail'),canvas=document.getElementById('horizon-globe');
 if(!canvas){rail.hidden=true;return}
 rail.hidden=false;
 const reduced=motionReduced(), ctx=canvas.getContext('2d'), count=counts(), actual=actualCounts(), l=data.location, hidden=l.visibility==='hidden';
 const sphere={type:'Sphere'}, graticule=d3.geoGraticule().step([30,30])();let rotation=[hidden?-78:-((Number(l.lon)||100)-28),-14,0],running=!reduced,dragging=false,active=true,last=0,request=0,width=1,height=1,visible=true,lastPointer=null,bitmapScale=1;
 const toggle=document.getElementById('globe-motion');
 function buttonState(){toggle.textContent=running?'Pause rotation':'Resume rotation';toggle.setAttribute('aria-pressed',String(!running))}
 buttonState();
 let projection=d3.geoOrthographic().clipAngle(90).precision(.7),path=d3.geoPath(projection,ctx);
 function trace(feature,fill,stroke,lineWidth=.5){ctx.beginPath();path(feature);if(fill){ctx.fillStyle=fill;ctx.fill()}if(stroke){ctx.lineWidth=lineWidth;ctx.strokeStyle=stroke;ctx.stroke()}}
 function paint(){
  if(width<2||height<2||!active)return;
  const cx=width/2,cy=height/2,r=Math.min(width,height)*.415;
  ctx.setTransform(bitmapScale,0,0,bitmapScale,0,0);ctx.clearRect(0,0,width,height);
  projection.translate([cx,cy]).scale(r).rotate(rotation);
  const halo=ctx.createRadialGradient(cx,cy,r*.8,cx,cy,r*1.43);halo.addColorStop(0,'#6cb4d51c');halo.addColorStop(.35,'#69bdec29');halo.addColorStop(1,'#69bdec00');ctx.fillStyle=halo;ctx.fillRect(0,0,width,height);
  const ocean=ctx.createRadialGradient(cx-r*.35,cy-r*.4,r*.06,cx,cy,r*1.15);ocean.addColorStop(0,'#416b82');ocean.addColorStop(.5,'#203f59');ocean.addColorStop(1,'#0b1c32');
  trace(sphere,ocean,null);trace(graticule,null,'#bbe4f725',.6);
  let fs=globeFeatures||features;
  fs.forEach(f=>trace(f,actual[String(f.id)]?(d3.color(data.colour)?.brighter(1.5).formatHex()||'#8be8c8'):count[String(f.id)]?demoMapColor:'#6a8da0','#102f4575',.55));
  const shade=ctx.createLinearGradient(cx-r,cy-r,cx+r,cy+r);shade.addColorStop(0,'#e4f8ff12');shade.addColorStop(.54,'#07162800');shade.addColorStop(.85,'#07152677');shade.addColorStop(1,'#081521bc');trace(sphere,shade,null);trace(sphere,null,'#bcefff87',1.15);
  if(!hidden&&Number.isFinite(+l.lat)&&Number.isFinite(+l.lon)){
    let c=projection.invert([cx,cy]),pt=[+l.lon,+l.lat];if(d3.geoDistance(c,pt)<Math.PI/2){const [x,y]=projection(pt);const pulse=running?(Date.now()%1800)/1800:0;ctx.beginPath();ctx.arc(x,y,8+8*pulse,0,Math.PI*2);ctx.strokeStyle='rgba(255,201,130,'+(1-pulse*.8)+')';ctx.lineWidth=1.4;ctx.stroke();ctx.beginPath();ctx.arc(x,y,4.6,0,Math.PI*2);ctx.fillStyle='#ffcb8e';ctx.fill();ctx.strokeStyle='#fff4e3';ctx.lineWidth=1.6;ctx.stroke();}
  }
  ctx.save();ctx.setLineDash([2,6]);ctx.beginPath();ctx.arc(cx,cy,r+13,0,2*Math.PI);ctx.strokeStyle='#97d4f12f';ctx.lineWidth=1;ctx.stroke();ctx.restore();
 }
 function resize(){const b=canvas.getBoundingClientRect();width=b.width;height=b.height;bitmapScale=Math.min(devicePixelRatio||1,2);canvas.width=Math.max(1,Math.round(width*bitmapScale));canvas.height=Math.max(1,Math.round(height*bitmapScale));paint()}
 const ro=new ResizeObserver(resize);ro.observe(canvas);resize();globeLowresPromise.then(()=>{if(active)paint()});
 const fullMapReady=()=>{if(active&&!globeFeatures)paint()};window.addEventListener('atlas:map-ready',fullMapReady);
 const shouldAnimate=()=>active&&running&&visible&&!dragging&&!document.hidden;
 function syncAnimation(){
  if(!shouldAnimate()){if(request)cancelAnimationFrame(request);request=0;last=0;return}
  if(!request)request=requestAnimationFrame(frame);
 }
 function frame(now){request=0;if(!shouldAnimate())return;if(!document.getElementById('liquid-nav')?.matches('[data-grabbing],[data-settling]')&&now-last>50){if(last){rotation[0]+=Math.min(now-last,100)*.0045;rotation[0]%=360}last=now;paint()}syncAnimation()}
 syncAnimation();
 const io=new IntersectionObserver(entries=>{visible=entries.some(e=>e.isIntersecting);syncAnimation()},{threshold:.02});io.observe(canvas);
 document.addEventListener('visibilitychange',syncAnimation);
 canvas.addEventListener('pointerdown',e=>{dragging=true;lastPointer=[e.clientX,e.clientY];canvas.setPointerCapture(e.pointerId);syncAnimation()});
 canvas.addEventListener('pointermove',e=>{if(!dragging||!lastPointer)return;rotation[0]+=(e.clientX-lastPointer[0])*.32;rotation[1]=Math.max(-65,Math.min(65,rotation[1]-(e.clientY-lastPointer[1])*.23));lastPointer=[e.clientX,e.clientY];paint()});
 const release=()=>{dragging=false;lastPointer=null;last=0;syncAnimation()};canvas.addEventListener('pointerup',release);canvas.addEventListener('pointercancel',release);
 canvas.addEventListener('keydown',e=>{if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key))return;e.preventDefault();rotation[0]+=(e.key==='ArrowLeft'?-8:e.key==='ArrowRight'?8:0);rotation[1]=Math.max(-65,Math.min(65,rotation[1]+(e.key==='ArrowUp'?6:e.key==='ArrowDown'?-6:0)));paint()});
 toggle.addEventListener('click',()=>{running=!running;last=0;buttonState();paint();syncAnimation()});
 let chapterIds=['horizon-section','atlas-section','journeys-section','social-section'];const chapters=chapterIds.map(id=>document.getElementById(id)).filter(Boolean),buttons=[...rail.querySelectorAll('button')];
 function onScroll(){const curr=chapters.reduce((acc,el,i)=>el.getBoundingClientRect().top<=innerHeight*.42?i:acc,0);buttons.forEach((b,i)=>b.classList.toggle('active',i===curr));let max=document.documentElement.scrollHeight-innerHeight,pct=Math.max(0,Math.min(100,max>0?window.scrollY/max*100:0));rail.querySelector('.rail-progress').style.height=pct+'%';rail.querySelector('small').textContent=Math.round(pct)+'%'}
 window.addEventListener('scroll',onScroll,{passive:true});onScroll();
 const reveals=[...document.querySelectorAll('.reveal')];let revealObserver=null;
 if(!reduced){revealObserver=new IntersectionObserver(entries=>{entries.forEach(entry=>{if(entry.isIntersecting){entry.target.classList.remove('pending');revealObserver.unobserve(entry.target)}})},{threshold:.03,rootMargin:'0px 0px 20px 0px'});reveals.forEach(el=>{if(el.getBoundingClientRect().top>innerHeight+25){el.classList.add('pending');revealObserver.observe(el)}})}
 globeCleanup=()=>{active=false;cancelAnimationFrame(request);ro.disconnect();io.disconnect();revealObserver?.disconnect();window.removeEventListener('scroll',onScroll);document.removeEventListener('visibilitychange',syncAnimation);window.removeEventListener('atlas:map-ready',fullMapReady);reveals.forEach(el=>el.classList.remove('pending'))}
}
document.addEventListener('click',e=>{let b=e.target.closest('[data-chapter]');if(b){e.preventDefault();scrollChapter(b.dataset.chapter)}});
