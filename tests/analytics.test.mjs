import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {ownerPageHtml} from '../scripts/seo.mjs';
const read=file=>readFileSync(new URL('../dist/'+file,import.meta.url),'utf8');
const src=read('analytics.js'), id='G-ZYCMH9PPE8', key='tsp.analytics-consent.v1';
const origin='https://the-solo-passenger.pages.dev';
function boot({saved=null,originOverride=origin,pathname='/',search='',hash='',cookie='',failStorage=false}={}){
 const elements={}, network=[], cookieWrites=[], storageEvents={}, savedData=new Map(saved===null?[]:[[key,saved]]);
 for(const name of ['analytics-consent','analytics-settings','analytics-accept','analytics-decline']){
   elements[name]={hidden:true,listeners:{},addEventListener(event,fn){this.listeners[event]=fn;},focus(){},click(){this.listeners.click?.()}};
 }
 let reloads=0;
 const document={getElementById:name=>elements[name]||null,createElement:()=>({remove(){}}),head:{append(el){network.push(el);elements[el.id]=el;}}};
 Object.defineProperty(document,'cookie',{get:()=>cookie,set:value=>cookieWrites.push(value)});
 const location={origin:originOverride,pathname,search,hash,hostname:new URL(originOverride).hostname,reload(){reloads++}};
 const localStorage={getItem:k=>{if(failStorage)throw Error('blocked');return savedData.get(k)||null;},setItem(k,v){if(failStorage)throw Error('blocked');savedData.set(k,v)}};
 const window={addEventListener(event,cb){storageEvents[event]=cb}};
 vm.runInNewContext(src,{window,document,location,localStorage,Date});
 return {window,network,cookieWrites,elements,savedData,storageEvents,reloads:()=>reloads};
}
test('no consent: no Google script, no tag initialization, no cookies or stored preference',()=>{
 const x=boot();
 assert.equal(x.elements['analytics-consent'].hidden,false);
 assert.equal(x.window['ga-disable-'+id],true);
 assert.equal(x.window.dataLayer,undefined);
 assert.equal(x.network.length,0);
 assert.equal(x.cookieWrites.length,0);
 assert.equal(x.savedData.size,0);
});
test('explicit consent permits a single sanitized event and no ads or signals',()=>{
 const x=boot({hash:'#trips'});
 x.elements['analytics-accept'].click();x.elements['analytics-accept'].click();
 assert.equal(x.network.length,1);
 assert.equal(x.network[0].src,'https://www.googletagmanager.com/gtag/js?id='+id);
 assert.equal(x.network[0].referrerPolicy,'no-referrer');
 const calls=x.window.dataLayer.map(args=>Array.from(args));
 assert.equal(calls.filter(c=>c[0]==='event'&&c[1]==='page_view').length,1);
 const consent=calls.find(c=>c[0]==='consent')[2];
 assert.equal(consent.analytics_storage,'granted');
 for(const k of ['ad_storage','ad_user_data','ad_personalization'])assert.equal(consent[k],'denied');
 for(const call of calls.filter(c=>['config','event'].includes(c[0]))){
   assert.equal(call[2].page_location,origin+'/');assert.equal(call[2].page_referrer,'');
   assert.equal(call[2].page_title,'The Solo Passenger | Interactive Travel Atlas');
 }
 const config=calls.find(c=>c[0]==='config')[2];
 for(const k of ['send_page_view','allow_google_signals','allow_ad_personalization_signals'])assert.equal(config[k],false);
 assert.equal(x.savedData.get(key),'allow');
});
test('decline/revoke persists refusal, disables and removes Google tag, deletes only GA cookies, reloads',()=>{
 const x=boot({cookie:'tsp_ga=1; _ga_ABC=2; unrelated=3'});
 x.elements['analytics-decline'].click();
 assert.equal(x.network.length,0);assert.equal(x.savedData.get(key),'decline');assert.equal(x.reloads(),0);
 assert(x.cookieWrites.every(c=>!c.startsWith('unrelated')));
 x.elements['analytics-settings'].click();x.elements['analytics-accept'].click();
 x.elements['analytics-settings'].click();x.elements['analytics-decline'].click();
 assert.equal(x.savedData.get(key),'decline');assert.equal(x.window['ga-disable-'+id],true);assert.equal(x.reloads(),1);
 const y=boot({saved:'allow'});y.storageEvents.storage({key,newValue:'decline'});
 assert.equal(y.window['ga-disable-'+id],true);assert.equal(y.reloads(),1);
});
test('consent never triggers external tracking on noncanonical origins, query URLs, sensitive hashes or owner routes',()=>{
 for(const options of [{originOverride:'http://127.0.0.1:8080'},{pathname:'/admin'},{pathname:'/admin.html'},{pathname:'/api/contact'},{search:'?email=private@example.com'},{hash:'#access_token=private'}]) {
   const x=boot({saved:'allow',...options});assert.equal(x.network.length,0);
 }
 const x=boot({failStorage:true});assert.equal(x.network.length,0);assert.equal(x.elements['analytics-consent'].hidden,false);
 const y=boot({saved:'decline'});assert.equal(y.network.length,0);assert.equal(y.elements['analytics-consent'].hidden,true);
});
test('owner shell and owner CSP do not include analytics',()=>{
 const owner=ownerPageHtml(read('index.html'));
 assert.doesNotMatch(owner,/analytics\.js|analytics-consent|analytics-settings|Google Analytics/);
 const adminPolicy=read('_headers').split('/admin*')[1].split('/site-config.js')[0];
 assert.doesNotMatch(adminPolicy,/google-analytics\.com|googletagmanager\.com|analytics\.google\.com/);
});
