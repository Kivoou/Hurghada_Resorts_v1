import fs from 'node:fs';
const R=JSON.parse(fs.readFileSync('/home/user/Hurghada_Resorts_v1/src/data/resorts_master.json','utf8'));
const RATED=R.filter(x=>x.composite_score!=null).sort((a,b)=>b.composite_score-a.composite_score);
const km=v=>v<10?v.toFixed(1):Math.round(v);const fmt=n=>n.toLocaleString('en-GB');
const date=d=>d?new Date(d).toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric'}):'not yet';
const PW={1:'Budget',2:'Mid-range',3:'Upscale',4:'Luxury'};
const LV={A:['Verified',3],B:['Sourced',2],C:['Single source',1],E:['Estimate',0]};
const DINE={restaurants:'Restaurants',buffet:'Buffet restaurants',a_la_carte:'À la carte restaurants',bars:'Bars',cafes:'Cafés'};
const AI={included:'Included in meal plan',extra:'Extra charge','n/a':'Not stated'};
const BRAND={tripadvisor:'Tripadvisor',booking:'Booking.com',trip:'Trip.com',hotels:'Hotels.com',expedia:'Expedia',michelin:'Michelin Guide',wanderlog:'Wanderlog',travelmyth:'Travelmyth',yandex:'Yandex Travel',kayak:'Kayak',easyjet:'easyJet',elgouna:'El Gouna (official)',agoda:'Agoda',priceline:'Priceline',oyster:'Oyster',fodors:"Fodor's",frommers:"Frommer's",jet2holidays:'Jet2holidays',thomascook:'Thomas Cook',lastminute:'lastminute.com',skyscanner:'Skyscanner',hoteles:'Hoteles.com',hotelscombined:'HotelsCombined',thehotelguru:'The Hotel Guru',travelocity:'Travelocity',orbitz:'Orbitz',wotif:'Wotif'};
const src=u=>{const h=new URL(u).hostname.replace(/^www\./,'');const parts=h.split('.');const key=parts.find(p=>BRAND[p]);return key?BRAND[key]:h;};
// Mockup-only short headlines for guest comments (production: generated field)
const P={'Friendly, attentive service':'Friendly service','Food described as tasty and varied':'Tasty, varied food','Direct reef access for snorkelling and diving':'Reef at the door',
'Dining variety and consistency could be better':'Uneven dining','Strict dress code in restaurants and pool areas':'Strict dress code','Guest feedback described as mixed':'Mixed reviews',
'Warm, attentive service':'Warm service','Food praised as high quality':'Quality food','Calm, stylish design for relaxing':'Calm, stylish design',
'Occasional room-service and maintenance slips':'Upkeep slips','Beach area closes in the evening':'Beach closes early','Insects can get into rooms':'Insects in rooms'};
// HolidayCheck page detail: git show origin/claude/loving-gauss-p53ty3:workflows/holidaycheck_scraped.json > hcs.json
const HCS=Object.fromEntries(Object.values(JSON.parse(fs.readFileSync('/tmp/claude-0/s/405994950103/scratchpad/hcs.json','utf8'))).map(e=>[e.osm_ref,e]));
const HC_ASP=[['hotel','Hotel'],['room','Room'],['service','Service'],['location','Location'],['food','Food'],['sport','Sport & leisure']];
const HC_TRV=[['couple','Couples'],['family','Families'],['friends','Friends'],['single','Solo']];
function hcBlock(m){const {r}=m;const h=HCS[r.osm_ref];const d=h?.detail;const asp=d?.aspects??{};const rec=h?.recommend_pct;
 const segs=v=>`<span class=sg6 aria-hidden=true>${Array.from({length:6},(_,i)=>`<i><u style="width:${v==null?0:Math.max(0,Math.min(1,v-i))*100}%"></u></i>`).join('')}</span>`;
 const vals=HC_ASP.map(([k])=>asp[k]).filter(v=>v!=null);const hi=Math.max(...vals),lo=Math.min(...vals);
 const award=d?.award?`<span class=awd>HolidayCheck Award ${d.award.year}</span>`:'';
 const trv=HC_TRV.map(([k,l])=>{const t=d?.by_traveler?.[k];return `<div class=tv><span class=cn>${l}</span><b>${t?.rating!=null?t.rating.toFixed(1):'—'}</b><span class=tc>${t?.count?fmt(t.count):'0'}</span><span class=tp>${t?.recommend_pct!=null?t.recommend_pct+'%':'—'}</span></div>`}).join('');
 return `<section class=hcb aria-label="HolidayCheck in detail"><div class=hch><h2 class=k>HolidayCheck in detail</h2>${award}</div>
 <div class=rec>${rec!=null?`<b>${rec}%</b><span>recommend it · ${(h.rating).toFixed(1)} / 6 from ${fmt(h.count)} reviews</span><span class=rbar role=img aria-label="${rec}% recommend"><i style="width:${rec}%"></i></span>`:'<b class=unk>—</b><span>No HolidayCheck reviews yet</span><span class="rbar off"></span>'}</div>
 <div class=cats>${HC_ASP.map(([k,l])=>{const v=asp[k];const f=v==null?'':v===hi?' hi':v===lo?' lo':'';return `<div class="cat${f}"><span class=cn>${l}</span><span class=cv>${v!=null?v.toFixed(1):'<span class=unk>—</span>'}${f===' hi'?'<small>best</small>':f===' lo'?'<small>lowest</small>':''}</span>${segs(v)}</div>`}).join('')}</div>
 ${d?.by_traveler?`<div class=trv><div class="tv th"><span>Travelled as</span><span>Score</span><span>Reviews</span><span>Rec.</span></div>${trv}</div>`:''}
 <p class=fn>HolidayCheck page${h?.scraped_at?`, read ${date(h.scraped_at.slice(0,10))}`:''}. Scale 1–6.</p></section>`;}
