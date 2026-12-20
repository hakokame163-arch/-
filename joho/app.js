// 共テ情報I 最強アプリ 本体
const $ = s => document.querySelector(s);
const esc = Charts.esc;
const LABEL = ['⓪','①','②','③','④','⑤','⑥','⑦'];
const UNITS = Object.fromEntries(TEXTBOOK.map(u => [u.id, u]));
const CHAPTERS = TEXTBOOK.flatMap(u => u.chapters.map(c => ({...c, u:u.id})));
const CH = Object.fromEntries(CHAPTERS.map(c => [c.id, c]));
const QMAP = Object.fromEntries(QUESTIONS.map(q => [q.id, q]));
const DAY = 86400000, GOAL = 20;
const nl2br = s => esc(s).replace(/\n/g,'<br>');

// ================= 保存データ =================
const KEY = 'joho1_app_v1';
const blank = () => ({xp:0, streak:0, lastDay:null, days:{}, read:{}, q:{}, unit:{}, ch:{}, badges:{},
  counts:{answered:0, correct:0, drill:0, data:0, dncl:0, review:0}, combo:0, bestCombo:0, kyote:{}, mocks:[], dnclCode:null});
let S;
try { S = Object.assign(blank(), JSON.parse(localStorage.getItem(KEY) || '{}')); } catch(e){ S = blank(); }
S.counts = Object.assign(blank().counts, S.counts);
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch(e){} };

