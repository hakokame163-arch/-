import json
d=json.load(open('characters.json'))
html=r'''<!DOCTYPE html>
<html lang="ja"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>政経キャラ素材集</title>
<style>
:root{--bg:#0f0a16;--card:#1c1426;--line:rgba(255,255,255,.1);--sub:rgba(255,255,255,.62);--gold:#ffd23f}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:#fff;font:14px/1.6 system-ui,-apple-system,"Hiragino Sans","Yu Gothic",sans-serif}
header{padding:28px 18px 10px;max-width:1200px;margin:0 auto}
h1{margin:0;font:900 clamp(24px,6vw,36px)/1.2 "Hiragino Mincho ProN","Yu Mincho",serif;letter-spacing:.08em}
.lead{color:var(--sub);margin:8px 0 16px}
.dl{display:flex;flex-wrap:wrap;gap:8px}
.dl a{display:inline-flex;align-items:center;gap:6px;padding:10px 16px;border-radius:999px;text-decoration:none;color:#fff;font-weight:800;font-size:13px;background:rgba(255,255,255,.1);border:1px solid var(--line)}
.dl a.main{background:linear-gradient(135deg,#ff2e88,#ff8a00);border:none}
.dl small{font-weight:600;opacity:.8}
nav{position:sticky;top:0;z-index:5;background:linear-gradient(var(--bg) 75%,rgba(15,10,22,0));padding:10px 18px 14px}
nav .in{max-width:1200px;margin:0 auto;display:flex;flex-wrap:wrap;gap:8px;align-items:center}
.tab,.chip{border:1px solid var(--line);background:rgba(255,255,255,.06);color:#fff;border-radius:999px;padding:7px 14px;font:800 13px/1 system-ui;cursor:pointer}
.tab.on{background:#fff;color:#111}
.chip{padding:6px 11px;font-size:12px}.chip.on{background:var(--c);border-color:var(--c)}
.sep{width:1px;height:22px;background:var(--line);margin:0 4px}
input[type=search]{flex:1;min-width:140px;background:rgba(255,255,255,.06);border:1px solid var(--line);color:#fff;border-radius:999px;padding:8px 14px;font-size:13px}
main{max-width:1200px;margin:0 auto;padding:0 18px 60px;display:grid;grid-template-columns:repeat(auto-fill,minmax(270px,1fr));gap:14px}
.card{background:var(--card);border:1px solid var(--line);border-radius:16px;overflow:hidden;display:flex;flex-direction:column}
.pic{position:relative;aspect-ratio:1;background:radial-gradient(circle at 50% 45%,color-mix(in srgb,var(--c) 30%,#1c1426),#120c1a 75%)}
.pic.bg{aspect-ratio:16/9}
.pic img{width:100%;height:100%;object-fit:contain;display:block}.pic.bg img{object-fit:cover}
.pic.chk{background:repeating-conic-gradient(#2a2233 0 25%,#1d1626 0 50%) 0 0/20px 20px}
.id{position:absolute;left:10px;top:10px;font:800 11px/1 ui-monospace,monospace;background:rgba(0,0,0,.55);padding:4px 7px;border-radius:6px}
.el{position:absolute;right:10px;top:10px;width:26px;height:26px;border-radius:50%;display:grid;place-items:center;font:900 13px/1 system-ui;background:var(--c);box-shadow:0 0 0 2px rgba(255,255,255,.8)}
.body{padding:12px 14px 14px;display:flex;flex-direction:column;gap:6px;flex:1}
.stars{color:var(--gold);letter-spacing:1px;font-size:13px}
.ttl{color:var(--sub);font-size:12px;font-weight:700}
.nm{font:900 20px/1.25 "Hiragino Mincho ProN","Yu Mincho",serif}
.desc{font-size:13px}
.meta{display:flex;flex-wrap:wrap;gap:6px;font-size:11px}
.meta span{background:rgba(255,255,255,.07);border-radius:6px;padding:2px 7px}
.sk{font-size:12px;background:rgba(255,255,255,.05);border-radius:8px;padding:6px 9px}.sk b{display:block;color:var(--gold);font-size:11px}
details{font-size:12px;color:var(--sub)}summary{cursor:pointer;font-weight:700}
details p{margin:6px 0;font:12px/1.55 ui-monospace,monospace;white-space:pre-wrap;color:#ddd;background:rgba(0,0,0,.3);padding:8px;border-radius:8px}
.acts{display:flex;gap:6px;margin-top:auto;padding-top:6px}
.acts a,.acts button{flex:1;text-align:center;padding:8px 6px;border-radius:10px;border:1px solid var(--line);background:rgba(255,255,255,.07);color:#fff;font:800 12px/1 system-ui;text-decoration:none;cursor:pointer}
.toast{position:fixed;left:50%;bottom:24px;transform:translateX(-50%);background:#fff;color:#111;padding:9px 16px;border-radius:999px;font-weight:800;font-size:13px;opacity:0;transition:opacity .2s;pointer-events:none}.toast.on{opacity:1}
.empty{grid-column:1/-1;text-align:center;color:var(--sub);padding:40px}
</style></head><body>
<header><h1>政経キャラ素材集</h1>
<p class="lead">「公共・政経 問題集」のキャラ __NC__体・敵 __NE__体・ボス __NB__体・背景 __NG__枚。透過PNGと設定データをまとめて、ほかのアプリでも使えるようにしたもの。</p>
<div class="dl"><a class="main" href="#" id="zip">⬇ 全部まとめてZIP <small>画像＋JSON＋CSV</small></a><a href="#" data-dl="characters.json">JSON</a><a href="#" data-dl="characters.csv">CSV（Excel用）</a></div></header>
<nav><div class="in" id="nav"></div></nav>
<main id="grid"></main><div class="toast" id="toast"></div>
<script>
const DATA=__DATA__;
const EL=DATA.elements;
const TABS=[['characters','キャラ'],['enemies','敵'],['bosses','ボス'],['backgrounds','背景']];
let tab='characters',el='',q='',chk=false;
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'})[c]);
function nav(){document.getElementById('nav').innerHTML=TABS.map(([k,l])=>`<button class="tab ${k===tab?'on':''}" data-t="${k}">${l} ${DATA[k].length}</button>`).join('')
 +(tab!=='backgrounds'?`<span class="sep"></span><button class="chip ${el?'':'on'}" style="--c:#555" data-e="">全属性</button>`+Object.entries(EL).map(([k,v])=>`<button class="chip ${el===k?'on':''}" style="--c:${v.color}" data-e="${k}">${v.name}</button>`).join(''):'')
 +`<span class="sep"></span><button class="chip ${chk?'on':''}" style="--c:#666" data-k>透過チェック</button><input type="search" placeholder="名前・説明で検索" value="${esc(q)}" id="q">`;
 document.querySelectorAll('[data-t]').forEach(b=>b.onclick=()=>{tab=b.dataset.t;el='';draw()});
 document.querySelectorAll('[data-e]').forEach(b=>b.onclick=()=>{el=b.dataset.e;draw()});
 document.querySelector('[data-k]').onclick=()=>{chk=!chk;draw()};
 const qi=document.getElementById('q');qi.oninput=()=>{q=qi.value;grid()}}
function card(x){const e=EL[x.element],c=e?e.color:'#888',bg=tab==='backgrounds';
 let h=`<div class="card" style="--c:${c}"><div class="pic ${bg?'bg':''} ${chk&&!bg?'chk':''}"><img src="${x.image}" alt="${esc(x.name)}" loading="lazy"><span class="id">${x.id}</span>${e?`<span class="el">${e.name}</span>`:''}</div><div class="body">`;
 if(x.rarity)h+=`<div class="stars">${'★'.repeat(x.rarity)}</div>`;
 if(x.title)h+=`<div class="ttl">${esc(x.title)}</div>`;
 h+=`<div class="nm">${esc(x.name)}</div><div class="desc">${esc(x.description)}</div>`;
 if(x.stats_base)h+=`<div class="meta"><span>${x.type_ja}</span><span>HP ${x.stats_base.hp}</span><span>攻撃 ${x.stats_base.atk}</span><span>回復 ${x.stats_base.rcv}</span></div>
  <div class="sk"><b>リーダースキル</b>${esc(x.leader_skill)}</div><div class="sk"><b>スキル「${esc(x.active_skill.name)}」${x.active_skill.turns}ターン</b>${esc(x.active_skill.effect)}</div>`;
 if(x.appearance_prompt)h+=`<details><summary>見た目の設定（画像生成プロンプト）</summary><p>${esc(x.appearance_prompt)}</p></details>`;
 h+=`<div class="acts"><a href="#" data-dl="${x.image}" data-fn="${x.id}_${esc(x.name)}.png">PNGを保存</a><button data-cp="${x.id}">テキストをコピー</button></div></div></div>`;return h}
function list(){const L=DATA[tab],s=q.trim().toLowerCase();return L.filter(x=>(!el||x.element===el)&&(!s||[x.id,x.name,x.title||'',x.description].join(' ').toLowerCase().includes(s)))}
function grid(){const L=list(),g=document.getElementById('grid');g.innerHTML=L.length?L.map(card).join(''):'<div class="empty">該当なし</div>';
 g.querySelectorAll('[data-cp]').forEach(b=>b.onclick=()=>{const x=DATA[tab].find(y=>y.id===b.dataset.cp);const t=[x.title?`${x.name}（${x.title}）`:x.name,x.rarity?`${EL[x.element].name}属性 ★${x.rarity} ${x.type_ja}`:x.element?`${EL[x.element].name}属性`:'',x.description,x.leader_skill?`リーダースキル：${x.leader_skill}`:'',x.active_skill?`スキル「${x.active_skill.name}」(${x.active_skill.turns}ターン)：${x.active_skill.effect}`:''].filter(Boolean).join('\n');
  navigator.clipboard.writeText(t).then(()=>toast('コピーした')).catch(()=>toast('コピーできなかった'))})}
function toast(m){const t=document.getElementById('toast');t.textContent=m;t.classList.add('on');clearTimeout(toast.h);toast.h=setTimeout(()=>t.classList.remove('on'),1400)}
function draw(){nav();grid()}
draw();

let DLP=null;
const getDL=()=>DLP||(DLP=Promise.race([(window.claude&&claude.use)?claude.use('downloads').catch(()=>null):Promise.resolve(null),new Promise(r=>setTimeout(()=>r(null),8000))]));
getDL();
async function saveFile(name,data){const d=await getDL();
 if(d){try{await d.save({filename:name,data});toast('保存した')}catch(e){const c=e&&e.code;if(c==='declined')return;toast(c==='host_unavailable'?'このアプリでは保存できない。ブラウザで開いてね':'保存できなかった（'+(c||e)+'）')}return}
 const u=URL.createObjectURL(data instanceof Blob?data:new Blob([data])),a=document.createElement('a');a.href=u;a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),60000)}
document.addEventListener('click',async e=>{const b=e.target.closest('[data-dl]');if(!b)return;e.preventDefault();
 try{const r=await fetch(b.dataset.dl);if(!r.ok)throw 0;await saveFile(b.dataset.fn||b.dataset.dl.split('/').pop(),await r.blob())}catch(_){toast('ファイルを読めなかった')}});

const CRC=(()=>{const t=new Uint32Array(256);for(let n=0;n<256;n++){let c=n;for(let k=0;k<8;k++)c=c&1?0xEDB88320^(c>>>1):c>>>1;t[n]=c>>>0}return t})();
function crc32(u){let c=0xFFFFFFFF;for(let i=0;i<u.length;i++)c=CRC[(c^u[i])&255]^(c>>>8);return (c^0xFFFFFFFF)>>>0}
function makeZip(files){const enc=new TextEncoder(),parts=[],cent=[];let off=0;
 for(const f of files){const nm=enc.encode(f.name),crc=crc32(f.data),sz=f.data.length;
  const h=new DataView(new ArrayBuffer(30));h.setUint32(0,0x04034b50,true);h.setUint16(4,20,true);h.setUint16(6,0x0800,true);h.setUint16(12,0x21,true);h.setUint32(14,crc,true);h.setUint32(18,sz,true);h.setUint32(22,sz,true);h.setUint16(26,nm.length,true);
  parts.push(h.buffer,nm,f.data);
  const c=new DataView(new ArrayBuffer(46));c.setUint32(0,0x02014b50,true);c.setUint16(4,20,true);c.setUint16(6,20,true);c.setUint16(8,0x0800,true);c.setUint16(14,0x21,true);c.setUint32(16,crc,true);c.setUint32(20,sz,true);c.setUint32(24,sz,true);c.setUint16(28,nm.length,true);c.setUint32(42,off,true);
  cent.push(c.buffer,nm);off+=30+nm.length+sz}
 const cs=cent.reduce((a,b)=>a+b.byteLength,0),e=new DataView(new ArrayBuffer(22));e.setUint32(0,0x06054b50,true);e.setUint16(8,files.length,true);e.setUint16(10,files.length,true);e.setUint32(12,cs,true);e.setUint32(16,off,true);
 return new Blob([...parts,...cent,e.buffer],{type:'application/zip'})}
let zipping=false;
document.getElementById('zip').onclick=async ev=>{ev.preventDefault();if(zipping)return;zipping=true;const btn=ev.currentTarget,lab=btn.innerHTML;
 const paths=['README.txt','characters.json','characters.csv',...['characters','enemies','bosses','backgrounds'].flatMap(k=>DATA[k].map(x=>x.image))];
 try{const files=[];let i=0;
  for(const p of paths){btn.innerHTML=`準備中… ${++i}/${paths.length}`;const r=await fetch(p);if(!r.ok)throw new Error(p);files.push({name:'seikei_characters/'+p,data:new Uint8Array(await r.arrayBuffer())})}
  btn.innerHTML='保存中…';await saveFile('seikei_characters.zip',makeZip(files))}
 catch(e){toast('ZIPを作れなかった：'+e.message)}
 btn.innerHTML=lab;zipping=false};
</script></body></html>'''
html=html.replace('__DATA__',json.dumps(d,ensure_ascii=False).replace('</','<\\/')).replace('__NC__',str(len(d['characters']))).replace('__NE__',str(len(d['enemies']))).replace('__NB__',str(len(d['bosses']))).replace('__NG__',str(len(d['backgrounds'])))
open('index.html','w',encoding='utf-8').write(html)