const ord=n=>n+(n%100>=11&&n%100<=13?'th':['th','st','nd','rd'][n%10]||'th');
const cap=s=>s&&s[0].toUpperCase()+s.slice(1);

function model(r){
 const F=r.research?.facts??{};
 const band=r.composite_score==null?['u','Not yet rated']:r.composite_score>=85?['a','Excellent']:r.composite_score>=75?['b','Very good']:['c','Good'];
 const rank=r.composite_score==null?null:RATED.indexOf(r)+1,zone=RATED.filter(x=>x.zone===r.zone),zr=rank?zone.indexOf(r)+1:null;
 const rates=[['Google',r.google_rating,r.google_count,5],['HolidayCheck',r.hc_rating,r.hc_count,6],['Tripadvisor',r.ta_rating,r.ta_count,5]];
 const total=rates.reduce((a,[,v,c])=>a+(v!=null?c:0),0);
 const town=r.distances.town?.split(' (')[0];const outlets=F.dining?Object.values(F.dining.v).reduce((a,b)=>a+b.n,0):null;
 const fam=F.min_age?.v?['Adults',`${F.min_age.v}+ only`]:r.decision_tags.guest_profile.includes('adults_only')?['Adults','only']:F.kids_club?.v?['Kids club',null]:[null,null];
 const well=[F.spa?.v&&'Spa',F.gym?.v&&'Gym'].filter(Boolean).join(', ')||null;
 // comparisons: rank among resorts with data
 const metric=(get,dir)=>{const list=R.filter(x=>get(x)!=null);const v=get(r);if(v==null)return {v:null,of:list.length};const sorted=[...list].sort((a,b)=>dir==='low'?get(a)-get(b):get(b)-get(a));const pos=sorted.findIndex(x=>get(x)===v)+1;return {v,pos,of:list.length,p:list.length>1?(list.length-pos)/(list.length-1):1};};
 const cmpQ=[['Score',metric(x=>x.composite_score,'high'),v=>Math.round(v),'highest'],['Sea',metric(x=>x.selection?.coast_distance_m,'low'),v=>`${v} m`,'closest'],['Town',metric(x=>x.distances.town_km,'low'),v=>`${km(v)} km`,'closest'],['Airport',metric(x=>x.distances.airport_km,'low'),v=>`${km(v)} km`,'closest']];
 const cmpS=[['Rooms',metric(x=>x.research?.facts?.rooms?.v,'high'),v=>v,'largest'],['Site',metric(x=>x.selection?.footprint_ha,'high'),v=>`${v} ha`,'largest']];
 const FAC=[['spa','Spa'],['gym','Gym'],['kids_club','Kids club'],['aqua_park','Aqua park'],['dive_centre','Dive centre'],['kite_centre','Kite centre']].map(([k,l])=>({l,s:F[k]?.v===true?'y':F[k]?.v===false?'n':'u',lvl:F[k]?.lvl,note:F[k]?.note}));
 const lv=[['Meal plan',r.levels?.food_concept],['Price',r.levels?.price_tier],['Rooms',F.rooms?.lvl],['Dining',F.dining?.lvl],['Built',F.year_built?.lvl],['Minimum age',F.min_age?.lvl],['Guests',r.levels?.guest_profile],['Beach',r.levels?.beach_type],...FAC.filter(f=>f.lvl).map(f=>[f.l,f.lvl])].filter(x=>x[1]);
 const known=[r.price_tier,r.food_concept,F.rooms,F.dining,F.year_built,r.stars,r.decision_tags.beach_type,r.decision_tags.guest_profile.length||null,F.spa??F.gym,F.kids_club??F.min_age,F.aqua_park,r.website??F.website].filter(x=>x!=null).length;
 const all=[...Object.entries(F).flatMap(([k,f])=>(f.src??[]).map(u=>[cap(k.replace(/_/g,' ')),u])),...r.sources.map(s=>[s.claim,s.url]),...[...(r.research?.upsides??[]),...(r.research?.downsides??[])].flatMap(x=>x.src.map(u=>['Guest comment',u]))];
 const bySite=new Map();for(const [what,u] of all){const n=src(u);if(!bySite.has(n))bySite.set(n,{u,what:new Set()});bySite.get(n).what.add(what);}
 return {r,F,band,rank,zone,zr,rates,total,town,outlets,fam,well,cmpQ,cmpS,FAC,lv,known,bySite,website:r.website??F.website?.v,
  ups:[...(r.research?.upsides??[])].sort((a,b)=>b.n-a.n),downs:[...(r.research?.downsides??[])].sort((a,b)=>b.n-a.n)};
}

