/* Public reader and deliberately separate, non-persistent owner session. */
const atlasConfig=window.ATLAS_CONFIG||{};
const atlasCloud=(()=>{
 let url='',key='';
 try{const u=new URL(atlasConfig.supabaseUrl);if(u.protocol==='https:'&&/^[a-z0-9-]+\.supabase\.co$/.test(u.hostname)&&u.pathname==='/'&&!u.search&&!u.hash&&!u.username&&!u.password)url=u.origin;}catch{}
 if(/^sb_publishable_[A-Za-z0-9_-]+$/.test(atlasConfig.supabasePublishableKey||''))key=atlasConfig.supabasePublishableKey;
 const enabled=Boolean(url&&key&&window.createAtlasClient);
 if(!enabled)return {enabled:false};
 const publicClient=window.createAtlasClient(url,key,{auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false,storageKey:'atlas-public'}});
 const owner=window.createAtlasClient(url,key,{auth:{persistSession:false,autoRefreshToken:true,detectSessionInUrl:false,storageKey:'atlas-owner'}});
 const check=r=>{if(r.error)throw Error(r.error.message||'Cloud request failed');return r.data;};
 return {enabled:true,auth:owner.auth,
   publicRead:async()=>check(await publicClient.from('atlas_public').select('snapshot,published_at,revision').eq('id',1).single()),
   ownerAllowed:async()=>{const r=check(await owner.from('atlas_owners').select('user_id').maybeSingle());return Boolean(r);},
   draftRead:async()=>check(await owner.from('atlas_draft').select('snapshot,revision,updated_at').eq('id',1).single()),
   save:async(snapshot,revision)=>check(await owner.rpc('save_atlas_draft',{p_snapshot:snapshot,p_revision:revision})),
   publish:async(revision)=>check(await owner.rpc('publish_atlas',{p_revision:revision})),
   hide:async()=>check(await owner.rpc('hide_atlas_location')),
   inbox:async()=>check(await owner.from('atlas_contacts').select('id,received_at,name,email,subject,message').order('received_at',{ascending:false}).limit(100)),
   deleteContact:async(id)=>check(await owner.from('atlas_contacts').delete().eq('id',id).select('id'))
 };
})();
