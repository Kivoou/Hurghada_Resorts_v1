import fs from 'node:fs';
const R = JSON.parse(fs.readFileSync('/home/user/Hurghada_Resorts_v1/src/data/resorts_master.json','utf8'));
const pick = ['Arabella Azur','Casa Cook El Gouna','DoubleTree by Hilton Mangroovy El Gouna Resort','Selena Bay beach resort'].map(n=>R.find(r=>r.name===n));
const S={'Friendly, attentive service':'Friendly service','Food described as tasty and varied':'Tasty, varied food','Direct reef access for snorkelling and diving':'Reef at the door',
'Dining variety and consistency could be better':'Uneven dining','Strict dress code in restaurants and pool areas':'Strict dress code','Guest feedback described as mixed':'Mixed reviews',
'Warm, attentive service':'Warm service','Food praised as high quality':'High‑quality food','Calm, stylish design for relaxing':'Calm design',
'Occasional room-service and maintenance slips':'Upkeep slips','Beach area closes in the evening':'Beach shuts at dusk','Insects can get into rooms':'Insects in rooms',
'Guests praise attentive service':'Attentive service','Spacious rooms with comfortable beds':'Roomy, comfy rooms','Buffet breakfast and pool bar liked':'Good breakfast & bar'};
const sh=t=>S[t]??t;
const top=l=>[...(l??[])].sort((a,b)=>b.n-a.n).slice(0,3);
const N=n=>n==null?'':n>=1000?(n/1000).toFixed(n>=10000?0:1)+'k':String(n);
const F=r=>r.research?.facts??{};
const band=s=>s==null?'u':s>=85?'a':s>=75?'b':'c';
const bandW=s=>s==null?'Not yet rated':s>=85?'Excellent':s>=75?'Very good':'Good';
const CODE={'El Gouna':'EGN','Hurghada North':'HRN','Hurghada Downtown':'HRD','Hurghada South':'HRS','Sahl Hasheesh':'SHS','Makadi Bay':'MKB','Soma Bay':'SMB','Safaga':'SGA'};
const PW={1:'Budget',2:'Mid-range',3:'Upscale',4:'Luxury'};
const rank=r=>{if(r.composite_score==null)return null;const z=R.filter(x=>x.zone===r.zone&&x.composite_score!=null).sort((a,b)=>b.composite_score-a.composite_score);return {n:z.indexOf(r)+1,of:z.length};};
const outlets=r=>{const d=F(r).dining?.v;return d?Object.values(d).reduce((a,b)=>a+b.n,0):null;};
const rates=r=>[['Google','google',5],['HolidayCheck','hc',6],['Tripadvisor','ta',5]].map(([name,k,s])=>({name,s,v:r[k+'_rating'],c:r[k+'_count']}));
const eur=(t,word=true)=>t==null?'<span class=unk>Unknown</span>':`<span class=eur aria-label="Price ${t} of 4">${'€'.repeat(t)}<span class=eo>${'€'.repeat(4-t)}</span></span>${word?` <span class=pw>${PW[t]}</span>`:''}`;
const val=v=>v==null||v===''?'<span class=unk>Unknown</span>':v;
const km=v=>v<10?v.toFixed(1):Math.round(v);
const stars=r=>r.stars?`<span class=stars role=img aria-label="${r.stars} stars">${'★'.repeat(r.stars)}</span>`:'';
const town=r=>r.distances.town_km!=null?`${km(r.distances.town_km)} km to ${r.distances.town.split(' (')[0]}`:null;
const sea=r=>r.selection?.coast_distance_m!=null?`${r.selection.coast_distance_m} m`:null;
const tags=r=>[r.decision_tags.beach_type&&({lagoon:'Lagoon',sandy:'Sandy beach',house_reef:'House reef',pontoon:'Pontoon',mixed:'Sand & reef'})[r.decision_tags.beach_type],...r.decision_tags.guest_profile.map(g=>({adults_only:'Adults only',couples:'Couples',kitesurfers:'Kitesurfers',families:'Families',divers:'Divers'})[g]??g)].filter(Boolean);
const FAC=[['spa','Spa'],['kids_club','Kids club'],['aqua_park','Aqua park'],['gym','Gym'],['dive_centre','Dive'],['kite_centre','Kite']];
const fac=r=>FAC.map(([k,l])=>({l,s:F(r)[k]?.v===true?'y':F(r)[k]?.v===false?'n':'u'}));
const built=r=>F(r).year_built?`${F(r).year_built.v}${F(r).renovation?` · ren. ${F(r).renovation.v}`:''}`:null;
const bars=(id)=>{let h=0;for(const ch of id)h=(h*31+ch.charCodeAt(0))>>>0;let s='';for(let i=0;i<34;i++){h=(h*1103515245+12345)>>>0;s+=`<i style="width:${1+(h>>>28)%3}px"></i>`;}return `<span class=bc aria-hidden=true>${s}</span>`;};

