/* Owner login is a separate page. Only an allowlisted account with an AAL2
   session can obtain the draft; the database independently enforces this. */
let ownerOpen=false,ownerRevision=0,ownerDirty=false,ownerBusy=false,ownerError='',ownerFactor=null,ownerMode='login',publishedData=null;
const ownerRoute=()=>location.pathname==='/admin' || location.pathname==='/admin/' || location.pathname==='/admin.html';
const copyData=x=>structuredClone(x);
function cleanSnapshot(raw) {
 const obj=raw&&typeof raw==='object'?raw:{};
 const safeSocial={...socialDefault};for(const k of Object.keys(socialDefault)){const v=obj.socials?.[k];if(typeof v==='string'&&k!=='socialSchema')safeSocial[k]=v.slice(0,k==='xBio'?5000:2048);}
 for(const [k,hosts] of [['x',xHosts],['xPost',xHosts],['instagram',instaHosts],['youtube',ytHosts],['instagramPost',instaHosts],['youtubeVideo',ytHosts],['xAvatar',null],['xBanner',null]]) {
   if(safeSocial[k])safeSocial[k]=socialSafe(safeSocial[k],hosts)||'';
 }
 const l={...seed.location,...obj.location};
 if(l.visibility!=='city'||!l.city||!Number.isFinite(Number(l.lat))||!Number.isFinite(Number(l.lon)))l.visibility='hidden';
 const txt=(v,max=500)=>typeof v==='string'?v.slice(0,max):'';
 const numeric=(v,a,b)=>Number.isFinite(+v)&&+v>=a&&+v<=b?+v:0;
 const trips=(Array.isArray(obj.trips)?obj.trips:[]).filter(t=>t&&typeof t.id==='string').map(t=>({
   id:txt(t.id,128),name:txt(t.name,200),start:txt(t.start,10),end:txt(t.end,10),status:['Planned','Ongoing','Completed'].includes(t.status)?t.status:'Planned',description:txt(t.description,5000),cover:['japan','thailand','india'].includes(t.cover)?t.cover:'',
   stops:(Array.isArray(t.stops)?t.stops:[]).filter(s=>s&&typeof s.id==='string').map(s=>({id:txt(s.id,128),city:txt(s.city,160),country:txt(s.country,8),date:txt(s.date,10),mode:txt(s.mode,32),lat:numeric(s.lat,-90,90),lon:numeric(s.lon,-180,180)}))
 })).map(refreshTemplateCopy);
 const visits=(Array.isArray(obj.visits)?obj.visits:[]).filter(v=>v&&typeof v.id==='string').map(v=>({id:txt(v.id,128),country:txt(v.country,8),entry:txt(v.entry,10),exit:txt(v.exit,10),from:txt(v.from,160),entryPoint:txt(v.entryPoint,160),exitPoint:txt(v.exitPoint,160),mode:txt(v.mode,32),trip:txt(v.trip,128),notes:txt(v.notes,5000)}));
 return {colour:/^#[0-9a-fA-F]{6}$/.test(obj.colour||'')?obj.colour:seed.colour,location:{city:txt(l.city,160),country:txt(l.country,8),lat:numeric(l.lat,-90,90),lon:numeric(l.lon,-180,180),trip:txt(l.trip,128),visibility:l.visibility==='city'?'city':'hidden',updated:txt(l.updated,50)},socials:safeSocial,trips,visits};
}
async function readPublished(){
 if(!atlasCloud.enabled){publishedData=copyData(seed);return;}
 const row=await atlasCloud.publicRead();publishedData=cleanSnapshot(row.snapshot);
}
function showOwnerError(message){ownerError=message;const e=document.getElementById('owner-error');if(e)e.textContent=message;}
function ownerLoginMarkup(){
 const intro=hero('Private owner access','Your journey. Your control.','Only Gourab’s authorized owner account can edit this atlas.');
 if(!atlasCloud.enabled)return intro+'<div class="panel admin-panel owner-auth"><h2>Setup required</h2><p>Configure the project using the deployment guide before signing in. No records or login details are stored in this unconfigured site.</p><a class="button" href="/">Back to atlas</a></div>';
 let body='';
 if(ownerMode==='login')body='<h2>Sign in</h2><form id="owner-login"><label>Email<input name="email" type="email" autocomplete="username" required maxlength="254"></label><label>Password<input name="password" type="password" autocomplete="current-password" required maxlength="256"></label><button class="button primary" type="submit">Continue securely</button></form>';
 if(ownerMode==='mfa-enroll')body='<h2>Set up your authenticator</h2><p>Add the QR code to an authenticator app, or enter the setup key manually. Keep it private.</p><div id="owner-qr"></div><details><summary>Show setup key</summary><code id="owner-totp-secret"></code></details><form id="owner-mfa"><label>Six-digit code<input name="code" inputmode="numeric" pattern="[0-9]{6}" autocomplete="one-time-code" maxlength="6" required></label><button class="button primary" type="submit">Verify and unlock</button></form>';
 if(ownerMode==='mfa-check')body='<h2>Two-factor verification</h2><p>Enter the current six-digit code from your authenticator app.</p><form id="owner-mfa"><label>Authenticator code<input name="code" inputmode="numeric" pattern="[0-9]{6}" autocomplete="one-time-code" maxlength="6" required></label><button class="button primary" type="submit">Verify and unlock</button></form>';
 return intro+'<div class="panel admin-panel owner-auth">'+body+'<p id="owner-error" class="owner-error" role="alert">'+E(ownerError)+'</p><a class="button" href="/">Back to atlas</a>'+(ownerMode!=='login'?'<button class="button" data-owner-action="logout">Cancel & sign out</button>':'')+'</div>';
}
function ownerToolbar(){
 return '<div class="admin-banner owner-toolbar"><div><strong>Private owner workspace</strong><p>Your saved edits remain private until you publish. Visitors see only the last published snapshot.</p><p id="owner-save-status" role="status">'+(ownerDirty?'Unsaved changes in this tab.':'Draft revision '+ownerRevision+' · saved in cloud')+'</p></div><div class="owner-actions"><button class="button" data-owner-action="retry">Save draft</button><button class="button primary" data-owner-action="publish">Publish changes</button><button class="button danger" data-owner-action="hide">Hide current location</button><button class="button" data-owner-action="logout">Sign out</button></div></div>';
}
async function refreshOwnerMode(){
 if(!(await atlasCloud.ownerAllowed())){await atlasCloud.auth.signOut();throw Error('This account is not authorized to manage the atlas.');}
 const a=await atlasCloud.auth.mfa.getAuthenticatorAssuranceLevel();if(a.error)throw a.error;
 if(a.data.currentLevel==='aal2'){
   const d=await atlasCloud.draftRead();ownerRevision=Number(d.revision);data=cleanSnapshot(d.snapshot);ownerOpen=true;ownerDirty=false;ownerMode='ready';ownerFactor=null;ownerError='';render();return;
 }
 const f=await atlasCloud.auth.mfa.listFactors();if(f.error)throw f.error;
 const verified=f.data.totp?.find(x=>x.status==='verified');
 if(verified){ownerMode='mfa-check';ownerFactor=verified.id;render();return;}
 // Remove only unfinished factors created on earlier abandoned enrollment attempts.
 for(const old of f.data.all||[])if(old.status==='unverified'&&old.factor_type==='totp'){const r=await atlasCloud.auth.mfa.unenroll({factorId:old.id});if(r.error)throw r.error;}
 const q=await atlasCloud.auth.mfa.enroll({factorType:'totp',friendlyName:'Solo Passenger'});
 if(q.error)throw q.error;ownerFactor=q.data.id;ownerMode='mfa-enroll';render();
 const qr=q.data.totp.qr_code;const container=document.getElementById('owner-qr');
 // Do not inject SVG markup into HTML or accept a remote QR image.
 if(container&&typeof qr==='string'&&/^data:image\/svg\+xml(?:;[^,]*)?,/i.test(qr)){const img=document.createElement('img');img.src=qr;img.alt='Authenticator setup QR';img.width=180;img.height=180;container.append(img);}
 document.getElementById('owner-totp-secret').textContent=q.data.totp.secret;
}
function setOwnerBusy(value){
 ownerBusy=value;
 if(currentView==='admin')document.querySelectorAll('#app button,#app input,#app select,#app textarea').forEach(e=>{if(value){e.dataset.ownerDisabled=e.disabled?'1':'0';e.disabled=true;}else if(e.dataset.ownerDisabled!==undefined){e.disabled=e.dataset.ownerDisabled==='1';delete e.dataset.ownerDisabled;}});
}
async function saveOwnerDraft(msg='Draft saved privately.'){
 if(!ownerOpen||!ownerRoute()||!atlasCloud.enabled)throw Error('Sign in with two-factor authentication first.');
 if(ownerBusy)return false;
 ownerDirty=true;setOwnerBusy(true);
 try{ownerRevision=Number(await atlasCloud.save(cleanSnapshot(data),ownerRevision));ownerDirty=false;ownerError='';toast(msg);return true;}
 catch(e){ownerError='Could not save. Your changes are still in this tab. Export a backup or retry. '+e.message;toast(ownerError);return false;}
 finally{setOwnerBusy(false);}
}
async function logoutOwner(){
 if(ownerDirty&&!confirm('Unsaved edits will be discarded. Sign out?'))return;
 try{await atlasCloud.auth.signOut();}catch{}
 ownerOpen=false;ownerDirty=false;ownerFactor=null;data=copyData(publishedData||seed);location.assign('/');
}
document.addEventListener('submit',async e=>{
 const f=e.target;if(!['owner-login','owner-mfa'].includes(f.id))return;
 e.preventDefault();if(ownerBusy||!atlasCloud.enabled)return;
 const fields=new FormData(f);setOwnerBusy(true);showOwnerError('');
 try{
  if(f.id==='owner-login'){
    const result=await atlasCloud.auth.signInWithPassword({email:String(fields.get('email')).trim(),password:String(fields.get('password'))});
    if(result.error)throw Error('Sign-in failed. Check your credentials.');f.reset();await refreshOwnerMode();
  }else{
    const result=await atlasCloud.auth.mfa.challengeAndVerify({factorId:ownerFactor,code:String(fields.get('code')).trim()});
    if(result.error)throw Error('Code verification failed. Enter the current authenticator code.');
    await refreshOwnerMode();
  }
 }catch(err){showOwnerError(err.message);}
 finally{setOwnerBusy(false);}
});
document.addEventListener('click',async e=>{
 const b=e.target.closest('[data-owner-action]');if(!b)return;e.preventDefault();
 const action=b.dataset.ownerAction;if(action==='logout'){if(atlasCloud.enabled)await logoutOwner();return;}
 if(!ownerOpen||ownerBusy)return;
 if(action==='retry'){await saveOwnerDraft();render();return;}
 if(action==='publish'){
   if(!confirm('Publish the reviewed travel records and city-level location to everyone? Future dated records and private notes are excluded.'))return;
   if(ownerDirty&&!(await saveOwnerDraft())){render();return;}
   setOwnerBusy(true);
   try{publishedData=cleanSnapshot(await atlasCloud.publish(ownerRevision));toast('Published successfully. Visitors can now see this snapshot.');}
   catch(err){toast('Publish failed: '+err.message);}
   finally{setOwnerBusy(false);render();}
 }
 if(action==='hide'){
   setOwnerBusy(true);
   try{const nextRevision=Number(await atlasCloud.hide());if(nextRevision===ownerRevision+1)ownerRevision=nextRevision;else ownerDirty=true;data.location.visibility='hidden';if(publishedData)publishedData.location.visibility='hidden';toast('Current location hidden from the public atlas.');}
   catch(err){toast('Could not hide location: '+err.message);}
   finally{setOwnerBusy(false);render();}
 }
});
window.addEventListener('beforeunload',e=>{if(ownerDirty){e.preventDefault();e.returnValue='';}});
if(atlasCloud.enabled)atlasCloud.auth.onAuthStateChange((event)=>{if(event==='SIGNED_OUT'&&ownerOpen){ownerOpen=false;ownerDirty=false;data=copyData(publishedData||seed);location.assign('/');}});
function ownerInboxMarkup(){return '<div class="panel admin-panel"><h2 data-text-motion="weight" data-page-reveal>Contact inbox</h2><p class="sub">Messages are private to your verified owner account. Export or delete them when no longer needed.</p><div id="owner-inbox" aria-live="polite">Loading messages…</div></div>';}
let inboxGeneration=0;
async function loadOwnerInbox(){
 const node=document.getElementById('owner-inbox'),generation=++inboxGeneration;if(!node)return;
 try{const messages=await atlasCloud.inbox();if(generation!==inboxGeneration||!node.isConnected)return;
 node.innerHTML=messages.length?messages.map(m=>'<article class="contact-record"><strong>'+E(m.subject||'Website message')+'</strong><p>'+E(m.name)+' · '+E(m.email)+' · '+E(fmtTime(m.received_at))+'</p><div class="contact-record-message">'+E(m.message)+'</div><button class="button mini danger" data-contact-delete="'+E(m.id)+'">Delete message</button></article>').join(''):'<p class="small-muted">No messages yet.</p>';
 }catch{if(node.isConnected)node.textContent='Could not load the inbox.';}
}
document.addEventListener('click',async e=>{const b=e.target.closest('[data-contact-delete]');if(!b||!ownerOpen||ownerBusy)return;if(!confirm('Permanently delete this contact message?'))return;b.disabled=true;try{const r=await atlasCloud.deleteContact(b.dataset.contactDelete);if(!r.length)throw Error('Message unavailable');await loadOwnerInbox();toast('Message deleted.')}catch(err){toast('Delete failed.');b.disabled=false;}});
document.addEventListener('change',async e=>{
 if(e.target.id!=='owner-backup'||!ownerOpen||ownerBusy)return;
 const file=e.target.files?.[0];if(!file)return;
 try{if(file.size>1048576)throw Error('Backup is too large.');const backup=JSON.parse(await file.text());if(!Array.isArray(backup.trips)||!Array.isArray(backup.visits)||!backup.location||!backup.socials)throw Error('This is not a valid Atlas backup.');
  if(!confirm('Replace your private draft with this backup? The public site will not change until you publish.')){e.target.value='';return;}
  data=cleanSnapshot(backup);ownerDirty=true;await saveOwnerDraft('Backup restored to private draft.');render();
 }catch(err){toast(err.message);e.target.value='';}
});
