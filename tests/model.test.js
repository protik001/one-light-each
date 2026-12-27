// The arithmetic: how many people had been born by a given year, and where each of them stands.
const { test } = require('node:test'), assert = require('node:assert/strict');
const M = require('./load.js').Model();
const NOW = 2026.99, ALL = Math.floor(M.born(NOW));
const near = (a, b, by, what) => assert.ok(Math.abs(a - b) <= by, `${what}: ${a}, expected ${b}`);

test('the totals are the ones the Population Reference Bureau published', () => {
  const bureau = [[-190000, 2], [-50000, 7856100002], [-8000, 8993889771], [1, 55019222125], [1200, 81610565125], [1650, 94392567578],
    [1750, 97564499091], [1850, 101610739100], [1900, 104510976956], [2022.5, 117020448575]];
  for (const [y, n] of bureau) near(M.born(y), n, 3, 'born by ' + y);
});

test('the count only ever goes up, and stops at the end of the figures', () => {
  let last = 0;
  for (let y = -190000; y < M.END; y += y < -8000 ? 500 : y < 1900 ? 10 : .25) { const n = M.born(y); assert.ok(n >= last, 'fell at ' + y); last = n; }
  near(M.born(2035.5), 118779027464, 3e8, 'by 2035, against the Bureau’s own projection');
  near(M.born(2050.5), 120847437072, 3e8, 'by 2050, against the Bureau’s own projection');
});

test('the year of the nth person is the year in which the count reached n', () => {
  for (const y of [-189000, -65800, -10300, -2600, 2, 700, 1200.5, 1700, 1900.5, 1985, 2026.5, 2075, 2100.4]) near(M.yearOf(M.born(y)), y, 1e-3, 'year');
});

test('every person has one cell, and every cell one person', () => {
  const check = n => { const c = M.cellOf(n); assert.equal(M.personAt(c[0], c[1]), n); };
  for (let n = 1; n < 1e5; n++) check(n);
  for (let i = 1; i < 3e5; i++) check(1 + Math.floor(i * .6180339887498949 % 1 * ALL));
});

test('turning the square into a disc can be undone', () => {
  for (let i = 1; i < 1e4; i++) {
    const x = (i * .7548776662 % 1 - .5) * 3e5, y = (i * .5698402909 % 1 - .5) * 3e5, d = M.toDisc(x, y), s = M.toSquare(d[0], d[1]);
    near(s[0], x, 1e-6, 'x'); near(s[1], y, 1e-6, 'y');
  }
});

test('zooming in shows everybody once and nobody twice', () => {
  // Take a patch of 81 by 81 people, gather every tile at every level that touches it, and count who turns up.
  const X = 1000, Y = -3000, half = 40, seen = new Set();
  for (let L = 0; L <= M.TOP; L++) {
    const span = M.SIZE * 2 ** L, from = v => Math.floor((M.OFF + v - half) / span), to = v => Math.floor((M.OFF + v + half) / span);
    for (let tx = from(X); tx <= to(X); tx++) for (let ty = from(Y); ty <= to(Y); ty++) {
      const t = M.tile(L, tx, ty, ALL);
      for (let i = 0; i < t.count; i++) {
        const [x, y] = M.toSquare(t.data[i * M.F] + t.cx, t.data[i * M.F + 1] + t.cy).map(Math.round);
        if (Math.abs(x - X) > half || Math.abs(y - Y) > half) continue;
        assert.ok(!seen.has(x + ',' + y), `the person at ${x}, ${y} is drawn twice`);
        seen.add(x + ',' + y);
      }
    }
  }
  assert.equal(seen.size, 81 * 81);
});

test('the lengths of life follow the odds they claim to', () => {
  const died = y => { let c = 0; for (let i = 0; i < 1e5; i++) if (M.lifespan(M.born(y) + i * 7, y) < 15) c++; return c / 1e5; };
  near(died(1), .48, .01, 'share who died as children, year 1');
  near(died(1950), .27, .01, 'share who died as children, 1950');
  near(died(2020), .05, .01, 'share who died as children, 2020');
  const n = 48213554020, y = M.yearOf(n);
  assert.equal(M.lifespan(n, y), M.lifespan(n, y), 'the same light always gets the same draw');
});
