const responseHeaders={
 'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff','X-Robots-Tag':'noindex, nofollow',
 'Content-Security-Policy':"default-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'",
 'X-Frame-Options':'DENY','Referrer-Policy':'no-referrer','Strict-Transport-Security':'max-age=31536000',
 'Permissions-Policy':'camera=(), microphone=(), geolocation=(), payment=(), usb=()'
};
const json=(body,status=200,extra={})=>new Response(JSON.stringify(body),{status,headers:{...responseHeaders,...extra}});
const trim=v=>typeof v==='string'?v.trim():'';
// One ordinary mailbox, never a recipient list, display name or control characters.
const emailOk=v=>typeof v==='string'&&v.length<=160&&/^[^\s@,;:<>()[\]"\\]+@[a-zA-Z0-9](?:[a-zA-Z0-9.-]*[a-zA-Z0-9])?\.[a-zA-Z0-9-]+$/.test(v)&&!/[\x00-\x1f\x7f]/.test(v);
const hasControl=v=>/[\x00-\x1f\x7f]/.test(v);
const hasMessageControl=v=>/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/.test(v);
async function boundedJSON(request){
 if(!request.body)throw Error('empty');
 const declared=request.headers.get('Content-Length');if(declared!==null&&(!/^\d+$/.test(declared)||Number(declared)>12000))throw Error('large');
 const reader=request.body.getReader();let size=0,chunks=[];
 while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>12000){await reader.cancel();throw Error('large');}chunks.push(value);}
 const bytes=new Uint8Array(size);let n=0;for(const c of chunks){bytes.set(c,n);n+=c.length;}return JSON.parse(new TextDecoder().decode(bytes));
}
function config(env){
 try{const u=new URL(env.CONTACT_SUPABASE_URL);if(u.protocol!=='https:'||!/^[-a-z0-9]+\.supabase\.co$/.test(u.hostname)||u.pathname!=='/'||u.search||u.hash||u.username||u.password)return null;
 if(!/^sb_secret_[A-Za-z0-9_-]+$/.test(env.CONTACT_SUPABASE_SECRET||'')||!env.TURNSTILE_SECRET||!env.CONTACT_RATE_SECRET||env.CONTACT_RATE_SECRET.length<32)return null;
 return u.origin;}catch{return null;}
}
function googleMailConfig(env){
 try{const u=new URL(env.CONTACT_GOOGLE_SCRIPT_URL);
 if(u.origin!=='https://script.google.com'||!/^\/macros\/s\/[A-Za-z0-9_-]+\/exec$/.test(u.pathname)||u.search||u.hash||u.username||u.password||!/^[a-f0-9]{64}$/.test(env.CONTACT_GOOGLE_SCRIPT_SECRET||''))return null;
 return u.href;}catch{return null;}
}
async function forwardGoogle(env,url,fields){
 const enc=new TextEncoder();
 const payload=JSON.stringify({...fields,ts:Date.now(),nonce:crypto.randomUUID()});
 const key=await crypto.subtle.importKey('raw',enc.encode(env.CONTACT_GOOGLE_SCRIPT_SECRET),{name:'HMAC',hash:'SHA-256'},false,['sign']);
 const sig=[...new Uint8Array(await crypto.subtle.sign('HMAC',key,enc.encode(payload)))].map(n=>n.toString(16).padStart(2,'0')).join('');
 const response=await fetch(url,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({payload,sig}),redirect:'follow',signal:AbortSignal.timeout(15000)});
 if(!response.ok)return false;
 const result=await response.json();return result?.ok===true;
}
export function handleContactGet({env}){const enabled=Boolean(config(env)&&env.TURNSTILE_SITE_KEY);return json({enabled,siteKey:enabled?env.TURNSTILE_SITE_KEY:''});}
// A method without an explicit handler must not fall through to the static site.
export function onRequest(context){
 if(context?.request?.method==='GET')return handleContactGet(context);
 if(context?.request?.method==='POST')return handleContactPost(context);
 return json({error:'Method not allowed.'},405,{'Allow':'GET, POST'});
}
export async function handleContactPost({request,env}){
 const base=config(env);if(!base||!env.TURNSTILE_SITE_KEY)return json({error:'Contact is not configured.'},503);
 if(request.headers.get('Origin')!==new URL(request.url).origin||request.headers.get('Content-Type')?.split(';')[0].trim().toLowerCase()!=='application/json')return json({error:'Invalid request.'},403);
 let v;try{v=await boundedJSON(request)}catch{return json({error:'Invalid or oversized form.'},400);}
 const name=trim(v?.name),email=trim(v?.email),subject=trim(v?.subject),message=trim(v?.message),token=trim(v?.token);
 if(!v||typeof v!=='object'||Array.isArray(v)||v._honey!==undefined&&v._honey!==''||!name||name.length>80||hasControl(name)||!emailOk(email)||subject.length>120||hasControl(subject)||message.length<10||message.length>2000||hasMessageControl(message)||!token||token.length>2048||hasControl(token))return json({error:'Check the form and complete verification.'},400);
 try{
  const ip=request.headers.get('CF-Connecting-IP')||'unknown';
  const verify=await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({secret:env.TURNSTILE_SECRET,response:token,remoteip:ip}),signal:AbortSignal.timeout(10000)});
  const challenge=await verify.json();
  if(!verify.ok||challenge?.success!==true||challenge.hostname!==new URL(request.url).hostname||challenge.action!=='contact')return json({error:'Verification expired or invalid. Please try again.'},400);
  const enc=new TextEncoder(),key=await crypto.subtle.importKey('raw',enc.encode(env.CONTACT_RATE_SECRET),{name:'HMAC',hash:'SHA-256'},false,['sign']);
  const mac=await crypto.subtle.sign('HMAC',key,enc.encode(ip));
  const tag=[...new Uint8Array(mac)].map(n=>n.toString(16).padStart(2,'0')).join('');
  const r=await fetch(base+'/rest/v1/rpc/accept_atlas_contact',{method:'POST',headers:{apikey:env.CONTACT_SUPABASE_SECRET,'Content-Type':'application/json'},body:JSON.stringify({p_name:name,p_email:email,p_subject:subject,p_message:message,p_rate_tag:tag}),signal:AbortSignal.timeout(10000)});
  if(!r.ok){let error;try{error=await r.json()}catch{}return json({error:error?.message?.includes('CONTACT_LIMIT')?'Too many messages. Please try another day.':'Message could not be saved.'},error?.message?.includes('CONTACT_LIMIT')?429:503);}
  // Optional free-tier transactional mail, always to the fixed verified owner.
  // The private inbox remains authoritative if the mail provider is unavailable.
  let emailAccepted=false;
  const googleUrl=googleMailConfig(env);
  if(googleUrl){try{emailAccepted=await forwardGoogle(env,googleUrl,{name,email,subject,message});}catch{}}
  else if(env.BREVO_API_KEY&&emailOk(env.CONTACT_FROM||'')&&emailOk(env.CONTACT_TO||'')){
   try{const mail=await fetch('https://api.brevo.com/v3/smtp/email',{method:'POST',headers:{'api-key':env.BREVO_API_KEY,'Content-Type':'application/json'},body:JSON.stringify({sender:{name:'The Solo Passenger',email:env.CONTACT_FROM},to:[{email:env.CONTACT_TO}],replyTo:{email},subject:'The Solo Passenger | New message',textContent:'Name: '+name+'\nReply address: '+email+'\nSubject: '+subject+'\n\n'+message}),signal:AbortSignal.timeout(10000)});emailAccepted=mail.ok;}catch{}
  }
  return json({success:true,emailAccepted});
 }catch{return json({error:'Contact service is temporarily unavailable.'},503);}
}
