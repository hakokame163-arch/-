{
// ---------- 共通 ----------
const $=s=>document.querySelector(s), V=$("#v"), NOW=()=>Date.now();
const esc=s=>String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const f=s=>esc(s).replace(/\^(-\d+|\d*[+-]|\d+)/g,(m,a)=>`<sup>${a.replace("-","−")}</sup>`).replace(/([A-Za-z\)\]])(\d+)/g,"$1<sub>$2</sub>").replace(/([\)\]])n(?![a-z0-9])/g,"$1<sub>n</sub>");
const shuf=a=>{a=[...a];for(let i=a.length;i>1;){const j=rnd(i--);[a[i],a[j]]=[a[j],a[i]]}return a};
const T=Object.fromEntries(TOPICS.map(([id,g,n,c],i)=>[id,{id,g,n,c,i}]));
const SHORT=["気体","ハロ","硫黄","窒炭","アル","両性","遷移","沈殿","工業","炭化","OH","酸","芳香","異性","糖","蛋白","合成","計算","状態","平衡"];
const ymd=(d=new Date())=>d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0");
const dn=(s=ymd())=>{const[y,m,d]=s.split("-");return Date.UTC(y,m-1,d)/864e5};
const fromDn=n=>new Date(n*864e5).toISOString().slice(0,10); // UTC の通算日どうしの変換なのでずれない
const jd=n=>{const d=new Date(n*864e5);return`${d.getUTCMonth()+1}/${d.getUTCDate()}（${"日月火水木金土"[d.getUTCDay()]}）`};
let tt;const toast=s=>{$("#toast").textContent=s;clearTimeout(tt);tt=setTimeout(()=>$("#toast").textContent="",2400)};

// ---------- 保存 ----------
const blank=()=>({v:1,t:0,srs:{},st:{},wrong:{},days:{},xp:0,mocks:[],done:{},set:{exam:"2027-01-17",min:60},plan:null});
const norm=o=>{const b=blank();if(!o||typeof o!="object")return b;for(const k in b)if(o[k]!==undefined&&(b[k]===null||typeof o[k]==typeof b[k]))b[k]=o[k];if(!/^\d{4}-\d\d-\d\d$/.test(b.set.exam))b.set.exam="2027-01-17";b.set.min=+b.set.min||60;b.mocks=(Array.isArray(b.mocks)?b.mocks:[]).map(m=>({d:/^[\d-]+$/.test(m.d)?m.d:ymd(),s:+m.s||0,m:+m.m||0,k:m.k=="full"?"full":"part"}));if(b.plan&&!(Array.isArray(b.plan.order)&&b.plan.order.every(x=>T[x])))b.plan=null;return b};
let S=blank();try{S=norm(JSON.parse(localStorage.getItem("chem-v1")))}catch{}
let ref=null,busy=0,dirty=0,stm,sync="この端末に保存";
function save(){S.t=NOW();try{localStorage.setItem("chem-v1",JSON.stringify(S))}catch{}dirty=1;clearTimeout(stm);stm=setTimeout(push,3000)}
async function push(){if(!ref||busy||!dirty)return;busy=1;dirty=0;try{await ref.set(JSON.parse(JSON.stringify(S)));sync="アカウントに保存ずみ"}catch{dirty=1;sync="この端末に保存（同期は再試行中）";clearTimeout(stm);stm=setTimeout(push,30000)}busy=0;if(dirty&&sync[0]=="ア")push()}
function merge(a,b){ // 別端末の記録と合わせる。項目ごとに進んでいるほうを残す
  const n=a.t>=b.t?a:b,o=n===a?b:a,r=norm(JSON.parse(JSON.stringify(n)));
  for(const k in o.srs)if(!r.srs[k]||o.srs[k][3]>r.srs[k][3])r.srs[k]=[...o.srs[k]];
  for(const k in o.st)if(!r.st[k]||o.st[k][1]>r.st[k][1])r.st[k]=[...o.st[k]];
  for(const k in o.days)if(!r.days[k]||o.days[k][0]>r.days[k][0])r.days[k]=[...o.days[k]];
  r.done={...o.done,...r.done};r.xp=Math.max(a.xp,b.xp);
  const seen=new Set(r.mocks.map(m=>JSON.stringify(m)));for(const m of o.mocks)if(!seen.has(JSON.stringify(m)))r.mocks.push(m);r.mocks.sort((x,y)=>x.d<y.d?-1:x.d>y.d?1:0);return r}
async function cloud(){try{const[db,user]=await Promise.all([window.claude.use("db"),window.claude.use("user")]);if(!db||!user)return;const id=await user.id();if(!id)return;const d=db.doc("data/users/"+id+"/chem");let s=await d.get();
  if(s.metadata?.fromCache){s=await new Promise((ok,no)=>{const off=d.onSnapshot(x=>{if(!x.metadata?.fromCache){off?.();ok(x)}},no);setTimeout(()=>no(1),60000)})}
  if(s.exists){S=merge(S,norm(JSON.parse(JSON.stringify(s.data()))));try{localStorage.setItem("chem-v1",JSON.stringify(S))}catch{}if(/^(today|log|)$/.test(location.hash.slice(1)))route()}
  ref=d;sync="アカウントに保存ずみ";dirty=1;push()}catch{}}
if(window.claude?.use)cloud();
addEventListener("visibilitychange",()=>{if(document.hidden)push()});

// ---------- 記録と習熟度 ----------
const today=()=>S.days[ymd()]||=[0,0];
function rec(t,ok,sid){const s=S.st[t]||=[0,0,""];s[1]++;if(ok)s[0]++;s[2]=(s[2]+(ok?1:0)).slice(-30);const d=today();d[0]++;if(ok)d[1]++;S.xp+=ok?2:1;
  if(sid){if(ok){if(S.wrong[sid]&&--S.wrong[sid]<=0)delete S.wrong[sid]}else S.wrong[sid]=Math.min(3,(S.wrong[sid]||0)+2)}save()}
const rate=t=>{const r=S.st[t]?.[2]||"";return r.length?[...r].filter(x=>x=="1").length/r.length:null};
const lvl=t=>{const r=rate(t);return r===null?0:r*Math.min(1,(S.st[t][2].length)/20)};
const left=()=>dn(S.set.exam)-dn();
const streak=()=>{let n=0,d=dn();if(!S.days[fromDn(d)]?.[0])d--;while(S.days[fromDn(d)]?.[0]){n++;d--}return n};
const weak=()=>TOPICS.map(x=>x[0]).sort((a,b)=>(lvl(a)+(a[0]=="t"?.15:0))-(lvl(b)+(b[0]=="t"?.15:0)));
const elemN=()=>{let n=0;while(n<ELEMS.length&&S.xp>=need(n))n++;return n},need=n=>10*(n+1)+n*n;

// ---------- カード ----------
const kT=([n,,,,,k])=>k=="炎色"?"i-alk":k=="単体・気体"?(/窒素/.test(n)?"i-npc":/オゾン/.test(n)?"i-os":"i-halo"):/ヨードホルム/.test(n)?"o-alc":/フェノール|アニリン|アゾ/.test(n)?"o-aro":/デンプン/.test(n)?"p-sug":/ビウレット|キサント/.test(n)?"p-pro":k=="沈殿"?"i-ppt":"i-tra";
const ALL=[...CARDS.map((c,i)=>({id:"c"+i,t:c[0],q:c[1],a:c[2],w:c[3]})),
 ...COLORS.map((c,i)=>({id:"k"+i,t:kT(c),q:`${c[0]}\n${c[1]}\n${c[5]=="炎色"?"炎色反応の色":"色"}は？`,a:c[2],w:c[6],c:c[4]})),
 ...GASES.map((g,i)=>({id:"g"+i,t:"i-gas",q:`${g[0]} ${g[1]} の実験室での製法・捕集法は？`,a:`${g[2]}（加熱${g[3]}）\n${g[4]}置換`,w:g[6]})),
 ...POLYS.map((p,i)=>({id:"p"+i,t:"p-syn",q:`${p[0]} の単量体と重合の種類は？`,a:`${p[1]}\n${p[2]}`,w:p[3]})),
 ...DETECT.map((d,i)=>({id:"d"+i,t:i<4||i==0?"o-alc":i<9?"o-aro":i<13?"p-pro":i==13?"p-sug":"i-gas",q:`${d[0]} で検出するものと、見え方は？`,a:`${d[1]}\n${d[2]}`,w:d[3]}))];
const CID=Object.fromEntries(ALL.map(c=>[c.id,c]));
const newOrder=(()=>{const k={};return ALL.map(c=>({c,o:(k[c.t]=(k[c.t]||0)+1)+(c.t[0]=="t"?3:0)})).sort((a,b)=>a.o-b.o).map(x=>x.c)})();
function due(){const n=dn(),old=ALL.filter(c=>S.srs[c.id]&&S.srs[c.id][1]<=n),un=newOrder.filter(c=>!S.srs[c.id]),L=left(),per=Math.min(40,Math.max(10,Math.ceil((un.length+(S.days[ymd()]?.[2]||0))/Math.max(1,L-4))));return{old,fresh:un.slice(0,Math.max(0,per-(S.days[ymd()]?.[2]||0)))}}
function grade(c,g){const n=dn(),p=S.srs[c.id];if(!p){const d=today();d[2]=(d[2]||0)+1}let b=p?p[0]:0,l=p?p[2]:0;if(g==0){b=0;l++}else if(g==1)b=Math.max(1,b);else b=Math.min(5,b+1);
  let iv=g==0?0:g==1?1:[1,1,3,6,10,15][b];if(left()>1)iv=Math.min(iv,Math.max(1,left()-1));S.srs[c.id]=[b,n+iv,l,NOW()];rec(c.t,g==2)}

