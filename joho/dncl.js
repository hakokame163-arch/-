// 共通テスト用プログラム表記（DNCL）の簡易インタプリタ
// DNCLをJavaScriptのジェネレータ関数に変換し、1行ずつ実行できるようにする
const DNCL = (() => {
  const FUNCS = {'要素数':'__len', '整数':'__int', '乱数':'__rand', '二進':'__bin', '絶対値':'Math.abs', '切り捨て':'__int'};
  const TOKEN = /\s+|"[^"]*"|「[^」]*」|\d+(?:\.\d+)?|[A-Za-z_\u3040-\u30ff\u3400-\u9fff][\w\u3040-\u30ff\u3400-\u9fff]*|\*\*|==|!=|>=|<=|≠|≦|≧|≤|≥|[-+*/%÷×<>()[\],]|./gu;

  class DnclError extends Error { constructor(msg, line){ super(msg); this.line = line; } }

  function norm(s){
    return s.replace(/　/g,' ').replace(/[（]/g,'(').replace(/[）]/g,')').replace(/[［]/g,'[').replace(/[］]/g,']')
      .replace(/[，]/g,',').replace(/[＝]/g,'=').replace(/[＋]/g,'+').replace(/[－−]/g,'-').replace(/[＊]/g,'*')
      .replace(/[＜]/g,'<').replace(/[＞]/g,'>').replace(/[％]/g,'%').replace(/[：]/g,':')
      .replace(/[０-９]/g, c => String.fromCharCode(c.charCodeAt(0)-0xFEE0));
  }

  // 式の変換（再帰下降パーサで DNCL の式 → JavaScript の式）
  function lex(expr, line){
    const toks=[]; let m; TOKEN.lastIndex=0;
    while((m = TOKEN.exec(expr))){
      const t=m[0]; if(/^\s+$/.test(t)) continue;
      let type='op';
      if(t[0]==='"'||t[0]==='「') type='str';
      else if(/^\d/.test(t)) type='num';
      else if(/^[A-Za-z_\u3040-\u30ff\u3400-\u9fff]/u.test(t)) type='id';
      else if(!/^(\*\*|==|!=|>=|<=|≠|≦|≧|≤|≥|[-+*/%÷×<>()[\],])$/.test(t)) throw new DnclError(`「${t}」の意味が分かりません`, line);
      toks.push({v:t,type});
    }
    return toks;
  }
  function parser(expr, line, lv){
    const toks=lex(expr,line); let p=0;
    const err = () => { throw new DnclError(`式「${expr.trim()}」の書き方が正しくありません`, line); };
    const peek = () => toks[p] ? toks[p].v : null;
    const eat = v => { if(peek()!==v) err(); p++; };
    const CMP = {'==':'===','!=':'!==','≠':'!==','>':'>','<':'<','>=':'>=','<=':'<=','≧':'>=','≦':'<=','≥':'>=','≤':'<='};
    function or(){ let l=and(); while(peek()==='or'){p++; l=`(${l}||${and()})`;} return l; }
    function and(){ let l=not(); while(peek()==='and'){p++; l=`(${l}&&${not()})`;} return l; }
    function not(){ if(peek()==='not'){p++; return `(!${not()})`;} return cmp(); }
    function cmp(){ let l=add(); while(CMP[peek()]){ const o=CMP[toks[p++].v]; l=`(${l}${o}${add()})`; } return l; }
    function add(){ let l=mul(); while(peek()==='+'||peek()==='-'){ const o=toks[p++].v; l=`(${l}${o}${mul()})`; } return l; }
    function mul(){ let l=unary();
      while(['*','/','%','÷','×'].includes(peek())){ const o=toks[p++].v, r=unary();
        l = o==='÷' ? `__idiv(${l},${r})` : `(${l}${o==='×'?'*':o}${r})`; }
      return l; }
    function unary(){ if(peek()==='-'){p++; return `(-${unary()})`;} if(peek()==='+'){p++; return unary();} return pow(); }
    function pow(){ const b=post(); if(peek()==='**'){p++; return `(${b}**${unary()})`;} return b; }
    function post(){ let e=prim(); while(peek()==='['){ p++; const i=or(); eat(']'); e = (lv && p===toks.length) ? `${e}[__idx(${e},${i})]` : `__at(${e},${i})`; } return e; }
    function list(end){ const a=[]; if(peek()===end){p++; return a;} a.push(or()); while(peek()===','){p++; a.push(or());} eat(end); return a; }
    function prim(){
      const t=toks[p++]; if(!t) err();
      if(t.type==='num') return t.v;
      if(t.type==='str') return JSON.stringify(t.v.slice(1,-1));
      if(t.v==='(') { const e=or(); eat(')'); return `(${e})`; }
      if(t.v==='[') return `[${list(']').join(',')}]`;
      if(t.type==='id'){
        if(t.v==='true'||t.v==='false') return t.v;
        if(['and','or','not'].includes(t.v)) err();
        if(peek()==='('){
          if(!FUNCS[t.v]) throw new DnclError(`関数「${t.v}」はこのアプリでは使えません`, line);
          p++; return `${FUNCS[t.v]}(${list(')').join(',')})`;
        }
        return `V[${JSON.stringify(t.v)}]`;
      }
      err();
    }
    return {
      expr(){ const e=or(); if(p<toks.length) err(); return e; },
      list(){ if(!toks.length) return []; const a=[or()]; while(peek()===','){p++; a.push(or());} if(p<toks.length) err(); return a; }
    };
  }
  const tx = (expr, line) => parser(expr, line).expr();
  const txL = (expr, line) => parser(expr, line, true).expr();
  const txList = (expr, line) => parser(expr, line).list().join(',');

  function splitTop(s, sep){
    const parts=[]; let d=0, q=false, cur='';
    for(const c of s){
      if(c==='"') q=!q;
      if(!q){ if('([「'.includes(c)) d++; else if(')]」'.includes(c)) d--; }
      if(c===sep && d===0 && !q){ parts.push(cur); cur=''; } else cur+=c;
    }
    parts.push(cur); return parts;
  }
  function findAssign(s){
    let d=0,q=false;
    for(let i=0;i<s.length;i++){ const c=s[i];
      if(c==='"') q=!q; if(q) continue;
      if('(['.includes(c)) d++; else if(')]'.includes(c)) d--;
      if(c==='=' && d===0 && !'=!<>'.includes(s[i-1]||'') && s[i+1]!=='=') return i; }
    return -1;
  }
  function stripComment(s){ let q=false; for(let i=0;i<s.length;i++){ if(s[i]==='"') q=!q; if(s[i]==='#' && !q) return s.slice(0,i); } return s; }

  function compile(src){
    const lines = src.replace(/\r/g,'').split('\n');
    const js=[]; const stack=[];
    const close = (ln) => { const b=stack.pop(); if(b.type==='do') throw new DnclError('「繰り返す:」に対応する「を, 〜 になるまで実行する」がありません', b.line); js.push('}'); };
    lines.forEach((raw, idx) => {
      const L = idx+1;
      let s = norm(stripComment(raw));
      if(!s.trim()) return;
      const m = s.match(/^[ \t|｜⎿└]*/)[0];
      const indent = [...m].reduce((a,c)=>a+(c==='\t'?4:1),0);
      s = s.slice(m.length).trim().replace(/:$/,'').trim();
      let mm;
      const isElse = /^そうでなくもし|^そうでなければ$/.test(s);
      const isDoEnd = /^を\s*[,、]?\s*.+になるまで実行する$/.test(s);
      if(isElse || isDoEnd){
        while(stack.length && stack[stack.length-1].indent > indent) close(L);
        const top = stack[stack.length-1];
        if(!top || top.indent!==indent) throw new DnclError(isElse ? '「そうでなければ」に対応する「もし」が見つかりません（字下げを確認）' : '「〜になるまで実行する」に対応する「繰り返す:」がありません', L);
        if(isElse && (top.type!=='if' || top.hasElse)) throw new DnclError('「そうでなければ」の位置が正しくありません', L);
        if(s==='そうでなければ') top.hasElse = true;
        if(isDoEnd && top.type!=='do') throw new DnclError('「〜になるまで実行する」の位置が正しくありません', L);
      } else {
        while(stack.length && stack[stack.length-1].indent >= indent) close(L);
      }
      if((mm = s.match(/^もし\s*(.+?)\s*ならば$/))){
        js.push(`yield ${L}; if(${tx(mm[1],L)}){`); stack.push({indent,type:'if',line:L});
      } else if((mm = s.match(/^そうでなくもし\s*(.+?)\s*ならば$/))){
        js.push(`} else if(${tx(mm[1],L)}){`);
      } else if(s==='そうでなければ'){
        js.push('} else {');
      } else if((mm = s.match(/^(.+?)\s*を\s*(.+?)\s*から\s*(.+?)\s*まで\s*(.+?)\s*ずつ(増やし|減らし)ながら(?:繰り返す|くりかえす)$/))){
        const v=txL(mm[1],L), a=tx(mm[2],L), b=tx(mm[3],L), c=tx(mm[4],L), up=mm[5]==='増やし';
        js.push(`for(${v}=(${a}); ((yield ${L}), ${v}${up?'<=':'>='}(${b})); ${v}${up?'+=':'-='}(${c})){`);
        stack.push({indent,type:'for',line:L});
      } else if((mm = s.match(/^(.+?)\s*の間(?:繰り返す|くりかえす)$/))){
        js.push(`while(((yield ${L}), (${tx(mm[1],L)}))){`); stack.push({indent,type:'while',line:L});
      } else if(s==='繰り返す' || s==='くりかえす'){
        js.push(`do {`); stack.push({indent,type:'do',line:L});
      } else if(isDoEnd){
        mm = s.match(/^を\s*[,、]?\s*(.+?)\s*になるまで実行する$/);
        stack.pop(); js.push(`yield ${L}; } while(!(${tx(mm[1],L)}));`);
      } else if((mm = s.match(/^表示する\s*\((.*)\)$/))){
        js.push(`yield ${L}; __out([${txList(mm[1],L)}]);`);
      } else if((mm = s.match(/^(.+?)\s*を\s*(.+?)\s*(増やす|減らす)$/))){
        js.push(`yield ${L}; ${txL(mm[1],L)} ${mm[3]==='増やす'?'+=':'-='} (${tx(mm[2],L)});`);
      } else if((mm = s.match(/^(.+?)\s*のすべての(?:値|要素)を\s*(.+?)\s*にする$/))){
        const t=txL(mm[1],L); js.push(`yield ${L}; ${t} = ${t}.map(()=>(${tx(mm[2],L)}));`);
      } else {
        const parts = splitTop(s, ',');
        const stmts = parts.map(p => {
          const k = findAssign(p);
          if(k<0) throw new DnclError(`この行の意味が分かりません：「${s}」`, L);
          const lhs = p.slice(0,k).trim(), rhs = p.slice(k+1).trim();
          if(!/^[A-Za-z_\u3040-\u30ff\u3400-\u9fff][\w\u3040-\u30ff\u3400-\u9fff]*(\s*\[.+\])*$/u.test(lhs)) throw new DnclError(`「${lhs}」には代入できません`, L);
          if(!rhs) throw new DnclError('代入する値がありません', L);
          return `${txL(lhs,L)} = ${tx(rhs,L)};`;
        });
        js.push(`yield ${L}; ${stmts.join(' ')}`);
      }
    });
    while(stack.length) close(lines.length);
    const body = js.join('\n');
    let factory;
    try { factory = new Function('V','__out','__len','__int','__rand','__bin','__idiv','__at','__idx', '"use strict"; return function*(){\n'+body+'\n};'); }
    catch(e){ throw new DnclError('プログラムの構造が正しくありません（字下げを確認してください）', 0); }
    return factory;
  }

  function fmt(v){
    if(Array.isArray(v)) return '[' + v.map(fmt).join(', ') + ']';
    if(typeof v === 'number') return Number.isInteger(v) ? String(v) : String(parseFloat(v.toPrecision(12)));
    if(typeof v === 'boolean') return v ? 'true' : 'false';
    return String(v);
  }

  // 実行器を作る
  function create(src){
    const factory = compile(src);
    const raw = {}; const output = [];
    const V = new Proxy(raw, {
      get(t,k){ if(typeof k!=='string') return t[k]; if(!(k in t)) throw new Error(`変数「${k}」に値が入っていません`); return t[k]; },
      set(t,k,v){ t[k]=v; return true; }
    });
    const chk = (a) => { if(!Array.isArray(a) && typeof a!=='string') throw new Error('要素数() には配列を指定してください'); return a.length; };
    const idiv = (a,b) => { if(b===0) throw new Error('0で割ることはできません'); return Math.floor(a/b); };
    const bin = (n) => (n>>>0).toString(2);
    const at = (a,i) => { if(!Array.isArray(a) && typeof a!=='string') throw new Error('配列ではないものに [ ] を使っています');
      if(!Number.isInteger(i) || i<0 || i>=a.length) throw new Error(`添字 ${fmt(i)} は範囲外です（要素数は ${a.length}、添字は 0〜${a.length-1}）`); return a[i]; };
    const idx = (a,i) => { if(!Array.isArray(a)) throw new Error('配列ではないものに [ ] を使っています');
      if(!Number.isInteger(i) || i<0) throw new Error(`添字 ${fmt(i)} は使えません`); return i; };
    const gen = factory(V, a => output.push(a.map(fmt).join('')), chk, Math.floor, Math.random, bin, idiv, at, idx)();
    return {
      raw, output, line:0, done:false, steps:0,
      step(){
        if(this.done) return false;
        let r;
        try { r = gen.next(); }
        catch(e){ this.done=true; throw new DnclError(e.message.includes('undefined') ? '配列の範囲外を参照したか、値のない変数を使いました' : e.message, this.line); }
        this.steps++;
        if(r.done){ this.done=true; this.line=0; return false; }
        this.line = r.value; return true;
      },
      snapshot(){ const o={}; for(const k of Object.keys(raw)) o[k]=fmt(raw[k]); return o; }
    };
  }
  return {create, fmt, DnclError};
})();