/* ---------- atoms ---------- */
const unk='<span class=unk>—</span>';
const ev=(l,label=true)=>l?`<span class="ev l${l}" role=img aria-label="Evidence: ${LV[l][0]}" title="${LV[l][0]}">${[0,1,2].map(i=>`<i class=${i<LV[l][1]?'on':''}></i>`).join('')}</span>`:'';
const seg=(v,s,cls='')=>`<span class="sg ${cls}">${Array.from({length:s},(_,i)=>`<i><u style="width:${v==null?0:Math.max(0,Math.min(1,v-i))*100}%"></u></i>`).join('')}</span>`;
const eur=t=>t==null?null:`<span class=eur>${'€'.repeat(t)}<span class=eo>${'€'.repeat(4-t)}</span></span>`;
const cell=(l,v,sub,est)=>`<div class=cell><span class=k>${l}</span><span class=v>${v??unk}${est&&v!=null?'<span class=est title="Estimate">est.</span>':''}</span>${sub&&v!=null?`<span class=sub>${sub}</span>`:''}</div>`;
const row=(l,v,{sub,lvl}={})=>`<div class=lr><span class=lk>${l}</span><span class=lv>${v??unk}${sub&&v!=null?`<small>${sub}</small>`:''}</span><span class=le>${v!=null?ev(lvl):''}</span></div>`;
const meter=n=>`<span class=mt role=img aria-label="Mentioned by ${n} source${n>1?'s':''}">${[0,1,2].map(i=>`<i class=${i<n?'on':''}></i>`).join('')}</span>`;