// ================= ゲーミフィケーション =================
const today = () => { const d=new Date(); return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`; };
function touchDay(){
  const t=today();
  if(S.lastDay!==t){
    const y=new Date(Date.now()-DAY); const ys=`${y.getFullYear()}-${String(y.getMonth()+1).padStart(2,'0')}-${String(y.getDate()).padStart(2,'0')}`;
    S.streak = S.lastDay===ys ? S.streak+1 : 1; S.lastDay=t;
  }
}
function levelInfo(xp){ let lv=1, need=100, rest=xp; while(rest>=need){ rest-=need; lv++; need=100+lv*20; } return {lv, cur:rest, need}; }
function addXP(n){
  const before=levelInfo(S.xp).lv; S.xp+=n; const after=levelInfo(S.xp).lv;
  if(after>before) toast(`🎉 レベルアップ！ Lv.${after}`);
}
const BADGES = [
  ['first','🐣','はじめの一歩','問題に1問答える',s=>s.counts.answered>=1],
  ['c50','📗','50問正解','累計50問正解',s=>s.counts.correct>=50],
  ['c200','📘','200問正解','累計200問正解',s=>s.counts.correct>=200],
  ['c500','📙','500問正解','累計500問正解',s=>s.counts.correct>=500],
  ['combo10','⚡','10連続正解','10問連続で正解',s=>s.bestCombo>=10],
  ['combo30','🌟','30連続正解','30問連続で正解',s=>s.bestCombo>=30],
  ['st3','🔥','3日連続','3日続けて学習',s=>s.streak>=3],
  ['st7','🌋','1週間連続','7日続けて学習',s=>s.streak>=7],
  ['st30','☀️','30日連続','30日続けて学習',s=>s.streak>=30],
  ['read5','📖','読書家','教科書を5章読了',s=>Object.keys(s.read).length>=5],
  ['readall','🎓','教科書マスター',`全${CHAPTERS.length}章を読了`,s=>Object.keys(s.read).length>=CHAPTERS.length],
  ['dncl1','💻','はじめてのプログラム','DNCLを実行する',s=>s.counts.dncl>=1],
  ['dncl30','🤖','プログラマー','DNCLを30回実行',s=>s.counts.dncl>=30],
  ['drill50','🧮','計算の達人','計算ドリルで50問正解',s=>s.counts.drill>=50],
  ['data30','📊','データサイエンティスト','データ分析で30問正解',s=>s.counts.data>=30],
  ['k3','📝','共テ型チャレンジャー','共テ型を3題クリア',s=>Object.keys(s.kyote).length>=3],
  ['kall','🏅','共テ型コンプリート','共テ型を全題クリア',s=>Object.keys(s.kyote).length>=KYOTE.length],
  ['mock1','⏱️','模試デビュー','模試を受ける',s=>s.mocks.length>=1],
  ['mock80','🏆','80点の壁','模試で80点以上',s=>s.mocks.some(m=>m.score>=80)],
  ['rev50','🔁','復習の鬼','復習で50問解く',s=>s.counts.review>=50],
  ['lv10','👑','Lv.10','レベル10に到達',s=>levelInfo(s.xp).lv>=10],
  ['all80','🌈','オールラウンダー','4分野すべて正答率80%以上（各20問以上）',s=>TEXTBOOK.every(u=>{const x=s.unit[u.id];return x&&x.a>=20&&x.c/x.a>=0.8;})],
];
function checkBadges(){
  for(const [id,e,n,,t] of BADGES) if(!S.badges[id] && t(S)){ S.badges[id]=today(); toast(`${e} バッジ獲得：${n}`); }
}
function toast(msg){
  const d=document.createElement('div'); d.textContent=msg; $('#toast').appendChild(d);
  setTimeout(()=>d.remove(), 2800);
}
function hud(){
  const L=levelInfo(S.xp), t=S.days[today()]||0;
  $('#hud').innerHTML=`<span>Lv.${L.lv}</span><span class="hide-sm">XP ${S.xp}</span><span>🔥 ${S.streak}日</span><span>今日 ${t}/${GOAL}問</span>`;
}

// 解答を記録する
// opt: {srs:true（復習対象）, kind:'drill'|'data'|'review', xp}
function record(id, u, ch, ok, opt = {}){
  touchDay();
  S.days[today()] = (S.days[today()]||0) + 1;
  S.counts.answered++; if(ok) S.counts.correct++;
  if(u){ const x=S.unit[u]||(S.unit[u]={a:0,c:0}); x.a++; if(ok) x.c++; }
  if(ch){ const x=S.ch[ch]||(S.ch[ch]={a:0,c:0}); x.a++; if(ok) x.c++; }
  if(opt.kind==='drill' && ok) S.counts.drill++;
  if(opt.kind==='data' && ok) S.counts.data++;
  if(opt.review) S.counts.review++;
  if(ok){ S.combo++; S.bestCombo=Math.max(S.bestCombo,S.combo); if(S.combo>0 && S.combo%10===0) toast(`⚡ ${S.combo}問連続正解！`); } else S.combo=0;
  if(opt.srs){
    const q=S.q[id]||(S.q[id]={a:0,c:0,box:0,due:0,last:null});
    q.a++; if(ok) q.c++; q.last=ok;
    if(ok){ q.box=Math.min(q.box+1,6); q.due=Date.now()+[0,1,3,7,14,30,60][q.box]*DAY; }
    else { q.box=0; q.due=Date.now()+10*60*1000; }
  }
  addXP(opt.xp ?? (ok?10:2));
  checkBadges(); save(); hud();
}

// ================= 問題の取得 =================
function termQuestion(w){
  const t=DICT.find(d=>d.w===w); if(!t) return null;
  const pool=DICT.filter(d=>d.w!==w && d.u===t.u);
  const others=R.shuffle(pool).slice(0,3).map(d=>d.w);
  const c=R.shuffle([w,...others]);
  const base=w.replace(/（.*?）/,'');
  const d=t.d.split(base).join('〇〇');
  return {id:'d:'+w, u:t.u, ch:t.ch, q:`次の説明にあてはまる用語はどれか。\n「${d}」`, c, a:c.indexOf(w), e:`<b>${esc(t.w)}</b>：${esc(t.d)}`};
}
// 解説が選択肢番号に触れていない問題は、選択肢の順番をシャッフルする（正解位置の偏り対策）
function shuf(q){
  if(!q || /[⓪①②③④]/.test(q.e)) return q;
  const order=R.shuffle(q.c.map((_,i)=>i));
  return {...q, c:order.map(i=>q.c[i]), a:order.indexOf(q.a)};
}
const getItem = id => id.startsWith('d:') ? termQuestion(id.slice(2)) : QMAP[id];
function weightedPick(list, n, wfn){
  const items=list.map(x=>({x,w:wfn(x)})), out=[];
  while(out.length<n && items.length){
    const tot=items.reduce((s,i)=>s+i.w,0); let r=Math.random()*tot, k=0;
    for(;k<items.length-1;k++){ r-=items[k].w; if(r<=0) break; }
    out.push(items.splice(k,1)[0].x);
  }
  return out;
}
const unitRate = u => { const x=S.unit[u]; return x&&x.a ? x.c/x.a : null; };

// ================= クイズ実行 =================
const Quiz = {
  start(items, opt={}){
    this.items=items.filter(Boolean).map(shuf); this.i=0; this.ok=0; this.wrong=[]; this.opt=opt; this.answered=false;
    if(!this.items.length){ $('#app').innerHTML=`<div class="card">出題できる問題がありません。<br><button class="btn" onclick="App.go('${opt.back||'practice'}')">戻る</button></div>`; return; }
    this.render();
  },
  render(){
    const q=this.items[this.i], u=UNITS[q.u], n=this.items.length;
    $('#app').innerHTML=`<div class="row"><h1 style="margin:0">${esc(this.opt.title||'問題演習')}</h1><span class="spacer"></span><button class="btn ghost sm" onclick="Quiz.quit()">やめる</button></div>
      <div class="bar" style="margin:10px 0 14px"><i style="width:${this.i/n*100}%"></i></div>
      <div class="card qbox"><div class="qhead"><span class="pill ${q.u}">${esc(u.title)}</span><span>${CH[q.ch]?esc(CH[q.ch].title):''}</span><span class="spacer"></span><span>${this.i+1} / ${n}　正解 ${this.ok}</span></div>
      <div class="qtext">${nl2br(q.q)}</div>
      <div class="choices">${q.c.map((c,k)=>`<button class="choice" data-k="${k}" onclick="Quiz.answer(${k})"><span class="no">${LABEL[k]}</span><span>${esc(c)}</span></button>`).join('')}</div>
      <div id="qfb"></div></div>`;
    this.answered=false;
  },
  answer(k){
    if(this.answered) return; this.answered=true;
    const q=this.items[this.i], ok=k===q.a;
    document.querySelectorAll('.choice').forEach((b,j)=>{ b.disabled=true; if(j===q.a) b.classList.add('right'); else if(j===k) b.classList.add('wrong'); });
    if(ok) this.ok++; else this.wrong.push(q);
    record(q.id, q.u, q.ch, ok, {srs:true, review:this.opt.review});
    const last=this.i===this.items.length-1;
    $('#qfb').innerHTML=`<div class="exp ${ok?'ok':'ng'}"><div class="verdict ${ok?'ok':'ng'}">${ok?'⭕ 正解！':'❌ 不正解… 正解は '+LABEL[q.a]}</div>${q.e}
      ${CH[q.ch]?`<div style="margin-top:6px"><a href="javascript:void 0" onclick="App.openChapter('${q.ch}')">📘 教科書「${esc(CH[q.ch].title)}」を読む</a></div>`:''}</div>
      <div class="row" style="margin-top:12px"><span class="spacer"></span><button class="btn" id="qnext" onclick="Quiz.next()">${last?'結果を見る':'次の問題 ▶'}</button></div>`;
    $('#qnext').focus();
  },
  next(){ if(this.i<this.items.length-1){ this.i++; this.render(); window.scrollTo(0,0); } else this.finish(); },
  finish(){
    const n=this.items.length, p=Math.round(this.ok/n*100);
    $('#app').innerHTML=`<h1>${esc(this.opt.title||'問題演習')}：結果</h1>
      <div class="card" style="text-align:center"><div style="font-size:48px;font-weight:800;color:${p>=80?'var(--ok)':p>=50?'var(--warn)':'var(--ng)'}">${this.ok} / ${n}</div>
      <div class="muted">正答率 ${p}%　${p===100?'パーフェクト！🎉':p>=80?'よくできました！':p>=50?'あと少し！':'教科書で復習しよう'}</div>
      <div class="row" style="justify-content:center;margin-top:12px">
      ${this.wrong.length?`<button class="btn ng" onclick="Quiz.retryWrong()">間違えた${this.wrong.length}問を解き直す</button>`:''}
      <button class="btn" onclick="Quiz.again()">もう一度</button><button class="btn ghost" onclick="App.go('${this.opt.back||'practice'}')">戻る</button></div></div>
      ${this.wrong.length?`<h2>間違えた問題</h2>`+this.wrong.map(q=>`<div class="card"><div class="qtext" style="font-size:15px">${nl2br(q.q)}</div><div><b>正解：${LABEL[q.a]} ${esc(q.c[q.a])}</b></div><div class="exp">${q.e}</div></div>`).join(''):''}`;
    window.scrollTo(0,0);
  },
  retryWrong(){ this.start(this.wrong.map(q=>q.id.startsWith('d:')?termQuestion(q.id.slice(2)):q), {...this.opt, title:'間違えた問題の解き直し'}); },
  again(){ this.start(this.opt.regen ? this.opt.regen() : R.shuffle(this.items), this.opt); },
  quit(){ App.go(this.opt.back||'practice'); }
};
document.addEventListener('keydown', e => {
  if(e.target.matches('input,textarea,select')) return;
  if(App.view==='quiz' && !Quiz.answered && /^[0-7]$/.test(e.key)){ const b=document.querySelector(`.choice[data-k="${e.key}"]`); if(b) b.click(); }
  else if(App.view==='quiz' && Quiz.answered && e.key==='Enter'){ const b=$('#qnext'); if(b){ e.preventDefault(); b.click(); } }
});

// ================= 各画面 =================
const Views = {};

// ---------- ホーム ----------
Views.home = () => {
  const L=levelInfo(S.xp), t=S.days[today()]||0, due=dueIds().length;
  const weakest = TEXTBOOK.map(u=>({u,r:unitRate(u.id)})).filter(x=>x.r!==null).sort((a,b)=>a.r-b.r)[0];
  const tiles=[['textbook','📘','教科書','4分野22章を図解で'],['practice','✏️','問題演習','単元別・苦手優先・用語'],['kyote','📝','共テ型問題','長文・会話文・プログラム'],
    ['mock','⏱️','模試モード','60分・100点満点'],['dncl','💻','DNCLシミュレーター','1行ずつ実行・トレース'],['drill','🧮','計算ドリル','2進数・論理回路・データ量'],
    ['data','📊','データ分析','散布図・箱ひげ図を無限演習'],['net','📡','ネットワーク図解','パケット・暗号をアニメで'],['review','🔁','復習',`今日の復習 ${due}問`],['dict','📚','用語辞典',`${DICT.length}語を検索`]];
  const mocks=S.mocks.slice(-8);
  return `<div class="card" style="background:linear-gradient(135deg,#1f2a4d,#3b5bdb);color:#fff">
    <div class="row"><div><div style="font-size:13px;opacity:.85">共通テスト「情報I」対策</div><div style="font-size:26px;font-weight:800">Lv.${L.lv}　🔥 ${S.streak}日連続</div></div><span class="spacer"></span>
    <div style="text-align:right"><div style="font-size:13px;opacity:.85">今日の目標</div><div style="font-size:22px;font-weight:800">${t} / ${GOAL} 問</div></div></div>
    <div style="margin-top:10px;font-size:12px;opacity:.9">次のレベルまで ${L.need-L.cur} XP</div>
    <div class="bar" style="background:rgba(255,255,255,.25)"><i style="width:${L.cur/L.need*100}%;background:#ffd43b"></i></div>
    <div class="bar" style="background:rgba(255,255,255,.25);margin-top:6px;height:8px"><i style="width:${Math.min(100,t/GOAL*100)}%;background:#69db7c"></i></div></div>
  <div class="grid" style="margin-bottom:14px">
    ${due?`<button class="tile" onclick="App.go('review')" style="border-color:#ffd43b"><span class="ic">🔁</span><b>今日の復習 ${due}問</b><small>忘れる前に解き直そう</small></button>`:''}
    ${weakest&&weakest.r<0.8?`<button class="tile" onclick="App.weakStart('${weakest.u.id}')" style="border-color:#ffa8a8"><span class="ic">🎯</span><b>苦手克服：${esc(weakest.u.title)}</b><small>正答率 ${Math.round(weakest.r*100)}% → 苦手優先で10問</small></button>`:''}
    <button class="tile" onclick="App.quickStart()"><span class="ic">⚡</span><b>おまかせ10問</b><small>苦手と未出題から自動で出題</small></button></div>
  <div class="grid">${tiles.map(([v,ic,n,d])=>`<button class="tile" onclick="App.go('${v}')"><span class="ic">${ic}</span><b>${n}</b><small>${d}</small></button>`).join('')}</div>
  <h2>📈 苦手分析</h2><div class="card">${weakChart()}</div>
  <h2>⏱️ 模試の成績</h2><div class="card">${mocks.length?`<div style="display:flex;gap:8px;align-items:flex-end;height:140px">${mocks.map(m=>`<div style="flex:1;text-align:center;font-size:12px"><div style="font-weight:800">${m.score}</div><div style="height:${m.score}px;background:${m.score>=80?'var(--ok)':'var(--pri)'};border-radius:6px 6px 0 0"></div><div class="muted">${m.date.slice(5)}</div></div>`).join('')}</div>`:'<span class="muted">まだ模試を受けていません。</span> <button class="btn sm" onclick="App.go(\'mock\')">模試を受ける</button>'}</div>
  <h2>🏅 バッジ（${Object.keys(S.badges).length} / ${BADGES.length}）</h2>
  <div class="badges">${BADGES.map(([id,e,n,d])=>`<div class="badge ${S.badges[id]?'':'off'}" title="${esc(d)}"><span class="e">${e}</span><b>${esc(n)}</b><div class="muted" style="font-size:11px">${esc(d)}</div></div>`).join('')}</div>
  <h2>⚙️ 設定</h2><div class="card"><div class="muted">学習記録はこのブラウザに保存されています。</div>
  <button class="btn ghost sm" onclick="App.exportData()">記録をコピー（バックアップ）</button><label class="btn ghost sm" style="display:inline-block">ファイルから読み込む<input type="file" accept=".json,.txt" style="display:none" onchange="App.importData(this)"></label>
  <details style="margin-top:8px"><summary class="muted">コピーした記録を貼り付けて復元する</summary><textarea id="imptext" style="width:100%;height:80px;margin-top:6px"></textarea><button class="btn sub sm" onclick="App.importPrompt()">復元する</button></details>
  <button class="btn ng sm" onclick="App.reset()">記録をすべて消す</button></div>`;
};
function weakChart(){
  const rows=TEXTBOOK.map(u=>{ const x=S.unit[u.id]||{a:0,c:0}, r=x.a?Math.round(x.c/x.a*100):0;
    return `<div class="weak"><span><span class="pill ${u.id}">${u.icon}</span> ${esc(u.title)}</span><div class="bar"><i style="width:${r}%;background:${r>=80?'var(--ok)':r>=60?'var(--warn)':'var(--ng)'}"></i></div><span style="text-align:right">${x.a?r+'%':'—'}<br><small class="muted">${x.a}問</small></span></div>`; }).join('');
  const chs=CHAPTERS.map(c=>({c,x:S.ch[c.id]})).filter(o=>o.x&&o.x.a>=3).sort((a,b)=>a.x.c/a.x.a-b.x.c/b.x.a).slice(0,5);
  return rows + (chs.length?`<h3>正答率が低い章</h3>`+chs.map(({c,x})=>`<div class="row" style="border-bottom:1px solid var(--line);padding:6px 0"><span class="pill ${c.u}">${UNITS[c.u].icon}</span><span>${esc(c.title)}</span><span class="spacer"></span><b>${Math.round(x.c/x.a*100)}%</b><button class="btn sub sm" onclick="App.chapterQuiz('${c.id}')">解く</button><button class="btn ghost sm" onclick="App.openChapter('${c.id}')">読む</button></div>`).join(''):'<p class="muted">問題を解くと、章ごとの苦手もここに表示されます。</p>');
}

// ---------- 教科書 ----------
Views.textbook = (param) => {
  if(param && CH[param]) return chapterView(param);
  const done=Object.keys(S.read).length;
  return `<h1>📘 教科書</h1><div class="card"><div class="row"><b>読了 ${done} / ${CHAPTERS.length} 章</b><span class="spacer"></span></div><div class="bar" style="margin-top:6px"><i style="width:${done/CHAPTERS.length*100}%"></i></div></div>
  ${TEXTBOOK.map((u,i)=>`<div class="card"><h2 style="margin-top:0"><span class="pill ${u.id}">${u.icon} 第${i+1}章</span> ${esc(u.title)}</h2><div class="chlist">
  ${u.chapters.map((c,j)=>{ const n=QUESTIONS.filter(q=>q.ch===c.id).length; return `<button onclick="App.openChapter('${c.id}')"><span class="${S.read[c.id]?'done':'muted'}">${S.read[c.id]?'✔':'○'}</span><span>${i+1}-${j+1}　${esc(c.title)}</span><span class="spacer"></span><small class="muted">${n}問</small></button>`; }).join('')}
  </div></div>`).join('')}`;
};
function chapterView(id){
  const c=CH[id], u=UNITS[c.u], idx=CHAPTERS.findIndex(x=>x.id===id), prev=CHAPTERS[idx-1], next=CHAPTERS[idx+1];
  const n=QUESTIONS.filter(q=>q.ch===id).length, terms=DICT.filter(d=>d.ch===id);
  return `<div class="row"><button class="btn ghost sm" onclick="App.go('textbook')">◀ 目次</button><span class="pill ${u.id}">${u.icon} ${esc(u.title)}</span></div>
  <div class="card tb"><h2 style="margin-top:4px">${esc(c.title)}</h2>${c.body}</div>
  ${terms.length?`<div class="card"><h3 style="margin-top:0">📚 この章の重要用語</h3>${terms.map(t=>`<div class="term"><b>${esc(t.w)}</b>　<span class="muted">${esc(t.d)}</span></div>`).join('')}</div>`:''}
  <div class="card row">${S.read[id]?'<span class="done">✔ 読了済み</span>':`<button class="btn ok" onclick="App.markRead('${id}')">✔ 読了にする（+20XP）</button>`}
  ${n?`<button class="btn" onclick="App.chapterQuiz('${id}')">✏️ この章の問題を解く（${n}問）</button>`:''}
  ${terms.length>=4?`<button class="btn sub" onclick="App.termQuiz('${id}')">📚 用語クイズ</button>`:''}</div>
  <div class="row">${prev?`<button class="btn ghost" onclick="App.openChapter('${prev.id}')">◀ ${esc(prev.title)}</button>`:''}<span class="spacer"></span>${next?`<button class="btn ghost" onclick="App.openChapter('${next.id}')">${esc(next.title)} ▶</button>`:''}</div>`;
}

// ---------- 問題演習 ----------
let pUnit='all';
Views.practice = () => {
  const qs=QUESTIONS.filter(q=>pUnit==='all'||q.u===pUnit), unans=qs.filter(q=>!S.q[q.id]).length;
  return `<h1>✏️ 問題演習</h1>
  <div class="card"><div class="muted" style="margin-bottom:6px">分野を選ぶ</div><div class="seg">
  <button class="${pUnit==='all'?'on':''}" onclick="App.setUnit('all')">すべて</button>${TEXTBOOK.map(u=>`<button class="${pUnit===u.id?'on':''}" onclick="App.setUnit('${u.id}')">${u.icon} ${esc(u.title)}</button>`).join('')}</div>
  <p class="muted">問題 ${qs.length}問（未回答 ${unans}問）＋ 用語クイズ ${DICT.filter(d=>pUnit==='all'||d.u===pUnit).length}語</p></div>
  <div class="grid">
   <button class="tile" onclick="App.practice('random')"><span class="ic">🎲</span><b>ランダム10問</b><small>選んだ分野からランダムに</small></button>
   <button class="tile" onclick="App.practice('weak')"><span class="ic">🎯</span><b>苦手優先10問</b><small>間違えた問題・苦手な分野を多めに</small></button>
   <button class="tile" onclick="App.practice('new')"><span class="ic">🆕</span><b>未回答から10問</b><small>まだ解いていない問題</small></button>
   <button class="tile" onclick="App.practice('all')"><span class="ic">📋</span><b>全問を章の順に</b><small>${qs.length}問を通しで</small></button>
   <button class="tile" onclick="App.practice('term')"><span class="ic">📚</span><b>用語クイズ10問</b><small>説明から用語を当てる</small></button>
  </div>
  <h2>章ごとに解く</h2>
  ${TEXTBOOK.filter(u=>pUnit==='all'||u.id===pUnit).map(u=>`<div class="card"><h3 style="margin-top:0"><span class="pill ${u.id}">${u.icon}</span> ${esc(u.title)}</h3>
   ${u.chapters.map(c=>{ const x=S.ch[c.id], n=QUESTIONS.filter(q=>q.ch===c.id).length; return `<div class="row" style="border-bottom:1px solid var(--line);padding:6px 0"><span>${esc(c.title)}</span><span class="spacer"></span><small class="muted">${x?`正答率 ${Math.round(x.c/x.a*100)}%`:'未挑戦'}</small><button class="btn sub sm" onclick="App.chapterQuiz('${c.id}')" ${n?'':'disabled'}>${n}問</button></div>`; }).join('')}</div>`).join('')}`;
};

// ---------- 共テ型 ----------
const TYPE_NAME = {gen:'第2問型（総合問題）', prog:'第3問型（プログラミング）', data:'第4問型（データの活用）'};
Views.kyote = (param) => {
  if(param){ const k=KYOTE.find(x=>x.id===param); if(k) return Kyote.view(k); }
  return `<h1>📝 共テ型問題</h1><p class="muted">本番と同じ形式の大問（オリジナル問題）です。問題文・会話文・資料を読んで、小問に答えます。プログラムは「共通テスト用プログラム表記」で書かれています。</p>
  ${['gen','prog','data'].map(t=>`<h2>${TYPE_NAME[t]}</h2><div class="grid">${KYOTE.filter(k=>k.type===t).map(k=>{ const r=S.kyote[k.id];
    return `<button class="tile" onclick="App.go('kyote','${k.id}')"><span class="pill ${k.u}">${UNITS[k.u].icon} ${esc(UNITS[k.u].title)}</span><b>${esc(k.title)}</b><small>小問${k.qs.length}問　${r?`<span class="done">最高 ${r.best}/${k.qs.length}</span>`:'未挑戦'}</small></button>`; }).join('')}</div>`).join('')}`;
};
function codeBlock(code){ return `<pre class="dncl">${code.split('\n').map((l,i)=>`<span class="ln">(${String(i+1).padStart(2,'0')})</span>${esc(l).replace(/【(.+?)】/g,'<span style="border:1.5px solid #ffd43b;padding:0 6px;color:#ffd43b;font-weight:800">$1</span>')}`).join('\n')}</pre>`; }
const Kyote = {
  cur:null, ans:{},
  view(k){
    this.cur=k; this.ans={};
    return `<div class="row"><button class="btn ghost sm" onclick="App.go('kyote')">◀ 一覧</button><span class="pill ${k.u}">${TYPE_NAME[k.type]}</span></div>
    <h1>${esc(k.title)}</h1><div class="card"><div class="passage">${k.text}${k.code?codeBlock(k.code):''}</div>
    ${k.qs.map((q,i)=>`<div class="subq" id="ks${i}"><div class="qtext" style="font-size:16px">問${i+1}　${q.q}</div>
      <div class="choices">${q.c.map((c,j)=>`<button class="choice" onclick="Kyote.pick(${i},${j})"><span class="no">${LABEL[j]}</span><span>${esc(c)}</span></button>`).join('')}</div><div class="kfb"></div></div>`).join('')}
    <div id="kdone"></div></div>`;
  },
  pick(i,j){
    if(this.ans[i]!==undefined) return; this.ans[i]=j;
    const k=this.cur, q=k.qs[i], ok=j===q.a, box=$('#ks'+i);
    box.querySelectorAll('.choice').forEach((b,x)=>{ b.disabled=true; if(x===q.a) b.classList.add('right'); else if(x===j) b.classList.add('wrong'); });
    box.querySelector('.kfb').innerHTML=`<div class="exp ${ok?'ok':'ng'}"><span class="verdict ${ok?'ok':'ng'}">${ok?'⭕ 正解':'❌ 不正解（正解 '+LABEL[q.a]+'）'}</span><br>${q.e}</div>`;
    record(`${k.id}-${i}`, k.u, null, ok, {xp: ok?15:3});
    if(Object.keys(this.ans).length===k.qs.length){
      const sc=k.qs.filter((q,x)=>this.ans[x]===q.a).length, prev=S.kyote[k.id];
      S.kyote[k.id]={best:Math.max(sc,prev?prev.best:0), last:sc, date:today()}; addXP(30); checkBadges(); save(); hud();
      $('#kdone').innerHTML=`<div class="exp" style="margin-top:18px"><div class="verdict">結果：${sc} / ${k.qs.length} 問正解（+30XP）</div>
        <div class="row" style="margin-top:8px">${k.full?`<button class="btn" onclick="App.openInDncl('${k.id}')">💻 完成したプログラムをDNCLで動かす</button>`:''}
        <button class="btn sub" onclick="App.go('kyote','${k.id}')">もう一度</button><button class="btn ghost" onclick="App.go('kyote')">一覧へ</button></div></div>`;
    }
  }
};

// ---------- 模試 ----------
let MOCK = null, mockTimer = null;
Views.mock = () => {
  if(MOCK && !MOCK.done) return Mock.examView();
  if(MOCK && MOCK.done) return Mock.resultView();
  return `<h1>⏱️ 模試モード</h1><div class="card"><p>本番と同じ構成のオリジナル模試です。<b>試験時間60分・100点満点</b>。毎回、問題の組み合わせが変わります。</p>
  <table class="tbl"><tr><th>第1問</th><td>小問集合（4分野から8問）</td><td>20点</td></tr><tr><th>第2問</th><td>総合問題（会話文・資料）</td><td>30点</td></tr>
  <tr><th>第3問</th><td>プログラミング（共通テスト用プログラム表記）</td><td>25点</td></tr><tr><th>第4問</th><td>データの活用</td><td>25点</td></tr></table>
  <p class="muted">解答中は正解・不正解は表示されません。提出後に採点と解説を確認できます。</p>
  <button class="btn" onclick="Mock.start()">▶ 模試を開始する</button></div>
  ${S.mocks.length?`<h2>受験履歴</h2><div class="card"><table class="tbl"><tr><th>日付</th><th>得点</th><th>第1問</th><th>第2問</th><th>第3問</th><th>第4問</th></tr>${S.mocks.slice().reverse().map(m=>`<tr><td>${m.date}</td><td><b>${m.score}</b></td>${(m.sec||[]).map(s=>`<td>${s}</td>`).join('')}</tr>`).join('')}</table></div>`:''}`;
};
const Mock = {
  start(){
    const sec1=TEXTBOOK.flatMap(u=>R.shuffle(QUESTIONS.filter(q=>q.u===u.id)).slice(0,2)).map(shuf);
    const pickK=t=>R.pick(KYOTE.filter(k=>k.type===t));
    const k2=pickK('gen'), k3=pickK('prog'), k4=pickK('data');
    const mk=(title,pts,items,k)=>({title,pts,k,items:items.map(q=>({q,u:k?k.u:q.u,ch:k?null:q.ch,id:k?null:q.id})),ans:{}});
    MOCK={start:Date.now(), limit:60*60*1000, sec:0, done:false,
      secs:[mk('第1問 小問集合',20,sec1,null), mk('第2問 '+k2.title,30,k2.qs,k2), mk('第3問 '+k3.title,25,k3.qs,k3), mk('第4問 '+k4.title,25,k4.qs,k4)]};
    clearInterval(mockTimer); mockTimer=setInterval(Mock.tick,1000);
    App.go('mock');
  },
  tick(){
    if(!MOCK||MOCK.done){ clearInterval(mockTimer); return; }
    const left=MOCK.limit-(Date.now()-MOCK.start);
    if(left<=0){ toast('⏰ 試験時間終了！自動で提出しました'); Mock.submit(true); return; }
    const el=$('#mtimer'); if(el){ const m=Math.floor(left/60000), s=Math.floor(left/1000)%60; el.textContent=`残り ${m}:${String(s).padStart(2,'0')}`; el.classList.toggle('low', left<5*60000); }
  },
  examView(){
    const sc=MOCK.secs[MOCK.sec], answered=MOCK.secs.reduce((a,s)=>a+Object.keys(s.ans).length,0), total=MOCK.secs.reduce((a,s)=>a+s.items.length,0);
    const left=Math.max(0,MOCK.limit-(Date.now()-MOCK.start)), tm=`残り ${Math.floor(left/60000)}:${String(Math.floor(left/1000)%60).padStart(2,'0')}`;
    return `<div class="card row" style="position:sticky;top:var(--hh,92px);z-index:5"><span class="timer ${left<300000?'low':''}" id="mtimer">${tm}</span><span class="muted">解答 ${answered}/${total}</span><span class="spacer"></span>
      <div class="seg">${MOCK.secs.map((s,i)=>`<button class="${i===MOCK.sec?'on':''}" onclick="Mock.goSec(${i})">第${i+1}問 ${Object.keys(s.ans).length}/${s.items.length}</button>`).join('')}</div>
      <button class="btn ng sm" onclick="Mock.submit()">提出する</button></div>
    <h2>${esc(sc.title)}（${sc.pts}点）</h2>
    <div class="card">${sc.k?`<div class="passage">${sc.k.text}${sc.k.code?codeBlock(sc.k.code):''}</div>`:''}
    ${sc.items.map((it,i)=>`<div class="subq"><div class="qtext" style="font-size:16px">問${i+1}　${sc.k?it.q.q:nl2br(it.q.q)}</div><div class="choices">
      ${it.q.c.map((c,j)=>`<button class="choice ${sc.ans[i]===j?'sel':''}" onclick="Mock.pick(${i},${j})"><span class="no">${LABEL[j]}</span><span>${esc(c)}</span></button>`).join('')}</div></div>`).join('')}
    <div class="row" style="margin-top:14px">${MOCK.sec>0?`<button class="btn ghost" onclick="Mock.goSec(${MOCK.sec-1})">◀ 前の大問</button>`:''}<span class="spacer"></span>${MOCK.sec<3?`<button class="btn" onclick="Mock.goSec(${MOCK.sec+1})">次の大問 ▶</button>`:`<button class="btn ng" onclick="Mock.submit()">提出する</button>`}</div></div>`;
  },
  pick(i,j){ MOCK.secs[MOCK.sec].ans[i]=j; const y=window.scrollY; App.render(); window.scrollTo(0,y); },
  goSec(i){ MOCK.sec=i; App.render(); window.scrollTo(0,0); },
  submit(auto){
    if(!auto){ const un=MOCK.secs.reduce((a,s)=>a+s.items.length-Object.keys(s.ans).length,0); return ask(un?`未解答が${un}問あります。提出しますか？`:'提出して採点しますか？', ()=>Mock.submit(true), '提出する'); }
    clearInterval(mockTimer);
    let score=0; const secScores=[], byUnit={};
    MOCK.secs.forEach(s=>{ const per=s.pts/s.items.length; let ss=0;
      s.items.forEach((it,i)=>{ const ok=s.ans[i]===it.q.a; if(ok) ss+=per;
        const b=byUnit[it.u]||(byUnit[it.u]={a:0,c:0}); b.a++; if(ok) b.c++;
        if(s.ans[i]!==undefined) record(it.id||('mock-'+Math.random()), it.u, it.ch, ok, {srs:!!it.id, xp: ok?8:1}); });
      secScores.push(Math.round(ss)); score+=ss; });
    MOCK.score=Math.round(score); MOCK.secScores=secScores; MOCK.byUnit=byUnit; MOCK.done=true; MOCK.time=Math.min(MOCK.limit,Date.now()-MOCK.start);
    S.mocks.push({date:today(), score:MOCK.score, sec:secScores}); addXP(MOCK.score); checkBadges(); save(); hud();
    App.go('mock'); App.render(); window.scrollTo(0,0);
  },
  resultView(){
    const m=MOCK, mins=Math.round(m.time/60000);
    return `<h1>⏱️ 模試の結果</h1><div class="card" style="text-align:center"><div style="font-size:56px;font-weight:800;color:${m.score>=80?'var(--ok)':m.score>=60?'var(--warn)':'var(--ng)'}">${m.score}<span style="font-size:22px"> / 100点</span></div>
    <div class="muted">解答時間 ${mins}分　+${m.score}XP</div>
    <table class="tbl" style="max-width:520px;margin:12px auto">${m.secs.map((s,i)=>`<tr><th>${esc(s.title)}</th><td><b>${m.secScores[i]}</b> / ${s.pts}</td></tr>`).join('')}</table>
    <h3>分野別の正答率</h3>${TEXTBOOK.map(u=>{ const b=m.byUnit[u.id]; if(!b) return ''; const r=Math.round(b.c/b.a*100); return `<div class="weak"><span>${u.icon} ${esc(u.title)}</span><div class="bar"><i style="width:${r}%"></i></div><span>${b.c}/${b.a}</span></div>`; }).join('')}
    <div class="row" style="justify-content:center;margin-top:12px"><button class="btn" onclick="MOCK=null;App.go('mock');App.render()">模試トップへ</button><button class="btn sub" onclick="Mock.start()">もう一度受ける</button></div></div>
    <h2>解答と解説</h2>${m.secs.map(s=>`<div class="card"><h3 style="margin-top:0">${esc(s.title)}</h3>${s.k?`<details><summary>問題文を表示</summary><div class="passage">${s.k.text}${s.k.code?codeBlock(s.k.code):''}</div></details>`:''}
      ${s.items.map((it,i)=>{ const ok=s.ans[i]===it.q.a; return `<div class="subq"><div><b class="${ok?'done':''}" style="color:${ok?'var(--ok)':'var(--ng)'}">${ok?'⭕':'❌'} 問${i+1}</b>　${s.k?it.q.q:nl2br(it.q.q)}</div>
        <div class="muted">あなたの解答：${s.ans[i]!==undefined?LABEL[s.ans[i]]+' '+esc(it.q.c[s.ans[i]]):'未解答'}　／　正解：<b>${LABEL[it.q.a]} ${esc(it.q.c[it.q.a])}</b></div><div class="exp">${it.q.e}</div></div>`; }).join('')}</div>`).join('')}`;
  }
};

// ---------- DNCL ----------
let D = {runner:null, prev:0, trace:[], auto:null};
Views.dncl = () => {
  const code = S.dnclCode ?? DNCL_SAMPLES[0].code;
  return `<h1>💻 DNCLシミュレーター</h1><p class="muted">共通テスト用プログラム表記をそのまま実行できます。字下げ（スペース4つ）で処理のまとまりを表します。「1行ずつ」で変数の変化を追えます。</p>
  <div class="card"><div class="row" style="margin-bottom:8px"><select id="dsample" onchange="App.loadSample(this.value)" style="padding:6px 10px;border-radius:8px;border:1px solid var(--line)"><option value="">サンプルを読み込む…</option>${DNCL_SAMPLES.map((s,i)=>`<option value="${i}">${esc(s.name)}</option>`).join('')}</select>
  <span class="spacer"></span><button class="btn ok" onclick="Dn.run()">▶ 実行</button><button class="btn" onclick="Dn.step()">⏭ 1行ずつ</button><button class="btn sub" onclick="Dn.autoPlay()" id="dauto">⏯ 自動</button><button class="btn ghost" onclick="Dn.reset()">⏹ リセット</button></div>
  <div class="ed"><div class="gut" id="dgut"></div><textarea id="dcode" spellcheck="false" oninput="Dn.edited()" onscroll="$('#dgut').scrollTop=this.scrollTop">${esc(code)}</textarea></div></div>
  <div class="grid2"><div class="card"><h3 style="margin-top:0">実行の様子 <small class="muted" id="dstat"></small></h3><div class="codeview" id="dview"></div></div>
  <div class="card"><h3 style="margin-top:0">変数</h3><div class="vars" id="dvars"><span class="muted">実行すると表示されます</span></div><h3>出力</h3><div class="output" id="dout"></div></div></div>
  <div class="card"><h3 style="margin-top:0">トレース表 <small class="muted">（各行を実行した直後の変数の値）</small></h3><div class="trace" id="dtrace"><span class="muted">「▶ 実行」すると、トレース表が作られます。</span></div></div>
  <div class="card"><h3 style="margin-top:0">書き方の早見表</h3><table class="tbl">
  <tr><td><code>x = 5</code>　<code>Data = [3, 1, 4]</code></td><td>代入・配列（添字は0から）</td></tr><tr><td><code>÷</code>　<code>%</code>　<code>**</code></td><td>商の整数部分・余り・べき乗</td></tr>
  <tr><td><code>表示する("x=", x)</code></td><td>表示</td></tr><tr><td><code>もし 条件 ならば:</code> / <code>そうでなくもし 条件 ならば:</code> / <code>そうでなければ:</code></td><td>分岐</td></tr>
  <tr><td><code>i を 1 から 10 まで 1 ずつ増やしながら繰り返す:</code></td><td>回数の決まった繰り返し</td></tr><tr><td><code>条件 の間繰り返す:</code></td><td>条件を満たす間の繰り返し</td></tr>
  <tr><td><code>繰り返す:</code> … <code>を, 条件 になるまで実行する</code></td><td>後判定の繰り返し</td></tr><tr><td><code>x を 1 増やす</code>　<code>Data のすべての値を 0 にする</code></td><td>増減・一括代入</td></tr>
  <tr><td><code>要素数(Data)</code>　<code>整数(x)</code>　<code>乱数()</code></td><td>関数</td></tr><tr><td><code># コメント</code></td><td>コメント（実行されない）</td></tr></table></div>`;
};
const Dn = {
  code(){ return $('#dcode').value; },
  edited(){ S.dnclCode=this.code(); save(); this.gutter(); this.stopAuto(); D.runner=null; this.view(0); $('#dstat').textContent=''; },
  gutter(){ const n=this.code().split('\n').length; $('#dgut').textContent=Array.from({length:n},(_,i)=>i+1).join('\n'); },
  view(cur){ $('#dview').innerHTML=this.code().split('\n').map((l,i)=>`<div class="${i+1===cur?'cur':''}"><span class="ln">${i+1}</span>${esc(l)||' '}</div>`).join(''); const c=$('#dview .cur'); if(c) c.scrollIntoView({block:'nearest'}); },
  vars(){ if(!D.runner){ $('#dvars').innerHTML='<span class="muted">実行すると表示されます</span>'; return; }
    const s=D.runner.snapshot(), k=Object.keys(s);
    $('#dvars').innerHTML = k.length ? `<table class="tbl">${k.map(n=>`<tr><th>${esc(n)}</th><td>${esc(s[n])}</td></tr>`).join('')}</table>` : '<span class="muted">（まだ変数はありません）</span>'; },
  out(err){ $('#dout').innerHTML = (D.runner?D.runner.output.map(esc).join('\n'):'') + (err?`${D.runner&&D.runner.output.length?'\n':''}<span class="err">⚠ ${esc(err)}</span>`:''); $('#dout').scrollTop=1e9; },
  fresh(){
    try { D.runner=DNCL.create(this.code()); D.prev=0; D.trace=[]; S.counts.dncl++; touchDay(); if(S.counts.dncl<=50 || S.counts.dncl%10===0) addXP(2); checkBadges(); save(); hud(); return true; }
    catch(e){ D.runner=null; $('#dout').innerHTML=`<span class="err">⚠ ${e.line?e.line+'行目：':''}${esc(e.message)}</span>`; this.view(e.line||0); return false; }
  },
  stepOnce(){
    const r=D.runner;
    try {
      const more=r.step();
      if(D.prev) D.trace.push({line:D.prev, vars:r.snapshot(), out:r.output.length});
      D.prev=r.line;
      return more;
    } catch(e){ this.out((e.line?e.line+'行目：':'')+e.message); this.view(e.line||0); $('#dstat').textContent='エラーで停止'; return null; }
  },
  run(){
    this.stopAuto(); if(!this.fresh()) return;
    let more=true, n=0;
    while(more){ more=this.stepOnce(); if(more===null) { this.vars(); this.traceTable(); return; } if(++n>200000){ this.out('20万ステップを超えたので停止しました（無限ループの可能性があります）'); this.vars(); this.traceTable(); return; } }
    this.view(0); this.vars(); this.out(); this.traceTable(); $('#dstat').textContent=`完了（${D.runner.steps-1}ステップ）`;
  },
  step(){
    if(!D.runner || D.runner.done){ if(!this.fresh()) return; $('#dout').innerHTML=''; }
    const more=this.stepOnce();
    if(more===null){ this.stopAuto(); return; }
    this.vars(); this.out();
    if(more){ this.view(D.runner.line); $('#dstat').textContent=`次に実行：${D.runner.line}行目`; }
    else { this.view(0); $('#dstat').textContent='完了'; this.traceTable(); this.stopAuto(); }
  },
  autoPlay(){
    if(D.auto){ this.stopAuto(); return; }
    $('#dauto').textContent='⏸ 停止'; D.auto=setInterval(()=>this.step(), 450);
  },
  stopAuto(){ if(D.auto){ clearInterval(D.auto); D.auto=null; } const b=$('#dauto'); if(b) b.textContent='⏯ 自動'; },
  reset(){ this.stopAuto(); D.runner=null; this.view(0); this.vars(); $('#dout').innerHTML=''; $('#dstat').textContent=''; $('#dtrace').innerHTML='<span class="muted">「▶ 実行」すると、トレース表が作られます。</span>'; },
  traceTable(){
    const T=D.trace; if(!T.length){ $('#dtrace').innerHTML='<span class="muted">トレースはありません</span>'; return; }
    const names=[...new Set(T.flatMap(t=>Object.keys(t.vars)))], rows=T.slice(0,500);
    $('#dtrace').innerHTML=`<table><tr><th>手順</th><th>行</th>${names.map(n=>`<th>${esc(n)}</th>`).join('')}</tr>${rows.map((t,i)=>{ const p=i?rows[i-1].vars:{};
      return `<tr><td>${i+1}</td><td>${t.line}</td>${names.map(n=>`<td style="${p[n]!==t.vars[n]&&t.vars[n]!==undefined?'background:#fff3bf;font-weight:700':''}">${t.vars[n]!==undefined?esc(t.vars[n]):''}</td>`).join('')}</tr>`; }).join('')}</table>${T.length>500?`<p class="muted">（最初の500手順だけ表示しています。全${T.length}手順）</p>`:''}`;
  },
  after(){
    this.gutter(); this.view(0);
    $('#dcode').addEventListener('keydown', e => { if(e.key==='Tab'){ e.preventDefault(); const t=e.target, s=t.selectionStart; t.setRangeText('    ', s, t.selectionEnd, 'end'); this.edited(); } });
  }
};

