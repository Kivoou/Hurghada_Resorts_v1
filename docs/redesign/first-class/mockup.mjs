import fs from 'node:fs';
const R = JSON.parse(fs.readFileSync('/home/user/Hurghada_Resorts_v1/src/data/resorts_master.json','utf8'));
const pick = ['Arabella Azur','Casa Cook El Gouna','DoubleTree by Hilton Mangroovy El Gouna Resort','Selena Bay beach resort'].map(n=>R.find(r=>r.name===n));
// Mockup-only keyword summaries (one per comment)
const K={'Friendly, attentive service':'Service','Food described as tasty and varied':'Food','Direct reef access for snorkelling and diving':'House reef',
'Dining variety and consistency could be better':'Dining','Strict dress code in restaurants and pool areas':'Dress code','Guest feedback described as mixed':'Mixed views',
'Warm, attentive service':'Service','Food praised as high quality':'Food','Calm, stylish design for relaxing':'Design',
'Occasional room-service and maintenance slips':'Upkeep','Beach area closes in the evening':'Beach hours','Insects can get into rooms':'Insects',
'Guests praise attentive service':'Service','Spacious rooms with comfortable beds':'Rooms','Buffet breakfast and pool bar liked':'Breakfast'};
const top=l=>[...(l??[])].sort((a,b)=>b.n-a.n).slice(0,3);
const F=r=>r.research?.facts??{};
const band=s=>s==null?'u':s>=85?'a':s>=75?'b':'c';
const bandW=s=>s==null?'Not yet rated':s>=85?'Excellent':s>=75?'Very good':'Good';
const RATED=R.filter(x=>x.composite_score!=null).sort((a,b)=>b.composite_score-a.composite_score);
const rank=r=>r.composite_score==null?null:RATED.findIndex(x=>x.composite_score<=r.composite_score)+1;
const CODE={'El Gouna':'EGN','Hurghada North':'HRN','Hurghada Downtown':'HRD','Hurghada South':'HRS','Sahl Hasheesh':'SHS','Makadi Bay':'MKB','Soma Bay':'SMB','Safaga':'SGA'};
const PW={1:'Budget',2:'Mid-range',3:'Upscale',4:'Luxury'};
const fmt=n=>n.toLocaleString('en-GB');
const outlets=r=>{const d=F(r).dining?.v;return d?Object.values(d).reduce((a,b)=>a+b.n,0):null;};
const rates=r=>[['Google','google',5,'G'],['HolidayCheck','hc',6,'HC'],['Tripadvisor','ta',5,'TA']].map(([name,k,s,ab])=>({name,ab,s,v:r[k+'_rating'],c:r[k+'_count']}));
const total=r=>rates(r).reduce((a,x)=>a+(x.v!=null?x.c:0),0);
const km=v=>v<10?v.toFixed(1):Math.round(v);
const unk='<span class=unk title=Unknown>—<span class=sr>unknown</span></span>';
const eur=t=>t==null?unk:`<span class=eur role=img aria-label="Price ${t} of 4, ${PW[t]}" title="${PW[t]}">${'€'.repeat(t)}<span class=eo>${'€'.repeat(4-t)}</span></span>`;
const tags=r=>[r.decision_tags.beach_type&&({lagoon:'Lagoon',sandy:'Sandy beach',house_reef:'House reef',pontoon:'Pontoon',mixed:'Sand & reef'})[r.decision_tags.beach_type],...r.decision_tags.guest_profile.map(g=>({adults_only:'Adults only',couples:'Couples',kitesurfers:'Kitesurfers',families:'Families',divers:'Divers'})[g]??g)].filter(Boolean);

