import {test} from 'node:test';import assert from 'node:assert/strict';import {readFile} from 'node:fs/promises';import {PGlite} from '@electric-sql/pglite';
test('real PostgreSQL: RLS, MFA, draft revisions, publication privacy and contact access',async()=>{
 const db=new PGlite();try{
 const owner='11111111-1111-4111-8111-111111111111',other='22222222-2222-4222-8222-222222222222';
 await db.exec(`create role anon;create role authenticated;create role service_role bypassrls;
 create schema auth;create table auth.users(id uuid primary key);
 insert into auth.users values('${owner}'),('${other}');
 create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
 create function auth.jwt() returns jsonb language sql stable as $$select jsonb_build_object('aal',current_setting('request.jwt.claim.aal',true))$$;
 grant usage on schema auth to authenticated,anon,service_role;`);
 await db.exec(await readFile(new URL('../database/setup.sql',import.meta.url),'utf8'));
 await db.query('insert into public.atlas_owners(user_id) values($1)',[owner]);
 const role=async(r,sub='',aal='')=>{await db.exec('reset role; set role '+r);await db.query("select set_config('request.jwt.claim.sub',$1,false),set_config('request.jwt.claim.aal',$2,false)",[sub,aal]);};
 const count=async(t)=>(await db.query('select count(*)::int n from public.'+t)).rows[0].n;
 await role('anon');assert.equal(await count('atlas_public'),1);await assert.rejects(count('atlas_draft'));await assert.rejects(db.query("update public.atlas_public set revision=1 where id=1"));await assert.rejects(db.query("select user_id from public.atlas_owners"));await assert.rejects(db.query("select public.publish_atlas(0)"));await assert.rejects(db.query("select id from public.atlas_contacts"));
 await role('authenticated',other,'aal2');assert.equal(await count('atlas_draft'),0);assert.equal((await db.query("update public.atlas_public set revision=1 where id=1 returning id")).rows.length,0);assert.equal((await db.query("update public.atlas_draft set revision=1 where id=1 returning id")).rows.length,0);await assert.rejects(db.query("select public.publish_atlas(0)"));assert.equal((await db.query("select id from public.atlas_contacts")).rows.length,0);
 await role('authenticated',owner,'aal1');assert.equal(await count('atlas_draft'),0);assert.equal((await db.query("update public.atlas_public set revision=1 where id=1 returning id")).rows.length,0);assert.equal((await db.query("select id from public.atlas_contacts")).rows.length,0);await assert.rejects(db.query("select public.publish_atlas(0)"));
 await role('authenticated',owner,'aal2');assert.equal(await count('atlas_draft'),1);
 let s={colour:'#198b76',socials:{x:'https://x.com/GourabAlive'},location:{city:'Example City',country:'356',lat:12.9716,lon:77.5946,visibility:'city',trip:'past',updated:'2025-01-02T00:00:00Z'},trips:[{id:'past',name:'Past trip',start:'2025-01-01',end:'2099-01-01',status:'Ongoing',description:'Public description',cover:'india',stops:[{id:'s1',city:'Past city',country:'356',date:'2025-01-01',lat:12.9716,lon:77.5946,mode:'Train'},{id:'s2',city:'Secret future location',country:'356',date:'2099-01-01',lat:1,lon:2,mode:'Flight'}]},{id:'future',name:'Private plan',start:'2099-01-01',status:'Planned',stops:[]}],visits:[{id:'v1',country:'356',entry:'2025-01-01',exit:'2099-01-01',from:'Home',entryPoint:'Public arrival',exitPoint:'Future exit',mode:'Flight',trip:'past',notes:'PRIVATE NOTE'},{id:'v2',country:'392',entry:'2099-01-01',trip:'future'}]};
 assert.equal(Number((await db.query('select public.save_atlas_draft($1,$2) as r',[s,0])).rows[0].r),1);await assert.rejects(db.query('select public.save_atlas_draft($1,0)',[s]));
 let pub=(await db.query('select public.publish_atlas(1) as p')).rows[0].p;assert.equal(pub.trips.length,1);assert.equal(pub.trips[0].stops.length,1);assert.equal(pub.visits.length,1);assert.equal(pub.visits[0].notes,'');assert.equal(pub.location.lat,13);assert.equal(pub.location.lon,77.6);assert.equal(pub.trips[0].end,'');assert.ok(!JSON.stringify(pub).includes('PRIVATE NOTE'));assert.ok(!JSON.stringify(pub).includes('Secret future'));
 await role('anon');let publicRow=(await db.query('select snapshot from public.atlas_public')).rows[0].snapshot;assert.equal(publicRow.location.city,'Example City');
 await role('authenticated',owner,'aal2');assert.equal(Number((await db.query('select public.hide_atlas_location() r')).rows[0].r),2);
 await role('anon');publicRow=(await db.query('select snapshot from public.atlas_public')).rows[0].snapshot;assert.equal(publicRow.location.visibility,'hidden');assert.equal(publicRow.location.city,'');assert.equal(publicRow.location.lat,0);
 await assert.rejects(db.query('select public.accept_atlas_contact($1,$2,$3,$4,$5)',['Tester','test@example.com','','Hello world!', 'a'.repeat(64)]));
 await role('service_role');for(let i=0;i<5;i++)await db.query('select public.accept_atlas_contact($1,$2,$3,$4,$5)',['Tester','test@example.com','','Hello world!', 'a'.repeat(64)]);
 await assert.rejects(db.query('select public.accept_atlas_contact($1,$2,$3,$4,$5)',['Tester','test@example.com','','Hello world!', 'a'.repeat(64)]),/CONTACT_LIMIT/);
 await role('authenticated',other,'aal2');assert.equal((await db.query('select id from public.atlas_contacts')).rows.length,0);
 await role('authenticated',owner,'aal2');assert.equal((await db.query('select id from public.atlas_contacts')).rows.length,5);await assert.rejects(db.query('select rate_tag from public.atlas_contacts'));
 }finally{await db.close();}
});
