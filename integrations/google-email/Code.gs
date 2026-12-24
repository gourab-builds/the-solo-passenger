// Solo Passenger: accepts only signed, short-lived requests from the website.
// Script property CONTACT_SECRET must be a private 64-character random hex value.
function doPost(e) {
  var response = function(ok) { return ContentService.createTextOutput(JSON.stringify({ok:ok})).setMimeType(ContentService.MimeType.JSON); };
  try {
    if (!e || !e.postData || !e.postData.contents || e.postData.contents.length > 12000) return response(false);
    var properties=PropertiesService.getScriptProperties();
    var secret = properties.getProperty('CONTACT_SECRET');
    var recipient=properties.getProperty('CONTACT_RECIPIENT');
    if(!recipient || recipient.length>160 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(recipient))return response(false);
    if (!secret || !/^[a-f0-9]{64}$/.test(secret)) return response(false);
    var envelope = JSON.parse(e.postData.contents);
    if (typeof envelope.payload !== 'string' || !/^[a-f0-9]{64}$/.test(envelope.sig || '')) return response(false);
    var expected = Utilities.computeHmacSha256Signature(envelope.payload, secret, Utilities.Charset.UTF_8).map(function(n){return ('0'+(n&255).toString(16)).slice(-2);}).join('');
    var diff=0; for(var i=0;i<64;i++) diff|=expected.charCodeAt(i)^envelope.sig.charCodeAt(i);
    if(diff!==0) return response(false);
    var p=JSON.parse(envelope.payload);
    if(!Number.isSafeInteger(p.ts)||Math.abs(Date.now()-p.ts)>120000||!/^[a-f0-9-]{36}$/.test(p.nonce||'')) return response(false);
    if(typeof p.name!=='string'||!p.name.trim()||p.name.length>80||
       typeof p.email!=='string'||p.email.length>160||! /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(p.email)||
       typeof p.subject!=='string'||p.subject.length>120||typeof p.message!=='string'||p.message.length<10||p.message.length>2000) return response(false);
    var lock=LockService.getScriptLock(); if(!lock.tryLock(5000)) return response(false);
    try {
      var cache=CacheService.getScriptCache();
      if(cache.get(p.nonce)||MailApp.getRemainingDailyQuota()<1)return response(false);
      cache.put(p.nonce,'used',300);
      MailApp.sendEmail({to:recipient,replyTo:p.email,name:'The Solo Passenger',subject:'The Solo Passenger | New contact message',body:'Name: '+p.name+'\nReply address: '+p.email+'\nSubject: '+p.subject+'\n\n'+p.message});
      return response(true);
    } finally {lock.releaseLock();}
  } catch(err) {return response(false);}
}
// Run once in the editor to authorize MailApp; this does not send a message.
function authorizeMail() { MailApp.getRemainingDailyQuota(); }
