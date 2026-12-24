/* Real contact delivery: a server-validated Turnstile token, database inbox,
   optional email notification. Nothing is submitted without explicit action. */
const CONTACT_PLANE='<svg viewBox="0 0 32 32" width="23" height="23" fill="none" aria-hidden="true"><path d="M3 14.5 29 3l-6.6 26-8-8-6 4.4 1.1-8.5L3 14.5Z" fill="currentColor" stroke="currentColor" stroke-linejoin="round"/><path d="M9.5 17 27 4.8 14.4 21" stroke="#173744" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';
function contactEndpoint(){return atlasConfig.contactEnabled===true&&!ownerRoute()&&location.protocol==='https:'?'/api/contact':'';}
let captchaScript=null;
function loadCaptchaScript(){
 if(window.turnstile)return Promise.resolve();
 if(captchaScript)return captchaScript;
 captchaScript=new Promise((resolve,reject)=>{const script=document.createElement('script');script.src='https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';script.async=true;script.onload=resolve;script.onerror=()=>reject(Error('Verification could not load.'));document.head.append(script);});
 captchaScript.catch(()=>{captchaScript=null;});return captchaScript;
}
let captchaGeneration=0;
async function prepareContact(form){
 if(!contactEndpoint()||form.dataset.preparing)return;
 form.dataset.preparing='true';const gen=++captchaGeneration,button=form.querySelector('#contact-send'),status=form.querySelector('.contact-status');button.disabled=true;
 try{
  const response=await fetch('/api/contact',{cache:'no-store',signal:AbortSignal.timeout(8000)}),cfg=await response.json();
  if(!response.ok||!cfg.enabled||!cfg.siteKey)throw Error('Contact delivery has not been configured.');
  await loadCaptchaScript();if(!form.isConnected||gen!==captchaGeneration)return;
  const mount=form.querySelector('.contact-captcha');
  form.dataset.widget=window.turnstile.render(mount,{sitekey:cfg.siteKey,action:'contact',theme:'dark',callback:(token)=>{form.dataset.token=token;button.disabled=false;status.textContent='';},'expired-callback':()=>{delete form.dataset.token;button.disabled=true;status.textContent='Please verify again.';},'error-callback':()=>{button.disabled=true;status.textContent='Verification could not load.';}});
 }catch(e){if(form.isConnected){status.textContent=e.message||'Contact unavailable.';status.className='contact-status error';}}
}
new MutationObserver(()=>{const form=document.getElementById('contact-form');if(form&&contactEndpoint()&&!form.dataset.preparing&&!form.dataset.discovered){if('IntersectionObserver' in window){const io=new IntersectionObserver(entries=>{if(entries.some(e=>e.isIntersecting)){io.disconnect();prepareContact(form);}},{rootMargin:'200px'});io.observe(form);form.dataset.discovered='true';}else prepareContact(form);}}).observe(document.getElementById('app'),{childList:true});
function contactSection(){
  const live=Boolean(contactEndpoint());
  return '<section id="contact-section" class="reveal contact-section"><div class="contact-shell"><div class="contact-story"><div class="kicker">Beyond the journey / say hello</div><h2 data-text-motion="outline">Let’s connect.</h2><p>Have a travel recommendation, a question about a journey, or a collaboration in mind? Drop me a message. The world is always better with good conversations.</p><div class="contact-signal"><span class="contact-plane-mark">'+CONTACT_PLANE+'</span><div><strong>A little note goes a long way.</strong><small>Travel tips · Questions · Collaborations</small></div></div></div>'+
  '<form id="contact-form" class="contact-form" novalidate><div class="contact-form-heading"><div><h3 data-text-motion="outline">Contact me</h3><p>Send a note to Gourab Dandapat.</p></div><span class="contact-mode '+(live?'live':'')+'">'+(live?'Contact inbox':'Not configured')+'</span></div>'+
  '<div class="contact-fields"><label>Your name<input name="name" id="contact-name" autocomplete="name" type="text" required maxlength="80" placeholder="e.g. Alex"></label><label>Email address<input name="email" id="contact-email" autocomplete="email" type="email" required maxlength="160" placeholder="you@example.com"></label>'+
  '<label class="contact-wide">Subject<input name="subject" id="contact-subject" type="text" maxlength="120" placeholder="What’s on your mind?"></label><label class="contact-wide">Message<textarea name="message" id="contact-message" required minlength="10" maxlength="2000" rows="5" placeholder="Write your message here…"></textarea></label>'+
  '<label class="contact-trap" aria-hidden="true">Leave this field empty<input name="_honey" tabindex="-1" autocomplete="off" type="text"></label></div>'+
  '<div class="contact-captcha"></div><div class="contact-footer"><p class="contact-privacy">'+(live?'Your message and reply address are stored in the private owner inbox and may be forwarded to the owner via Google email notifications. Cloudflare Turnstile verifies requests. Do not include sensitive information.':'Contact is available on the hosted HTTPS website after setup; local preview does not send messages.')+'</p><button class="button primary contact-send" id="contact-send" type="submit" disabled><span class="contact-send-icon">'+CONTACT_PLANE+'</span><span class="contact-send-label">'+(live?'Send message':'Contact unavailable')+'</span></button></div>'+
  '<div class="contact-status" role="status" aria-live="polite"></div></form></div></section>';
}
function openContact(){
  if(typeof currentView!=='undefined'&&currentView!=='atlas')navigate('atlas');
  requestAnimationFrame(()=>{const el=document.getElementById('contact-section');if(el)el.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth',block:'start'})});
}
function flyContactPlane(button) {
  if(matchMedia('(prefers-reduced-motion: reduce)').matches)return;
  const icon=button.querySelector('.contact-send-icon'),r=icon.getBoundingClientRect();
  const plane=document.createElement('div');plane.className='contact-flight-plane';plane.setAttribute('aria-hidden','true');plane.innerHTML=CONTACT_PLANE;plane.style.left=r.left+'px';plane.style.top=r.top+'px';plane.style.width=r.width+'px';plane.style.height=r.height+'px';document.body.append(plane);
  const offX=innerWidth-r.left+80,offY=-r.top-90;
  const trail=Math.max(50,Math.min(125,offX*.24));
  const animation=plane.animate([
    {transform:'translate3d(0,0,0) rotate(-2deg) scale(1)',opacity:1,offset:0},
    {transform:'translate3d(-9px,5px,0) rotate(-13deg) scale(1.08)',opacity:1,offset:.13},
    {transform:'translate3d('+trail+'px,-65px,0) rotate(7deg) scale(1.24)',opacity:1,offset:.36},
    {transform:'translate3d('+offX*.65+'px,'+offY*.42+'px,0) rotate(18deg) scale(.94)',opacity:1,offset:.70},
    {transform:'translate3d('+offX+'px,'+offY+'px,0) rotate(13deg) scale(.50)',opacity:0,offset:1}
  ],{duration:1050,easing:'cubic-bezier(.3,.7,.2,1)',fill:'forwards'});
  animation.finished.catch(()=>{}).finally(()=>plane.remove());
}
function validateContact(values){
  if(!values.name||values.name.length>80)return 'Please enter your name.';
  if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(values.email)||values.email.length>160)return 'Please enter a valid email address.';
  if(values.subject.length>120)return 'Please shorten your subject.';
  if(values.message.length<10||values.message.length>2000)return 'Please write a message between 10 and 2,000 characters.';
  if(values._honey)return 'Unable to submit this form.';
  return '';
}
async function sendContact(values,endpoint,token){
 if(!endpoint||!token)throw Error('Contact not configured or verification missing.');
 const res=await fetch(endpoint,{method:'POST',headers:{'Content-Type':'application/json','Accept':'application/json'},body:JSON.stringify({...values,token}),credentials:'same-origin',signal:AbortSignal.timeout(35000)});
 const result=await res.json().catch(()=>null);
 if(!res.ok||!result?.success)throw new Error(result?.error||'The service did not accept the message.');
 return result;
}
document.addEventListener('click',e=>{const link=e.target.closest('[data-contact-open]');if(link){e.preventDefault();openContact()}});
document.addEventListener('submit',async e=>{
  const form=e.target;if(form.id!=='contact-form')return;
  e.preventDefault();const button=form.querySelector('#contact-send'),status=form.querySelector('.contact-status'),label=button.querySelector('.contact-send-label');
  if(button.disabled)return;
  const raw=new FormData(form),values=Object.fromEntries(['name','email','subject','message','_honey'].map(k=>[k,String(raw.get(k)||'').trim()]));
  const error=validateContact(values);
  status.textContent=error;status.className='contact-status'+(error?' error':'');
  if(error)return;
  button.disabled=true;button.setAttribute('aria-busy','true');label.textContent='Preparing…';
  const endpoint=contactEndpoint();
  try{
    const result=await sendContact(values,endpoint,form.dataset.token);
    if(!form.isConnected)return;
    flyContactPlane(button);button.classList.add('departed');
    status.className='contact-status success';
    status.textContent='Message submitted to the owner’s private inbox. Thank you!';
    label.textContent='Message submitted';
    form.reset();
    setTimeout(()=>{if(form.isConnected){button.classList.remove('departed');label.textContent=endpoint?'Send message':'Contact unavailable';delete form.dataset.token;button.disabled=true;window.turnstile?.reset(form.dataset.widget);button.removeAttribute('aria-busy')}},1300);
  }catch(error){
    if(!form.isConnected)return;
    status.className='contact-status error';status.textContent=error.message+' Your message is still here.';
    label.textContent=endpoint?'Send message':'Contact unavailable';delete form.dataset.token;button.disabled=true;window.turnstile?.reset(form.dataset.widget);button.removeAttribute('aria-busy');
  }
});