// ---------- 計算ドリル / データ分析 ----------
const Drill = {
  start(cat, id){
    this.cat=cat; this.ids = id==='mix' ? DRILLS.filter(d=>d.cat===cat).map(d=>d.id) : [id];
    this.n=0; this.ok=0; this.next();
  },
  next(){
    const pid=R.pick(this.ids), d=DRILLS.find(x=>x.id===pid); this.d=d; this.g=d.gen(); this.done=false;
    const g=this.g, back=this.cat==='calc'?'drill':'data';
    $('#app').innerHTML=`<div class="row"><button class="btn ghost sm" onclick="App.go('${back}')">◀ 一覧</button><h1 style="margin:0">${d.icon} ${esc(this.ids.length>1?'ミックス':d.name)}</h1><span class="spacer"></span><b id="dscore">${this.ok} / ${this.n} 正解</b></div>
    <div class="card qbox" style="margin-top:12px"><div class="qhead"><span class="pill ${d.u}">${esc(d.name)}</span><span class="muted">無限に出題されます</span></div>
    <div class="qtext">${nl2br(g.q)}</div>${g.html?`<div style="text-align:center;margin-bottom:12px">${g.html}</div>`:''}
    ${g.c?`<div class="choices">${g.c.map((c,k)=>`<button class="choice" data-k="${k}" onclick="Drill.check(${k})"><span class="no">${LABEL[k]}</span><span>${esc(c)}</span></button>`).join('')}</div>`
      :`<div class="row"><input class="ansin" id="dans" autocomplete="off" placeholder="答えを入力" onkeydown="if(event.key==='Enter'){event.preventDefault();event.stopPropagation();Drill.done?Drill.next():Drill.check()}"><button class="btn" onclick="Drill.check()">答え合わせ</button></div>`}
    <div id="dfb"></div></div>`;
    App.view='drillrun';
    const inp=$('#dans'); if(inp) inp.focus();
  },
  normalize(s){ return String(s).replace(/[０-９Ａ-Ｚａ-ｚ]/g,c=>String.fromCharCode(c.charCodeAt(0)-0xFEE0)).replace(/[−ー－]/g,'-').replace(/[\s,，、]/g,'').toUpperCase(); },
  check(k){
    if(this.done) return; const g=this.g; let ok, shown;
    if(g.c){ ok=k===g.a; document.querySelectorAll('.choice').forEach((b,j)=>{ b.disabled=true; if(j===g.a) b.classList.add('right'); else if(j===k) b.classList.add('wrong'); }); shown=g.c[g.a]; }
    else {
      let v=this.normalize($('#dans').value); if(!v){ $('#dans').focus(); return; }
      let a=this.normalize(g.ans);
      if(g.bin||g.hex){ v=v.replace(/^0+(?=.)/,''); a=a.replace(/^0+(?=.)/,''); }
      if(g.bits){ v=v.padStart(g.bits,'0'); }
      ok = g.tol!==undefined && !isNaN(+v) ? Math.abs(+v - +a) <= g.tol : v===a;
      $('#dans').disabled=true; shown=g.ans;
    }
    this.done=true; this.n++; if(ok) this.ok++; $('#dscore').textContent=`${this.ok} / ${this.n} 正解`;
    record('drill:'+this.d.id, this.d.u, null, ok, {kind:this.cat==='calc'?'drill':'data', xp: ok?6:1});
    $('#dfb').innerHTML=`<div class="exp ${ok?'ok':'ng'}"><div class="verdict ${ok?'ok':'ng'}">${ok?'⭕ 正解！':'❌ 不正解… 正解は '+esc(shown)}</div>${g.e}</div>
      <div class="row" style="margin-top:12px"><span class="spacer"></span><button class="btn" id="qnext" onclick="Drill.next()">次の問題 ▶（Enter）</button></div>`;
    setTimeout(()=>$('#qnext')&&$('#qnext').focus(),0);
  }
};
document.addEventListener('keydown', e => {
  if(App.view!=='drillrun' || e.target.matches('input:not(:disabled),textarea')) return;
  if(Drill.done && e.key==='Enter'){ e.preventDefault(); Drill.next(); }
  else if(!Drill.done && Drill.g && Drill.g.c && /^[0-7]$/.test(e.key)){ const b=document.querySelector(`.choice[data-k="${e.key}"]`); if(b) b.click(); }
});
const drillList = (cat, title, desc) => `<h1>${title}</h1><p class="muted">${desc}</p>
  <div class="grid"><button class="tile" onclick="Drill.start('${cat}','mix')" style="border-color:var(--pri)"><span class="ic">🎲</span><b>ミックス</b><small>全種類からランダムに出題</small></button>
  ${DRILLS.filter(d=>d.cat===cat).map(d=>`<button class="tile" onclick="Drill.start('${cat}','${d.id}')"><span class="ic">${d.icon}</span><b>${esc(d.name)}</b><small><span class="pill ${d.u}">${UNITS[d.u].icon} ${esc(UNITS[d.u].title)}</span></small></button>`).join('')}</div>`;
