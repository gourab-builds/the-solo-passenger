// The owner sign-in uses the same application shell but must not advertise
// itself to search engines or share public-homepage metadata.
export function ownerPageHtml(html) {
  return html
    .replace(/<!-- (analytics|privacy|consent|structured-data|public-fallback):start -->[\s\S]*?<!-- \1:end -->/g, '')
    .replace(/<link\s+rel="canonical"[^>]*>/gi, '')
    .replace(/<meta\s+(?:name="(?:description|robots|google-site-verification|msvalidate[.]01|twitter:[^"]+)"|property="og:[^"]+")[^>]*>/gi, '')
    .replace(/<title>[^<]*<\/title>/i, '<meta name="robots" content="noindex,nofollow"><title>Owner access | The Solo Passenger</title>');
}