/* ---------- sections (content concept: Verdict → Fit → Practical → Trust) ---------- */
function sections(m){const {r,F}=m;const S=[];
 // 1 Guests
 if(m.ups.length||m.downs.length){const item=(x,cls)=>`<li class=${cls}><span class=tk></span><div><b>${P[x.t]??x.t}</b>${P[x.t]?`<span class=full>${x.t}</span>`:''}<span class=meta>${meter(x.n)}${[...new Set(x.src.map(src))].join(' · ')}</span></div></li>`;
  S.push({id:'guests',title:'Guests say',sum:`${m.ups.length} top · ${m.downs.length} flop`,body:`<div class=say><h3 class="k up">Top</h3><ul>${m.ups.map(x=>item(x,'up')).join('')||'<li class=none>None reported</li>'}</ul><h3 class="k dn">Flop</h3><ul>${m.downs.map(x=>item(x,'dn')).join('')||'<li class=none>None reported</li>'}</ul></div><p class=hint>${meter(2)} number of sources that mention a point (up to 3)</p>`});}
 // 2 Compare
 const cr=([l,q,f,word],neutral)=>q.v==null?`<div class=cr><span class=lk>${l}</span><span class=cv>${unk}</span><span class=track off></span><span class=cp>Not known</span></div>`
  :`<div class=cr><span class=lk>${l}</span><span class=cv>${f(q.v)}</span><span class="track ${neutral?'n':''}" role=img aria-label="${ord(q.pos)} ${word} of ${q.of}"><i style="left:${(q.p*100).toFixed(1)}%"></i></span><span class=cp>${q.pos===1?`<b>${cap(word)}</b>`:`<b>${ord(q.pos)}</b> ${word}`} of ${q.of}</span></div>`;
 S.push({id:'compare',title:'Compared',sum:m.zr?`#${m.zr} of ${m.zone.length} in ${r.zone}`:r.zone,body:`<div class=axis><span>worse</span><span>better</span></div>${m.cmpQ.map(x=>cr(x)).join('')}<div class="axis n"><span>smaller</span><span>larger</span></div>${m.cmpS.map(x=>cr(x,true)).join('')}
  <a class=maplink href="https://www.openstreetmap.org/${r.osm_ref}">Open on map<small>${r.geo.lat.toFixed(4)}, ${r.geo.lng.toFixed(4)}</small></a>`});
 // 3 Fit
 const fitRows=[row('Guests',cap(r.decision_tags.guest_profile.map(g=>g.replace('_',' ')).join(', '))||null,{lvl:r.levels?.guest_profile}),row('Minimum age',F.min_age?.v?`${F.min_age.v}+`:null,{lvl:F.min_age?.lvl}),row('Beach',r.decision_tags.beach_type&&({lagoon:'Lagoon',sandy:'Sandy beach',house_reef:'House reef',pontoon:'Pontoon',mixed:'Sand & reef'})[r.decision_tags.beach_type],{lvl:r.levels?.beach_type})];
 const conf=m.FAC.filter(f=>f.s==='y').length;const notes=m.FAC.filter(f=>f.note);
 const facs=`<ul class=fac>${m.FAC.map(f=>`<li class=${f.s}><span class=mark aria-hidden=true>${f.s==='y'?'✓':f.s==='n'?'✕':'?'}</span><span>${f.l}${f.note?`<sup>${notes.indexOf(f)+1}</sup>`:''}</span>${f.s==='y'?ev(f.lvl):''}<span class=sr>${f.s==='y'?' confirmed':f.s==='n'?' not available':' unknown'}</span></li>`).join('')}</ul>${notes.map((f,i)=>`<p class=fn><sup>${i+1}</sup> ${cap(f.note)}.</p>`).join('')}`;
 const hasFit=r.decision_tags.guest_profile.length||F.min_age||r.decision_tags.beach_type;
 S.push({id:'fit',title:'Who it suits',sum:`${conf} of 6 facilities confirmed`,body:(!hasFit&&!conf)?'<p class=fn style="margin:0">Not researched yet — guest types, beach and facilities are unknown.</p>':(hasFit?fitRows.join(''):'')+`<h3 class=k style="margin-top:${hasFit?14:0}px">Facilities</h3>${facs}`});
 // 4 Stay & dining
 const dine=F.dining?Object.entries(F.dining.v).map(([k,{n}])=>row(DINE[k]??k,n)).join('')+row('In meal plan',AI[Object.values(F.dining.v)[0].ai]??'Not stated',{lvl:F.dining.lvl}):'';
 const stayKnown=r.food_concept||r.price_tier!=null||F.rooms||F.year_built||F.dining;
 S.push({id:'stay',title:'Stay & dining',sum:[r.food_concept,F.rooms&&`${F.rooms.v} rooms`].filter(Boolean).join(' · ')||'Unknown',body:!stayKnown?'<p class=fn style="margin:0">Not researched yet — meal plan, price, rooms and dining are unknown.</p>':row('Meal plan',r.food_concept,{lvl:r.levels?.food_concept})+row('Price',r.price_tier!=null?`${eur(r.price_tier)} ${PW[r.price_tier]}`:null,{lvl:r.levels?.price_tier})+row('Rooms',F.rooms?.v,{lvl:F.rooms?.lvl})+row('Built',F.year_built?.v,{sub:F.renovation?`renovated ${F.renovation.v}`:null,lvl:F.year_built?.lvl})+dine
  +[F.rooms?.note,F.dining?.note].filter(Boolean).map(n=>`<p class=fn>Note: ${cap(n)}.</p>`).join('')});
 // 5 Trust
 const cnt=Object.fromEntries(Object.keys(LV).map(k=>[k,m.lv.filter(x=>x[1]===k).length]));const tot=m.lv.length||1;
 S.push({id:'trust',title:'Data & sources',sum:`${m.known} of 12 key facts known`,body:`<div class=stack role=img aria-label="${Object.entries(cnt).map(([k,n])=>`${n} ${LV[k][0]}`).join(', ')}">${['A','B','C','E'].map(k=>cnt[k]?`<i class=l${k} style="flex:${cnt[k]}"></i>`:'').join('')||'<i class=none style="flex:1"></i>'}</div>
  <div class=lg>${['A','B','C','E'].map(k=>`<span>${ev(k)}${LV[k][0]}<b>${cnt[k]}</b></span>`).join('')}</div>
  ${['C','E'].filter(k=>cnt[k]).map(k=>`<p class=weak><b>${LV[k][0]}:</b> ${m.lv.filter(x=>x[1]===k).map(x=>x[0]).join(', ')}</p>`).join('')}
  <p class=fn>Score: available platforms on one 0–100 scale, weighted by review count. Ratings updated ${date(r.ratings_updated)}${r.research?` · researched ${date(r.research.checked_at)}`:' · not researched yet'}.</p>
  <h3 class=k style="margin-top:14px">Sources</h3><ul class=sl>${[...m.bySite].map(([n,{u,what}])=>`<li><a href="${u}">${n}</a><span>${[...what].slice(0,3).join(', ')}${what.size>3?` +${what.size-3}`:''}</span></li>`).join('')}<li><a href="https://www.openstreetmap.org/${r.osm_ref}">OpenStreetMap</a><span>Location, size, distances</span></li></ul>`});
 return S;}

