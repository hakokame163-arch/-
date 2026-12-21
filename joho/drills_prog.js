// 第3問対策ドリル（トレース・穴埋め）と第4問対策ドリル（追加分）
// トレースの答えは DNCL インタプリタで実際に実行して求める
const ProgUtil = {
  // 実行してトレース（各行を実行した直後の変数）と出力を返す
  run(code){
    const r = DNCL.create(code); const trace=[]; let prev=0, n=0;
    while(true){ const more=r.step(); if(prev) trace.push({line:prev, vars:r.snapshot(), out:r.output.slice()}); prev=r.line; if(!more||++n>5000) break; }
    return {r, trace, vars:r.snapshot(), out:r.output};
  },
  traceHTML(trace, max=40){
    const names=[...new Set(trace.flatMap(t=>Object.keys(t.vars)))].filter(n=>!/^[A-Z]/.test(n)||trace.some((t,i)=>i&&t.vars[n]!==trace[i-1].vars[n]));
    const rows=trace.slice(0,max);
    return `<div class="trace"><table><tr><th>行</th>${names.map(n=>`<th>${Charts.esc(n)}</th>`).join('')}</tr>${rows.map((t,i)=>{ const p=i?rows[i-1].vars:{};
      return `<tr><td>${t.line}</td>${names.map(n=>`<td style="${p[n]!==t.vars[n]&&t.vars[n]!==undefined?'background:#fff3bf;font-weight:700':''}">${t.vars[n]!==undefined?Charts.esc(t.vars[n]):''}</td>`).join('')}</tr>`; }).join('')}</table>${trace.length>max?`<p class="muted">（最初の${max}手順のみ。全${trace.length}手順）</p>`:''}</div>`;
  },
  code(code){ return `<pre class="dncl" style="text-align:left">${code.split('\n').map((l,i)=>`<span class="ln">(${String(i+1).padStart(2,'0')})</span>${Charts.esc(l).replace(/【(.+?)】/g,'<span style="border:1.5px solid #ffd43b;padding:0 6px;color:#ffd43b;font-weight:800">$1</span>')}`).join('\n')}</pre>`; },
  arr(n,a,b){ return Array.from({length:n},()=>R.int(a,b)); },
  js(a){ return '['+a.join(', ')+']'; }
};

