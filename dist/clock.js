(()=>{
 'use strict';
 const root=document.getElementById('ist-clock');
 if(!root)return;
 const digits=document.getElementById('ist-digits'),period=document.getElementById('ist-period'),date=document.getElementById('ist-date');
 const zone='Asia/Kolkata';
 const timeFmt=new Intl.DateTimeFormat('en-GB',{timeZone:zone,hour:'2-digit',minute:'2-digit',second:'2-digit',hour12:true});
 const dateFmt=new Intl.DateTimeFormat('en-GB',{timeZone:zone,day:'2-digit',month:'short',year:'numeric'});
 let timer;
 function update(){
   const now=new Date(),p=Object.fromEntries(timeFmt.formatToParts(now).filter(x=>x.type!=='literal').map(x=>[x.type,x.value]));
   const value=p.hour.padStart(2,'0')+':'+p.minute+':'+p.second;
   const ampm=p.dayPeriod.toUpperCase(),day=dateFmt.format(now);
   digits.textContent=value;period.textContent=ampm;date.textContent=day;
   root.dateTime=now.toISOString();root.setAttribute('aria-label',value+' '+ampm+' Indian Standard Time, '+day);
   clearTimeout(timer);if(!document.hidden)timer=setTimeout(update,1000-now.getMilliseconds()+8);
 }
 document.addEventListener('visibilitychange',update);update();
})();