/* rating capsule: name + count on a line, capsule filled to rating/scale with value inside */
const cap=x=>x.v==null
 ?`<div class="rt none"><div class=rh><span>${x.name}</span></div><div class=cp><span class=nd>No rating yet</span></div></div>`
 :`<div class=rt role=img aria-label="${x.name} ${x.v.toFixed(1)} of ${x.s}, ${x.c} reviews"><div class=rh><span>${x.name}</span><span class=rc>${N(x.c)}</span></div><div class=cp><i style="width:${(x.v/x.s*100).toFixed(1)}%"></i><b>${x.v.toFixed(1)}<small>/${x.s}</small></b></div></div>`;
const scoreBlock=(r,o={})=>{const rk=rank(r);return `<div class=sb><span class=k>Score</span><div class=sv>${r.composite_score==null?'<span class=dash aria-label="Not yet rated">–</span>':Math.round(r.composite_score)}</div><div class=bw>${bandW(r.composite_score)}</div>${o.norank?'':`<div class=rk>${rk?`#${rk.n} of ${rk.of} in area`:'Not ranked'}</div>`}</div>`;};
const route=r=>`<div class=route aria-label="${km(r.distances.airport_km)} km from Hurghada airport to ${r.zone}"><span class=ap><b>HRG</b><small>Airport</small></span><span class=ln><i></i><em>✈ ${km(r.distances.airport_km)} km</em><i></i></span><span class=ap><b>${CODE[r.zone]}</b><small>${r.zone}</small></span></div>`;
const field=(l,v,sub)=>`<div class=fd><span class=k>${l}</span><span class=v>${val(v)}</span>${sub&&v!=null?`<span class=sub>${sub}</span>`:''}</div>`;
const tf=r=>field('Town',r.distances.town_km!=null?`${km(r.distances.town_km)} km`:null,r.distances.town?.split(' (')[0]);
const verdict=r=>{if(!r.research)return `<p class=nr>Guest comments not researched yet</p>`;const p=top(r.research.upsides),c=top(r.research.downsides);
 const L=(l,e)=>l.length?l.map(x=>`<li>${sh(x.t)}</li>`).join(''):`<li class=none>${e}</li>`;
 return `<div class=vd><div class=up><span class=k>Top</span><ul>${L(p,'None reported')}</ul></div><div class=dn><span class=k>Flop</span><ul>${L(c,'None reported')}</ul></div></div>`;};
const acts=`<div class=acts><button aria-label="Add to shortlist">♡</button><button aria-label="Add to compare">⇄</button></div>`;

