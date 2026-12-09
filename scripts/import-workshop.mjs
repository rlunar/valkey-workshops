#!/usr/bin/env node
// Import the Valkey workshop guide from its Workshop Studio repository.
//
//   node scripts/import-workshop.mjs [--src <path>] [--no-media]
//
// The Workshop Studio repository (WorkshopStudio/valkey-workshops) stays the
// source of truth. This script:
//   1. converts content/**/index.en.md into src/content/docs/**/index.md
//      (directives -> Starlight Markdown, see convert.mjs) and writes
//      src/data/modules.json, which drives the sidebar and the home page;
//   2. converts TENETS.md into /about/tenets/;
//   3. copies the media the pages use (static/diagrams, img, recordings,
//      vendor and the one bootstrap helper the JDBC module links) into
//      public/static/. That folder is gitignored: it is about 430 MB.
//
// The source defaults to the sibling checkout; set WORKSHOP_SRC or --src.

import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import YAML from 'yaml';
import { convertBody } from './convert.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const flag = (name) => args.includes(name);
const option = (name) => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : undefined; };

const SRC = path.resolve(ROOT, option('--src') || process.env.WORKSHOP_SRC || '../../valkey/WorkshopStudio/valkey-workshops');
const DOCS = path.join(ROOT, 'src/content/docs');
const DATA = path.join(ROOT, 'src/data');
const PUBLIC_STATIC = path.join(ROOT, 'public/static');
const MEDIA = ['diagrams', 'img', 'recordings', 'vendor'];
const SINGLE_FILES = ['cfn/bootstrap/configure-jdbc-auth.py'];

if (!fs.existsSync(path.join(SRC, 'contentspec.yaml'))) {
  console.error(`import-workshop: ${SRC} is not the Workshop Studio repository (no contentspec.yaml). Set WORKSHOP_SRC.`);
  process.exit(1);
}

function splitFrontmatter(text, file) {
  const m = /^---\n([\s\S]*?)\n---\n?([\s\S]*)$/.exec(text);
  if (!m) throw new Error(`${file}: no frontmatter`);
  return { meta: YAML.parse(m[1]) || {}, body: m[2] };
}

// This repository is MIT (site) and BSD-3-Clause (workshop code). Refuse any
// page that carries a proprietary AWS copyright notice instead of copying it.
const PROPRIETARY = /Amazon Web Services Content|Amazon\.com,? (?:Inc\. )?(?:and|or) its affiliates|All rights reserved/i;

function writePage(file, meta, body) {
  if (PROPRIETARY.test(body)) throw new Error(`${path.relative(ROOT, file)}: proprietary copyright notice in the source; remove it there first`);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const front = YAML.stringify(meta).trim();
  fs.writeFileSync(file, `---\n${front}\n---\n\n${body}`);
}

function sourceCommit() {
  try {
    return execFileSync('git', ['-C', SRC, 'rev-parse', '--short', 'HEAD'], { encoding: 'utf8' }).trim();
  } catch {
    return 'unknown';
  }
}

// /static/x in a page is static/x in the source repository.
const exists = (urlPath) => urlPath.startsWith('/static/') && fs.existsSync(path.join(SRC, urlPath.slice(1)));

// --- 1. Pages -----------------------------------------------------------------

const contentDir = path.join(SRC, 'content');
const modules = [];

// Generated folders only; src/content/docs/index.mdx and about/ are hand-written.
for (const entry of fs.readdirSync(DOCS, { withFileTypes: true })) {
  if (entry.isDirectory() && entry.name !== 'about') fs.rmSync(path.join(DOCS, entry.name), { recursive: true });
}

