import {test} from 'node:test';import assert from 'node:assert/strict';import {handleContactGet as onRequestGet,handleContactPost as onRequestPost} from '../functions/api/contact.js';
const env={CONTACT_SUPABASE_URL:'https://sample.supabase.co',CONTACT_SUPABASE_SECRET:'sb_secret_testonly',TURNSTILE_SECRET:'mock',TURNSTILE_SITE_KEY:'mock',CONTACT_RATE_SECRET:'x'.repeat(40)};
const request=(body,origin='https://example.pages.dev')=>new Request('https://example.pages.dev/api/contact',{method:'POST',headers:{'Origin':origin,'Content-Type':'application/json','CF-Connecting-IP':'127.0.0.1'},body:JSON.stringify(body)});
const body={name:'Test User',email:'test@example.com',subject:'Test',message:'This is only a test.',token:'mock',_honey:''};
test('contact fails closed without runtime config or verification',async()=>{assert.equal((await onRequestGet({env:{}}).json()).enabled,false);assert.equal((await onRequestPost({env:{},request:request(body)})).status,503);assert.equal((await onRequestPost({env,request:request(body,'https://other.example')})).status,403);assert.equal((await onRequestPost({env,request:request({...body,token:''})})).status,400);});
test('contact verification and inbox forwarding (network mocked)',async()=>{const old=globalThis.fetch;let calls=[];try{globalThis.fetch=async(url,init)=>{calls.push([url,init]);if(url.includes('siteverify'))return Response.json({success:true,hostname:'example.pages.dev',action:'contact'});return Response.json('fake-id');};let r=await onRequestPost({env,request:request(body)});assert.equal(r.status,200);assert.equal((await r.json()).success,true);assert.equal(calls.length,2);let payload=JSON.parse(calls[1][1].body);assert.equal(payload.p_email,body.email);assert.match(payload.p_rate_tag,/^[0-9a-f]{64}$/);assert.ok(!JSON.stringify(payload).includes('127.0.0.1'));globalThis.fetch=async()=>Response.json({success:false});r=await onRequestPost({env,request:request(body)});assert.equal(r.status,400);}finally{globalThis.fetch=old;}});
test('Google forwarding verifies signature; rejects tampering, replay, and false provider success',async()=>{
 const {createHmac}=await import('node:crypto'),{readFile}=await import('node:fs/promises'),{runInNewContext}=await import('node:vm');
 const secret='a'.repeat(64),url='https://script.google.com/macros/s/mockDeploy/exec';
 const googleEnv={...env,CONTACT_GOOGLE_SCRIPT_URL:url,CONTACT_GOOGLE_SCRIPT_SECRET:secret};
 const sent=[],seen=new Map();let quota=100;
 const sandbox={ContentService:{MimeType:{JSON:'application/json'},createTextOutput(text){return {text,setMimeType(){return this;}}}},
 PropertiesService:{getScriptProperties(){return {getProperty(k){return k==='CONTACT_SECRET'?secret:k==='CONTACT_RECIPIENT'?'owner@example.com':null;}}}},
 Utilities:{Charset:{UTF_8:'UTF-8'},computeHmacSha256Signature(payload,key){return [...createHmac('sha256',key).update(payload).digest()];}},
 LockService:{getScriptLock(){return {tryLock(){return true;},releaseLock(){}}}},
 CacheService:{getScriptCache(){return {get:k=>seen.get(k),put:(k,v)=>seen.set(k,v)};}},
 MailApp:{getRemainingDailyQuota(){return quota;},sendEmail(m){sent.push(m);}}};
 runInNewContext(await readFile(new URL('../integrations/google-email/Code.gs',import.meta.url),'utf8'),sandbox);
 const invoke=contents=>JSON.parse(sandbox.doPost({postData:{contents}}).text);
 const old=globalThis.fetch;let envelope,calls=[];
 try{globalThis.fetch=async(u,init)=>{
 calls.push(u);
 if(u.includes('siteverify'))return Response.json({success:true,hostname:'example.pages.dev',action:'contact'});
 if(u===url){envelope=init.body;return Response.json(invoke(init.body));}
 return Response.json('test-id');
 };
 let result=await (await onRequestPost({env:googleEnv,request:request(body)})).json();
 assert.deepEqual(result,{success:true,emailAccepted:true});
 assert.equal(calls.length,3);assert.equal(sent.length,1);
 assert.equal(sent[0].to,'owner@example.com');assert.equal(sent[0].replyTo,body.email);
 assert.equal(invoke(envelope).ok,false);
 const tampered=JSON.parse(envelope);tampered.payload=tampered.payload.replace('Test User','Attacker');
 assert.equal(invoke(JSON.stringify(tampered)).ok,false);
 quota=0;result=await (await onRequestPost({env:googleEnv,request:request(body)})).json();
 assert.deepEqual(result,{success:true,emailAccepted:false});assert.equal(sent.length,1);
 calls=[];result=await (await onRequestPost({env:{...googleEnv,CONTACT_GOOGLE_SCRIPT_URL:'https://wrong.example/exec'},request:request(body)})).json();
 assert.deepEqual(result,{success:true,emailAccepted:false});assert.equal(calls.length,2);
 }finally{globalThis.fetch=old;}
});
