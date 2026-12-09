import { test } from 'node:test';
import assert from 'node:assert/strict';
import { convertBody, parseAttrs } from './convert.mjs';

test('attributes: quoted and bare values', () => {
  assert.deepEqual(parseAttrs('header="Expected response" defaultExpanded=false variant=container'), {
    header: 'Expected response', defaultExpanded: 'false', variant: 'container',
  });
});

test('code becomes a fenced block and keeps its text verbatim', () => {
  const out = convertBody(':::code{showCopyAction=true showLineNumbers=false language=bash}\nZADD game:{h1}:board 10 <id>\n:::');
  assert.equal(out, '```bash\nZADD game:{h1}:board 10 <id>\n```\n');
});

test('line numbers and code that contains a fence', () => {
  const out = convertBody(':::code{showLineNumbers=true language=markdown}\n```js\nx\n```\n:::');
  assert.match(out, /^````markdown showLineNumbers\n```js\nx\n```\n````\n$/);
});

test('expand inside tabs, closed by colon count', () => {
  const src = [
    '::::::tabs{variant="container" activeTabId="browser"}',
    ':::::tab{id="browser" label="Browser"}',
    'Use Valkey Admin.',
    ':::::',
    ':::::tab{id="cli" label="CLI"}',
    ':::code{language=bash}',
    'valkey-cli PING',
    ':::',
    '::::expand{header="Expected response" defaultExpanded=false variant=container}',
    ':::code{language=text}',
    'PONG',
    ':::',
    '::::',
    ':::::',
    '::::::',
  ].join('\n');
  const out = convertBody(src);
  assert.match(out, /<div class="vk-tabs">\n\n<div class="vk-tab" data-id="browser" data-label="Browser">\n\nUse Valkey Admin.\n\n<\/div>/);
  assert.match(out, /<details class="vk-expand"><summary>Expected response<\/summary>\n\n```text\nPONG\n```\n\n<\/details>\n\n<\/div>\n\n<\/div>\n$/);
});

test('alerts become Starlight asides', () => {
  assert.equal(convertBody('::alert[Be careful.]{header="First query" type="warning"}'), ':::caution[First query]\nBe careful.\n:::\n');
  assert.equal(convertBody(':::alert{type="info"}\nNote this.\n:::'), ':::note\nNote this.\n:::\n');
});

test('images, asset URLs and placeholders', () => {
  assert.equal(
    convertBody(':image[A "clip"]{src="/static/recordings/a.gif" width=800}'),
    '<img src="/static/recordings/a.gif" alt="A &quot;clip&quot;" width="800" loading="lazy" decoding="async" />\n',
  );
  assert.equal(convertBody('[Open](:param{key=webAssetsUrl}diagrams/kit/index.html)'), '[Open](/static/diagrams/kit/index.html)\n');
  assert.equal(convertBody('[py](:assetUrl{path="cfn/x.py"})'), '[py](/static/cfn/x.py)\n');
  assert.equal(convertBody('Replace <prefix> but not `<id>` or a<br/>b'), 'Replace &lt;prefix&gt; but not `<id>` or a<br/>b\n');
});

test('unknown or unclosed directives fail loudly', () => {
  assert.throws(() => convertBody(':::video{src=x}\n:::'), /unknown directive video/);
  assert.throws(() => convertBody('::::expand{header="x"}\ntext'), /unclosed expand/);
});