// ---------- トレース問題のひな形（code と 聞く変数 ask または 'out'） ----------
const TRACE_T = [
() => { const a=R.int(1,4), b=a+R.int(3,6), st=R.pick([1,1,2]);
  return {tag:'繰り返し', code:`s = 0\ni を ${a} から ${b} まで ${st} ずつ増やしながら繰り返す:\n    s = s + i`, ask:'s'}; },
() => { const n=R.int(3,6), k=R.int(2,3);
  return {tag:'繰り返し', code:`x = 1\ni を 1 から ${n} まで 1 ずつ増やしながら繰り返す:\n    x = x * ${k}`, ask:'x'}; },
() => { const D=ProgUtil.arr(6,1,30), k=R.int(8,22), op=R.pick(['>=','>','<']);
  return {tag:'カウンタ', code:`Data = ${ProgUtil.js(D)}\nkazu = 0\ni を 0 から 要素数(Data) - 1 まで 1 ずつ増やしながら繰り返す:\n    もし Data[i] ${op} ${k} ならば:\n        kazu = kazu + 1`, ask:'kazu'}; },
() => { const D=ProgUtil.arr(6,1,20);
  return {tag:'カウンタ・%', code:`Data = ${ProgUtil.js(D)}\nkazu = 0\ni を 0 から 要素数(Data) - 1 まで 1 ずつ増やしながら繰り返す:\n    もし Data[i] % 2 == 0 ならば:\n        kazu = kazu + 1`, ask:'kazu'}; },
() => { const D=ProgUtil.arr(6,10,99), ask=R.pick(['saidai','basho']);
  return {tag:'最大値', code:`Data = ${ProgUtil.js(D)}\nsaidai = Data[0]\nbasho = 0\ni を 1 から 要素数(Data) - 1 まで 1 ずつ増やしながら繰り返す:\n    もし Data[i] > saidai ならば:\n        saidai = Data[i]\n        basho = i`, ask}; },
() => { const x=R.int(20,300), d=R.pick([2,3]);
  return {tag:'条件の繰り返し・÷', code:`x = ${x}\nkaisu = 0\nx > 0 の間繰り返す:\n    x = x ÷ ${d}\n    kaisu = kaisu + 1`, ask:'kaisu'}; },
() => { const x=R.int(100,9999);
  return {tag:'÷ と %', code:`x = ${x}\nwa = 0\nx > 0 の間繰り返す:\n    wa = wa + x % 10\n    x = x ÷ 10`, ask:'wa'}; },
() => { const a=R.int(2,5), b=R.int(3,6), mode=R.int(0,1);
  return {tag:'二重ループ', code: mode ? `c = 0\ni を 1 から ${a} まで 1 ずつ増やしながら繰り返す:\n    j を i から ${b} まで 1 ずつ増やしながら繰り返す:\n        c = c + 1`
    : `c = 0\ni を 1 から ${a} まで 1 ずつ増やしながら繰り返す:\n    j を 1 から ${b} まで 1 ずつ増やしながら繰り返す:\n        c = c + i`, ask:'c'}; },
() => { const v=[R.int(1,9),R.int(1,9),R.int(1,9)];
  const seqs=[['t = a','a = b','b = c','c = t'],['t = a','a = c','c = b','b = t'],['a = b','b = c','c = a'],['t = b','b = a','a = t','c = a + b']];
  return {tag:'代入・入れ替え', code:`a = ${v[0]}\nb = ${v[1]}\nc = ${v[2]}\n`+R.pick(seqs).join('\n'), ask:R.pick(['a','b','c'])}; },
() => { const D=ProgUtil.arr(5,1,9), k=R.int(2,4);
  return {tag:'前の結果を使う', code:`Data = ${ProgUtil.js(D)}\ni を 1 から 要素数(Data) - 1 まで 1 ずつ増やしながら繰り返す:\n    Data[i] = Data[i] + Data[i - 1]`, ask:`Data[${k}]`}; },
() => { const T=ProgUtil.arr(9,0,3), k=R.int(0,3);
  return {tag:'度数（配列で数える）', code:`Tohyo = ${ProgUtil.js(T)}\nKosu = [0, 0, 0, 0]\ni を 0 から 要素数(Tohyo) - 1 まで 1 ずつ増やしながら繰り返す:\n    Kosu[Tohyo[i]] = Kosu[Tohyo[i]] + 1`, ask:`Kosu[${k}]`}; },
() => { const x=R.int(1,60);
  return {tag:'分岐', code:`x = ${x}\nもし x % 3 == 0 and x % 5 == 0 ならば:\n    表示する("A")\nそうでなくもし x % 3 == 0 ならば:\n    表示する("B")\nそうでなくもし x % 5 == 0 ならば:\n    表示する("C")\nそうでなければ:\n    表示する(x % 4)`, ask:'out'}; },
() => { const D=ProgUtil.arr(7,10,30);
  return {tag:'隣どうしを比べる', code:`Data = ${ProgUtil.js(D)}\nkazu = 0\ni を 0 から 要素数(Data) - 2 まで 1 ずつ増やしながら繰り返す:\n    もし Data[i + 1] > Data[i] ならば:\n        kazu = kazu + 1`, ask:'kazu'}; },
() => { const L=R.int(20,80);
  return {tag:'条件で止める', code:`s = 0\nn = 0\ns <= ${L} の間繰り返す:\n    n = n + 1\n    s = s + n`, ask:'n'}; },
() => { const D=ProgUtil.arr(5,1,9);
  return {tag:'逆順・減らしながら', code:`Data = ${ProgUtil.js(D)}\nkekka = 0\ni を 要素数(Data) - 1 から 0 まで 1 ずつ減らしながら繰り返す:\n    kekka = kekka * 10 + Data[i]`, ask:'kekka'}; },
() => { const D=ProgUtil.arr(6,1,9), k=R.int(2,4);
  return {tag:'条件つき合計', code:`Data = ${ProgUtil.js(D)}\ngoukei = 0\ni を 0 から 要素数(Data) - 1 まで 1 ずつ増やしながら繰り返す:\n    もし i % 2 == 0 ならば:\n        goukei = goukei + Data[i]\n    そうでなければ:\n        goukei = goukei - Data[i]`, ask:'goukei'}; },
];