/* ---------- frame: top part final (stub + perforation + header) ---------- */
function top(m){const {r}=m;const stars=r.stars?`<span class=chip role=img aria-label="${r.stars} of 5 stars">${'★'.repeat(r.stars)}<span class=off>${'★'.repeat(5-r.stars)}</span></span>`:`<span class=chip role=img aria-label="Stars unknown" title="Stars unknown"><span class=off>★★★★★</span></span>`;
 return `<div class=stub><div class=score><span class=k>Score</span><b class=sv>${r.composite_score==null?'–':Math.round(r.composite_score)}</b><span class=bw>${m.band[1]}</span><span class=rk>${m.rank?`<b>#${m.rank}</b> of ${RATED.length}`:'Not ranked'}</span></div>
 <div class=rates>${m.rates.map(([n,v,c,s])=>`<div class=rr><span class=rn>${n}</span><b>${v==null?'—':v.toFixed(1)}</b>${seg(v,s)}<span class=rc>${v==null?'No rating yet':`${fmt(c)} ratings`}</span></div>`).join('')}<div class=tot>${m.total?`<b>${fmt(m.total)}</b> ratings total`:'No ratings yet'}</div></div></div>
 <div class=perf></div><header class=hd><h1>${r.name}</h1><div class=hm>${stars}<span class=zone>${r.zone}</span><span class=air>✈ ${km(r.distances.airport_km)} km</span></div></header>`;}
function keyGrid(m){const {r,F}=m;return `<div class=grid>${cell('Town',m.town,r.distances.town_km!=null?`${km(r.distances.town_km)} km`:null)}${cell('Price',eur(r.price_tier),PW[r.price_tier],r.levels?.price_tier==='E')}${cell('Built',F.year_built?.v,F.renovation?`ren. ${F.renovation.v}`:null)}
 ${cell('Meal plan',r.food_concept)}${cell('Rooms',F.rooms?.v)}${cell('Sea',r.selection?.coast_distance_m!=null?`${r.selection.coast_distance_m} m`:null)}${cell('Dining',m.outlets?`${m.outlets} outlets`:null)}${cell('Family',m.fam[0],m.fam[1])}${cell('Wellness',m.well)}</div>
 <p class=legend aria-label="Evidence legend">${['A','B','C','E'].map(k=>`<span>${ev(k)}${LV[k][0]}</span>`).join('')}</p>`;}
const acts=m=>`<nav class=acts aria-label=Actions><button>♡<span>Shortlist</span></button><button>⇄<span>Compare</span></button><button>⌖<span>Map</span></button>${m.website?`<a href="${m.website}">↗<span>Website</span></a>`:''}</nav>`;
const missing=S=>'';

/* ---------- three designs ---------- */
const V={
 e1:m=>{const S=sections(m);return `<article class="sheet e1 ${m.band[0]}">${top(m)}${hcBlock(m)}<nav class=jump aria-label=Sections>${S.map(s=>`<a href="#${m.r.id}-${s.id}">${s.title}</a>`).join('')}</nav>${keyGrid(m)}${S.map(s=>`<section class=sec id="${m.r.id}-${s.id}"><div class=sh><h2>${s.title}</h2><span class=sum>${s.sum}</span></div>${s.body}</section>`).join('')}${acts(m)}</article>`;},
 e2:m=>{const S=sections(m);const tabs=[['Overview',S.filter(s=>['guests','compare'].includes(s.id))],['Fit & stay',S.filter(s=>['fit','stay'].includes(s.id))],['Sources',S.filter(s=>s.id==='trust')]];
  return `<article class="sheet e2 ${m.band[0]}">${top(m)}${hcBlock(m)}${keyGrid(m)}<div class=tabs role=tablist>${tabs.map(([t],i)=>`<button role=tab aria-selected=${i===0} data-tab=${i}>${t}</button>`).join('')}</div>${tabs.map(([t,ss],i)=>`<div role=tabpanel data-panel=${i} ${i?'hidden':''}>${ss.map(s=>`<section class=sec><div class=sh><h2>${s.title}</h2><span class=sum>${s.sum}</span></div>${s.body}</section>`).join('')}</div>`).join('')}${acts(m)}</article>`;},
 e3:m=>{const S=sections(m);return `<article class="sheet e3 ${m.band[0]}">${top(m)}${hcBlock(m)}${keyGrid(m)}${S.map((s,i)=>`<details class=acc ${i<2?'open':''}><summary><span class=at>${s.title}</span><span class=sum>${s.sum}</span><span class=chev aria-hidden=true>›</span></summary><div class=ab>${s.body}</div></details>`).join('')}${acts(m)}</article>`;},
};
const NOTE={e1:['E1 · Continuous','One scrolling sheet with a section index under the header; best when people read top to bottom'],e2:['E2 · Tabs','Three tabs (Overview · Fit & stay · Sources) keep the sheet short; the key-fact grid stays above the tabs'],e3:['E3 · Accordion','Every section collapses to its title and a one-line summary; Guests and Compared open by default']};

const css=fs.readFileSync('detail.css','utf8');
const pick=['Casa Cook El Gouna','Arabella Azur','Selena Bay beach resort'].map(n=>R.find(x=>x.name===n));
const keys=Object.keys(V);
const js=`document.addEventListener('click',e=>{const t=e.target.closest('[data-tab]');if(!t)return;const a=t.closest('article');a.querySelectorAll('[data-tab]').forEach(b=>b.setAttribute('aria-selected',b===t));a.querySelectorAll('[data-panel]').forEach(p=>p.hidden=p.dataset.panel!==t.dataset.tab);});`;
keys.forEach((k,i)=>pick.forEach((r,j)=>fs.writeFileSync(`n${i+1}${j+1}.html`,`<!doctype html><html lang=en><meta charset=utf8><style>${css}body{padding:12px 0}.acts{position:static}</style>${V[k](model(r))}<script>${js}</script>`)));
const D='/home/user/Hurghada_Resorts_v1/docs/redesign/detail-final';fs.mkdirSync(D,{recursive:true});
fs.writeFileSync(D+'/index.html',`<!doctype html><html lang=en><meta charset=utf8><meta name=viewport content="width=device-width,initial-scale=1"><title>Detail · E1–E3</title><style>${css}
.bar{position:sticky;top:0;z-index:9;display:flex;align-items:center;gap:10px;padding:10px 14px;background:#0f1015ee;backdrop-filter:blur(8px);border-bottom:1px solid #22242e}.bar h1{margin:0;font-size:15px}.bar p{margin:2px 0 0;font-size:12px;color:#a9a9b8}.bar .t{flex:1;min-width:0}
.nav{width:36px;height:36px;flex:none;border-radius:10px;border:1px solid #33354a;background:#1b1c25;color:#ecebf3;font-size:16px;cursor:pointer}.res{display:flex;gap:4px;justify-content:center;padding:8px}.res button{height:26px;padding:0 10px;border-radius:8px;border:0;background:#22242e;color:#a9a9b8;font:600 11px system-ui;cursor:pointer}.res button[aria-current=true]{background:#a99cf0;color:#121318}.wrap{padding:8px 0 40px}</style>
<div class=bar><button class=nav id=prev aria-label="Previous design">←</button><div class=t><h1 id=ttl></h1><p id=note></p></div><button class=nav id=next aria-label="Next design">→</button></div>
<div class=res>${pick.map((r,j)=>`<button data-r=${j}>${j+1} · ${r.name.split(' ').slice(0,2).join(' ')}</button>`).join('')}</div>
${keys.map((k,i)=>pick.map((r,j)=>`<div class=wrap data-v=${i} data-rr=${j} hidden>${V[k](model(r))}</div>`).join('')).join('')}
<script>${js}const T=${JSON.stringify(keys.map(k=>NOTE[k]))};let v=0,r=0;const W=[...document.querySelectorAll('.wrap')],B=[...document.querySelectorAll('[data-r]')];
function show(){W.forEach(w=>w.hidden=!(+w.dataset.v===v&&+w.dataset.rr===r));B.forEach(b=>b.setAttribute('aria-current',+b.dataset.r===r));ttl.textContent=T[v][0]+'  ('+(v+1)+'/3)';note.textContent=T[v][1]+' · ← → design · 1–3 resort';history.replaceState(null,'','#E'+(v+1)+'-'+(r+1));}
addEventListener('keydown',e=>{if(e.target.closest('summary,button')&&e.key===' ')return;if(e.key==='ArrowRight'){v=(v+1)%3;show();e.preventDefault();}else if(e.key==='ArrowLeft'){v=(v+2)%3;show();e.preventDefault();}else if(/^[1-3]$/.test(e.key)){r=+e.key-1;show();}});
prev.onclick=()=>{v=(v+2)%3;show();};next.onclick=()=>{v=(v+1)%3;show();};B.forEach(b=>b.onclick=()=>{r=+b.dataset.r;show();});const h=location.hash.match(/E(\\d)-(\\d)/);if(h){v=h[1]-1;r=h[2]-1;}show();focus();</script>`);