// ---------- 問題をつくる ----------
const stAll=ts=>ts.flatMap(t=>ST[t].map((s,i)=>({id:t+"."+i,t,ok:!!s[0],x:s[1],e:s[2]})));
const SID=Object.fromEntries(stAll(Object.keys(ST)).map(s=>[s.id,s]));
const take=(p,n,u)=>{let a=shuf(p.filter(s=>!u.has(s.id)));if(a.length<n)a=shuf(p);a=a.slice(0,n);a.forEach(s=>u.add(s.id));return a};
function stQ(t,u=new Set,kind=pick(["bad","bad","good","combo"])){
  if(!ST[t].length)return calcQ(t);const p=stAll([t]);
  if(kind=="combo"){const s=take(p,3,u),l=s.map(x=>x.ok?"正":"誤").join("・"),o=[];for(const a of"正誤")for(const b of"正誤")for(const c of"正誤")o.push([a,b,c].join("・"));return{t,stem:`${T[t].n}に関する記述 ア〜ウ の正誤の組合せとして、正しいものを一つ選べ。`,list:s,opts:o,a:o.indexOf(l),two:1}}
  const bad=kind=="bad",a=take(p.filter(s=>s.ok!=bad),1,u)[0],r=take(p.filter(s=>s.ok==bad),3,u),o=shuf([a,...r]);
  return{t,stem:`${T[t].n}に関する記述として、${bad?"誤りを含む":"正しい"}ものを一つ選べ。`,opts:o.map(s=>s.x),st:o.map(s=>s.id),a:o.indexOf(a)}}
const oxQ=s=>({t:s.t,stem:s.x,opts:["正しい","誤り"],a:s.ok?0:1,note:s.e,sid:s.id,ox:1});
function mk(t,stem,ans,pool,note,ex={}){const o=shuf([ans,...shuf([...new Set(pool)].filter(x=>x!==ans)).slice(0,3)]);return{t,stem,opts:o,a:o.indexOf(ans),note,...ex}}
function calcQ(t){for(;;){const q=pick(CALC)[1]();if(!t||q.t==t)return q}}
function colorQ(){const c=pick(COLORS),t=kT(c);if(rnd(2)){const o={};shuf(COLORS).forEach(x=>o[x[3]]=x[2]);delete o[c[3]];return mk(t,`${c[0]}（${c[1]}）の${c[5]=="炎色"?"炎色反応の":""}色はどれか。`,c[2],Object.values(o),c[6])}
  const p=COLORS.filter(x=>x[5]==c[5]&&x[3]!=c[3]);if(p.length<3)return colorQ();const nm=x=>x[0];return mk(t,`この色（${c[2]}）の${c[5]=="単体・気体"?"単体・気体":c[5]}はどれか。`,nm(c),p.map(nm),`${c[0]}は${c[2]}。${c[6]}`,{sw:c[4]})}
function gasQ(){const g=pick(GASES),k=rnd(4),n=`${g[0]}：${g[2]}（加熱${g[3]}）、${g[4]}置換。${g[6]}。`;return k==0?mk("i-gas",`${g[2]} で発生する気体はどれか。`,g[0],GASES.map(x=>x[0]),n):k==1?mk("i-gas",`${g[0]}（${g[1]}）の捕集法はどれか。`,g[4]+"置換",["水上置換","上方置換","下方置換"],n):k==2?mk("i-gas",`${g[0]}（${g[1]}）の乾燥に使えない乾燥剤はどれか。`,g[5],GASES.map(x=>x[5]),n+`使えない乾燥剤：${g[5]}。`):mk("i-gas",`「${g[6]}」にあてはまる気体はどれか。`,g[0],GASES.map(x=>x[0]),n)}
function polyQ(){const p=pick(POLYS),k=rnd(3),n=`${p[0]}：${p[1]}、${p[2]}。${p[3]}。`;return k==0?mk("p-syn",`${p[0]}の単量体（原料）はどれか。`,p[1],POLYS.map(x=>x[1]),n):k==1?mk("p-syn",`${p[1]} から得られる高分子はどれか。`,p[0],POLYS.map(x=>x[0]),n):mk("p-syn",`${p[0]}の分類はどれか。`,p[4],POLYS.map(x=>x[4]),n)}
const DX=[["アニリン","アミノ基"],["炭素間の不飽和結合","末端の三重結合"],["ヒドロキシ基","フェノール性ヒドロキシ基","カルボキシ基"]];
function detectQ(){const i=rnd(DETECT.length),d=DETECT[i],x=DX.find(g=>g.includes(d[1]))||[];return mk(CID["d"+i].t,`${d[0]} で調べられるものはどれか。`,d[1],DETECT.map(y=>y[1]).filter(y=>!x.includes(y)),`${d[2]}。${d[3]}。`)}
function mapQ(m=pick(MAPS)){for(;;){const e=pick(m[2]),nm=Object.fromEntries(m[1].map(n=>[n[0],n[1]])),r=new Set([e[0]]);for(let i=0;i<2;i++)for(const x of m[2])if(r.has(x[0])&&(i||x[0]==e[0]))r.add(x[1]);const p=m[1].filter(n=>!r.has(n[0])).map(n=>n[1]);if(p.length<3)continue;return mk(m===MAPS[0]?"o-hc":"o-aro",`${nm[e[0]]} に次の操作をすると、おもに何が得られるか。\n「${e[2]}」`,nm[e[1]],p,`${nm[e[0]]} → ${nm[e[1]]}（${e[2]}）`)}}
function structQ(){const s=pick(STRUCT),m=pick(s[2]);return mk("o-iso",`分子式 ${s[0]} の化合物について、次の結果を得た。あてはまるものはどれか。\n${s[1].map(k=>`・${TESTS[k]} → ${m[2][k]}`).join("\n")}`,`${m[0]}\n${m[1]}`,s[2].map(x=>`${x[0]}\n${x[1]}`),"")}
function ppQ(){for(;;){const i=pick(IONS),k=pick(REAG),r=SIM[i[0]][k[0]];if((SIM_OUT[i[0]]||[]).includes(k[0])||(!r&&rnd(5)))continue;const sh=x=>!x?"変化は見られない":x[0]?`${x[1]}色の沈殿`:`沈殿はなく${x[1]}色の溶液`.replace("無色色","無色");const cl=s=>s.replace("白濁色の沈殿","硫黄による白濁").replace("色色","色");return mk("i-ppt",`${i[1]} を含む水溶液に ${k[1]} を加えた。どうなるか。`,cl(sh(r)),["白色の沈殿","黒色の沈殿","赤褐色の沈殿","黄色の沈殿","沈殿はなく無色の溶液","変化は見られない","青白色の沈殿"].filter(x=>r||!/無色/.test(x)),r?`${r[4]?r[4]+"。":""}${r[5]}`:"沈殿も錯イオンもつくらない。")}}
const GEN={"i-gas":gasQ,"i-ppt":ppQ,"p-syn":polyQ,"o-iso":structQ};
const topicQs=(t,n)=>{const u=new Set,q=[];for(let i=0;i<n;i++)q.push(GEN[t]&&i%3==2?GEN[t]():stQ(t,u));return q};
const mix=(ts,n)=>{const u=new Set,q=[];for(let i=0;i<n;i++)q.push(stQ(ts[i%ts.length],u));return shuf(q)};
function mockQs(full){const u=new Set,it=k=>shuf(TOPICS.filter(x=>x[0][0]==k&&ST[x[0]].length).map(x=>x[0])),i=it("i"),o=it("o"),p=it("p"),b=(n,q)=>q.map(x=>({...x,sec:n}));
  const A=b(full?"第3問 無機":"第1問 無機",[...i.slice(0,full?4:5).map(t=>stQ(t,u)),ppQ()]),B=b(full?"第4問 有機":"第2問 有機",[...o.slice(0,full?4:5).map(t=>stQ(t,u)),mapQ()]),C=b(full?"第5問 高分子・総合":"第3問 高分子",[...p.slice(0,full?2:3).map(t=>stQ(t,u)),polyQ(),calcQ("p-calc"),...(full?[structQ()]:[calcQ("p-calc")])]);
  return full?[...b("第1問 物質の状態",[stQ("t-state",u),stQ("t-state",u),...shuf(CALC.filter(c=>/気体|凝固|分圧/.test(c[0]))).map(c=>c[1]())]),...b("第2問 反応・平衡",[stQ("t-chg",u),stQ("t-chg",u),...shuf(CALC.filter(c=>/電気|エンタ|pH/.test(c[0]))).map(c=>c[1]())]),...A,...B,...C]:[...A,...B,...C]}

// ---------- 画面の部品 ----------
const br=s=>f(s).replace(/\n/g,"<br>");
const head=(h,p="",back="learn")=>`<div class="top sub"><a class="back" href="#${back}">‹ 戻る</a><h1>${h}</h1>${p?`<p>${p}</p>`:""}</div>`;
const go=(h,b,s="",e="",c="")=>`<li><a class="go" href="#${h}">${c?`<i class="dot" style="--c:${c}"></i>`:""}<span><b>${b}</b>${s?`<small>${s}</small>`:""}</span><em>${e}</em></a></li>`;
const btn=(a,l,c="",x="")=>`<button class="btn ${c}" data-a="${a}" ${x}><span>${l}</span></button>`;
const chips=(a,l,cur)=>`<div class="chips">${l.map((x,i)=>`<button class="chip" data-a="${a}" data-i="${i}" aria-pressed="${i==cur}"><span>${f(x)}</span></button>`).join("")}</div>`;
const tubes=()=>{const h=(a,b)=>TOPICS.slice(a,b).map(([id,g,n,c],i)=>{const p=Math.round(lvl(id)*100);return`<a class="tube ${i&&TOPICS[a+i-1][1]!=g?"gap":""}" href="#book-${id}" aria-label="${n} 習熟度${p}％"><i style="--c:${c};--f:${Math.max(7,p*.88)}%"></i>${SHORT[a+i]}</a>`}).join("");return`<div class="rack">${h(0,9)}</div><div class="rack">${h(9,20)}</div>`};
const A={},R={}; // 操作, 画面
let tmr,stopAll=()=>{};
const draw=h=>{V.innerHTML=h};
function route(){clearInterval(tmr);stopAll();stopAll=()=>{};let h=location.hash.slice(1)||"today",arg="";if(h.startsWith("book-")){arg=h.slice(5);h="book-t";if(!T[arg])h="book"}
  if(!R[h])h="today";document.body.classList.toggle("quiz",h=="quiz");
  const tab={today:"today",learn:"learn",solve:"solve",book:"book",log:"log","book-t":"book",exam:"solve",weak:"solve",plan:"today",sheet:"today",elements:"log",note:"solve",calc:"solve",struct:"solve",iso:"solve",sim:"learn"}[h]||"learn";
  document.querySelectorAll("nav a").forEach(a=>a.getAttribute("href")=="#"+tab?a.setAttribute("aria-current","page"):a.removeAttribute("aria-current"));
  R[h](arg);scrollTo(0,0)}
