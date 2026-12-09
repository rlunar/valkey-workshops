// Convert one Workshop Studio Markdown page to Starlight Markdown.
//
// Workshop Studio directives and what they become:
//   :::code{language=L showLineNumbers=…}      fenced code block (Expressive Code)
//   ::::expand{header="…"}                     <details class="vk-expand"><summary>…</summary>
//   ::::::tabs / :::::tab{id label}            <div class="vk-tabs"> / <div class="vk-tab" data-id data-label>
//                                              (public/vk-tabs.js turns them into tabs)
//   :::alert{header type} and ::alert[text]{…} Starlight asides (:::note / :::caution …)
//   :image[alt]{src width}                     <img loading="lazy">
//   :param{key=webAssetsUrl} and
//   :assetUrl{path="…"}                        /static/… on this site
//
// Directives close on a line holding the same number of colons. Code is copied
// verbatim; everything else keeps its Markdown.

const ASIDE = { info: 'note', warning: 'caution', error: 'danger', success: 'tip' };

// HTML that may appear in prose. Any other <word> is a placeholder such as
// <prefix>, which raw HTML would swallow, so it is escaped.
const HTML_TAGS = new Set([
  'a', 'b', 'br', 'code', 'del', 'details', 'div', 'em', 'i', 'img', 'kbd', 'li',
  'ol', 'p', 'pre', 'small', 'span', 'strong', 'sub', 'summary', 'sup', 'table',
  'tbody', 'td', 'th', 'thead', 'tr', 'u', 'ul',
]);

export function parseAttrs(text = '') {
  const attrs = {};
  const re = /([A-Za-z][\w-]*)=(?:"([^"]*)"|([^\s}]+))/g;
  for (let m; (m = re.exec(text)); ) attrs[m[1]] = m[2] ?? m[3];
  return attrs;
}

export function escapeHtml(text) {
  return String(text).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

export function rewriteUrls(text) {
  return text
    .replace(/:param\{key=webAssetsUrl\}/g, '/static/')
    .replace(/:assetUrl\{path="([^"]+)"\}/g, '/static/$1');
}

// Escape <placeholder> outside inline code spans.
function escapePlaceholders(line) {
  return line
    .split(/(`+[^`]*`+)/)
    .map((part, i) =>
      i % 2 ? part : part.replace(/<(\/?)([A-Za-z][\w-]*)([^>]*)>/g, (all, slash, tag) =>
        HTML_TAGS.has(tag.toLowerCase()) ? all : `&lt;${slash}${tag}${all.slice(1 + slash.length + tag.length, -1)}&gt;`,
      ),
    )
    .join('');
}

function fence(lines) {
  const longest = Math.max(2, ...lines.map((l) => (l.match(/`+/g) || []).reduce((n, r) => Math.max(n, r.length), 0)));
  return '`'.repeat(longest + 1);
}

const OPEN = /^(:{3,})([a-z]+)(?:\{(.*)\})?\s*$/;
const LEAF_ALERT = /^::alert\[(.*)\](?:\{(.*)\})?\s*$/;
const IMAGE = /^:image\[(.*?)\]\{(.*)\}\s*$/;

export function convertBody(body) {
  const out = [];
  const stack = []; // { colons, kind }
  const lines = body.split('\n');
  const blank = () => { if (out.length && out[out.length - 1] !== '') out.push(''); };

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const open = OPEN.exec(line);

    if (open && open[2] === 'code') {
      const attrs = parseAttrs(open[3]);
      const code = [];
      for (i++; i < lines.length && lines[i].trim() !== open[1]; i++) code.push(lines[i]);
      const f = fence(code);
      const meta = attrs.showLineNumbers === 'true' ? ' showLineNumbers' : '';
      blank();
      out.push(`${f}${attrs.language || 'text'}${meta}`, ...code, f, '');
      continue;
    }

    if (open) {
      const [, colons, kind, rawAttrs] = [...open];
      const attrs = parseAttrs(rawAttrs);
      blank();
      if (kind === 'expand') {
        out.push(`<details class="vk-expand"${attrs.defaultExpanded === 'true' ? ' open' : ''}><summary>${escapeHtml(rewriteUrls(attrs.header || 'Details'))}</summary>`, '');
      } else if (kind === 'tabs') {
        out.push('<div class="vk-tabs">', '');
      } else if (kind === 'tab') {
        out.push(`<div class="vk-tab" data-id="${escapeHtml(attrs.id || '')}" data-label="${escapeHtml(attrs.label || attrs.id || 'Tab')}">`, '');
      } else if (kind === 'alert') {
        out.push(`:::${ASIDE[attrs.type] || 'note'}${attrs.header ? `[${attrs.header}]` : ''}`);
      } else {
        throw new Error(`unknown directive ${kind} at line ${i + 1}`);
      }
      stack.push({ colons, kind });
      continue;
    }

    const top = stack[stack.length - 1];
    if (top && line.trim() === top.colons) {
      stack.pop();
      if (top.kind === 'alert') out.push(':::', '');
      else { blank(); out.push(top.kind === 'expand' ? '</details>' : '</div>', ''); }
      continue;
    }

    const alert = LEAF_ALERT.exec(line);
    if (alert) {
      const attrs = parseAttrs(alert[2]);
      blank();
      out.push(`:::${ASIDE[attrs.type] || 'note'}${attrs.header ? `[${attrs.header}]` : ''}`, escapePlaceholders(rewriteUrls(alert[1])), ':::', '');
      continue;
    }

    const image = IMAGE.exec(line);
    if (image) {
      const attrs = parseAttrs(image[2]);
      const width = attrs.width ? ` width="${escapeHtml(attrs.width)}"` : '';
      blank();
      out.push(`<img src="${escapeHtml(rewriteUrls(attrs.src))}" alt="${escapeHtml(image[1])}"${width} loading="lazy" decoding="async" />`, '');
      continue;
    }

    if (/^\s*:{2,}[a-z]/.test(line)) throw new Error(`unconverted directive at line ${i + 1}: ${line}`);
    out.push(escapePlaceholders(rewriteUrls(line)));
  }

  if (stack.length) throw new Error(`unclosed ${stack.map((s) => s.kind).join(' > ')}`);
  return out.join('\n').replace(/\n{3,}/g, '\n\n').trim() + '\n';
}