let pages = 0;
for (const moduleName of fs.readdirSync(contentDir).sort()) {
  const moduleDir = path.join(contentDir, moduleName);
  if (!fs.statSync(moduleDir).isDirectory()) continue;

  const read = (dir) => {
    const file = path.join(dir, 'index.en.md');
    return { file, ...splitFrontmatter(fs.readFileSync(file, 'utf8'), path.relative(SRC, file)) };
  };
  const convert = (page, outDir) => {
    let body;
    try {
      body = convertBody(page.body, { exists });
    } catch (error) {
      throw new Error(`${path.relative(SRC, page.file)}: ${error.message}`);
    }
    const title = String(page.meta.title ?? moduleName);
    writePage(path.join(DOCS, outDir, 'index.md'), { title, sidebar: { order: Number(page.meta.weight) || 0 } }, body);
    pages++;
    return title;
  };

  const top = read(moduleDir);
  const mod = { slug: moduleName, title: convert(top, moduleName), weight: Number(top.meta.weight) || 0, lessons: [] };
  const hero = path.join(SRC, 'static/img/heroes', `${moduleName}.svg`);
  if (fs.existsSync(hero)) mod.hero = `/static/img/heroes/${moduleName}.svg`;
  const intro = top.body.split('\n').find((l) => l && !/^[!#:\[<|]/.test(l.trim()));
  if (intro) {
    // Plain text: Markdown links become their text, emphasis and code marks go.
    const text = intro.replace(/\[([^\]]+)\]\([^)]*\)/g, '$1').replace(/\*\*|__|`/g, '').trim();
    // First two sentences, so every card is about the same length.
    // A sentence ends at . ! or ? followed by a space and a capital letter.
    mod.summary = text.split(/(?<=[.!?])\s+(?=[A-Z])/).slice(0, 2).join(' ');
  }

  for (const lessonName of fs.readdirSync(moduleDir).sort()) {
    const lessonDir = path.join(moduleDir, lessonName);
    if (!fs.statSync(lessonDir).isDirectory() || !fs.existsSync(path.join(lessonDir, 'index.en.md'))) continue;
    const lesson = read(lessonDir);
    const title = convert(lesson, path.join(moduleName, lessonName));
    const time = /\*\*Time:\*\*\s*(\d+)\s*minutes?/.exec(lesson.body);
    mod.lessons.push({ slug: lessonName, title, weight: Number(lesson.meta.weight) || 0, minutes: time ? Number(time[1]) : null });
  }
  mod.lessons.sort((a, b) => a.weight - b.weight);
  mod.minutes = mod.lessons.reduce((n, l) => n + (l.minutes || 0), 0) || null;
  modules.push(mod);
}
modules.sort((a, b) => a.weight - b.weight);

fs.mkdirSync(DATA, { recursive: true });
fs.writeFileSync(
  path.join(DATA, 'modules.json'),
  JSON.stringify({ source: { repository: 'WorkshopStudio/valkey-workshops', commit: sourceCommit() }, modules }, null, 2) + '\n',
);

// --- 2. Tenets ----------------------------------------------------------------

const tenets = fs.readFileSync(path.join(SRC, 'TENETS.md'), 'utf8').replace(/^# .*\n+/, '');
writePage(
  path.join(DOCS, 'about/tenets.md'),
  { title: 'Workshop tenets', description: 'How every module of the Valkey workshops is built.', sidebar: { order: 1 } },
  convertBody(tenets),
);
pages++;

console.log(`import-workshop: ${pages} pages from ${modules.length} modules (source ${sourceCommit()})`);

// --- 3. Media -----------------------------------------------------------------

if (flag('--no-media')) process.exit(0);

fs.mkdirSync(PUBLIC_STATIC, { recursive: true });
const hasRsync = (() => { try { execFileSync('rsync', ['--version'], { stdio: 'ignore' }); return true; } catch { return false; } })();
for (const dir of MEDIA) {
  const from = path.join(SRC, 'static', dir);
  const to = path.join(PUBLIC_STATIC, dir);
  if (!fs.existsSync(from)) continue;
  if (hasRsync) {
    execFileSync('rsync', ['-a', '--delete', '--exclude', '.gitignore', `${from}/`, `${to}/`]);
  } else {
    fs.rmSync(to, { recursive: true, force: true });
    fs.cpSync(from, to, { recursive: true });
  }
}
for (const file of SINGLE_FILES) {
  const to = path.join(PUBLIC_STATIC, file);
  fs.mkdirSync(path.dirname(to), { recursive: true });
  fs.copyFileSync(path.join(SRC, 'static', file), to);
}
console.log(`import-workshop: media copied to public/static/ (${MEDIA.join(', ')})`);