addEventListener("hashchange",route);
document.addEventListener("click",e=>{const h=e.target.closest(".hid");if(h){h.classList.remove("hid");return}const b=e.target.closest("[data-a]");if(b&&!b.disabled)A[b.dataset.a]?.(b.dataset,b)});
const nav=h=>location.hash=="#"+h?route():location.hash=h;

// ---------- 今日 ----------
function tasks(d=dn()){const p=S.plan;if(!p)return[];const E=dn(S.set.exam),k=d-p.start;if(d<p.start||d>=E)return[];if(E-d<=2)return[["sheet","直前シートを読む","間違えたものだけを確認"],["note","間違いノートを解き直す",""]];
  const r=[],full=(k+1)%7==0;if(full)r.push(["exam","共テ模試を1回","間違えた問題まで見直す"]);const n=Math.max(1,Math.min(6,Math.floor((p.min-15)/20))-(full?1:0));
  for(let i=0;i<n;i++){const t=p.order[(k*p.per+i)%p.order.length];r.push(["book-"+t,T[t].n,"要点を読んで10問"])}return r}
const tk=(d,x)=>fromDn(d)+":"+x;
function taskList(d){return`<ul class="list">${tasks(d).map(([h,b,s])=>{const k=tk(d,h),on=!!S.done[k];return`<li class="${on?"done":""}" style="display:flex;align-items:center"><button class="tick" data-a="tick" data-k="${k}" aria-pressed="${on}" aria-label="${b}を完了にする"></button><a class="go" href="#${h}"><span><b>${b}</b>${s?`<small>${s}</small>`:""}</span></a></li>`}).join("")}</ul>`}
A.tick=(d,b)=>{S.done[d.k]?delete S.done[d.k]:S.done[d.k]=1;save();const on=!!S.done[d.k];b.setAttribute("aria-pressed",on);b.closest("li").classList.toggle("done",on)};
R.today=()=>{const L=left(),q=due(),n=q.old.length+q.fresh.length,d=S.days[ymd()]||[0,0],w=weak()[0],nw=Object.keys(S.wrong).length;
 draw(`<div class="top"><div class="count"><div><h1>${L>0?"共テの化学まで":L==0?"今日が本番":"試験日を過ぎました"}</h1><span>${jd(dn(S.set.exam))}${streak()?`　連続 ${streak()} 日`:""}</span></div>${L>0?`<div><b>${L}</b> 日</div>`:""}</div>${tubes()}<p>解くほど溶液がたまります。試験管を押すと、その分野の要点へ。</p></div>
 <a class="btn hot wide" href="#cards">${n?`今日のカード ${n} 枚を始める`:"今日のカードは終わりました"}</a>
 <div class="row" style="margin-top:10px">${btn("quick","1分で10問")}${btn("weakgo","苦手を10問")}</div>
 <p class="sub-t" style="margin-top:10px">今日は ${d[0]} 問、正解 ${d[1]} 問。${S.st[w]?`いちばん手薄なのは「${T[w].n}」。`:"まずは「1分で10問」で実力を測るのがおすすめ。"}</p>
 <h2>今日の予定</h2>${S.plan?taskList(dn())+`<p style="margin-top:10px"><a href="#plan">試験日までの予定を見る</a></p>`:`<p>試験日までの勉強を、使える時間に合わせて日割りにします。</p><a class="btn wide" href="#plan">予定をつくる</a>`}
 <h2>仕上げ</h2><ul class="list">${go("note","間違いノート","間違えた文だけをもう一度",nw||"")}${go("sheet","直前チェックシート","苦手だけを1枚に自動でまとめる")}${go("search","用語・物質を検索")}</ul>`)};
A.quick=()=>startQ({title:"1分で10問",qs:shuf(Object.values(SID)).filter(s=>s.t[0]!="t").slice(0,10).map(oxQ),limit:60,auto:1,back:"today"});
A.weakgo=()=>startQ({title:"苦手を10問",qs:mix(weak().slice(0,5),10),back:"today"});

// ---------- 予定 ----------
R.plan=()=>{const E=dn(S.set.exam),n=dn();draw(head("試験日までの予定",`残り ${Math.max(0,left())} 日`,"today")+`<label class="field">1日に化学へ使える時間<select id="pmin">${[30,45,60,90,120,150].map(m=>`<option value="${m}" ${m==S.set.min?"selected":""}>${m} 分</option>`).join("")}</select></label><label class="field">化学の試験日<input id="pex" type="date" value="${S.set.exam}"></label>${btn("mkplan",S.plan?"いまの苦手に合わせて作り直す":"予定をつくる","pri wide")}<p class="sub-t" style="margin-top:10px">苦手な分野ほど早く出てきます。7日ごとに模試、最後の2日は直前シートです。毎日のカード約15分も時間に含めています。</p>${S.plan?Array.from({length:Math.min(60,Math.max(0,E-n))},(_,i)=>`<h2>${jd(n+i)}${i?"":"　今日"}</h2>${taskList(n+i)}`).join(""):""}`)};
A.mkplan=()=>{const ex=$("#pex").value;S.set.min=+$("#pmin").value;if(/^\d{4}-\d\d-\d\d$/.test(ex))S.set.exam=ex;S.plan={start:dn(),min:S.set.min,per:Math.max(1,Math.min(6,Math.floor((S.set.min-15)/20))),order:weak()};save();toast("予定をつくりました");route()};

// ---------- 覚える ----------
R.learn=()=>draw(`<div class="top"><h1>覚える</h1><p>見て、動かして、隠して確かめる。</p></div>
 <h2 style="margin-top:0">毎日</h2><ul class="list">${go("cards","暗記カード","忘れるころにもう一度出る",due().old.length+due().fresh.length||"")}${go("goro","語呂合わせと理由",`${GORO.length}個。覚え方と「なぜ」をセットで`)}${go("listen","聞き流し","移動中に。問題→間→答え")}</ul>
 <h2>無機</h2><ul class="list">${go("colors","色の図鑑","沈殿・水溶液・炎色・気体")}${go("sim","沈殿シミュレーター","イオンに試薬を加えて色を見る")}${go("sep","系統分離パズル",`混ざったイオンを1つずつ分ける 全${SEP_LV.length}面`)}${go("gas","気体の製法","試薬・加熱・捕集・乾燥剤")}${go("industry","工業的製法","手順の並べ替え")}</ul>
 <h2>有機</h2><ul class="list">${go("map","反応マップ","物質や試薬を隠してたどる")}${go("detect","検出反応の早見表","見え方から官能基を決める")}</ul>
 <h2>高分子</h2><ul class="list">${go("match","単量体と高分子の組合せ","重合の種類と用途も")}${go("tables","糖・アミノ酸・酵素・核酸の表","列ごとに隠せる")}</ul>
 <h2>まぎらわしいもの</h2><ul class="list">${go("pairs","混同ペア特訓",`${PAIRS.length}組を比べて仕分ける`)}</ul>`);
let cq=[],cdone=0,cop=0;
R.cards=()=>{const d=due();cq=[...shuf(d.old),...d.fresh];cdone=0;cop=0;cardV()};
function cardV(){const c=cq[0];if(!c){draw(head("暗記カード","","today")+`<div class="panel"><p class="verdict ok">今日の分は終わり</p><p>${cdone?`${cdone} 枚をめくりました。`:"いま復習するカードはありません。"}明日また、忘れかけたものから出てきます。</p></div><div class="row">${btn("more","新しいカードを10枚追加","pri")}<a class="btn" href="#solve">問題を解く</a></div>`);return}
 const p=S.srs[c.id];draw(head("暗記カード",`残り ${cq.length} 枚`,"today")+`<div class="meta"><span>${T[c.t].n}</span><span>${p?`記憶の強さ ${p[0]}/5`:"新しいカード"}</span></div><button class="card" data-a="flip"><span class="q">${br(c.q)}</span>${cop?`${c.c?`<span class="sw" style="background:${c.c}"></span>`:""}<span class="a">${br(c.a)}</span><span class="w">${f(c.w)}</span>`:`<span class="w">思い出してから押す</span>`}</button><div style="margin-top:14px">${cop?`<div class="row" style="flex-wrap:nowrap">${btn("g","忘れた","",'data-g="0" style="flex:1"')}${btn("g","あいまい","",'data-g="1" style="flex:1"')}${btn("g","覚えた","pri",'data-g="2" style="flex:1"')}</div>`:btn("flip","答えを見る","pri wide")}</div>`)}
A.flip=()=>{cop=1;cardV()};
A.g=d=>{const c=cq.shift();grade(c,+d.g);if(d.g=="0")cq.splice(Math.min(4,cq.length),0,c);else cdone++;cop=0;cardV()};
A.more=()=>{cq=newOrder.filter(c=>!S.srs[c.id]).slice(0,10);if(!cq.length){cq=shuf(ALL).sort((a,b)=>(S.srs[a.id]?.[0]||0)-(S.srs[b.id]?.[0]||0)).slice(0,10);toast("全カードをめくりました。弱いものから出します")}cop=0;cardV()};

R.goro=()=>draw(head("語呂合わせと理由","右側は隠れています。言ってから押す。")+GORO.map(g=>`<div class="panel"><h3>${f(g[0])}</h3><p style="font-size:19px;font-weight:900;margin:6px 0">${g[1]}</p><p><span class="hid">${f(g[2])}</span></p><p class="sub-t">なぜ：${f(g[3])}</p></div>`).join(""));