Views.drill = () => drillList('calc','🧮 計算ドリル','2進数・16進数・2の補数・論理演算・データ量などを、毎回ちがう数値で無限に練習できます。答えを入力してEnterで答え合わせ、もう一度Enterで次の問題へ進みます。');
Views.data = () => drillList('data','📊 データ分析ドリル','散布図・箱ひげ図・ヒストグラムを毎回ランダムに作って出題します。共テ第4問の読み取り対策に。');

// ---------- ネットワーク ----------
Views.net = () => Net.render();

// ---------- 復習 ----------
function dueIds(){ const now=Date.now(); return Object.entries(S.q).filter(([id,q])=>q.due<=now && getItem(id)).sort((a,b)=>a[1].due-b[1].due).map(([id])=>id); }
Views.review = () => {
  const due=dueIds(), wrong=Object.entries(S.q).filter(([id,q])=>q.last===false && getItem(id)).map(([id])=>id);
  const learned=Object.values(S.q).filter(q=>q.box>=3).length, total=Object.keys(S.q).length;
  const upcoming=[1,2,3,7].map(d=>Object.values(S.q).filter(q=>q.due>Date.now() && q.due<=Date.now()+d*DAY).length);
  return `<h1>🔁 復習（間隔反復）</h1><p class="muted">解いた問題は、正解するたびに次の出題までの間隔が「1日 → 3日 → 7日 → 14日 → 30日 → 60日」と延びていきます。間違えると間隔はリセットされ、すぐにもう一度出題されます。忘れかけた頃に解き直すのが、記憶を定着させる一番の近道です。</p>
  <div class="grid"><div class="card stat"><span class="v">${due.length}</span><span class="l">今日の復習</span></div><div class="card stat"><span class="v">${wrong.length}</span><span class="l">間違いノート</span></div>
  <div class="card stat"><span class="v">${learned} / ${total}</span><span class="l">定着した問題（3回以上連続正解）</span></div><div class="card stat"><span class="v">${upcoming[0]}</span><span class="l">明日の復習予定（7日以内 ${upcoming[3]}）</span></div></div>
  <div class="card row"><button class="btn" onclick="App.reviewStart()" ${due.length?'':'disabled'}>▶ 今日の復習を始める（${Math.min(due.length,20)}問）</button>
  <button class="btn ng" onclick="App.wrongStart()" ${wrong.length?'':'disabled'}>間違いノートを解き直す</button></div>
  <h2>📕 間違いノート</h2>${wrong.length?wrong.map(id=>{ const q=getItem(id); return `<details class="card"><summary><span class="pill ${q.u}">${UNITS[q.u].icon}</span> ${esc(q.q.split('\n').slice(0,2).join(' ').slice(0,80))}</summary>
    <div class="qtext" style="font-size:15px;margin-top:10px">${nl2br(q.q)}</div><div><b>正解：${LABEL[q.a]} ${esc(q.c[q.a])}</b></div><div class="exp">${q.e}</div></details>`; }).join(''):'<div class="card muted">間違えた問題はありません。問題を解くと、間違えた問題がここに集まります。</div>'}`;
};

