// ネットワーク図解（パケットアニメーション・ステップ図解・サブネット計算・シーザー暗号）
const Net = (() => {
  const st = {};
  // ---------- SVG 部品 ----------
  const box = (x,y,w,h,t,fill='#e7ecff',stroke='#3b5bdb',fs=13) =>
    `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="8" fill="${fill}" stroke="${stroke}" stroke-width="1.5"/>`+
    String(t).split('\n').map((s,i,a)=>`<text x="${x+w/2}" y="${y+h/2+fs/3+(i-(a.length-1)/2)*(fs+3)}" font-size="${fs}" text-anchor="middle" fill="#1c2333">${s}</text>`).join('');
  const arrow = (x1,y1,x2,y2,t='',c='#e8590c',dash=false) => {
    const id='a'+Math.random().toString(36).slice(2,7);
    return `<defs><marker id="${id}" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0,0L10,5L0,10z" fill="${c}"/></marker></defs>`+
      `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${c}" stroke-width="2.5" ${dash?'stroke-dasharray="6 4"':''} marker-end="url(#${id})"/>`+
      (t?`<text x="${(x1+x2)/2}" y="${(y1+y2)/2-7}" font-size="12" text-anchor="middle" fill="${c}" font-weight="700">${t}</text>`:'');
  };
  const emo = (x,y,e,t,fs=34) => `<text x="${x}" y="${y}" font-size="${fs}" text-anchor="middle">${e}</text>`+(t?`<text x="${x}" y="${y+20}" font-size="12" text-anchor="middle" fill="#333" font-weight="700">${t}</text>`:'');
  const svg = (w,h,inner) => `<svg viewBox="0 0 ${w} ${h}" width="100%" style="max-width:${w}px">${inner}</svg>`;

  // ---------- ステップ図解 ----------
  function stepper(id, title, steps){
    st[id] = {i:0, steps};
    return `<div class="card stepper" id="st-${id}"><h3 style="margin-top:0">${title}</h3><div class="stage"></div><div class="cap"></div>
      <div class="row"><button class="btn ghost sm" onclick="Net.go('${id}',-1)">◀ 前へ</button><span class="muted" data-n></span><button class="btn sm" onclick="Net.go('${id}',1)">次へ ▶</button></div></div>`;
  }
  function go(id, d){
    const s=st[id]; s.i=Math.max(0,Math.min(s.steps.length-1,s.i+d));
    const el=document.getElementById('st-'+id); if(!el) return;
    el.querySelector('.stage').innerHTML=s.steps[s.i].svg;
    el.querySelector('.cap').innerHTML=s.steps[s.i].cap;
    el.querySelector('[data-n]').textContent=`${s.i+1} / ${s.steps.length}`;
  }

  // カプセル化
  const encapSteps = (() => {
    const layers=[['データ','#ffe8cc','#e8590c','アプリケーション層（HTTP）：送りたいデータ（例：Webページの要求）を用意する。'],
      ['TCPヘッダ\nポート番号','#d3f9d8','#2b9348','トランスポート層（TCP）：ポート番号（どのアプリ宛てか）や順番を表す番号を付ける。データが大きいときはここで分割する。'],
      ['IPヘッダ\nIPアドレス','#dbe4ff','#3b5bdb','インターネット層（IP）：送信元と宛先のIPアドレスを付ける。ルータはこれを見て経路を選ぶ。'],
      ['Ethernet\nMACアドレス','#f3d9fa','#ae3ec9','ネットワークインタフェース層：隣の機器のMACアドレスを付けて、電気信号や電波として送り出す。']];
    const out=[];
    for(let k=1;k<=4;k++){
      let x=560, inner='';
      for(let i=0;i<k;i++){ const w=i===0?150:110; x-=w; inner+=box(x,70,w,60,layers[i][0],layers[i][1],layers[i][2]); }
      inner+=`<text x="300" y="30" font-size="15" text-anchor="middle" font-weight="700">${['アプリケーション層','トランスポート層','インターネット層','ネットワークインタフェース層'][k-1]}</text>`;
      out.push({svg:svg(600,160,inner), cap:'<b>送信側：</b>'+layers[k-1][3]});
    }
    out.push({svg:svg(600,160,box(40,40,520,80,'受信側では、下の層から順にヘッダを外していき\n最後にアプリケーションがデータを受け取る（非カプセル化）','#fff8e1','#e67700',14)),
      cap:'このように、各層が自分の担当のヘッダを付けることを<b>カプセル化</b>という。各層は自分の仕事だけをすればよいので、技術を組み合わせやすい。'});
    return out;
  })();

  // DNS
  const dnsSteps = (() => {
    const N=[[60,150,'💻','あなたのPC'],[230,150,'🗄️','DNSキャッシュ\nサーバ'],[420,40,'🌍','ルート\nサーバ'],[540,110,'🇯🇵','jp の\nサーバ'],[540,200,'🏢','example.jp\nのサーバ'],[420,260,'🖥️','Webサーバ']];
    const base = hl => N.map((n,i)=>emo(n[0],n[1],n[2],'',30)+n[3].split('\n').map((t,j)=>`<text x="${n[0]}" y="${n[1]+20+j*14}" font-size="11.5" text-anchor="middle" fill="${hl.includes(i)?'#e8590c':'#333'}" font-weight="700">${t}</text>`).join('')).join('');
    const S=(a,t,hl,cap)=>({svg:svg(620,310,base(hl)+a), cap});
    return [
      S('',' ',[0],'ブラウザに <code>www.example.jp</code> と入力した。通信にはIPアドレスが必要なので、まず名前解決（ドメイン名 → IPアドレス）を行う。'),
      S(arrow(90,140,195,140,'①問い合わせ'),'',[0,1],'① PCは、ネットワーク設定で指定された<b>DNSキャッシュサーバ</b>に「www.example.jp のIPアドレスは？」と問い合わせる。'),
      S(arrow(255,125,395,50,'②'),'',[1,2],'② キャッシュサーバが答えを知らなければ、<b>ルートサーバ</b>に聞く。ルートサーバは「jp のことは jp のサーバに聞いて」と答える。'),
      S(arrow(265,140,505,110,'③'),'',[1,3],'③ <b>jp のサーバ</b>に聞くと、「example.jp のことは example.jp のサーバに聞いて」と答える。'),
      S(arrow(265,155,505,195,'④'),'',[1,4],'④ <b>example.jp のサーバ</b>が「www.example.jp は 203.0.113.10 です」と答える。ドメイン名は右から順に階層をたどっていく。'),
      S(arrow(195,165,90,165,'⑤IPアドレス','#2b9348'),'',[0,1],'⑤ キャッシュサーバがPCにIPアドレスを返す。答えはしばらく保存（キャッシュ）され、次回からはすぐに答えられる。'),
      S(arrow(85,180,390,255,'⑥HTTPSでリクエスト','#3b5bdb'),'',[0,5],'⑥ PCは、得たIPアドレスのWebサーバにHTTPSでリクエストを送り、Webページを受け取る。')
    ];
  })();

  // 暗号
  const cryptoBase = (inner) => svg(620,220, emo(60,95,'👩','送信者 A')+emo(560,95,'👨','受信者 B')+inner);
  const doc = (x,y,t,locked) => box(x,y,120,46,(locked?'🔒 ':'📄 ')+t,locked?'#ffe3e3':'#fff',locked?'#d62828':'#555');
  const commonSteps = [
    {svg:cryptoBase(emo(60,175,'🔑','共通鍵',26)+emo(560,175,'🔑','同じ共通鍵',26)), cap:'<b>共通鍵暗号方式</b>：AとBは<b>同じ鍵</b>を持っている必要がある。'},
    {svg:cryptoBase(doc(110,70,'平文',false)+arrow(232,93,268,93)+doc(270,70,'暗号文',true)+emo(60,175,'🔑','共通鍵で暗号化',26)), cap:'① Aは共通鍵で平文を暗号化する。'},
    {svg:cryptoBase(doc(250,30,'暗号文',true)+arrow(150,110,470,110,'送信')+emo(310,190,'🕵️','盗聴者',28)), cap:'② 暗号文を送る。途中で盗聴されても、鍵がなければ読めない。'},
    {svg:cryptoBase(doc(330,70,'暗号文',true)+arrow(452,93,488,93)+emo(560,175,'🔑','同じ鍵で復号',26)), cap:'③ Bは<b>同じ共通鍵</b>で復号する。処理は速い。'},
    {svg:cryptoBase(arrow(110,110,500,110,'🔑 鍵をどうやって渡す？','#d62828',true)+emo(310,190,'🕵️','鍵を盗まれたら終わり',28)), cap:'<b>弱点：鍵配送問題</b>。最初に鍵を安全に渡す方法が難しい。また、n人なら n(n−1)/2 個の鍵が必要。'}
  ];
  const publicSteps = [
    {svg:cryptoBase(emo(530,180,'🔓','公開鍵',24)+emo(590,180,'🔑','秘密鍵',24)), cap:'<b>公開鍵暗号方式</b>：① 受信者Bが、<b>公開鍵</b>と<b>秘密鍵</b>のペアを作る。秘密鍵は自分だけが持つ。'},
    {svg:cryptoBase(arrow(500,150,120,150,'🔓 Bの公開鍵を公開','#2b9348')+emo(590,180,'🔑','',24)), cap:'② Bは公開鍵を誰でも見られるように公開する。盗聴者に知られても問題ない。'},
    {svg:cryptoBase(doc(110,70,'平文',false)+arrow(232,93,268,93)+doc(270,70,'暗号文',true)+emo(60,180,'🔓','Bの公開鍵で暗号化',24)), cap:'③ Aは<b>Bの公開鍵</b>で暗号化する。'},
    {svg:cryptoBase(doc(250,30,'暗号文',true)+arrow(150,110,470,110,'送信')+emo(310,190,'🕵️','公開鍵では復号できない',28)), cap:'④ 暗号文を送る。公開鍵では復号できないので、盗聴者は読めない。'},
    {svg:cryptoBase(doc(330,70,'暗号文',true)+arrow(452,93,488,93)+emo(560,180,'🔑','Bの秘密鍵で復号',24)), cap:'⑤ Bは<b>自分の秘密鍵</b>で復号する。鍵を渡す必要がない！ただし処理は遅いので、実際には共通鍵を送るのに使う（ハイブリッド方式）。'}
  ];
  const signSteps = [
    {svg:cryptoBase(doc(110,40,'文書',false)+arrow(170,90,170,120)+box(110,122,120,40,'#️⃣ ハッシュ値','#e6fcf5','#0ca678')), cap:'<b>デジタル署名</b>：① Aは文書から<b>ハッシュ値</b>（要約値）を求める。'},
    {svg:cryptoBase(box(110,40,120,40,'#️⃣ ハッシュ値','#e6fcf5','#0ca678')+arrow(170,82,170,118)+box(110,120,120,44,'✍️ 署名','#fff3bf','#e67700')+emo(60,190,'🔑','Aの秘密鍵',22)), cap:'② ハッシュ値を<b>Aの秘密鍵</b>で暗号化したものが<b>署名</b>になる。'},
    {svg:cryptoBase(doc(250,40,'文書',false)+box(250,92,120,40,'✍️ 署名','#fff3bf','#e67700')+arrow(150,150,470,150,'文書＋署名を送信')), cap:'③ 文書と署名をいっしょに送る。'},
    {svg:cryptoBase(box(330,30,140,40,'✍️→#️⃣ ハッシュ値①','#fff3bf','#e67700')+box(330,120,140,40,'📄→#️⃣ ハッシュ値②','#e6fcf5','#0ca678')+emo(560,190,'🔓','Aの公開鍵',22)), cap:'④ Bは署名を<b>Aの公開鍵</b>で復号してハッシュ値①を得る。また、受け取った文書からハッシュ値②を計算する。'},
    {svg:cryptoBase(box(300,70,180,50,'① ＝ ② なら OK ✅','#d3f9d8','#2b9348',15)), cap:'⑤ ①と②が一致すれば、<b>Aが送ったこと（なりすましでない）</b>と<b>改ざんされていないこと</b>が確認できる。公開鍵が本物かどうかは<b>認証局</b>が電子証明書で保証する。'}
  ];

  // ---------- パケットアニメーション ----------
  const NODES = {PC:[50,130], R1:[170,50], R2:[170,210], R3:[320,50], R4:[320,210], R5:[450,130], SV:[570,130]};
  const EDGES = [['PC','R1'],['PC','R2'],['R1','R3'],['R1','R4'],['R2','R4'],['R2','R3'],['R3','R5'],['R4','R5'],['R5','SV']];
  const ROUTES = [['PC','R1','R3','R5','SV'],['PC','R1','R4','R5','SV'],['PC','R2','R4','R5','SV'],['PC','R2','R3','R5','SV']];
  let anim = null;
  function packetHTML(){
    let s=EDGES.map(([a,b])=>`<line x1="${NODES[a][0]}" y1="${NODES[a][1]}" x2="${NODES[b][0]}" y2="${NODES[b][1]}" stroke="#adb5bd" stroke-width="3"/>`).join('');
    for(const [k,[x,y]] of Object.entries(NODES)){
      if(k==='PC') s+=emo(x,y+10,'💻','送信側',30); else if(k==='SV') s+=emo(x,y+10,'🖥️','受信側',30);
      else s+=`<circle cx="${x}" cy="${y}" r="17" fill="#fff" stroke="#495057" stroke-width="2"/><text x="${x}" y="${y+4}" font-size="11" text-anchor="middle" font-weight="700">${k}</text>`;
    }
    return `<div class="card"><h3 style="margin-top:0">📦 パケット交換のしくみ</h3>
      <p class="muted">メッセージを小さなパケットに分けて送ります。パケットはルータ（R1〜R5）ごとに経路が選ばれ、<b>別々の道を通ることもあり、届く順番もばらばら</b>です。受信側は番号順に並べ直して元に戻します。</p>
      <div class="row"><input id="pkmsg" value="JOHO1" maxlength="8" style="width:120px;padding:6px 10px;border-radius:8px;border:1px solid var(--line)">
      <label class="muted"><input type="checkbox" id="pkloss"> パケットが1つ失われる</label>
      <button class="btn sm" onclick="Net.sendPackets()">▶ 送信</button></div>
      <div class="stage" style="background:#fafbff;border:1px solid var(--line);border-radius:12px;margin-top:8px">
      <svg id="pksvg" viewBox="0 0 620 260" width="100%" style="max-width:620px;display:block;margin:auto">${s}<g id="pklayer"></g></svg></div>
      <div id="pklog" class="muted" style="margin-top:8px;min-height:48px"></div></div>`;
  }
  function sendPackets(){
    const msg=(document.getElementById('pkmsg').value||'JOHO1').slice(0,8), loss=document.getElementById('pkloss').checked;
    const layer=document.getElementById('pklayer'), log=document.getElementById('pklog');
    if(anim) cancelAnimationFrame(anim.raf);
    layer.innerHTML=''; const arrived=[]; const lostIdx = loss ? Math.floor(Math.random()*msg.length) : -1;
    const pk=[...msg].map((ch,i)=>{
      const route=ROUTES[Math.floor(Math.random()*ROUTES.length)].map(k=>NODES[k]);
      const g=document.createElementNS('http://www.w3.org/2000/svg','g');
      g.innerHTML=`<rect x="-15" y="-12" width="30" height="24" rx="5" fill="hsl(${i*360/msg.length},70%,60%)" stroke="#fff"/><text y="4" font-size="11" text-anchor="middle" fill="#fff" font-weight="800">${i+1}:${ch}</text>`;
      layer.appendChild(g);
      return {i,ch,route,g,start:performance.now()+i*350,speed:0.10+Math.random()*0.10,done:false,lost:i===lostIdx,resent:false};
    });
    const lens=r=>{let L=0;for(let k=1;k<r.length;k++)L+=Math.hypot(r[k][0]-r[k-1][0],r[k][1]-r[k-1][1]);return L;};
    const pos=(r,d)=>{for(let k=1;k<r.length;k++){const s=Math.hypot(r[k][0]-r[k-1][0],r[k][1]-r[k-1][1]); if(d<=s){const t=d/s;return [r[k-1][0]+(r[k][0]-r[k-1][0])*t, r[k-1][1]+(r[k][1]-r[k-1][1])*t];} d-=s;} return r[r.length-1];};
    log.innerHTML=`「${msg}」を ${msg.length} 個のパケットに分割して送信中…`;
    const tick=now=>{
      let all=true;
      for(const p of pk){
        if(p.done) continue; all=false;
        const d=Math.max(0,(now-p.start)*p.speed), L=lens(p.route);
        if(p.lost && d>L*0.45){ p.g.innerHTML='<text font-size="22" text-anchor="middle" y="8">💥</text>'; const [x,y]=pos(p.route,L*0.45); p.g.setAttribute('transform',`translate(${x},${y})`);
          p.lost=false; p.resent=true; const g=p.g; setTimeout(()=>g.remove(),700);
          log.innerHTML+=`<br>⚠ パケット${p.i+1}が途中で失われた → 受信側から届いていないことが分かり、<b>TCPが再送</b>する`;
          const g2=document.createElementNS('http://www.w3.org/2000/svg','g'); g2.innerHTML=`<rect x="-15" y="-12" width="30" height="24" rx="5" fill="#495057" stroke="#fff"/><text y="4" font-size="11" text-anchor="middle" fill="#fff" font-weight="800">${p.i+1}:${p.ch}</text>`;
          layer.appendChild(g2); p.g=g2; p.start=now+900; p.route=ROUTES[Math.floor(Math.random()*ROUTES.length)].map(k=>NODES[k]); continue; }
        const [x,y]=pos(p.route,Math.min(d,L)); p.g.setAttribute('transform',`translate(${x},${y})`);
        if(d>=L){ p.done=true; arrived.push(p); p.g.setAttribute('transform',`translate(${470+(arrived.length-1)%5*30},${230-Math.floor((arrived.length-1)/5)*28})`); }
      }
      if(all || pk.every(p=>p.done)){
        log.innerHTML+=`<br>届いた順：${arrived.map(p=>`${p.i+1}:${p.ch}`).join(' → ')}<br>番号順に並べ直す → <b style="font-size:18px">${[...arrived].sort((a,b)=>a.i-b.i).map(p=>p.ch).join('')}</b> ✅`;
        anim=null; return; }
      anim.raf=requestAnimationFrame(tick);
    };
    anim={raf:requestAnimationFrame(tick)};
  }

  // ---------- サブネット計算機 ----------
  const ip2n = s => { const p=s.trim().split('.').map(Number); if(p.length!==4||p.some(v=>!Number.isInteger(v)||v<0||v>255)) return null; return ((p[0]<<24)>>>0)+(p[1]<<16)+(p[2]<<8)+p[3]; };
  const n2ip = n => [24,16,8,0].map(s=>(n>>>s)&255).join('.');
  const n2b = n => [24,16,8,0].map(s=>((n>>>s)&255).toString(2).padStart(8,'0')).join('.');
  function subnetHTML(){
    return `<div class="card"><h3 style="margin-top:0">🧮 サブネット計算機</h3>
      <div class="row"><input id="snip" value="192.168.1.10" style="width:160px;padding:6px 10px;border-radius:8px;border:1px solid var(--line)"> /
      <input id="snp" type="number" min="1" max="30" value="24" style="width:70px;padding:6px 10px;border-radius:8px;border:1px solid var(--line)">
      <span class="muted">比べるIP：</span><input id="snip2" value="192.168.1.200" style="width:160px;padding:6px 10px;border-radius:8px;border:1px solid var(--line)">
      <button class="btn sm" onclick="Net.calcSubnet()">計算</button></div><div id="snout" style="margin-top:10px"></div></div>`;
  }
  function calcSubnet(){
    const ip=ip2n(document.getElementById('snip').value), p=+document.getElementById('snp').value, ip2=ip2n(document.getElementById('snip2').value), out=document.getElementById('snout');
    if(ip===null||!(p>=1&&p<=30)){ out.innerHTML='<span style="color:var(--ng)">IPアドレス（0〜255を4つ）とプレフィックス（1〜30）を正しく入力してください。</span>'; return; }
    const mask=p===0?0:((0xFFFFFFFF<<(32-p))>>>0), net=(ip&mask)>>>0, bc=(net|(~mask>>>0))>>>0;
    const colored = n => { const b=n2b(n); let cnt=0, s=''; for(const ch of b){ if(ch==='.'){s+='.';continue;} s+= cnt<p ? `<b style="color:#3b5bdb">${ch}</b>` : `<span style="color:#e8590c">${ch}</span>`; cnt++; } return s; };
    let same='';
    if(ip2!==null) same = ((ip2&mask)>>>0)===net ? `<b style="color:var(--ok)">✅ ${n2ip(ip2)} は同じネットワークです</b>` : `<b style="color:var(--ng)">❌ ${n2ip(ip2)} は別のネットワークです</b>（ネットワークアドレス ${n2ip((ip2&mask)>>>0)}）`;
    out.innerHTML=`<table class="tbl"><tr><th>IPアドレス（2進）</th><td><code>${colored(ip)}</code><br><small><b style="color:#3b5bdb">青</b>＝ネットワーク部 ${p}ビット、<span style="color:#e8590c">橙</span>＝ホスト部 ${32-p}ビット</small></td></tr>
      <tr><th>サブネットマスク</th><td>${n2ip(mask)}<br><code>${n2b(mask)}</code></td></tr>
      <tr><th>ネットワークアドレス</th><td>${n2ip(net)}（ホスト部がすべて0）</td></tr>
      <tr><th>ブロードキャストアドレス</th><td>${n2ip(bc)}（ホスト部がすべて1）</td></tr>
      <tr><th>割り当てられる範囲</th><td>${n2ip(net+1)} 〜 ${n2ip(bc-1)}</td></tr>
      <tr><th>割り当てられる台数</th><td>2<sup>${32-p}</sup> − 2 ＝ <b>${(2**(32-p)-2).toLocaleString()}台</b></td></tr></table>${same}`;
  }

  // ---------- シーザー暗号 ----------
  function caesarHTML(){
    return `<div class="card"><h3 style="margin-top:0">🔤 シーザー暗号を体験</h3>
      <div class="row"><input id="csin" value="JOHO IS FUN" style="flex:1;min-width:180px;padding:6px 10px;border-radius:8px;border:1px solid var(--line)" oninput="Net.caesar()">
      <span class="muted">鍵（ずらす数）</span><input id="csk" type="range" min="0" max="25" value="3" oninput="Net.caesar()"><b id="cskv">3</b></div>
      <div id="csout" style="font:20px Consolas,monospace;margin:10px 0;letter-spacing:2px"></div>
      <p class="muted">鍵は26通りしかないので、全部試せば（総当たり）すぐに解読できてしまいます。現代の暗号は、鍵の候補が天文学的な数になるように作られています。</p></div>`;
  }
  function caesar(){
    const t=document.getElementById('csin').value.toUpperCase(), k=+document.getElementById('csk').value;
    document.getElementById('cskv').textContent=k;
    document.getElementById('csout').innerHTML='暗号文：<b style="color:#d62828">'+t.replace(/[A-Z]/g,c=>String.fromCharCode((c.charCodeAt(0)-65+k)%26+65))+'</b>';
  }

  function render(){
    const html = `<h1>📡 ネットワーク図解</h1>
      ${packetHTML()}
      <div class="grid2">${stepper('encap','📚 TCP/IPとカプセル化',encapSteps)}${stepper('dns','🔎 DNSによる名前解決',dnsSteps)}</div>
      <h2>🔐 暗号化のしくみ</h2>
      <div class="grid2">${stepper('common','共通鍵暗号方式',commonSteps)}${stepper('public','公開鍵暗号方式',publicSteps)}</div>
      ${stepper('sign','デジタル署名',signSteps)}
      <div class="grid2">${subnetHTML()}${caesarHTML()}</div>`;
    return html;
  }
  function after(){ ['encap','dns','common','public','sign'].forEach(id=>{st[id].i=0; go(id,0);}); calcSubnet(); caesar(); }
  return {render, after, go, sendPackets, calcSubnet, caesar};
})();
