import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import vm from 'node:vm';
import {publicConfig,prepareDeployment} from '../scripts/prepare-deploy.mjs';
import {handleContactGet as onRequestGet,handleContactPost as onRequestPost,onRequest} from '../functions/api/contact.js';

const conf=(body)=>'window.ATLAS_CONFIG = Object.freeze({'+body+'});';
test('deployment config is restricted to explicit public fields and never evaluates JavaScript',()=>{
 const value=publicConfig(conf("supabaseUrl:'https://sample.supabase.co',supabasePublishableKey:'sb_publishable_example',contactEnabled:true,licensedArtwork:false"));
 assert.deepEqual(value,{supabaseUrl:'https://sample.supabase.co',supabasePublishableKey:'sb_publishable_example',contactEnabled:true,licensedArtwork:false});
 for(const bad of [
  "supabaseUrl:'https://sample.supabase.co',supabasePublishableKey:'sb_secret_notreal'",
  "supabaseUrl:'https://sample.supabase.co',supabasePublishableKey:'sb_publishable_example',apiKey:'secret'",
  "supabaseUrl:'https://evil.example',supabasePublishableKey:'sb_publishable_example'",
  "supabaseUrl:'',supabasePublishableKey:'',contactEnabled:alert(1)",
  "supabaseUrl:'',supabaseUrl:'',supabasePublishableKey:''"
 ])assert.throws(()=>publicConfig(conf(bad)));
});
test('deployment allowlist omits source, unknown private files, and stale bundles',()=>{
 // Use a disposable directory with a copy of only checked-in static source and
 // generated public bundles; never alter the real deployment or config.
 const root=fs.mkdtempSync(path.join(os.tmpdir(),'atlas-security-'));
 try{
  const dist=path.join(root,'dist');fs.mkdirSync(dist);
  // Minimal generated fixture has the required runtime asset paths.
  const paths=['_headers','_redirects','_routes.json','index.html','admin.html','404.html','robots.txt','sitemap.xml','llms.txt','analytics.js','supabase-client.js','favicon.ico','favicon.svg','favicon-64.png','apple-touch-icon.png','india-flag.svg','countries.json','world-110.json','world.json','india-110.json','india-50.json',...['arrow','blade','grab','location','precision','rocket','sword','target','wing'].flatMap(n=>['png','svg'].map(ext=>'cursors/'+n+'.'+ext)),...['d3','topojson-client','world-atlas','world-countries'].map(n=>'licenses/'+n+'.txt')];
  // The fixture references synthetic hashed bundles, so the test does not
  // require the build to run or rely on any private local files.
  const bundles=['site.bundle-123456789abc.css','app.bundle-123456789abc.js','vendor.bundle-123456789abc.js'];
  for(const f of [...paths,...bundles,'private-reference/backup.json','site-config.example.js','app.js','app.bundle-000000000000.js','.env']){
   const target=path.join(dist,f);fs.mkdirSync(path.dirname(target),{recursive:true});fs.writeFileSync(target,f==='index.html'?bundles.join(' '):'fixture');
  }
  fs.writeFileSync(path.join(dist,'site-config.js'),conf("supabaseUrl:'',supabasePublishableKey:'',contactEnabled:false,licensedArtwork:false"));
  const staged=prepareDeployment(root);
  for(const file of [...paths,...bundles,'site-config.js'])assert(fs.existsSync(path.join(staged,file)),file);
  const dummyKey='0123456789abcdef'.repeat(2), dummyFile=dummyKey+'.txt';
  // Clean clones / CI build without an owner-local IndexNow key.
  assert(!fs.existsSync(path.join(staged,dummyFile)));
  const keyPath=path.join(root,'.local','indexnow-key');
  fs.writeFileSync(keyPath,dummyKey);
  const indexed=prepareDeployment(root);
  assert.equal(fs.readFileSync(path.join(indexed,dummyFile),'utf8'),dummyKey);
  assert(!fs.existsSync(path.join(indexed,'indexnow-key')));
  for(const invalid of ['wrong-key',dummyKey+'\n','../'+dummyKey]){
    fs.writeFileSync(keyPath,invalid);
    assert.throws(()=>prepareDeployment(root),/Invalid local IndexNow ownership proof/);
  }
  fs.unlinkSync(keyPath);
  fs.symlinkSync(path.join(dist,'site-config.js'),keyPath);
  assert.throws(()=>prepareDeployment(root),/Unsafe local IndexNow ownership proof/);
  fs.unlinkSync(keyPath);
  for(const file of ['private-reference/backup.json','site-config.example.js','app.js','app.bundle-000000000000.js','.env'])assert(!fs.existsSync(path.join(staged,file)),file);
  fs.writeFileSync(path.join(dist,bundles[1]),'sb_secret_'+ 'a'.repeat(30));
  assert.throws(()=>prepareDeployment(root),/Possible credential/);
 }finally{fs.rmSync(root,{recursive:true,force:true});}
});
test('contact API rejects malformed mailboxes, control characters, cross-origin and wrong MIME without any upstream calls',async()=>{
 const env={CONTACT_SUPABASE_URL:'https://sample.supabase.co',CONTACT_SUPABASE_SECRET:'sb_secret_testonly',TURNSTILE_SECRET:'test',TURNSTILE_SITE_KEY:'test',CONTACT_RATE_SECRET:'x'.repeat(40)};
 const old=globalThis.fetch;let calls=0;
 try{
  globalThis.fetch=async()=>{calls++;throw Error('unexpected upstream request')};
  const base={name:'Test User',email:'test@example.com',subject:'Hello',message:'A message with sufficient length.',token:'test',_honey:''};
  const request=(fields,content='application/json',origin='https://example.pages.dev')=>new Request('https://example.pages.dev/api/contact',{method:'POST',headers:{Origin:origin,'Content-Type':content},body:JSON.stringify(fields)});
  for(const fields of [{...base,email:'a,b@example.com'},{...base,email:'a@example.com,b@example.com'},{...base,email:'a@example.com\u0000'},{...base,subject:'subject\r\nheader'},{...base,message:'long enough\u0000'},{...base,name:'name\r\nline'},{...base,_honey:1},null,[]])assert.equal((await onRequestPost({request:request(fields),env})).status,400);
  assert.equal((await onRequestPost({request:request(base,'text/plain; application/json'),env})).status,403);
  assert.equal((await onRequestPost({request:request(base,'application/json','https://untrusted.example'),env})).status,403);
  assert.equal((await onRequestPost({request:request({...base,message:'a'.repeat(12001)}),env})).status,400);
  assert.equal(calls,0);
  for(const response of [onRequestGet({env}),onRequestGet({env:{...env,TURNSTILE_SITE_KEY:''}}),onRequest()]){
   assert.equal(response.headers.get('cache-control'),'no-store');
   assert.equal(response.headers.get('x-frame-options'),'DENY');
   assert.match(response.headers.get('content-security-policy'),/default-src 'none'/);
   assert.equal(response.headers.get('access-control-allow-origin'),null);
  }
  assert.equal(onRequest().status,405);
  assert.deepEqual(await onRequestGet({env:{...env,TURNSTILE_SITE_KEY:''}}).json(),{enabled:false,siteKey:''});
 }finally{globalThis.fetch=old;}
});
test('social links reject credentials, insecure protocols, non-default ports and lookalike hosts',()=>{
 const ctx=vm.createContext({URL,document:{addEventListener(){}}});
 vm.runInContext(fs.readFileSync(new URL('../dist/social.js',import.meta.url),'utf8'),ctx);
 for(const url of ['javascript:alert(1)','http://x.com/GourabAlive','https://x.com.evil.example','https://evil.example@x.com/a','https://x.com:8443/a']){
  ctx.testUrl=url;assert.equal(vm.runInContext('socialSafe(testUrl,xHosts)',ctx),'');
 }
 ctx.testUrl='https://x.com/GourabAlive';assert.equal(vm.runInContext('socialSafe(testUrl,xHosts)',ctx),ctx.testUrl);
});