let ck=0;const CK=["すべて","沈殿","水溶液","炎色","単体・気体","呈色","固体"];
R.colors=()=>{const l=COLORS.filter(c=>!ck||c[5]==CK[ck]);draw(head("色の図鑑","画面の色は目安です。色の名前もセットで。")+chips("ck",CK,ck)+`<div class="row" style="margin-bottom:16px">${btn("cq","10問テスト","pri")}${btn("chide","名前を隠す")}</div><div class="zu">${l.map(c=>`<button data-a="none"><i style="background:${c[4]}"></i><b class="nm">${f(c[0])}</b><small class="nm">${f(c[1])}</small><small>${c[2]}・${f(c[6])}</small></button>`).join("")}</div>`)};
A.ck=d=>{ck=+d.i;R.colors()};A.none=(d,b)=>b.querySelectorAll(".hid").forEach(x=>x.classList.remove("hid"));A.chide=()=>document.querySelectorAll(".nm").forEach(x=>x.classList.add("hid"));
const ten=(g,title,back,n=10)=>{const q=[],k=new Set;for(let i=0;i<300&&q.length<n;i++){const x=g();if(!k.has(x.stem+x.opts[x.a])){k.add(x.stem+x.opts[x.a]);q.push(x)}}startQ({title,qs:q,back})};
A.cq=()=>ten(colorQ,"色のテスト","colors");

// ---------- 沈殿シミュレーター ----------
let si=0,sr=-1;
const tubeSvg=(liq,ppt,k)=>`<svg viewBox="0 0 120 230" role="img" aria-label="試験管"><defs><clipPath id="tc"><path d="M36 14V176a24 24 0 0048 0V14z"/></clipPath></defs><g clip-path="url(#tc)"><rect x="36" y="58" width="48" height="150" fill="${liq}"/><ellipse cx="60" cy="58" rx="24" ry="5" fill="#fff" opacity=".45"/>${ppt?`<g id="ppt"><path d="M36 158q8-9 16-4t14-3 18 5v50H36z" fill="${ppt}" stroke="#0003"/>${[[45,130],[66,120],[56,143],[74,138],[50,110]].map(p=>`<circle cx="${p[0]}" cy="${p[1]}" r="3" fill="${ppt}" stroke="#0003"/>`).join("")}</g>`:""}</g><path d="M30 12H90M36 14V176a24 24 0 0048 0V14" fill="none" stroke="var(--sub)" stroke-width="4" stroke-linecap="round"/><path d="M43 26V170" stroke="#fff" stroke-width="4" opacity=".5"/></svg>`;
R.sim=()=>{const I=IONS[si],k=sr<0?null:REAG[sr],out=k&&(SIM_OUT[I[0]]||[]).includes(k[0]),r=k&&!out&&SIM[I[0]][k[0]];
 draw(head("沈殿シミュレーター","イオンを選び、試薬を加える")+chips("sion",IONS.map(i=>i[1]),si)+`<div class="lab"><div>${tubeSvg(r?r[3]:I[2],r&&r[0]?r[2]:"")}</div><div aria-live="polite">${!k?`<h3>${f(I[1])} の水溶液</h3><p>どうなるか予想してから、下の試薬を押す。</p>`:out?`<h3>共テではほぼ問われない組合せ</h3><p>ほかの試薬を試してください。</p>`:r?`<h3 style="font-size:22px">${r[0]?`${f(r[0])}<br>${r[1]}${/濁/.test(r[1])?"":"色の沈殿"}`:`${r[1]=="無色"?"無色":r[1]+"色"}の溶液`}</h3>${r[4]?`<span class="eq">${f(r[4])}</span>`:""}<p style="margin-top:8px">${f(r[5])}</p>`:`<h3>変化なし</h3><p>沈殿も錯イオンもつくらない。${I[0]=="Na"?"Na^+ は炎色反応（黄）で確かめる。".replace("^+","⁺"):""}</p>`}</div></div><div class="grid2" style="margin:16px 0">${REAG.map((x,i)=>btn("srg",f(x[1]),"",`data-i="${i}" aria-pressed="${i==sr}"`)).join("")}</div><div class="row">${btn("ppq","予想テスト10問","pri")}</div>`)};
const keep=fn=>{const y=scrollY,c=V.querySelector(".chips")?.scrollLeft;fn();scrollTo(0,y);if(c&&V.querySelector(".chips"))V.querySelector(".chips").scrollLeft=c};
A.sion=d=>{si=+d.i;sr=-1;keep(R.sim)};A.srg=d=>{sr=+d.i;keep(R.sim)};A.ppq=()=>ten(ppQ,"沈殿の予想","sim");

// ---------- 系統分離 ----------
const PP={hcl:["Ag","Pb"],h2sa:["Ag","Pb","Cu"],ox:[],nh2:["Fe3","Fe2","Al","Pb"],na2:["Ag","Cu","Fe3","Fe2"],h2sb:["Ag","Pb","Cu","Fe2","Fe3","Zn","Al"],co3:["Ag","Pb","Cu","Fe2","Fe3","Zn","Al","Ca","Ba"],so4:["Pb","Ca","Ba"]};
let sl=0,sp;const ion=x=>f(IONS.find(i=>i[0]==x)[1]),sreset=()=>sp={now:[...SEP_LV[sl]],out:[],miss:0,msg:"",boil:0};
R.sep=()=>{if(!sp)sreset();const win=sp.now.length<=1&&!sp.bad;draw(head("系統分離パズル","1回の操作で、沈殿するイオンが1種類だけになるように選ぶ")+chips("slv",SEP_LV.map((_,i)=>`${i+1}面`),sl)+`<div class="panel"><p class="sub-t">ろ液に残っているイオン</p><p style="font-size:24px;font-weight:900">${sp.now.map(ion).join("　")||"なし"}</p>${sp.out.map(o=>`<p>${f(o[0])} → <b>${ion(o[1])}</b> が沈殿</p>`).join("")}</div>${sp.msg?`<p class="trap" aria-live="polite">${sp.msg}</p>`:""}${win?`<p class="verdict ok">分離できた</p><p>${sp.miss?`やり直し ${sp.miss} 回。ノーミスを目指してもう一度。`:"ノーミス。順番が身についています。"}</p><div class="row">${btn("srs","もう一度")}${sl<SEP_LV.length-1?btn("snx","次の面へ","pri"):""}</div>`:`<p class="sub-t">ヒント：${f(SEP_HINT[sl])}</p><div class="grid2">${SEP_REAG.map(x=>btn("sgo",f(x[1]),"",`data-k="${x[0]}"`)).join("")}</div><p style="margin-top:12px">${btn("srs","最初から")}</p>`}`)};
A.slv=d=>{sl=+d.i;sreset();keep(R.sep)};A.srs=()=>{sreset();keep(R.sep)};A.snx=()=>{sl++;sreset();R.sep()};
A.sgo=d=>{const k=d.k,n=SEP_REAG.find(x=>x[0]==k)[1],h=sp.now.filter(x=>PP[k].includes(x));sp.msg="";
 if(k=="ox"){if(sp.now.includes("Fe2")){sp.now=sp.now.map(x=>x=="Fe2"?"Fe3":x);sp.msg="H2S を追い出し、Fe²⁺ を Fe³⁺ に戻した。"}else sp.msg="いまは酸化して戻すイオンがない。"}
 else if(k=="nh2"&&sp.now.includes("Fe2")){sp.miss++;sp.msg="Fe²⁺ のままでは沈殿が不完全。先に煮沸し、希硝酸で Fe³⁺ に戻す。"}
 else if(h.length>1){sp.miss++;sp.msg=`${h.map(ion).join("と")} が一緒に沈殿してしまう。別の試薬から。`}
 else if(!h.length)sp.msg="沈殿は生じない。";
 else{sp.now=sp.now.filter(x=>x!=h[0]);sp.out.push([n,h[0]]);if(k=="h2sa"&&sp.now.includes("Fe3")){sp.now=sp.now.map(x=>x=="Fe3"?"Fe2":x);sp.msg="H₂S は還元剤。Fe³⁺ が Fe²⁺ になった。"}}
 if(sp.now.length<=1&&sp.out.length)rec("i-ppt",!sp.miss);keep(R.sep)};

// ---------- 気体・検出・表 ----------
const hideTable=(hd,rows,id)=>`<div class="chips">${hd.slice(1).map((h,i)=>`<button class="chip" data-a="hcol" data-t="${id}" data-i="${i+1}">${h}を隠す</button>`).join("")}</div><div class="scroll"><table id="${id}" style="min-width:${hd.length*112}px"><thead><tr>${hd.map(h=>`<th>${h}</th>`).join("")}</tr></thead><tbody>${rows.map(r=>`<tr>${r.map((c,i)=>i?`<td><span>${f(c)}</span></td>`:`<td><b>${f(c)}</b></td>`).join("")}</tr>`).join("")}</tbody></table></div>`;
A.hcol=(d,b)=>{const on=b.getAttribute("aria-pressed")!="true";b.setAttribute("aria-pressed",on);document.querySelectorAll(`#${d.t} tbody tr`).forEach(r=>r.cells[d.i].firstElementChild.classList.toggle("hid",on))};
R.gas=()=>draw(head("気体の製法","列を隠して、言えたら押して確認")+`<div class="row" style="margin-bottom:14px">${btn("gq","10問テスト","pri")}<a class="btn" href="#book-i-gas">要点を読む</a></div>`+hideTable(["気体","試薬","加熱","捕集","使えない乾燥剤","検出・性質"],GASES.map(g=>[g[0]+" "+g[1],...g.slice(2)]),"tg"));
A.gq=()=>ten(gasQ,"気体のテスト","gas");
R.detect=()=>draw(head("検出反応の早見表","列を隠して、言えたら押して確認")+`<div class="row" style="margin-bottom:14px">${btn("dq","10問テスト","pri")}</div>`+hideTable(["反応・試薬","検出するもの","見え方","操作・注意"],DETECT,"td"));
A.dq=()=>ten(detectQ,"検出反応のテスト","detect");
R.tables=()=>draw(head("糖・アミノ酸・酵素・核酸","列を隠して、言えたら押して確認")+TABLES.map((t,i)=>`<h2>${t[0]}</h2>${hideTable(t[1],t[2],"tb"+i)}`).join("")+btn("pq","糖・タンパク質を10問","pri wide"));
A.pq=()=>startQ({title:"糖・タンパク質",qs:mix(["p-sug","p-pro"],10),back:"tables"});

