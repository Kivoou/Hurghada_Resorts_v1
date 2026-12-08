import fs from 'node:fs';
const R=JSON.parse(fs.readFileSync('/home/user/Hurghada_Resorts_v1/src/data/resorts_master.json','utf8'));
const r=R.find(x=>x.name==='Casa Cook El Gouna');const F=r.research?.facts??{};
const RATED=R.filter(x=>x.composite_score!=null).sort((a,b)=>b.composite_score-a.composite_score);
const rank=RATED.indexOf(r)+1,zone=RATED.filter(x=>x.zone===r.zone),zrank=zone.indexOf(r)+1;
const band=s=>s>=85?['a','Excellent']:s>=75?['b','Very good']:['c','Good'];const [bc,bw]=band(r.composite_score);
const km=v=>v<10?v.toFixed(1):Math.round(v);const fmt=n=>n.toLocaleString('en-GB');
const PW={1:'Budget',2:'Mid-range',3:'Upscale',4:'Luxury'};
const eur=t=>t==null?'—':`<span class=eur>${'€'.repeat(t)}<span class=eo>${'€'.repeat(4-t)}</span></span>`;
const town=r.distances.town.split(' (')[0];
const dining=F.dining?.v?Object.entries(F.dining.v).map(([k,v])=>`${v.n} ${k}`).join(' · '):null;
const outlets=F.dining?Object.values(F.dining.v).reduce((a,b)=>a+b.n,0):null;
const FAC=[['spa','Spa'],['gym','Gym'],['kids_club','Kids club'],['aqua_park','Aqua park'],['dive_centre','Dive centre'],['kite_centre','Kite centre']].map(([k,l])=>({l,s:F[k]?.v===true?'y':F[k]?.v===false?'n':'u'}));
const rates=[['Google',r.google_rating,r.google_count,5],['HolidayCheck',r.hc_rating,r.hc_count,6],['Tripadvisor',r.ta_rating,r.ta_count,5]];
const total=rates.reduce((a,[,v,c])=>a+(v!=null?c:0),0);
const ups=[...r.research.upsides].sort((a,b)=>b.n-a.n),downs=[...r.research.downsides].sort((a,b)=>b.n-a.n);
const tags=['Lagoon beach','Adults only','Couples','Kitesurfers'];
const fam=F.min_age?.v?`Adults ${F.min_age.v}+ only`:F.kids_club?.v?'Kids club':'—';
const well=[F.spa?.v&&'Spa',F.gym?.v&&'Gym'].filter(Boolean).join(', ')||'—';
const srcN=new Set([...Object.values(F).flatMap(f=>f.src??[]),...ups.flatMap(x=>x.src),...downs.flatMap(x=>x.src)]).size;
/* shared atoms in the K2 language */
const seg=(v,s)=>`<span class=sg>${Array.from({length:s},(_,i)=>`<i><u style="width:${v==null?0:Math.max(0,Math.min(1,v-i))*100}%"></u></i>`).join('')}</span>`;
const rateRows=()=>rates.map(([n,v,c,s])=>`<div class=rr><span class=rn>${n}</span><b>${v==null?'—':v.toFixed(1)}</b>${seg(v,s)}<span class=rc>${v==null?'No rating yet':`${fmt(c)} ratings`}</span></div>`).join('');
const meter=n=>`<span class=mt role=img aria-label="${n} source${n>1?'s':''}">${[0,1,2].map(i=>`<i class=${i<n?'on':''}></i>`).join('')}</span>`;
const say=(l,cls)=>`<ul class="say ${cls}">${l.map(x=>`<li><span class=tk></span><span class=tx>${x.t}</span>${meter(x.n)}</li>`).join('')||'<li class=none>None reported</li>'}</ul>`;
const facs=()=>`<ul class=fac>${FAC.map(f=>`<li class=${f.s}><span class=tk></span>${f.l}<span class=sr>${f.s==='y'?' confirmed':' unknown'}</span></li>`).join('')}</ul>`;
const cell=(l,v,sub)=>`<div class=cell><span class=k>${l}</span><span class=v>${v??'<span class=unk>—</span>'}</span>${sub?`<span class=sub>${sub}</span>`:''}</div>`;
const FACTS={town:cell('Town',town,`${km(r.distances.town_km)} km`),price:cell('Price',eur(r.price_tier),PW[r.price_tier]),built:cell('Built',F.year_built?.v,F.renovation?`ren. ${F.renovation.v}`:null),
 meal:cell('Meal plan',r.food_concept),rooms:cell('Rooms',F.rooms?.v),sea:cell('Sea',`${r.selection.coast_distance_m} m`),dining:cell('Dining',`${outlets} outlets`,dining),family:cell('Family',fam.split(' only')[0],fam.includes('only')?'only':null),
 well:cell('Wellness',well),airport:cell('Airport',`${km(r.distances.airport_km)} km`,'Hurghada (HRG)'),size:cell('Site',`${r.selection.footprint_ha} ha`),area:cell('In area',`#${zrank} / ${zone.length}`,'by score')};