// ---------- 穴埋め問題のひな形 ----------
// desc: 問題文（日本語の手順）, code: 空欄入り, fill: 正解, wrong: 誤答, why: 解説
const FILL_T = [
() => { const D=ProgUtil.arr(5,10,90);
  return {part:'合計', desc:'配列 Data の値の合計を goukei に求める。', code:`Data = ${ProgUtil.js(D)}\ngoukei = 0\ni を 0 から 要素数(Data) - 1 まで 1 ずつ増やしながら繰り返す:\n    【ア】\n表示する(goukei)`,
    fill:'goukei = goukei + Data[i]', wrong:['goukei = Data[i]','goukei = goukei + i','goukei = goukei + 1'], why:'今までの合計に i 番目の値を足していく。goukei = Data[i] は上書き、+ i は添字を足している、+ 1 は個数を数えている。'}; },
() => { const D=ProgUtil.arr(6,1,50);
  return {part:'配列を全部見る', desc:'配列 Data のすべての値を先頭から順に表示する。', code:`Data = ${ProgUtil.js(D)}\ni を 0 から 【ア】 まで 1 ずつ増やしながら繰り返す:\n    表示する(Data[i])`,
    fill:'要素数(Data) - 1', wrong:['要素数(Data)','要素数(Data) + 1','要素数(Data) - 2'], why:'添字は0から始まるので、最後の添字は 要素数 − 1。要素数 までにすると Data[要素数] を参照して範囲外になる。'}; },
() => { const D=ProgUtil.arr(6,10,99);
  return {part:'最大値', desc:'配列 Data の最大値を saidai に求める。', code:`Data = ${ProgUtil.js(D)}\nsaidai = Data[0]\ni を 1 から 要素数(Data) - 1 まで 1 ずつ増やしながら繰り返す:\n    もし Data[i] 【ア】 saidai ならば:\n        saidai = Data[i]\n表示する(saidai)`,
    fill:'>', wrong:['<','==','!='], why:'今までの最大値より大きい値が見つかったら更新する。< にすると最小値を求めるプログラムになる。'}; },
() => { const D=ProgUtil.arr(6,10,99);
  return {part:'最小値', desc:'配列 Data の最小値を saisho に求める。Data の値はすべて正の数である。', code:`Data = ${ProgUtil.js(D)}\nsaisho = 【ア】\ni を 0 から 要素数(Data) - 1 まで 1 ずつ増やしながら繰り返す:\n    もし Data[i] < saisho ならば:\n        saisho = Data[i]\n表示する(saisho)`,
    fill:'Data[0]', wrong:['0','要素数(Data)','i'], why:'最初の候補は実際のデータの値にする。0 で始めると、すべて正の数なので一度も更新されず 0 のままになる。'}; },
() => { const D=ProgUtil.arr(6,40,100), k=R.pick([60,70,80]);
  return {part:'カウンタ', desc:`得点が${k}点以上の人数を kazu に数える。`, code:`Tensu = ${ProgUtil.js(D)}\nkazu = 0\ni を 0 から 要素数(Tensu) - 1 まで 1 ずつ増やしながら繰り返す:\n    もし Tensu[i] >= ${k} ならば:\n        kazu = 【ア】\n表示する(kazu)`,
    fill:'kazu + 1', wrong:['Tensu[i]','kazu + Tensu[i]','i'], why:'人数を数えるので、条件に合うたびに1を足す。kazu + Tensu[i] は得点の合計になってしまう。'}; },
() => { return {part:'入れ替え', desc:'Data[j] と Data[j + 1] の値を入れ替える。', code:`Data = [8, 3]\nj = 0\ntmp = Data[j]\nData[j] = 【ア】\nData[j + 1] = tmp\n表示する(Data)`,
    fill:'Data[j + 1]', wrong:['tmp','Data[j]','j + 1'], why:'tmp に Data[j] を逃がした後、Data[j] に右隣の値を入れ、最後に Data[j + 1] に tmp を入れる。'}; },
() => { const x=R.int(100,9999);
  return {part:'÷ と %', desc:'整数 x の各位の数字の和を wa に求める。一の位を取り出して足し、一の位を捨てることを繰り返す。', code:`x = ${x}\nwa = 0\nx > 0 の間繰り返す:\n    wa = wa + 【ア】\n    x = x ÷ 10\n表示する(wa)`,
    fill:'x % 10', wrong:['x ÷ 10','x / 10','10 % x'], why:'10で割った余りが一の位。÷ 10 は「一の位を捨てた数」。'}; },
() => { const T=ProgUtil.arr(8,0,3);
  return {part:'度数（配列で数える）', desc:'配列 Tohyo には各投票者が選んだ候補の番号（0〜3）が入っている。各候補の得票数を配列 Kosu に数える。', code:`Tohyo = ${ProgUtil.js(T)}\nKosu = [0, 0, 0, 0]\ni を 0 から 要素数(Tohyo) - 1 まで 1 ずつ増やしながら繰り返す:\n    【ア】 = Kosu[Tohyo[i]] + 1\n表示する(Kosu)`,
    fill:'Kosu[Tohyo[i]]', wrong:['Kosu[i]','Tohyo[i]','Kosu[Tohyo[i] + 1]'], why:'i 番目の人が選んだ候補の番号は Tohyo[i]。その候補の箱 Kosu[Tohyo[i]] を1増やす。Kosu[i] は「i番目の人」の箱になってしまう。'}; },
() => { const D=ProgUtil.arr(7,10,30);
  return {part:'隣どうしを比べる', desc:'配列 Kion の中で、前日より気温が上がった日の数を数える。', code:`Kion = ${ProgUtil.js(D)}\nkazu = 0\ni を 0 から 【ア】 まで 1 ずつ増やしながら繰り返す:\n    もし Kion[i + 1] > Kion[i] ならば:\n        kazu = kazu + 1\n表示する(kazu)`,
    fill:'要素数(Kion) - 2', wrong:['要素数(Kion) - 1','要素数(Kion)','1'], why:'Kion[i + 1] を使うので、i の最大は 要素数 − 2。要素数 − 1 だと最後に Kion[要素数] を参照して範囲外になる。'}; },
() => { const D=ProgUtil.arr(6,1,30);
  return {part:'分岐（偶数）', desc:'配列 Data の中の偶数の個数を数える。', code:`Data = ${ProgUtil.js(D)}\nkazu = 0\ni を 0 から 要素数(Data) - 1 まで 1 ずつ増やしながら繰り返す:\n    もし 【ア】 ならば:\n        kazu = kazu + 1\n表示する(kazu)`,
    fill:'Data[i] % 2 == 0', wrong:['Data[i] ÷ 2 == 0','Data[i] % 2 == 1','i % 2 == 0'], why:'2で割った余りが0なら偶数。i % 2 == 0 は「添字が偶数」で、値が偶数かどうかではない。'}; },
() => { const L=R.pick([50,100,200]);
  return {part:'条件で止める', desc:`1, 2, 3, … と順に足していき、合計が${L}を超えたときの n を求める。`, code:`goukei = 0\nn = 0\n【ア】 の間繰り返す:\n    n = n + 1\n    goukei = goukei + n\n表示する(n)`,
    fill:`goukei <= ${L}`, wrong:[`goukei > ${L}`,`goukei < ${L}`,`n <= ${L}`], why:`「の間繰り返す」には<b>続ける条件</b>を書く。「${L}を超えるまで」続ける＝「${L}以下の間」続ける。goukei > ${L} だと最初から成り立たず1回も実行されない。`}; },
() => { return {part:'二重ループ（組み合わせ）', desc:'配列 Na の5人から、2人の組をすべて表示する。同じ人どうしの組や、順番だけが違う組は表示しない。', code:`Na = ["A", "B", "C", "D", "E"]\nn = 要素数(Na)\ni を 0 から n - 2 まで 1 ずつ増やしながら繰り返す:\n    j を 【ア】 から n - 1 まで 1 ずつ増やしながら繰り返す:\n        表示する(Na[i], Na[j])`,
    fill:'i + 1', wrong:['0','i','1'], why:'j を i + 1 から始めると、i より後ろの人とだけ組むので、重複も同じ人どうしも出ない。'}; },
() => { const D=[3,8,12,19,25,31,40,47,52,66], v=R.pick(D);
  return {part:'二分探索', desc:`整列済みの配列 Data から ${v} を二分探索で探す。真ん中の値が探す値より小さければ、探す範囲を真ん中より右にしぼる。`, code:`Data = ${ProgUtil.js(D)}\natai = ${v}\nhidari = 0, migi = 要素数(Data) - 1\nmitsuketa = 0\nmitsuketa == 0 and hidari <= migi の間繰り返す:\n    aida = (hidari + migi) ÷ 2\n    もし Data[aida] == atai ならば:\n        mitsuketa = 1\n    そうでなくもし Data[aida] < atai ならば:\n        hidari = 【ア】\n    そうでなければ:\n        migi = aida - 1\n表示する(aida)`,
    fill:'aida + 1', wrong:['aida','aida - 1','migi + 1'], why:'真ん中（aida）はもう調べたので、その1つ右から。hidari = aida にすると、同じ場所を調べ続けて終わらないことがある。'}; },
() => { const D=ProgUtil.arr(5,10,99), v=R.pick(D);
  return {part:'探索とフラグ', desc:`配列 Data に ${v} があるかを調べ、なければ「なし」と表示する。`, code:`Data = ${ProgUtil.js(D)}\natai = ${v}\nmitsuketa = 0\ni を 0 から 要素数(Data) - 1 まで 1 ずつ増やしながら繰り返す:\n    もし Data[i] == atai ならば:\n        mitsuketa = 1\nもし mitsuketa == 【ア】 ならば:\n    表示する("なし")\nそうでなければ:\n    表示する("あり")`,
    fill:'0', wrong:['1','i','atai'], why:'見つかったときだけ mitsuketa が 1 になる。最後まで 0 のままなら見つからなかった。'}; },
() => { const N=[R.int(0,20),R.int(0,30),0,R.int(0,20)], S=ProgUtil.arr(4,5,25);
  return {part:'前の結果を使う', desc:'最初の在庫は50個。毎日「前日の在庫 ＋ 入荷 − 出荷」で在庫が変わる。', code:`Nyuka = ${ProgUtil.js(N)}\nShukka = ${ProgUtil.js(S)}\nzaiko = 50\nd を 0 から 3 まで 1 ずつ増やしながら繰り返す:\n    zaiko = 【ア】\n表示する(zaiko)`,
    fill:'zaiko + Nyuka[d] - Shukka[d]', wrong:['Nyuka[d] - Shukka[d]','50 + Nyuka[d] - Shukka[d]','zaiko - Nyuka[d] + Shukka[d]'], why:'前日の在庫 zaiko を元にする。50 + … にすると毎日最初の在庫から計算し直してしまう。'}; },
];

