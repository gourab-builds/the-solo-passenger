import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const src=fs.readFileSync(new URL('../dist/app.js',import.meta.url),'utf8');
const templates=fs.readFileSync(new URL('../dist/demo-journeys.js',import.meta.url),'utf8');
const ui=src.slice(0,src.indexOf('function admin()'));
const visibleText=html=>html.replace(/<[^>]*>/g,' ').replace(/\s+/g,' ').trim();

function visitorContext(){
  const ctx=vm.createContext({structuredClone,socialDefault:{},horizonMarkup:()=>'',socialSection:()=>'',contactSection:()=>''});
  vm.runInContext(templates+'\n'+ui,ctx);
  vm.runInContext(`
    byId=new Map([['702',{name:'Singapore',code:'SG',counted:true,region:'Asia'}],['356',{name:'India',code:'IN',counted:true,region:'Asia'}],['392',{name:'Japan',code:'JP',counted:true,region:'Asia'}]]);
    countries=[...byId].map(([id,c])=>({...c,id})); data.trips=structuredClone(demoJourneyTemplates);
    const v=(id,country,trip)=>({id,country,trip,entry:'2025-01-01',exit:'2025-01-02',from:'Example origin',mode:'Flight',entryPoint:'Airport',notes:''});
    data.visits=[v('demo-visit-1','702','demo-singapore-malaysia'),v('demo-visit-2','702','demo-singapore-malaysia'),v('demo-visit-3','356','demo-india'),v('r1','392',''),v('demo-visit-4','392','demo-japan')];
  `,ctx);
  return ctx;
}

test('passport and country cards distinguish real visits and itineraries with natural plurals',()=>{
  const ctx=visitorContext();
  const preview=visibleText(vm.runInContext('recentCountries()',ctx));
  assert.match(preview,/Singapore 2 itinerary entries/);
  assert.match(preview,/India 1 itinerary entry/);
  assert.match(preview,/Japan 1 recorded visit · 1 itinerary entry/);
  assert.match(visibleText(vm.runInContext("countryDetail('356')",ctx)),/1 itinerary entry/);
  assert.match(visibleText(vm.runInContext("countryDetail('392')",ctx)),/1 recorded visit · 1 itinerary entry/);
  const passport=visibleText(vm.runInContext('passport()',ctx));
  assert.match(passport,/1 recorded visit · 4 itinerary entries/);
});

test('all ordinary visitor HTML has natural itinerary wording rather than visible legacy demo labels',()=>{
  const ctx=visitorContext();
  for(const view of ['atlas()','journey()','passport()','recentCountries()', "countryDetail('702')", "countryDetail('356')", "countryDetail('392')"]){
    const text=visibleText(vm.runInContext(view,ctx));
    assert.doesNotMatch(text,/\bdemo\b/i,view);
  }
  assert.equal(vm.runInContext('visitCountLabel(0,0)',ctx),'No entries');
});
