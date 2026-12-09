#!/usr/bin/env node
// After `pnpm build`: every same-site href/src in dist/**/*.html must exist in dist/.
// Fails with the first 40 broken references.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const DIST = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../dist');
const broken = [];
let checked = 0;
// CI builds without the media (public/static/ comes from the Workshop Studio
// checkout and is published separately), so /static/ references are skipped
// when dist/static/ is absent.
const hasMedia = fs.existsSync(path.join(DIST, 'static'));
let skipped = 0;

const exists = (urlPath) => {
  const clean = decodeURIComponent(urlPath.split(/[?#]/)[0]);
  const target = path.join(DIST, clean);
  if (clean.endsWith('/')) return fs.existsSync(path.join(target, 'index.html'));
  return fs.existsSync(target) || fs.existsSync(path.join(target, 'index.html'));
};

for (const file of fs.readdirSync(DIST, { recursive: true })) {
  if (!String(file).endsWith('.html')) continue;
  const html = fs.readFileSync(path.join(DIST, String(file)), 'utf8');
  const pageUrl = new URL(`/${String(file).replace(/index\.html$/, '')}`, 'http://site');
  for (const m of html.matchAll(/\s(?:href|src)="([^"]+)"/g)) {
    const raw = m[1].replace(/&amp;/g, '&');
    if (/^(?:[a-z]+:|#|\/\/)/i.test(raw)) continue;
    const url = new URL(raw, pageUrl);
    if (url.origin !== 'http://site') continue;
    if (!hasMedia && url.pathname.startsWith('/static/')) { skipped++; continue; }
    checked++;
    if (!exists(url.pathname)) broken.push(`${file}: ${raw}`);
  }
}

console.log(`check-links: ${checked} references, ${broken.length} broken${hasMedia ? '' : `; ${skipped} /static/ references skipped (no media in dist/)`}`);
if (broken.length) {
  console.log(broken.slice(0, 40).join('\n'));
  process.exit(1);
}
