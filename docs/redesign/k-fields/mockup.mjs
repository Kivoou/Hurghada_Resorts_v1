import fs from 'node:fs';
const R = JSON.parse(fs.readFileSync('/home/user/Hurghada_Resorts_v1/src/data/resorts_master.json','utf8'));
const pick = ['Arabella Azur','Casa Cook El Gouna','DoubleTree by Hilton Mangroovy El Gouna Resort','Selena Bay beach resort'].map(n=>R.find(r=>r.name===n));
// Mockup-only keyword summaries (one per comment)
const K={'Friendly, attentive service':'Service','Food described as tasty and varied':'Food','Direct reef access for snorkelling and diving':'House reef',
'Dining variety and consistency could be better':'Dining','Strict dress code in restaurants and pool areas':'Dress code','Guest feedback described as mixed':'Mixed views',
'Warm, attentive service':'Service','Food praised as high quality':'Food','Calm, stylish design for relaxing':'Design',
'Occasional room-service and maintenance slips':'Upkeep','Beach area closes in the evening':'Beach hours','Insects can get into rooms':'Insects',
'Guests praise attentive service':'Service','Spacious rooms with comfortable beds':'Rooms','Buffet breakfast and pool bar liked':'Breakfast'};
const P={'Friendly, attentive service':'Friendly service','Food described as tasty and varied':'Tasty food','Direct reef access for snorkelling and diving':'Reef at the door',
'Dining variety and consistency could be better':'Uneven dining','Strict dress code in restaurants and pool areas':'Strict dress code','Guest feedback described as mixed':'Mixed reviews',
'Warm, attentive service':'Warm service','Food praised as high quality':'Quality food','Calm, stylish design for relaxing':'Calm, stylish',
'Occasional room-service and maintenance slips':'Upkeep slips','Beach area closes in the evening':'Beach hours','Insects can get into rooms':'Insects in rooms',
'Guests praise attentive service':'Attentive service','Spacious rooms with comfortable beds':'Spacious rooms','Buffet breakfast and pool bar liked':'Breakfast & bar'};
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

