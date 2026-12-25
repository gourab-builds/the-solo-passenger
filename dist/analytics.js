/* Basic consent mode: Google code is not loaded until the visitor selects Allow. */
(() => {
  'use strict';
  const id = 'G-ZYCMH9PPE8';
  const canonical = 'https://the-solo-passenger.pages.dev/';
  const title = 'The Solo Passenger | Interactive Travel Atlas';
  const key = 'tsp.analytics-consent.v1';
  const disable = 'ga-disable-' + id;
  const panel = document.getElementById('analytics-consent');
  const settings = document.getElementById('analytics-settings');
  if (!panel || !settings || !['/', '/index.html'].includes(location.pathname)) return;
  window[disable] = true;

  let choice = null, started = false;
  try { choice = localStorage.getItem(key); } catch {}
  const setChoice = value => {
    choice = value;
    try { localStorage.setItem(key, value); } catch {}
  };
  // Public production only. Do not load Google's script from previews,
  // admin/API paths, or unrecognised URLs that might carry sensitive data.
  const safePage = () => location.origin + '/' === canonical &&
    location.search === '' && ['', '#atlas', '#trips', '#visits', '#contact-section', '#socials'].includes(location.hash);
  function start() {
    if (choice !== 'allow' || started || !safePage()) return;
    started = true;
    window[disable] = false;
    window.dataLayer = window.dataLayer || [];
    const gtag = function () { window.dataLayer.push(arguments); };
    window.gtag = gtag;
    gtag('consent', 'default', { analytics_storage:'granted', ad_storage:'denied', ad_user_data:'denied', ad_personalization:'denied' });
    gtag('js', new Date());
    const page = { page_location:canonical, page_title:title, page_referrer:'', ignore_referrer:true };
    gtag('config', id, {...page, send_page_view:false, allow_google_signals:false,
      allow_ad_personalization_signals:false, cookie_prefix:'tsp', cookie_expires:15552000,
      cookie_update:false, cookie_flags:'Secure;SameSite=Lax' });
    gtag('event', 'page_view', {...page, send_to:id});
    const script = document.createElement('script');
    script.id = 'tsp-google-analytics';
    script.async = true;
    script.referrerPolicy = 'no-referrer';
    script.src = 'https://www.googletagmanager.com/gtag/js?id=' + id;
    document.head.append(script);
  }
  function eraseCookies() {
    // Delete this site's GA cookies only, including host and domain variants.
    for (const part of document.cookie.split(';')) {
      const name = part.split('=')[0].trim();
      if (!/^(?:_ga(?:_|$)|_?tsp_ga(?:_|$))/.test(name)) continue;
      const expired = name + '=; Max-Age=0; Path=/; SameSite=Lax; Secure';
      document.cookie = expired;
      document.cookie = expired + '; Domain=' + location.hostname;
    }
  }
  function stop() {
    window[disable] = true;
    if (started) {
      document.getElementById('tsp-google-analytics')?.remove();
      eraseCookies();
      // A loaded third-party script cannot reliably be unloaded in-place.
      // Reload with consent disabled, aborting its timers/listeners.
      location.reload();
    } else eraseCookies();
  }
  function hide() { panel.hidden = true; }
  function show(focus = false) {
    panel.hidden = false;
    if (focus) document.getElementById('analytics-decline').focus();
  }
  settings.hidden = false;
  settings.addEventListener('click', () => show(true));
  document.getElementById('analytics-accept').addEventListener('click', () => {
    setChoice('allow'); hide(); start(); settings.focus({preventScroll:true});
  });
  document.getElementById('analytics-decline').addEventListener('click', () => {
    setChoice('decline'); hide(); stop(); settings.focus({preventScroll:true});
  });
  window.addEventListener('storage', event => {
    if (event.key !== key && event.key !== null) return;
    choice = event.newValue;
    if (choice !== 'allow') stop();
    if (choice === 'allow' || choice === 'decline') hide(); else show();
  });
  if (choice === 'allow') start();
  else if (choice === 'decline') eraseCookies();
  else show();
})();