const PROG_DRILLS = [
{id:'trace', cat:'prog', u:'u3', icon:'🔍', name:'トレース（変数を追う）', gen(){
  for(let t=0;t<20;t++){
    const T=R.pick(TRACE_T)(); let res;
    try { res=ProgUtil.run(T.code); } catch(e){ continue; }
    let ans, q;
    if(T.ask==='out'){ ans=res.out.join(' '); q='次のプログラムを実行したとき、表示される値はどれか。数字または文字で答えなさい。'; }
    else if(T.ask.includes('[')){ const [, nm, k]=T.ask.match(/(\w+)\[(\d+)\]/); ans=String(res.r.raw[nm][+k]); q=`次のプログラムを実行した後の ${T.ask} の値を答えなさい。`; }
    else { ans=res.vars[T.ask]; q=`次のプログラムを実行した後の ${T.ask} の値を答えなさい。`; }
    if(ans===undefined || ans==='' || res.trace.length>200) continue;
    return {q, html:ProgUtil.code(T.code), ans:String(ans), sub:T.tag, code:T.code,
      e:`<b>答え：${Charts.esc(ans)}</b>　トレース表（各行を実行した直後の値。黄色は変わった値）${ProgUtil.traceHTML(res.trace)}`};
  }
}},
{id:'fill', cat:'prog', u:'u3', icon:'🧩', name:'穴埋め（第3問形式）', gen(){
  const T=R.pick(FILL_T)(); const ch=mkChoices(T.fill, T.wrong);
  let result='';
  try { const res=ProgUtil.run(T.code.replace('【ア】', T.fill)); result=res.out.join(' / '); } catch(e){}
  return {q:`【${T.part}】${T.desc}\n空欄【ア】に入るものとして最も適切なものはどれか。`, html:ProgUtil.code(T.code), c:ch.c, a:ch.a, sub:T.part, code:T.code.replace('【ア】', T.fill),
    e:`${T.why}${result?`<br>正しいプログラムの実行結果：<code>${Charts.esc(result)}</code>`:''}`};
}}
];

