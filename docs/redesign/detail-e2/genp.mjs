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

/* ---------- E2+ content: Ratings · Guests · Fit · Stay · Data ---------- */
const EXP=Object.fromEntries(JSON.parse(fs.readFileSync('/home/user/Hurghada_Resorts_v1/exports/resorts_all_sources.json','utf8')).resorts.map(e=>[e.id,e]));
const taOf=r=>EXP[r.id]?.tripadvisor?.profile?.traveler_ratings;
const sub=(r,t)=>taOf(r)?.subratings?.find(x=>x.type===t)?.rating??null;
const MATRIX=[['Rooms','room','RATE_ROOM'],['Service','service','RATE_SERVICE'],['Location','location','RATE_LOCATION'],['Food','food',null],['Cleanliness',null,'RATE_CLEANLINESS'],['Value',null,'RATE_VALUE'],['Sleep',null,'RATE_SLEEP'],['Sport & leisure','sport',null],['Hotel overall','hotel',null]];
const mean=a=>{a=a.filter(v=>v!=null);return a.length?a.reduce((x,y)=>x+y,0)/a.length:null;};
const AVG=Object.fromEntries(MATRIX.flatMap(([l,h,t])=>[[`h${l}`,h&&mean(R.map(x=>x.hc_detail?.aspects?.[h]))],[`t${l}`,t&&mean(R.map(x=>sub(x,t)))]]));
const FP={FINGERPRINT_SERVICE:'Service',FINGERPRINT_FOOD:'Food',FINGERPRINT_POOL:'Pool area',FINGERPRINT_BEACH:'Beach',FINGERPRINT_CLEANLINESS:'Cleanliness',FINGERPRINT_VALUE_FOR_MONEY:'Value for money',FINGERPRINT_COUPLE:'For couples',FINGERPRINT_FAMILY:'For families',FINGERPRINT_ACTIVITY:'Activities',FINGERPRINT_BARRIER_FREE:'Accessibility'};
const TRV=[['couple','Couples'],['family','Families'],['friends','Friends'],['single','Solo']];
const bars=(v,n)=>`<span class=sg6 aria-hidden=true>${Array.from({length:n},(_,i)=>`<i><u style="width:${v==null?0:Math.max(0,Math.min(1,v-i))*100}%"></u></i>`).join('')}</span>`;
const pct=(n,d)=>d?Math.round(n/d*100):0;

