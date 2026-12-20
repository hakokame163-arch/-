// SVGグラフ部品（散布図・箱ひげ図・ヒストグラム）と統計関数
const Charts = (() => {
  const esc = s => String(s).replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
  function ticks(min, max, step){ const t=[]; for(let v=min; v<=max+1e-9; v+=step) t.push(+v.toFixed(6)); return t; }

  function scatter(pts, o = {}){
    const W=o.w||420, H=o.h||320, L=52, R=14, T=14, B=44;
    const xs=ticks(o.xmin,o.xmax,o.xstep), ys=ticks(o.ymin,o.ymax,o.ystep);
    const X=v=>L+(v-o.xmin)/(o.xmax-o.xmin)*(W-L-R), Y=v=>H-B-(v-o.ymin)/(o.ymax-o.ymin)*(H-T-B);
    let s=`<svg viewBox="0 0 ${W} ${H}" width="100%" style="max-width:${W}px" role="img" aria-label="${esc(o.title||'散布図')}">`;
    xs.forEach(v=>{s+=`<line x1="${X(v)}" y1="${T}" x2="${X(v)}" y2="${H-B}" stroke="#e5e8ef"/><text x="${X(v)}" y="${H-B+16}" font-size="11" text-anchor="middle" fill="#555">${v}</text>`});
    ys.forEach(v=>{s+=`<line x1="${L}" y1="${Y(v)}" x2="${W-R}" y2="${Y(v)}" stroke="#e5e8ef"/><text x="${L-6}" y="${Y(v)+4}" font-size="11" text-anchor="end" fill="#555">${v}</text>`});
    s+=`<line x1="${L}" y1="${H-B}" x2="${W-R}" y2="${H-B}" stroke="#333"/><line x1="${L}" y1="${T}" x2="${L}" y2="${H-B}" stroke="#333"/>`;
    if(o.line){ const [a,b]=o.line; const x1=o.xmin,x2=o.xmax; s+=`<line x1="${X(x1)}" y1="${Y(a*x1+b)}" x2="${X(x2)}" y2="${Y(a*x2+b)}" stroke="#e8590c" stroke-width="2" stroke-dasharray="6 4"/>`; }
    pts.forEach(p=>{s+=`<circle cx="${X(p[0])}" cy="${Y(p[1])}" r="4.5" fill="${o.color||'#3b5bdb'}" fill-opacity=".75" stroke="#fff"/>`});
    s+=`<text x="${(L+W-R)/2}" y="${H-8}" font-size="12" text-anchor="middle" fill="#222">${esc(o.xl||'')}</text>`;
    s+=`<text x="14" y="${(T+H-B)/2}" font-size="12" text-anchor="middle" fill="#222" transform="rotate(-90 14 ${(T+H-B)/2})">${esc(o.yl||'')}</text>`;
    return s+'</svg>';
  }

  // rows: [{label, f:[min,q1,med,q3,max], mean}]
  function boxes(rows, o = {}){
    const W=o.w||460, rowH=46, T=10, B=36, L=o.labelW||70, R=16, H=T+B+rows.length*rowH;
    const X=v=>L+(v-o.min)/(o.max-o.min)*(W-L-R);
    let s=`<svg viewBox="0 0 ${W} ${H}" width="100%" style="max-width:${W}px" role="img" aria-label="箱ひげ図">`;
    ticks(o.min,o.max,o.step).forEach(v=>{s+=`<line x1="${X(v)}" y1="${T}" x2="${X(v)}" y2="${H-B}" stroke="#e5e8ef"/><text x="${X(v)}" y="${H-B+16}" font-size="11" text-anchor="middle" fill="#555">${v}</text>`});
    rows.forEach((r,i)=>{
      const cy=T+i*rowH+rowH/2, [mn,q1,md,q3,mx]=r.f, h=14;
      s+=`<text x="${L-8}" y="${cy+4}" font-size="12" text-anchor="end" fill="#222">${esc(r.label)}</text>`;
      s+=`<line x1="${X(mn)}" y1="${cy}" x2="${X(q1)}" y2="${cy}" stroke="#333"/><line x1="${X(q3)}" y1="${cy}" x2="${X(mx)}" y2="${cy}" stroke="#333"/>`;
      s+=`<line x1="${X(mn)}" y1="${cy-8}" x2="${X(mn)}" y2="${cy+8}" stroke="#333"/><line x1="${X(mx)}" y1="${cy-8}" x2="${X(mx)}" y2="${cy+8}" stroke="#333"/>`;
      s+=`<rect x="${X(q1)}" y="${cy-h}" width="${X(q3)-X(q1)}" height="${2*h}" fill="#dbe4ff" stroke="#333"/>`;
      s+=`<line x1="${X(md)}" y1="${cy-h}" x2="${X(md)}" y2="${cy+h}" stroke="#d6336c" stroke-width="2.5"/>`;
      if(r.mean!=null) s+=`<text x="${X(r.mean)}" y="${cy+5}" font-size="15" text-anchor="middle" fill="#222">+</text>`;
    });
    s+=`<line x1="${L}" y1="${H-B}" x2="${W-R}" y2="${H-B}" stroke="#333"/>`;
    if(o.xl) s+=`<text x="${(L+W-R)/2}" y="${H-4}" font-size="12" text-anchor="middle">${esc(o.xl)}</text>`;
    return s+'</svg>';
  }

  // bins: [{label, n}]
  function hist(bins, o = {}){
    const W=o.w||420, H=o.h||240, L=40, R=10, T=10, B=40, mx=o.ymax||Math.max(...bins.map(b=>b.n));
    const bw=(W-L-R)/bins.length, Y=v=>H-B-v/mx*(H-T-B);
    let s=`<svg viewBox="0 0 ${W} ${H}" width="100%" style="max-width:${W}px" role="img" aria-label="ヒストグラム">`;
    for(let v=0; v<=mx; v+=(o.ystep||1)) s+=`<line x1="${L}" y1="${Y(v)}" x2="${W-R}" y2="${Y(v)}" stroke="#e5e8ef"/><text x="${L-5}" y="${Y(v)+4}" font-size="11" text-anchor="end" fill="#555">${v}</text>`;
    bins.forEach((b,i)=>{ s+=`<rect x="${L+i*bw}" y="${Y(b.n)}" width="${bw}" height="${H-B-Y(b.n)}" fill="#91a7ff" stroke="#fff"/><text x="${L+i*bw+bw/2}" y="${H-B+15}" font-size="10" text-anchor="middle" fill="#555">${esc(b.label)}</text>`; });
    s+=`<line x1="${L}" y1="${H-B}" x2="${W-R}" y2="${H-B}" stroke="#333"/>`;
    if(o.xl) s+=`<text x="${(L+W-R)/2}" y="${H-5}" font-size="12" text-anchor="middle">${esc(o.xl)}</text>`;
    return s+'</svg>';
  }

  // 統計（高校の定義：四分位数は中央値で前後半に分け、奇数個のときは中央値を除く）
  const sorted = a => [...a].sort((x,y)=>x-y);
  function median(a){ const s=sorted(a), n=s.length; return n%2 ? s[(n-1)/2] : (s[n/2-1]+s[n/2])/2; }
  function five(a){ const s=sorted(a), n=s.length, h=Math.floor(n/2);
    const lo=s.slice(0,h), hi=s.slice(n%2?h+1:h);
    return [s[0], median(lo), median(s), median(hi), s[n-1]]; }
  const mean = a => a.reduce((x,y)=>x+y,0)/a.length;
  const variance = a => { const m=mean(a); return mean(a.map(v=>(v-m)**2)); };
  function corr(p){ const xs=p.map(q=>q[0]), ys=p.map(q=>q[1]), mx=mean(xs), my=mean(ys);
    let sxy=0,sxx=0,syy=0; p.forEach(([x,y])=>{sxy+=(x-mx)*(y-my);sxx+=(x-mx)**2;syy+=(y-my)**2;});
    return sxy/Math.sqrt(sxx*syy); }
  return {scatter, boxes, hist, median, five, mean, variance, corr, esc};
})();
