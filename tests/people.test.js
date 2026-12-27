// The named people: everyone has a source, a stated doubt and a credit for their words, and nobody here is alive.
const { test } = require('node:test'), assert = require('node:assert/strict');
const fs = require('fs'), os = require('os'), path = require('path'), { execFileSync } = require('child_process');
const { PEOPLE, root, read } = require('./load.js');

test('there are a hundred, each with a name of their own in the address', () => {
  assert.equal(PEOPLE.length, 100);
  assert.equal(new Set(PEOPLE.map(p => p.id)).size, 100);
  for (const p of PEOPLE) assert.match(p.id, /^[a-z0-9-]+$/);
});

test('each has a place, a date, a life, a doubt and at least one source', () => {
  for (const p of PEOPLE) {
    for (const k of ['region', 'place', 'name', 'at', 'when', 'text', 'doubt']) assert.ok(typeof p[k] === 'string' && p[k].trim(), `${p.id} has no ${k}`);
    assert.ok(Number.isFinite(p.y) && p.life > 0, `${p.id} has no year or length of life`);
    assert.ok(p.src.length > 0, `${p.id} has no source`);
    for (const [title, url] of p.src) { assert.ok(title, p.id); assert.match(new URL(url).protocol, /^https?:$/); }
  }
});

test('every quotation says who said it, wrote it down or translated it', () => {
  for (const p of PEOPLE) assert.equal(!!p.quote, !!p.by, p.id);
});

test('they are in order of birth, and all of them have died', () => {
  PEOPLE.forEach((p, i) => {
    if (i) assert.ok(p.y >= PEOPLE[i - 1].y, `${p.id} is out of order`);
    assert.ok(p.y + p.life < 2026, `${p.id} could be alive`);
  });
});

test('the finished page and the list are what the source makes', () => {
  const to = fs.mkdtempSync(path.join(os.tmpdir(), 'everyone-')), node = (...a) => execFileSync(process.execPath, a, { encoding: 'utf8', maxBuffer: 1e8 });
  try {
    node(path.join(root, 'src/build.js'), to);
    assert.ok(fs.readFileSync(path.join(to, 'everyone.html'), 'utf8') === read('everyone.html'), 'everyone.html is out of date: npm run build');
    assert.ok(node(path.join(root, 'src/list.js')) === read('PEOPLE.md'), 'PEOPLE.md is out of date: npm run build');
    for (const p of PEOPLE) assert.ok(fs.readFileSync(path.join(to, 'everyone', p.id + '.html'), 'utf8').includes('Sources: '), p.id);
  } finally { fs.rmSync(to, { recursive: true, force: true }); }
});