function tabsFor(m){const {r,F}=m;const d=r.hc_detail;const tags=new Set(d?.tag_codes??[]);const ta=taOf(r);
 /* 1 · Ratings */
 const asp=d?.aspects??{};const av=Object.entries(asp).filter(([,v])=>v!=null);
 const best=av.length?av.reduce((a,b)=>b[1]>a[1]?b:a):null,worst=av.length?av.reduce((a,b)=>b[1]<a[1]?b:a):null;
 const LBL=Object.fromEntries(MATRIX.filter(x=>x[1]).map(x=>[x[1],x[0]]));
 const plat=[['Google',x=>x.google_rating,r.google_rating,5],['HolidayCheck',x=>x.hc_rating,r.hc_rating,6],['Tripadvisor',x=>x.ta_rating,r.ta_rating,5]].map(([n,g,v,s])=>{const q=v==null?null:(()=>{const l=R.filter(x=>g(x)!=null);const better=l.filter(x=>g(x)>v).length;return {top:Math.max(1,Math.ceil((better+1)/l.length*100)),p:1-better/(l.length-1||1),of:l.length};})();
  return `<div class=pr><span class=lk>${n}</span><b>${v==null?unk:v.toFixed(1)}<small>/${s}</small></b>${q?`<span class=track role=img aria-label="Top ${q.top}% of ${q.of} on ${n}"><i style="left:${(q.p*100).toFixed(1)}%"></i></span><span class=cp>top <b>${q.top}%</b></span>`:'<span class="track off"></span><span class=cp>No rating</span>'}</div>`;}).join('');
 const cellM=(v,a,n)=>v==null?`<span class="mc none">${unk}</span>`:`<span class=mc><b>${v.toFixed(1)}</b>${a!=null&&Math.abs(v-a)>=0.2?`<small class=${v>a?'hi':'lo'} title="${v>a?'Above':'Below'} average (${a.toFixed(1)})">${v>a?'▲':'▼'}</small>`:'<small></small>'}${bars(v,n)}</span>`;
 const matrix=(d?.aspects||ta?.subratings)?`<div class=mx role=table aria-label="Category scores"><div class="mr mh" role=row><span role=columnheader>Category</span><span role=columnheader>HolidayCheck <small>/6</small></span><span role=columnheader>Tripadvisor <small>/5</small></span></div>${MATRIX.filter(([,h,t])=>(h&&asp[h]!=null)||(t&&sub(r,t)!=null)).map(([l,h,t])=>`<div class=mr role=row><span class=lk role=rowheader>${l}</span>${cellM(h?asp[h]:null,AVG['h'+l],6)}${cellM(t?sub(r,t):null,AVG['t'+l],5)}</div>`).join('')}</div><p class=fn>▲ ▼ 0.2 or more above / below the average of all ${R.length} resorts.</p>`:'';
 const bt=d?.by_traveler;const trvRows=bt?TRV.filter(([k])=>bt[k]?.count).map(([k,l])=>{const t=bt[k];return [l,t];}):[];
 const ranked=trvRows.filter(([,t])=>t.count>=20&&t.rating!=null).sort((a,b)=>b[1].rating-a[1].rating);
 const bestFor=ranked.length>1&&Math.round(ranked[0][1].rating*10)-Math.round(ranked[1][1].rating*10)>=1?ranked[0]:null;
 const allRev=trvRows.reduce((a,[,t])=>a+t.count,0);const mostly=[...trvRows].sort((a,b)=>b[1].count-a[1].count)[0];
 const trv=trvRows.length?`<h3 class=k>By traveller type <span class=kx>HolidayCheck</span></h3><div class=tvw>${trvRows.map(([l,t])=>`<div class="tv${bestFor&&bestFor[0]===l?' top':''}"><span class=cn>${l}</span><b>${t.rating!=null?t.rating.toFixed(1):'—'}</b>${bars(t.rating,6)}<span class=tc>${fmt(t.count)} · ${t.recommend_pct??'—'}%</span></div>`).join('')}</div><p class=fn>Score · reviews · recommend. ${bestFor?`<b>${bestFor[0]}</b> rate it highest.`:ranked.length>1?'All traveller types rate it within 0.1.':''}</p>`:'';
 const br=ta?.breakdowns;const btot=br?br.reduce((a,b)=>a+b.count,0):0;
 const spread=btot?`<h3 class=k>Review spread <span class=kx>Tripadvisor · ${fmt(btot)}</span></h3><div class=hist>${[5,4,3,2,1].map(k=>br.find(b=>b.rating===k)??{rating:k,count:0,rating_name:['','Terrible','Poor','Average','Very good','Excellent'][k]}).map(b=>`<div class=hr><span class=lk>${b.rating_name}</span><span class=hb><i style="width:${pct(b.count,btot)}%"></i></span><span class=cp>${pct(b.count,btot)}%</span></div>`).join('')}</div><p class=fn>${pct(br.filter(b=>b.rating<=2).reduce((a,b)=>a+b.count,0),btot)}% of reviews give 1–2 stars${d?` · ${r.hc_detail.recommend_pct}% recommend on HolidayCheck`:''}.</p>`:'';
 const taS=(ta?.subratings??[]).filter(x=>x.rating!=null);const tb=taS.length?taS.reduce((a,b)=>b.rating>a.rating?b:a):null,tw=taS.length?taS.reduce((a,b)=>b.rating<a.rating?b:a):null;
 const rVerdict=best?`Strongest: <b>${LBL[best[0]]} ${best[1].toFixed(1)}</b> · Weakest: <b>${LBL[worst[0]]} ${worst[1].toFixed(1)}</b>`:tb?`Strongest: <b>${tb.type_name} ${tb.rating.toFixed(1)}</b> · Weakest: <b>${tw.type_name} ${tw.rating.toFixed(1)}</b> <span class=vs>Tripadvisor</span>`:(r.composite_score!=null?`Rated on ${m.rates.filter(x=>x[1]!=null).length} of 3 platforms; no category scores yet`:'Not rated yet');
 const award=d?.award?`<p class=awd>★ HolidayCheck Award ${d.award.year}</p>`:'';
 const ratings={id:'ratings',t:'Ratings',vd:rVerdict,body:`${award}<h3 class=k>Per platform <span class=kx>rank among rated resorts</span></h3>${plat}${matrix?`<h3 class=k>Category scores</h3>${matrix}`:''}${trv}${spread}`};

 /* 2 · Guests */
 const fp=(d?.tag_codes??[]).filter(c=>FP[c]).map(c=>FP[c]);
 const item=(x,cls)=>`<li class=${cls}><span class=tk></span><div><b>${P[x.t]??x.t}</b>${P[x.t]?`<span class=full>${x.t}</span>`:''}<span class=meta>${meter(x.n)}${[...new Set(x.src.map(src))].join(' · ')}</span></div></li>`;
 const hasSay=m.ups.length||m.downs.length;
 const guests={id:'guests',t:'Guests',empty:!hasSay&&!fp.length,vd:hasSay?`${m.ups.length} strengths and ${m.downs.length} weaknesses mentioned`:fp.length?'Highlights from HolidayCheck reviews; no comments researched yet':'No guest comments researched yet',
  body:`${fp.length?`<h3 class=k>Guests highlight <span class=kx>HolidayCheck</span></h3><p class=fpl>${fp.map(x=>`<span>${x}</span>`).join('')}</p>`:''}${hasSay?`<div class=say><h3 class="k up">Top</h3><ul>${m.ups.map(x=>item(x,'up')).join('')||'<li class=none>None reported</li>'}</ul><h3 class="k dn">Flop</h3><ul>${m.downs.map(x=>item(x,'dn')).join('')||'<li class=none>None reported</li>'}</ul></div><p class=hint>${meter(2)} sources that mention a point (up to 3)</p>`:''}`};

 /* 3 · Fit */
 const hasTags=tags.size>0;
 const tagF=(codes)=>codes.some(c=>tags.has(c))?{s:'y',lvl:'C'}:hasTags?{s:'nl'}:{s:'u'};
 const resF=(k,codes)=>F[k]&&F[k].v!=null?{s:F[k].v===true?'y':F[k].v===false?'n':'u',lvl:F[k].lvl}:codes?tagF(codes):{s:'u'};
 const FAC=[['Spa','spa',['SPA']],['Gym','gym',['FITNESS']],['Kids club','kids_club',null],['Aqua park','aqua_park',['WATERPARK']],['Dive centre','dive_centre',null],['Kite centre','kite_centre',['KITESURFING']],['House reef',null,['HOUSE_REEF']],['Sandy beach',null,['SANDY_BEACH','SANDY_BAY','DREAM_BEACH','NATURAL_BEACH']],['Private beach',null,['PRIVATE_BEACH']],['Entertainment',null,['ANIMATION','EVENING_PROGRAM']],['Quiet atmosphere',null,['QUIET_ATMOSPHERE']],['Step-free access',null,['FINGERPRINT_BARRIER_FREE','DISABILITY_ACCESS']]].map(([l,k,c])=>({l,...(k?resF(k,c):tagF(c))}));
 const yes=FAC.filter(f=>f.s==='y').length;
 const mk={y:'✓',n:'✕',nl:'·',u:'?'},sr={y:'available',n:'not available',nl:'not listed',u:'unknown'};
 const facs=`<ul class=fac>${FAC.map(f=>`<li class=${f.s}><span class=mark aria-hidden=true>${mk[f.s]}</span><span>${f.l}</span>${f.s==='y'?ev(f.lvl):''}<span class=sr> ${sr[f.s]}</span></li>`).join('')}</ul>`;
 const adults=F.min_age?.v?`${F.min_age.v}+ only`:tags.has('ADULTS_ONLY')?'Adults only':null;
 const fitRows=row('Mostly visited by',mostly?mostly[0]:null,{sub:mostly?`${pct(mostly[1].count,allRev)}% of reviews`:null,lvl:mostly?'B':null})+row('Rated highest by',bestFor?bestFor[0]:ranked.length>1?'All alike':null,{sub:bestFor?`${bestFor[1].rating.toFixed(1)} / 6`:ranked.length>1?'within 0.1':null,lvl:ranked.length>1?'B':null})+row('Age policy',adults,{lvl:F.min_age?.lvl??(adults?'C':null)})+row('Beach',r.decision_tags.beach_type&&({lagoon:'Lagoon',sandy:'Sandy beach',house_reef:'House reef',pontoon:'Pontoon',mixed:'Sand & reef'})[r.decision_tags.beach_type],{lvl:r.levels?.beach_type});
 const fit={id:'fit',t:'Fit',empty:!yes&&!mostly,vd:`${yes} of ${FAC.length} features confirmed${mostly?` · mostly ${mostly[0].toLowerCase()} (${pct(mostly[1].count,allRev)}%)`:''}`,
  body:`${fitRows}<h3 class=k style="margin-top:14px">Features</h3>${facs}<p class=legend2>${['A','B','C'].map(k=>`<span>${ev(k)}${LV[k][0]}</span>`).join('')}<span><span class=mark2>·</span>Not listed</span></p><p class=fn>“Not listed” means no source mentions it; it does not mean the resort lacks it.</p>`};

 /* 4 · Stay */
 const dine=F.dining?Object.entries(F.dining.v).map(([k,{n}])=>row(DINE[k]??k,n)).join('')+row('In meal plan',AI[Object.values(F.dining.v)[0].ai]??'Not stated',{lvl:F.dining.lvl}):'';
 const stayKnown=r.food_concept||r.price_tier!=null||F.rooms||F.year_built||F.dining;
 const cr=([l,q,f,word])=>q.v==null?`<div class=cr><span class=lk>${l}</span><span class=cv>${unk}</span><span class="track off"></span><span class=cp>Not known</span></div>`:`<div class=cr><span class=lk>${l}</span><span class=cv>${f(q.v)}</span><span class=track role=img aria-label="${ord(q.pos)} ${word} of ${q.of}"><i style="left:${(q.p*100).toFixed(1)}%"></i></span><span class=cp>${q.pos===1?`<b>${cap(word)}</b>`:`<b>${ord(q.pos)}</b> ${word}`} of ${q.of}</span></div>`;
 const stay={id:'stay',t:'Stay',empty:!stayKnown,vd:[r.food_concept,F.rooms&&`${F.rooms.v} rooms`,r.selection?.coast_distance_m!=null&&`${r.selection.coast_distance_m} m to the sea`].filter(Boolean).join(' · ')||'Not researched yet',
  body:`${stayKnown?row('Meal plan',r.food_concept,{lvl:r.levels?.food_concept})+row('Price',r.price_tier!=null?`${eur(r.price_tier)} ${PW[r.price_tier]}`:null,{lvl:r.levels?.price_tier})+row('Rooms',F.rooms?.v,{lvl:F.rooms?.lvl})+row('Built',F.year_built?.v,{sub:F.renovation?`renovated ${F.renovation.v}`:null,lvl:F.year_built?.lvl})+dine:'<p class=fn style="margin:0 0 4px">Meal plan, price, rooms and dining are not researched yet.</p>'}
  <h3 class=k style="margin-top:16px">Location</h3><div class=axis><span>farther</span><span>closer</span></div>${m.cmpQ.slice(1).map(cr).join('')}<div class=axis style="margin-top:12px"><span>smaller</span><span>larger</span></div>${m.cmpS.map(cr).join('')}
  <a class=maplink href="https://www.openstreetmap.org/${r.osm_ref}">Open on map<small>${r.geo.lat.toFixed(4)}, ${r.geo.lng.toFixed(4)}</small></a>`};

 /* 5 · Data */
 const cnt=Object.fromEntries(Object.keys(LV).map(k=>[k,m.lv.filter(x=>x[1]===k).length]));
 const links=[['Google Maps',r.google_url,r.google_fetched_at],['HolidayCheck',d?.url,d?.scraped_at],['Tripadvisor',EXP[r.id]?.tripadvisor?.url,EXP[r.id]?.tripadvisor?.fetched_at]].filter(x=>x[1]);
 const data={id:'data',t:'Data',vd:`${m.known} of 12 key facts known · ${links.length} rating sources`,
  body:`<div class=stack role=img aria-label="${Object.entries(cnt).map(([k,n])=>`${n} ${LV[k][0]}`).join(', ')}">${['A','B','C','E'].map(k=>cnt[k]?`<i class=l${k} style="flex:${cnt[k]}"></i>`:'').join('')||'<i class=none style="flex:1"></i>'}</div>
  <div class=lg>${['A','B','C','E'].map(k=>`<span>${ev(k)}${LV[k][0]}<b>${cnt[k]}</b></span>`).join('')}</div>
  <h3 class=k style="margin-top:16px">Ratings from</h3><ul class=sl>${links.map(([n,u,at])=>`<li><a href="${u}">${n}</a><span>read ${date(String(at).slice(0,10))}</span></li>`).join('')}</ul>
  <h3 class=k style="margin-top:16px">Facts from</h3><ul class=sl>${[...m.bySite].map(([n,{u,what}])=>`<li><a href="${u}">${n}</a><span>${[...what].slice(0,3).join(', ')}${what.size>3?` +${what.size-3}`:''}</span></li>`).join('')}<li><a href="https://www.openstreetmap.org/${r.osm_ref}">OpenStreetMap</a><span>Location, size, distances</span></li></ul>
  <p class=fn>Score: all available platforms on one 0–100 scale, weighted by review count.${r.research?` Researched ${date(r.research.checked_at)}.`:' Not researched yet.'}</p>`};
 return [ratings,guests,fit,stay,data];}