const DNCL_SAMPLES = [
{name:'合計と平均', code:`Data = [72, 85, 64, 90, 58]
goukei = 0
i を 0 から 要素数(Data) - 1 まで 1 ずつ増やしながら繰り返す:
    goukei = goukei + Data[i]
heikin = goukei / 要素数(Data)
表示する("合計:", goukei, " 平均:", heikin)`},
{name:'最大値を探す', code:`Data = [34, 71, 12, 88, 45, 60]
saidai = Data[0]
i を 1 から 要素数(Data) - 1 まで 1 ずつ増やしながら繰り返す:
    もし Data[i] > saidai ならば:
        saidai = Data[i]
表示する("最大値は", saidai)`},
{name:'線形探索', code:`Data = [15, 3, 42, 8, 27, 19]
atai = 27
basho = -1
i = 0
i < 要素数(Data) and basho == -1 の間繰り返す:
    もし Data[i] == atai ならば:
        basho = i
    i を 1 増やす
もし basho == -1 ならば:
    表示する(atai, "は見つかりません")
そうでなければ:
    表示する(atai, "は", basho, "番目にあります")`},
{name:'二分探索', code:KYOTE.find(k=>k.id==='k4').full},
{name:'バブルソート', code:`Data = [5, 3, 8, 1, 4]
n = 要素数(Data)
i を 0 から n - 2 まで 1 ずつ増やしながら繰り返す:
    j を 0 から n - 2 - i まで 1 ずつ増やしながら繰り返す:
        もし Data[j] > Data[j + 1] ならば:
            tmp = Data[j]
            Data[j] = Data[j + 1]
            Data[j + 1] = tmp
表示する(Data)`},
{name:'選択ソート', code:`Data = [29, 10, 14, 37, 13]
n = 要素数(Data)
i を 0 から n - 2 まで 1 ずつ増やしながら繰り返す:
    saisho = i
    j を i + 1 から n - 1 まで 1 ずつ増やしながら繰り返す:
        もし Data[j] < Data[saisho] ならば:
            saisho = j
    tmp = Data[i]
    Data[i] = Data[saisho]
    Data[saisho] = tmp
表示する(Data)`},
{name:'10進数→2進数', code:`x = 13
kekka = ""
x > 0 の間繰り返す:
    kekka = (x % 2) + kekka
    x = x ÷ 2
表示する("2進数:", kekka)`},
{name:'素数を列挙', code:`n を 2 から 30 まで 1 ずつ増やしながら繰り返す:
    sosu = 1
    k = 2
    k * k <= n and sosu == 1 の間繰り返す:
        もし n % k == 0 ならば:
            sosu = 0
        k を 1 増やす
    もし sosu == 1 ならば:
        表示する(n)`},
{name:'おつりの硬貨', code:KYOTE.find(k=>k.id==='k3').full},
{name:'投票の集計', code:KYOTE.find(k=>k.id==='k9').full},
{name:'モンテカルロ法', code:`kaisu = 1000
naka = 0
i を 1 から kaisu まで 1 ずつ増やしながら繰り返す:
    x = 乱数()
    y = 乱数()
    もし x * x + y * y <= 1 ならば:
        naka = naka + 1
表示する("円周率の近似値:", 4 * naka / kaisu)`},
{name:'サイコロ（後判定）', code:`kaisu = 0
繰り返す:
    me = 整数(乱数() * 6) + 1
    kaisu を 1 増やす
    表示する(kaisu, "回目:", me)
を, me == 6 になるまで実行する
表示する("6が出るまで", kaisu, "回")`}
];
