import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
const dir=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../dist');
const read=f=>fs.readFileSync(path.join(dir,f),'utf8');
const css=['style.css','studio.css','liquid.css','identity.css','clock.css','social.css','hover.css','floating-glass.css','companion.css','context-cursors.css','contact.css','responsive.css','intro.css','text-motion.css','loading.css','owner.css','analytics.css'];
const vendor=['d3.min.js','topojson.min.js'];
const app=['india-boundary.js','studio.js','social.js','demo-journeys.js','cloud.js','contact.js','app.js','owner.js','liquid.js','smooth-scroll.js','clock.js','floating-glass.js','companion.js','responsive.js','intro.js','text-motion.js'];
const content={
 'site.css':css.map(f=>'/* '+f+' */\n'+read(f)).join('\n'),
 'vendor.js':vendor.map(read).join('\n;\n'),
 'app.js':"'use strict';\nwindow.atlasCountryMeta="+JSON.stringify(JSON.parse(read('countries.json')))+";\n"+app.map(f=>'/* '+f+' */\n'+read(f)).join('\n;\n')
};
const names={};
for(const [kind,body] of Object.entries(content)){
 const [base,ext]=kind.split('.');const hash=createHash('sha256').update(body).digest('hex').slice(0,12);
 const file=base+'.bundle-'+hash+'.'+ext;names[kind]=file;fs.writeFileSync(path.join(dir,file),body);
}
let html=read('index.html');
const head='<!-- bundled-assets:start --><link rel="stylesheet" href="'+names['site.css']+'"><link rel="preload" href="world-110.json" as="fetch" crossorigin="anonymous"><link rel="preload" href="india-110.json" as="fetch" crossorigin="anonymous"><script defer src="'+names['vendor.js']+'"></script><script defer src="'+names['app.js']+'"></script><!-- bundled-assets:end -->';
if(html.includes('<!-- bundled-assets:start -->')){
 html=html.replace(/<!-- bundled-assets:start -->[\s\S]*?<!-- bundled-assets:end -->/,head);
}else{
 html=html.replace(/<link rel="stylesheet" href="[^"]+\.css">/g,'');
 html=html.replace(/<script src="[^"]+\.js"><\/script>/g,'');
 html=html.replace('</head>',head+'</head>');
}
fs.writeFileSync(path.join(dir,'index.html'),html);
for(const name of fs.readdirSync(dir))if(/^(site|vendor|app)\.bundle-[0-9a-f]{12}\.(css|js)$/.test(name)&&!Object.values(names).includes(name))fs.unlinkSync(path.join(dir,name));
for(const [kind,name] of Object.entries(names)) console.log(kind,name,fs.statSync(path.join(dir,name)).size+' bytes');