/* ---------- frame: top part final (stub + perforation + header) ---------- */
function top(m){const {r}=m;const stars=r.stars?`<span class=chip role=img aria-label="${r.stars} of 5 stars">${'★'.repeat(r.stars)}<span class=off>${'★'.repeat(5-r.stars)}</span></span>`:`<span class=chip role=img aria-label="Stars unknown" title="Stars unknown"><span class=off>★★★★★</span></span>`;
 return `<div class=stub><div class=score><span class=k>Score</span><b class=sv>${r.composite_score==null?'–':Math.round(r.composite_score)}</b><span class=bw>${m.band[1]}</span><span class=rk>${m.rank?`<b>#${m.rank}</b> of ${RATED.length}`:'Not ranked'}</span></div>
 <div class=rates>${m.rates.map(([n,v,c,s])=>`<div class=rr><span class=rn>${n}</span><b>${v==null?'—':v.toFixed(1)}</b>${seg(v,s)}<span class=rc>${v==null?'No rating yet':`${fmt(c)} ratings`}</span></div>`).join('')}<div class=tot>${m.total?`<b>${fmt(m.total)}</b> ratings total`:'No ratings yet'}</div></div></div>
 <div class=perf></div><header class=hd><h1>${r.name}</h1><div class=hm>${stars}<span class=zone>${r.zone}</span><span class=air>✈ ${km(r.distances.airport_km)} km</span></div></header>`;}
function keyGrid(m){const {r,F}=m;return `<div class=grid>${cell('Town',m.town,r.distances.town_km!=null?`${km(r.distances.town_km)} km`:null)}${cell('Price',eur(r.price_tier),PW[r.price_tier],r.levels?.price_tier==='E')}${cell('Built',F.year_built?.v,F.renovation?`ren. ${F.renovation.v}`:null)}
 ${cell('Meal plan',r.food_concept)}${cell('Rooms',F.rooms?.v)}${cell('Sea',r.selection?.coast_distance_m!=null?`${r.selection.coast_distance_m} m`:null)}${cell('Dining',m.outlets?`${m.outlets} outlets`:null)}${cell('Family',m.fam[0],m.fam[1])}${cell('Wellness',m.well)}</div>
 <p class=legend aria-label="Evidence legend">${['A','B','C','E'].map(k=>`<span>${ev(k)}${LV[k][0]}</span>`).join('')}</p>`;}
const acts=m=>`<nav class=acts aria-label=Actions><button>♡<span>Shortlist</span></button><button>⇄<span>Compare</span></button><button>⌖<span>Map</span></button>${m.website?`<a href="${m.website}">↗<span>Website</span></a>`:''}</nav>`;
const E2=m=>{const T=tabsFor(m);const id=m.r.id;
 return `<article class="sheet e2 ${m.band[0]}">${top(m)}${keyGrid(m).replace(/<p class=legend[\s\S]*?<\/p>/,'')}
 <div class=tabs role=tablist aria-label="Resort details">${T.map((t,i)=>`<button role=tab id=${id}-t${i} aria-controls=${id}-p${i} aria-selected=${i===0} tabindex=${i?-1:0} data-tab=${i} class="${t.empty?'empty':''}">${t.t}</button>`).join('')}<span class=ind aria-hidden=true></span></div>
 ${T.map((t,i)=>`<section role=tabpanel id=${id}-p${i} aria-labelledby=${id}-t${i} data-panel=${i} ${i?'hidden':''} tabindex=0><p class=vd>${t.vd}</p>${t.body}</section>`).join('')}${acts(m)}</article>`;};

const pick=['Casa Cook El Gouna','Arabella Azur','Selena Bay beach resort'].map(n=>R.find(x=>x.name===n));
const css=fs.readFileSync('detail.css','utf8')+fs.readFileSync('e2plus.css','utf8');
const js=`function sel(t,f){const a=t.closest('article');const tabs=[...a.querySelectorAll('[role=tab]')];tabs.forEach(b=>{const on=b===t;b.setAttribute('aria-selected',on);b.tabIndex=on?0:-1;});a.querySelectorAll('[data-panel]').forEach(p=>p.hidden=p.dataset.panel!==t.dataset.tab);a.style.setProperty('--i',t.dataset.tab);if(f)t.focus();sessionStorage.tab=t.dataset.tab;}
document.addEventListener('click',e=>{const t=e.target.closest('[role=tab]');if(t)sel(t);});
document.addEventListener('keydown',e=>{const t=e.target.closest('[role=tab]');if(!t)return;const l=[...t.parentNode.querySelectorAll('[role=tab]')];let i=l.indexOf(t);if(e.key==='ArrowRight')i=(i+1)%l.length;else if(e.key==='ArrowLeft')i=(i+l.length-1)%l.length;else if(e.key==='Home')i=0;else if(e.key==='End')i=l.length-1;else return;e.preventDefault();e.stopPropagation();sel(l[i],true);},true);`;
pick.forEach((r,j)=>fs.writeFileSync(`p${j+1}.html`,`<!doctype html><html lang=en><meta charset=utf8><style>${css}body{padding:12px 0}.acts{position:static}</style>${E2(model(r))}<script>${js}</script>`));
const D='/home/user/Hurghada_Resorts_v1/docs/redesign/detail-e2';fs.mkdirSync(D,{recursive:true});
fs.writeFileSync(D+'/index.html',`<!doctype html><html lang=en><meta charset=utf8><meta name=viewport content="width=device-width,initial-scale=1"><title>Detail · E2+</title><style>${css}
.bar{position:sticky;top:0;z-index:9;display:flex;align-items:center;gap:10px;padding:10px 14px;background:#0f1015ee;backdrop-filter:blur(8px);border-bottom:1px solid #22242e}.bar h1{margin:0;font-size:15px}.bar p{margin:2px 0 0;font-size:12px;color:#a9a9b8}.bar .t{flex:1;min-width:0}
.nav{width:36px;height:36px;flex:none;border-radius:10px;border:1px solid #33354a;background:#1b1c25;color:#ecebf3;font-size:16px;cursor:pointer}.wrap{padding:12px 0 40px}.e2 .tabs{top:57px}</style>
<div class=bar><button class=nav id=prev aria-label="Previous resort">←</button><div class=t><h1 id=ttl></h1><p>← → resort · 1–5 tab · Tab key then ← → inside the tab bar</p></div><button class=nav id=next aria-label="Next resort">→</button></div>
${pick.map((r,j)=>`<div class=wrap data-rr=${j} hidden>${E2(model(r))}</div>`).join('')}
<script>${js}const N=${JSON.stringify(pick.map(r=>r.name))};let r=0;const W=[...document.querySelectorAll('.wrap')];
function show(){W.forEach(w=>w.hidden=+w.dataset.rr!==r);ttl.textContent='E2+ · '+N[r]+'  ('+(r+1)+'/3)';history.replaceState(null,'','#'+(r+1));const t=+(sessionStorage.tab||0);const b=W[r].querySelector('[data-tab="'+t+'"]');if(b)sel(b);}
addEventListener('keydown',e=>{if(e.target.closest('[role=tab]'))return;if(e.key==='ArrowRight'){r=(r+1)%3;show();e.preventDefault();}else if(e.key==='ArrowLeft'){r=(r+2)%3;show();e.preventDefault();}else if(/^[1-5]$/.test(e.key)){const b=W[r].querySelector('[data-tab="'+(e.key-1)+'"]');if(b)sel(b);}});
prev.onclick=()=>{r=(r+2)%3;show();};next.onclick=()=>{r=(r+1)%3;show();};const h=location.hash.match(/(\\d)/);if(h)r=h[1]-1;show();</script>`);
console.log('ok');