const hacts=`<span class=hacts><button aria-label="Add to shortlist">♡</button><button aria-label="Add to compare">⇄</button></span>`;
const card=(r,o)=>`<article class="pass ${o.icons?'icons':''} ${o.cls} ${band(r.composite_score)}"><aside class=stub>${score(r,o)}<div class=rts>${rates(r).map(PILL[o.pill]).join('')}${totalLine(r)}</div>${o.hacts?'':acts}</aside><div class=perf aria-hidden=true></div>
 <main class=body><header><h3>${r.name}</h3>${o.hacts?hacts:STARS[o.stars](r)}</header>${o.noroute?'':route(r)}${fields(r,o)}${o.tags&&tags(r).slice(o.dense&&r.decision_tags.beach_type?1:0).length?`<p class=tg>${tags(r).slice(o.dense&&r.decision_tags.beach_type?1:0).map(t=>`<span>${t}</span>`).join('')}</p>`:''}${verdict(r,o)}</main></article>`;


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
.rc2{font-size:10px;line-height:12px;color:var(--ink3);margin-top:3px}.tot{font-size:10px;line-height:13px;color:var(--ink2);padding-top:6px;border-top:1px solid #12131826}.tot b{font-weight:800}.s-pastel .tot,.s-black .tot,.s-edge .tot,.u .rc2{font-size:10px;line-height:12px;color:var(--ink3);margin-top:3px}.tot{border-color:#ffffff1a}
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
.vr.up .k{color:var(--up)}.vr.dn .k{color:var(--dn)}.sr{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}.icons .grid{grid-template-columns:minmax(0,1.6fr) minmax(0,.85fr) minmax(0,.8fr);column-gap:6px}.icons .grid .k{letter-spacing:.4px;white-space:nowrap}.hacts{display:flex;gap:4px;flex:none}.hacts button{width:30px;height:28px;border-radius:8px;border:0;background:#ffffff0f;color:#d6d5e0;font-size:13px;box-shadow:inset 0 0 0 1px #ffffff1a}
.s-edge .sg u{background:var(--t)}.s-edge.u .sg i{background:#ffffff14}
.sgv .sg i{height:9px}.tg{gap:4px}.nr{margin:0;color:var(--ink3);font-size:12px}`;

const I={town:'<path d="M8 14.5s4.8-4.3 4.8-7.8a4.8 4.8 0 0 0-9.6 0c0 3.5 4.8 7.8 4.8 7.8z"/><circle cx="8" cy="6.6" r="1.7"/>',
 sea:'<path d="M1.5 6.5c1.6-1.6 2.6 1.6 4.2 0s2.6 1.6 4.2 0 2.6 1.6 4.6 0M1.5 10.5c1.6-1.6 2.6 1.6 4.2 0s2.6 1.6 4.2 0 2.6 1.6 4.6 0"/>',
 airport:'<path d="M14.5 2 1.8 7.3l4.8 1.6 1.6 4.8L14.5 2zM6.6 8.9 14.5 2"/>',
 board:'<path d="M4.5 1.5v13M2.5 1.5v3.5a2 2 0 0 0 4 0V1.5M11.5 14.5v-13c1.8 0 2.5 2.5 2.5 6h-2.5"/>',
 price:'<path d="M12.5 3.8a5 5 0 1 0 0 8.4M2.5 6.8h6.5M2.5 9.3h6.5"/>',
 rooms:'<path d="M1.5 13V3.5M1.5 9.5h13V13M14.5 9.5v-1a2 2 0 0 0-2-2h-5v3M4.5 7.5h.5"/>',
 dining:'<path d="M4.5 1.5h7l-1 5.2a2.5 2.5 0 0 1-5 0zM8 9.2v5.3M5.5 14.5h5"/>',
 size:'<path d="M1.5 5.5v-4h4M10.5 1.5h4v4M14.5 10.5v4h-4M5.5 14.5h-4v-4"/>',
 built:'<rect x="1.5" y="3" width="13" height="11.5" rx="2"/><path d="M1.5 7h13M5 1.5v3M11 1.5v3"/>'};
const ico=k=>`<svg class=ico viewBox="0 0 16 16" aria-hidden=true fill=none stroke=currentColor stroke-width=1.5 stroke-linecap=round stroke-linejoin=round>${I[k]}</svg>`;
const zrank=r=>{if(r.composite_score==null)return null;const z=R.filter(x=>x.zone===r.zone&&x.composite_score!=null).sort((a,b)=>b.composite_score-a.composite_score);return `#${z.indexOf(r)+1} / ${z.length}`;};
const family=r=>{const age=F(r).min_age?.v;if(age)return ['Adults',`${age}+ only`];if(r.decision_tags.guest_profile.includes('adults_only'))return ['Adults','only'];return F(r).kids_club?.v===true?['Kids club',null]:F(r).kids_club?.v===false?['No kids club',null]:[null,null];};
const wellness=r=>{const s=F(r).spa?.v===true,g=F(r).gym?.v===true;return s&&g?'Spa, gym':s?'Spa':g?'Gym':null;};
const aqua=r=>F(r).aqua_park?.v===true?'Yes':F(r).aqua_park?.v===false?'No':null;
const NEW={rank:r=>['rank','In area',zrank(r),r.composite_score!=null?'by score':null],family:r=>{const [v,s]=family(r);return ['family','Family',v,s];},wellness:r=>['wellness','Wellness',wellness(r)],aqua:r=>['aqua','Aqua park',aqua(r)]};
let NEWSEL=['rank','family'];
const facts9=r=>{const t=r.distances.town?.split(' (')[0];return [
 ['town','Town',t??null,r.distances.town_km!=null?`${km(r.distances.town_km)} km`:null],['price','Price',r.price_tier==null?null:eur(r.price_tier)],['built','Built',F(r).year_built?.v??null,F(r).renovation?`ren. ${F(r).renovation.v}`:null],
 ['board','Meal plan',r.food_concept??null],['rooms','Rooms',F(r).rooms?.v??null],['sea','Sea',r.selection?.coast_distance_m!=null?`${r.selection.coast_distance_m} m`:null],
 ['dining','Dining',outlets(r)?`${outlets(r)} outlets`:null],NEW[NEWSEL[0]](r),NEW[NEWSEL[1]](r)];};
const val9=(v,sub)=>`<span class=v>${v??unk}</span>${sub&&v!=null?`<span class=sub>${sub}</span>`:''}`;
const CELL={plain:([k,l,v,sub])=>`<div class=cell><span class=k>${l}</span>${val9(v,sub)}</div>`,
 valfirst:([k,l,v,sub])=>`<div class=cell><span class=v>${v??unk}</span><span class=k>${l}</span>${sub&&v!=null?`<span class=sub>${sub}</span>`:''}</div>`};
const MARK={
 seg:(cls)=>`<span class=mk aria-hidden=true></span>`,
 weight:(cls,i,x)=>`<span class=mk role=img aria-label="${x.n} source${x.n>1?'s':''}">${'<i></i>'.repeat(Math.min(3,x.n))}${'<i class=o></i>'.repeat(3-Math.min(3,x.n))}</span>`,
 rule:()=>'',
 num:(cls,i)=>`<span class=mk aria-hidden=true>0${i+1}</span>`,
 tick:()=>`<span class=mk aria-hidden=true></span>`,
};
const cardI=(r,o)=>{NEWSEL=o.nw;
 const ver=()=>{if(!r.research)return `<p class=nr>Guest comments not researched yet</p>`;
  const col=(cls,lab,l)=>`<div class="vc ${cls}"><span class=k>${lab}</span><ul>${l.length?l.map((x,i)=>`<li>${MARK[o.mark](cls,i,x)}<span class=tx>${P[x.t]??x.t}</span></li>`).join(''):'<li class=none><span class=tx>None reported</span></li>'}</ul></div>`;
  return `<div class=v2col>${col('up','Top',top(r.research.upsides))}${col('dn','Flop',top(r.research.downsides))}</div>`;};
 const tg=tags(r).slice(r.decision_tags.beach_type?1:0);
 return `<article class="pass h ${o.cls} s-fill ${band(r.composite_score)}"><aside class=stub>${score(r,o)}<div class=rts>${rates(r).map(PILL.seg).join('')}${totalLine(r)}</div>${acts}</aside><div class=perf aria-hidden=true></div>
 <main class=body><header class=hh><h3>${r.name}</h3><div class=hm>${r.stars?`<span class="st chip" role=img aria-label="${r.stars}-star hotel">${'★'.repeat(r.stars)}</span>`:'<span class=nostar>Stars unknown</span>'}<span class=zone>${r.zone}</span><span class=air aria-label="${km(r.distances.airport_km)} km to Hurghada airport">✈ ${km(r.distances.airport_km)} km</span></div></header>
 <div class=nine>${facts9(r).map(CELL[o.cell]).join('')}</div>${tg.length?`<p class=tg>${tg.map(x=>`<span>${x}</span>`).join('')}</p>`:''}${ver()}</main></article>`;};
const V=[
 ['K1 · Area rank + Family',{cls:'j c-cols m-tick',cell:'plain',mark:'tick',nw:['rank','family']},'New 1: rank within the area (95 of 100 resorts) · New 2: kids club or adults-only (45 of 100)'],
 ['K2 · Wellness + Family',{cls:'j c-cols m-tick',cell:'plain',mark:'tick',nw:['wellness','family']},'New 1: spa / gym (47 of 100) · New 2: kids club or adults-only (45 of 100)'],
 ['K3 · Area rank + Wellness',{cls:'j c-cols m-tick',cell:'plain',mark:'tick',nw:['rank','wellness']},'New 1: rank within the area (95 of 100) · New 2: spa / gym (47 of 100)'],
];
const css3=`
.hh{display:block;padding:14px 14px 12px;background:linear-gradient(180deg,#26283a,#1f2029);border-bottom:1px solid #ffffff10}
.hh h3{font-size:17px;line-height:22px;font-weight:750;letter-spacing:-.3px}
.hm{display:flex;align-items:center;gap:8px;margin-top:6px}.hm .zone{font-size:11.5px;line-height:14px;color:#b9b9c8}.nostar{font-size:11px;color:var(--ink3)}
.h .st.chip{font-size:11px;letter-spacing:1px;padding:2px 6px}
.h .body{padding:0;gap:0}.h .tg{padding:8px 8px 0;margin:0}.h .nr{padding:10px 14px 12px}
.nine{display:grid;grid-template-columns:minmax(0,1.64fr) minmax(0,.84fr) minmax(0,.9fr);margin:10px 8px 0}
.cell{min-width:0}.cell .k{display:flex;align-items:center;gap:4px;font-size:9.5px;line-height:11px;letter-spacing:.4px;text-transform:uppercase;color:#9a9aae;font-weight:600}
.cell .v{display:block;font-size:12px;line-height:15px;font-weight:650;white-space:nowrap;color:#f1f0f7}
.cell .sub{display:block;font-size:10px;line-height:12px;color:#8f8aa8;white-space:nowrap}.cell .unk{color:#6f7080}
.ico{width:11px;height:11px;flex:none;color:#b8aef0}
/* Top / Flop */
.v2col{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:4px;padding:10px 8px 10px}
.vc{border-radius:10px;padding:7px 5px 7px 6px;min-width:0}.vc.up{background:#7ad9a80f}.vc.dn{background:#f0a08c0f}
.vc>.k{font-size:9.5px;line-height:11px;letter-spacing:.8px;margin-bottom:4px}.vc.up>.k{color:var(--up)}.vc.dn>.k{color:var(--dn)}
.vc ul{list-style:none;margin:0;padding:0;display:flex;flex-direction:column}.vc li{display:flex;align-items:center;gap:4px;font-size:11px;line-height:16px;white-space:nowrap;color:#e4e3ec;min-width:0}
.vc li.none{color:var(--ink3)}.tx{min-width:0}

.j .nine{gap:12px 8px;margin:12px 12px 0}
.j .cell .k{font-size:10px;line-height:12px;letter-spacing:1px;color:var(--ink3);text-transform:uppercase;font-weight:600}
.j .cell .v{font-size:12px;line-height:16px;font-weight:700;margin-top:3px;color:#ecebf3}
.j .cell .sub{font-size:10px;line-height:12px;color:var(--ink3);margin-top:1px;font-weight:500}
.j .v2col{padding:12px 8px 10px;margin-top:12px;border-top:1px solid #ffffff10}
.j .vc{border-radius:10px;padding:8px 5px 8px 7px}.j .vc>.k{font-size:10px;letter-spacing:1px;margin-bottom:5px}
.j .vc li{font-size:11px;line-height:16px;gap:6px}.j .vc li+li{margin-top:3px}
.j .h .tg,.j .tg{padding:10px 14px 0}
.mk{flex:none}
.m-seg .mk{width:8px;height:4px;border-radius:2px}.m-seg .up .mk{background:var(--up)}.m-seg .dn .mk{background:var(--dn)}
.m-weight .vc li{gap:5px}.m-weight .mk{display:inline-grid;grid-auto-flow:column;gap:1px}.m-weight .mk i{width:3px;height:6px;border-radius:1.5px;background:currentColor}.m-weight .mk i.o{opacity:.22}.m-weight .up .mk{color:var(--up)}.m-weight .dn .mk{color:var(--dn)}
.m-rule .vc li{padding:3px 0}.m-rule .vc li+li{margin-top:0;border-top:1px solid #ffffff12}
.m-num .vc li{gap:4px}.m-num .mk{font-size:9.5px;line-height:12px;font-weight:700;letter-spacing:0;width:12px}.m-num .up .mk{color:var(--up)}.m-num .dn .mk{color:var(--dn)}
.m-tick .mk{width:2px;height:10px;border-radius:1px}.m-tick .up .mk{background:var(--up)}.m-tick .dn .mk{background:var(--dn)}
.c-vf .nine{row-gap:10px}.c-vf .cell .k{margin-top:2px;font-size:9.5px;letter-spacing:.8px}.c-vf .cell .v{margin-top:0}.subi{text-transform:none;letter-spacing:0;font-weight:500}
.hm .air{margin-left:auto;font-size:11.5px;line-height:14px;color:#d6d5e0;white-space:nowrap}.hm .zone{white-space:nowrap}.c-cols .nine{column-gap:0;margin-inline:6px}.c-cols .nine{grid-template-columns:minmax(0,1.6fr) minmax(0,1fr) minmax(0,1fr)}.c-cols .cell .k{letter-spacing:.5px}.c-cols .cell{padding:0 2px 0 6px}.c-cols .cell:nth-child(3n+1){padding-left:4px}.c-cols .cell:not(:nth-child(3n+1)){border-left:1px dashed #ffffff1f}
`;
const page=(k,o)=>`<!doctype html><html lang=en><meta charset=utf8><style>${css}${css3}</style><h2>${k}</h2>`+pick.map(r=>cardI(r,o)).join('');
V.forEach(([k,o],i)=>fs.writeFileSync(`k${i+1}.html`,page(k,o)));
const slides=V.map(([k,o],i)=>`<section class=slide ${i?'hidden':''} aria-label="${k}"><div class=cards>${pick.map(r=>cardI(r,o)).join('')}</div></section>`).join('');
fs.mkdirSync('/home/user/Hurghada_Resorts_v1/docs/redesign/k-fields',{recursive:true});
fs.writeFileSync('/home/user/Hurghada_Resorts_v1/docs/redesign/k-fields/index.html',`<!doctype html><html lang=en><meta charset=utf8><meta name=viewport content="width=device-width,initial-scale=1"><title>J5 refined · K1–K3</title><style>${css}${css3}
body{padding:0;min-height:100vh}.bar{position:sticky;top:0;z-index:5;display:flex;align-items:center;gap:10px;padding:10px 14px;background:#0f1015ee;backdrop-filter:blur(8px);border-bottom:1px solid #22242e}
.bar h1{margin:0;font-size:15px;line-height:20px}.bar p{margin:0;font-size:12px;color:#a9a9b8}.bar .t{flex:1;min-width:0}
.nav{width:36px;height:36px;border-radius:10px;border:1px solid #33354a;background:#1b1c25;color:#ecebf3;font-size:16px;cursor:pointer}
.dots{display:flex;gap:4px;justify-content:center;padding:8px 0 0}.dots button{min-width:32px;height:24px;border-radius:6px;border:0;background:#22242e;color:#a9a9b8;font:600 11px system-ui;cursor:pointer}.dots button[aria-current=true]{background:#a99cf0;color:#121318}
.cards{width:390px;max-width:100%;margin:0 auto;padding:12px}.hint{text-align:center;font-size:11px;color:#6f7080;padding:4px 0 12px}kbd{border:1px solid #3a3c4a;border-radius:4px;padding:0 4px;font:inherit}</style>
<div class=bar><button class=nav id=prev aria-label="Previous">←</button><div class=t><h1 id=ttl></h1><p id=note></p></div><button class=nav id=next aria-label="Next">→</button></div>
<div class=dots>${V.map(([k],i)=>`<button data-go=${i} aria-label="${k}">K${i+1}</button>`).join('')}</div><p class=hint><kbd>←</kbd> <kbd>→</kbd> to switch · <kbd>1</kbd>–<kbd>3</kbd> to jump</p>${slides}
<script>const T=${JSON.stringify(V.map(v=>v[0]))},N=${JSON.stringify(V.map(v=>v[2]))};let i=0;const S=[...document.querySelectorAll('.slide')],D=[...document.querySelectorAll('[data-go]')];
function show(n){i=(n+S.length)%S.length;S.forEach((s,j)=>s.hidden=j!==i);D.forEach((d,j)=>d.setAttribute('aria-current',j===i));ttl.textContent=T[i]+'  ('+(i+1)+'/'+S.length+')';note.textContent=N[i];scrollTo(0,0);history.replaceState(null,'','#K'+(i+1));}
addEventListener('keydown',e=>{if(e.key==='ArrowRight'){show(i+1);e.preventDefault();}else if(e.key==='ArrowLeft'){show(i-1);e.preventDefault();}else if(/^[1-3]$/.test(e.key))show(+e.key-1);});
prev.onclick=()=>show(i-1);next.onclick=()=>show(i+1);D.forEach(d=>d.onclick=()=>show(+d.dataset.go));show(Math.max(0,(+location.hash.slice(2)||1)-1));focus();</script>`);
