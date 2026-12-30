// 問題の答えを content.js とは別の計算で確かめる: node toukei/test.js
const K = require('./content.js'), A = require('assert');
// 正規分布は数値積分(シンプソン)で別計算
const I = z => { const N = 2000, h = z / N, f = x => Math.exp(-x * x / 2) / Math.sqrt(2 * Math.PI); let s = f(0) + f(z); for (let i = 1; i < N; i++) s += f(i * h) * (i % 2 ? 4 : 2); return s * h / 3; };
for (let i = 0; i <= 309; i++) A.equal(K.T(i / 100), +I(i / 100).toFixed(4), 'table ' + i);
const num = h => { const m = h.match(/^<span class="fr"><span>(-?\d+)<\/span><span>(\d+)<\/span><\/span>/); return m ? m[1] / m[2] : parseFloat(h.replace('−', '-').replace('約', '')); };
const nums = h => (h.match(/-?\d+(\.\d+)?/g) || []).map(Number);
const P = z => +I(z).toFixed(4), near = (a, b, e = 1e-4) => A.ok(Math.abs(a - b) <= e, `${a} vs ${b}`);
const mean = (w, k) => w.reduce((s, x, i) => s + x / 10 * i ** k, 0), sd = p => Math.sqrt(p.N * p.p * (1 - p.p));
const V = {
 g1a: (a, p) => near(num(a) + (p.a + p.b + p.c) / 10, 1), g1b: (a, p) => near(num(a), mean(p.w, 1)), g1c: (a, p) => near(num(a), p.w.reduce((s, x, i) => s + x / 10 * (i - mean(p.w, 1)) ** 2, 0)),
 g1d: (a, p) => { let h = 0, t = 0; const N = p.r + p.w; for (let i = 0; i < N; i++) for (let j = 0; j < i; j++) { t++; if ((i < p.r) !== (j < p.r)) h++; } near(num(a), h / t); },
 g2a: (a, p) => near(num(a), p.a * p.e + p.b), g2b: (a, p) => near(num(a), p.a ** 2 * p.v), g2c: (a, p) => near(num(a) ** 2, p.a ** 2 + p.b ** 2),
 g3a: (a, p) => { near(nums(a)[0], p.N * p.p); near(nums(a)[1], sd(p)); },
 g3b: (a, p) => { let h = 0, t = p.q ** p.m; for (let i = 0; i < t; i++) { let c = 0, x = i; for (let j = 0; j < p.m; j++) { if (x % p.q === 0) c++; x = Math.floor(x / p.q); } if (c === p.k) h++; } near(num(a), h / t); },
 g3c: (a, p) => A.deepEqual(nums(a), [p.N, p.p]), g4a: (a, p) => near(num(a) * p.k ** 2 / 2, 1), g4b: (a, p) => near(num(a), (p.x - p.m) / p.s), g4c: (a, p) => near(num(a), .5 - P(p.z)),
 g4e: (a, p) => near((nums(a)[0] - p.m) / p.s, p.z, .006), g5a: (a, p) => { near(nums(a)[0], p.N * p.p); near(nums(a)[1], sd(p)); }, g5b: (a, p) => near(num(a), .5 - P(Math.abs(p.x - p.N * p.p) / sd(p))),
 g6a: (a, p) => near(nums(a)[1], p.s / Math.sqrt(p.N)), g6b: (a, p) => near(num(a), .5 - P(Math.abs(p.x - p.m) * Math.sqrt(p.N) / p.s)), g6c: (a, p) => near(num(a), p.k ** 2), g6d: (a, p) => near(num(a), Math.sqrt(p.p * (1 - p.p) / p.N), 1e-9),
 g7a: (a, p) => { const v = nums(a), h = 1.96 * p.s / Math.sqrt(p.N); near(v[0], p.x - h); near(v[1], p.x + h); }, g7b: (a, p) => { const v = nums(a), h = 1.96 * Math.sqrt(p.p * (1 - p.p) / p.N); near(v[0], p.p - h, 6e-4); near(v[1], p.p + h, 6e-4); }, g7c: (a, p) => near(num(a), 1 / p.k),
 g8b: (a, p) => near(num(a), (p.x - p.e) / p.s), g8c: (a, p) => { A.equal(p.rej, p.z >= (p.two ? 1.96 : 1.64)); A.ok(a.startsWith(p.rej ? '棄却する。' : '棄却しない。')); },
 x1: (a, p) => near(num(a) ** 2, p.N * p.s ** 2), x2: (a, p) => { const w = N => 3.92 * p.s / Math.sqrt(N); A.ok(w(num(a)) <= p.L && w(num(a) - 1) > p.L); }, x3: (a, p) => near(num(a), (p.two ? 2 : 1) * (.5 - P(p.z))),
 x4: (a, p) => near(num(a), p.N * (.5 - P(p.z)), .51), x5: (a, p) => { let s = 0; const N = 1e4; for (let i = 0; i < N; i++) { const x = (i + .5) * p.k / N; s += x * 2 * x / p.k ** 2 * p.k / N; } near(num(a), s); },
 x6: (a, p) => { const z = x => (x - p.N * p.p) / sd(p); A.ok(z(num(a)) >= 1.96 && z(num(a) - 1) < 1.96); },
};
let c = 0;
for (const id in K.SKILLS) for (let i = 0; i < 1500; i++) {
  const q = K.make(id), ok = q.ch.filter(x => x.ok);
  A.equal(q.ch.length, 4); A.equal(ok.length, 1); A.equal(new Set(q.ch.map(x => x.t)).size, 4, id);
  A.ok(!/NaN|undefined|Infinity/.test(JSON.stringify(q)), id + JSON.stringify(q));
  // 数値だけの選択肢は、値としても重複しない
  const v = q.ch.map(x => /^(−?[\d.]+|<span class="fr">.*)$/.test(x.t) ? num(x.t) : x.t); A.equal(new Set(v).size, 4, id + JSON.stringify(q.ch));
  if (id === 'g4d') { const m = q.q.match(/N\((\d+), (\d+)²\).*P\((-?[\d.]+) ≤ X ≤ ([\d.]+)\)/), s = x => { const z = (x - m[1]) / m[2]; return Math.sign(z) * P(Math.abs(z)); }; near(num(ok[0].t), s(+m[4]) - s(+m[3])); }
  else if (V[id]) V[id](ok[0].t, q.p); else A.equal(q.p, undefined, id + ' 未検証');
  c++;
}
for (let i = 0; i < K.KATA.length; i++) for (let j = 0; j < 50; j++) A.equal(K.kata(i).ch.length, 4);
K.EXAMS.forEach(e => { const it = e.parts.flatMap(p => p.i); A.equal(it.reduce((s, x) => s + x[3], 0), 16, e.t); it.forEach(x => { A.equal(new Set(x[1]).size, 4); A.ok(x[1][x[2]] !== undefined && K.SKILLS[x[4]], x[0]); }); });
const terms = [...JSON.stringify(K.GATES).matchAll(/\[\[(.+?)\]\]/g)].map(m => m[1]); terms.forEach(t => A.ok(K.GLOSS[t], t));
// 実戦の数値の別計算
near(.5 - P(.84), .2005); near(.5 - P(1.5), .0668); near(.5 - P(2), .0228); near(2 * P(1.5), .8664); near(2 * (.5 - P(1.8)), .0718);
near(1.96 * Math.sqrt(.55 * .45 / 400), .049, 5e-4); A.equal(Math.ceil(19.6 ** 2), 385); near((500 - 1000 / 3) / 50, 10 / 3);
console.log('OK', c, '問を検算');
