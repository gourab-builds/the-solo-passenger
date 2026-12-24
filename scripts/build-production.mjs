import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {build} from 'esbuild';
import {spawnSync} from 'node:child_process';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const dir=path.join(root,'dist');
// New clones are unconfigured by default. Never overwrite an existing local configuration.
if(!fs.existsSync(path.join(dir,'site-config.js')))fs.copyFileSync(path.join(dir,'site-config.example.js'),path.join(dir,'site-config.js'));
await build({entryPoints:[path.join(root,'src/cloud-client.js')],outfile:path.join(dir,'supabase-client.js'),bundle:true,minify:true,platform:'browser',format:'iife',target:'es2022',legalComments:'eof'});
const buildResult=spawnSync(process.execPath,[path.join(root,'scripts/build-assets.mjs')],{stdio:'inherit'});if(buildResult.status!==0)process.exit(buildResult.status||1);
let html=fs.readFileSync(path.join(dir,'index.html'),'utf8');
const pre='<script defer src="/site-config.js"></script><script defer src="/supabase-client.js"></script>';
html=html.replace(/<script defer src="\/site-config\.js"><\/script><script defer src="\/supabase-client\.js"><\/script>/,'');
html=html.replace('<!-- bundled-assets:start -->','<!-- bundled-assets:start -->'+pre);
fs.writeFileSync(path.join(dir,'index.html'),html);
fs.writeFileSync(path.join(dir,'admin.html'),html.replace('<title>','<meta name="robots" content="noindex,nofollow"><title>'));
console.log('Production static assets built.');