/* ---------- element variants ---------- */
const STARS={
 chip:r=>r.stars?`<span class="st chip" role=img aria-label="${r.stars}-star hotel">${'★'.repeat(r.stars)}</span>`:'',
 badge:r=>r.stars?`<span class="st badge" role=img aria-label="${r.stars}-star hotel">${r.stars}<b>★</b></span>`:'',
 outof:r=>r.stars?`<span class="st outof" role=img aria-label="${r.stars} of 5 stars">${'★'.repeat(r.stars)}<span>${'★'.repeat(5-r.stars)}</span></span>`:'',
 ribbon:r=>r.stars?`<span class="st ribbon" role=img aria-label="${r.stars}-star hotel">${'★'.repeat(r.stars)}<em>${r.stars}-star</em></span>`:'',
 stub:()=>'',
};
const stubStars=r=>r.stars?`<div class="st instub" role=img aria-label="${r.stars}-star hotel">${'★'.repeat(r.stars)}<span>${'★'.repeat(5-r.stars)}</span></div>`:'';
const PILL={
 // name + full count on the label row, value inside the filled capsule
 top:x=>x.v==null?`<div class="rt none"><div class=rh><span>${x.name}</span></div><div class=cp><span class=nd>No rating yet</span></div></div>`
  :`<div class=rt role=img aria-label="${x.name} ${x.v.toFixed(1)} of ${x.s} from ${fmt(x.c)} ratings"><div class=rh><span>${x.name}</span></div><div class=cp><i style="width:${(x.v/x.s*100).toFixed(1)}%"></i><b>${x.v.toFixed(1)}<small> / ${x.s}</small></b></div><div class=rc2>${fmt(x.c)} ratings</div></div>`,
 // count inside the capsule, right-aligned
 inside:x=>x.v==null?`<div class="rt none"><div class=rh><span>${x.name}</span></div><div class=cp><span class=nd>No rating yet</span></div></div>`
  :`<div class=rt role=img aria-label="${x.name} ${x.v.toFixed(1)} of ${x.s} from ${fmt(x.c)} ratings"><div class=rh><span>${x.name}</span></div><div class=cp><i style="width:${(x.v/x.s*100).toFixed(1)}%"></i><b>${x.v.toFixed(1)}<small> / ${x.s}</small></b><span class=ic>${fmt(x.c)}</span></div></div>`,
 // segmented capsule: one segment per scale point
 seg:x=>{const segs=Array.from({length:x.s},(_,i)=>{const f=x.v==null?0:Math.max(0,Math.min(1,x.v-i));return `<i><u style="width:${(f*100).toFixed(0)}%"></u></i>`;}).join('');
  return x.v==null?`<div class="rt sgv none"><div class=rh><span>${x.name}</span></div><div class=sg>${segs}</div><div class=rc2>No rating yet</div></div>`
  :`<div class="rt sgv" role=img aria-label="${x.name} ${x.v.toFixed(1)} of ${x.s} from ${fmt(x.c)} ratings"><div class=rh><span>${x.name}</span><b>${x.v.toFixed(1)}</b></div><div class=sg>${segs}</div><div class=rc2>${fmt(x.c)} ratings</div></div>`;},
};
const score=(r,o)=>{const rk=rank(r);return `<div class=sb><span class=k>Score</span><div class=sv>${r.composite_score==null?'<span aria-label="Not yet rated">–</span>':Math.round(r.composite_score)}</div><div class=bw>${bandW(r.composite_score)}</div><div class=rk>${rk?`<b>#${rk}</b> of ${RATED.length}`:'Not ranked'}</div>${o.stars==='stub'?stubStars(r):''}</div>`;};
const totalLine=r=>{const t=total(r);return `<div class=tot>${t?`<b>${fmt(t)}</b> ratings total`:'No ratings yet'}</div>`;};
const route=r=>`<div class=route aria-label="${km(r.distances.airport_km)} km from Hurghada airport to ${r.zone}"><span class=ap><b>HRG</b><small>Airport</small></span><span class=ln><i></i><em>✈ ${km(r.distances.airport_km)} km</em><i></i></span><span class=ap><b>${CODE[r.zone]}</b><small>${r.zone}</small></span></div>`;
const field=(l,v,sub,icon)=>`<div class=fd><span class=k>${icon?`<span aria-hidden=true>${icon}</span> `:''}${l}</span><span class=v>${v??unk}</span>${sub&&v!=null?`<span class=sub>${sub}</span>`:''}</div>`;
const fields=(r,o)=>{const ic=o.icons;const t=r.distances.town?.split(' (')[0];
 const all={town:field('Town',t??null,r.distances.town_km!=null?`${km(r.distances.town_km)} km`:null,ic&&'⌂'),sea:field('Sea',r.selection?.coast_distance_m!=null?`${r.selection.coast_distance_m} m`:null,null,ic&&'≈'),
  price:field('Price',r.price_tier==null?null:eur(r.price_tier),null,ic&&'€'),board:field('Board',r.food_concept??null,null,ic&&'◔'),rooms:field('Rooms',F(r).rooms?.v??null,null,ic&&'▭'),
  dining:field('Dining',outlets(r)?`${outlets(r)} outlets`:null,null,ic&&'⑂'),airport:field('Airport',`${km(r.distances.airport_km)} km`,null,ic&&'✈'),beach:field('Beach',({lagoon:'Lagoon',sandy:'Sandy',house_reef:'Reef',pontoon:'Pontoon',mixed:'Mixed'})[r.decision_tags.beach_type]??null,null,ic&&'◠'),built:field('Built',F(r).year_built?.v??null,F(r).renovation?`ren. ${F(r).renovation.v}`:null,ic&&'◷')};
 const keys=o.dense?['town','sea','price','board','rooms','dining','built','beach','airport']:['town','sea','price','board','rooms','dining'];
 return `<div class=grid>${keys.map(k=>all[k]).join('')}</div>`;};
const verdict=(r,o)=>{if(!r.research)return `<p class=nr>Guest comments not researched yet</p>`;
 const row=(cls,lab,l,empty)=>`<p class="vr ${cls}"><span class=k>${lab}</span><span class=vt>${l.length?l.map(x=>K[x.t]??x.t).join('<i>·</i>'):`<span class=unk>${empty}</span>`}</span></p>`;
 const [a,b]=o.thumbs?['▲','▼']:['Top','Flop'];
 return `<div class=vd>${row('up',a,top(r.research.upsides),'None reported')}${row('dn',b,top(r.research.downsides),'None reported')}</div>`;};
const acts=`<div class=acts><button aria-label="Add to shortlist">♡</button><button aria-label="Add to compare">⇄</button></div>`;

const card=(r,o)=>`<article class="pass ${o.icons?'icons':''} ${o.cls} ${band(r.composite_score)}"><aside class=stub>${score(r,o)}<div class=rts>${rates(r).map(PILL[o.pill]).join('')}${totalLine(r)}</div>${acts}</aside><div class=perf aria-hidden=true></div>
 <main class=body><header><h3>${r.name}</h3>${STARS[o.stars](r)}</header>${o.noroute?'':route(r)}${fields(r,o)}${o.tags&&tags(r).length?`<p class=tg>${tags(r).map(t=>`<span>${t}</span>`).join('')}</p>`:''}${verdict(r,o)}</main></article>`;

const V=[
 ['F1 · Refined',{cls:'s-fill',stars:'chip',pill:'top'}],
 ['F2 · Stars on the stub',{cls:'s-fill',stars:'stub',pill:'top'}],
 ['F3 · Star badge',{cls:'s-fill',stars:'badge',pill:'inside'}],
 ['F4 · Five-star scale',{cls:'s-fill',stars:'outof',pill:'top',tags:true}],
 ['F5 · Segmented ratings',{cls:'s-fill',stars:'chip',pill:'seg'}],
 ['F6 · Pastel stub',{cls:'s-pastel',stars:'ribbon',pill:'top'}],
 ['F7 · Black card',{cls:'s-black',stars:'outof',pill:'inside'}],
 ['F8 · Icon fields',{cls:'s-fill',stars:'badge',pill:'top',icons:true,thumbs:true}],
 ['F9 · Dense data',{cls:'s-fill',stars:'chip',pill:'inside',dense:true,noroute:true,tags:true}],
 ['F10 · Gradient edge',{cls:'s-edge',stars:'outof',pill:'seg',thumbs:true}],
];

const css=`
*{box-sizing:border-box}
body{margin:0;background:#0f1015;color:#ecebf3;font:400 12px/16px Inter,-apple-system,"Segoe UI",system-ui,sans-serif;padding:16px 12px;font-feature-settings:"tnum" 1;-webkit-font-smoothing:antialiased}
h2{font:600 12px/16px system-ui;letter-spacing:.6px;text-transform:uppercase;color:#a99cf0;margin:0 0 12px}
:root{--a:#7ad9a8;--b:#e8c46c;--c:#f0a08c;--u:#5a5c6a;--ink2:#b2b2c0;--ink3:#8f8fa0;--line:#2c2e39;--up:#7ad9a8;--dn:#f0a08c;--gold:#f2c94c}
.a{--t:var(--a)}.b{--t:var(--b)}.c{--t:var(--c)}.u{--t:var(--u)}
.pass{display:grid;grid-template-columns:110px 0 1fr;margin-bottom:12px;filter:drop-shadow(0 6px 14px #0009)}
.stub{border-radius:16px 0 0 16px;padding:12px 10px 12px 12px;display:flex;flex-direction:column;gap:12px;
 -webkit-mask:radial-gradient(circle 8px at 100% 0,#0000 97%,#000) top/100% 51% no-repeat,radial-gradient(circle 8px at 100% 100%,#0000 97%,#000) bottom/100% 51% no-repeat}
.body{background:linear-gradient(180deg,#1f2029,#1a1b23);border-radius:0 16px 16px 0;padding:12px 12px 12px 14px;min-width:0;display:flex;flex-direction:column;gap:10px;
 -webkit-mask:radial-gradient(circle 8px at 0 0,#0000 97%,#000) top/100% 51% no-repeat,radial-gradient(circle 8px at 0 100%,#0000 97%,#000) bottom/100% 51% no-repeat}
.perf{width:0;border-left:2px dashed #0f1015;margin:10px 0 10px -1px;z-index:1}
.k{display:block;font-size:10px;line-height:12px;letter-spacing:1px;text-transform:uppercase;color:var(--ink3);font-weight:600}
/* stub themes */
.s-fill .stub{background:linear-gradient(160deg,color-mix(in oklab,var(--t) 92%,#fff),color-mix(in oklab,var(--t) 74%,#000));color:#121318;--ink2:#23242d;--ink3:#33343f}
.s-fill.u .stub,.s-pastel.u .stub,.s-edge.u .stub{background:linear-gradient(160deg,#4a4c5a,#30313c);color:#ecebf3;--ink2:#d4d4e0;--ink3:#bdbdca}
.s-pastel .stub{background:color-mix(in oklab,var(--t) 22%,#1d1e27);--ink2:#c9c9d6;--ink3:#a6a6b5}.s-pastel .sv{color:var(--t)}
.s-black .stub{background:linear-gradient(160deg,#26262c,#141418);box-shadow:inset 3px 0 0 var(--t);--ink2:#c9c9d6;--ink3:#a3a3b0}.s-black .sv{color:var(--t)}.s-black .k{color:#c8a24a}
.s-edge .stub{background:#22243a;--ink2:#c9c9d6;--ink3:#a3a3b8;box-shadow:inset 0 4px 0 var(--t)}.s-edge .sv{color:var(--t)}
/* score */
.sv{font:800 36px/36px ui-rounded,"SF Pro Rounded",Inter,system-ui;letter-spacing:-1px;margin-top:4px}
.bw{font-size:13px;line-height:16px;font-weight:700;margin-top:2px}.rk{font-size:11px;line-height:14px;color:var(--ink2);margin-top:2px}.rk b{font-weight:800;color:inherit}
.s-fill .rk b{color:#121318}.s-fill.u .rk b{color:#fff}
/* ratings */
.rts{display:flex;flex-direction:column;gap:8px}
.rh{display:flex;justify-content:space-between;align-items:baseline;gap:4px;font-size:10.5px;line-height:13px;font-weight:600;color:var(--ink2);margin-bottom:3px}
.rc{font-weight:500;color:var(--ink3);font-size:10px}
.cp{position:relative;height:20px;border-radius:10px;overflow:hidden;display:flex;align-items:center;background:#1213181f}
.cp i{position:absolute;inset:0 auto 0 0;border-radius:10px;background:#121318}
.cp b{position:relative;padding-left:8px;font-size:12px;line-height:14px;font-weight:800;color:#fff}.cp b small{font-size:10px;font-weight:600;color:#ffffffb8}
.cp .ic{position:relative;margin-left:auto;padding-right:7px;font-size:10px;font-weight:600;color:#ffffffc8}
.rt.none .cp{background:none;box-shadow:inset 0 0 0 1px currentColor;opacity:.75}.nd{font-size:10.5px;padding-left:8px;font-weight:500}
.s-pastel .cp,.s-black .cp,.s-edge .cp{background:#ffffff14}.s-pastel .cp i,.s-black .cp i,.s-edge .cp i{background:var(--t)}.s-pastel .cp b,.s-black .cp b,.s-edge .cp b{color:#121318}
.s-pastel .cp b small,.s-black .cp b small,.s-edge .cp b small{color:#121318b0}.s-pastel .cp .ic,.s-black .cp .ic{color:#121318c0}
.sg{display:grid;grid-auto-flow:column;gap:2px}.sg i{height:8px;border-radius:2px;background:#12131824;overflow:hidden}.sg u{display:block;height:100%;background:#121318}
.s-edge .sg i{background:#ffffff14}.s-edge .sg u{background:var(--t)}.rh b{font-weight:800;color:inherit;font-size:11px}.sgv .rh{font-size:10px;letter-spacing:-.1px}.s-fill .rh b{color:#121318}
.u .sg u{background:#fff}.u .sg i{background:#ffffff1a}
.rc2{font-size:10px;line-height:12px;color:var(--ink3);margin-top:3px}.rt.none .sg+.rc2{display:none}.tot{font-size:10px;line-height:13px;color:var(--ink2);padding-top:6px;border-top:1px solid #12131826}.tot b{font-weight:800}.s-pastel .tot,.s-black .tot,.s-edge .tot,.u .rc2{font-size:10px;line-height:12px;color:var(--ink3);margin-top:3px}.rt.none .sg+.rc2{display:none}.tot{border-color:#ffffff1a}
/* actions */
.acts{display:flex;gap:6px;margin-top:auto}.acts button{flex:1;height:32px;border-radius:10px;border:0;background:#1213181f;color:inherit;font-size:15px}
.s-pastel .acts button,.s-black .acts button,.s-edge .acts button,.u .acts button{background:#ffffff12}
/* stars */
header{display:flex;justify-content:space-between;align-items:flex-start;gap:8px}
h3{margin:0;font-size:16px;line-height:20px;font-weight:700;letter-spacing:-.2px;text-wrap:balance}
.st{flex:none;white-space:nowrap;font-size:11px;line-height:14px}
.st.chip{color:var(--gold);background:#f2c94c1a;box-shadow:inset 0 0 0 1px #f2c94c55;border-radius:6px;padding:3px 5px;letter-spacing:.5px;margin-top:1px}
.st.badge{background:var(--gold);color:#1a1405;font-weight:800;border-radius:6px;padding:3px 6px;font-size:11.5px;margin-top:1px}.st.badge b{margin-left:1px}
.st.outof{color:var(--gold);letter-spacing:1px;margin-top:3px;text-shadow:0 0 8px #f2c94c66}.st.outof span{color:#ffffff26;text-shadow:none}
.st.ribbon{display:flex;flex-direction:column;align-items:flex-end;color:var(--gold);letter-spacing:.5px}.st.ribbon em{font-style:normal;font-size:10px;line-height:12px;color:var(--ink3);letter-spacing:.3px}
.instub{font-size:12px;letter-spacing:1.5px;margin-top:6px;color:#121318}.instub span{opacity:.25}.u .instub{color:var(--gold)}
/* body */
.route{display:grid;grid-template-columns:auto 1fr auto;align-items:center;gap:8px}
.ap b{display:block;font:700 15px/16px ui-monospace,"SF Mono",Menlo,monospace;letter-spacing:.5px}.ap small{display:block;font-size:10px;line-height:12px;color:var(--ink3)}.ap:last-child{text-align:right}
.ln{display:flex;align-items:center;gap:6px;color:var(--ink2);font-size:11px;white-space:nowrap}.ln i{flex:1;border-top:1px dashed #4a4c5b}.ln em{font-style:normal}
.grid{display:grid;grid-template-columns:minmax(0,1.65fr) minmax(0,.75fr) minmax(0,.85fr);gap:8px 8px;padding:10px 0;border-block:1px solid #e8c46c26}
.grid.g4{grid-template-columns:minmax(0,1.5fr) minmax(0,.8fr) minmax(0,.9fr) minmax(0,.9fr);gap:8px 8px}.g4 .fd:nth-child(4){display:none}.g4 .fd:nth-child(n+5){grid-column:auto}
.fd .v{display:block;font-size:12px;line-height:16px;font-weight:600;margin-top:2px;white-space:nowrap}
.fd .sub{display:block;font-size:10.5px;line-height:13px;color:var(--ink3)}
.eur{color:#c8baff;font-weight:800;letter-spacing:.5px}.eo{color:#ffffff2e}.unk{color:var(--ink3);font-weight:500}
.tg{display:flex;flex-wrap:wrap;gap:4px;margin:0}.tg span{font-size:11px;line-height:14px;padding:3px 8px;border-radius:999px;background:#ffffff0d;color:#d6d5e0;box-shadow:inset 0 0 0 1px #ffffff14}
.vd{display:flex;flex-direction:column;gap:6px}
.vr{margin:0;display:grid;grid-template-columns:32px 1fr;align-items:baseline;white-space:nowrap}
.vr .vt{font-size:12px;line-height:16px;font-weight:500;overflow:hidden}.vr .vt i{font-style:normal;color:var(--ink3);margin:0 4px}
.vr.up .k{color:var(--up)}.vr.dn .k{color:var(--dn)}.sr{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}.icons .grid{grid-template-columns:minmax(0,1.6fr) minmax(0,.85fr) minmax(0,.8fr);column-gap:6px}.icons .grid .k{letter-spacing:.4px;white-space:nowrap}.nr{margin:0;color:var(--ink3);font-size:12px}`;
const page=(k,o)=>`<!doctype html><html lang=en><meta charset=utf8><style>${css}</style><h2>${k}</h2>`+pick.map(r=>card(r,o)).join('');
V.forEach(([k,o],i)=>fs.writeFileSync(`f${i+1}.html`,page(k,o)));

/* Keyboard-navigable viewer: ← / → (or 1–9, 0) switch versions */
const NOTES=['Gold stars in an outlined chip · reference version','Stars on the stub under the rank · cleanest title row','Solid gold star badge · counts inside the pills · most compact',
 'Five-star scale with glow · beach and guest tags','Segmented ratings, one segment per scale point','Pastel stub · stars with caption','Black card · graphite stub with gold labels',
 'Icon fields · ▲/▼ verdict','Dense 3×3 details · no route line','Navy stub with score-coloured top edge · segmented ratings'];
const slides=V.map(([k,o],i)=>`<section class=slide data-i=${i} ${i?'hidden':''} aria-label="${k}"><div class=cards>${pick.map(r=>card(r,o)).join('')}</div></section>`).join('');
const viewer=`<!doctype html><html lang=en><meta charset=utf8><meta name=viewport content="width=device-width,initial-scale=1"><title>First class · F1–F10</title><style>${css}
body{padding:0;min-height:100vh}
.bar{position:sticky;top:0;z-index:5;display:flex;align-items:center;gap:10px;padding:10px 14px;background:#0f1015ee;backdrop-filter:blur(8px);border-bottom:1px solid #22242e}
.bar h1{margin:0;font-size:15px;line-height:20px}.bar p{margin:0;font-size:12px;color:#a9a9b8}.bar .t{flex:1;min-width:0}
.nav{width:36px;height:36px;border-radius:10px;border:1px solid #33354a;background:#1b1c25;color:#ecebf3;font-size:16px;cursor:pointer}.nav:focus-visible{outline:2px solid #a99cf0}
.dots{display:flex;gap:4px;justify-content:center;padding:8px 0 0}.dots button{min-width:28px;height:24px;border-radius:6px;border:0;background:#22242e;color:#a9a9b8;font:600 11px system-ui;cursor:pointer}.dots button[aria-current=true]{background:#a99cf0;color:#121318}
.cards{width:390px;max-width:100%;margin:0 auto;padding:12px}
.hint{text-align:center;font-size:11px;color:#6f7080;padding:4px 0 16px}kbd{border:1px solid #3a3c4a;border-radius:4px;padding:0 4px;font:inherit}
</style>
<div class=bar><button class=nav id=prev aria-label="Previous version">←</button><div class=t><h1 id=ttl></h1><p id=note></p></div><button class=nav id=next aria-label="Next version">→</button></div>
<div class=dots role=tablist>${V.map(([k],i)=>`<button data-go=${i} aria-label="${k}">F${i+1}</button>`).join('')}</div>
<p class=hint><kbd>←</kbd> <kbd>→</kbd> to switch · <kbd>1</kbd>–<kbd>9</kbd>, <kbd>0</kbd> to jump</p>
${slides}
<script>
const T=${JSON.stringify(V.map(([k])=>k))},N=${JSON.stringify(NOTES)};let i=0;
const S=[...document.querySelectorAll('.slide')],D=[...document.querySelectorAll('[data-go]')];
function show(n){i=(n+S.length)%S.length;S.forEach((s,j)=>s.hidden=j!==i);D.forEach((d,j)=>d.setAttribute('aria-current',j===i));ttl.textContent=T[i]+'  ('+(i+1)+'/'+S.length+')';note.textContent=N[i];scrollTo(0,0);history.replaceState(null,'','#F'+(i+1));}
addEventListener('keydown',e=>{if(e.key==='ArrowRight'||e.key==='ArrowDown'&&e.altKey){show(i+1);e.preventDefault();}else if(e.key==='ArrowLeft'){show(i-1);e.preventDefault();}else if(/^[0-9]$/.test(e.key))show(e.key==='0'?9:+e.key-1);});
prev.onclick=()=>show(i-1);next.onclick=()=>show(i+1);D.forEach(d=>d.onclick=()=>show(+d.dataset.go));
show(Math.max(0,(+location.hash.slice(2)||1)-1));focus();
</script>`;
fs.writeFileSync('/home/user/Hurghada_Resorts_v1/docs/redesign/first-class/index.html',viewer);