const grid=keys=>`<div class=grid>${keys.map(k=>FACTS[k]).join('')}</div>`;
const head=()=>`<header class=hd><h1>${r.name}</h1><div class=hm><span class=chip role=img aria-label="${r.stars}-star hotel">${'★'.repeat(r.stars)}</span><span class=zone>${r.zone}</span><span class=air>✈ ${km(r.distances.airport_km)} km</span></div></header>`;
const scoreBox=(cls='')=>`<div class="score ${cls}"><span class=k>Score</span><b class=sv>${Math.round(r.composite_score)}</b><span class=bw>${bw}</span><span class=rk><b>#${rank}</b> of ${RATED.length}</span></div>`;
const acts=`<div class=acts><button>♡ Shortlist</button><button>⇄ Compare</button><button>⌖ Map</button></div>`;
const sources=`<footer class=src><span class=k>Sources</span><p><a href="https://www.openstreetmap.org/${r.osm_ref}">OpenStreetMap</a> · ${srcN} research sources · checked ${r.research.checked_at} · ratings ${r.ratings_updated}</p></footer>`;
const tagRow=`<p class=tags>${tags.map(t=>`<span>${t}</span>`).join('')}</p>`;
const sec=(t,body,extra='')=>`<section class="sec ${extra}"><h2 class=k>${t}</h2>${body}</section>`;
const ALL12=['town','price','built','meal','rooms','sea','dining','family','well','airport','size','area'];