const V={
 /* 1 · Signature: the reference version */
 'V1 · Signature': r=>`<article class="pass v1 ${band(r.composite_score)}"><aside class=stub>${scoreBlock(r)}<div class=rts>${rates(r).map(cap).join('')}</div></aside><div class=perf aria-hidden=true></div>
  <main class=body><header><h3>${r.name}</h3>${stars(r)}</header>${route(r)}
  <div class=grid>${tf(r)}${field('Sea',sea(r))}${field('Price',eur(r.price_tier,false))}${field('Board',r.food_concept)}${field('Rooms',F(r).rooms?.v)}${field('Dining',outlets(r)&&`${outlets(r)} outlets`)}</div>${verdict(r)}</main></article>`,
 /* 2 · Compact: lower height for long lists */
 'V2 · Compact': r=>`<article class="pass v2 ${band(r.composite_score)}"><aside class=stub>${scoreBlock(r,{norank:true})}<div class=rts>${rates(r).map(cap).join('')}</div></aside><div class=perf aria-hidden=true></div>
  <main class=body><header><h3>${r.name}</h3>${stars(r)}</header>
  <p class=line><b>${r.zone}</b> · ✈ ${km(r.distances.airport_km)} km${town(r)?` · ${town(r)}`:''}${sea(r)?` · sea ${sea(r)}`:''}</p>
  <p class=line>${r.price_tier==null?'<span class=unk>Price unknown</span>':eur(r.price_tier)} · ${r.food_concept??'<span class=unk>Board unknown</span>'}${F(r).rooms?` · ${F(r).rooms.v} rooms`:''}</p>${verdict(r)}</main></article>`,
 /* 3 · Paper: printed-ticket look on ivory stock */
 'V3 · Paper': r=>`<article class="pass v3 ${band(r.composite_score)}"><aside class=stub>${scoreBlock(r)}<div class=rts>${rates(r).map(cap).join('')}</div>${bars(r.id)}<span class=tid>${r.id.toUpperCase()}</span></aside><div class=perf aria-hidden=true></div>
  <main class=body><span class=k>Resort</span><header><h3>${r.name}</h3>${stars(r)}</header>${route(r)}
  <div class=grid>${tf(r)}${field('Sea',sea(r))}${field('Price',eur(r.price_tier,false))}${field('Board',r.food_concept)}${field('Rooms',F(r).rooms?.v)}${field('Built',built(r))}</div>${verdict(r)}</main></article>`,
 /* 4 · Amenities: facility tags as luggage labels */
 'V4 · Amenities': r=>`<article class="pass v4 ${band(r.composite_score)}"><aside class=stub>${scoreBlock(r)}<div class=rts>${rates(r).map(cap).join('')}</div></aside><div class=perf aria-hidden=true></div>
  <main class=body><header><h3>${r.name}</h3>${stars(r)}</header>${route(r)}
  <div class=grid>${field('Price',eur(r.price_tier,false))}${field('Board',r.food_concept)}${field('Rooms',F(r).rooms?.v)}</div>
  <ul class=fac aria-label=Facilities>${fac(r).map(f=>`<li class=${f.s}><span aria-hidden=true>${f.s==='y'?'✓':f.s==='n'?'✕':'?'}</span>${f.l}<span class=sr> ${f.s==='y'?'yes':f.s==='n'?'no':'unknown'}</span></li>`).join('')}</ul>
  ${tags(r).length?`<p class=tg>${tags(r).join(' · ')}</p>`:''}${verdict(r)}</main></article>`,
 /* 5 · First class: score-band stub, gold details, action buttons */
 'V5 · First class': r=>`<article class="pass v5 ${band(r.composite_score)}"><aside class=stub>${scoreBlock(r)}<div class=rts>${rates(r).map(cap).join('')}</div>${acts}</aside><div class=perf aria-hidden=true></div>
  <main class=body><header><h3>${r.name}</h3>${stars(r)}</header>${route(r)}
  <div class=grid>${tf(r)}${field('Sea',sea(r))}${field('Price',r.price_tier==null?null:eur(r.price_tier,false),PW[r.price_tier])}${field('Board',r.food_concept)}${field('Rooms',F(r).rooms?.v)}${field('Dining',outlets(r)&&`${outlets(r)} outlets`)}</div>
  ${tags(r).length?`<p class=tg>${tags(r).map(t=>`<span>${t}</span>`).join('')}</p>`:''}${verdict(r)}</main></article>`,
};

