import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
test('five illustrative trips append without changing existing records or duplicating',()=>{
 const ctx=vm.createContext({structuredClone});
 vm.runInContext(fs.readFileSync(new URL('../dist/demo-journeys.js',import.meta.url),'utf8'),ctx);
 const result=vm.runInContext(`(()=>{let trips=[{id:'real',name:'My actual trip'}];let count=appendDemoJourneys(trips),repeat=appendDemoJourneys(trips);return JSON.stringify({count,repeat,trips,labels:trips.slice(1).map(tripDisplayStatus)})})()`,ctx);
 const {count,repeat,trips,labels}=JSON.parse(result);
 assert.equal(count,5);assert.equal(repeat,0);assert.equal(trips.length,6);assert.equal(trips[0].name,'My actual trip');
 for(const t of trips.slice(1)){assert.ok(!t.name.includes('DEMO'));assert.ok(!/demo|sample|illustrative/i.test(t.description));assert.ok(t.description.length>40);assert.equal(t.stops.length,5);}
 assert.ok(labels.every(x=>x==='Itinerary'));
});

test('legacy itinerary copy updates without altering real trips or owner edits',()=>{
 const ctx=vm.createContext({structuredClone});
 vm.runInContext(fs.readFileSync(new URL('../dist/demo-journeys.js',import.meta.url),'utf8'),ctx);
 const value=vm.runInContext(`(()=>{const legacy={id:'demo-japan',...originalJourneyCopy['demo-japan'],stops:[{id:'stop'}]}, ownerEdit={id:'demo-japan',name:'My own name',description:'My own notes'}, actual={id:'real',name:'Real trip',description:'Real notes'};return JSON.stringify([refreshTemplateCopy(legacy),refreshTemplateCopy(ownerEdit),refreshTemplateCopy(actual)])})()`,ctx);
 const [legacy,edit,actual]=JSON.parse(value);
 assert.equal(legacy.name,'Japan — Tokyo to Osaka');assert.match(legacy.description,/Mount Fuji/);assert.equal(legacy.stops[0].id,'stop');
 assert.equal(edit.name,'My own name');assert.equal(edit.description,'My own notes');assert.equal(actual.name,'Real trip');
});