// ---------- 工業的製法 ----------
let ii=0,io;const ireset=()=>io={o:shuf(INDUSTRY[ii][3].map((_,i)=>i)),n:0,m:0};
R.industry=()=>{if(!io)ireset();const p=INDUSTRY[ii],w=io.n==p[3].length;draw(head("工業的製法","正しい順に押す")+chips("ind",INDUSTRY.map(x=>x[0]),ii)+`<h3 style="font-size:20px">${p[0]} → ${p[1]}</h3><ol class="pts" style="margin-top:10px">${p[3].slice(0,io.n).map(x=>`<li>${f(x)}</li>`).join("")}</ol>${w?`<p class="verdict ok">完成${io.m?`（まちがい ${io.m} 回）`:"（ノーミス）"}</p><div class="panel"><p><b>${f(p[2])}</b></p><span class="eq">${f(p[4])}</span></div><div class="row">${btn("ire","もう一度")}${btn("inx","次の製法","pri")}</div>`:`<div class="opts">${io.o.filter(i=>i>=io.n).map(i=>`<button class="opt" data-a="ist" data-i="${i}">${f(p[3][i])}</button>`).join("")}</div>`}`)};
A.ind=d=>{ii=+d.i;ireset();keep(R.industry)};A.ire=()=>{ireset();keep(R.industry)};A.inx=()=>{ii=(ii+1)%INDUSTRY.length;ireset();R.industry()};
A.ist=(d,b)=>{if(+d.i==io.n){io.n++;if(io.n==INDUSTRY[ii][3].length)rec(INDUSTRY[ii][0]=="クメン法"?"o-aro":"i-ind",io.m<2);keep(R.industry)}else{io.m++;b.classList.add("ng");toast("まだ先の操作。その前に何がある？")}};

// ---------- 反応マップ ----------
let mi=0,ro;
R.map=()=>{const m=MAPS[mi],H=130,mx=Math.max(...m[1].map(n=>n[4]));draw(head("反応マップ","押すと隠れたところが出てくる")+chips("mp",MAPS.map(x=>x[0]),mi)+`<div class="row" style="margin-bottom:14px">${btn("mh","物質を隠す","",'data-k="node"')}${btn("mh","試薬を隠す","",'data-k="ed"')}${btn("mq","10問テスト","pri")}</div><div class="map" id="mp" style="height:${(mx+1)*H-20}px"><svg><defs><marker id="ar" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="8" markerHeight="8" orient="auto"><path d="M0 0L8 4L0 8z" fill="var(--sub)"/></marker></defs><g></g></svg>${m[1].map(n=>`<button class="node" data-a="nd" data-n="${n[0]}" style="left:${16+n[3]*34}%;top:${n[4]*H}px"><span>${f(n[1])}<small>${f(n[2])}</small></span></button>`).join("")}</div><ul class="edges">${m[2].map((e,i)=>`<li><i>${i+1}</i><span class="ed">${f(e[2])}</span></li>`).join("")}</ul>`);
 const box=$("#mp"),line=()=>{const o=box.getBoundingClientRect(),g=k=>{const r=box.querySelector(`[data-n="${k}"]`).getBoundingClientRect();return{x:r.left-o.left+r.width/2,y:r.top-o.top+r.height/2,w:r.width/2+3,h:r.height/2+3}};
  box.querySelector("g").innerHTML=m[2].map((e,i)=>{const a=g(e[0]),b=g(e[1]),dx=b.x-a.x,dy=b.y-a.y,cut=n=>Math.min(dx?n.w/Math.abs(dx):9,dy?n.h/Math.abs(dy):9),s=cut(a),t=1-cut(b),P=k=>[a.x+dx*k,a.y+dy*k],p=P(s),q=P(t),c=P((s+t)/2-.04);return`<line x1="${p[0]}" y1="${p[1]}" x2="${q[0]}" y2="${q[1]}" stroke="var(--sub)" stroke-width="2" marker-end="url(#ar)"/><circle cx="${c[0]}" cy="${c[1]}" r="10" fill="var(--hot)"/><text x="${c[0]}" y="${c[1]+5}" text-anchor="middle" font-size="13" font-weight="900" fill="var(--on)">${i+1}</text>`}).join("")};
 ro?.disconnect();ro=new ResizeObserver(line);ro.observe(box);line();document.fonts?.ready.then(()=>box.isConnected&&line())};
A.mp=d=>{mi=+d.i;keep(R.map)};A.nd=(d,b)=>b.firstElementChild.classList.remove("hid");
A.mh=(d,b)=>{const on=b.getAttribute("aria-pressed")!="true";b.setAttribute("aria-pressed",on);b.classList.toggle("hot",on);document.querySelectorAll(d.k=="node"?".node>span":".ed").forEach(x=>{x.style.display="block";x.classList.toggle("hid",on)})};
A.mq=()=>ten(()=>mapQ(MAPS[mi]),MAPS[mi][0],"map",8);

// ---------- 組合せ・混同ペア ----------
let mt;const mreset=()=>{const s=[],u=new Set;for(const p of shuf(POLYS))if(s.length<5&&!u.has(p[1])){u.add(p[1]);s.push(p)}mt={s,l:shuf([0,1,2,3,4]),r:shuf([0,1,2,3,4]),d:[],a:-1,m:0}};
R.match=()=>{if(!mt)mreset();const w=mt.d.length==5;draw(head("単量体と高分子の組合せ","左を選んでから右を押す")+(w?`<p class="verdict ok">全部つながった${mt.m?`（まちがい ${mt.m} 回）`:""}</p>`:"")+`<div class="mt"><div>${mt.l.map(i=>`<button class="opt ${mt.d.includes(i)?"ok":""}" data-a="ml" data-i="${i}" aria-pressed="${mt.a==i}" ${mt.d.includes(i)?"disabled":""}>${mt.s[i][1]}</button>`).join("")}</div><div>${mt.r.map(i=>`<button class="opt ${mt.d.includes(i)?"ok":""}" data-a="mr" data-i="${i}" ${mt.d.includes(i)?"disabled":""}><b>${mt.s[i][0]}</b>${mt.d.includes(i)?`<small>${mt.s[i][2]}・${mt.s[i][3]}</small>`:""}</button>`).join("")}</div></div><div class="row" style="margin-top:16px">${btn("mn","別の5組",w?"pri":"")}${btn("plq","10問テスト")}</div>`)};
A.ml=d=>{mt.a=+d.i;keep(R.match)};A.mr=(d,b)=>{if(mt.a<0)return toast("先に左の単量体を選ぶ");if(+d.i==mt.a){mt.d.push(mt.a);mt.a=-1;if(mt.d.length==5)rec("p-syn",mt.m<2);keep(R.match)}else{mt.m++;toast("その組合せではない")}};A.mn=()=>{mreset();R.match()};A.plq=()=>ten(polyQ,"高分子のテスト","match");
let pi=0,pa={};
R.pairs=()=>{const p=PAIRS[pi],bo=p[4].some(x=>x[1]==2);draw(head("混同ペア特訓","比べてから仕分ける")+chips("pr",PAIRS.map(x=>x[0]),pi)+`<table><thead><tr><th></th><th>${f(p[1])}</th><th>${f(p[2])}</th></tr></thead><tbody>${p[3].map(r=>`<tr><td>${r[0]}</td><td><b>${f(r[1])}</b></td><td><b>${f(r[2])}</b></td></tr>`).join("")}</tbody></table><p class="panel" style="margin-top:14px"><b>${f(p[5])}</b></p><h2>どちらにあてはまる？</h2>${p[4].map((q,i)=>`<div style="margin-bottom:16px"><p style="font-weight:700;margin-bottom:6px">${f(q[0])}</p><div class="opts" style="grid-template-columns:repeat(${bo?3:2},1fr);margin:0">${[p[1],p[2],...(bo?["両方"]:[])].map((l,k)=>`<button class="opt ${pa[i]!==undefined?(k==q[1]?"ok":k==pa[i]?"ng":""):""}" style="padding:8px;font-size:14px;text-align:center" data-a="ps" data-i="${i}" data-k="${k}" ${pa[i]!==undefined?"disabled":""}>${f(l)}</button>`).join("")}</div></div>`).join("")}${Object.keys(pa).length==p[4].length?`<p class="verdict ok">${p[4].filter((q,i)=>pa[i]==q[1]).length} / ${p[4].length}</p>${btn("pn","次のペア","pri wide")}`:""}`)};
A.pr=d=>{pi=+d.i;pa={};keep(R.pairs)};A.pn=()=>{pi=(pi+1)%PAIRS.length;pa={};R.pairs()};const PT=["i-ppt","i-tra","i-ppt","i-amph","i-os","i-npc","i-npc","i-alk","p-sug","p-sug","p-syn","p-syn","p-sug","o-acid","o-aro","o-acid","p-pro"];
A.ps=d=>{pa[d.i]=+d.k;rec(PT[pi],+d.k==PAIRS[pi][4][d.i][1]);keep(R.pairs)};

// ---------- 聞き流し ----------
let li=0,lt=0,lp=0,run=0,tts=null,ttsTried=0;const LF=["すべて","無機","有機","高分子"];
const lset=()=>LISTEN.filter(x=>!lt||T[x[0]].g==LF[lt]);
const wait=ms=>new Promise(r=>setTimeout(r,ms));
async function say(s){if(tts)return tts.speak(s,{language:"ja"});if(!window.speechSynthesis)throw 0;return new Promise((ok,no)=>{const u=new SpeechSynthesisUtterance(s);u.lang="ja-JP";u.rate=.95;const k=setTimeout(ok,15000);u.onend=()=>{clearTimeout(k);ok()};u.onerror=()=>{clearTimeout(k);no(1)};speechSynthesis.speak(u)})}
const hush=()=>{run++;lp=0;try{tts?.stop()}catch{}try{speechSynthesis.cancel()}catch{}};
R.listen=()=>{if(!ttsTried){ttsTried=1;window.claude?.use?.("tts").then(t=>tts=t).catch(()=>{})}const l=lset(),x=l[li%l.length];stopAll=hush;draw(head("聞き流し","問題のあと3秒あけて答えを読みます")+chips("lf",LF,lt)+`<div class="card" style="cursor:default" aria-live="off"><span class="w">${T[x[0]].n}　${li%l.length+1} / ${l.length}</span><span class="q">${x[1]}</span><span class="a" id="la" ${lp==1?'style="visibility:hidden"':""}>${x[2]}</span></div><div class="row" style="margin-top:14px;flex-wrap:nowrap">${btn("lb","前へ","",'style="flex:1"')}${btn("lgo",lp?"止める":"再生する","pri",'style="flex:2"')}${btn("ln","次へ","",'style="flex:1"')}</div><p class="sub-t" style="margin-top:12px">画面を消すと音が止まることがあります。再生中は画面をつけたままにしてください。</p>`)};
A.lf=d=>{hush();lt=+d.i;li=0;keep(R.listen)};A.lb=()=>{hush();li=Math.max(0,li-1);R.listen()};A.ln=()=>{hush();li++;R.listen()};
A.lgo=async()=>{if(lp){hush();return R.listen()}const me=++run;let fail=0;while(me==run&&location.hash=="#listen"){lp=1;keep(R.listen);const l=lset(),x=l[li%l.length];try{await say(x[1])}catch{if(me!=run)return;fail=1;await wait(2500)}if(me!=run)return;await wait(3000);if(me!=run)return;lp=2;keep(R.listen);try{await say(x[2])}catch{if(me!=run)return;fail=1;await wait(2500)}if(me!=run)return;if(fail==1){toast("この画面では音声が出ないため、文字だけで進みます");fail=2}await wait(1500);if(me!=run)return;li++}};

