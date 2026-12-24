/* Social showcase: verified snapshot details are separate from live provider embeds. */
const socialDefault={
 x:'https://x.com/GourabAlive',
 instagram:'https://www.instagram.com/gourab_alive/',
 youtube:'https://www.youtube.com/@thesolopassengervlogs',
 xPost:'https://x.com/GourabAlive/status/2135837852743397652',instagramPost:'',youtubeVideo:'',xAvatar:'',xBanner:'',xBio:'',socialSchema:3
};
function socialSafe(url,hosts){
 try {const u=new URL(String(url||'').trim());if(u.protocol!=='https:'||u.username||u.password||u.port)return '';if(hosts&&!hosts.includes(u.hostname.toLowerCase()))return '';return u.href}catch(e){return ''}
}
const xHosts=['x.com','www.x.com','twitter.com','www.twitter.com'];
const instaHosts=['instagram.com','www.instagram.com'];
const ytHosts=['youtube.com','www.youtube.com','m.youtube.com','youtu.be'];
function socialHandle(url){try{return new URL(url).pathname.split('/').filter(Boolean)[0]||''}catch(e){return ''}}
function youtubeId(url){try{const u=new URL(socialSafe(url,ytHosts));let id=u.hostname==='youtu.be'?u.pathname.split('/')[1]:u.searchParams.get('v')||u.pathname.match(/^\/(?:shorts|embed|live)\/([^/]+)/)?.[1];return /^[A-Za-z0-9_-]{11}$/.test(id||'')?id:''}catch(e){return ''}}
function isXPost(url){try{return /^\/[^/]+\/status\/\d+\/?$/.test(new URL(socialSafe(url,xHosts)).pathname)}catch(e){return false}}
function isInstaPost(url){try{return /^\/(?:p|reel|tv)\/[A-Za-z0-9_-]+\/?$/.test(new URL(socialSafe(url,instaHosts)).pathname)}catch(e){return false}}
const iconX='<svg aria-hidden="true" viewBox="0 0 24 24"><path d="M18.7 2H22l-7.2 8.2L23.3 22h-6.7l-5.2-7.3L5.1 22H1.8l7.6-8.8L1 2h6.9l4.7 6.6zM17.5 19.9h1.8L6.9 4H5L17.5 19.9z" fill="currentColor"/></svg>';
const iconIG='<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.5" cy="6.5" r=".8" fill="currentColor" stroke="none"/></svg>';
const iconYT='<svg aria-hidden="true" viewBox="0 0 24 24"><rect x="2" y="5" width="20" height="14" rx="4" fill="currentColor"/><path d="M10 8.5 16 12l-6 3.5z" fill="#181c2d"/></svg>';
const verifiedIcon='<svg aria-label="Verified on reference screenshot" role="img" viewBox="0 0 20 20" class="verified-mark"><path fill="#219bea" d="M10 0 13 3l4-.2.2 4L20 10l-2.8 3-.2 4-4-.2-3 3-3-3-4 .2-.2-4L0 10l2.8-3 .2-4L7 3z"/><path fill="none" stroke="#061524" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" d="m5.8 10 2.7 2.7 5.5-5.5"/></svg>';
function getSocials(){return {...socialDefault,...(data.socials||{})}}
function socialAnchor(url,text,cls='button'){return url?'<a class="'+cls+' social-direct-link" href="'+E(url)+'" target="_self" rel="noreferrer">'+E(text)+'</a>':'<span class="social-notset">Profile URL not set</span>'}
function socialStats(values){return '<div class="social-stats">'+values.map(([v,l])=>'<div><strong>'+E(v)+'</strong><small>'+E(l)+'</small></div>').join('')+'</div>'}
function socialSection(){
 const s=getSocials(),x=socialSafe(s.x,xHosts),ig=socialSafe(s.instagram,instaHosts),yt=socialSafe(s.youtube,ytHosts);
 const ownX=socialHandle(x).toLowerCase()==='gourabalive',ownIG=socialHandle(ig).toLowerCase()==='gourab_alive';
 const localArt=window.ATLAS_CONFIG?.licensedArtwork!==false;
 const avatar=socialSafe(s.xAvatar)||(ownX&&localArt?'/social/x-avatar.webp':''),banner=socialSafe(s.xBanner)||(ownX&&localArt?'/social/x-banner.webp':'');
 const xname=ownX?'Gourab 🇮🇳':socialHandle(x)||'X profile';
 const xbio=s.xBio||(ownX?'Nation First 🇮🇳\nF1 weekends · Foreign Affairs · Geopolitics 🌐\nTraveler ✈️ · Anime binger · 🚀 Space · Manga analysis':'Follow my thoughts, research and travel updates.');
 return '<section id="social-section" class="reveal social-section"><div class="section-title"><div><div class="kicker">Beyond the map / connect</div><h2 data-text-motion="weight">Follow the journey.</h2></div><p>My stories, photographs and thoughts across the places I share them.</p></div><div class="social-grid">'+
 '<div class="social-card-hit social-card-hit-x"><article class="social-card social-x"><div class="social-cover">'+(banner?'<img src="'+E(banner)+'" alt="X profile banner from the selected reference" loading="lazy" referrerpolicy="no-referrer">':'<div class="social-cover-fallback"></div>')+'<span class="platform-label">'+iconX+' X</span></div><div class="social-profile-body"><div class="social-avatar-row"><div class="social-avatar">'+(avatar?'<img src="'+E(avatar)+'" alt="X profile picture" loading="lazy" referrerpolicy="no-referrer">':'<span>GD</span>')+'</div></div><div class="social-name">'+E(xname)+(ownX?verifiedIcon:'')+'</div><div class="social-handle">'+(x?'@'+E(socialHandle(x)):'Link not configured')+'</div><p class="social-bio">'+E(xbio).replace(/\n/g,'<br>')+'</p>'+
 (ownX?socialStats([['2,291','Posts'],['529','Following'],['150','Followers']])+'<small class="snapshot-disclaimer">Profile snapshot · 24 Dec 2026</small>':'')+
 '<div class="social-buttons">'+socialAnchor(x,'Open X profile')+'</div></div></article></div>'+
 '<div class="social-card-hit social-card-hit-instagram"><article class="social-card social-instagram"><div class="social-platform-top"><span class="platform-icon instagram-icon">'+iconIG+'</span><span class="platform-title">Instagram<small>Travel snapshots</small></span></div><div class="ig-preview"><div class="ig-avatar">'+(ownIG&&localArt?'<img src="/social/x-avatar.webp" alt="Instagram profile picture from reference" loading="lazy">':'<span>GD</span>')+'</div><div><h3>'+E(ownIG?'Gourab | Travel Enthusiast 🌎':ig?socialHandle(ig):'Instagram profile')+'</h3><p class="social-handle">'+(ig?'@'+E(socialHandle(ig)):'Link not configured')+'</p></div></div>'+
 (ownIG?socialStats([['64','Posts'],['1,226','Followers'],['637','Following']])+'<small class="snapshot-disclaimer">Profile snapshot · 24 Dec 2026</small><p class="social-description">राधे राधे 💙 | होइहि सोइ जो राम रचि राखा 🧡<br>📍 Jura–Tempest Federation ☁️<br>🌐 On a journey to 197 🗺️</p>':'<p class="social-description">Little moments from faraway places. Photos, reels and memories along the road.</p>')+'<div class="social-buttons">'+socialAnchor(ig,'Open Instagram')+(isInstaPost(s.instagramPost)?'<button type="button" class="button primary" data-embed="instagram" aria-expanded="false" aria-controls="social-content">Featured post</button>':'')+'</div></article></div>'+
 '<div class="social-card-hit social-card-hit-youtube"><article class="social-card social-youtube"><div class="social-platform-top"><span class="platform-icon youtube-icon">'+iconYT+'</span><span class="platform-title">YouTube<small>Travel films</small></span></div><'+(yt?'a class="yt-poster social-direct-link" href="'+E(yt)+'" target="_self" rel="noreferrer" aria-label="Open YouTube channel"':'div class="yt-poster"')+'><div class="yt-ring"><svg aria-hidden="true" viewBox="0 0 40 40"><path d="M15 10 30 20 15 30z" fill="currentColor"/></svg></div><div class="yt-poster-caption">THE SOLO PASSENGER<small>TRAVEL JOURNAL</small></div></'+(yt?'a':'div')+'><h3>The Solo Passenger</h3>'+(yt?'<p class="social-handle">'+E(socialHandle(yt))+'</p>':'')+'<p class="social-description">Travel vlogs, full journeys and stories behind every destination.</p><div class="social-buttons">'+socialAnchor(yt,'Open YouTube')+(youtubeId(s.youtubeVideo)?'<button type="button" class="button primary" data-embed="youtube" aria-expanded="false" aria-controls="social-content">Watch featured vlog</button>':'')+'</div>'+(!yt?'<small class="snapshot-disclaimer">Channel URL can be added in Owner settings.</small>':'')+'</article></div></div>'+
 '<div class="social-content panel" id="social-content" hidden></div><p class="social-privacy">Social links open directly on their original platforms. Profile figures are dated snapshots, not live counts.</p></section>';
}
function socialFields(){
 const s=getSocials();return '<div class="full social-settings-heading"><h3>Social showcase</h3><p class="small-muted">Profile links, optional new profile image URLs, and featured content. Set image URLs you own or are licensed to publish.</p></div>'+
 field('X profile URL','x',s.x,'url')+field('Instagram profile URL','instagram',s.instagram,'url')+field('YouTube channel URL','youtube',s.youtube,'url')+
 field('Instagram post or reel URL (optional)','instagramPost',s.instagramPost,'url')+field('YouTube video URL (optional)','youtubeVideo',s.youtubeVideo,'url')+
 field('X avatar image URL (optional)','xAvatar',s.xAvatar,'url')+field('X banner image URL (optional)','xBanner',s.xBanner,'url')+'<label class="full">X bio override (optional)<textarea name="xBio">'+E(s.xBio||'')+'</textarea></label>';
}
function validateSocials(o){
 const keys=[['x',xHosts],['instagram',instaHosts],['youtube',ytHosts],['xPost',xHosts],['instagramPost',instaHosts],['youtubeVideo',ytHosts],['xAvatar',null],['xBanner',null]];
 for(const [k,hosts] of keys){if(o[k]&&!socialSafe(o[k],hosts))return 'Use an HTTPS link from the correct social platform.'}
 if(o.xPost&&!isXPost(o.xPost))return 'Use a direct X post URL.';
 if(o.instagramPost&&!isInstaPost(o.instagramPost))return 'Use a direct Instagram post or reel URL.';
 if(o.youtubeVideo&&!youtubeId(o.youtubeVideo))return 'Use a direct YouTube video URL.';
 return '';
}
function closeSocialEmbed(){}
document.addEventListener('click',e=>{const b=e.target.closest('[data-embed]');if(!b)return;e.preventDefault();const s=getSocials(),u=b.dataset.embed==='instagram'?socialSafe(s.instagramPost,instaHosts):socialSafe(s.youtubeVideo,ytHosts);if(u)location.assign(u);});
