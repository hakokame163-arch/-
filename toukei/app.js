{
const K = window.TK, { GATES, SKILLS, KATA, EXAMS, FORM, TRAPS, GLOSS, CAUSE, T, n } = K;
const $ = s => document.querySelector(s), main = $('#main');
const esc = s => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const terms = h => h.replace(/\[\[(.+?)\]\]/g, (_, t) => `<button type="button" class="term" data-term="${t}">${t}</button>`);

// ---- 日付(端末の現地日付)----
const EXAM = new Date(2027, 0, 17);
const day0 = (d = new Date()) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
const key = (add = 0) => { const d = day0(); d.setDate(d.getDate() + add); return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`; };
const left = () => Math.round((EXAM - day0()) / 864e5);

// ---- 記録 ----
const LS = 'shiniki-v1', RUN = 'shiniki-run';
const blank = () => ({ v: 1, ts: 0, gates: {}, skills: {}, causes: {}, exams: {}, mixed: 0, plan: null, memo: [], past: {}, days: {} });
const read = k => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };
const write = (k, v) => { try { v ? localStorage.setItem(k, JSON.stringify(v)) : localStorage.removeItem(k); } catch {} };
let S = { ...blank(), ...(read(LS) || {}) }, run = read(RUN), ref = null, timer, busy = false, again = false;
function save() { S.ts = Date.now(); write(LS, S); clearTimeout(timer); timer = setTimeout(push, 1200); }
const keep = () => write(RUN, run);
async function push() {
  if (!ref) return; if (busy) { again = true; return; }
  busy = true; try { await ref.set({ json: JSON.stringify(S), ts: S.ts }); } catch {}
  busy = false; if (again) { again = false; push(); }
}
async function pull() {
  if (!ref) return false;
  try {
    const s = await ref.get(), d = s.exists ? s.data() : null;
    if (!d && s.metadata?.fromCache) return false;
    if (d && d.ts > S.ts) { S = { ...blank(), ...JSON.parse(d.json) }; write(LS, S); if (!run) show(); }
    else if (S.ts > (d?.ts || 0)) push();
    return true;
  } catch { return false; }
}
(async () => { // 端末間の同期。使えない環境では端末内の保存だけで動く
  try {
    if (!window.claude?.use) return;
    const [db, user] = await Promise.all([claude.use('db'), claude.use('user')]);
    const id = db && user && await user.id(); if (!id) return;
    ref = db.doc(`data/users/${id}/progress`);
    if (!await pull()) ref = null;
  } catch { ref = null; }
})();
document.addEventListener('visibilitychange', () => { if (!document.hidden) { pull(); if (!run) show(); } });

// ---- 復習と弱点 ----
const ids = g => Object.keys(SKILLS).filter(i => SKILLS[i].g === g && !SKILLS[i].adv), ADV = Object.keys(SKILLS).filter(i => SKILLS[i].adv);
const sk = i => S.skills[i] ||= { ok: 0, ng: 0, box: 0, due: null, rec: '' };
const streak = i => (S.skills[i]?.rec.match(/1*$/) || [''])[0].length;
const isWeak = i => (S.skills[i]?.rec || '').includes('0') && streak(i) < 3;
const weak = () => Object.keys(S.skills).filter(i => SKILLS[i] && isWeak(i)).sort((a, b) => S.skills[b].ng - S.skills[a].ng);
const due = () => Object.keys(S.skills).filter(i => SKILLS[i] && S.skills[i].due && S.skills[i].due <= key());
function record(i, ok, cause) {
  S.days[key()] = (S.days[key()] || 0) + 1;
  if (cause) S.causes[cause] = (S.causes[cause] || 0) + 1;
  if (!i) return save();
  const s = sk(i); ok ? s.ok++ : s.ng++; s.rec = (s.rec + (ok ? 1 : 0)).slice(-6);
  if (!ok) { s.box = 0; s.due = key(1); }
  else { const first = !s.due || s.due <= key(); if (first) { s.box = Math.min(3, s.box + 1); const d = [1, 3, 7][s.box - 1]; s.due = key(d); if (d >= left() && left() > 1) s.due = key(left() - 1); } }
  save();
}
const cleared = g => !!S.gates[g]?.clear, nextGate = () => GATES.find(g => !cleared(g.n))?.n;

// ---- 今日の計画。残り日数から毎日組み直す ----
function plan() {
  if (S.plan?.date === key()) return S.plan;
  const D = left(), t = [], L = GATES.filter(g => !cleared(g.n)).map(g => g.n), ex = EXAMS.map((_, i) => i).filter(i => !S.exams[i]);
  if (due().length) t.push({ k: 'review' });
  if (D <= 1) t.push({ k: 'form' }, { k: 'trap' });
  else {
    if (L.length) L.slice(0, Math.min(3, Math.ceil(L.length / Math.max(1, D - 9)))).forEach(g => t.push({ k: 'gate', a: g }));
    else if (S.mixed < 2) t.push({ k: 'mixed' });
    if (ex.length && (!L.length && S.mixed || D <= 5)) ex.slice(0, L.length ? 1 : Math.min(2, Math.ceil(ex.length / Math.max(1, D - 2)))).forEach(e => t.push({ k: 'exam', a: e }));
    if (!ex.length) { const e = Object.entries(S.exams).sort((a, b) => a[1].best - b[1].best)[0]; if (e[1].best < 16) t.push({ k: 'exam', a: +e[0] }); t.push({ k: 'past' }); }
    if (weak().length) t.push({ k: 'weak' });
  }
  return S.plan = { date: key(), t, done: [] };
}
const tk = t => t.k + (t.a ?? '');
const done = k => { const p = plan(); if (!p.done.includes(k)) p.done.push(k); save(); };
const TASK = {
  review: () => ['復習', '前に解いた型を、違う数値でもう一度', 5], gate: a => [`門${a} ${GATES[a-1].name}`, GATES[a-1].tag, 20],
  mixed: () => ['全門の混合ドリル', '10問で穴を探す', 8], exam: a => [`実戦 ${EXAMS[a].t}`, '12分で解いて、解説を読む', 20],
  weak: () => ['追加課題', '弱点の型を3問連続正解まで', 5], past: () => ['過去問', '第5問を本番と同じ条件で', 20], form: () => ['公式の暗記確認', '隠して言えるか試す', 8], trap: () => ['ひっかけの最終確認', '12個を読む', 5],
};
function go(k, a) {
  if (k === 'review') return start('復習', due().slice(0, 6).map(K.make), { k: 'review' });
  if (k === 'gate') return location.hash = 'gate-' + a;
  if (k === 'mixed') return start('全門の混合ドリル', K.shuffle(Object.keys(SKILLS).filter(i => !SKILLS[i].adv)).slice(0, 10).map(K.make), { k: 'mixed' });
  if (k === 'exam') return location.hash = 'exam-' + (+a + 1);
  if (k === 'weak') return location.hash = 'extra';
  if (k === 'past') return location.hash = 'past';
  if (k === 'form' || k === 'trap') { done(k); return location.hash = k; }
  if (k === 'pre') return start(`門${a} 力だめし`, K.shuffle(ids(+a)).slice(0, 2).map(K.make), { k, g: +a });
  if (k === 'test') { const l = K.shuffle(ids(+a)); return start(`門${a} 確認テスト`, [0,1,2,3,4].map(i => K.make(l[i % l.length])), { k, g: +a }); }
  if (k === 'drill') { const l = K.shuffle(ids(+a)); return start(`門${a} ドリル`, [...Array(10)].map((_, i) => K.make(l[i % l.length])), { k, g: +a }); }
  if (k === 'kata') return start('型の見抜き', K.shuffle(KATA.map((_, i) => i)).slice(0, 10).map(K.kata), { k });
  if (k === 'words') { const l = ['g8d','g7d','x7','g8a','g8c','g2d'], q = []; for (let i = 0; q.length < 8 && i < 200; i++) { const x = K.make(l[i % l.length]); if (!q.some(y => y.q === x.q)) q.push(x); } return start('結論の言い回し', q, { k }); }
  if (k === 'streak') return start(SKILLS[a].t, [K.make(a)], { k, s: a });
  if (k === 'five') { let l = [...new Set([...due(), ...weak()])]; const seen = Object.keys(S.skills).filter(i => SKILLS[i]); if (l.length < 4) l = [...new Set([...l, ...K.shuffle(seen.length > 3 ? seen : [...ids(1), ...ids(2)])])]; return start('5分モード', l.slice(0, 5).map(K.make), { k }); }
}

// ---- 問題を解く ----
function start(title, qs, mode) {
  if (!qs.length) return location.hash = 'today';
  run = { title, qs, mode, i: 0, ans: [], t0: Date.now(), back: location.hash.slice(1) || 'today' }; keep();
  location.hash === '#quiz' ? show() : location.hash = 'quiz';
}
function quiz() {
  if (!run) return location.replace('#today');
  if (run.end) return result();
  const q = run.qs[run.i], a = run.ans[run.i], m = run.mode, st = m.k === 'streak';
  main.innerHTML = `<div class="wrap"><div class="row" style="justify-content:space-between"><b>${run.title}</b><button type="button" data-quit>中断</button></div>
  <p class="sub">${st ? `3問連続正解で完了。いま${run.st || 0}問連続` : `${run.i + 1} / ${run.qs.length}問`}</p><div class="bar"><i style="width:${st ? (run.st || 0) / 3 * 100 : (run.i + (a != null)) / run.qs.length * 100}%"></i></div>
  <div class="q">${q.q}</div><div class="ch">${q.ch.map((c, i) => `<button type="button" data-ans="${i}" ${a != null ? 'disabled' : ''} class="${a != null ? c.ok ? 'good' : i === a ? 'bad' : '' : ''}">${c.t}</button>`).join('')}</div>
  <div id="fb" aria-live="polite">${a != null ? feedback(q, a) : ''}</div></div>`;
}
function feedback(q, a) {
  const c = q.ch[a], last = run.mode.k === 'streak' ? run.st >= 3 : run.i + 1 >= run.qs.length;
  return `<div class="fb ${c.ok ? 'good' : ''}"><b class="h">${c.ok ? '正解' : '不正解'}</b>${c.ok ? '' : `<p>${c.w}</p><p class="sub">ミスの種類: ${CAUSE[c.c]}</p>`}<p>${q.s}</p></div>
  <div class="row"><button type="button" class="main" data-next>${last ? '結果を見る' : '次の問題'}</button>${c.ok ? '' : `<button type="button" data-peek="${q.g}">教科書の門${q.g}を見る</button>`}</div>`;
}
function answer(i) {
  if (run.ans[run.i] != null) return;
  const q = run.qs[run.i], c = q.ch[i]; run.ans[run.i] = i; run.st = c.ok ? (run.st || 0) + 1 : 0;
  record(q.skill, !!c.ok, c.c); keep(); quiz(); $('[data-next]').focus({ preventScroll: true }); $('#fb').scrollIntoView({ block: $('#fb').offsetHeight > innerHeight - 160 ? 'start' : 'nearest' });
}
function next() {
  const m = run.mode;
  if (m.k === 'streak' && run.st < 3) run.qs.push(K.make(m.s));
  if (run.i + 1 < run.qs.length) { run.i++; keep(); quiz(); scrollTo(0, 0); return; }
  const ok = run.ans.filter((a, i) => run.qs[i].ch[a].ok).length, N = run.qs.length;
  run.end = { ok, N, sec: Math.round((Date.now() - run.t0) / 1000) };
  if (m.k === 'pre' && ok === N || m.k === 'test' && ok >= 4) {
    S.gates[m.g] = { ...S.gates[m.g], clear: key() }; run.end.pass = 1;
    if (m.k === 'pre') ids(m.g).forEach(i => { const s = sk(i); s.due ||= key(1); }); // 飛ばした型は翌日の復習で確かめる
    done('gate' + m.g);
  }
  if (m.k === 'review' || m.k === 'five') done('review');
  if (m.k === 'mixed') { S.mixed++; done('mixed'); }
  if (m.k === 'streak') done('weak');
  save(); keep(); quiz(); scrollTo(0, 0);
}
function result() {
  const { ok, N, sec, pass } = run.end, m = run.mode, ng = [...new Set(run.qs.filter((q, i) => !q.ch[run.ans[i]].ok && q.skill).map(q => q.skill))];
  const head = m.k === 'streak' ? '課題を完了' : pass ? `門${m.g}を突破` : m.k === 'test' ? 'あと少し' : m.k === 'pre' ? '教科書から始めましょう' : '終了';
  const msg = m.k === 'streak' ? '3問連続で正解しました。' : pass ? (m.k === 'pre' ? '2問とも正解です。教科書は飛ばせます。残りの型は明日の復習で確かめます。' : m.g < 8 ? '次の門へ進めます。' : '8つの門をすべて回ったら、混合ドリルと実戦へ進みます。') : m.k === 'test' ? '合格は5問中4問です。間違えた型の教科書を見直して、もう一度挑戦しましょう。' : m.k === 'pre' ? '5分で読めます。その後、確認テストへ進みます。' : m.k === 'kata' ? '目標は1問10秒以内で全問正解です。' : 'お疲れさまでした。';
  const nx = pass && m.g < 8 ? `<button type="button" class="main" data-leave="gate-${m.g + 1}">門${m.g + 1}へ</button>` : m.k === 'pre' && !pass ? `<button type="button" class="main" data-leave="gate-${m.g}">教科書を読む</button>` : m.k === 'test' && !pass ? `<button type="button" class="main" data-go="test" data-a="${m.g}">もう一度</button><button type="button" data-leave="gate-${m.g}">教科書を見る</button>` : m.k === 'kata' || m.k === 'words' || m.k === 'drill' ? `<button type="button" class="main" data-go="${m.k}" data-a="${m.g || ''}">もう一度</button>` : '';
  main.innerHTML = `<div class="wrap"><h1>${head}</h1><div class="score">${ok}<small style="font-size:26px"> / ${N}問</small></div><p>${msg}</p><p class="sub">所要時間 ${Math.floor(sec / 60)}分${sec % 60}秒${m.k === 'kata' ? `(1問 ${n(sec / N, 1)}秒)` : ''}</p>
  ${ng.length && m.k !== 'streak' ? `<h2>追加課題に入れた型</h2><ul class="list">${ng.map(weakRow).join('')}</ul>` : ''}<div class="row" style="margin-top:22px">${nx}<button type="button" data-leave="today">今日の画面へ</button></div></div>`;
}
const weakRow = i => `<li><div><b>${SKILLS[i].t}</b><small>門${SKILLS[i].g} ${GATES[SKILLS[i].g-1].name}。いま${Math.min(3, streak(i))}問連続正解</small></div><button type="button" data-go="streak" data-a="${i}">解く</button></li>`;

// ---- 画面 ----
const PDF = z => Math.exp(-z * z / 2);
function hero() { // 正規分布の山と8つの鳥居
  const W = 720, H = 250, hill = [],  X = z => W / 2 + z * 118, Y = z => H - 46 - PDF(z) * 158, pts = []; for (let z = -3.2; z <= 3.2; z += .1) pts.push(`${X(z).toFixed(1)},${Y(z).toFixed(1)}`);
  return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="正規分布の山に並ぶ8つの門"><circle cx="${W/2}" cy="78" r="66" fill="#e0402e"/>
  ${GATES.map((g, i) => { const z = -2.45 + i * .7, x = X(z), y = Math.max(Y(z - .16), Y(z + .16)) + 3, c = cleared(g.n), nx = nextGate() === g.n, f = c ? '#f4c64f' : '#ffffff'; hill.push(`<text x="${x}" y="${y+27}" text-anchor="middle" font-size="24" font-weight="700" fill="var(--ink)">${g.n}</text>`); return `<a href="#gate-${g.n}" aria-label="門${g.n} ${g.name}${c ? ' 突破済み' : ''}"><rect x="${x-38}" y="${y-52}" width="76" height="98" fill="transparent"/><g fill="${f}" ${c || nx ? '' : 'opacity=".5"'}><path d="M${x-29} ${y-45}Q${x} ${y-38} ${x+29} ${y-45}L${x+27} ${y-36}Q${x} ${y-31} ${x-27} ${y-36}Z"/><rect x="${x-21}" y="${y-26}" width="42" height="5"/><path d="M${x-17} ${y-36}h6v37h-7zM${x+11} ${y-36}h6l1 37h-7z"/></g></a>`; }).join('')}<g pointer-events="none"><polygon points="-900,${H + 9} -900,${H - 45} ${pts.join(' ')} 1620,${H - 45} 1620,${H + 9}" fill="var(--bg)"/>${hill.join('')}</g></svg>`;
}
const VIEW = {
  today() {
    const p = plan(), D = left(), c = GATES.filter(g => cleared(g.n)).length, tot = Object.values(S.skills).reduce((a, s) => [a[0] + s.ok, a[1] + s.ok + s.ng], [0, 0]);
    const cur = p.t.find(t => !p.done.includes(tk(t))), min = p.t.filter(t => !p.done.includes(tk(t))).reduce((s, t) => s + TASK[t.k](t.a)[2], 0);
    main.innerHTML = `<section class="hero"><div class="in"><h1>${D > 0 ? `数学の本番まで${D}日` : D === 0 ? '今日が本番です' : '共通テスト本番は終了'}</h1><p>${c < 8 ? `${c ? `${c}つの門を突破。次は` : '最初は'}門${nextGate()}「${GATES[nextGate()-1].name}」です。` : '8つの門をすべて突破。あとは実戦で仕上げます。'}</p>${hero()}</div></section>
    <div class="wrap">${run && !run.end ? `<div class="fb"><b>途中の「${run.title}」があります</b><div class="row"><button type="button" class="main" data-hash="quiz">続きから</button></div></div>` : ''}
    <h2 style="margin-top:4px">今日やること${min ? ` <span class="sub">約${min}分</span>` : ''}</h2>${p.t.length ? `<ul class="list">${p.t.map(t => { const [a, b, m] = TASK[t.k](t.a), d = p.done.includes(tk(t)); return `<li class="${d ? 'done' : ''}"><div><b>${a}</b><small>${b}(約${m}分)</small></div><button type="button" class="${t === cur ? 'main' : ''}" data-go="${t.k}" data-a="${t.a ?? ''}">${d ? 'もう一度' : '始める'}</button></li>`; }).join('')}</ul>` : ''}
    ${!cur ? `<p>今日の分は終わりです。${nextGate() ? `余力があれば<a href="#gate-${nextGate()}">門${nextGate()}</a>へ進めます。` : '余力があれば<a href="#extra">追加課題</a>へ。'}</p>` : ''}
    <div class="row" style="margin-top:16px"><button type="button" data-go="five">5分モード</button><span class="sub">時間がない日は、弱点5問だけ</span></div>
    <div class="stats"><div><strong>${S.days[key()] || 0}</strong><span>今日解いた問題</span></div><div><strong>${tot[1] ? Math.round(tot[0] / tot[1] * 100) + '%' : '−'}</strong><span>通算の正答率</span></div><div><strong>${Object.values(S.exams).filter(e => e.best === 16).length} / 5</strong><span>実戦で満点の題</span></div></div></div>`;
  },
  book() { main.innerHTML = `<div class="wrap"><h1>教科書</h1><p>1章5分。知っている章は「力だめし」2問で飛ばせます。</p><ul class="list">${GATES.map(g => `<li><div><b><a href="#gate-${g.n}">門${g.n} ${g.name}</a></b><small>${g.tag}</small></div><span class="sub">${cleared(g.n) ? '突破' : ''}</span></li>`).join('')}</ul></div>`; },
  practice() {
    main.innerHTML = `<div class="wrap"><h1>演習</h1><h2>実戦5題</h2><p>本番と同じ16点満点のオリジナル問題です。目標は12分です。</p><ul class="list">${EXAMS.map((e, i) => `<li><div><b>${e.t}</b><small>${e.sub}${S.exams[i] ? `<br>最高 ${S.exams[i].best}点、前回 ${S.exams[i].last}点(${Math.ceil(S.exams[i].sec / 60)}分)` : ''}</small></div><button type="button" data-go="exam" data-a="${i}">解く</button></li>`).join('')}</ul>
    <h2>満点のための訓練</h2><ul class="list"><li><div><b>型の見抜き</b><small>問題文だけ読んで、使う道具を選ぶ10問</small></div><button type="button" data-go="kata">解く</button></li><li><div><b>結論の言い回し</b><small>検定と信頼区間の、正しい言い方を選ぶ8問</small></div><button type="button" data-go="words">解く</button></li><li><div><b>全門の混合ドリル</b><small>どの門か伏せたまま10問</small></div><button type="button" data-go="mixed">解く</button></li></ul>
    <h2>門ごとのドリル</h2><ul class="list">${GATES.map(g => `<li><div><b>門${g.n} ${g.name}</b><small>数値が毎回変わる10問</small></div><button type="button" data-go="drill" data-a="${g.n}">解く</button></li>`).join('')}</ul>
    <h2>過去問</h2><p>最後の仕上げは本物で。<a href="#past">過去問の使い方と記録</a></p></div>`;
  },
  extra() {
    const w = weak(), c = Object.entries(S.causes).sort((a, b) => b[1] - a[1]), mx = c[0]?.[1];
    main.innerHTML = `<div class="wrap"><h1>追加課題</h1><p>間違えた型がここに自動で入ります。3問連続で正解すると消えます。</p><h2>弱点から出た課題</h2>${w.length ? `<ul class="list">${w.map(weakRow).join('')}</ul>` : '<p class="sub">いまはありません。ドリルや実戦で間違えると、ここに出ます。</p>'}
    ${c.length ? `<h2>ミスの内訳</h2>${c.map(([k, v]) => `<div class="cause"><span>${CAUSE[k]}</span><i style="width:${v / mx * 100}%"></i><b>${v}</b></div>`).join('')}` : ''}
    <h2>満点への上乗せ課題</h2><p>基本の後に差がつく型です。門を一周してから取り組みましょう。</p><ul class="list">${ADV.map(i => `<li><div><b>${SKILLS[i].t}</b><small>門${SKILLS[i].g}の発展${streak(i) >= 3 ? '。完了' : ''}</small></div><button type="button" data-go="streak" data-a="${i}">${streak(i) >= 3 ? 'もう一度' : '解く'}</button></li>`).join('')}</ul>
    <h2>自分で足す課題</h2><form id="memoForm" class="row"><input type="text" id="memoIn" maxlength="80" aria-label="課題の内容" placeholder="例: 2026年 第5問を解き直す"><button class="main">追加</button></form><ul class="list" style="margin-top:12px">${S.memo.map((m, i) => `<li class="${m.d ? 'done' : ''}"><label class="row" style="flex-wrap:nowrap"><input type="checkbox" id="memo-${i}" data-memo="${i}" ${m.d ? 'checked' : ''}><b>${esc(m.t)}</b></label><button type="button" data-del="${i}" aria-label="${esc(m.t)}を削除">削除</button></li>`).join('')}</ul></div>`;
  },
  ref() {
    main.innerHTML = `<div class="wrap"><h1>資料</h1><div class="jump"><a href="#form">公式</a><a href="#trap">ひっかけ</a><a href="#words">用語</a><a href="#past">過去問</a></div>
    <section id="s-form"><div class="row" style="justify-content:space-between"><h2>公式シート</h2><button type="button" data-hide aria-pressed="false">隠して暗記</button></div><div id="formBox"><ul class="list forms">${FORM.map(([a, b, g]) => `<li><div><b>${a}</b><small>門${g}</small></div><button type="button" class="ans">${b}</button></li>`).join('')}</ul></div></section>
    <section id="s-trap"><h2>ひっかけ図鑑</h2><ul class="list">${TRAPS.map(([a, b, g]) => `<li><div><b>${a}</b><small style="font-size:16px;color:var(--ink)">→ ${b}</small></div><a href="#gate-${g}">門${g}</a></li>`).join('')}</ul></section>
    <section id="s-words"><h2>用語と記号</h2>${Object.entries(GLOSS).map(([a, b]) => `<details><summary>${a}</summary><p>${b}</p></details>`).join('')}</section>
    <section id="s-past"><h2>過去問</h2><p>ここのオリジナル問題は練習用です。仕上げは、大学入試センターが公開している本物で行います。<a href="https://www.dnc.ac.jp/">大学入試センターのサイト</a></p><p>第5問「統計的な推測」を12分で解き、採点して印をつけます。2024年以前は「数学Ⅱ・B」の「確率分布と統計的な推測」で、仮説検定は範囲外でした。信頼区間までの練習に使えます。</p><ul class="list">${['2026年 数学ⅡBC 第5問','2025年 数学ⅡBC 第5問','2024年 数学ⅡB 第3問','2023年 数学ⅡB 第3問','2022年 数学ⅡB 第3問'].map((t, i) => `<li><label class="row"><input type="checkbox" id="past-${i}" data-past="${i}" ${S.past[i] ? 'checked' : ''}><b>${t}</b></label></li>`).join('')}</ul></section></div>`;
  },
  gate(g) {
    const G = GATES[g-1];
    main.innerHTML = `<div class="wrap"><div class="jump">${GATES.map(x => `<a href="#gate-${x.n}" class="${x.n === g ? 'on' : ''}">${x.n} ${x.short}</a>`).join('')}</div>
    <h1 style="margin-top:14px">門${g} ${G.name}</h1><p>${G.tag}。${cleared(g) ? '突破済みです。' : ''}</p>${cleared(g) ? '' : `<div class="row"><button type="button" data-go="pre" data-a="${g}">力だめし2問</button><span class="sub">2問とも正解なら、この章は飛ばせます</span></div>`}
    <h2>結論</h2><div class="key">${terms(G.key)}</div><h2>なぜそうなるか</h2>${terms(G.why)}<div class="fig" id="fig"></div>
    <h2>例題</h2><div class="ex">${G.ex}<details><summary>解き方を見る</summary>${G.sol}</details></div><h2>よくあるミス</h2><div class="miss">${G.miss}</div>
    <h2>確認テスト</h2><p>5問中4問正解で突破です。数値は毎回変わります。</p><div class="row"><button type="button" class="main" data-go="test" data-a="${g}">確認テストを始める</button><button type="button" data-go="drill" data-a="${g}">ドリル10問</button></div></div>`;
    figure($('#fig'), G.fig, g);
  },
  exam(i) {
    const E = EXAMS[i]; if (!run || run.mode.k !== 'exam' || run.mode.e !== i) {
      if (!E) return location.replace('#practice');
      main.innerHTML = `<div class="wrap"><h1>${E.t}</h1><p>${E.sub}</p><p>16点満点、目標12分。始めると時間を計ります。正規分布表は右上からいつでも開けます。紙と鉛筆を用意しましょう。</p><button type="button" class="main" data-exam="${i}">始める</button></div>`; return; }
    const R = run.end; let k = 0;
    main.innerHTML = `<div class="wrap">${R ? `<h1>${E.t}</h1><div class="score">${R.pt}<small style="font-size:26px"> / 16点</small></div><p>${R.pt === 16 ? '満点です。' : '間違えた設問の型は、追加課題に入りました。'} 所要時間 ${Math.floor(R.sec / 60)}分${R.sec % 60}秒${R.sec > 720 ? '。次は12分以内を目指しましょう。' : '。'}</p><div class="row"><button type="button" class="main" data-leave="extra">追加課題へ</button><button type="button" data-leave="practice">演習へ戻る</button></div>` : `<div class="timer"><span id="clock"></span><button type="button" data-quit>中断</button></div><h1 style="margin-top:16px">${E.t}</h1>`}
    ${E.parts.map((p, a) => `<h2>(${a + 1})</h2>${p.h}${p.i.map(x => { const j = k++, v = run.ans[j]; return `<fieldset><legend><b>問${j + 1}</b> ${x[0]} <span class="sub">${x[3]}点</span></legend><div class="ch">${x[1].map((c, o) => `<button type="button" data-ex="${j}" data-o="${o}" ${R ? 'disabled' : ''} aria-pressed="${v === o}" class="${R ? o === x[2] ? 'good' : v === o ? 'bad' : '' : ''}">${c}</button>`).join('')}</div>${R ? `<div class="fb ${v === x[2] ? 'good' : ''}"><b>${v === x[2] ? '正解' : v == null ? '無回答' : '不正解'}</b><p>${x[5]}</p><button type="button" data-peek="${SKILLS[x[4]].g}">教科書の門${SKILLS[x[4]].g}を見る</button></div>` : ''}</fieldset>`; }).join('')}`).join('')}
    ${R ? '' : `<p class="sub" id="leftQ"></p><button type="button" class="main" data-submit>採点する</button>`}</div>`;
    tick();
  },
};
const items = i => EXAMS[i].parts.flatMap(p => p.i);
function tick() {
  const c = $('#clock'); if (!c || !run) return; const r = 720 - Math.floor((Date.now() - run.t0) / 1000), a = Math.abs(r);
  c.textContent = `${r < 0 ? '超過 ' : '残り '}${Math.floor(a / 60)}:${String(a % 60).padStart(2, '0')}`;
  const u = items(run.mode.e).length - Object.keys(run.ans).filter(k => run.ans[k] != null).length; $('#leftQ').textContent = u ? `未回答が${u}問あります。` : '全問回答済みです。';
}
setInterval(tick, 1000);
function submit() {
  const e = run.mode.e, it = items(e); let pt = 0;
  it.forEach((x, j) => { const ok = run.ans[j] === x[2]; if (ok) pt += x[3]; record(x[4], ok); });
  const sec = Math.round((Date.now() - run.t0) / 1000), o = S.exams[e]; run.end = { pt, sec };
  S.exams[e] = { best: Math.max(pt, o?.best || 0), last: pt, sec }; done('exam' + e); keep(); show();
}

// ---- 動く図 ----
function figure(box, kind, g) {
  const W = 520, H = 230, B = 190, slider = (id, l, a, b, s, v) => `<label for="f-${id}">${l}<input type="range" id="f-${id}" min="${a}" max="${b}" step="${s}" value="${v}"><output id="o-${id}"></output></label>`;
  const val = id => { const v = +$('#f-' + id).value; $('#o-' + id).textContent = v; return v; };
  const tx = (x, y, t, a = 'middle', c = 'var(--ink)') => `<text x="${x}" y="${y}" text-anchor="${a}" font-size="19" fill="${c}">${t}</text>`;
  const setup = (ctl, draw, cap) => { box.innerHTML = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${cap}"></svg><p id="figT" style="text-align:center;font-weight:700" aria-live="polite"></p>${ctl}`; const d = () => { const [s, t] = draw(); box.querySelector('svg').innerHTML = s; $('#figT').innerHTML = t; }; box.oninput = d; box.onclick = e => { if (e.target.dataset.draw) d(); }; d(); };
  const curve = (f, a, b, X, Y, fill) => { let p = ''; for (let i = 0; i <= 100; i++) { const x = a + (b - a) * i / 100; p += `${i ? 'L' : 'M'}${X(x).toFixed(1)} ${Y(f(x)).toFixed(1)}`; } return fill ? `<path d="${p}L${X(b)} ${B}L${X(a)} ${B}Z" fill="${fill}"/>` : `<path d="${p}" fill="none" stroke="var(--ink)" stroke-width="2.5"/>`; };
  const axis = `<path d="M10 ${B}H${W - 10}" stroke="var(--sub)"/>`;
  const X = z => W / 2 + z * 72, Y = p => B - p * 165;
  if (kind === 'bars') setup(slider('r', '赤玉の数', 1, 5, 1, 3) + slider('w', '白玉の数', 1, 5, 1, 2), () => {
    const r = val('r'), w = val('w'), all = K.C(r + w, 2), c = [w > 1 ? K.C(w, 2) : 0, r * w, r > 1 ? K.C(r, 2) : 0], e = (c[1] + 2 * c[2]) / all, v = (c[1] + 4 * c[2]) / all - e * e, x = i => 110 + i * 150;
    return [axis + c.map((k, i) => `<rect x="${x(i) - 40}" y="${B - k / all * 150}" width="80" height="${k / all * 150}" fill="var(--red)"/>${tx(x(i), B - k / all * 150 - 7, `${k}/${all}`)}${tx(x(i), B + 32, `X=${i}`)}`).join('') + `<path d="M${x(e)} ${B + 2}l-9 14h18z" fill="var(--ok)"/>`, `2個取り出す。青い三角がつり合いの位置 E(X) = ${n(e, 2)}、V(X) = ${n(v, 2)}`]; }, '赤玉の個数の確率分布');
  if (kind === 'linear') setup(slider('a', 'a 倍する', 1, 3, .5, 2) + slider('b', 'b を足す', -3, 3, 1, 1), () => {
    const a = val('a'), b = val('b'), x = v => W / 2 + v * 24, pt = [-2, -1, -1, 0, 0, 0, 1, 1, 2], dots = (f, y, c) => { const cnt = {}; return pt.map(p => { const v = f(p), k = cnt[v] = (cnt[v] || 0) + 1; return `<circle cx="${x(v)}" cy="${y - k * 17}" r="7" fill="${c}"/>`; }).join('') + `<path d="M10 ${y}H510" stroke="var(--sub)"/><path d="M${x(f(0))} ${y + 2}l-7 11h14z" fill="${c}"/>`; };
    return [tx(10, 26, '元の X', 'start') + dots(p => p, 88, 'var(--ok)') + tx(10, 130, 'aX + b', 'start') + dots(p => a * p + b, 200, 'var(--red)'), `平均は ${b >= 0 ? '+' : '−'}${Math.abs(b)} ずれる。分散は ${n(a * a, 2)} 倍、標準偏差は ${a} 倍`]; }, 'aX+bによる平均と散らばりの変化');
  if (kind === 'binom') setup(slider('n', '回数 n', 5, 100, 5, g === 3 ? 10 : 50) + slider('p', '確率 p', .1, .9, .1, .5), () => {
    const N = val('n'), p = val('p'), m = N * p, s = Math.sqrt(m * (1 - p)), P = []; let l = N * Math.log(1 - p); for (let k = 0; k <= N; k++) { P.push(Math.exp(l)); l += Math.log((N - k) / (k + 1) * p / (1 - p)); }
    const lo = Math.max(0, Math.floor(m - 4 * s)), hi = Math.min(N, Math.ceil(m + 4 * s)), w = 480 / (hi - lo + 1), mx = Math.max(...P), x = k => 20 + (k - lo + .5) * w; let o = axis;
    for (let k = lo; k <= hi; k++) o += `<rect x="${x(k) - w * .42}" y="${B - P[k] / mx * 150}" width="${w * .84}" height="${P[k] / mx * 150}" fill="var(--red)"/>`;
    o += curve(k => Math.exp(-((k - m) ** 2) / 2 / s / s) / s / Math.sqrt(2 * Math.PI), Math.max(lo - .5, m - 4 * s), Math.min(hi + .5, m + 4 * s), x, y => B - y / mx * 150) + tx(x(lo), B + 24, lo) + tx(x(hi), B + 24, hi) + tx(x(m), B + 24, `平均 ${n(m, 1)}`);
    return [o, `平均 np = ${n(m, 1)}、標準偏差 = ${n(s, 2)}。黒い線は同じ平均と分散の正規分布`]; }, '二項分布の棒グラフと正規分布の曲線');
  if (kind === 'normal') setup(slider('z', 'z の値', 0, 3, .1, 1.5), () => {
    const z = val('z'), t = T(z);
    return [curve(PDF, 0, z, X, Y, 'var(--red)') + curve(PDF, z, 3.4, X, Y, 'var(--gold)') + axis + curve(PDF, -3.4, 3.4, X, Y) + tx(X(0), B + 24, '0') + (z > .3 ? tx(X(z), B + 24, z) : '') + tx(505, 40, '朱: 表の値', 'end') + tx(505, 62, '黄: z 以上', 'end'), `P(0 ≤ Z ≤ ${z}) = ${t.toFixed(4)}、P(Z ≥ ${z}) = 0.5 − ${t.toFixed(4)} = ${(.5 - t).toFixed(4)}`]; }, '標準正規分布の面積');
  if (kind === 'sample') setup(slider('n', '大きさ n', 1, 100, 1, 25), () => {
    const N = val('n'), s = 10 / Math.sqrt(N), x = v => W / 2 + (v - 50) * 7.6, h = Math.min(1, .32 + s / 40), f = v => Math.exp(-((v - 50) ** 2) / 2 / s / s);
    return [curve(f, Math.max(18, 50 - 3.4 * s), Math.min(82, 50 + 3.4 * s), x, y => B - y * 165, 'var(--red)') + axis + curve(v => Math.exp(-((v - 50) ** 2) / 200) * .32, 18, 82, x, y => B - y * 165) + tx(x(50), B + 24, 50) + tx(x(30), B + 24, 30) + tx(x(70), B + 24, 70) + tx(505, 30, '黒線: 1個の値', 'end') + tx(505, 52, '朱: 標本平均', 'end'), `標本平均の標準偏差 = 10 ÷ √${N} = ${n(s, 2)}`]; }, '標本の大きさと標本平均の分布(高さは見やすさのため調整)');
  if (kind === 'ci') setup(`<div class="row" style="justify-content:center"><button type="button" class="main" data-draw="1">標本を20回取り直す</button></div>`, () => {
    let o = '', hit = 0; for (let i = 0; i < 20; i++) { let s = 0; for (let j = 0; j < 12; j++) s += Math.random(); s -= 6; const ok = Math.abs(s) <= 1.96; hit += ok; const y = 14 + i * 9.4; o += `<path d="M${W/2 + (s - 1.96) * 52} ${y}H${W/2 + (s + 1.96) * 52}" stroke="${ok ? 'var(--ok)' : 'var(--red)'}" stroke-width="${ok ? 3 : 5}"/><circle cx="${W/2 + s * 52}" cy="${y}" r="3.2" fill="var(--ink)"/>`; }
    return [`<path d="M${W/2} 4V206" stroke="var(--ink)" stroke-dasharray="5 4"/>` + o + tx(W/2, 224, '本当の母平均 m'), `20本中 ${hit}本が m を含んだ。動くのは区間のほう`]; }, '95%信頼区間を20回作った様子');
  if (kind === 'test') setup(slider('z', '計算した z', 0, 3, .05, 1.8), () => {
    const z = val('z'), half = (cx, c, two) => { const x = v => cx + v * 36, y = p => B - p * 130; return curve(PDF, c, 3.3, x, y, 'var(--red)') + (two ? curve(PDF, -3.3, -c, x, y, 'var(--red)') : '') + `<path d="M${x(-3.4)} ${B}H${x(3.4)}" stroke="var(--sub)"/>` + curve(PDF, -3.3, 3.3, x, y) + `<path d="M${x(z)} ${B}V46" stroke="var(--ok)" stroke-width="3"/>` + tx(cx, 26, two ? '両側検定' : '片側検定') + tx(x(c), B + 24, c); };
    return [half(130, 1.96, 1) + half(390, 1.64, 0), `両側では${z >= 1.96 ? '棄却する' : '棄却しない'}。片側では${z >= 1.64 ? '棄却する' : '棄却しない'}`]; }, '両側検定と片側検定の棄却域(有意水準5%)');
}

// ---- ダイアログ ----
function dialog(h) { $('#dlgBody').innerHTML = h; if (!$('#dlg').open) $('#dlg').showModal(); $('#dlg').scrollTop = 0; }
const table = () => dialog(`<h2 style="margin-top:0">正規分布表</h2><p class="sub">値は P(0 ≤ Z ≤ z)。縦が小数第1位まで、横が小数第2位。例: z = 1.96 は「1.9」の行、「.06」の列で 0.4750</p><div class="scroll"><table class="z"><tr><th>z</th>${[...Array(10)].map((_, i) => `<th>.0${i}</th>`).join('')}</tr>${[...Array(31)].map((_, r) => `<tr><th>${(r / 10).toFixed(1)}</th>${[...Array(10)].map((_, c) => `<td>${T((r * 10 + c) / 100).toFixed(4)}</td>`).join('')}</tr>`).join('')}</table></div>`);
const peek = g => { const G = GATES[g-1]; dialog(`<h2 style="margin-top:0">門${g} ${G.name}</h2><div class="key">${G.key.replace(/\[\[|\]\]/g, '')}</div><h3>例題</h3>${G.ex}${G.sol}<h3>よくあるミス</h3>${G.miss}`); };

// ---- 移動と操作 ----
const NAV = [['today', '今日'], ['book', '教科書'], ['practice', '演習'], ['extra', '追加課題'], ['ref', '資料']];
function show() {
  const h = location.hash.slice(1) || 'today', [a, b] = h.split('-'), sec = ['form', 'trap', 'words', 'past'].includes(h);
  if (h === 'quiz') quiz(); else if (a === 'gate' && GATES[b-1]) VIEW.gate(+b); else if (a === 'exam' && EXAMS[b-1]) VIEW.exam(b - 1); else if (sec) VIEW.ref(); else (VIEW[h] && h !== 'gate' && h !== 'exam' ? VIEW[h] : VIEW.today)();
  const cur = a === 'gate' ? 'book' : a === 'exam' || a === 'quiz' ? 'practice' : sec ? 'ref' : NAV.some(x => x[0] === h) ? h : 'today', w = weak().length;
  $('#nav').innerHTML = NAV.map(([k, t]) => `<a href="#${k}" ${k === cur ? 'aria-current="page"' : ''}><span>${t}${k === 'extra' && w ? `<i>${w}</i>` : ''}</span></a>`).join('');
  if (sec) $('#s-' + h).scrollIntoView(); else scrollTo(0, 0);
}
addEventListener('hashchange', () => { show(); main.focus({ preventScroll: true }); });
const leave = h => { run = null; keep(); location.hash === '#' + h ? show() : location.hash = h; };
document.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
  if (d.go) return go(d.go, d.a); if (d.ans) return answer(+d.ans); if ('next' in d) return next(); if (d.leave) return leave(d.leave); if (d.hash) return run?.mode.k === 'exam' ? location.hash = 'exam-' + (run.mode.e + 1) : location.hash = d.hash;
  if ('quit' in d) return leave(run?.back === 'quiz' ? 'today' : run?.back || 'today');
  if (d.exam) { run = { title: '実戦 ' + EXAMS[d.exam].t, mode: { k: 'exam', e: +d.exam }, ans: {}, t0: Date.now(), back: 'practice' }; keep(); return show(); }
  if (d.ex) { run.ans[d.ex] = +d.o; keep(); b.parentNode.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x === b)); return tick(); }
  if ('submit' in d) return submit(); if (d.peek) return peek(+d.peek); if (d.term) return dialog(`<h2 style="margin-top:0">${d.term}</h2><p>${GLOSS[d.term]}</p>`);
  if (d.del) { S.memo.splice(+d.del, 1); save(); return show(); }
  if ('hide' in d) { const on = $('#formBox').classList.toggle('hide'); b.setAttribute('aria-pressed', on); b.textContent = on ? 'すべて表示' : '隠して暗記'; $('#formBox').querySelectorAll('.show').forEach(x => x.classList.remove('show')); return; }
  if (b.classList.contains('ans')) b.classList.toggle('show');
  if (b.id === 'tblBtn') table(); if (b.id === 'dlgClose') $('#dlg').close();
});
document.addEventListener('change', e => { const d = e.target.dataset; if (d.memo) { S.memo[d.memo].d = e.target.checked; save(); show(); } if (d.past) { S.past[d.past] = e.target.checked; if (e.target.checked) done('past'); save(); } });
document.addEventListener('submit', e => { e.preventDefault(); const t = $('#memoIn').value.trim(); if (t) { S.memo.push({ t, d: false }); save(); show(); } });
$('#dlg').addEventListener('click', e => { if (e.target.id === 'dlg') e.target.close(); });
show();
}