const D={
 /* D1: the ticket, unfolded — continuity of the front-box metaphor */
 d1:()=>`<article class="sheet d1 ${bc}"><div class=stub>${scoreBox()}<div class=rates>${rateRows()}<div class=tot><b>${fmt(total)}</b> ratings total</div></div></div><div class=perf></div>
  <div class=bodyp>${head()}${grid(ALL12)}${tagRow}<div class=v2>${sec('Top',say(ups,'up'),'up')}${sec('Flop',say(downs,'dn'),'dn')}</div>${sec('Facilities',facs())}${acts}${sources}</div></article>`,
 /* D2: itinerary — sections follow the order a trip is experienced */
 d2:()=>`<article class="sheet d2 ${bc}">${head()}<div class=route>
  ${[['Arrive',grid(['airport','town','sea'])],['Stay',grid(['meal','rooms','price','dining','built','size'])],['Facilities',facs()+tagRow],['Guests say',`<div class=v2>${sec('Top',say(ups,'up'),'up')}${sec('Flop',say(downs,'dn'),'dn')}</div>`],
     ['Rating',`<div class=srow>${scoreBox('inline')}<div class=rates>${rateRows()}</div></div>`],['Sources',sources]].map(([t,b],i)=>`<section class=stop><span class=node>${String(i+1).padStart(2,'0')}</span><h2 class=k>${t}</h2>${b}</section>`).join('')}</div>${acts}</article>`,
 /* D3: ledger — rows scan fastest when comparing */
 d3:()=>{const row=(l,v,sub)=>`<div class=lr><span class=lk>${l}</span><span class=lv>${v??'<span class=unk>—</span>'}${sub?` <small>${sub}</small>`:''}</span></div>`;
  return `<article class="sheet d3 ${bc}">${head()}<div class=strip>${scoreBox('inline')}<div class=rates>${rateRows()}</div></div>
  ${sec('Location',row('Area',r.zone,`#${zrank} of ${zone.length} by score`)+row('Town',town,`${km(r.distances.town_km)} km`)+row('Sea',`${r.selection.coast_distance_m} m`)+row('Airport',`${km(r.distances.airport_km)} km`,'HRG'))}
  ${sec('Stay',row('Price',eur(r.price_tier),PW[r.price_tier])+row('Meal plan',r.food_concept)+row('Rooms',F.rooms?.v)+row('Dining',`${outlets} outlets`,dining)+row('Built',F.year_built?.v)+row('Site',`${r.selection.footprint_ha} ha`))}
  ${sec('Fit',row('Family',fam)+row('Wellness',well)+row('Good for',tags.slice(1).join(', ')))}
  ${sec('Facilities',facs())}<div class=v2>${sec('Top',say(ups,'up'),'up')}${sec('Flop',say(downs,'dn'),'dn')}</div>${acts}${sources}</article>`;},
 /* D4: verdict first — evidence before facts */
 d4:()=>`<article class="sheet d4 ${bc}">${head()}<div class=hero>${scoreBox('big')}<div class=rates>${rateRows()}<div class=tot><b>${fmt(total)}</b> ratings total</div></div></div>
  ${sec('What guests say',`<div class=stack>${sec('Top',say(ups,'up'),'up')}${sec('Flop',say(downs,'dn'),'dn')}</div>`)}${sec('Key facts',grid(['town','price','built','meal','rooms','sea','dining','family','well']))}${sec('Facilities',facs()+tagRow)}${acts}${sources}</article>`,
 /* D5: questions — the card answers what a traveller asks */
 d5:()=>`<article class="sheet d5 ${bc}">${head()}
  ${[['How good is it?',`<div class=srow>${scoreBox('inline')}<div class=rates>${rateRows()}</div></div>`],['Where exactly?',grid(['town','sea','airport'])],['What do I get?',grid(['meal','price','rooms','dining','built','size'])],
     ['Who is it for?',grid(['family','well','area'])+tagRow],['What do guests say?',`<div class=v2>${sec('Top',say(ups,'up'),'up')}${sec('Flop',say(downs,'dn'),'dn')}</div>`],['What is on site?',facs()]].map(([q,b])=>`<section class=q><h2>${q}</h2>${b}</section>`).join('')}${acts}${sources}</article>`,
};
const NOTES={
 d1:['Ticket, unfolded','The front box is a boarding pass, so the detail is the same ticket opened: identical stub, perforation and field grid. Zero new vocabulary to learn; the box “expands” in place.'],
 d2:['Itinerary','Decisions follow the trip: arrive → stay → use → what others felt → the number → proof. A dashed route with numbered stops reuses the ticket’s perforation and tick marks as wayfinding.'],
 d3:['Ledger','People open details to compare. Left-aligned labels and right-aligned values in hairline rows scan fastest and line up across resorts; all 18 facts fit without nested layout.'],
 d4:['Verdict first','Reviews drive the choice, so evidence leads: large score, rating bars, then full guest comments with a 3-segment source meter. Facts follow as the K2 grid.'],
 d5:['Questions','Each block is titled by the question it answers, so a first-time user knows why to read it. The same K2 atoms answer each question; nothing is shown without a reason.'],
};
const css=`*{box-sizing:border-box}body{margin:0;background:#0f1015;color:#ecebf3;font:400 12px/16px Inter,-apple-system,system-ui,sans-serif;font-feature-settings:"tnum" 1;-webkit-font-smoothing:antialiased}
:root{--a:#7ad9a8;--b:#e8c46c;--c:#f0a08c;--ink2:#b2b2c0;--ink3:#8f8fa0;--up:#7ad9a8;--dn:#f0a08c;--gold:#f2c94c;--line:#ffffff12}.a{--t:var(--a)}.b{--t:var(--b)}.c{--t:var(--c)}
.k{display:block;margin:0;font-size:10px;line-height:12px;letter-spacing:1px;text-transform:uppercase;color:var(--ink3);font-weight:600}
.sheet{width:390px;margin:0 auto;background:linear-gradient(180deg,#1f2029,#1a1b23);border-radius:20px 20px 0 0;padding-bottom:16px}
.hd{padding:18px 16px 14px;background:linear-gradient(180deg,#26283a,#1f2029);border-bottom:1px solid var(--line);border-radius:20px 20px 0 0}
.hd h1{margin:0;font-size:20px;line-height:24px;font-weight:750;letter-spacing:-.3px}.hm{display:flex;align-items:center;gap:8px;margin-top:8px;font-size:12px;color:#b9b9c8}.air{margin-left:auto;color:#d6d5e0}
.chip{color:var(--gold);background:#f2c94c1a;box-shadow:inset 0 0 0 1px #f2c94c55;border-radius:6px;padding:2px 6px;font-size:11px;letter-spacing:1px}
.sec{padding:14px 16px 0}.sec>h2{margin-bottom:8px}
.grid{display:grid;grid-template-columns:1.6fr 1fr 1fr;row-gap:12px}.cell{padding:0 4px 0 8px;min-width:0}.cell:not(:nth-child(3n+1)){border-left:1px dashed #ffffff1f}.cell:nth-child(3n+1){padding-left:0}
.cell .v{display:block;font-size:12.5px;line-height:16px;font-weight:700;margin-top:3px}.cell .sub{display:block;font-size:10px;line-height:12px;color:var(--ink3)}.unk{color:#6f7080}
.eur{color:#c8baff;font-weight:800;letter-spacing:.5px}.eo{color:#ffffff2e}
.score .sv{display:block;font:800 40px/40px ui-rounded,"SF Pro Rounded",Inter,system-ui;letter-spacing:-1px;margin-top:4px}.score .bw{display:block;font-size:13px;font-weight:700;margin-top:2px}.score .rk{font-size:11px;color:var(--ink2)}.score .rk b{color:inherit}
.rates{display:flex;flex-direction:column;gap:8px}.rr{display:grid;grid-template-columns:1fr auto;row-gap:3px;font-size:10.5px}.rr .rn{font-weight:600;color:var(--ink2)}.rr b{font-size:12px}.rr .sg{grid-column:1/-1}.rr .rc{grid-column:1/-1;font-size:10px;color:var(--ink3)}
.sg{display:grid;grid-auto-flow:column;gap:2px}.sg i{height:8px;border-radius:2px;background:#ffffff14;overflow:hidden}.sg u{display:block;height:100%;background:var(--t)}
.tot{font-size:10px;color:var(--ink2);border-top:1px solid var(--line);padding-top:6px}
.v2{display:grid;grid-template-columns:1fr 1fr;gap:6px;padding:14px 10px 0}.v2>.sec,.stack>.sec{padding:10px;border-radius:12px}.up{background:#7ad9a80f}.dn{background:#f0a08c0f}.up>h2{color:var(--up)}.dn>h2{color:var(--dn)}
.stack{display:flex;flex-direction:column;gap:6px}
.say{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:8px}.say li{display:grid;grid-template-columns:2px 1fr;column-gap:8px;font-size:12px;line-height:16px}.say .tk{border-radius:1px;grid-row:1/3}.say.up .tk{background:var(--up)}.say.dn .tk{background:var(--dn)}
.say .mt{grid-column:2;margin-top:4px}.mt{display:inline-flex;gap:2px}.mt i{width:12px;height:3px;border-radius:2px;background:#ffffff1a}.say.up .mt i.on{background:var(--up)}.say.dn .mt i.on{background:var(--dn)}.say .none{color:var(--ink3);display:block}
.fac{list-style:none;margin:0;padding:0;display:grid;grid-template-columns:repeat(3,1fr);gap:8px}.fac li{display:flex;align-items:center;gap:6px;font-size:12px}.fac .tk{width:2px;height:12px;border-radius:1px;background:var(--up)}.fac .u{color:#6f7080}.fac .u .tk{background:#ffffff26}
.sr{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}
.tags{display:flex;flex-wrap:wrap;gap:6px;margin:12px 0 0;padding:0 16px}.tags span{font-size:11px;padding:3px 8px;border-radius:999px;background:#ffffff0b;box-shadow:inset 0 0 0 1px #ffffff14;color:#d6d5e0}
.acts{display:grid;grid-template-columns:repeat(3,1fr);gap:6px;padding:16px 16px 0}.acts button{height:40px;border-radius:12px;border:0;background:#ffffff0d;color:#ecebf3;font:600 12px Inter,system-ui;box-shadow:inset 0 0 0 1px #ffffff14}
.src{padding:14px 16px 0}.src p{margin:6px 0 0;font-size:11px;color:var(--ink3)}.src a{color:#b8aef0}
/* D1 */
.d1{background:none}.d1 .stub{display:grid;grid-template-columns:120px 1fr;gap:16px;padding:16px;border-radius:20px 20px 0 0;background:linear-gradient(160deg,color-mix(in oklab,var(--t) 92%,#fff),color-mix(in oklab,var(--t) 74%,#000));color:#121318;--ink2:#23242d;--ink3:#33343f}
.d1 .stub .sg i{background:#1213181f}.d1 .stub .sg u{background:#121318}.d1 .stub .tot{border-color:#12131826}
.d1 .perf{height:0;border-top:2px dashed #0f1015;margin:0 12px;position:relative}.d1 .bodyp{background:linear-gradient(180deg,#1f2029,#1a1b23);padding-bottom:16px}.d1 .hd{border-radius:0}.d1 .grid{padding:14px 16px 0}
/* D2 */
.d2 .route{position:relative;padding:4px 0 0}.d2 .route:before{content:'';position:absolute;left:27px;top:24px;bottom:24px;border-left:2px dashed #ffffff1f}
.stop{position:relative;padding:14px 16px 0 52px}.stop .node{position:absolute;left:16px;top:12px;width:24px;height:24px;border-radius:50%;display:grid;place-items:center;background:#1f2029;box-shadow:inset 0 0 0 1px #ffffff2a;font-size:9.5px;font-weight:700;color:var(--ink2)}
.stop>h2{margin:5px 0 10px}.stop .v2{padding:0;grid-template-columns:1fr}.stop .tags,.stop .src{padding-left:0;padding-right:0}.stop .src>.k{display:none}.stop .src p{margin:0}
.srow{display:grid;grid-template-columns:96px 1fr;gap:14px;align-items:start}.score.inline .sv{font-size:34px;line-height:34px;color:var(--t)}
/* D3 */
.d3 .strip{display:grid;grid-template-columns:104px 1fr;gap:14px;padding:14px 16px;border-bottom:1px solid var(--line)}.d3 .strip .sv{color:var(--t)}
.lr{display:flex;justify-content:space-between;gap:12px;padding:7px 0;border-bottom:1px solid var(--line);font-size:12.5px}.lr:last-child{border-bottom:0}.lk{color:var(--ink2)}.lv{font-weight:700;text-align:right}.lv small{font-weight:500;color:var(--ink3);font-size:10.5px;margin-left:4px}
/* D4 */
.d4 .hero{display:grid;grid-template-columns:120px 1fr;gap:16px;margin:14px 16px 0;padding:14px;border-radius:16px;background:linear-gradient(160deg,color-mix(in oklab,var(--t) 92%,#fff),color-mix(in oklab,var(--t) 74%,#000));color:#121318;--ink2:#23242d;--ink3:#33343f}
.d4 .hero .sg i{background:#1213181f}.d4 .hero .sg u{background:#121318}.d4 .hero .tot{border-color:#12131826}.score.big .sv{font-size:48px;line-height:48px}
/* D5 */
.q{padding:16px 16px 0}.q>h2{margin:0 0 10px;font-size:14px;line-height:18px;font-weight:700;letter-spacing:-.1px}.q+.q{margin-top:2px;border-top:1px solid var(--line)}.q .v2{padding:0}.q .tags{padding:0}
`;
const body=k=>D[k]();
const keys=Object.keys(D);
fs.mkdirSync('/home/user/Hurghada_Resorts_v1/docs/redesign/detail-concepts',{recursive:true});
keys.forEach(k=>fs.writeFileSync(`${k}.html`,`<!doctype html><html lang=en><meta charset=utf8><style>${css}body{padding:12px 0}</style>${body(k)}`));
fs.writeFileSync('/home/user/Hurghada_Resorts_v1/docs/redesign/detail-concepts/index.html',`<!doctype html><html lang=en><meta charset=utf8><meta name=viewport content="width=device-width,initial-scale=1"><title>Detail concepts · D1–D5</title><style>${css}
.bar{position:sticky;top:0;z-index:5;display:flex;align-items:center;gap:10px;padding:10px 14px;background:#0f1015ee;backdrop-filter:blur(8px);border-bottom:1px solid #22242e}.bar h1{margin:0;font-size:15px;line-height:20px}.bar p{margin:2px 0 0;font-size:12px;line-height:16px;color:#a9a9b8}.bar .t{flex:1;min-width:0}
.nav{width:36px;height:36px;flex:none;border-radius:10px;border:1px solid #33354a;background:#1b1c25;color:#ecebf3;font-size:16px;cursor:pointer}.wrap{padding:16px 0 40px}</style>
<div class=bar><button class=nav id=prev aria-label=Previous>←</button><div class=t><h1 id=ttl></h1><p id=note></p></div><button class=nav id=next aria-label=Next>→</button></div>
${keys.map((k,i)=>`<div class=wrap data-s ${i?'hidden':''}>${body(k)}</div>`).join('')}
<script>const T=${JSON.stringify(keys.map((k,i)=>`D${i+1} · ${NOTES[k][0]}`))},N=${JSON.stringify(keys.map(k=>NOTES[k][1]))};let i=0;const S=[...document.querySelectorAll('[data-s]')];
function show(n){i=(n+S.length)%S.length;S.forEach((s,j)=>s.hidden=j!==i);ttl.textContent=T[i]+'  ('+(i+1)+'/5)';note.textContent=N[i];scrollTo(0,0);history.replaceState(null,'','#D'+(i+1));}
addEventListener('keydown',e=>{if(e.key==='ArrowRight'){show(i+1);e.preventDefault();}else if(e.key==='ArrowLeft'){show(i-1);e.preventDefault();}else if(/^[1-5]$/.test(e.key))show(+e.key-1);});
prev.onclick=()=>show(i-1);next.onclick=()=>show(i+1);show(Math.max(0,(+location.hash.slice(2)||1)-1));focus();</script>`);
