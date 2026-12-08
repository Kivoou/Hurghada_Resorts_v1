import fs from 'node:fs';
const R=JSON.parse(fs.readFileSync('/home/user/Hurghada_Resorts_v1/src/data/resorts_master.json','utf8'));
const RATED=R.filter(x=>x.composite_score!=null).sort((a,b)=>b.composite_score-a.composite_score);
const km=v=>v<10?v.toFixed(1):Math.round(v);const fmt=n=>n.toLocaleString('en-GB');
const PW={1:'Budget',2:'Mid-range',3:'Upscale',4:'Luxury'};
const LV={A:['Verified',3],B:['Sourced',2],C:['Single source',1],E:['Estimate',0],X:['Conflict',0]};
const DINE={restaurants:'Restaurants',buffet:'Buffet restaurants',a_la_carte:'À la carte',bars:'Bars',cafes:'Cafés'};
const AI={included:'included',extra:'extra charge','n/a':'not stated'};
const host=u=>{try{return new URL(u).hostname.replace(/^www\.|^app\.|^guide\./,'').split('.')[0]}catch{return u}};
const pct=(r,get,better)=>{const v=get(r);if(v==null)return null;const others=R.filter(x=>x!==r&&get(x)!=null);const beat=others.filter(x=>better==='low'?v<get(x):v>get(x)).length;return {v,p:beat/others.length,n:others.length+1};};
function sheet(r){
 const F=r.research?.facts??{};const band=r.composite_score==null?['u','Not yet rated']:r.composite_score>=85?['a','Excellent']:r.composite_score>=75?['b','Very good']:['c','Good'];
 const rank=r.composite_score==null?null:RATED.indexOf(r)+1;const zone=RATED.filter(x=>x.zone===r.zone);const zr=rank?zone.indexOf(r)+1:null;
 const rates=[['Google',r.google_rating,r.google_count,5],['HolidayCheck',r.hc_rating,r.hc_count,6],['Tripadvisor',r.ta_rating,r.ta_count,5]];
 const total=rates.reduce((a,[,v,c])=>a+(v!=null?c:0),0);
 const seg=(v,s)=>`<span class=sg>${Array.from({length:s},(_,i)=>`<i><u style="width:${v==null?0:Math.max(0,Math.min(1,v-i))*100}%"></u></i>`).join('')}</span>`;
 const ev=l=>l?`<span class="ev l${l}" role=img aria-label="Evidence: ${LV[l][0]}" title="${LV[l][0]}">${[0,1,2].map(i=>`<i class=${i<LV[l][1]?'on':''}></i>`).join('')}</span>`:'';
 const unk='<span class=unk>—</span>';
 const town=r.distances.town?.split(' (')[0];const outlets=F.dining?Object.values(F.dining.v).reduce((a,b)=>a+b.n,0):null;
 const fam=F.min_age?.v?['Adults',`${F.min_age.v}+ only`]:r.decision_tags.guest_profile.includes('adults_only')?['Adults','only']:F.kids_club?.v?['Kids club',null]:[null,null];
 const well=[F.spa?.v&&'Spa',F.gym?.v&&'Gym'].filter(Boolean).join(', ')||null;
 const cell=(l,v,sub)=>`<div class=cell><span class=k>${l}</span><span class=v>${v??unk}</span>${sub&&v!=null?`<span class=sub>${sub}</span>`:''}</div>`;
 const eur=t=>t==null?null:`<span class=eur>${'€'.repeat(t)}<span class=eo>${'€'.repeat(4-t)}</span></span>`;
 const stars=r.stars?`<span class=chip role=img aria-label="${r.stars} of 5 stars">${'★'.repeat(r.stars)}<span class=off>${'★'.repeat(5-r.stars)}</span></span>`:`<span class=chip role=img aria-label="Stars unknown" title="Stars unknown"><span class=off>★★★★★</span></span>`;
 const row=(l,v,{sub,lvl,note}={})=>`<div class=lr><span class=lk>${l}</span><span class=lv>${v??unk}${sub&&v!=null?`<small>${sub}</small>`:''}</span><span class=le>${v!=null?ev(lvl):''}</span>${note?`<span class=ln>${note}</span>`:''}</div>`;
 const sec=(t,body,aside='')=>`<section class=sec><div class=sh><h2 class=k>${t}</h2>${aside}</div>${body}</section>`;
 const say=(l,cls)=>l.length?`<ul class="say ${cls}">${[...l].sort((a,b)=>b.n-a.n).map(x=>`<li><span class=tk></span><span class=tx>${x.t}</span><span class=meta><span class=mt role=img aria-label="${x.n} source${x.n>1?'s':''}">${[0,1,2].map(i=>`<i class=${i<x.n?'on':''}></i>`).join('')}</span>${[...new Set(x.src.map(host))].join(' · ')}</span></li>`).join('')}</ul>`:`<p class=none>None reported</p>`;
 // comparison vs all resorts
 const cmp=[['Score',x=>x.composite_score,'high',v=>Math.round(v),'rated higher than'],['To the sea',x=>x.selection?.coast_distance_m,'low',v=>`${v} m`,'closer to the sea than'],['To town',x=>x.distances.town_km,'low',v=>`${km(v)} km`,'closer to town than'],
  ['To airport',x=>x.distances.airport_km,'low',v=>`${km(v)} km`,'closer to the airport than'],['Rooms',x=>x.research?.facts?.rooms?.v,'none',v=>v,'more rooms than'],['Site size',x=>x.selection?.footprint_ha,'none',v=>`${v} ha`,'larger than']]
  .map(([l,get,b,f,phrase])=>{const p=pct(r,get,b==='none'?'high':b);return p?`<div class=cr><span class=lk>${l}</span><span class=cv>${f(p.v)}</span><span class=track><i style="left:${(p.p*100).toFixed(0)}%"></i></span><span class=cp>${phrase} <b>${Math.round(p.p*100)}%</b></span></div>`:`<div class=cr><span class=lk>${l}</span><span class=cv>${unk}</span><span class=track off></span><span class=cp>Not known</span></div>`;}).join('');
 const FAC=[['spa','Spa'],['gym','Gym'],['kids_club','Kids club'],['aqua_park','Aqua park'],['dive_centre','Dive centre'],['kite_centre','Kite centre']];
 const facs=`<ul class=fac>${FAC.map(([k,l])=>{const f=F[k];const s=f?.v===true?'y':f?.v===false?'n':'u';return `<li class=${s}><span class=tk></span><span>${l}</span>${s==='y'?ev(f.lvl):''}<span class=sr>${s==='y'?' confirmed':s==='n'?' not available':' unknown'}</span>${f?.note?`<small>${f.note}</small>`:''}</li>`;}).join('')}</ul>`;
 const dineRows=F.dining?Object.entries(F.dining.v).map(([k,{n,ai}])=>row(DINE[k]??k,n,{sub:`in board: ${AI[ai]??ai}`})).join(''):row('Outlets',null);
 // data quality
 const known=[r.price_tier,r.food_concept,F.rooms,F.dining,F.year_built,r.stars,r.decision_tags.beach_type,r.decision_tags.guest_profile.length||null,F.spa??F.gym,F.kids_club??F.min_age,F.aqua_park,r.website??F.website].filter(x=>x!=null).length;
 const lvls=[r.levels?.price_tier,r.levels?.food_concept,r.levels?.guest_profile,r.levels?.beach_type,...Object.values(F).map(f=>f.lvl)].filter(Boolean);
 const lc=Object.fromEntries(Object.keys(LV).map(k=>[k,lvls.filter(x=>x===k).length]));
 const srcs=[...Object.entries(F).flatMap(([k,f])=>(f.src??[]).map(u=>[k.replace(/_/g,' '),u])),...r.sources.map(s=>[s.claim,s.url]),...(r.research?.upsides??[]).concat(r.research?.downsides??[]).flatMap(x=>x.src.map(u=>['guest comment',u]))];
 const uniq=[...new Map(srcs.map(([l,u])=>[u,[l,u]])).values()];
 const website=r.website??F.website?.v;
 const evl=[['Meal plan',r.levels?.food_concept],['Price',r.levels?.price_tier],['Rooms',F.rooms?.lvl],['Dining',F.dining?.lvl],['Built',F.year_built?.lvl],['Min. age',F.min_age?.lvl],['Guests',r.levels?.guest_profile],['Beach',r.levels?.beach_type],...[['spa','Spa'],['gym','Gym'],['kids_club','Kids club'],['aqua_park','Aqua park'],['dive_centre','Dive'],['kite_centre','Kite']].map(([k,l])=>[l,F[k]?.lvl])].filter(x=>x[1]);
 return `<article class="sheet ${band[0]}">
 <div class=stub><div class=score><span class=k>Score</span><b class=sv>${r.composite_score==null?'–':Math.round(r.composite_score)}</b><span class=bw>${band[1]}</span><span class=rk>${rank?`<b>#${rank}</b> of ${RATED.length}`:'Not ranked'}</span></div>
  <div class=rates>${rates.map(([n,v,c,s])=>`<div class=rr><span class=rn>${n}</span><b>${v==null?'—':v.toFixed(1)}</b>${seg(v,s)}<span class=rc>${v==null?'No rating yet':`${fmt(c)} ratings`}</span></div>`).join('')}<div class=tot>${total?`<b>${fmt(total)}</b> ratings total`:'No ratings yet'}</div></div></div>
 <div class=perf></div>
 <div class=bodyp><header class=hd><h1>${r.name}</h1><div class=hm>${stars}<span class=zone>${r.zone}</span><span class=air>✈ ${km(r.distances.airport_km)} km</span></div></header>
 <div class=grid>${cell('Town',town,r.distances.town_km!=null?`${km(r.distances.town_km)} km`:null)}${cell('Price',eur(r.price_tier),PW[r.price_tier])}${cell('Built',F.year_built?.v,F.renovation?`ren. ${F.renovation.v}`:null)}
  ${cell('Meal plan',r.food_concept)}${cell('Rooms',F.rooms?.v)}${cell('Sea',r.selection?.coast_distance_m!=null?`${r.selection.coast_distance_m} m`:null)}${cell('Dining',outlets?`${outlets} outlets`:null)}${cell('Family',fam[0],fam[1])}${cell('Wellness',well)}</div>
 ${sec('Guests say',r.research?`<div class=say2><h3 class="k up">Top</h3>${say(r.research.upsides,'up')}<h3 class="k dn">Flop</h3>${say(r.research.downsides,'dn')}</div>`:'<p class=none>Guest comments not researched yet</p>',r.research?`<span class=aside>bars = sources</span>`:'')}
 ${sec(`Compared with all ${R.length}`,`<div class=cmp>${cmp}</div>`)}
 ${sec('Who it suits',(r.decision_tags.guest_profile.length||F.min_age||r.decision_tags.beach_type)?row('Guests',r.decision_tags.guest_profile.map(g=>g.replace('_',' ')).join(', ').replace(/^./,c=>c.toUpperCase())||null,{lvl:r.levels?.guest_profile})+row('Minimum age',F.min_age?.v?`${F.min_age.v}+`:null,{lvl:F.min_age?.lvl})+row('Beach',r.decision_tags.beach_type&&({lagoon:'Lagoon',sandy:'Sandy beach',house_reef:'House reef',pontoon:'Pontoon',mixed:'Sand & reef'})[r.decision_tags.beach_type],{lvl:r.levels?.beach_type}):'<p class=none>Not researched yet</p>')}
 ${sec('Dining',dineRows+(F.dining?.note?`<p class=note>${F.dining.note}</p>`:''),F.dining?ev(F.dining.lvl):'')}
 ${sec('Facilities',facs)}
 ${sec('Location',row('Area',r.zone,{sub:zr?`#${zr} of ${zone.length} by score`:null})+row('Site',r.selection?.footprint_ha!=null?`${r.selection.footprint_ha} ha`:null)+row('Coordinates',`${r.geo.lat.toFixed(4)}, ${r.geo.lng.toFixed(4)}`)+row('Status',r.status==='operating'?'Operating':r.status))}
 ${sec('Data quality',`<div class=dq><div><span class=k>Known</span><b>${known} of 12</b> key facts</div>${evl.length?`<div class=evl>${evl.map(([l,lv])=>`<span>${ev(lv)}<span>${l}</span><em>${LV[lv][0]}</em></span>`).join('')}</div>`:''}</div><p class=note>Score: platforms blended on one 0–100 scale, weighted by review count · ratings ${r.ratings_updated??'not yet'} · ${r.research?`researched ${r.research.checked_at}`:'not researched yet'}</p>`)}
 ${sec('Sources',`<p class=src><a href="https://www.openstreetmap.org/${r.osm_ref}">OpenStreetMap</a>${website?` · <a href="${website}">Website</a>`:''}</p>${uniq.length?`<details><summary>${uniq.length} research sources</summary><ul class=sl>${uniq.map(([l,u])=>`<li><span>${l}</span><a href="${u}">${host(u)}</a></li>`).join('')}</ul></details>`:''}`)}
 </div><div class=acts><button>♡ Shortlist</button><button>⇄ Compare</button><button>⌖ Map</button></div></article>`;}
const css=`*{box-sizing:border-box}body{margin:0;background:#0f1015;color:#ecebf3;font:400 12px/16px Inter,-apple-system,system-ui,sans-serif;font-feature-settings:"tnum" 1;-webkit-font-smoothing:antialiased}
:root{--a:#7ad9a8;--b:#e8c46c;--c:#f0a08c;--u:#4a4c5a;--ink2:#b2b2c0;--ink3:#8f8fa0;--up:#7ad9a8;--dn:#f0a08c;--gold:#f2c94c;--line:#ffffff12}.a{--t:var(--a)}.b{--t:var(--b)}.c{--t:var(--c)}.u{--t:var(--u)}
.k{display:block;margin:0;font-size:10px;line-height:12px;letter-spacing:1px;text-transform:uppercase;color:var(--ink3);font-weight:600}
.sheet{width:390px;margin:0 auto;border-radius:20px 20px 0 0;overflow:hidden;position:relative}
.stub{display:grid;grid-template-columns:120px 1fr;gap:16px;padding:16px;background:linear-gradient(160deg,color-mix(in oklab,var(--t) 92%,#fff),color-mix(in oklab,var(--t) 74%,#000));color:#121318;--ink2:#23242d;--ink3:#33343f}
.u .stub{color:#ecebf3;--ink2:#d4d4e0;--ink3:#bdbdca}
.score .sv{display:block;font:800 40px/40px ui-rounded,"SF Pro Rounded",Inter,system-ui;letter-spacing:-1px;margin-top:4px}.score .bw{display:block;font-size:13px;font-weight:700;margin-top:2px}.score .rk{font-size:11px;color:var(--ink2)}.score .rk b{color:inherit}
.rates{display:flex;flex-direction:column;gap:8px}.rr{display:grid;grid-template-columns:1fr auto;row-gap:3px;font-size:10.5px}.rr .rn{font-weight:600;color:var(--ink2)}.rr b{font-size:12px}.rr .sg{grid-column:1/-1}.rr .rc{grid-column:1/-1;font-size:10px;color:var(--ink3)}
.sg{display:grid;grid-auto-flow:column;gap:2px}.sg i{height:8px;border-radius:2px;background:#1213181f;overflow:hidden}.sg u{display:block;height:100%;background:#121318}.u .sg i{background:#ffffff1a}
.tot{font-size:10px;color:var(--ink2);border-top:1px solid #12131826;padding-top:6px}.u .tot{border-color:#ffffff1a}
.perf{height:0;border-top:2px dashed #0f1015;margin:0 12px;position:relative;z-index:1}
.bodyp{background:linear-gradient(180deg,#1f2029,#1a1b23 400px);padding-bottom:72px}
.hd{padding:16px 16px 14px;background:linear-gradient(180deg,#26283a,#1f2029);border-bottom:1px solid var(--line)}
.hd h1{margin:0;font-size:20px;line-height:24px;font-weight:750;letter-spacing:-.3px}.hm{display:flex;align-items:center;gap:8px;margin-top:8px;font-size:12px;color:#b9b9c8}.air{margin-left:auto;color:#d6d5e0}
.chip{color:var(--gold);background:#f2c94c1a;box-shadow:inset 0 0 0 1px #f2c94c55;border-radius:6px;padding:2px 6px;font-size:11px;letter-spacing:1px}.chip .off{color:#ffffff2b}
.grid{display:grid;grid-template-columns:1.6fr 1fr 1fr;row-gap:12px;padding:14px 16px 2px}.cell{padding:0 4px 0 8px;min-width:0}.cell:not(:nth-child(3n+1)){border-left:1px dashed #ffffff1f}.cell:nth-child(3n+1){padding-left:0}
.cell .v{display:block;font-size:12.5px;line-height:16px;font-weight:700;margin-top:3px;white-space:nowrap}.cell .sub{display:block;font-size:10px;line-height:12px;color:var(--ink3)}.unk{color:#6f7080;font-weight:500}
.eur{color:#c8baff;font-weight:800;letter-spacing:.5px}.eo{color:#ffffff2e}
.sec{padding:16px 16px 0;margin-top:14px;border-top:1px solid var(--line)}.sh{display:flex;align-items:baseline;justify-content:space-between;margin-bottom:10px}.aside{font-size:10px;color:var(--ink3)}
.say2 .k{margin:0 0 6px}.say2 .k.up{color:var(--up)}.say2 .k.dn{color:var(--dn);margin-top:12px}
.say{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:8px}.say li{display:grid;grid-template-columns:2px 1fr;column-gap:10px;font-size:12.5px;line-height:17px}.say .tk{border-radius:1px;grid-row:1/3}.say.up .tk{background:var(--up)}.say.dn .tk{background:var(--dn)}
.meta{grid-column:2;display:flex;align-items:center;gap:6px;margin-top:3px;font-size:10px;color:var(--ink3)}.mt{display:inline-flex;gap:2px}.mt i{width:10px;height:3px;border-radius:2px;background:#ffffff1a}.say.up .mt i.on{background:var(--up)}.say.dn .mt i.on{background:var(--dn)}
.none{margin:0;color:var(--ink3)}.note{margin:8px 0 0;font-size:11px;color:var(--ink3)}
.cmp{display:flex;flex-direction:column;gap:9px}.cr{display:grid;grid-template-columns:72px 56px 1fr;column-gap:8px;align-items:center;font-size:12px}.cr .cv{font-weight:700;text-align:right;white-space:nowrap}
.track{position:relative;height:4px;border-radius:2px;background:linear-gradient(90deg,#ffffff0d,#ffffff26)}.track i{position:absolute;top:-3px;width:10px;height:10px;margin-left:-5px;border-radius:50%;background:var(--t);box-shadow:0 0 0 2px #1d1e27}.track.off{background:repeating-linear-gradient(90deg,#ffffff14 0 4px,#0000 4px 8px)}
.cr .cp{grid-column:3;font-size:10px;line-height:12px;color:var(--ink3);margin-top:3px}.cr .cp b{color:var(--ink2)}.cr .lk{grid-row:span 2}.cr .cv{grid-row:span 2}
.lr{display:grid;grid-template-columns:96px 1fr 24px;column-gap:8px;align-items:baseline;padding:7px 0;border-bottom:1px solid var(--line);font-size:12.5px}.lr:last-child{border-bottom:0}
.lk{color:var(--ink2)}.lv{font-weight:700;text-transform:none}.lv small{font-weight:500;color:var(--ink3);font-size:10.5px;margin-left:6px}.le{justify-self:end}.ln{grid-column:2/-1;font-size:10.5px;color:var(--ink3);margin-top:2px}
.ev{display:inline-flex;gap:1.5px;vertical-align:middle}.ev i{width:5px;height:5px;border-radius:1.5px;background:#ffffff1f}.ev i.on{background:#b8aef0}.ev.lE i{background:none;box-shadow:inset 0 0 0 1px #ffffff33}
.fac{list-style:none;margin:0;padding:0;display:grid;grid-template-columns:1fr 1fr;gap:9px 14px}.fac li{display:flex;flex-wrap:wrap;align-items:center;gap:6px;font-size:12.5px}.fac .tk{width:2px;height:12px;border-radius:1px;background:var(--up)}.fac .u{color:#6f7080}.fac .u .tk{background:#ffffff26}.fac small{flex-basis:100%;padding-left:8px;font-size:10px;color:var(--ink3)}
.rt{width:100%;border-collapse:collapse;font-size:12px}.rt th{font-size:10px;letter-spacing:1px;text-transform:uppercase;color:var(--ink3);font-weight:600;text-align:left;padding:0 0 6px}.rt td{padding:7px 0;border-top:1px solid var(--line)}.rt td:nth-child(n+2),.rt th:nth-child(n+2){text-align:right}
.dq{display:flex;flex-direction:column;gap:8px}.dq b{font-weight:700}.dq>div:first-child{display:flex;gap:8px;align-items:baseline;font-size:12.5px}.evl{display:grid;grid-template-columns:1fr 1fr;gap:6px 14px}.evl>span{display:flex;align-items:center;gap:6px;font-size:12px}.evl em{margin-left:auto;font-style:normal;font-size:10px;color:var(--ink3)}.lg{display:grid;grid-template-columns:1fr 1fr;gap:6px;font-size:11.5px;color:var(--ink2)}.lg b{color:#ecebf3;margin-left:2px}
.src{margin:0;font-size:12px}.src a,.sl a{color:#b8aef0}details summary{margin-top:8px;font-size:12px;color:var(--ink2);cursor:pointer}.sl{list-style:none;margin:6px 0 0;padding:0}.sl li{display:flex;justify-content:space-between;gap:8px;padding:4px 0;font-size:11px;border-bottom:1px solid var(--line)}.sl span{color:var(--ink3);text-transform:capitalize}
.acts{position:sticky;bottom:0;display:grid;grid-template-columns:repeat(3,1fr);gap:6px;padding:10px 16px 14px;background:linear-gradient(180deg,#1a1b2300,#1a1b23 30%)}.acts button{height:42px;border-radius:12px;border:0;background:#2a2c3a;color:#ecebf3;font:600 12.5px Inter,system-ui;box-shadow:inset 0 0 0 1px #ffffff1a}
.sr{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}`;
const pick=['Casa Cook El Gouna','Arabella Azur','Selena Bay beach resort'].map(n=>R.find(x=>x.name===n));
pick.forEach((r,i)=>fs.writeFileSync(`m${i+1}.html`,`<!doctype html><html lang=en><meta charset=utf8><style>${css}body{padding:12px 0}</style>${sheet(r)}`));
fs.mkdirSync('/home/user/Hurghada_Resorts_v1/docs/redesign/detail-d1',{recursive:true});
fs.writeFileSync('/home/user/Hurghada_Resorts_v1/docs/redesign/detail-d1/index.html',`<!doctype html><html lang=en><meta charset=utf8><meta name=viewport content="width=device-width,initial-scale=1"><title>Detail · D1 rebuilt</title><style>${css}
.bar{position:sticky;top:0;z-index:5;display:flex;align-items:center;gap:10px;padding:10px 14px;background:#0f1015ee;backdrop-filter:blur(8px);border-bottom:1px solid #22242e}.bar h1{margin:0;font-size:15px}.bar p{margin:2px 0 0;font-size:12px;color:#a9a9b8}.bar .t{flex:1}
.nav{width:36px;height:36px;border-radius:10px;border:1px solid #33354a;background:#1b1c25;color:#ecebf3;font-size:16px;cursor:pointer}.wrap{padding:16px 0 40px}</style>
<div class=bar><button class=nav id=prev aria-label=Previous>←</button><div class=t><h1 id=ttl></h1><p>← → switch resort · 1–3 jump</p></div><button class=nav id=next aria-label=Next>→</button></div>
${pick.map((r,i)=>`<div class=wrap data-s ${i?'hidden':''}>${sheet(r)}</div>`).join('')}
<script>const T=${JSON.stringify(pick.map(r=>r.name))};let i=0;const S=[...document.querySelectorAll('[data-s]')];
function show(n){i=(n+S.length)%S.length;S.forEach((s,j)=>s.hidden=j!==i);ttl.textContent=T[i]+'  ('+(i+1)+'/3)';scrollTo(0,0);}
addEventListener('keydown',e=>{if(e.key==='ArrowRight'){show(i+1);e.preventDefault();}else if(e.key==='ArrowLeft'){show(i-1);e.preventDefault();}else if(/^[1-3]$/.test(e.key))show(+e.key-1);});
prev.onclick=()=>show(i-1);next.onclick=()=>show(i+1);show(0);focus();</script>`);