// ---------- 用語辞典 ----------
let dictQ='', dictU='all';
Views.dict = () => `<h1>📚 用語辞典</h1>
  <input class="search" id="dq" placeholder="用語や説明で検索（例：暗号、ビット、尺度）" value="${esc(dictQ)}" oninput="App.dictSearch(this.value)">
  <div class="row" style="margin:10px 0"><div class="seg"><button class="${dictU==='all'?'on':''}" onclick="App.dictUnit('all')">すべて</button>${TEXTBOOK.map(u=>`<button class="${dictU===u.id?'on':''}" onclick="App.dictUnit('${u.id}')">${u.icon} ${esc(u.title)}</button>`).join('')}</div>
  <span class="spacer"></span><button class="btn sub sm" onclick="App.practice('term')">📚 用語クイズ</button></div>
  <div class="card" id="dlist">${dictListHTML()}</div>`;
function dictListHTML(){
  const q=dictQ.trim().toLowerCase();
  const list=DICT.filter(d=>(dictU==='all'||d.u===dictU) && (!q || d.w.toLowerCase().includes(q) || d.d.toLowerCase().includes(q)));
  if(!list.length) return '<span class="muted">見つかりませんでした。</span>';
  return `<div class="muted">${list.length}語</div>`+list.map(d=>`<div class="term"><div class="row"><span class="pill ${d.u}">${UNITS[d.u].icon}</span><b>${esc(d.w)}</b><span class="spacer"></span><a href="javascript:void 0" onclick="App.openChapter('${d.ch}')" style="font-size:13px">📘 ${esc(CH[d.ch].title)}</a></div><div>${esc(d.d)}</div></div>`).join('');
}

