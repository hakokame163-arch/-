// ランダム生成ドリル（計算ドリル cat:'calc' / データ分析 cat:'data'）
// gen() は {q, html?, ans?(文字列), tol?(数値許容誤差), c?(選択肢), a?(正解番号), e(解説)} を返す
const R = {
  int:(a,b)=>a+Math.floor(Math.random()*(b-a+1)),
  pick:a=>a[Math.floor(Math.random()*a.length)],
  shuffle:a=>{a=[...a];for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a;},
  num:n=>Number(n).toLocaleString('ja-JP',{maximumFractionDigits:3}),
};
const SUP = n => String(n).replace(/\d/g, d => '⁰¹²³⁴⁵⁶⁷⁸⁹'[d]);
// 正解と誤答候補から選択肢を作る（重複除去、4つ）
function mkChoices(correct, wrongs){
  const set=[String(correct)];
  for(const w of wrongs){ const s=String(w); if(!set.includes(s)) set.push(s); if(set.length===4) break; }
  const c=R.shuffle(set); return {c, a:c.indexOf(String(correct))};
}
const pad = (s,n) => s.padStart(n,'0');

const DRILLS = [
// ======== 計算ドリル ========
{id:'b2d', cat:'calc', u:'u2', icon:'🔢', name:'2進数 → 10進数', gen(){
  const n=R.int(5,255), b=n.toString(2), L=b.length;
  const terms=[...b].map((d,i)=>`${d}×${2**(L-1-i)}`).join(' ＋ ');
  return {q:`2進数 ${b} を10進数で表しなさい。`, ans:String(n), e:`各桁に重み（右から1, 2, 4, 8 …）を掛けて足す。<br>${terms} ＝ <b>${n}</b>`};}},
{id:'d2b', cat:'calc', u:'u2', icon:'🔁', name:'10進数 → 2進数', gen(){
  const n=R.int(5,255); let x=n, rows=[];
  while(x>0){ rows.push(`${x} ÷ 2 ＝ ${Math.floor(x/2)} 余り ${x%2}`); x=Math.floor(x/2); }
  return {q:`10進数 ${n} を2進数で表しなさい。`, ans:n.toString(2), bin:true, e:`2で割り続け、余りを下から順に並べる。<br>${rows.join('<br>')}<br>→ <b>${n.toString(2)}</b>`};}},
{id:'b2h', cat:'calc', u:'u2', icon:'🔣', name:'2進数 → 16進数', gen(){
  const n=R.int(17,255), b=pad(n.toString(2),8), h=n.toString(16).toUpperCase();
  return {q:`2進数 ${b} を16進数で表しなさい。`, ans:h, hex:true, e:`右から4桁ずつ区切る：${b.slice(0,4)} | ${b.slice(4)}<br>${b.slice(0,4)} ＝ ${parseInt(b.slice(0,4),2)} → ${parseInt(b.slice(0,4),2).toString(16).toUpperCase()}、${b.slice(4)} ＝ ${parseInt(b.slice(4),2)} → ${parseInt(b.slice(4),2).toString(16).toUpperCase()}<br>→ <b>${h}</b>`};}},
{id:'h2d', cat:'calc', u:'u2', icon:'🔤', name:'16進数 → 10進数', gen(){
  const n=R.int(17,255), h=n.toString(16).toUpperCase();
  return {q:`16進数 ${h} を10進数で表しなさい。`, ans:String(n), e:`${h[0]}（${parseInt(h[0],16)}）×16 ＋ ${h[1]}（${parseInt(h[1],16)}）×1 ＝ <b>${n}</b>`};}},
{id:'add', cat:'calc', u:'u2', icon:'➕', name:'2進数の足し算', gen(){
  const a=R.int(3,15), b=R.int(3,15), s=a+b;
  return {q:`2進数の計算をしなさい。\n${pad(a.toString(2),4)} ＋ ${pad(b.toString(2),4)}`, ans:s.toString(2), bin:true, e:`10進数にすると ${a} ＋ ${b} ＝ ${s}。2進数で <b>${s.toString(2)}</b>。<br>1＋1＝10 で桁が上がることに注意。`};}},
{id:'comp', cat:'calc', u:'u3', icon:'➖', name:'2の補数（負の数を表す）', gen(){
  const n=R.int(1,127), p=pad(n.toString(2),8), inv=[...p].map(d=>d==='0'?'1':'0').join(''), r=pad(((256-n)).toString(2),8);
  return {q:`−${n} を8ビットの2の補数で表しなさい。`, ans:r, bits:8, e:`${n} ＝ ${p}<br>各ビットを反転 → ${inv}<br>1を足す → <b>${r}</b>`};}},
{id:'comp2', cat:'calc', u:'u3', icon:'🔙', name:'2の補数 → 10進数', gen(){
  const n=R.int(1,128), r=pad((256-n).toString(2),8), inv=[...r].map(d=>d==='0'?'1':'0').join('');
  return {q:`8ビットの2の補数で表された ${r} は、10進数でいくつか。`, ans:String(-n), e:`先頭が1なので負の数。反転 → ${inv}、1を足す → ${pad(n.toString(2),8)} ＝ ${n}。よって <b>−${n}</b>`};}},
{id:'logic', cat:'calc', u:'u3', icon:'🔀', name:'ビットごとの論理演算', gen(){
  const a=R.int(1,15), b=R.int(1,15), op=R.pick(['AND','OR','XOR']);
  const r = op==='AND'?a&b : op==='OR'?a|b : a^b;
  const rule={AND:'両方1のときだけ1',OR:'どちらかが1なら1',XOR:'異なるときに1'}[op];
  return {q:`次の計算の結果を4桁の2進数で答えなさい。\n${pad(a.toString(2),4)} ${op} ${pad(b.toString(2),4)}`, ans:pad(r.toString(2),4), bits:4, e:`各桁ごとに計算する（${op}：${rule}）。<br><code>${pad(a.toString(2),4)}<br>${pad(b.toString(2),4)}<br>────<br>${pad(r.toString(2),4)}</code>`};}},
{id:'gate', cat:'calc', u:'u3', icon:'🔌', name:'論理回路の出力', gen(){
  const T=[['(A AND B) OR C',(a,b,c)=>(a&b)|c],['A XOR B',(a,b)=>a^b],['NOT (A OR B)',(a,b)=>1-(a|b)],['(A OR B) AND (NOT C)',(a,b,c)=>(a|b)&(1-c)],
    ['(A XOR B) AND C',(a,b,c)=>(a^b)&c],['(NOT A) OR (B AND C)',(a,b,c)=>(1-a)|(b&c)],['NOT (A AND B)',(a,b)=>1-(a&b)],['(A AND B) XOR (B OR C)',(a,b,c)=>(a&b)^(b|c)]];
  const [s,f]=R.pick(T), a=R.int(0,1), b=R.int(0,1), c=R.int(0,1), r=f(a,b,c), useC=s.includes('C');
  return {q:`A＝${a}、B＝${b}${useC?`、C＝${c}`:''} のとき、次の論理式の値はいくつか。\n${s}`, c:['0','1'], a:r, e:`式に値を入れて、括弧の中から順に計算する。<br>${s.replace(/A/g,a).replace(/B/g,b).replace(/C/g,c)} ＝ <b>${r}</b><br>AND：両方1で1 ／ OR：どちらか1で1 ／ XOR：異なると1 ／ NOT：反転`};}},
{id:'bits', cat:'calc', u:'u2', icon:'📏', name:'必要なビット数', gen(){
  const n=R.int(3,1000), k=Math.ceil(Math.log2(n));
  return {q:`${n}種類のものを区別して表すには、最低何ビット必要か。`, ans:String(k), e:`2${SUP(k-1)} ＝ ${2**(k-1)} では足りず、2${SUP(k)} ＝ ${2**k} なら ${n}種類を表せる。→ <b>${k}ビット</b>`};}},
{id:'img', cat:'calc', u:'u2', icon:'🖼️', name:'画像のデータ量', gen(){
  const [w,h]=R.pick([[640,480],[800,600],[1024,768],[1280,720],[320,240],[100,100],[200,150]]), bit=R.pick([1,8,16,24]);
  const B=w*h*bit/8, ch=mkChoices(R.num(B)+' バイト',[R.num(B*8)+' バイト',R.num(B/8)+' バイト',R.num(B*3)+' バイト',R.num(w*h)+' バイト',R.num(B*2)+' バイト']);
  return {q:`横${w}×縦${h}画素、1画素あたり${bit}ビットで表す画像のデータ量は何バイトか（圧縮しないものとする）。`, ...ch, e:`画素数 × ビット数 ÷ 8 ＝ ${w}×${h}×${bit}÷8 ＝ <b>${R.num(B)}バイト</b>（8で割ってビットをバイトに直す）`};}},
{id:'snd', cat:'calc', u:'u2', icon:'🎵', name:'音声のデータ量', gen(){
  const f=R.pick([8000,16000,44100,48000]), bit=R.pick([8,16]), chn=R.pick([1,2]), sec=R.pick([1,2,5,10]);
  const B=f*bit*chn*sec/8, ch=mkChoices(R.num(B)+' バイト',[R.num(B*8)+' バイト',R.num(B/chn===B?B*2:B/chn)+' バイト',R.num(B*60)+' バイト',R.num(B/2)+' バイト']);
  return {q:`サンプリング周波数${R.num(f)}Hz、量子化ビット数${bit}ビット、${chn===2?'ステレオ（2チャンネル）':'モノラル（1チャンネル）'}で${sec}秒間録音した音声のデータ量は何バイトか（圧縮しないものとする）。`, ...ch,
    e:`周波数 × ビット数 × チャンネル数 × 秒数 ÷ 8<br>＝ ${R.num(f)}×${bit}×${chn}×${sec}÷8 ＝ <b>${R.num(B)}バイト</b>`};}},
{id:'xfer', cat:'calc', u:'u4', icon:'🚀', name:'転送時間', gen(){
  const sp=R.pick([10,20,40,50,80,100,200]), sec=R.pick([1,2,4,5,8,10,16,20]), mb=sp*sec/8;
  if(!Number.isInteger(mb)) return this.gen();
  const ch=mkChoices(sec+' 秒',[mb/sp+' 秒',sec*8+' 秒',sec/2+' 秒',sec*2+' 秒']);
  return {q:`${mb}MBのファイルを、通信速度${sp}Mbpsの回線で送るのにかかる時間はどれか（他の要因は考えない）。`, ...ch, e:`${mb}MB ＝ ${mb}×8 ＝ ${mb*8}Mビット。${mb*8} ÷ ${sp} ＝ <b>${sec}秒</b>（bpsは「ビット毎秒」なので、バイトをビットに直す）`};}},
{id:'pwd', cat:'calc', u:'u1', icon:'🔐', name:'パスワードの組み合わせ', gen(){
  const [k,desc]=R.pick([[10,'数字（10種類）'],[26,'英小文字（26種類）'],[36,'英小文字と数字（36種類）'],[52,'英大文字と英小文字（52種類）'],[62,'英大小文字と数字（62種類）']]), n=R.int(3,8);
  const ch=mkChoices(`${k}${SUP(n)} 通り`,[`${n}${SUP(k)} 通り`,`${k}×${n} 通り`,`${k}${SUP(n-1)} 通り`,`${k+n} 通り`]);
  return {q:`${desc}を使った${n}文字のパスワードは、全部で何通りあるか。`, ...ch, e:`1文字ごとに${k}通り選べるので、${k}を${n}回掛ける → <b>${k}${SUP(n)}通り</b>`};}},
{id:'key', cat:'calc', u:'u4', icon:'🔑', name:'暗号の鍵の数', gen(){
  const n=R.int(3,50), pub=Math.random()<0.4;
  return pub ? {q:`${n}人が公開鍵暗号方式で互いに通信するとき、必要な鍵（公開鍵と秘密鍵）は全部で何個か。`, ans:String(2*n), e:`1人につき公開鍵と秘密鍵の1組（2個）。${n}×2 ＝ <b>${2*n}個</b>`}
    : {q:`${n}人がそれぞれ異なる共通鍵を使って、互いに暗号化通信をするとき、必要な共通鍵は何個か。`, ans:String(n*(n-1)/2), e:`2人の組み合わせごとに1個必要。${n}×${n-1}÷2 ＝ <b>${n*(n-1)/2}個</b>`};}},
{id:'subnet', cat:'calc', u:'u4', icon:'🌐', name:'サブネットとホスト数', gen(){
  const p=R.int(20,29), h=32-p;
  return {q:`IPv4で、ネットワーク部が${p}ビット（/${p}）のネットワークに割り当てられるIPアドレス（機器の数）は最大何個か。`, ans:String(2**h-2), e:`ホスト部は 32 − ${p} ＝ ${h}ビット → 2${SUP(h)} ＝ ${2**h}通り。ホスト部がすべて0とすべて1の2つを除いて <b>${2**h-2}個</b>`};}},
{id:'dncl', cat:'calc', u:'u3', icon:'➗', name:'÷ と % の計算（DNCL）', gen(){
  const a=R.int(10,99), b=R.int(2,9), op=R.pick(['÷','%']);
  const r = op==='÷' ? Math.floor(a/b) : a%b;
  return {q:`共通テスト用プログラム表記で、次の式の値を答えなさい。\n${a} ${op} ${b}`, ans:String(r), e:`${a} ÷ ${b}（割り算）＝ ${Math.floor(a/b)} 余り ${a%b}<br>÷ は商の整数部分、% は余り → <b>${r}</b>`};}},

// ======== データ分析 ========
{id:'corr', cat:'data', u:'u4', icon:'📈', name:'散布図と相関係数', gen(){
  const target=R.pick([-0.9,-0.6,0,0.6,0.9]); let pts, r;
  for(let t=0;t<50;t++){
    pts=[]; for(let i=0;i<25;i++){ const x=Math.random()*2-1, z=gauss(); pts.push([x, target*x/0.577 + Math.sqrt(1-target*target)*z]); }
    r=Charts.corr(pts); if(Math.abs(r-target)<0.08) break;
  }
  const xs=pts.map(p=>p[0]), ys=pts.map(p=>p[1]), mnY=Math.min(...ys), mxY=Math.max(...ys);
  const P=pts.map(([x,y])=>[Math.round((x+1)*50), Math.round((y-mnY)/(mxY-mnY)*80+10)]);
  const opts=['−0.9','−0.6','0.0','0.6','0.9'], vals=[-0.9,-0.6,0,0.6,0.9];
  const realR=Charts.corr(P); let best=0; vals.forEach((v,i)=>{ if(Math.abs(v-realR)<Math.abs(vals[best]-realR)) best=i; });
  return {q:'次の散布図の相関係数に最も近い値はどれか。', html:Charts.scatter(P,{xmin:0,xmax:100,xstep:20,ymin:0,ymax:100,ystep:20,xl:'x',yl:'y'}), c:opts, a:best,
    e:`実際の相関係数は約 ${realR.toFixed(2)}。右上がりなら正、右下がりなら負。点が直線に近く集まるほど、絶対値が1に近い。`};}},
{id:'box', cat:'data', u:'u4', icon:'📦', name:'箱ひげ図の比較', gen(){
  const mk=()=>{ const a=[]; const c=R.int(35,65), s=R.int(6,18); for(let i=0;i<21;i++) a.push(Math.max(0,Math.min(100,Math.round(c+gauss()*s)))); return a; };
  let A,B,fa,fb,kind,va,vb;
  const kinds=[['中央値','が大きい',f=>f[2]],['四分位範囲','が大きい',f=>f[3]-f[1]],['範囲（最大値−最小値）','が大きい',f=>f[4]-f[0]],['第3四分位数','が大きい',f=>f[3]],['最小値','が小さい',f=>-f[0]]];
  for(let t=0;t<100;t++){ A=mk(); B=mk(); fa=Charts.five(A); fb=Charts.five(B); kind=R.pick(kinds); va=kind[2](fa); vb=kind[2](fb); if(Math.abs(va-vb)>=5) break; }
  const ans = va>vb?0:1;
  return {q:`A組とB組（各21人）のテストの得点を箱ひげ図にした。${kind[0]}${kind[1]}のはどちらか。`, html:Charts.boxes([{label:'A組',f:fa},{label:'B組',f:fb}],{min:0,max:100,step:10,xl:'得点'}), c:['A組','B組'], a:ans,
    e:`A組：最小${fa[0]}、Q1 ${fa[1]}、中央値${fa[2]}、Q3 ${fa[3]}、最大${fa[4]}<br>B組：最小${fb[0]}、Q1 ${fb[1]}、中央値${fb[2]}、Q3 ${fb[3]}、最大${fb[4]}<br>箱の中の線が中央値、箱の長さが四分位範囲、ひげの端から端までが範囲。`};}},
{id:'stats', cat:'data', u:'u4', icon:'🧮', name:'代表値・四分位数の計算', gen(){
  const kind=R.pick(['平均値','中央値','最頻値','範囲','第1四分位数','第3四分位数','四分位範囲','分散']);
  let a, n;
  for(let t=0;t<200;t++){
    n = kind==='分散' ? 5 : R.int(7,10);
    a=[]; for(let i=0;i<n;i++) a.push(R.int(1,20));
    if(kind==='最頻値'){ const v=R.pick(a); a[R.int(0,n-1)]=v; a[R.int(0,n-1)]=v; const cnt={}; a.forEach(x=>cnt[x]=(cnt[x]||0)+1); const mx=Math.max(...Object.values(cnt)); if(Object.values(cnt).filter(c=>c===mx).length!==1) continue; }
    if((kind==='平均値'||kind==='分散') && Charts.mean(a)%1!==0) continue;
    break;
  }
  const s=[...a].sort((x,y)=>x-y), f=Charts.five(a), m=Charts.mean(a);
  let ans, e;
  switch(kind){
    case '平均値': ans=m; e=`合計 ${a.reduce((x,y)=>x+y,0)} ÷ ${n}個 ＝ <b>${m}</b>`; break;
    case '中央値': ans=f[2]; e=`小さい順：${s.join(', ')}<br>${n%2?`真ん中（${(n+1)/2}番目）`:`真ん中の2つ（${n/2}番目と${n/2+1}番目）の平均`} → <b>${f[2]}</b>`; break;
    case '最頻値': { const cnt={}; a.forEach(x=>cnt[x]=(cnt[x]||0)+1); ans=+Object.keys(cnt).sort((x,y)=>cnt[y]-cnt[x])[0]; e=`最も多く出てくる値 → <b>${ans}</b>（${cnt[ans]}回）`; break; }
    case '範囲': ans=f[4]-f[0]; e=`最大値 ${f[4]} − 最小値 ${f[0]} ＝ <b>${ans}</b>`; break;
    case '第1四分位数': ans=f[1]; e=`小さい順：${s.join(', ')}<br>中央値より前の半分${n%2?'（中央値は含めない）':''}：${s.slice(0,Math.floor(n/2)).join(', ')} の中央値 → <b>${f[1]}</b>`; break;
    case '第3四分位数': ans=f[3]; e=`小さい順：${s.join(', ')}<br>中央値より後の半分${n%2?'（中央値は含めない）':''}：${s.slice(Math.ceil(n/2)).join(', ')} の中央値 → <b>${f[3]}</b>`; break;
    case '四分位範囲': ans=f[3]-f[1]; e=`小さい順：${s.join(', ')}<br>Q1 ＝ ${f[1]}、Q3 ＝ ${f[3]} → Q3 − Q1 ＝ <b>${ans}</b>`; break;
    case '分散': ans=Charts.variance(a); e=`平均 ${m}。偏差の2乗：${a.map(v=>`(${v}−${m})²＝${(v-m)**2}`).join('、')}<br>その平均 ＝ ${a.map(v=>(v-m)**2).reduce((x,y)=>x+y,0)} ÷ ${n} ＝ <b>${+ans.toFixed(2)}</b>`; break;
  }
  return {q:`次のデータの${kind}を求めなさい。${kind==='分散'?'（小数になる場合は小数第2位まで）':''}\n${a.join(', ')}`, ans:String(+ans.toFixed(2)), tol:0.011, e};}},
{id:'hist', cat:'data', u:'u4', icon:'📊', name:'ヒストグラムの読み取り', gen(){
  let a,bins,kind,ansIdx;
  for(let t=0;t<200;t++){
    a=[]; const c=R.int(50,75); for(let i=0;i<20;i++) a.push(Math.max(30,Math.min(99,Math.round(c+gauss()*12))));
    bins=[30,40,50,60,70,80,90].map(lo=>({lo,label:`${lo}〜`,n:a.filter(v=>v>=lo&&v<lo+10).length}));
    kind=R.pick(['最頻値','中央値']);
    if(kind==='最頻値'){ const mx=Math.max(...bins.map(b=>b.n)); if(bins.filter(b=>b.n===mx).length!==1) continue; ansIdx=bins.findIndex(b=>b.n===mx); break; }
    const s=[...a].sort((x,y)=>x-y), b10=Math.floor(s[9]/10), b11=Math.floor(s[10]/10); if(b10!==b11) continue; ansIdx=b10-3; break;
  }
  return {q:`20人の得点のヒストグラムである（例：「60〜」は60点以上70点未満）。${kind==='最頻値'?'最頻値':'中央値'}が含まれる階級はどれか。`, html:Charts.hist(bins,{xl:'得点（点）'}), c:bins.map(b=>`${b.lo}点以上${b.lo+10}点未満`), a:ansIdx,
    e: kind==='最頻値' ? 'ヒストグラムで最も柱が高い階級が、最頻値を含む階級。' : `20人の中央値は、小さい方から10番目と11番目の平均。左から度数を足していき、10番目と11番目が入る階級を探す（度数：${bins.map(b=>b.n).join(', ')}）。`};}},
{id:'corr2', cat:'data', u:'u4', icon:'🧠', name:'相関と因果・データの尺度', gen(){
  const Q=[
    {q:'「睡眠時間」と「テストの得点」に正の相関があった。最も適切な考察はどれか。',c:['睡眠時間を増やせば必ず得点が上がる','得点が高い人ほど睡眠時間が長い傾向がある','得点が上がると睡眠時間が増える','2つには因果関係がある'],a:1,e:'相関は「傾向がある」ことしか示さない。因果関係は別の検証が必要。'},
    {q:'「市の消防車の台数」と「火災の件数」に正の相関があった。最も考えられる理由はどれか。',c:['消防車が火災を引き起こしている','市の人口や規模という共通の要因がある','火災が起きると消防車が自然に増える','偶然であり、相関係数の計算が誤っている'],a:1,e:'人口の多い市ほど消防車も火災も多い。第三の要因による疑似相関。'},
    {q:'「学年順位」はどの尺度か。',c:['名義尺度','順序尺度','間隔尺度','比例尺度'],a:1,e:'順位は順番に意味があるが、1位と2位の差と2位と3位の差が等しいとは限らないので順序尺度。'},
    {q:'「西暦（年）」はどの尺度か。',c:['名義尺度','順序尺度','間隔尺度','比例尺度'],a:2,e:'差（間隔）には意味があるが、西暦0年は「時間がない」ことではなく、比率（2000年は1000年の2倍）に意味がないので間隔尺度。'},
    {q:'「体重（kg）」はどの尺度か。',c:['名義尺度','順序尺度','間隔尺度','比例尺度'],a:3,e:'0kgは「重さがない」ことを表し、60kgは30kgの2倍と言えるので比例尺度。'},
    {q:'「電話番号」はどの尺度か。',c:['名義尺度','順序尺度','間隔尺度','比例尺度'],a:0,e:'数字だが区別のためのものなので名義尺度。平均などの計算に意味はない。'},
    {q:'相関係数が0に近いときの説明として最も適切なものはどれか。',c:['2つの量に関係は全くない','直線的な関係はほとんどない（曲線的な関係はあるかもしれない）','強い正の相関がある','データが少なすぎる'],a:1,e:'相関係数は直線的な関係の強さ。U字型などの関係があっても0に近くなることがある。'},
    {q:'外れ値が1つ含まれるデータの代表値として、平均値より中央値が適している理由はどれか。',c:['中央値の方が計算が簡単だから','中央値は外れ値の影響を受けにくいから','中央値は必ず整数になるから','平均値は外れ値を除いて計算するから'],a:1,e:'平均値は極端な値に引っ張られるが、中央値は順番で決まるので影響が小さい。'}
  ];
  return {...R.pick(Q)};}},
];
function gauss(){ let u=0,v=0; while(!u) u=Math.random(); while(!v) v=Math.random(); return Math.sqrt(-2*Math.log(u))*Math.cos(2*Math.PI*v); }
