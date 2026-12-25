import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {ownerPageHtml} from '../scripts/seo.mjs';

const read = file => readFileSync(new URL('../dist/' + file, import.meta.url), 'utf8');
const root = 'https://the-solo-passenger.pages.dev/';

test('public metadata agrees with the canonical HTTPS homepage', () => {
  const html = read('index.html');
  assert(html.includes('<link rel="canonical" href="' + root + '">'));
  assert(html.includes('<meta property="og:url" content="' + root + '">'));
  assert(html.includes('<title>The Solo Passenger | Interactive Travel Atlas</title>'));
  assert.match(html, /<meta name="description" content="[^"]{100,180}">/);
  assert.match(html, /<meta name="robots" content="index,follow,max-image-preview:large">/);
  assert.doesNotMatch(html.match(/<head>[\s\S]*?<\/head>/i)[0], /noindex/i);
});
test('sitemap contains only canonical public pages and robots advertises it', () => {
  const xml = read('sitemap.xml');
  assert.deepEqual([...xml.matchAll(/<loc>([^<]*)<\/loc>/g)].map(m => m[1]), [root]);
  assert.match(xml, /xmlns="http:\/\/www\.sitemaps\.org\/schemas\/sitemap\/0\.9"/);
  const robots = read('robots.txt');
  assert.match(robots, /^User-agent: \*$/m);
  assert.match(robots, /^Disallow: \/admin$/m);
  assert.match(robots, /^Disallow: \/api\/$/m);
  assert(robots.includes('Sitemap: ' + root + 'sitemap.xml'));
});
test('owner shell has exactly one noindex directive and no public canonical or verification tags', () => {
  const publicHtml = read('index.html').replace('</head>', '<meta name="google-site-verification" content="test"><meta name="msvalidate.01" content="test"></head>');
  const owner = ownerPageHtml(publicHtml).match(/<head>[\s\S]*?<\/head>/i)[0];
  assert.match(owner, /<title>Owner access \| The Solo Passenger<\/title>/i);
  assert.equal((owner.match(/name="robots"/gi)||[]).length,1);
  assert.match(owner, /<meta name="robots" content="noindex,nofollow">/i);
  assert.doesNotMatch(owner, /rel="canonical"|name="description"|property="og:|name="twitter:|google-site-verification|msvalidate\.01/i);
  assert.match(read('_headers'), /\/admin\*\s+[\s\S]*?X-Robots-Tag: noindex, nofollow/);
  assert.match(read('404.html'), /name="robots" content="noindex/i);
});