// ================= ルーター・操作 =================
const NAV = [['home','🏠 ホーム'],['textbook','📘 教科書'],['practice','✏️ 演習'],['kyote','📝 共テ型'],['mock','⏱️ 模試'],['dncl','💻 DNCL'],['drill','🧮 計算'],['data','📊 データ'],['net','📡 ネット'],['review','🔁 復習'],['dict','📚 辞典']];
function ask(msg, yes, label='OK'){
  const d=document.createElement('div');
  d.style.cssText='position:fixed;inset:0;background:rgba(20,30,60,.45);z-index:100;display:flex;align-items:center;justify-content:center;padding:16px';
  d.innerHTML=`<div class="card" style="max-width:420px;width:100%"><p style="margin-top:0;font-weight:700">${esc(msg)}</p><div class="row"><span class="spacer"></span><button class="btn ghost">キャンセル</button><button class="btn ng">${esc(label)}</button></div></div>`;
  const [no,ok]=d.querySelectorAll('button'); no.onclick=()=>d.remove(); ok.onclick=()=>{ d.remove(); yes(); };
  document.body.appendChild(d); ok.focus();
}
const App = {
  view:'home', param:null,
  go(v, param){ const h='#'+v+(param?'-'+param:''); if(location.hash===h) this.render(); else location.hash=h; },
  render(){
    const hs=location.hash.slice(1)||'home', k=hs.indexOf('-'), v=k<0?hs:hs.slice(0,k), p=k<0?undefined:hs.slice(k+1); this.view=Views[v]?v:'home'; this.param=p;
    Dn.stopAuto && D.auto && Dn.stopAuto();
    $('#nav').innerHTML=NAV.map(([k,n])=>`<button class="${k===this.view?'on':''}" onclick="App.go('${k}')">${n}</button>`).join('');
    $('#app').innerHTML=Views[this.view](p);
    if(this.view==='dncl') Dn.after();
    if(this.view==='net') Net.after();
    document.documentElement.style.setProperty('--hh', $('.sticky').offsetHeight+'px');
    const on=$('#nav .on'); if(on) on.scrollIntoView({inline:'center',block:'nearest'});
    hud();
  },
  startQuiz(items, opt){ this.view='quiz'; $('#nav').querySelectorAll('button').forEach(b=>b.classList.remove('on')); Quiz.start(items, opt); window.scrollTo(0,0); },
  openChapter(id){ this.go('textbook', id); window.scrollTo(0,0); },
  markRead(id){ if(!S.read[id]){ S.read[id]=today(); touchDay(); addXP(20); checkBadges(); save(); } this.render(); },
  chapterQuiz(id){ const qs=QUESTIONS.filter(q=>q.ch===id); this.startQuiz(R.shuffle(qs), {title:CH[id].title, back:'practice'}); },
  termQuiz(ch){ const gen=()=>R.shuffle(DICT.filter(d=>d.ch===ch)).slice(0,10).map(d=>termQuestion(d.w)); this.startQuiz(gen(), {title:'用語クイズ：'+CH[ch].title, back:'practice', regen:gen}); },
  setUnit(u){ pUnit=u; this.render(); },
  practice(mode){
    const pool=QUESTIONS.filter(q=>pUnit==='all'||q.u===pUnit), title={random:'ランダム10問',weak:'苦手優先10問',new:'未回答から10問',all:'全問',term:'用語クイズ'}[mode];
    let gen;
    if(mode==='random') gen=()=>R.shuffle(pool).slice(0,10);
    else if(mode==='weak') gen=()=>weightedPick(pool,10,q=>{ const s=S.q[q.id], ur=unitRate(q.u); return 1 + (ur===null?0:(1-ur)*4) + (s&&s.last===false?6:0) + (s?(1-s.c/s.a)*3:1.5); });
    else if(mode==='new'){ gen=()=>{ const n=pool.filter(q=>!S.q[q.id]); return R.shuffle(n.length?n:pool).slice(0,10); }; if(!pool.some(q=>!S.q[q.id])) toast('未回答の問題はありません。ランダムに出題します'); }
    else if(mode==='all') gen=()=>[...pool].sort((a,b)=>CHAPTERS.findIndex(c=>c.id===a.ch)-CHAPTERS.findIndex(c=>c.id===b.ch));
    else gen=()=>R.shuffle(DICT.filter(d=>pUnit==='all'||d.u===pUnit)).slice(0,10).map(d=>termQuestion(d.w));
    this.startQuiz(gen(), {title, back:'practice', regen:gen});
  },
  weakStart(u){ pUnit=u; this.practice('weak'); },
  quickStart(){
    const gen=()=>weightedPick(QUESTIONS,10,q=>{ const s=S.q[q.id], ur=unitRate(q.u); return 1+(ur===null?1:(1-ur)*4)+(!s?2:0)+(s&&s.last===false?5:0)+(s&&s.due<=Date.now()?2:0); });
    this.startQuiz(gen(), {title:'おまかせ10問', back:'home', regen:gen});
  },
  reviewStart(){ this.startQuiz(dueIds().slice(0,20).map(getItem), {title:'今日の復習', back:'review', review:true}); },
  wrongStart(){ const ids=Object.entries(S.q).filter(([,q])=>q.last===false).map(([id])=>id); this.startQuiz(R.shuffle(ids).map(getItem), {title:'間違いノート', back:'review', review:true}); },
  openInDncl(kid){ const k=KYOTE.find(x=>x.id===kid); S.dnclCode=k.full; save(); this.go('dncl'); },
  loadSample(i){ if(i==='') return; $('#dcode').value=DNCL_SAMPLES[+i].code; Dn.edited(); Dn.reset(); },
  dictSearch(v){ dictQ=v; $('#dlist').innerHTML=dictListHTML(); },
  dictUnit(u){ dictU=u; this.render(); },
  monteCarlo(btn){
    const out=btn.parentElement.querySelector('.mc-out'); const N=10000, W=220; let inside=0, dots='';
    for(let i=0;i<N;i++){ const x=Math.random(), y=Math.random(), ok=x*x+y*y<=1; if(ok) inside++; if(i<1500) dots+=`<circle cx="${x*W}" cy="${W-y*W}" r="1.6" fill="${ok?'#3b5bdb':'#e8590c'}"/>`; }
    out.innerHTML=`<div class="row" style="align-items:flex-start;margin-top:8px"><svg viewBox="0 0 ${W} ${W}" width="${W}" style="border:1px solid #ccc;background:#fff"><path d="M0,${W} L0,0 A${W},${W} 0 0,1 ${W},${W} Z" fill="#e7ecff"/>${dots}</svg>
      <div>円の中：${inside.toLocaleString()} / ${N.toLocaleString()}個<br>π の近似値 ＝ 4 × ${inside} ÷ ${N} ＝ <b style="font-size:20px">${(4*inside/N).toFixed(4)}</b><br><span class="muted">（本当の値 3.1416…　もう一度押すと結果が変わります）</span></div></div>`;
  },
  exportData(){ const t=JSON.stringify(S);
    const fallback=()=>{ const d=document.createElement('div'); d.className='card'; d.innerHTML='<p class="muted" style="margin-top:0">次の文字列をすべてコピーして、メモなどに保存してください。</p><textarea readonly style="width:100%;height:120px"></textarea>'; d.querySelector('textarea').value=t; $('#app').appendChild(d); d.scrollIntoView(); };
    try { navigator.clipboard.writeText(t).then(()=>toast('記録をクリップボードにコピーしました'), fallback); } catch(e){ fallback(); } },
  importData(inp){ const f=inp.files[0]; if(!f) return; f.text().then(t=>this.importText(t)); },
  importText(t){ { try{ const o=JSON.parse(t); if(typeof o!=='object'||o===null||!('xp' in o)) throw 0; S=Object.assign(blank(),o); S.counts=Object.assign(blank().counts,S.counts); save(); toast('記録を読み込みました'); this.render(); }catch(e){ toast('⚠ 読み込めないデータです'); } } },
  importPrompt(){ const t=$('#imptext').value.trim(); if(t) this.importText(t); },
  reset(){ ask('学習記録・バッジ・レベルをすべて消去します。よろしいですか？', ()=>{ S=blank(); save(); MOCK=null; toast('記録を消去しました'); this.render(); }, '消去する'); }
};
window.addEventListener('hashchange', () => { App.render(); window.scrollTo(0,0); });
App.render();
