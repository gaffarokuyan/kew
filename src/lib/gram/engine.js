/* eslint-disable */
/* Quling cümle motoru (web demosuyla aynı kaynak; Kotlin sürümü de aynı testten geçmeli): geçmiş zaman (past simple). Cümle üretir, yazılanı değerlendirir, yanlışın nedenini Türkçe söyler. */
export const QE = (() => {
  const IRR = {go:'went',buy:'bought',see:'saw',eat:'ate',drink:'drank',give:'gave',make:'made',get:'got',forget:'forgot',take:'took',come:'came',have:'had',do:'did',say:'said',tell:'told',meet:'met',leave:'left',find:'found',sleep:'slept',write:'wrote',run:'ran',sit:'sat',stand:'stood',speak:'spoke',think:'thought',know:'knew',feel:'felt',hear:'heard',lose:'lost',win:'won',pay:'paid',send:'sent',spend:'spent',bring:'brought',teach:'taught',catch:'caught',wake:'woke',wear:'wore',drive:'drove',ride:'rode',fly:'flew',swim:'swam',sing:'sang',begin:'began',break:'broke',choose:'chose',fall:'fell',grow:'grew',build:'built',sell:'sold',keep:'kept',learn:'learnt',understand:'understood',read:'read',put:'put',cut:'cut'};
  const REG = ['finish','call','watch','stay','study','cook','visit','play','work','stop','want','like','love','talk','walk','clean','help','start','listen','look','wash','open','close','arrive','travel','dance','ask','answer','live','enjoy','relax','rest','shop','chat','plant','decide','use','need','try','miss','laugh','cry','paint','order','wait','move','learn'];
  const ed = b => /e$/.test(b) ? b+'d' : /[^aeiou]y$/.test(b) ? b.slice(0,-1)+'ied' : /^(stop|shop|chat)$/.test(b) ? b+b.slice(-1)+'ed' : b+'ed';
  const PAST = {...IRR}; for (const b of REG) if (!PAST[b]) PAST[b] = ed(b);
  const BASE = {}; for (const b in PAST) BASE[PAST[b]] = b; BASE.learned = 'learn';
  const FALSEREG = {}; for (const b in IRR) for (const f of [ed(b), b+'ed', b+b.slice(-1)+'ed']) if (f !== IRR[b] && f !== 'learned') FALSEREG[f] = b;
  const isPast = w => w in BASE && BASE[w] !== w;
  const third = {goes:'go',does:'do',has:'have',buys:'buy',eats:'eat',sees:'see',watches:'watch',plays:'play'};
  const clean = s => s.toLowerCase().replace(/[’‘`´]/g,"'").replace(/\b(did|do|does|was|were|is|are)n't\b/g,'$1 not').replace(/\bdidnt\b/g,'did not').replace(/\bdont\b/g,'do not').replace(/\b(i)'m\b/g,'i am').replace(/\b(he|she|it|that|there|what|where)'s\b/g,'$1 is').replace(/\b(you|we|they)'re\b/g,'$1 are').replace(/\b(i|you|we|they)'ve\b/g,'$1 have').replace(/\b(has|have)n't\b/g,'$1 not').replace(/\btelevision\b/g,'tv').replace(/\bcannot\b/g,'can not').replace(/[^a-z0-9' ]+/g,' ').replace(/\b([2-9]|10)\b/g,d=>['two','three','four','five','six','seven','eight','nine','ten'][d-2]).replace(/\s+/g,' ').trim();
  const words = s => clean(s).split(' ').filter(Boolean);
  const near = (a,b) => { if (Math.abs(a.length-b.length)>1) return false; let p=[...Array(b.length+1).keys()]; for (let i=1;i<=a.length;i++){ const q=[i]; for (let j=1;j<=b.length;j++) q[j]=Math.min(p[j]+1,q[j-1]+1,p[j-1]+(a[i-1]!==b[j-1])); p=q; } if (p[b.length]===1) return true; const s=x=>[...x].sort().join(''); return a.length===b.length && s(a)===s(b); };
  const suf = (x,y) => { const [l,k]=x.length>y.length?[x,y]:[y,x]; return l===k+'s'||l===k+'es'||l===k+'d'||l===k+'ed'; };
  const known = w => w in PAST || w in BASE || w in third || w in FALSEREG;
  const T = {
    base:(p,b)=>`<b>did</b> zaten geçmişi gösteriyor. Fiil yalın kalır: <b>${p} → ${b}</b>.`,
    past:(b,p)=>`Geçmişi gösteren bir şey yok. Olumlu cümlede fiil değişir: <b>${b} → ${p}</b>.`,
    irr:(f,p)=>`Bu fiil düzensiz, -ed almaz: <b>${f} → ${p}</b>.`,
    was:'<b>was / were</b> burada fazla. Geçmişi fiilin kendisi gösterir.',
    neg:'Cümle olumsuz olmalı: fiilin önüne <b>did not (didn’t)</b> gelir.',
    ask:'Soru <b>Did</b> ile başlar ya da soru sözcüğünden hemen sonra <b>did</b> gelir.',
    noDid:'Burada <b>did</b> gerekmiyor, cümle olumlu.',
    order:'Kelimeler doğru, sıraları değil.'
  };
  /* Yanlış cevabın ilk ve en öğretici nedenini bulur. */
  function why(ans, target) {
    const a = words(ans), t = words(target), has = (l,w) => l.includes(w);
    if (!a.length) return {tag:'bos', msg:'Önce cevabını yaz.'};
    for (let i=0;i<a.length;i++) if (a[i] in FALSEREG) return {tag:'past', at:i, msg:T.irr(a[i], IRR[FALSEREG[a[i]]])};
    const d = a.indexOf('did');
    if (d>=0 && has(t,'did')) for (let i=d+1;i<a.length;i++) if (isPast(a[i]) && !has(t,a[i])) return {tag:'base', at:i, msg:T.base(a[i], BASE[a[i]])};
    if ((has(a,'was')||has(a,'were')) && !has(t,'was') && !has(t,'were')) return {tag:'past', at:a.findIndex(w=>/^w(as|ere)$/.test(w)), msg:T.was};
    if (has(t,'did') && !has(a,'did')) return {tag:has(t,'not')?'neg':'ask', msg:has(t,'not')?T.neg:T.ask};
    if (has(t,'not') && !has(a,'not')) return {tag:'neg', msg:T.neg};
    if (!has(t,'did') && has(a,'did')) return {tag:'past', at:d, msg:T.noDid};
    for (const w of t) if (isPast(w) && !has(a,w)) { const b=BASE[w], i=a.findIndex(x=>x===b||third[x]===b); if (i>=0) return {tag:'past', at:i, msg:T.past(b,w)}; }
    const sa=[...a].sort().join(' '), st=[...t].sort().join(' ');
    if (sa===st) return {tag:has(t,'did')&&!has(t,'not')?'ask':'sira', msg:has(t,'did')&&!has(t,'not')?T.order+' '+T.ask:T.order};
    const miss=t.filter(w=>!has(a,w)), extra=a.filter(w=>!has(t,w));
    if (miss.length===1 && !extra.length) return {tag:'kelime', msg:`Bir kelime eksik: <b>${miss[0]}</b>.`};
    if (extra.length===1 && !miss.length) return {tag:'kelime', at:a.indexOf(extra[0]), msg:`<b>${extra[0]}</b> burada fazla.`};
    if (miss.length===1 && extra.length===1 && suf(miss[0],extra[0])) return {tag:'kelime', at:a.indexOf(extra[0]), msg:miss[0].length>extra[0].length?`Sonuna ek gerekiyor: <b>${extra[0]} → ${miss[0]}</b>.`:`Burada ek yok: <b>${extra[0]} → ${miss[0]}</b>.`};
    if (miss.length===1 && extra.length===1) return {tag:'kelime', at:a.indexOf(extra[0]), msg:`<b>${extra[0]}</b> yerine başka bir kelime gerekiyor.`};
    return {tag:'kelime', msg:'Henüz olmadı. Cümleyi parça parça düşün: kim, ne yaptı, neyi, ne zaman?'};
  }
  /* ok: doğru mu, note: kabul ama uyarı var */
  function grade(ans, accepted) {
    const a = words(ans);
    for (const t of accepted) if (words(t).join(' ')===a.join(' ')) return {ok:true};
    for (const t of accepted) { const w=words(t); if (w.length!==a.length) continue;
      const diff=w.map((x,i)=>[x,a[i]]).filter(([x,y])=>x!==y);
      if (diff.length===1 && diff[0][0].length>3 && !known(diff[0][1]) && !suf(...diff[0]) && near(diff[0][1],diff[0][0])) return {ok:true, note:`Kabul, ama yazımı <b>${diff[0][0]}</b> olmalı.`}; }
    const score = t => words(t).filter(w=>a.includes(w)).length - Math.abs(words(t).length-a.length)*.2;
    return {ok:false, ...why(ans, [...accepted].sort((x,y)=>score(y)-score(x))[0])};
  }
  /* --- cümle üretimi --- */
  const WHO = [['I','','m'],['You','','n'],['He','O (erkek)',''],['She','O (kadın)',''],['We','','k'],['They','Onlar','lEr']];
  const DO = [
    ['go','to the market','pazara','gitti','gitmedi'],['go','to school','okula','gitti','gitmedi'],['go','home','eve','gitti','gitmedi'],
    ['buy','bread','ekmek','aldı','almadı'],['buy','a book','bir kitap','aldı','almadı'],['eat','fish','balık','yedi','yemedi'],['eat','two eggs','iki yumurta','yedi','yemedi'],
    ['see','Leo','Leo’yu','gördü','görmedi'],['watch','a film','bir film','izledi','izlemedi'],['drink','coffee','kahve','içti','içmedi'],['make','tea','çay','yaptı','yapmadı'],
    ['cook','dinner','akşam yemeği','pişirdi','pişirmedi'],['stay','at home','evde','kaldı','kalmadı'],['call','Emma','Emma’yı','aradı','aramadı'],['forget','the password','şifreyi','unuttu','unutmadı'],['meet','Tom','Tom’la','buluştu','buluşmadı'],
    ['visit','my aunt','teyzemi','ziyaret etti','ziyaret etmedi'],['play','football','futbol','oynadı','oynamadı'],['clean','the house','evi','temizledi','temizlemedi'],['finish','the book','kitabı','bitirdi','bitirmedi'],['wash','the car','arabayı','yıkadı','yıkamadı'],['walk','to school','okula','yürüdü','yürümedi']];
  const WHEN = [['yesterday','dün'],['last night','dün gece'],['on Sunday','pazar günü']];
  const vow = w => [...w].reverse().find(c=>'aıoueiöü'.includes(c));
  const trEnd = (root,e) => e==='lEr' ? root+('aıou'.includes(vow(root))?'lar':'ler') : root+e;
  const mi = w => ({a:'mı',ı:'mı',o:'mu',u:'mu',e:'mi',i:'mi',ö:'mü',ü:'mü'})[vow(w)];
  const Up = s => (s[0]==='i'?'İ':s[0].toUpperCase())+s.slice(1);
  function make(w,d,n,kind) {
    const [en,trWho,end]=WHO[w],[b,obj,trO,yes,no]=DO[d],[tEn,tTr]=WHEN[n], mid = en==='I'?'I':en.toLowerCase(), p=PAST[b];
    const root=trEnd(kind==='-'?no:yes,end), tr=Up([trWho,tTr,trO,kind==='?'?root+' '+mi(root)+'?':root+'.'].filter(Boolean).join(' '));
    const core = kind==='+'?`${p} ${obj}`:kind==='-'?`did not ${b} ${obj}`:'';
    const acc = kind==='?' ? [`Did ${mid} ${b} ${obj} ${tEn}?`] : [`${en} ${core} ${tEn}.`,`${Up(tEn)} ${mid} ${core}.`];
    return {tr, acc, kind, b, p, o:obj, w:tEn, show: acc[0].replace('did not','didn’t')};
  }
  function random(kind, rnd=Math.random, used=new Set(), allow=null) { for(let k=0;k<400;k++){ const r=n=>Math.floor(rnd()*n), w=r(6), d=r(DO.length), n=r(3), key=[w,d,kind].join(); if(allow&&!allow.includes(DO[d][0])) continue; if(used.has(key)||[...used].some(u=>u.split(',')[1]==d)) continue; used.add(key); return make(w,d,n,kind); } return make(0,allow?DO.findIndex(x=>allow.includes(x[0])):0,0,kind); }
  /* --- serbest yazı --- */
  function free(text) {
    return text.split(/(?<=[.!?])\s+|\n+/).map(s=>s.trim()).filter(Boolean).map(s=>{
      const a=words(s), bad=msg=>({s,ok:false,msg});
      if (a.length<3) return bad('Biraz daha uzun yaz: kim, ne yaptı, nerede?');
      for (const w of a) if (w in FALSEREG) return bad(T.irr(w,IRR[FALSEREG[w]]));
      const d=a.indexOf('did'), end=(k)=>{const j=a.findIndex((w,i)=>i>k&&/^(and|but|then|because|so)$/.test(w));return j<0?a.length:j};
      if (d>=0) for (let i=d+1;i<end(d);i++) if (isPast(a[i])&&a[i]!=='did') return bad(T.base(a[i],BASE[a[i]]));
      for (let i=0;i<a.length-1;i++) if (/^(was|were)$/.test(a[i]) && (a[i+1] in PAST) && !/^(open|clean|close|like|cut|put)$/.test(a[i+1])) return bad(T.was);
      for (let i=0;i<a.length-1;i++) if (a[i]==='to'&&a[i+1]==='home') return bad('<b>home</b> önüne <b>to</b> almaz: <b>went home</b>.');
      const marks=a.some(w=>isPast(w)||/^(was|were|did|read|put|cut)$/.test(w)||(/ed$/.test(w)&&!/^(bed|red|need|tired|bored|excited)$/.test(w)));
      if (!marks) { const v=a.find(w=>w in PAST||w in third); return bad(v?T.past(v,PAST[third[v]||v]):'Bu cümlede geçmişi gösteren bir kelime bulamadım.'); }
      for (let i=0;i<a.length;i++) if (/^(i|he|she|we|they|you)$/.test(a[i]) && (a[i+1] in PAST) && PAST[a[i+1]]!==a[i+1] && a[i-1]!=='did') return bad(T.past(a[i+1],PAST[a[i+1]]));
      return {s, ok:true, msg:/(^|\s)i(\s|$)/.test(s)?'Güzel. Küçük not: <b>I</b> hep büyük yazılır.':'Bu cümlede hata bulamadım.'};
    });
  }
  return {grade, why, make, random, free, words, PAST, WHO, DO, WHEN};
})();