// ---------- 第4問：追加のデータドリル ----------
Charts.line = function(vals, labels, o={}){
  const W=o.w||460, H=o.h||250, L=46, Rr=12, T=12, B=40, mn=o.ymin??Math.min(...vals), mx=o.ymax??Math.max(...vals);
  const X=i=>L+i*(W-L-Rr)/(vals.length-1), Y=v=>H-B-(v-mn)/(mx-mn)*(H-T-B);
  let s=`<svg viewBox="0 0 ${W} ${H}" width="100%" style="max-width:${W}px" role="img" aria-label="折れ線グラフ">`;
  for(let v=mn; v<=mx+1e-9; v+=o.ystep) s+=`<line x1="${L}" y1="${Y(v)}" x2="${W-Rr}" y2="${Y(v)}" stroke="#e5e8ef"/><text x="${L-5}" y="${Y(v)+4}" font-size="11" text-anchor="end" fill="#555">${v}</text>`;
  labels.forEach((t,i)=>{ s+=`<text x="${X(i)}" y="${H-B+15}" font-size="10.5" text-anchor="middle" fill="#555">${t}</text>`; });
  s+=`<polyline points="${vals.map((v,i)=>`${X(i)},${Y(v)}`).join(' ')}" fill="none" stroke="#3b5bdb" stroke-width="2.5"/>`;
  vals.forEach((v,i)=>{ s+=`<circle cx="${X(i)}" cy="${Y(v)}" r="3.5" fill="#3b5bdb"/>`; });
  if(o.xl) s+=`<text x="${(L+W)/2}" y="${H-4}" font-size="12" text-anchor="middle">${o.xl}</text>`;
  return s+`<line x1="${L}" y1="${H-B}" x2="${W-Rr}" y2="${H-B}" stroke="#333"/></svg>`;
};
const DATA_DRILLS2 = [
{id:'judge', cat:'data', u:'u4', icon:'⚖️', name:'箱ひげ図の正誤判定（共テ形式）', gen(){
  const mk=()=>{ const a=[], c=R.int(40,65), s=R.int(8,16); for(let i=0;i<40;i++) a.push(Math.max(0,Math.min(100,Math.round(c+gauss()*s)))); return a; };
  let A,B,fa,fb,st;
  for(let t=0;t<200;t++){
    A=mk(); B=mk(); fa=Charts.five(A); fb=Charts.five(B);
    const sts=[
      [`A組の中央値は、B組の中央値より大きい`, fa[2]>fb[2]],
      [`A組の四分位範囲は、B組の四分位範囲より大きい`, fa[3]-fa[1] > fb[3]-fb[1]],
      [`B組の範囲は、A組の範囲より大きい`, fb[4]-fb[0] > fa[4]-fa[0]],
      [`A組の第3四分位数は、B組の中央値より大きい`, fa[3]>fb[2]],
      [`B組では、${fb[2]-3}点以上の生徒が20人以上いる`, true],
      [`A組では、${fa[1]+2}点以下の生徒は9人以下である`, false],
      [`B組の最低点は、A組の第1四分位数より低い`, fb[0]<fa[1]],
      [`平均点はA組の方が高い`, null],
      [`A組で最も人数が多い得点は${fa[2]}点である`, null],
    ];
    const T=sts.filter(x=>x[1]===true), F=sts.filter(x=>x[1]===false || x[1]===null);
    if(!T.length || F.length<3) continue;
    // 比較に使う値の差が小さすぎる問題は避ける
    if(Math.abs(fa[2]-fb[2])<3 || Math.abs((fa[3]-fa[1])-(fb[3]-fb[1]))<3) continue;
    st={t:R.pick(T), f:R.shuffle(F).slice(0,3)}; break;
  }
  const items=R.shuffle([st.t,...st.f]), a=items.indexOf(st.t);
  return {q:'A組とB組（各40人）の数学のテストの得点を箱ひげ図にした。図から読み取れることとして正しいものはどれか。', html:Charts.boxes([{label:'A組',f:fa},{label:'B組',f:fb}],{min:0,max:100,step:10,xl:'得点（点）'}),
    c:items.map(x=>x[0]), a,
    e:`A組：最小${fa[0]}、Q1 ${fa[1]}、中央値${fa[2]}、Q3 ${fa[3]}、最大${fa[4]}<br>B組：最小${fb[0]}、Q1 ${fb[1]}、中央値${fb[2]}、Q3 ${fb[3]}、最大${fb[4]}<br>
    ・40人の中央値は20番目と21番目の平均なので、中央値以上は20人以上いる。Q1以下は10人以上いる。<br>・<b>平均値や最頻値は箱ひげ図からは分からない</b>（共テの定番のひっかけ）。`};
}},
{id:'cross', cat:'data', u:'u4', icon:'🧾', name:'クロス集計の読み取り', gen(){
  const items=[['部活動に入っている','入っていない','毎日家で勉強する'],['スマホを1日3時間以上使う','3時間未満','睡眠が7時間未満'],['朝食を毎日食べる','食べない日がある','授業中に眠くなる']];
  const [g1,g2,y]=R.pick(items);
  let n1,n2,y1,y2;
  for(let t=0;t<100;t++){ n1=R.int(8,20)*10; n2=R.int(3,9)*10; y1=Math.round(n1*R.int(20,70)/100); y2=Math.round(n2*R.int(20,80)/100); if(y1>y2 && y1/n1 < y2/n2 - 0.08) break; }
  const r1=Math.round(y1/n1*1000)/10, r2=Math.round(y2/n2*1000)/10;
  const sts=[[`「${y}」と答えた人数は、「${g2}」の生徒の方が多い`,y2>y1],[`「${y}」と答えた割合は、「${g2}」の生徒の方が高い`,y2/n2>y1/n1],[`「${y}」と答えた割合は、「${g1}」の生徒の方が高い`,y1/n1>y2/n2],
    [`「${g1}」の生徒の半数以上が「${y}」と答えた`, y1/n1>=0.5],[`「${g1}」ことが原因で「${y}」が増えることが分かる`,false],[`全体の生徒のうち「${y}」と答えた生徒は${Math.round((y1+y2)/(n1+n2)*100)+10}%以上である`, (y1+y2)/(n1+n2)*100 >= Math.round((y1+y2)/(n1+n2)*100)+10]];
  const T=sts.filter(s=>s[1]), F=R.shuffle(sts.filter(s=>!s[1])).slice(0,3), ch=R.shuffle([T[0],...F]);
  return {q:`ある高校の生徒${n1+n2}人にアンケートを行い、次のクロス集計表を得た。表から読み取れることとして正しいものはどれか。`,
    html:`<table class="tbl" style="width:auto;margin:auto"><tr><th></th><th>「${y}」はい</th><th>いいえ</th><th>合計</th></tr><tr><th>${g1}</th><td>${y1}</td><td>${n1-y1}</td><td>${n1}</td></tr><tr><th>${g2}</th><td>${y2}</td><td>${n2-y2}</td><td>${n2}</td></tr></table>`,
    c:ch.map(s=>s[0]), a:ch.indexOf(T[0]),
    e:`割合を計算すると、「${g1}」は ${y1}÷${n1} ≒ ${r1}%、「${g2}」は ${y2}÷${n2} ≒ ${r2}%。<b>人数が多いことと割合が高いことは違う</b>。また、クロス集計表だけでは因果関係は分からない。`};
}},
{id:'ts', cat:'data', u:'u4', icon:'📉', name:'時系列データ（折れ線グラフ）', gen(){
  const base=R.int(20,40), v=[]; let x=base; for(let i=0;i<12;i++){ x=Math.max(5, x+R.int(-8,12)); v.push(x); }
  const lab=v.map((_,i)=>`${i+1}月`), kind=R.int(0,1);
  const mx=Math.ceil(Math.max(...v)/10)*10, mn=Math.floor(Math.min(...v)/10)*10;
  const html=Charts.line(v,lab,{ymin:mn,ymax:mx,ystep:10,xl:'月'})+`<div class="muted" style="font-size:13px">各月の値：${v.join(', ')}</div>`;
  if(kind===0){
    const inc=v.map((y,i)=>i?y-v[i-1]:-1e9), best=inc.indexOf(Math.max(...inc));
    const opts=R.shuffle([best,...R.shuffle([...Array(11)].map((_,i)=>i+1).filter(i=>i!==best)).slice(0,3)]);
    return {q:'ある店の月ごとの来店者数（百人）である。前の月からの増加数が最も大きいのは何月か。', html, c:opts.map(i=>`${i+1}月`), a:opts.indexOf(best),
      e:`前月との差：${v.map((y,i)=>i?`${i+1}月 ${y-v[i-1]>=0?'+':''}${y-v[i-1]}`:'').filter(Boolean).join('、')}<br>グラフの傾きが最も急な所を探す。値が最も大きい月とは限らない。`};
  }
  const k=R.int(2,11), ma=(v[k-2]+v[k-1]+v[k])/3;
  return {q:`ある店の月ごとの来店者数（百人）である。${k+1}月の3か月移動平均（${k-1}月・${k}月・${k+1}月の平均）を求めなさい（小数第2位を四捨五入して小数第1位まで）。`, html, ans:String(Math.round(ma*10)/10), tol:0.051,
    e:`(${v[k-2]} ＋ ${v[k-1]} ＋ ${v[k]}) ÷ 3 ＝ ${Math.round(ma*100)/100} → <b>${Math.round(ma*10)/10}</b><br>移動平均は、細かい変動をならして全体の傾向（トレンド）を見るために使う。`};
}}
];
DRILLS.push(...PROG_DRILLS, ...DATA_DRILLS2);