const css=`
*{box-sizing:border-box}
body{margin:0;background:#0f1015;color:#ecebf3;font:400 12px/16px Inter,-apple-system,"Segoe UI",system-ui,sans-serif;padding:16px 12px;font-feature-settings:"tnum" 1,"cv11" 1;-webkit-font-smoothing:antialiased}
h2{font:600 12px/16px system-ui;letter-spacing:.6px;text-transform:uppercase;color:#a99cf0;margin:0 0 12px}
:root{--a:#7ad9a8;--b:#e8c46c;--c:#f0a08c;--u:#6c6e7c;--ink2:#a9a9b8;--ink3:#8c8c9c;--line:#2a2c37;--up:#7ad9a8;--dn:#f0a08c}
.a{--t:var(--a)}.b{--t:var(--b)}.c{--t:var(--c)}.u{--t:var(--u)}
.pass{display:grid;grid-template-columns:108px 0 1fr;margin-bottom:12px;border-radius:16px;position:relative;filter:drop-shadow(0 6px 14px #0008)}
.stub{background:#20223a;border-radius:16px 0 0 16px;padding:12px 10px 12px 12px;display:flex;flex-direction:column;gap:12px}
.body{background:#1b1c25;border-radius:0 16px 16px 0;padding:12px 12px 12px 14px;min-width:0;display:flex;flex-direction:column;gap:10px}
/* perforation with notches */
.perf{position:relative;width:0;border-left:2px dashed #0f1015;z-index:1;margin-left:-1px}
.stub{-webkit-mask:radial-gradient(circle 8px at 100% 0,#0000 97%,#000) top/100% 51% no-repeat,radial-gradient(circle 8px at 100% 100%,#0000 97%,#000) bottom/100% 51% no-repeat}.body{-webkit-mask:radial-gradient(circle 8px at 0 0,#0000 97%,#000) top/100% 51% no-repeat,radial-gradient(circle 8px at 0 100%,#0000 97%,#000) bottom/100% 51% no-repeat}.perf{margin-block:10px}
.k{display:block;font-size:10px;line-height:12px;letter-spacing:.9px;text-transform:uppercase;color:var(--ink3);font-weight:600}
/* score */
.sv{font:700 32px/32px ui-rounded,"SF Pro Rounded",Inter,system-ui;color:var(--t);margin-top:4px;letter-spacing:-.5px}.dash{color:var(--u)}
.bw{font-size:12px;line-height:16px;font-weight:600;color:#ecebf3;margin-top:2px}.rk{font-size:11px;line-height:14px;color:var(--ink2)}
/* capsules */
.rts{display:flex;flex-direction:column;gap:8px}
.rh{display:flex;justify-content:space-between;gap:4px;align-items:baseline;font-size:10px;line-height:12px;color:var(--ink2);margin-bottom:3px}.rc{color:var(--ink3)}
.cp{position:relative;height:18px;border-radius:9px;background:#ffffff12;overflow:hidden;display:flex;align-items:center}
.cp i{position:absolute;inset:0 auto 0 0;border-radius:9px;background:var(--t)}
.cp b{position:relative;padding-left:8px;font-size:11px;line-height:12px;font-weight:700;color:#121318}.cp b small{font-size:9.5px;font-weight:600;opacity:.75}
.rt.none .cp{background:none;box-shadow:inset 0 0 0 1px #4a4c5b;}.nd{font-size:10px;color:var(--ink3);padding-left:8px}
/* body */
header{display:flex;justify-content:space-between;align-items:flex-start;gap:8px}
h3{margin:0;font-size:15px;line-height:19px;font-weight:700;letter-spacing:-.2px;text-wrap:balance}
.stars{color:#e8c46c;font-size:10px;line-height:19px;letter-spacing:-.5px;white-space:nowrap;flex:none}
.route{display:grid;grid-template-columns:auto 1fr auto;align-items:center;gap:8px}
.ap b{display:block;font:700 15px/16px ui-monospace,"SF Mono",Menlo,monospace;letter-spacing:.5px}.ap small{display:block;font-size:10px;line-height:12px;color:var(--ink3)}.ap:last-child{text-align:right}
.ln{display:flex;align-items:center;gap:6px;color:var(--ink2);font-size:11px;white-space:nowrap}.ln i{flex:1;height:0;border-top:1px dashed #4a4c5b}.ln em{font-style:normal}
.grid{display:grid;grid-template-columns:minmax(0,1.3fr) minmax(0,.8fr) minmax(0,1fr);gap:8px 10px;padding:10px 0;border-block:1px solid var(--line)}
.fd .sub{display:block;font-size:11px;line-height:14px;color:var(--ink2)}.fd .v{display:block;font-size:12px;line-height:16px;font-weight:600;margin-top:2px}
.eur{color:#c8baff;font-weight:700;letter-spacing:.5px}.eo{opacity:.28}.pw{color:var(--ink2);font-weight:500}.unk{color:var(--ink3);font-weight:500}
.vd{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}.vd ul{list-style:none;margin:4px 0 0;padding:0}.vd li{font-size:12px;line-height:16px;padding-left:12px;position:relative}.vd li+li{margin-top:2px}
.vd .up .k{color:var(--up)}.vd .dn .k{color:var(--dn)}.vd .up li:before,.vd .dn li:before{position:absolute;left:0;font-weight:700}.vd .up li:before{content:'+';color:var(--up)}.vd .dn li:before{content:'−';color:var(--dn)}
.vd li.none{color:var(--ink3);padding-left:0}.vd li.none:before{content:''!important}.nr{margin:0;color:var(--ink3);font-size:12px}
/* V1 accent bar on stub */
.v1 .stub{box-shadow:inset 3px 0 0 var(--t)}
/* V2 compact */
.v2 .body{gap:6px}.v2 .stub{gap:10px;padding-block:10px}.v2 .body{padding-block:10px}
.v2 .line{margin:0;font-size:12px;line-height:16px;color:#d6d5e0}.v2 .vd{margin-top:4px}.v2 .vd ul{margin-top:2px}
/* V3 paper */
.v3{--ink2:#5b5866;--ink3:#5a5664;--line:#d9d2c3;filter:drop-shadow(0 6px 14px #000a)}
.v3 .stub{background:#efe6d3;color:#24212b}.v3 .body{background:#f8f3e8;color:#24212b}
.v3 .perf{border-left-color:#c9bfa9}.v3 .bw{color:#24212b}.v3 .sv{color:#24212b}
.v3 .cp{background:#24212b14}.v3 .cp i{background:#2e5e4e}.v3.b .cp i{background:#8a6414}.v3 .cp b{color:#fff}.v3 .rt.none .cp{box-shadow:inset 0 0 0 1px #b4ab99}
.v3 .eur{color:#4b3a9a}.v3 .stars{color:#7d5a10}.v3 .ln i{border-color:#b4ab99}.v3 .vd .up .k,.v3 .vd .up li:before{color:#1f7a4f}.v3 .vd .dn .k,.v3 .vd .dn li:before{color:#b2452b}
.v3 .sb{border-bottom:1px solid #d9d2c3;padding-bottom:10px}.v3.a .sv{color:#1a6b45}.v3.b .sv{color:#8a6414}
.bc{display:flex;gap:1px;height:22px;margin-top:auto}.bc i{background:#24212b;height:100%}.tid{font:600 10px/12px ui-monospace,monospace;letter-spacing:1.5px;color:#5a5664;margin-top:-6px}
/* V4 amenities */
.v4 .fac{list-style:none;margin:0;padding:0;display:flex;flex-wrap:wrap;gap:6px}
.v4 .fac li{display:inline-flex;align-items:center;gap:4px;height:22px;padding:0 8px 0 6px;border-radius:6px;font-size:11px;font-weight:600;border:1px solid transparent;position:relative}
.v4 .fac li:after{content:'';position:absolute;left:-3px;top:8px;width:5px;height:5px;border-radius:50%;background:#1b1c25}
.v4 .fac .y{background:#7ad9a822;color:#a6ecc7;border-color:#7ad9a855}.v4 .fac .n{color:#c7a39a;border-color:#f0a08c44;text-decoration:line-through}.v4 .fac .u{color:var(--ink3);border:1px dashed #4a4c5b}
.v4 .tg{margin:0;font-size:11px;line-height:14px;color:var(--ink2)}.sr{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0)}
/* V5 first class */
.v5 .stub{background:linear-gradient(160deg,color-mix(in oklab,var(--t) 92%,#fff),color-mix(in oklab,var(--t) 75%,#000));color:#121318;--ink2:#2b2c36;--ink3:#3a3b46}
.v5.u .stub{background:linear-gradient(160deg,#4a4c5a,#30313c);color:#ecebf3;--ink2:#c9c9d6;--ink3:#b4b4c2}
.v5 .sv,.v5 .bw{color:inherit}.v5 .sv{font-size:36px;line-height:36px}.v5 .cp{background:#12131826}.v5 .cp i{background:#121318}.v5 .cp b{color:#fff}.v5 .rt.none .cp{box-shadow:inset 0 0 0 1px #12131866}
.v5.u .rt.none .cp{box-shadow:inset 0 0 0 1px #ffffff40}
.v5 .body{background:linear-gradient(180deg,#1f2029,#1a1b23)}.v5 h3{font-size:16px;line-height:20px}
.v5 .tg{display:flex;flex-wrap:wrap;gap:4px;margin:0}.v5 .tg span{font-size:11px;line-height:14px;padding:3px 8px;border-radius:999px;background:#ffffff0d;color:#d6d5e0;box-shadow:inset 0 0 0 1px #ffffff14}
.acts{display:flex;gap:6px;margin-top:auto}.acts button{flex:1;height:32px;border-radius:10px;border:0;background:#12131822;color:inherit;font-size:15px}
.v5.u .acts button{background:#ffffff14}
.v5 .grid{border-color:#e8c46c2a}.v5 .k{letter-spacing:1.1px}`;
const page=(k,f)=>`<!doctype html><html lang=en><meta charset=utf8><style>${css}</style><h2>${k}</h2>`+pick.map(f).join('');
let i=0;for(const [k,f] of Object.entries(V))fs.writeFileSync(`d${++i}.html`,page(k,f));