// ---------- 解く ----------
R.solve=()=>draw(`<div class="top"><h1>解く</h1><p>共テ形式のオリジナル問題。すべての選択肢に解説つき。</p></div><ul class="list">${go("exam","共テ模試","大問ごとの時間配分と得点の目安")}${go("weak","苦手を集中して解く","正答率の低い分野から出題")}${go("note","間違いノート","2回続けて正解すると消える",Object.keys(S.wrong).length||"")}${go("calc","計算ドリル","毎回数値が変わる")}${go("struct","構造決定トレーニング","実験を選んで物質を絞り込む")}${go("iso","異性体の数え上げ",`${ISO.length}題。手順つき`)}</ul><h2>分野を選んで10問</h2><ul class="list">${TOPICS.map(([id,g,n,c])=>`<li><button class="go" data-a="tq" data-t="${id}"><i class="dot" style="--c:${c}"></i><span><b>${n}</b><small>${g}</small></span><em>${rate(id)===null?"":Math.round(rate(id)*100)+"％"}</em></button></li>`).join("")}</ul>`);
A.tq=d=>startQ({title:T[d.t].n,qs:topicQs(d.t,10),back:"solve",topic:d.t});
R.weak=()=>{const w=weak().slice(0,6);draw(head("苦手を集中して解く","直近30問の正答率と、解いた数から判断しています","solve")+`<ul class="list">${w.map(t=>`<li style="padding:12px 0"><div class="meta"><b>${T[t].n}</b><span>${rate(t)===null?"まだ解いていない":`正答率 ${Math.round(rate(t)*100)}％（直近 ${S.st[t][2].length} 問）`}</span></div><div class="bar"><i style="width:${lvl(t)*100}%;--c:${T[t].c}"></i></div></li>`).join("")}</ul><div class="row" style="margin-top:16px">${btn("wg","この6分野から12問","pri")}</div>`)};
A.wg=()=>startQ({title:"苦手を集中",qs:mix(weak().slice(0,6),12),back:"weak"});
R.note=()=>{const w=Object.keys(S.wrong).filter(k=>SID[k]);draw(head("間違いノート",`${w.length} 文`,"solve")+(w.length?btn("ng",`正誤で解き直す（${Math.min(15,w.length)} 問）`,"pri wide")+`<ul class="list" style="margin-top:16px">${w.map(k=>`<li style="padding:12px 0"><p style="margin:0"><b class="${SID[k].ok?"":"trap"}">${SID[k].ok?"正しい":"誤り"}</b>　${f(SID[k].x)}</p><p class="sub-t" style="margin:4px 0 0">${f(SID[k].e)}</p></li>`).join("")}</ul>`:`<div class="panel"><p>まだ何もありません。問題を解いて間違えた文が、ここに自動でたまります。</p></div>${btn("quick","1分で10問","pri wide")}`))};
A.ng=()=>startQ({title:"間違いノート",qs:shuf(Object.keys(S.wrong).filter(k=>SID[k])).slice(0,15).map(k=>oxQ(SID[k])),back:"note"});
R.calc=()=>draw(head("計算ドリル","数値は毎回変わる","solve")+`<ul class="list">${CALC.map((c,i)=>`<li><button class="go" data-a="cg" data-i="${i}"><span><b>${c[0]}</b><small>${T[c[1]().t].n}</small></span></button></li>`).join("")}</ul><p style="margin-top:16px">${btn("cga","高分子の計算を混ぜて10問","pri wide")}</p>`);
A.cg=d=>ten(CALC[d.i][1],CALC[d.i][0],"calc",5);A.cga=()=>ten(()=>calcQ("p-calc"),"高分子の計算","calc");

// ---------- 構造決定 ----------
let gi=0,gs;const greset=()=>gs={m:rnd(STRUCT[gi][2].length),t:[],w:[],ok:0};
R.struct=()=>{if(!gs)greset();const s=STRUCT[gi],M=s[2][gs.m],al=s[2].map(m=>gs.t.every(k=>m[2][k]==M[2][k]));draw(head("構造決定トレーニング","なるべく少ない実験で決める","solve")+chips("sg",STRUCT.map(x=>x[0]),gi)+`<h2 style="margin-top:0">分子式 ${f(s[0])} の化合物 X</h2><div class="grid2" style="margin-bottom:12px">${s[1].map(k=>btn("se",f(TESTS[k]),"",`data-k="${k}" ${gs.t.includes(k)||gs.ok?"disabled":""}`)).join("")}</div>${gs.t.length?`<div class="panel" aria-live="polite">${gs.t.map(k=>`<p>${f(TESTS[k])} → <b>${f(M[2][k])}</b></p>`).join("")}</div>`:`<p>実験を選ぶと、X の結果が出ます。</p>`}<h2>X はどれ？</h2><div class="opts">${s[2].map((m,i)=>`<button class="opt ${gs.ok&&i==gs.m?"ok":gs.w.includes(i)?"ng":""}" data-a="sa" data-i="${i}" ${gs.ok||gs.w.includes(i)?"disabled":""}>${m[0]}<br>${f(m[1])}${gs.ok?`<small>${s[1].map(k=>`${f(TESTS[k])}：${f(m[2][k])}`).join("<br>")}</small>`:""}</button>`).join("")}</div>${gs.ok?`<p class="verdict ok">正解。実験 ${gs.t.length} 回${gs.w.length?`、誤答 ${gs.w.length} 回`:""}</p>${btn("sn","次の問題","pri wide")}`:""}`)};
A.sg=d=>{gi=+d.i;greset();keep(R.struct)};A.se=d=>{gs.t.push(d.k);keep(R.struct)};A.sn=()=>{gi=rnd(STRUCT.length);greset();R.struct()};
A.sa=d=>{const i=+d.i,s=STRUCT[gi],M=s[2][gs.m];if(i==gs.m){const rest=s[2].filter(m=>gs.t.every(k=>m[2][k]==M[2][k])).length;if(rest>1&&!gs.w.length){toast(`まだ候補が ${rest} つ残っている。実験で確かめてから`);return}gs.ok=1;rec("o-iso",!gs.w.length)}else{gs.w.push(i);toast("その物質では結果が合わないか、まだ決められない")}keep(R.struct)};

// ---------- 異性体 ----------
let yi=0,ys=null,yo=0;
R.iso=()=>{const q=ISO[yi];draw(head("異性体の数え上げ","紙に書き出してから答える","solve")+`<div class="meta"><b>${yi+1} / ${ISO.length}</b></div><p class="stem">${f(q[0])}は何種類？</p>${ys===null?`<div class="opts" style="grid-template-columns:repeat(5,1fr)">${[1,2,3,4,5,6,7,8,9,10].map(n=>`<button class="opt" style="text-align:center;padding:8px" data-a="yn" data-i="${n}">${n}</button>`).join("")}</div><details class="panel"><summary style="cursor:pointer;font-weight:700">書き出す手順のヒント</summary><p style="margin-top:8px">${f(q[2])}</p></details>`:`<p class="verdict ${ys==q[1]?"ok":"ng"}">${ys==q[1]?"正解":`${ys} ではない`}。${q[1]} 種類</p><div class="panel"><p><b>${f(q[2])}</b></p><ol class="pts" style="margin:0">${q[3].map(x=>`<li>${f(x)}</li>`).join("")}</ol></div><p class="sub-t">自分の紙と見比べて、抜けたものに印をつける。</p>${btn("yx","次の問題","pri wide")}`}`)};
A.yn=d=>{ys=+d.i;rec("o-iso",ys==ISO[yi][1]);R.iso()};A.yx=()=>{yi=(yi+1)%ISO.length;ys=null;R.iso()};

// ---------- 模試 ----------
R.exam=()=>{let sv=null;try{sv=JSON.parse(localStorage.getItem("chem-exam"))}catch{}draw(head("共テ模試","途中で閉じても、時計は進んだまま続きから解けます","solve")+(sv&&!sv.end?`<div class="panel"><p><b>解きかけの模試があります。</b></p>${btn("eres","続きから解く","pri wide")}</div>`:"")+`<div class="panel"><h3>無機・有機・高分子 模試</h3><p>18問・25分。苦手3分野だけを本番の形で。</p>${btn("ex","始める","pri wide",'data-k="part"')}</div><div class="panel"><h3>化学 全範囲模試</h3><p>25問・45分・100点。大問5つ、各20点・9分が目安。</p>${btn("ex","始める","pri wide",'data-k="full"')}</div><p class="sub-t">すべてオリジナル問題です。実際の共通テスト（60分）より問題文と図が短く、得点は目安です。直前期は、大学入試センターが公開している過去問も併せて解いてください。</p>${S.mocks.length?`<h2>これまでの結果</h2><ul class="list">${S.mocks.slice(-10).reverse().map(m=>`<li class="go"><span><b>${m.k=="full"?"全範囲":"無機・有機・高分子"}</b><small>${jd(dn(m.d))}</small></span><em>${m.s} 点</em></li>`).join("")}</ul>`:""}`)};
A.ex=d=>{const full=d.k=="full",qs=mockQs(full);startQ({title:full?"全範囲模試":"無機・有機・高分子 模試",qs,limit:full?2700:1500,exam:1,back:"exam",kind:d.k})};
A.eres=()=>{try{Q=JSON.parse(localStorage.getItem("chem-exam"));Q.seen=NOW();nav("quiz")}catch{}};

