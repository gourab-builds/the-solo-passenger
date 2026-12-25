/* Create a fresh allowlisted static deployment. Never upload the editable dist
   tree wholesale: it can contain private local configuration or backups. */
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const fixed=['_headers','_redirects','_routes.json','index.html','admin.html','404.html','robots.txt','sitemap.xml','llms.txt','analytics.js',
 'supabase-client.js','favicon.ico','favicon.svg','favicon-64.png','apple-touch-icon.png','india-flag.svg',
 'countries.json','world-110.json','world.json','india-110.json','india-50.json',
 ...['arrow','blade','grab','location','precision','rocket','sword','target','wing'].flatMap(n=>['png','svg'].map(ext=>'cursors/'+n+'.'+ext)),
 ...['d3','topojson-client','world-atlas','world-countries'].map(n=>'licenses/'+n+'.txt')];
const optionalArtwork=['companion/chino-natural.webp','social/x-avatar.webp','social/x-banner.webp'];
const secretPattern=/(?:sb_secret_[A-Za-z0-9_-]{15,}|sb_publishable_[A-Za-z0-9_-]{25,}|xkeysib-[A-Za-z0-9_-]{18,}|gh[pousr]_[A-Za-z0-9]{25,}|AIza[A-Za-z0-9_-]{25,}|-----BEGIN [A-Z ]*PRIVATE KEY-----|https:\/\/script\.google\.com\/macros\/s\/[A-Za-z0-9_-]{32,}\/exec|eyJ[A-Za-z0-9_-]{15,}\.[A-Za-z0-9_-]{20,}\.[A-Za-z0-9_-]{20,})/;
export function publicConfig(source){
 const match=source.match(/^\s*(?:\/\/[^\r\n]*[\r\n]+\s*)*window\.ATLAS_CONFIG\s*=\s*Object\.freeze\(\s*\{([\s\S]*?)\}\s*\)\s*;?\s*$/);
 if(!match)throw Error('Invalid site-config.js format. Use the documented four public configuration fields.');
 const out=Object.create(null), allowed=new Set(['supabaseUrl','supabasePublishableKey','contactEnabled','licensedArtwork']);
 const rows=match[1].split(',');
 if(!rows.at(-1).trim())rows.pop();
 for(const row of rows){
   const m=row.match(/^\s*([A-Za-z]+)\s*:\s*(?:"([^"\\]*)"|'([^'\\]*)'|(true|false))\s*$/);
   if(!m||!allowed.has(m[1])||Object.hasOwn(out,m[1]))throw Error('Unexpected or duplicate site configuration field. Do not place private credentials in browser configuration.');
   out[m[1]]=m[4]!==undefined?m[4]==='true':m[2]??m[3];
 }
 const url=out.supabaseUrl??'',key=out.supabasePublishableKey??'';
 if(typeof url!=='string'||typeof key!=='string'||(url&&!/^https:\/\/[a-z0-9-]+\.supabase\.co\/?$/.test(url))||(key&&!/^sb_publishable_[A-Za-z0-9_-]+$/.test(key))||Boolean(url)!==Boolean(key))throw Error('Only a Supabase project URL and browser publishable key are allowed.');
 for(const k of ['contactEnabled','licensedArtwork'])if(Object.hasOwn(out,k)&&typeof out[k]!=='boolean')throw Error('Configuration switches must be true or false.');
 return {supabaseUrl:url,supabasePublishableKey:key,contactEnabled:out.contactEnabled===true,licensedArtwork:out.licensedArtwork!==false};
}
export function prepareDeployment(projectRoot=root){
 const dist=path.resolve(projectRoot,'dist'),realDist=fs.realpathSync(dist),local=path.resolve(projectRoot,'.local');
 fs.mkdirSync(local,{recursive:true});
 if(fs.lstatSync(local).isSymbolicLink())throw Error('Refusing symlinked local staging directory.');
 const sourceFile=f=>{
   const file=path.join(dist,f);
   if(!fs.lstatSync(file).isFile()||!fs.realpathSync(file).startsWith(realDist+path.sep))throw Error('Unsafe static asset: '+f);
   return file;
 };
 // Optional owner-managed IndexNow key lives outside version control.
 // Generate the protocol's exact public proof in the deployment only.
 const indexNowPath=path.join(local,'indexnow-key');
 let indexNowProof=null;
 try {
   const stat=fs.lstatSync(indexNowPath);
   if(!stat.isFile()||stat.isSymbolicLink())throw Error('Unsafe local IndexNow ownership proof.');
   indexNowProof=fs.readFileSync(indexNowPath,'utf8');
   if(!/^[a-f0-9]{32}$/.test(indexNowProof)||indexNowProof.length!==32)throw Error('Invalid local IndexNow ownership proof.');
 } catch(err) { if(err.code!=='ENOENT')throw err; }
 const config=publicConfig(fs.readFileSync(sourceFile('site-config.js'),'utf8'));
 const html=fs.readFileSync(sourceFile('index.html'),'utf8');
 const bundles=[...new Set(html.match(/(?:site\.bundle-[a-f0-9]{12}\.css|(?:app|vendor)\.bundle-[a-f0-9]{12}\.js)/g)||[])];
 if(bundles.length!==3||!['site','app','vendor'].every(kind=>bundles.some(n=>n.startsWith(kind+'.bundle-'))))throw Error('Build first; missing production bundles.');
 const files=[...fixed,...bundles,...(config.licensedArtwork?optionalArtwork.filter(f=>fs.existsSync(path.join(dist,f))):[])];
 const output=fs.mkdtempSync(path.join(local,'deploy-'));
 try{
   for(const f of files){
     const src=sourceFile(f), dest=path.join(output,f);
     if(/\.(?:js|css|html|json|svg|txt|xml)$/.test(f)||f.startsWith('_')){
       if(secretPattern.test(fs.readFileSync(src,'utf8')))throw Error('Possible credential in public asset: '+f);
     }
     fs.mkdirSync(path.dirname(dest),{recursive:true});fs.copyFileSync(src,dest);
   }
   if(indexNowProof)fs.writeFileSync(path.join(output,indexNowProof+'.txt'),indexNowProof,{encoding:'utf8',flag:'wx'});
   fs.writeFileSync(path.join(output,'site-config.js'),'window.ATLAS_CONFIG = Object.freeze('+JSON.stringify(config)+');\n');
   return output;
 }catch(err){fs.rmSync(output,{recursive:true,force:true});throw err;}
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 try{console.log(path.relative(root,prepareDeployment()));}catch(err){console.error(err.message);process.exitCode=1;}
}
