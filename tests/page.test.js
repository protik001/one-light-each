// The page itself, in a real browser. Needs Playwright (npm install && npx playwright install chromium) and is skipped without it.
const { test, before, after } = require('node:test'), assert = require('node:assert/strict');
const path = require('path'), { pathToFileURL } = require('url'), { root } = require('./load.js');
let chromium; try { ({ chromium } = require('playwright')); } catch (e) {}
const skip = !chromium && 'Playwright is not installed', URL_ = pathToFileURL(path.join(root, 'everyone.html')).href;
const WITH_3D = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'], WITHOUT_3D = ['--disable-gpu', '--disable-3d-apis'];

let with3d, without3d;
before(async () => { if (!skip) [with3d, without3d] = await Promise.all([WITH_3D, WITHOUT_3D].map(args => chromium.launch({ args }))); });
after(() => Promise.all([with3d, without3d].map(b => b && b.close())));

const open = async (browser, hash = '') => {
  const context = await browser.newContext({ viewport: { width: 1280, height: 720 } }), p = await context.newPage(), wrong = [];
  p.on('pageerror', e => wrong.push(e.message));
  p.on('console', m => { if (m.type() === 'error' && !/WebGL|GL Driver/i.test(m.text())) wrong.push(m.text()); });
  await p.goto(URL_ + hash);
  p.state = () => p.evaluate(() => everyone.state());
  // How many pixels are lit on the canvas that is drawn without the graphics card.
  p.lit = () => p.evaluate(() => { const c = document.getElementById('soft'), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 0; i < d.length; i += 4) if (d[i] > 60) n++; return n; });
  p.close = async () => { await context.close(); assert.deepEqual(wrong, []); };
  return p;
};
const settle = p => p.waitForFunction(() => { const s = everyone.state(); return s.tiles > 0 && !s.waiting && !s.busy; }, null, { timeout: 20000 });

test('it draws, and fetches nothing', { skip }, async () => {
  const p = await open(with3d), asked = [];
  p.on('request', r => { if (/^https?:/.test(r.url())) asked.push(r.url()); });
  await p.reload(); await settle(p);
  assert.equal((await p.state()).soft, false);
  assert.deepEqual(asked, []);
  await p.close();
});

test('the walk goes from the first people to today, with the keyboard alone', { skip }, async () => {
  const p = await open(with3d), title = () => p.innerText('#story h2');
  await p.click('#begin'); const first = await title();
  assert.match(first, /190,000/);
  await p.keyboard.press('ArrowRight'); assert.notEqual(await title(), first);
  await p.keyboard.press('ArrowLeft'); assert.equal(await title(), first);
  await p.keyboard.press('Escape'); await p.waitForSelector('#dock', { state: 'visible' });
  assert.ok(await p.isHidden('#story'));
  await p.close();
});

for (const [name, which] of [['with 3D graphics', () => with3d], ['without 3D graphics', () => without3d]]) {
  test('you can find your own light, ' + name, { skip }, async () => {
    const p = await open(which());
    await p.click('#skip'); await p.click('#g-you');
    await p.fill('#f-year', '3000'); await p.click('#find button'); assert.ok(await p.innerText('#err'), 'a year that has not happened is refused');
    await p.fill('#f-year', '1988'); await p.click('#find button');
    await p.waitForSelector('#card', { state: 'visible' }); assert.equal(await p.innerText('#card h2'), 'Me');
    assert.ok(!/1988/.test(p.url()), 'the year stays out of the address');
    await p.close();
  });

  test('a link leads straight to a person, ' + name, { skip }, async () => {
    const p = await open(which(), '#onfim');
    await p.waitForSelector('#card', { state: 'visible' }); assert.match(await p.innerText('#card'), /Onfim/);
    await p.close();
  });
}

test('without 3D graphics the picture is still drawn, and it says why', { skip }, async () => {
  const p = await open(without3d); await settle(p);
  assert.equal((await p.state()).soft, true);
  assert.ok(await p.lit() > 4000);
  await p.click('#plain'); assert.ok((await p.innerText('#why')).length > 5);
  await p.close();
});

test('if the graphics card is taken away, it carries on without', { skip }, async () => {
  const p = await open(with3d); await settle(p);
  await p.evaluate(() => document.getElementById('gl').getContext('webgl').getExtension('WEBGL_lose_context').loseContext());
  await p.waitForFunction(() => everyone.state().soft, null, { timeout: 10000 }); await settle(p);
  await p.waitForTimeout(500); assert.ok(await p.lit() > 4000);
  await p.close();
});

test('every person opens', { skip }, async () => {
  const p = await open(with3d); await p.evaluate(() => { everyone.hold = true; everyone.explore(); });
  const bad = await p.evaluate(() => everyone.PEOPLE.filter(q => { everyone.open(q, true); const c = document.getElementById('card'); return c.hidden || !c.textContent.includes(q.name) || c.querySelectorAll('a[href^="http"]').length < q.src.length; }).map(q => q.id));
  assert.deepEqual(bad, []);
  await p.close();
});