// ---------- 出題エンジン ----------
let Q=null;
function startQ(o){Q={i:0,ans:[],use:[],t0:NOW(),seen:NOW(),end:0,...o};saveEx();nav("quiz")}
const saveEx=()=>{if(Q?.exam)try{localStorage.setItem("chem-exam",JSON.stringify(Q))}catch{}};
const mmss=s=>Math.floor(s/60)+":"+String(Math.floor(s%60)).padStart(2,"0");
const rest=()=>Math.max(0,Q.limit-(NOW()-Q.t0)/1000);
R.quiz=()=>{if(!Q)return nav("solve");if(Q.limit&&!Q.end)tmr=setInterval(()=>{const r=rest(),e=$("#clk");if(e)e.textContent=mmss(r);if(r<=0)fin()},500);quizV()};
function why(q,ch){ // 解説
  if(q.list)return q.list.map((s,i)=>`<p><b>${"アイウ"[i]}　${s.ok?"正":"誤"}</b>　${f(s.e)}</p>`).join("");return q.note?`<p>${br(q.note)}</p>`:""}
function optsV(q,ch,open){return`<div class="${q.ox?"ox":"opts"+(q.two?" two":"")}" style="margin-bottom:14px">${q.opts.map((o,i)=>{const s=q.st&&SID[q.st[i]];return`<button class="opt ${open?(i==q.a?"ok":i==ch?"ng":""):""}" data-a="ans" data-i="${i}" aria-pressed="${!open&&ch===i}" ${open?"disabled":""}>${q.ox?["○　","×　"][i]:q.two?"":`${"①②③④"[i]}　`}${br(o)}${open&&s?`<small><b class="${s.ok?"":"x"}">${s.ok?"正しい":"誤り"}</b>　${f(s.e)}</small>`:""}</button>`}).join("")}</div>`}
const stemV=q=>`<p class="stem">${br(q.stem)}</p>${q.sw?`<div class="sw" style="background:${q.sw};margin-bottom:16px"></div>`:""}${q.list?`<div class="panel">${q.list.map((s,i)=>`<p><b>${"アイウ"[i]}</b>　${f(s.x)}</p>`).join("")}</div>`:""}`;
function quizV(){if(Q.end)return resV();const q=Q.qs[Q.i],ch=Q.ans[Q.i],open=!Q.exam&&ch!==undefined,N=Q.qs.length;
 draw(`<div class="top sub"><button class="back" data-a="quit">‹ やめる</button><h1>${Q.title}</h1></div><div class="prog"><i style="width:${(Q.i+1)/N*100}%"></i></div><div class="meta"><b>${Q.exam?q.sec+"　":""}${Q.i+1} / ${N}</b><span>${Q.limit?`残り <b id="clk">${mmss(rest())}</b>`:T[q.t].n}</span></div>${stemV(q)}${optsV(q,ch,open)}${open?`<div aria-live="polite"><p class="verdict ${ch==q.a?"ok":"ng"}">${ch==q.a?"正解":"不正解"}</p>${why(q)}</div>${btn("nx",Q.i+1<N?"次の問題":"結果を見る","pri wide next")}`:""}${Q.exam?`<div class="row" style="flex-wrap:nowrap">${btn("pv","前へ","",`style="flex:1" ${Q.i?"":"disabled"}`)}${Q.i+1<N?btn("nx","次へ","pri",'style="flex:2"'):btn("fin","提出する","hot",'style="flex:2"')}</div><h2>解答状況</h2><div class="opts" style="grid-template-columns:repeat(6,1fr)">${Q.qs.map((_,i)=>`<button class="opt" style="text-align:center;padding:6px 0;${Q.ans[i]===undefined?"":"background:var(--soft);font-weight:900"}" aria-pressed="${i==Q.i}" data-a="jump" data-i="${i}" aria-label="${i+1}問目 ${Q.ans[i]===undefined?"未解答":"解答ずみ"}">${i+1}</button>`).join("")}</div>`:""}`)}
function lap(){const n=NOW();Q.use[Q.i]=(Q.use[Q.i]||0)+(n-Q.seen)/1000;Q.seen=n}
function mark(q,ch){const ok=ch===q.a;rec(q.t,ok,q.sid);if(q.st){ // 選んだ文・正解の文を間違いノートへ
   const ids=ok?[q.st[q.a]]:[q.st[q.a],q.st[ch]].filter(Boolean);for(const id of ids)if(!ok)S.wrong[id]=Math.min(3,(S.wrong[id]||0)+2);else if(S.wrong[id]&&--S.wrong[id]<=0)delete S.wrong[id]}
  if(q.list&&!ok){const c=q.opts[ch]?.split("・");q.list.forEach((s,i)=>{if(!c||(c[i]=="正")!=s.ok)S.wrong[s.id]=Math.min(3,(S.wrong[s.id]||0)+2)})}save()}
A.ans=d=>{const i=+d.i;if(Q.exam){Q.ans[Q.i]=i;saveEx();keep(quizV);return}if(Q.ans[Q.i]!==undefined)return;Q.ans[Q.i]=i;mark(Q.qs[Q.i],i);
 if(Q.auto){if(Q.i+1<Q.qs.length){Q.i++;quizV()}else fin();return}keep(quizV)};
A.nx=()=>{if(Q.exam)lap();if(Q.i+1<Q.qs.length){Q.i++;saveEx();quizV();scrollTo(0,0)}else fin()};
A.pv=()=>{lap();Q.i--;saveEx();quizV();scrollTo(0,0)};A.jump=d=>{lap();Q.i=+d.i;saveEx();quizV();scrollTo(0,0)};
A.quit=()=>{const b=Q?.back||"solve";if(Q?.end)Q=null;nav(b)};
A.fin=(d,b)=>{const n=Q.qs.filter((_,i)=>Q.ans[i]===undefined).length;if(n&&!b.dataset.ok){b.dataset.ok=1;b.textContent=`未解答 ${n} 問。もう一度押すと提出`;return}fin()};
function fin(){if(!Q||Q.end)return;clearInterval(tmr);if(Q.exam)lap();Q.end=NOW();const N=Q.qs.length,s=Q.qs.filter((q,i)=>Q.ans[i]===q.a).length;
 if(Q.exam){Q.qs.forEach((q,i)=>mark(q,Q.ans[i]));S.mocks.push({d:ymd(),s:Math.round(s/N*100),m:Math.round((Q.end-Q.t0)/60000),k:Q.kind});S.done[tk(dn(),"exam")]=1;try{localStorage.removeItem("chem-exam")}catch{}}
 if(Q.topic)S.done[tk(dn(),"book-"+Q.topic)]=1;if(Q.back=="note")S.done[tk(dn(),"note")]=1;save();quizV();scrollTo(0,0)}
function resV(){const N=Q.qs.length,s=Q.qs.filter((q,i)=>Q.ans[i]===q.a).length,sec=[...new Set(Q.qs.map(q=>q.sec))],ng=Q.qs.map((q,i)=>[q,Q.ans[i],i]).filter(([q,c])=>c!==q.a);
 draw(`<div class="top"><h1>${Q.title}の結果</h1><p class="big" style="color:#fff">${Q.exam?`${Math.round(s/N*100)}<span style="font-size:24px"> 点</span>`:`${s}<span style="font-size:24px"> / ${N}</span>`}</p><p>${Q.exam?`${N} 問中 ${s} 問正解。かかった時間 ${mmss((Q.end-Q.t0)/1000)}。得点は目安です。`:s==N?"全問正解。":ng.length?`間違えた ${ng.length} 問を、下で見直す。`:""}</p></div>
 ${Q.exam?`<h2>大問別</h2><table><thead><tr><th>大問</th><th>正解</th><th>使った時間</th></tr></thead><tbody>${sec.map(x=>{const k=Q.qs.map((q,i)=>i).filter(i=>Q.qs[i].sec==x),g=k.filter(i=>Q.ans[i]===Q.qs[i].a).length,u=k.reduce((a,i)=>a+(Q.use[i]||0),0),lim=Q.limit/N*k.length;return`<tr><td>${x}</td><td><b>${g} / ${k.length}</b></td><td class="${u>lim?"trap":""}">${mmss(u)}（目安 ${mmss(lim)}）</td></tr>`}).join("")}</tbody></table>`:""}
 <div class="row" style="margin:18px 0"><a class="btn" href="#${Q.back}">終わる</a>${Q.exam?"":btn("again","もう一度","pri")}</div>
 ${ng.length?`<h2>見直し</h2>${ng.map(([q,c,i])=>`<div style="padding-bottom:18px;margin-bottom:18px;border-bottom:1px solid var(--line)"><div class="meta"><b>${i+1}問目</b><span>${T[q.t].n}${c===undefined?"・未解答":""}</span></div>${stemV(q)}${optsV(q,c,1)}${why(q)}</div>`).join("")}`:""}`)}
A.again=()=>{const q=Q;if(q.topic)A.tq({t:q.topic});else startQ({title:q.title,back:q.back,limit:q.limit,auto:q.auto,qs:shuf(q.qs)})};

// ---------- 教科書・検索 ----------
const TL={gas:"気体の製法表",colors:"色の図鑑",industry:"工業的製法",pairs:"混同ペア",sim:"沈殿シミュレーター",sep:"系統分離パズル",map:"反応マップ",iso:"異性体の数え上げ",struct:"構造決定",detect:"検出反応",calc:"計算ドリル",sugar:"糖・アミノ酸の表",match:"単量体の組合せ"};
R.book=()=>draw(`<div class="top"><h1>教科書</h1><p>1テーマ1画面。読んだらすぐ10問。</p></div><a class="btn wide" href="#search">用語・物質を検索</a>${["無機","有機","高分子","理論"].map(g=>`<h2>${g}</h2><ul class="list">${TOPICS.filter(t=>t[1]==g).map(t=>go("book-"+t[0],t[2],"",rate(t[0])===null?"":Math.round(rate(t[0])*100)+"％",t[3])).join("")}</ul>`).join("")}`);
R["book-t"]=t=>{const b=BOOK[t],g=GORO.filter(x=>x[4]==t),n=TOPICS[(T[t].i+1)%TOPICS.length];draw(head(T[t].n,"","book")+`<p style="font-size:19px;font-weight:700">${f(b.lead)}</p><div class="row" style="margin-bottom:14px">${btn("tq","この範囲を10問","pri",`data-t="${t}"`)}${btn("key","要点を隠す")}</div><ul class="pts">${b.pts.map(x=>`<li><span class="kp">${f(x)}</span></li>`).join("")}</ul><p class="trap">ひっかけ：${f(b.trap)}</p>${b.eq.length?`<h2>反応式</h2>${b.eq.map(x=>`<span class="eq">${f(x)}</span>`).join("")}`:""}${g.length?`<h2>語呂</h2>${g.map(x=>`<div class="panel"><p><b>${x[1]}</b></p><p>${f(x[2])}</p></div>`).join("")}`:""}${b.tools.length?`<h2>手を動かす</h2><ul class="list">${b.tools.map(x=>go(x=="sugar"?"tables":x,TL[x])).join("")}</ul>`:""}<h2>次のテーマ</h2><ul class="list">${go("book-"+n[0],n[2],n[1],"",n[3])}</ul>`)};
A.key=(d,b)=>{const on=b.getAttribute("aria-pressed")!="true";b.setAttribute("aria-pressed",on);b.textContent=on?"要点を出す":"要点を隠す";document.querySelectorAll(".kp").forEach(x=>x.classList.toggle("hid",on))};
const IDX=[...TOPICS.flatMap(t=>[...BOOK[t[0]].pts,...BOOK[t[0]].eq,BOOK[t[0]].trap].map(x=>[x,t[0]])),...ALL.map(c=>[c.q.replace(/\n/g," ")+" "+c.a.replace(/\n/g,"／")+"。"+c.w,c.t]),...Object.values(SID).map(s=>[s.ok?s.x+" "+s.e:s.e,s.t]),...GORO.map(g=>[g[0]+"："+g[1]+" "+g[2],g[4]])];
R.search=()=>{draw(head("検索","物質名・化学式・反応名で探す","book")+`<input id="srch" class="srch" type="search" placeholder="例：アニリン、ZnS、銀鏡" aria-label="検索する言葉"><div id="hits" style="margin-top:14px"></div>`);
 $("#srch").addEventListener("input",e=>{const k=e.target.value.normalize("NFKC").trim().toLowerCase().split(/\s+/).filter(Boolean),h=k.length?IDX.filter(x=>k.every(w=>x[0].toLowerCase().includes(w))):[];$("#hits").innerHTML=k.length?h.length?`<p class="sub-t">${h.length} 件${h.length>40?"（先頭40件）":""}</p><ul class="list">${h.slice(0,40).map(x=>`<li><a class="go" href="#book-${x[1]}"><span>${f(x[0])}<small style="display:block">${T[x[1]].n}</small></span></a></li>`).join("")}</ul>`:"<p>見つかりません。短い言葉か、化学式で試してください。</p>":""})};

// ---------- 直前シート ----------
const sheet=()=>{const w=Object.keys(S.wrong).filter(k=>SID[k]).sort((a,b)=>S.wrong[b]-S.wrong[a]).slice(0,30).map(k=>SID[k]),c=ALL.filter(c=>S.srs[c.id]&&S.srs[c.id][2]&&S.srs[c.id][0]<3).sort((a,b)=>S.srs[b.id][2]-S.srs[a.id][2]).slice(0,40),t=weak().slice(0,6);return{w,c,t}};
R.sheet=()=>{const{w,c,t}=sheet();draw(head("直前チェックシート","間違えたものと、苦手分野のひっかけだけ","today")+`${btn("copy","文字でコピーする","wide")}<h2>苦手分野のひっかけ</h2><ul class="pts">${t.map(x=>`<li><b>${T[x].n}</b>　${f(BOOK[x].trap)}</li>`).join("")}</ul><h2>忘れやすいカード</h2>${c.length?`<table><tbody>${c.map(x=>`<tr><td style="width:52%">${f(x.q.replace(/\n/g," "))}</td><td><b>${br(x.a)}</b></td></tr>`).join("")}</tbody></table>`:"<p>カードで「忘れた」を押したものが、ここに並びます。</p>"}<h2>間違えた文</h2>${w.length?`<ul class="pts">${w.map(s=>`<li>${s.ok?f(s.x):`<s>${f(s.x)}</s>`}<br><b>${f(s.e)}</b></li>`).join("")}</ul>`:"<p>問題を解くと、間違えた文がここに並びます。</p>"}<h2>当日の朝に</h2><ul class="pts"><li>誤りを選ぶのか、正しいものを選ぶのか、設問に線を引く。</li><li>計算は後回しにして、知識問題を先に取る。</li><li>迷った問題には印をつけ、必ず何かマークする。</li></ul>`)};
A.copy=async()=>{const{w,c,t}=sheet(),x=["【直前チェックシート】",...t.map(k=>`・${T[k].n}：${BOOK[k].trap}`),"",...c.map(k=>`・${k.q.replace(/\n/g," ")} → ${k.a.replace(/\n/g,"／")}`),"",...w.map(s=>`・${s.ok?s.x+" ":""}${s.e}`)].join("\n");try{await navigator.clipboard.writeText(x);toast("コピーしました")}catch{toast("この画面ではコピーできません")}};

// ---------- 記録 ----------
R.log=()=>{const n=elemN(),days=Array.from({length:7},(_,i)=>dn()-6+i),v=days.map(d=>S.days[fromDn(d)]?.[0]||0),mx=Math.max(10,...v),tot=Object.values(S.days).reduce((a,d)=>a+d[0],0),grp=g=>{const r=TOPICS.filter(t=>t[1]==g&&S.st[t[0]]),k=r.reduce((a,t)=>a+S.st[t[0]][2].length,0);return[r.reduce((a,t)=>a+rate(t[0])*S.st[t[0]][2].length,0)/(k||1),k]},G=["無機","有機","高分子","理論"].map(g=>[g,...grp(g)]),en=G.every(g=>g[2]>=15),est=en?Math.round(G[0][1]*20+G[1][1]*20+G[2][1]*20+G[3][1]*40):0;
 draw(`<div class="top"><h1>記録</h1><p>連続 ${streak()} 日　これまで ${tot} 問　元素 ${n} / ${ELEMS.length} 個</p></div>
 <h2 style="margin-top:0">この7日間</h2><div class="days">${days.map((d,i)=>`<div><b>${v[i]||""}</b><i style="height:${v[i]/mx*52}px"></i>${"日月火水木金土"[new Date(d*864e5).getUTCDay()]}</div>`).join("")}</div>
 <h2>得点の目安</h2>${en?`<p><span class="big" style="font-size:48px;color:var(--act)">${est}</span> 点くらい</p><p class="sub-t">このアプリでの正答率から計算した目安で、本番の点数を保証するものではありません。</p>`:`<p>無機・有機・高分子・理論をそれぞれ15問以上解くと表示します。</p><p class="sub-t">いまは ${G.map(g=>`${g[0]} ${g[2]}問`).join("、")}。</p>`}
 <h2>分野別の正答率</h2><ul class="list">${TOPICS.map(([id,,nm,c])=>`<li><a class="go" href="#book-${id}" style="display:block"><div class="meta" style="margin:0 0 6px"><b>${nm}</b><span>${rate(id)===null?"未着手":`${Math.round(rate(id)*100)}％・${S.st[id][1]}問`}</span></div><div class="bar"><i style="width:${(rate(id)||0)*100}%;--c:${c}"></i></div></a></li>`).join("")}</ul>
 <h2>集めた元素</h2><ul class="list">${go("elements","元素図鑑",n<ELEMS.length?`次の元素まで あと ${need(n)-S.xp} ポイント`:"全部集めました",`${n}/${ELEMS.length}`)}</ul>
 <h2>データ</h2><p class="sub-t">${sync}</p><div class="row">${btn("bk","記録をコピー")}${btn("im","記録を読み込む")}</div><div id="imb"></div><p style="margin-top:14px">${btn("rs","記録をすべて消す")}</p><claude-share></claude-share>`)};
A.bk=async()=>{try{await navigator.clipboard.writeText(JSON.stringify(S));toast("コピーしました。メモに貼って保存できます")}catch{toast("この画面ではコピーできません")}};
A.im=()=>{$("#imb").innerHTML=`<label class="field" style="margin-top:12px">コピーした記録を貼り付け<textarea id="imt" rows="4"></textarea></label>${btn("imgo","いまの記録と合わせる","pri wide")}`};
A.imgo=()=>{try{const o=JSON.parse($("#imt").value);if(o.v!==1)throw 0;S=merge(S,norm(o));save();toast("読み込みました");route()}catch{toast("記録として読み取れません。全体をコピーし直してください")}};
A.rs=(d,b)=>{if(!b.dataset.ok){b.dataset.ok=1;b.classList.add("hot");b.textContent="もう一度押すと、すべて消えます";return}const s=S.set;S=blank();S.set=s;try{localStorage.removeItem("chem-exam")}catch{}save();toast("記録を消しました");route()};
R.elements=()=>{const n=elemN();draw(head("元素図鑑","問題を解くと増えていく。正解は2、不正解でも1ポイント。","log")+`<div class="pt">${ELEMS.map((e,i)=>i<n?`<div>${e[1]}<b>${e[0]}</b>${e[2].length>6?`<span style="font-size:13px;letter-spacing:-.08em;overflow-wrap:anywhere">${e[2]}</span>`:e[2]}</div>`:`<div class="no">${e[1]}<b>?</b></div>`).join("")}</div>${n?`<h2>ひとこと</h2><ul class="pts">${ELEMS.slice(0,n).reverse().map(e=>`<li><b>${e[2]} ${e[0]}</b>　${f(e[3])}</li>`).join("")}</ul>`:""}`)};

route();
if("serviceWorker"in navigator&&isSecureContext&&!window.claude)navigator.serviceWorker.register("sw.js").catch(()=>{});
// 自動テスト用
if(location.search=="?test")window.__t={R,A,stQ,topicQs,mockQs,colorQ,gasQ,polyQ,detectQ,mapQ,structQ,ppQ,TOPICS,f,merge,blank,get S(){return S},set S(x){S=x},get Q(){return Q}};
}
