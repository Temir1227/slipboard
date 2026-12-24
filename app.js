const $=i=>document.getElementById(i),esc=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt()+';');
const usd=n=>'$'+Math.round(n).toLocaleString('en-US'),plu=w=>/person$/i.test(w)?w.replace(/erson$/i,'eople'):/[^aeiou]y$/i.test(w)?w.slice(0,-1)+'ies':/(s|x|ch|sh)$/i.test(w)?w+'es':w+'s',pl=(n,w)=>n+' '+(n===1?w:plu(w)),cap=s=>s?s[0].toUpperCase()+s.slice(1):s,clone=x=>JSON.parse(JSON.stringify(x));
const localDay=()=>{const n=new Date(),p=x=>String(x).padStart(2,'0');return n.getFullYear()+'-'+p(n.getMonth()+1)+'-'+p(n.getDate())};
const fmt=(iso,o)=>new Date(iso+'T00:00Z').toLocaleDateString('en-US',{timeZone:'UTC',...o}),day=iso=>iso?fmt(iso,{month:'short',day:'numeric'}):'',wday=iso=>fmt(iso,{weekday:'short',month:'short',day:'numeric'}),long=iso=>fmt(iso,{month:'short',day:'numeric',year:'numeric'});
// The links are always the same: something arrives, someone does a task with it, and the task belongs to something you promised.
// Only the words change. Each set names the five kinds, and people can type their own names over them.
const SETS={
  any:{job:'Goal',step:'Task',crew:'Person',supplier:'Supplier',order:'Delivery',away:'away',back:'is back',extra:'hired help',extraDo:'Hire help for',costs:'extra costs',who:'Contact',subs:['send things','do the tasks','must be done in time']},
  wedding:{job:'Part',step:'Task',crew:'Person',supplier:'Shop',order:'Delivery',away:'away',back:'is back',extra:'hired help',extraDo:'Hire help for',costs:'extra costs',who:'Contact',subs:['send things','do the tasks','must be ready in time']},
  jobs:{job:'Job',step:'Step',crew:'Crew',supplier:'Supplier',order:'Delivery',away:'away',back:'is back',extra:'stand-in',extraDo:'Hire a stand-in for',costs:'late fees',who:'Customer',subs:['send parts','do the work','go to customers']},
  floor:{job:'Job',step:'Step',crew:'Machine',supplier:'Supplier',order:'Delivery',away:'down',back:'runs again',extra:'outside shop',extraDo:'Use an outside shop for',costs:'late fees',who:'Customer',subs:['send parts','do the work','go to customers']}};
const SETNAMES={any:'Anything: an event, a move, a launch',jobs:'Jobs with crews',floor:'A floor with machines'};
const wordsOf=w=>({...SETS[w.words]||SETS.any,...Object.fromEntries(Object.entries(w.names||{}).filter(([,v])=>v))});
const lw=k=>word[k].toLowerCase(),lws=k=>plu(word[k]).toLowerCase(),unit=()=>W.week===7?'day':'workday',an=w=>(/^[aeiou]/i.test(w)?'an ':'a ')+w;
const KIND={job:'job',step:'step',order:'order',supplier:'supplier',crew:'crew'};
const NAMES={wedding:'Wedding example',remodeler:'Home builder example',factory:'Factory example',mine:'My own work'};
const none=()=>({job:[],step:[],order:[],supplier:[],crew:[]});
const KEY='slipboard-1';let keep=true;
const fresh=k=>{if(k==='mine')return{words:'any',week:7,today:'',things:none(),log:[],ideas:[],ok:{},raw:{},rawDates:''};const s=SAMPLES[k],r=loadTables({today:s.today,week:s.week,dates:'',tables:s.tables,answers:{...s.answers}});return{words:s.words,week:s.week,today:s.today,things:r.data.things,log:[],ideas:[],ok:{},raw:{},rawDates:'',ev:s.ev,fixes:[]}};
let all={cur:'wedding',spaces:{}};
try{const v=JSON.parse(localStorage.getItem(KEY));if(v&&v.spaces&&NAMES[v.cur])all=v}catch{}
const seen=()=>{try{return localStorage.getItem('tour-1')||Object.keys(all.spaces).length>0}catch{return true}};
// When the browser runs out of room, the oldest ways back go first. The work itself always stays.
const save=()=>{for(;;)try{localStorage.setItem(KEY,JSON.stringify(tour===null?all:{...all,cur:tourBack.cur,spaces:{...all.spaces,tour:undefined}}));return keep=true}catch{const l=Object.values(all.spaces).map(s=>s.log.filter(x=>x.was)).sort((a,b)=>b.length-a.length)[0];if(!l?.length)return keep=false;delete l.pop().was}};
const fresh1=!seen();
let W,word,view='map',flat=false,open=false,run=null,sel='',tab='what',M,M0,R,base,T,by='job',zoom=innerWidth<820?34:30,kind='job',filter='',weak=null,done=null,offers=[],doneMsg='',chain=new Set();

const today=()=>W.today||localDay();
const MARK='<svg viewBox="0 0 48 48" aria-hidden="true"><path d="M3 24C10 13 17 9 24 9s14 4 21 15c-7 11-14 15-21 15S10 35 3 24z"/><circle cx="24" cy="24" r="9.5"/><circle cx="24" cy="24" r="3.5" class="pupil"/></svg>';
// Messages from the loader use the plain names of the tables. The page says them in this schedule's own words.
const term=s=>s.replace(/\b(job|step|crew|supplier|order)(s?)\b/gi,(m,k,p)=>{const w=word[k.toLowerCase()],t=p?plu(w):w;return m[0]===m[0].toUpperCase()?cap(t):t.toLowerCase()});
const active=th=>({...th,order:th.order.filter(o=>!o.arrived)});
const d=n=>day(M.toDate(n)),iso=n=>M.toDate(n);
const jobOf=s=>T[T[s].job],stepName=s=>`${T[s].name}, ${jobOf(s).name}`;
const kindOfId=id=>{for(const k in KIND)if(W.things[k].some(x=>x.id===id))return k;return''};
const orderName=o=>o.name.startsWith('Order ')?o.name:`${o.name} (${o.id})`;
const kindWord=k=>word[k];

function prep(){
  W=all.spaces[all.cur]??=fresh(all.cur);word=wordsOf(W);
  const th=active(W.things),ids=new Set(Object.values(th).flat().map(x=>x.id)),ev=W.ev;
  if(ev&&!(ev.orders||[ev.crew||ev.step]).every(id=>ids.has(id))){W.ev=null;W.fixes=[]}
  W.fixes=(W.fixes||[]).filter(f=>[f.order,f.supplier,f.step,f.before].every(x=>!x||ids.has(x)));
  if(!th.job.length){M=null;T=Object.fromEntries(Object.values(W.things).flat().map(x=>[x.id,x]));return}
  M0=createMap({today:today(),week:W.week,things:th});base=M0.play();
  // An order that has not come holds its step, even if the plan says the step has begun.
  const wait=new Set((W.ev?.orders||[]).map(o=>th.order.find(x=>x.id===o)?.step).filter(s=>M0.locked[s]));
  M=wait.size?createMap({today:today(),week:W.week,things:{...th,step:th.step.map(s=>wait.has(s.id)?{...s,held:true}:s)}}):M0;
  T=Object.fromEntries(Object.values(W.things).flat().map(x=>[x.id,x]));
  R=M.play(W.ev||{},W.fixes);if(!R){W.fixes=[];R=M.play(W.ev||{})}
  if(sel&&!T[sel])sel='';
  chain=new Set();if(W.ev&&T[sel]&&kindOfId(sel)==='job')for(const c of whyOf(sel))chain.add(c.step);
}
const moved=s=>R.end[s]>M.planned[s]+T[s].days;
const lastMoved=j=>{const l=M.stepsOf[j]||[],m=l.filter(moved);return R.jobs[j].slip>0?l[l.length-1]:m[m.length-1]};
const whyOf=j=>{const s=lastMoved(j);return s?M.why(R,s):[]};
const evDays=()=>pl(W.ev.days,unit());
function evText(e=W.ev){
  if(e.crew)return`${T[e.crew].name} is ${word.away} for ${pl(e.days,unit())}`;
  if(e.step)return`${stepName(e.step)} takes ${pl(e.days,unit())} longer`;
  return e.orders.length>1?`All ${pl(e.orders.length,'open '+lw('order'))} from ${T[T[e.orders[0]].supplier].name} are ${pl(e.days,unit())} late`:`${orderName(T[e.orders[0]])} is ${pl(e.days,unit())} late`;
}
function because(c){
  const me=stepName(c.step),x=W.fixes.find(f=>f.order===c.cause);
  if(c.kind==='order')return`${me}: waits for ${orderName(T[c.cause])} from ${T[x?x.supplier:T[c.cause].supplier].name}. It lands ${d(R.lands[c.cause])}, not ${d(M.due[c.cause])}.`;
  if(c.kind==='step')return`${me}: waits for ${T[c.cause].name} before it, done ${d(R.end[c.cause]-1)}.`;
  if(c.kind==='wait')return`${me}: waits for ${stepName(c.cause)}, done ${d(R.end[c.cause]-1)}.`;
  if(c.kind==='crew')return`${me}: ${T[T[c.step].crew].name} is busy with ${stepName(c.cause)} until ${d(R.end[c.cause]-1)}.`;
  if(c.kind==='out')return M.locked[c.step]?`${me}: was under way when ${T[c.cause].name} went ${word.away}. It ends ${d(R.end[c.step]-1)}.`:`${me}: ${T[c.cause].name} is ${word.away} until ${d(M.now+W.ev.days-1)}.`;
  if(c.kind==='slow')return`${me}: takes ${evDays()} longer and ends ${d(R.end[c.step]-1)}.`;
  return`${me}: starts as planned.`;
}
const fixText=f=>f.kind==='swap'?`Buy ${orderName(T[f.order])} from ${T[f.supplier].name}`:f.kind==='first'?`On ${T[T[f.step].crew].name}, do ${stepName(f.step)} before ${stepName(f.before)}`:`${word.extraDo} ${stepName(f.step)}, ${pl(T[f.step].days,'day')}`;
const effect=(a,b)=>{const p=[],f=a.total.lateDays-b.total.lateDays,m=a.total.fees-b.total.fees;if(f)p.push(`${pl(f,'late day')} fewer`);if(a.total.late>b.total.late)p.push(pl(a.total.late-b.total.late,'promise')+' kept');if(m>0)p.push(usd(m)+' less in fees');if(!p.length)p.push(pl(a.total.slip-b.total.slip,'day')+' less slipping');return p.join(', ')};
const money=n=>n?(n<0?'Saves '+usd(-n):'Costs '+usd(n)):'Free';

const ICON={map:'M10 2l7 4v8l-7 4-7-4V6zM3 6l7 4 7-4M10 10v8',board:'M3 5h9M7 10h10M4 15h8',more:'M4 10h.1M10 10h.1M16 10h.1',records:'M3 4h14v12H3zM3 8h14M8 8v8',ideas:'M10 3v4M10 7l-5 4v5M10 7l5 4v5',data:'M10 3v9M6 8l4 4 4-4M4 16h12',log:'M10 5v5l3 2M10 3a7 7 0 1 0 .1 0',help:'M7.5 8a2.5 2.5 0 1 1 3.6 2.2c-.8.4-1.1.9-1.1 1.8M10 14.8v.1',own:'M10 4v12M4 10h12',order:'M2 6h10v8H2zM12 9h4l2 3v2h-6M5 14v2M15 14v2',crew:'M10 3l8 14H2zM10 8v4M10 14.5v.1',step:'M10 5v5l3 2M10 3a7 7 0 1 0 .1 0'};
const VIEWS={map:'Map',board:'Schedule',records:'Lists',ideas:'Compare plans',data:'Files',log:'History',more:'More'};
const INMORE=['ideas','data','log'],icon=k=>`<svg viewBox="0 0 20 20" aria-hidden="true"><path d="${ICON[k]}" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
function dueNow(){if(!M)return[];return active(W.things).order.filter(o=>o.due<=today()).sort((a,b)=>a.due<b.due?-1:1)}
function draw(){
  prep();save();
  document.body.dataset.page=view;document.body.classList.toggle('touring',tour!==null);
  $('rail').innerHTML=['map','board','records','more'].map(k=>`<button data-view="${k}" ${k===view||k==='more'&&INMORE.includes(view)?'aria-current="page"':''}>${icon(k)}<span>${VIEWS[k]}</span></button>`).join('');
  $('space').innerHTML=Object.entries(NAMES).map(([k,v])=>`<option value="${k}" ${k===all.cur?'selected':''}>${v}</option>`).join('');
  $('today').textContent=(W.today?'Example day: ':'')+wday(today());$('undo').hidden=!W.log.some(l=>l.was);
  const box=$('board'),x=box?.scrollLeft,y=box?.scrollTop;
  $('main').innerHTML=!M&&!['data','log','more'].includes(view)?empty():({map:vMap,board:vBoard,more:vMore,records:vRecords,ideas:vIdeas,data:vData,log:vLog})[view]();
  if($('board')&&x!==undefined){$('board').scrollLeft=x;$('board').scrollTop=y}if(view==='map'&&flat)lines();
  drawSide();if(view==='map'&&!flat)mount();drawTour();
}
const own=()=>`<details data-fold="own2" ${folds.own2?'open':''}><summary>Use your own words</summary><p class="small soft" style="padding-bottom:8px">What do you call each kind of thing? Type one word each, or leave it.</p><div class="f2" style="padding-bottom:12px">${[['job','What has to be ready'],['step','What someone does for it'],['crew','Who or what does it'],['supplier','Where things come from'],['order','Something on its way']].map(([k,t])=>`<label>${t}<input data-name="${k}" maxlength="24" placeholder="${(SETS[W.words]||SETS.any)[k]}" value="${esc(W.names?.[k]||'')}"></label>`).join('')}</div></details>`;
const empty=()=>`<div class="card pad" style="display:grid;gap:14px;max-width:620px"><h1>Put in your own work</h1><p>You need to know three things: what has to be ready and when, the ${lws('step')} to get there, and who does each one.</p><label>What are you planning?<select id="words">${Object.entries(SETNAMES).map(([k,v])=>`<option value="${k}" ${W.words===k?'selected':''}>${v}</option>`).join('')}</select></label><label>Do weekends count?<select id="week"><option value="7">Yes, every day counts</option><option value="5" ${W.week===7?'':'selected'}>No, Monday to Friday</option></select></label>${own()}<div class="row"><button class="b go" data-new="job">Add ${an(lw('job'))}</button><button class="b" data-view="data">Load files</button></div></div>`;
// The whole situation in one sentence and one line below it. Every page says it the same way.
const plain=t=>t.replace(/ \([A-Z]+-?\d+\)/g,'');
function say(){
  const t=R.total,b=base.total,n=M.data.things.job.length,J=lw('job'),e=W.ev;
  if(run&&!run.done)return['Looking for a way to catch up','Each line is a real check on this schedule.',''];
  if(!e&&done)return['Saved',done.todo.length?`The schedule is updated. ${pl(done.todo.length,'thing')} to do now.`:'The schedule is updated.','good'];
  if(!e)return[b.late?`${pl(b.late,J)} already planned late`:n===1?`Your ${J} is on time`:'Everything is on time',`${pl(n,J)}, ${pl(active(W.things).order.length,lw('order'))} on the way.`,b.late?'bad':'good'];
  if(W.fixes.length){const o=M.play(e,[]).total,save=o.fees-t.fees-R.cost;return[t.late?`${pl(t.late,J)} late, not ${o.late}`:`Every ${J} is on time again`,`${pl(W.fixes.length,'change')}. ${R.cost>0?`Costs ${usd(R.cost)}`:R.cost<0?`Saves ${usd(-R.cost)}`:'Costs nothing'}${save>0&&o.fees>t.fees?`, and you end up ${usd(save)} better off`:''}.`,t.late?'warn':'good']}
  return[t.late?`${pl(t.late,J)} will be late`:t.moved?(t.moved===1?`1 ${J} moves, but stays on time`:`${t.moved} ${plu(J)} move, but stay on time`):'Nothing moves. You have time.',`${plain(evText())}.${t.fees?` That is ${usd(t.fees)} in ${word.costs}.`:''}`,t.late?'bad':'good'];
}
function banner(){const[h,p,c]=say();return`<div id="banner"><i class="dot ${c}"></i><div class="grow"><h1>${esc(h)}</h1><p class="soft">${esc(p)}</p></div>${acts()}</div>`}
// One main button at a time. The rest is quiet.
function acts(panel){
  const go=(d,t)=>`<button class="b go" ${d}>${t}</button>`,b=(d,t)=>`<button class="b" ${d}>${t}</button>`;let l=[];
  if(run&&!run.done)l=[b('data-do="skip"','Skip to the answer')];
  else if(!W.ev&&done)l=[go('data-open="what"','Show me what to do'),b('data-do="finished"','Done')];
  else if(!W.ev)l=[go('data-do="wrong"','Something went wrong?'),dueNow().length?b('data-open="what"',`${pl(dueNow().length,lw('order'))} to check`):b('data-open="what"','Today')];
  else{const ready=W.fixes.length||run?.done||R.total.lateDays<=base.total.lateDays;l=[ready?go('data-do="commit"',W.fixes.length?'Save this plan':'Save it as it is'):go('data-do="plan"','Find a way to catch up'),panel?'':b('data-open="what"',W.fixes.length?'See the plan':'Details'),b('data-do="drop"','Close')]}
  return`<div class="acts">${l.join('')}</div>`;
}
const seg=(name,opts,cur)=>`<div class="seg" role="group">${Object.entries(opts).map(([k,v])=>`<button data-${name}="${k}" aria-pressed="${k===String(cur)}">${v}</button>`).join('')}</div>`;
function vBoard(){
  const D=M.data.things,ps=D.step.map(s=>M.planned[s.id]),lo=Math.max(Math.min(0,...ps),-10),hi=Math.max(...D.job.map(j=>Math.max(R.jobs[j.id].finish,R.jobs[j.id].promised)),lo+24)+3,w=hi-lo,lab=innerWidth<820?116:168;
  const X=n=>`calc(var(--dw)*${n-lo})`,span=(a,b)=>`left:${X(Math.max(a,lo))};width:calc(var(--dw)*${b-Math.max(a,lo)} - 2px)`;
  const WK=W.week===7?7:5;let head='';for(let n=lo;n<hi;n++){const t=iso(n);head+=`<i style="left:${X(n)}">${+t.slice(8)}</i>`;if(((n%WK)+WK)%WK===0)head+=`<em style="left:${X(n)}">${fmt(t,{month:'short'})}</em>`}
  const now=`<div class="now" style="left:${X(M.now)}"></div>`;
  const blk=s=>{if(R.end[s.id]<=lo)return'';const mv=moved(s.id),l=R.jobs[s.job].late&&R.jobs[s.job].slip>0,t=by==='job'?s.name:T[s.job].name;
    return(mv&&M.planned[s.id]+s.days>lo?`<div class="ghost" style="${span(M.planned[s.id],M.planned[s.id]+s.days)}"></div>`:'')+`<button class="blk ${mv?(l?'late':'mv'):''} ${R.end[s.id]<=M.now?'done':''} ${sel===s.id?'on':''} ${chain.has(s.id)?'chain':''}" data-sel="${esc(s.id)}" style="${span(R.start[s.id],R.end[s.id])}" title="${esc(`${s.name}, ${T[s.job].name}. ${T[s.crew].name}. ${d(R.start[s.id])} to ${d(R.end[s.id]-1)}`)}">${esc(t)}</button>`};
  const at={};for(const o of D.order){const n=R.lands[o.id];if(n>=lo)(at[n]??=[]).push(o)}
  const high=Math.max(1,...Object.values(at).map(l=>l.length));
  const drops=Object.entries(at).map(([n,l])=>l.map((o,i)=>`<button class="drop ${W.ev?.orders?.includes(o.id)||W.fixes.some(f=>f.order===o.id)?'mv':''} ${sel===o.id?'on':''}" data-sel="${esc(o.id)}" style="left:calc(var(--dw)*${n-lo} + 2px);top:${4+i*23}px" title="${esc(orderName(o)+' from '+T[o.supplier].name+', '+d(+n))}">${esc(T[o.supplier].name.split(/\s+/).map(x=>x[0]).join('').slice(0,2).toUpperCase())}</button>`).join('')).join('');
  const rows=(by==='job'?D.job:D.crew.filter(c=>M.lineUp[c.id])).map(x=>{const l=by==='job'?M.stepsOf[x.id]:M.lineUp[x.id],r=by==='job'&&R.jobs[x.id];
    const note=r?(r.late?`<span class="bad">${pl(r.late,'day')} late</span>`:`<span>${r.promised-r.finish?pl(r.promised-r.finish,'day')+' spare':'just in time'}</span>`):W.ev?.crew===x.id?`<span class="bad">${word.away} ${pl(W.ev.days,'day')}</span>`:`<span>${pl(l.filter(s=>R.end[s]>M.now).length,lw('step'))} to go</span>`;
    return`<div class="line"><button data-sel="${esc(x.id)}" aria-pressed="${sel===x.id}">${esc(x.name)}${note}</button><div class="lane" style="width:calc(var(--dw)*${w})">${now}${l.map(s=>blk(T[s])).join('')}${r&&r.promised>=lo?`<div class="flag" title="Promised ${d(r.promised)}" style="left:${X(r.promised+1)}"></div>`:''}</div></div>`}).join('');
  return banner()+`<div class="row"><div class="row grow">${seg('by',{job:'By '+lw('job'),crew:'By '+lw('crew')},by)}${seg('zoom',{18:'Month',30:'Weeks',56:'Days'},zoom)}</div><button class="b" data-new="job">Add ${lw('job')}</button><button class="b" data-new="order">Add ${lw('order')}</button></div>
  <div id="board" class="card" style="--dw:${zoom}px;--wk:${WK};--lab:${lab}px"><div class="grid"><div class="line head"><b></b><div class="lane" style="width:calc(var(--dw)*${w})">${zoom<24?head.replace(/<i.*?<\/i>/g,''):head}</div></div>${D.order.length?`<div class="line"><b>${plu(word.order)}<br><span class="soft small" style="font-weight:400">by ${lw('supplier')}</span></b><div class="lane" style="width:calc(var(--dw)*${w});min-height:${high*23+6}px">${now}${drops}</div></div>`:''}${rows}</div></div>
  <p class="key"><span><i style="background:var(--step)"></i>On plan</span><span><i style="background:var(--warn)"></i>Moved, still on time</span><span><i style="background:var(--bad)"></i>Moved, misses its date</span><span><i style="border:1px dashed var(--soft)"></i>Where it was</span>${by==='job'?'<span>Flag: promised date</span>':''}</p>`;
}
function vMore(){const row=(d,i,t,p)=>`<button ${d}>${icon(i)}<span><b>${t}</b><br><span class="soft">${p}</span></span></button>`;return`<div class="more"><h1>More</h1>${row('data-do="help"','help','How it works','A one minute tour, and what the colours mean')}${all.cur==='mine'?'':row('data-do="mine"','own','Use my own work','Type it in, or paste it from a spreadsheet')}${INMORE.map(k=>row(`data-view="${k}"`,k,VIEWS[k],{ideas:'Keep several plans and pick the best one',data:'Load your files, or take your data out',log:'See every change and go back'}[k])).join('')}<p class="soft small">${keep?'Saved in this browser. Nothing is sent anywhere.':'This browser does not let the page save. Download your files before you close it.'}</p></div>`}
const stage=createStage(id=>{if(tour!==null)return;sel=id;tab='item';open=true;draw()});
function vMap(){
  const bar=`<div class="mapbar">${flat?'':'<button class="b" data-cam="in" aria-label="Closer">+</button><button class="b" data-cam="out" aria-label="Farther">−</button><button class="b" data-cam="reset">Reset</button>'}<button class="b" data-flat="${!flat}">${flat?'Back to 3D':'Flat'}</button></div>`;
  if(flat)return vGraph(bar.replace('mapbar','row'));
  const[h,p,c]=say(),at=run&&!run.done?`<ol class="trail">${run.steps.slice(Math.max(0,run.n-3),run.n).map((s,i,l)=>`<li class="${i===l.length-1?'at':''}"><b>${esc(s.t)}</b><span>${esc(plain(s.more).replace(/\b[A-Z]{1,4}-\d+ (?=[A-Z])/g,''))}</span></li>`).join('')}</ol>`:'';
  return`<div id="stage"><div id="hero"><div id="say"><i class="dot ${c}"></i><h1>${esc(h)}</h1><p>${esc(p)}</p>${innerWidth>820?'':at}</div>${acts()}${innerWidth>820?at:''}</div>${bar}<p class="key"><span><i class="k0"></i>On time</span><span><i class="k1"></i>Moved, still on time</span><span><i class="k2"></i>Late</span></p></div>`;
}
// What the 3D map shows, from the same numbers as the board.
// The map draws in the space the words leave free.
function pads(){const b=$('stage').getBoundingClientRect(),w=$('say').getBoundingClientRect(),a=$('hero').querySelector('.acts').getBoundingClientRect(),c=$('tour').getBoundingClientRect();if(innerWidth>820)return{l:Math.min(380,b.width*.3),r:open?400:10,t:10,b:20};return{l:0,r:0,t:w.bottom-b.top,b:tour!==null?b.bottom-Math.min(b.bottom,c.top||b.bottom):b.bottom-a.top+26}}
// The words and buttons that lie over the map. Name tags keep clear of them.
function covers(){const b=$('stage').getBoundingClientRect();return[$('top'),$('say'),$('hero').querySelector('.acts'),$('stage').querySelector('.mapbar'),tour!==null&&$('tour')].filter(Boolean).map(e=>e.getBoundingClientRect()).filter(r=>r.width&&r.height).map(r=>[r.left-b.left,r.top-b.top,r.right-b.left,r.bottom-b.top])}
function mount(){
  const box=$('stage');if(!box||!M)return;const D=M.data.things,ev=W.ev||{},nodes=[],links=new Map(),items=[];
  for(const s of D.supplier)if(M.ships[s.id]){const l=M.ships[s.id],n=l.filter(o=>ev.orders?.includes(o)&&!W.fixes.some(f=>f.order===o)).length;nodes.push({id:s.id,kind:'supplier',name:s.name,tone:n?'bad':'calm',note:n?`${pl(n,lw('order'))} ${pl(ev.days,'day')} late`:pl(l.length,lw('order')),size:6+Math.min(12,l.length)*1.5})}
  const load=D.crew.map(c=>(M.lineUp[c.id]||[]).reduce((n,s)=>n+T[s].days,0)),most=Math.max(1,...load);
  D.crew.forEach((c,i)=>{if(!M.lineUp[c.id])return;const n=M.lineUp[c.id].filter(moved).length,out=ev.crew===c.id;nodes.push({id:c.id,kind:'crew',name:c.name,tone:out?'bad':n?'warn':'calm',note:out?`${word.away} ${pl(ev.days,'day')}`:n?`${pl(n,lw('step'))} moved`:`${pl(load[i],unit())} of work`,size:8+load[i]/most*34})});
  const worst=Math.max(1,...D.job.map(j=>R.jobs[j.id].late));
  for(const j of D.job){const r=R.jobs[j.id];nodes.push({id:j.id,kind:'job',name:j.name,tone:r.late?'bad':r.moved?'warn':'calm',note:r.late?`${pl(r.late,'day')} late`:r.slip>0?`${pl(r.slip,'day')} later, on time`:r.moved?'moved, on time':'on time',size:4+(r.late?16+r.late/worst*62:0)})}
  const rank={calm:0,warn:1,bad:2},add=(a,b,t)=>{const k=a+'|'+b,l=links.get(k);if(!l)links.set(k,{from:a,to:b,tone:t});else if(rank[t]>rank[l.tone])l.tone=t};
  for(const s of D.step){const mv=moved(s.id),own=mv&&['order','out','slow'].includes(R.because[s.id].kind);add(s.crew,s.job,own?'bad':mv?'warn':'calm');for(const w of s.after||[])if(T[w]&&T[w].job!==s.job)add(T[w].job,s.job,mv&&R.because[s.id].kind==='wait'&&R.because[s.id].id===w?'warn':'calm');
    for(const o of M.needs[s.id]||[]){const x=W.fixes.find(f=>f.order===o),hit=!x&&ev.orders?.includes(o),from=x?x.supplier:T[o].supplier;if(x&&!nodes.some(n=>n.id===from))nodes.push({id:from,kind:'supplier',name:T[from].name,tone:'calm',note:'takes over an order',size:8});add(from,s.crew,hit?'bad':'calm');if(D.order.length<=80)items.push({id:o,from,to:s.crew,tone:hit?'bad':'calm',name:orderName(T[o]),note:hit?`${pl(ev.days,'day')} late`:`due ${d(R.lands[o])}`})}}
  stage.el.setAttribute('aria-label',`3D map: ${nodes.filter(n=>n.kind==='supplier').length} ${lws('supplier')}, ${nodes.filter(n=>n.kind==='crew').length} ${lws('crew')} and ${pl(D.job.length,lw('job'))}, ${R.total.late} late. The Flat view and Lists show the same things as text.`);
  box.prepend(stage.el);stage.give({wave:W.ev?JSON.stringify([W.ev.orders||W.ev.crew||W.ev.step,tour]):'',quiet:innerWidth<=820,pad:pads(),cover:covers(),names:{supplier:[plu(word.supplier),word.subs[0]],crew:[plu(word.crew),word.subs[1]],job:[plu(word.job),word.subs[2]]},nodes,links:[...links.values()],items,sel:T[sel]&&kindOfId(sel)==='step'?T[sel].job:sel,focus:run&&!run.done?run.steps[run.n-1]?.focus:null});
}
function vGraph(bar){
  const D=M.data.things,P=W.ev||{},node=(id,c,n)=>`<button class="node ${c} ${sel===id?'on':''}" data-sel="${esc(id)}">${esc(T[id].name)}<span>${esc(n)}</span></button>`;
  const sup=D.supplier.filter(s=>M.ships[s.id]).map(s=>{const l=M.ships[s.id].filter(o=>P.orders?.includes(o)).length;return node(s.id,l?'late':'',l?`${pl(l,lw('order'))} ${pl(P.days,'day')} late`:pl(M.ships[s.id].length,lw('order'))+' on the way')}).join('');
  const crew=D.crew.filter(c=>M.lineUp[c.id]).map(c=>{const n=M.lineUp[c.id].filter(moved).length,o=c.id===P.crew;return node(c.id,o?'late':n?'mv':'',o?`${word.away} ${pl(P.days,'day')}`:n?`${pl(n,lw('step'))} moved`:'on plan')}).join('');
  const job=D.job.map(j=>{const r=R.jobs[j.id];return node(j.id,r.late?'late':r.moved?'mv':'',r.late?pl(r.late,'day')+' past promise':r.slip>0?pl(r.slip,'day')+' later, on time':'on plan')}).join('');
  return banner()+`<div>${bar}</div><div class="card"><div id="map"><svg aria-hidden="true"></svg>${[[plu(word.supplier),sup],[plu(word.crew),crew],[plu(word.job),job]].map(([t,h])=>`<div class="col"><h3>${t}</h3><div>${h}</div></div>`).join('')}</div></div><p class="key">Lines show what depends on what. Red: hit directly. Dashed: hit because a ${lw('crew')} was held up elsewhere. Tap a box for its details.</p>`;
}
function lines(){
  const box=$('map');if(!box||!M)return;const b=box.getBoundingClientRect(),at={},E=new Map(),rank={'':0,knock:1,hit:2},P=W.ev||{};
  for(const n of box.querySelectorAll('.node')){const r=n.getBoundingClientRect();at[n.dataset.sel]={l:r.left-b.left,r:r.right-b.left,y:r.top-b.top+r.height/2}}
  const add=(x,y,c)=>{const k=JSON.stringify([x,y]);if(!E.has(k)||rank[c]>rank[E.get(k)])E.set(k,c)};
  for(const s of M.data.things.step){const mv=moved(s.id),own=mv&&['order','out','slow'].includes(R.because[s.id].kind);add(s.crew,s.job,own?'hit':mv?'knock':'');for(const w of s.after||[])if(T[w]&&T[w].job!==s.job)add(T[w].job,s.job,mv&&R.because[s.id].id===w?'knock':'');for(const o of M.needs[s.id]||[]){const x=W.fixes.find(f=>f.order===o);add(x?x.supplier:T[o].supplier,s.crew,!x&&own&&P.orders?.includes(o)?'hit':'')}}
  box.querySelector('svg').innerHTML=[...E].sort((a,c)=>rank[a[1]]-rank[c[1]]).map(([k,c])=>{const[p,q]=JSON.parse(k);if(!at[p]||!at[q])return'';if(Math.abs(at[p].l-at[q].l)<4){const x=at[p].l,m=x-26;return`<path class="${c}" d="M${x} ${at[p].y}C${m} ${at[p].y} ${m} ${at[q].y} ${x} ${at[q].y}"/>`}const x=at[p].r,z=at[q].l,m=(x+z)/2;return`<path class="${c}" d="M${x} ${at[p].y}C${m} ${at[p].y} ${m} ${at[q].y} ${z} ${at[q].y}"/>`}).join('');
}
const COLS={
  job:()=>[[word.job,word.who,'Finishes','Promised','Spare','Cost per late day'],j=>{const r=R.jobs[j.id];return[j.name,j.customer,d(r.finish),day(j.promised),r.late?`!${pl(r.late,'day')} late`:pl(r.promised-r.finish,'day'),j.fee?usd(j.fee):'']}],
  step:()=>[[word.step,word.job,word.crew,'Starts','Ends','Days','Waits for'],s=>[s.name,T[s.job].name,T[s.crew].name,d(R.start[s.id]),d(R.end[s.id]-1),R.end[s.id]-R.start[s.id],(s.after||[]).filter(w=>T[w]).map(stepName).join('; ')]],
  order:()=>[[word.order,'What it is',word.supplier,'Needed for','Due','Cost','Status'],o=>[o.id,o.name.startsWith('Order ')?'':o.name,T[o.supplier].name,T[o.step]?stepName(o.step):'',o.arrived?day(o.due):d(R.lands[o.id]),Number.isFinite(o.cost)?usd(o.cost):'',o.arrived?'Arrived':W.ev?.orders?.includes(o.id)?'!Late in this problem':o.due<today()?'!Overdue':o.due===today()?'Due today':'On the way']],
  supplier:()=>[[word.supplier,'Sells','Lead time','Price against usual',plu(word.order)+' on the way'],s=>[s.name,s.sells,Number.isFinite(s.lead)?pl(s.lead,unit()):'',Number.isFinite(s.price)?s.price+'x':'',(M.ships[s.id]||[]).length]],
  crew:()=>[[word.crew,word.step+'s to go',cap(plu(unit()))+' to go',cap(word.extra)+' cost a day'],c=>{const l=(M.lineUp[c.id]||[]).filter(s=>R.end[s]>M.now);return[c.name,l.length,l.reduce((n,s)=>n+R.end[s]-Math.max(R.start[s],M.now),0),Number.isFinite(c.standin)?usd(c.standin):'']}]};
function rowsOf(k){const[h,f]=COLS[k](),l=W.things[k].map(x=>[x.id,f(x)]);if(k==='step')l.sort((a,b)=>R.start[a[0]]-R.start[b[0]]);if(k==='order')l.sort((a,b)=>!!T[a[0]].arrived-!!T[b[0]].arrived||(T[a[0]].due<T[b[0]].due?-1:1));return[h,filter?l.filter(([,c])=>c.join(' ').toLowerCase().includes(filter.toLowerCase())):l]}
const tbody=l=>l.map(([id,c])=>`<tr data-sel="${esc(id)}" aria-selected="${sel===id}">${c.map((x,i)=>{x=String(x??'');const bad=x[0]==='!';return`<td>${i?bad?`<span class="bad">${esc(x.slice(1))}</span>`:esc(x):`<button class="lnk" data-sel="${esc(id)}">${esc(x)}</button>`}</td>`}).join('')}</tr>`).join('');
function vRecords(){
  const[h,l]=rowsOf(kind);
  return`<div class="row">${seg('kind',Object.fromEntries(Object.keys(KIND).map(k=>[k,`${plu(kindWord(k))} ${W.things[k].length}`])),kind)}</div><div class="row"><input id="filter" type="search" class="grow" style="max-width:320px" placeholder="Filter this table" aria-label="Filter this table" value="${esc(filter)}"><span class="grow hideS"></span><button class="b go" data-new="${kind==='step'?'job':kind}">Add ${kindWord(kind==='step'?'job':kind).toLowerCase()}</button></div>${W.ev?`<p class="small soft">Dates include the problem you have open.</p>`:''}<div class="card scroll"><table><thead><tr>${h.map(x=>`<th>${esc(x)}</th>`).join('')}</tr></thead><tbody id="rows">${tbody(l)}</tbody></table></div>`;
}
function vIdeas(){
  const ids=new Set(Object.values(active(W.things)).flat().map(x=>x.id)),run=i=>{const p=i.ev,refs=[...(p.orders||[p.crew||p.step]),...i.fixes.flatMap(f=>[f.order,f.supplier,f.step,f.before])];return refs.every(x=>!x||ids.has(x))?M0.play(p,i.fixes):null};
  const l=W.ideas.map((i,n)=>[i,run(i),n]);
  return banner()+`<div class="card scroll"><table><thead><tr><th>Saved plan</th><th>Late ${lws('job')}</th><th>Late days</th><th>Fees</th><th>Fixes cost</th><th>Total money</th><th></th></tr></thead><tbody>${l.map(([i,r,n])=>`<tr><td><b>${esc(i.name)}</b><br><span class="small soft">${i.fixes.length===1?'1 fix':i.fixes.length+' fixes'}</span></td>${r?[r.total.late,r.total.lateDays,usd(r.total.fees),usd(r.cost),usd(r.total.fees+r.cost)].map(x=>`<td>${x}</td>`).join(''):'<td colspan="5">The schedule changed, so this one no longer fits.</td>'}<td class="row">${r?`<button class="b tiny" data-idea="${n}">Open</button>`:''}<button class="b tiny" data-noidea="${n}">Delete</button></td></tr>`).join('')||`<tr><td colspan="7">Nothing saved yet. Open a problem and press Keep to compare. Then try other fixes and keep those too.</td></tr>`}</tbody></table></div>`+
  `<div class="card"><h3 class="pad" style="margin:0">What would hurt most</h3><p class="pad small soft" style="padding-top:0">Every open ${lw('order')} and every ${lw('crew')}, five ${plu(unit())} late or ${word.away}, one at a time.</p><div class="scroll"><table><thead><tr><th>If this happens</th><th>${plu(word.job)} that move</th><th>Late days added</th><th>Fees added</th></tr></thead><tbody>${weakList().slice(0,12).map(w=>`<tr data-try="${esc(JSON.stringify(w.problem))}"><td><button class="lnk" data-try="${esc(JSON.stringify(w.problem))}">${esc(evText(w.problem))}</button></td><td>${w.total.moved}</td><td>${w.added.lateDays}</td><td>${usd(w.added.fees)}</td></tr>`).join('')}</tbody></table></div></div>`;
}
function weakList(){const k=JSON.stringify([all.cur,today(),W.things]);if(weak?.k!==k)weak={k,l:M0.weakSpots(5)};return weak.l}
const heads=k=>[...TABLES[k].need,...TABLES[k].can].join('\t');
const LABEL={jobs:'job',steps:'step',orders:'order',suppliers:'supplier',crews:'crew'};
const HINT={jobs:'One row for each promise.',steps:'One row for each, in the order they happen. Waits for is optional.',orders:'Only what has not arrived. Can be empty.',suppliers:'For buying elsewhere. Can be empty.',crews:'What hired help costs a day. Can be empty.'};
let result='',asked=[];
function vData(){
  const notes=M?loadTables({today:today(),week:W.week,dates:'',tables:toTables(active(W.things)),answers:W.ok}):null;
  const probs=notes?[...notes.errors.map(e=>e.text),...notes.questions.map(q=>q.text)]:[];
  return`${M?`<div class="card pad"><h3>Health of this schedule</h3>${probs.length?`<ul class="list">${probs.map(p=>`<li><span class="bad">${esc(term(p))}</span></li>`).join('')}</ul>`:`<p class="good">Every link holds. No ${lw('crew')} is booked twice, and everything lands before it is needed.</p>`}</div>
  <div class="card pad"><h3>Take your data with you</h3><p class="small soft" style="margin-bottom:8px">CSV files that open in Excel. You can load them back here.</p><div class="row">${Object.keys(TABLES).map(k=>`<button class="b" data-out="${k}">${plu(kindWord(LABEL[k]))}</button>`).join('')}</div></div>`:''}
  <div class="card pad" style="display:grid;gap:12px"><div><h3>Load files into My own work</h3><p class="small soft">Paste cells from Excel or Google Sheets with the headings, or choose CSV files. It replaces what is in My own work. Undo brings it back.</p></div>
  <div class="f2"><label>CSV files<input type="file" id="files" accept=".csv,.tsv,.txt,text/csv" multiple></label><label>Dates like 1/12/2027 are<select id="dates"><option value="">Choose if you use them</option><option value="mdy">Month first</option><option value="dmy">Day first</option></select></label><label>What are you planning?<select id="rawwords">${Object.entries(SETNAMES).map(([k,v])=>`<option value="${k}" ${(all.spaces.mine?.words||'any')===k?'selected':''}>${v}</option>`).join('')}</select></label><label>Do weekends count?<select id="rawweek"><option value="7">Yes, every day counts</option><option value="5" ${all.spaces.mine&&all.spaces.mine.week!==7?'selected':''}>No, Monday to Friday</option></select></label></div><p id="filesaid" class="small" role="status"></p>
  <div class="f2">${Object.keys(TABLES).map(k=>`<label>${plu(kindWord(LABEL[k]))} <span class="soft" style="font-weight:400">${HINT[k]}</span><textarea id="t-${k}" data-raw="${k}" spellcheck="false" placeholder="${esc(TABLES[k].need.join(', '))}">${esc((all.spaces.mine?.raw||{})[k]||'')}</textarea></label>`).join('')}</div>
  <div class="row"><button class="b go" data-do="load">Check and load</button><button class="b" data-do="heads">Put in the headings</button><button class="b" data-do="clearraw">Clear these boxes</button></div><div id="result" role="status">${result}</div></div>
  ${M?`<div class="card pad"><h3>Words</h3>${own()}</div>`:''}
  <div class="card pad"><h3>Start over</h3><p class="small soft" style="margin-bottom:8px">${all.cur==='mine'?'Removes your work and its history from this browser. This cannot be undone.':'Puts this example back the way it was.'}</p><button class="b" data-do="reset">${all.cur==='mine'?'Delete my work':'Reset this example'}</button></div>`;
}
function vLog(){return`<div class="card pad"><h3>What changed in this schedule</h3><ul class="list">${W.log.map((l,i)=>`<li><div><b>${esc(l.text)}</b><br><span class="small soft">${esc(l.at)}</span>${l.more?.length?`<ul class="small" style="margin-top:4px">${l.more.map(m=>`<li>${esc(m)}</li>`).join('')}</ul>`:''}</div>${l.was?`<div class="row">${l.plan?`<button class="b tiny" data-notes="${i}">Check my notes</button>`:''}<button class="b tiny" data-back="${i}">Go back to before this</button></div>`:''}</li>`).join('')||'<li><span class="soft">Nothing yet. Every change you save is listed here, and you can go back.</span></li>'}</ul></div><p class="small soft">Up to the last 20 changes can be undone.</p>`}

function drawSide(){
  if(!M){$('side').hidden=true;document.body.classList.remove('open');return}
  if(run&&(!W.ev||run.of!==W.ev))run=null;
  $('side').hidden=!open;document.body.classList.toggle('open',open);if(!open)return;
  $('tabs').innerHTML=(tab==='item'?`<button class="lnk" data-open="what">${W.ev?'Back to the problem':'Back to today'}</button>`:`<b>${W.ev?'The problem':done?'To do now':'Today'}</b>`)+'<button class="x" data-do="shut" aria-label="Close this panel">✕</button>';
  $('body').innerHTML=tab==='item'?sItem():W.ev?sWhat():done?sDone():sToday();
  $('foot').hidden=!(tab==='what'&&W.ev);if(!$('foot').hidden)$('foot').innerHTML=acts(true);
}
// Telling it what went wrong: what kind, which one, how long.
let bad={k:'',id:'',days:5};
function wrong(){
  const D=M.data.things,L={order:()=>D.order.filter(o=>!M.locked[o.step]).sort((a,b)=>a.due<b.due?-1:1).map(o=>[o.id,`${plain(orderName(o))}, from ${T[o.supplier].name}, due ${day(o.due)}`]),crew:()=>D.crew.filter(c=>(M.lineUp[c.id]||[]).some(s=>base.end[s]>M.now)).map(c=>[c.id,c.name]),step:()=>D.step.filter(s=>base.end[s.id]>M.now).sort((a,b)=>M.planned[a.id]-M.planned[b.id]).map(s=>[s.id,`${s.name}, for ${T[s.job].name}`])},A=[['order',`${cap(an(lw('order')))} is late`],['crew',`${cap(an(lw('crew')))} is ${word.away}`],['step',`${cap(an(lw('step')))} takes longer`]],l=bad.k?L[bad.k]():[];
  if(!l.some(x=>x[0]===bad.id))bad.id=l[0]?.[0]||'';
  $('dlg').innerHTML=`<form method="dialog" class="ask"><h2>What went wrong?</h2><div class="asks">${A.map(([k,t])=>`<button type="button" data-ask="${k}" aria-pressed="${bad.k===k}">${icon(k)}${t}</button>`).join('')}</div>${bad.k?l.length?`<label>Which one?<select id="askwhat">${l.map(([id,n])=>`<option value="${esc(id)}" ${id===bad.id?'selected':''}>${esc(n)}</option>`).join('')}</select></label><div><p class="lab" id="hl">How many ${plu(unit())}?</p><div class="days" role="group" aria-labelledby="hl">${[1,2,3,5,10,15].map(n=>`<button type="button" data-days="${n}" aria-pressed="${bad.days===n}">${n}</button>`).join('')}</div></div>`:'<p class="soft">Nothing here to choose from.</p>':''}<div class="row"><button type="button" class="b go grow mid" data-do="ask" ${bad.id&&bad.k?'':'disabled'}>Show me what happens</button><button class="b">Cancel</button></div></form>`;
  if(!$('dlg').open)$('dlg').showModal();
}
// The overview. It opens by itself the first time, and from the question mark after that.
let tour=null,tourBack=null,first=false,wipe=false;
function help(){
  $('dlg').innerHTML=`<form method="dialog" class="help"><p class="eye">${MARK}</p><h2>One thing goes wrong.<br>See everything it touches.</h2><p>The fabric comes late, so the dress is late. The seamstress is busy, so the suits are late too. ${NAME} follows that chain for you and looks for a cheap way out.</p><p>Use it for anything with a date: a wedding, a move, a launch, a building job, a factory.</p><ol class="three"><li><b>Say what went wrong</b><span>Something comes late, someone is away, or a task takes longer.</span></li><li><b>See what it hits</b><span>The map shows everything that will be late.</span></li><li><b>Get a plan</b><span>It tries the possible fixes and shows the best it found.</span></li></ol><p class="key"><span><i class="k0"></i>On time</span><span><i class="k1"></i>Moved, still on time</span><span><i class="k2"></i>Late</span></p><div class="row"><button type="button" class="b go grow mid" data-do="tour">Show me, in 4 steps</button><button class="b">${first?'Skip':'Close'}</button></div><p class="small soft">The schedule follows fixed rules. A small model${MODEL&&` named ${MODEL}`} helps read your notes. Both run in your browser, and your own work stays there. The examples are made up.</p></form>`;
  $('dlg').showModal();
}
const LEGS=[
  ['This is a wedding, four weeks before the day','Shops send things. People do the tasks. Every part must be ready in time. A line means one waits for the other.','Next'],
  ['The fabric comes 5 days late','It is only fabric. Watch where the delay goes: the seamstress first, then Mom, then everything they still have to do.','Find a way out'],
  ['Now it looks for a way to catch up','It tries moves on the real plan: do things in another order, buy from another shop, hire help.','Next'],
  ['That is all there is to it','Drag the map to turn it. Tap anything to see what it is. When something breaks, press “Something went wrong?”.','Try it myself']];
function leg(n){
  if(tour===null){tourBack={cur:all.cur,view};all.spaces.tour=fresh('wedding');all.cur='tour';view='map';flat=false;sel='';done=null}
  if(n===3&&run&&!run.done)W.fixes=run.fixes;
  tour=n;run=null;open=false;
  if(n===0){W=all.spaces.tour;W.ev=null;W.fixes=[]}
  if(n===1){W.ev={...SAMPLES.wedding.ev};W.fixes=[]}
  if(n===2)return solve();
  draw();
}
function endTour(){all.cur=tourBack.cur;view=tourBack.view;delete all.spaces.tour;tour=null;run=null;W=all.spaces[all.cur];if(wipe&&W){W.ev=null;W.fixes=[]}draw()}
function drawTour(){const t=$('tour');t.hidden=tour===null;if(tour===null)return;const[h,p,b]=LEGS[tour],k=tour+(run?.done?'d':'');if(t.dataset.at===k)return;t.dataset.at=k;const found=tour===2&&run?.done;t.innerHTML=`<div class="dots" aria-hidden="true">${LEGS.map((_,i)=>`<i class="${i<=tour?'on':''}"></i>`).join('')}</div><h2>${found?'It found a plan':h}</h2><p>${found?esc(run.line)+' You would press Save, and get a list of what to do and who to tell.':p}</p><div class="row"><button class="b go grow mid" data-leg="${tour+1}">${b}</button><button class="b" data-leg="end">${tour===3?'Close':'Skip'}</button></div>`}
function sToday(){
  const due=dueNow(),next=M.data.things.step.filter(s=>M.planned[s.id]>=M.now&&M.planned[s.id]<M.now+2).sort((a,b)=>M.planned[a.id]-M.planned[b.id]);
  return`${due.length?`<section><h2>Did these arrive?</h2><ul class="list">${due.map(o=>`<li><div><button class="lnk" data-sel="${esc(o.id)}">${esc(orderName(o))}</button><br><span class="small soft">${esc(T[o.supplier].name)}, due ${day(o.due)}</span></div><button class="b tiny" data-got="${esc(o.id)}">Arrived</button><button class="b tiny" data-try="${esc(JSON.stringify({orders:[o.id],days:3}))}">Not yet</button></li>`).join('')}</ul></section>`:''}
  <section><h2>Calls worth making</h2><p class="small soft">These would do the most damage if they were five ${plu(unit())} late. Tap one to see it.</p><ul class="list">${weakList().filter(w=>w.problem.orders).slice(0,5).map(w=>`<li><div><button class="lnk" data-try="${esc(JSON.stringify(w.problem))}">${esc(T[T[w.id].supplier].name)}: ${esc(orderName(T[w.id]))}</button><br><span class="small soft">due ${day(T[w.id].due)}, would add ${pl(w.added.lateDays,'late day')}</span></div></li>`).join('')||'<li class="soft">Nothing is on its way.</li>'}</ul></section>
  <section><h2>Starting now</h2><ul class="list">${next.map(s=>`<li><div><button class="lnk" data-sel="${esc(s.id)}">${esc(stepName(s.id))}</button><br><span class="small soft">${esc(T[s.crew].name)}, ${d(M.planned[s.id])}</span></div></li>`).join('')||'<li class="soft">Nothing starts in the next two ${plu(unit())}.</li>'}</ul></section>
`;
}
function until(){const e=W.ev;if(e.crew)return`${T[e.crew].name} ${word.back} ${wday(iso(M.now+e.days))}`;if(e.step)return`Now ends ${wday(iso(R.end[e.step]-1))}`;const l=e.orders.map(o=>Math.max(M.due[o],M.now)+e.days);return e.orders.length>1?`They land from ${day(iso(Math.min(...l)))} to ${day(iso(Math.max(...l)))}`:`Lands ${wday(iso(l[0]))}`}
function sWhat(){
  const e=W.ev,t=R.total,js=M.data.things.job.filter(j=>R.jobs[j.id].moved).sort((a,b)=>R.jobs[b.id].late-R.jobs[a.id].late||R.jobs[b.id].slip-R.jobs[a.id].slip);
  offers=M.fixes(e,W.fixes,R).slice(0,5);const same=e.orders&&(M.ships[T[e.orders[0]].supplier]||[]);
  return`<section><h2>${esc(evText())}</h2><label>How long: ${evDays()}<input type="range" id="days" min="1" max="30" value="${e.days}"></label><p>${esc(until())}</p>${same?.length>1?`<label>Which ${lws('order')}<select id="which"><option value="one">Only ${esc(orderName(T[e.main||e.orders[0]]))}</option><option value="all" ${e.orders.length>1?'selected':''}>All ${pl(same.length,'open '+lw('order'))} from here</option></select></label>`:''}</section>
  ${run?sRun():''}${doneMsg?`<p role="status">${esc(doneMsg)}</p>`:''}
  ${run&&!run.done?'':`${W.fixes.length?`<section><h3>The plan</h3><ul class="list">${W.fixes.map((f,i)=>`<li><div>${esc(fixText(f))}<br><span class="small soft">${money(M.fixCost(f))}</span></div><button class="b tiny" data-unfix="${i}">Remove</button></li>`).join('')}</ul><div class="row"><button class="b tiny" data-do="nofix">Remove all</button><button class="b tiny" data-do="plan">Search again</button><button class="b tiny" data-do="keep">Keep to compare</button></div></section>`:''}
  <details data-fold="own" ${folds.own?'open':''}><summary>Pick a fix yourself${offers.length?` (${offers.length})`:''}</summary>${W.fixes.length?'':'<div class="row" style="padding-bottom:8px"><button class="b tiny" data-do="keep">Keep to compare</button></div>'}${offers.length?`<ul class="list">${offers.map((o,i)=>`<li><div>${esc(fixText(o.fix))}<br><span class="small soft">${effect(R,o.result)}. ${money(M.fixCost(o.fix))}</span></div><button class="b tiny" data-fix="${i}">Use</button></li>`).join('')}</ul>`:`<p class="soft">${t.moved?'No single move helps from here.':'Nothing moves, so there is nothing to fix.'}</p>`}</details>
  <details data-fold="why" ${folds.why||js.some(j=>j.id===sel)?'open':''}><summary>${js.length?`${pl(js.length,lw('job'))} moved, and why`:`No ${lw('job')} moves`}</summary><div class="in">${js.map(j=>{const r=R.jobs[j.id];return`<details data-job="${esc(j.id)}" ${sel===j.id?'open':''}><summary>${esc(j.name)}: ${d(r.finish)}, ${r.late?`<span class="bad">${pl(r.late,'day')} late</span>`:'<span class="good">on time</span>'}</summary><ol>${whyOf(j.id).map(c=>`<li>${esc(because(c))}</li>`).join('')}</ol></details>`}).join('')}</div></details>`}`;
}
const folds={own:false,why:false,own2:false};
// The search, shown one step at a time. Every line is something the engine really did, with its own numbers.
function sRun(){
  return`<section class="win pad run" aria-live="polite"><h3>${run.done?'How it got there':'Working through it'}</h3><ol>${run.steps.slice(0,run.n).map((s,i)=>`<li class="${!run.done&&i===run.n-1?'at':'ok'}"><b>${esc(s.t)}</b><span class="small soft">${esc(s.more)}</span></li>`).join('')}</ol>${run.done?`<p class="win-line ${run.good?'':'meh'}">${esc(run.line)}</p><p class="small soft">Fixed rules. The same problem always gets the same answer.</p>`:''}</section>`;
}
function solve(){
  W.fixes=[];doneMsg='';prep();const e=W.ev,b=R,D=M.data.things,mv=D.step.filter(s=>moved(s.id)),J=lw('job'),first=M.fixes(e,[],b),p=M.plan(e,1500),t=p.result.total;
  const src=new Set(e.crew?[e.crew]:e.step?[T[e.step].crew,T[e.step].job]:e.orders.flatMap(o=>[T[o].supplier,T[T[o].step].crew])),count={};for(const s of mv)count[s.crew]=(count[s.crew]||0)+1;
  const hub=Object.entries(count).sort((x,y)=>y[1]-x[1])[0],hit=new Set(mv.flatMap(s=>[s.crew,s.job])),was=issues(W.things).errors.length,next=p.fixes.length?issues(M.apply(e,p.fixes,word.extra).things).errors.length:0;
  const steps=[{t:'Read the problem',more:`${cap(evText())}. ${until()}.`,focus:src},
    {t:'Followed the links',more:`${mv.length} of ${D.step.length} ${lws('step')} move, in ${pl(b.total.moved,J)}. ${b.total.late} would be late.`,focus:hit}];
  if(hub)steps.push({t:'Found where it piles up',more:`${T[hub[0]].name}: ${pl(hub[1],lw('step'))} move there.`,focus:new Set([hub[0],...mv.filter(s=>s.crew===hub[0]).map(s=>s.job)])});
  steps.push({t:'Tried one move at a time',more:first.length?`${pl(first.length,'move')} would help. The best one: ${fixText(first[0].fix)}.`:'No single move helps.',focus:hit},
    {t:'Tried moves together',more:`${p.tried.toLocaleString('en-US')} combinations tried${p.stopped?', until time was up':''}.`,focus:hit});
  if(p.fixes.length)steps.push({t:'Checked the plan',more:next<=was?`No ${lw('crew')} is booked twice, and everything lands before it is needed.`:'The plan has a problem. See Files, health of this schedule.',focus:new Set(D.job.map(j=>j.id))});
  const cost=p.result.cost>0?`for ${usd(p.result.cost)}`:p.result.cost<0?`and it saves ${usd(-p.result.cost)}`:'at no cost';
  run={of:e,steps,n:0,fixes:p.fixes,done:false,good:!!p.fixes.length,line:!p.fixes.length?(b.total.lateDays?'Nothing it tried helps. Tell people early.':'Nothing is late, so there is nothing to fix.'):!t.lateDays?`Every promise is kept, ${cost}.`:b.total.lateDays>t.lateDays?`${b.total.lateDays} late days down to ${t.lateDays}, ${cost}.`:`Less slipping, ${cost}.`};
  tab='what';open=view!=='map'||flat;tick(run);
}
function tick(r){if(run!==r||r.done||W.ev!==r.of)return;if(r.n>=r.steps.length||matchMedia('(prefers-reduced-motion:reduce)').matches)return finish();r.n++;draw();$('body').querySelector('.run li:last-child')?.scrollIntoView({block:'nearest'});setTimeout(()=>tick(r),850)}
function finish(){if(!run||run.done)return;run.n=run.steps.length;run.done=true;W.fixes=run.fixes;draw()}
function sItem(){
  if(!sel)return'<p class="soft">Tap anything on the map, the schedule or a list.</p>';
  const x=T[sel],k=kindOfId(sel),go=(id,t)=>`<button class="lnk" data-sel="${esc(id)}">${esc(t??T[id].name)}</button>`,props=l=>`<dl>${l.filter(p=>p[1]!==''&&p[1]!==undefined&&p[1]!==null).map(p=>`<dt>${p[0]}</dt><dd>${p[1]}</dd>`).join('')}</dl>`,li=l=>`<ul class="list">${l.map(([a,b])=>`<li><div>${a}<br><span class="small soft">${esc(b)}</span></div></li>`).join('')}</ul>`;
  const acts=l=>`<div class="row">${l.filter(Boolean).join('')}<button class="b" data-edit="${esc(sel)}">Edit</button></div>`,tryB=(p,t)=>`<button class="b go" data-try="${esc(JSON.stringify(p))}">${t}</button>`,head=`<section><h2>${esc(k==='order'?orderName(x):x.name)}</h2>`;
  const ords=l=>l.map(o=>[go(o.id,orderName(o)),`${T[o.supplier].name}, ${o.arrived?'arrived':'due '+d(R.lands[o.id])}`]);
  if(k==='step'){const over=R.end[x.id]<=M.now,o=W.things.order.filter(o=>o.step===x.id),l=M.stepsOf[x.job],i=l.indexOf(x.id),q=M.lineUp[x.crew],n=q.indexOf(x.id);
    return head+acts([!over&&tryB({step:x.id,days:2},'It takes longer')])+`</section>${props([[word.job,go(x.job)],[word.crew,go(x.crew)],['Starts',d(R.start[x.id])],['Ends',d(R.end[x.id]-1)],[cap(plu(unit())),R.end[x.id]-R.start[x.id]],['Before it',l[i-1]&&go(l[i-1])],['After it',l[i+1]&&go(l[i+1])],['Waits for',(x.after||[]).filter(w=>T[w]).map(w=>go(w,stepName(w))).join('<br>')],['Waiting for it',W.things.step.filter(s=>s.after?.includes(x.id)).map(s=>go(s.id,stepName(s.id))).join('<br>')],[`Next on ${esc(T[x.crew].name)}`,q[n+1]&&go(q[n+1],stepName(q[n+1]))]])}${o.length?`<section><h3>Needs these ${lws('order')}</h3>${li(ords(o))}</section>`:''}`}
  if(k==='order')return head+acts(x.arrived?[`<button class="b" data-got="${esc(x.id)}">Not arrived after all</button>`]:[tryB({orders:[x.id],days:5},'It is late'),`<button class="b" data-got="${esc(x.id)}">Arrived</button>`])+`</section>${props([[word.supplier,go(x.supplier)],['Needed for',T[x.step]&&go(x.step,stepName(x.step))],['Due',x.arrived?day(x.due):d(R.lands[x.id])],[`${word.step} starts`,T[x.step]&&d(R.start[x.step])],['Cost',Number.isFinite(x.cost)?usd(x.cost):''],['Status',x.arrived?'Arrived':'On the way']])}`;
  if(k==='crew'){const l=(M.lineUp[x.id]||[]).filter(s=>R.end[s]>M.now);return head+acts([l.length&&tryB({crew:x.id,days:3},`It is ${word.away} from today`)])+`</section>${props([[cap(word.extra)+' cost a day',Number.isFinite(x.standin)?usd(x.standin):'not set']])}<section><h3>${pl(l.length,lw('step'))} to go</h3>${li(l.map(s=>[go(s,stepName(s)),`${d(R.start[s])} to ${d(R.end[s]-1)}`]))}</section>`}
  if(k==='supplier'){const l=W.things.order.filter(o=>o.supplier===x.id),open=l.filter(o=>!o.arrived);return head+acts([open.length&&tryB({orders:open.map(o=>o.id),days:5},'Everything is late')])+`</section>${props([['Sells',esc(x.sells)],['Lead time',Number.isFinite(x.lead)?pl(x.lead,unit()):'not set'],['Price against usual',Number.isFinite(x.price)?x.price+'x':'not set']])}<section><h3>${pl(open.length,lw('order'))} on the way</h3>${li(ords(open))}</section>`}
  const r=R.jobs[x.id],l=M.stepsOf[x.id],o=W.things.order.filter(o=>T[o.step]?.job===x.id),c=W.ev&&r.moved?whyOf(x.id):[];
  return head+acts([])+`</section>${props([[word.who,esc(x.customer)],['Address',esc(x.address)],['Promised',long(x.promised)],['Finishes',`${d(r.finish)}${r.late?`, <span class="bad">${pl(r.late,'day')} late</span>`:''}`],['Cost per late day',x.fee?usd(x.fee):'']])}${c.length?`<section><h3>Why it moved</h3><ol style="list-style:decimal;padding-left:20px;display:grid;gap:4px">${c.map(c=>`<li>${esc(because(c))}</li>`).join('')}</ol></section>`:''}<section><h3>${plu(word.step)}</h3>${li(l.map(s=>[go(s),`${T[T[s].crew].name}, ${d(R.start[s])} to ${d(R.end[s]-1)}`]))}</section>${o.length?`<section><h3>${plu(word.order)}</h3>${li(ords(o))}</section>`:''}`;
}
function sDone(){return`<section><h2>Saved. Now do these</h2><ul class="list">${done.todo.map(x=>`<li><span>${esc(x)}</span></li>`).join('')||'<li class="soft">Nothing else to do.</li>'}</ul></section>${done.say.length?`<section><h3>Messages you can send</h3>${done.say.map(([w,m],i)=>`<div class="card pad" style="display:grid;gap:8px"><b>${esc(w)}</b><p>${esc(m)}</p><div><button class="b tiny" data-say="${i}">Copy</button></div></div>`).join('')}</section>`:''}<section><h3>Do your notes still say the old plan?</h3><p class="small soft">Paste notes, messages or emails. ${NAME} marks the lines this change made wrong.</p><div><button class="b" data-do="notes">Check my notes</button></div></section><div><button class="b" data-do="finished">Done</button></div>`}
// Lines in someone's own notes that still state the old plan. It opens after a save, and from History.
let nb=null;
// The model that helps read them is a big file, so it loads only when this opens. Without it the rules still work.
let reader=null,readerJob=null;
function loadReader(){
  if(reader||readerJob)return readerJob||Promise.resolve();
  return readerJob=new Promise(ok=>{const s=document.createElement('script'),end=()=>{clearTimeout(late);reader=globalThis.NoteReader||null;if(!reader){readerJob=null;s.remove()}readerLine();ok()},late=setTimeout(end,25000);s.src='model.js';s.onload=s.onerror=end;document.head.append(s)});
}
const readerLine=()=>{if($('nreader'))$('nreader').textContent=reader?`${MODEL||'The model'} is ready. ${MODEL?'It is a small model that':'It'} helps read loosely worded lines. It runs in your browser, and your notes stay there.`:readerJob?`Loading ${MODEL?MODEL+', ':''}the small model that helps read your notes. About 3 MB, once.`:(MODEL||'The model')+' did not load, so only the fixed rules read your notes. Your notes stay in your browser.'};
function notes(before,after){
  nb={before,after,said:[]};const ex=all.cur!=='mine';
  $('dlg').innerHTML=`<form method="dialog" class="notes"><h2>Check my notes</h2><p>Paste notes, messages or emails. The lines that still state the old plan come out below.</p><label>Your notes<textarea id="ntext" maxlength="100000" spellcheck="false" style="white-space:pre-wrap;height:150px"></textarea></label><div class="row"><button type="button" class="b go" data-do="notecheck">Check them</button>${ex?'<button type="button" class="b" data-do="noteex">Fill in example notes</button>':''}<button class="b">Close</button></div><p id="nreader" class="small soft" role="status"></p><div id="nout" role="status"></div><label>Dates like 1/12 are<select id="ndates"><option value="mdy">Month first</option><option value="dmy" ${W.rawDates==='dmy'?'selected':''}>Day first</option></select></label><p class="small soft">It can miss lines, so still read the important ones. A weekday such as Thursday counts as the next one, so check those lines yourself. It does not read “tomorrow” or “next week”. Your notes are not saved.</p></form>`;
  $('dlg').showModal();loadReader();readerLine();$('ntext').focus();
}
const noteSays=f=>{const A=nb.after.things,B=nb.before.things,j=B.job.find(x=>x.id===f.job)?.name||'',s=B.step.find(x=>x.id===f.step)?.name,x=j+(s?`, ${s}`:f.order?`, ${lw('order')} ${f.order}`:'');
  if(f.kind==='late')return[x,`promised ${day(f.old)}`,`done ${day(f.now)}`];
  if(f.kind==='date')return[x,`${{start:'starts',end:'ends',due:'lands'}[f.what]} ${day(f.old)}`,day(f.now)];
  return[x,f.old,f.now]};
async function noteCheck(){
  const mine=nb;if(!$('ntext').value.trim()){$('nout').innerHTML='<p class="soft">Paste something first.</p>';return}
  if(!reader&&readerJob){$('nout').innerHTML=`<p class="soft">One moment. ${MODEL||'The model'} is still loading.</p>`;await readerJob;if(nb!==mine||!$('ntext'))return}
  const t=$('ntext').value;
  const l=checkNotes(nb.before,nb.after,t,{dates:$('ndates').value,...(reader&&{reader})}),group=(h,g,c)=>g.length?`<section><h3>${h}</h3><ul class="found">${g.map(f=>{const[x,o,n]=noteSays(f);return`<li class="${c}"><p>${esc(f.text.length>300?f.text.slice(0,300)+'…':f.text)}</p><span class="small soft">Line ${f.line}. ${esc(x)}${f.by?`. <b class="by">Read by ${MODEL||'the model'}</b>`:''}</span><span><s>${esc(o)}</s> <b>${esc(n)}</b></span></li>`}).join('')}</ul></section>`:'',sure=l.filter(f=>f.sure),ask=l.filter(f=>!f.sure);
  nb.said=l.map(f=>{const[x,o,n]=noteSays(f);return`${f.sure?'':'Check: '}"${f.text}"\n  ${x}: ${o} is now ${n}`});
  $('nout').innerHTML=l.length?group(`${pl(sure.length,'line')} out of date`,sure,'late')+group('Check these too',ask,'mv')+'<div><button type="button" class="b" data-do="notecopy">Copy this list</button></div>':'<p class="good">No old dates, machines or suppliers found in these notes.</p>';
  $('nout').scrollIntoView({block:'nearest'});
}
// Made-up notes for the examples: a few that the change made wrong, one that is still right.
function noteExample(){
  const B=nb.before.things,A=nb.after.things,name=(k,id)=>B[k].find(x=>x.id===id).name,mv=B.step.filter(s=>{const n=A.step.find(x=>x.id===s.id);return n&&n.start!==s.start}),same=B.step.find(s=>s.start>=nb.before.today&&A.step.find(x=>x.id===s.id)?.start===s.start),o=B.order.find(x=>{const n=A.order.find(y=>y.id===x.id);return n&&n.due!==x.due}),l=['Notes, made up'];
  for(const s of mv.filter((s,i)=>mv.findIndex(x=>x.job===s.job)===i).slice(0,3))l.push(`${name('job',s.job)}: ${s.name} starts ${day(s.start)} on ${name('crew',s.crew)}`);
  const suit=W.words==='wedding'&&mv.find(s=>s.name==='Fit the suits');if(suit)l.push(`Suits: tailor measures the boys ${day(suit.start)}`);
  const pk=W.words==='floor'&&mv.find(s=>/^pack/i.test(s.name)&&!l.some(x=>x.includes(name('job',s.job))));if(pk)l.push(`${name('job',pk.job)}: boxes go out ${day(pk.start)}`);
  if(o)l.push(`${o.id} lands ${day(o.due)}`);if(same)l.push(`${name('job',same.job)}: ${same.name} starts ${day(same.start)}`);l.push('Buy more tape');
  $('ntext').value=l.join('\n');noteCheck();
}

function todo(){
  const w=[],say=[];
  for(const f of W.fixes){if(f.kind==='swap')w.push(`Cancel ${orderName(T[f.order])} with ${T[T[f.order].supplier].name}. Order ${T[f.order].name} from ${T[f.supplier].name}, about ${usd(T[f.order].cost+M.fixCost(f))}, to land ${d(R.lands[f.order])}.`);if(f.kind==='standin')w.push(`Book ${word.extra==='hired help'?word.extra:an(word.extra)} for ${stepName(f.step)}, ${d(R.start[f.step])} to ${d(R.end[f.step]-1)}, about ${usd(M.fixCost(f))}.`)}
  for(const c of M.data.things.crew){const l=(M.lineUp[c.id]||[]).filter(s=>R.start[s]!==M.planned[s]&&!W.fixes.some(f=>f.kind==='standin'&&f.step===s));if(l.length)w.push(`Tell ${c.name}: ${l.sort((a,b)=>R.start[a]-R.start[b]).map(s=>`${stepName(s)} starts ${d(R.start[s])}`).join('; ')}.`)}
  for(const j of M.data.things.job){const r=R.jobs[j.id];if(r.late&&r.slip>0)say.push([`To ${j.customer||(word.who==='Customer'?'the customer':'anyone waiting')} about ${j.name}`,word.who==='Customer'?`Hello, a delay on our side moves ${j.name}. We promised ${long(j.promised)}. It will now be finished on ${long(iso(r.finish))}. I am sorry about this, and I will tell you if anything changes.`:`Hello. ${j.name}: this was planned for ${long(j.promised)}. It will now be ready on ${long(iso(r.finish))}. I will tell you if anything changes.`])}
  return{todo:w,say};
}
const stamp=()=>new Date().toLocaleString('en-US',{month:'short',day:'numeric',hour:'numeric',minute:'2-digit'});
function change(text,things,more){W.log.unshift({at:stamp(),text,more,was:W.things});W.log.forEach((l,i)=>{if(i>=20)delete l.was});W.log.length=Math.min(W.log.length,200);W.things=things}
function back(i){open=false;tab='what';W.things=W.log[i].was;const n=i+1;W.log.splice(0,n);W.ev=null;W.fixes=[];done=null;draw();toast(`Took back ${pl(n,'change')}.`)}
let tt;function toast(m,undo){$('toast').innerHTML=`<span>${esc(m)}</span>${undo?'<button data-do="undo">Undo</button>':''}`;$('toast').hidden=false;clearTimeout(tt);tt=setTimeout(()=>$('toast').hidden=true,6000)}
const copy=async t=>{try{await navigator.clipboard.writeText(t);toast('Copied.')}catch{toast('This browser did not allow copying. Select the text instead.')}};
function attempt(p){run=null;const l=p.orders;W.ev={...p,...(l?.length===1?{main:l[0]}:{})};W.fixes=[];doneMsg='';done=null;tab='what';open=view!=='map'||flat;sel='';draw()}

// Editing. Each change is checked against the whole schedule before it is kept, and only new problems stop it.
const issues=th=>{const r=th.job.length?loadTables({today:today(),week:W.week,dates:'',tables:toTables(active(th)),answers:W.ok}):{errors:[],questions:[]};return r};
let form=null;
const opt=(l,v,t)=>l.map(x=>`<option value="${esc(x.id)}" ${x.id===v?'selected':''}>${esc(t?t(x):x.name)}</option>`).join(''),inp=(n,l,v,more='')=>`<label>${l}<input name="${n}" value="${esc(v??'')}" ${more}></label>`;
// What a task can also wait for: any task of another goal. A new empty choice appears after each one that is filled in.
const waitSel=(l,v)=>`<select data-after aria-label="Also waits for"><option value="">${v?'Nothing':'Also waits for...'}</option>${l.map(s=>`<option value="${esc(s.id)}" ${s.id===v?'selected':''}>Waits for ${esc(s.name)} (${esc(T[s.job].name)}, ends ${d(M0.planned[s.id]+s.days-1)})</option>`).join('')}</select>`;
const waitList=()=>W.things.step.filter(s=>s.job!==form.id&&M0).sort((a,b)=>a.start<b.start?-1:a.start>b.start?1:0);
const opRow=s=>`<div class="op" data-id="${esc(s.id||'')}"><input data-f="name" aria-label="${word.step}" placeholder="${word.step}" value="${esc(s.name||'')}"><select data-f="crew" aria-label="${word.crew}"><option value="">${word.crew}</option>${opt(W.things.crew,s.crew)}<option value="+">New ${lw('crew')}...</option></select><input type="date" data-f="start" aria-label="Start" value="${esc(s.start||'')}"><input type="number" min="1" max="400" data-f="days" aria-label="${cap(plu(unit()))}" value="${esc(s.days||1)}"><button type="button" class="b" data-delop aria-label="Remove this ${lw('step')}">✕</button>${waitList().length?`<div class="waits">${[...(s.after||[]).filter(w=>T[w]),''].map(w=>waitSel(waitList(),w)).join('')}</div>`:''}</div>`;
function edit(k,id){
  const x=id?W.things[k].find(o=>o.id===id):{},th=W.things;form={k,id,sure:null};let h='';
  if(k==='order'&&(!th.step.length))return toast(`Add a ${lw('job')} first.`);
  if(k==='job'){const l=id?th.step.filter(s=>s.job===id).sort((a,b)=>a.start<b.start?-1:1):[{start:today()}];h=`<div class="f2">${inp('name','Name',x.name,'required')}${inp('customer',word.who,x.customer)}${inp('promised','Promised finish',x.promised,'type="date" required')}${inp('fee','Cost per late day (optional)',x.fee||'','inputmode="decimal"')}${inp('address','Address (optional)',x.address)}</div><div class="ops" id="ops"><h3>${plu(word.step)}, one after another</h3><div class="op h"><span>Name</span><span>${word.crew}</span><span>Start</span><span>${cap(plu(unit()))}</span></div>${l.map(opRow).join('')}</div><div><button type="button" class="b" data-do="addop">Add ${lw('step')}</button></div>`}
  if(k==='order')h=`<div class="f2">${inp('id','Short number, such as D-1',x.id,'required')}${inp('name','What it is',x.name?.startsWith('Order ')?'':x.name)}<label>${word.supplier}<select name="supplier"><option value="">Choose</option>${opt(th.supplier,x.supplier)}<option value="+">New ${lw('supplier')}...</option></select></label><label>Needed for<select name="step">${opt(th.step.filter(s=>s.id===x.step||M0.planned[s.id]+s.days>M0.now).sort((a,b)=>T[a.job].name<T[b.job].name?-1:T[a.job].name>T[b.job].name?1:a.start<b.start?-1:1),x.step,s=>`${T[s.job].name}: ${s.name}, starts ${day(s.start)}`)}</select></label>${inp('due','Due',x.due,'type="date" required')}${inp('cost','Cost (optional)',x.cost,'inputmode="decimal"')}</div>`;
  if(k==='supplier')h=`<div class="f2">${inp('name','Name',x.name,'required')}${inp('sells','Sells, one word, such as steel',x.sells)}${inp('lead',`Lead time in ${plu(unit())}`,x.lead,'inputmode="numeric"')}${inp('price','Price against usual, 1.18 is 18% dearer',x.price,'inputmode="decimal"')}</div><p class="small soft">Two ${lws('supplier')} that sell the same thing can stand in for each other. For that, fill in all of it.</p>`;
  if(k==='crew')h=`<div class="f2">${inp('name','Name',x.name,'required')}${inp('standin',cap(word.extra)+' cost a day (optional)',x.standin,'inputmode="decimal"')}</div>`;
  $('dlg').innerHTML=`<form method="dialog" id="form" novalidate><h2>${id?'Edit':'Add'} ${kindWord(k).toLowerCase()}</h2>${h}<div id="formerr"></div><div class="row"><button class="b go" id="ok">Save</button><button type="button" class="b" data-do="closedlg">Cancel</button><span class="grow"></span>${id?`<button type="button" class="b bad" data-do="delete">Delete</button>`:''}</div></form>`;$('dlg').showModal();
}
const complain=(l,sure)=>{$('formerr').innerHTML=`<div class="err"><b>${sure?'Please check':'Not saved yet'}</b><ul style="display:grid;gap:4px">${l.slice(0,6).map(x=>`<li>${esc(term(x))}</li>`).join('')}</ul></div>`;$('ok').textContent=sure?'It is right, save':'Save';$('formerr').scrollIntoView({block:'nearest'});return false};
function newId(k,name,old){const p={job:'job:',supplier:'sup:',crew:'crew:'}[k]+name.toLowerCase();return old||p}
function submit(){
  const f=Object.fromEntries(new FormData($('form'))),th=clone(W.things),{k,id}=form,bad=[],num=(v,l)=>{v=(v||'').trim().replace(/^\$ ?/,'').replace(/,/g,'');if(!v)return undefined;if(!/^\d+(\.\d+)?$/.test(v)){bad.push(`${l} should be a number.`);return undefined}return+v};
  for(const n in f)f[n]=f[n].trim();
  const taken=n=>th[k].some(o=>o.id!==id&&(k==='order'?o.id:o.name).toLowerCase()===n.toLowerCase());
  const nm=k==='order'?f.id:f.name;if(!nm)bad.push('It needs a '+(k==='order'?'number.':'name.'));else if(taken(nm))bad.push(`"${nm}" is already there.`);
  let x=id&&th[k].find(o=>o.id===id);const put=v=>{if(x)Object.assign(x,v);else th[k].push(x=v)};
  if(k==='crew')put({id:newId(k,f.name,id),name:f.name,standin:num(f.standin,'The cost')});
  if(k==='supplier')put({id:newId(k,f.name,id),name:f.name,sells:f.sells.toLowerCase(),lead:num(f.lead,'Lead time'),price:num(f.price,'Price')});
  if(k==='order'){const was=id;if(!f.due)bad.push('Due is blank.');if(!f.supplier)bad.push(`Choose ${an(lw('supplier'))}.`);if(!f.step)bad.push(`Choose what it is needed for.`);put({id:f.id,name:f.name||'Order '+f.id,supplier:f.supplier,step:f.step,due:f.due,cost:num(f.cost,'Cost')});if(was&&was!==f.id)sel=f.id}
  if(k==='job'){
    if(!f.promised)bad.push('Promised finish is blank.');const jid=newId(k,f.name,id);put({id:jid,name:f.name,customer:f.customer,address:f.address,promised:f.promised,fee:num(f.fee,'The late fee')||0});
    const rows=[...document.querySelectorAll('#ops .op[data-id]')].map(r=>({id:r.dataset.id,...Object.fromEntries([...r.querySelectorAll('[data-f]')].map(i=>[i.dataset.f,i.value.trim()])),after:[...new Set([...r.querySelectorAll('[data-after]')].map(i=>i.value).filter(Boolean))]}));if(!rows.length)bad.push(`It needs at least one step.`);
    let no=Math.max(0,...th.step.filter(s=>s.job===jid).map(s=>+s.id.split('/').pop()||0));const old=th.step.filter(s=>s.job===jid),kept=new Set(rows.map(r=>r.id));
    rows.forEach((r,i)=>{if(!r.name||!r.crew||r.crew==='+'||!r.start||!/^\d+$/.test(r.days)||+r.days<1)bad.push(`Step ${i+1} needs a name, a crew, a start date and whole ${plu(unit())}.`)});
    const lost=th.order.filter(o=>!o.arrived&&old.some(s=>s.id===o.step&&!kept.has(s.id)));if(lost.length)bad.push(`${lost.map(o=>o.id).join(', ')} is needed for a step you removed. Move or delete the order first.`);
    th.order=th.order.filter(o=>!old.some(s=>s.id===o.step&&!kept.has(s.id)));
    th.step=[...th.step.filter(s=>s.job!==jid),...rows.map(r=>({...(old.find(s=>s.id===r.id)||{id:`${jid}/${++no}`,job:jid}),name:r.name,crew:r.crew,start:r.start,days:+r.days,after:r.after.length?r.after:undefined}))];
    const cut=th.step.filter(s=>s.after?.some(w=>old.some(o=>o.id===w&&!kept.has(o.id))));if(cut.length)bad.push(`${cut.map(s=>s.name).join(', ')} waits for a step you removed. Change that first.`);
  }
  if(bad.length)return complain(bad);
  const was=new Set(issues(W.things).errors.map(e=>e.text)),r=issues(th),err=r.errors.filter(e=>!was.has(e.text));if(err.length){form.sure=null;return complain([...new Set(err.map(e=>e.text))])}
  const ask=r.questions.filter(q=>/^sure/.test(q.key)&&!issues(W.things).questions.some(o=>o.text===q.text));
  if(ask.length&&form.sure!==JSON.stringify(ask.map(q=>q.text))){form.sure=JSON.stringify(ask.map(q=>q.text));return complain(ask.map(q=>q.text),true)}
  for(const q of ask)W.ok[q.key]='yes';
  change(`${id?'Changed':'Added'} ${kindWord(k).toLowerCase()} ${nm}`,th);if(k!=='order'||!id)sel=x.id;tab='item';open=innerWidth>820;$('dlg').close();draw();toast('Saved.',true);
}
function remove(){
  const{k,id}=form,th=clone(W.things),n=T[id].name;
  if(k==='crew'&&th.step.some(s=>s.crew===id))return complain([`${n} still has steps. Give them to another crew first.`]);
  if(k==='supplier'&&th.order.some(o=>o.supplier===id))return complain([`${n} still has orders. Change or delete them first.`]);
  if(k==='job'){const l=new Set(th.step.filter(s=>s.job===id).map(s=>s.id));th.step=th.step.filter(s=>!l.has(s.id)).map(s=>s.after?{...s,after:s.after.filter(w=>!l.has(w))}:s);th.order=th.order.filter(o=>!l.has(o.step))}
  th[k]=th[k].filter(o=>o.id!==id);sel='';tab='what';open=false;change(`Deleted ${kindWord(k).toLowerCase()} ${n}`,th);$('dlg').close();draw();toast('Deleted.',true);
}
function addNamed(k,el){
  // A new machine or supplier, typed right where it is needed.
  const box=document.createElement('input');box.placeholder=`Name of the new ${kindWord(k).toLowerCase()}`;box.setAttribute('aria-label',box.placeholder);el.hidden=true;el.after(box);box.focus();let over=false;
  const finish=()=>{if(over)return;over=true;const n=box.value.trim(),f=n&&W.things[k].find(o=>o.name.toLowerCase()===n.toLowerCase());let id=f?.id||'';if(n&&!f){id=newId(k,n);W.things={...W.things,[k]:[...W.things[k],{id,name:n,...(k==='supplier'?{sells:''}:{})}]};T[id]={id,name:n};save();for(const s of $('dlg').querySelectorAll(k==='crew'?'[data-f=crew]':'[name=supplier]'))if(s!==el)s.insertAdjacentHTML('beforeend',`<option value="${esc(id)}">${esc(n)}</option>`);el.insertAdjacentHTML('beforeend',`<option value="${esc(id)}">${esc(n)}</option>`)}box.remove();el.hidden=false;el.value=id};
  box.addEventListener('blur',finish);box.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();finish()}});
}

function doLoad(){
  const m=all.spaces.mine??=fresh('mine');m.raw={};for(const k in TABLES)m.raw[k]=$('t-'+k).value;m.rawDates=$('dates').value;m.answers??={};const words=$('rawwords').value,week=+$('rawweek').value;
  const r=loadTables({today:localDay(),week,dates:m.rawDates,tables:m.raw,answers:m.answers});
  if(r.data){all.cur='mine';W=m;m.words=words;m.week=week;m.ev=null;m.fixes=[];for(const l of Object.values(r.data.things))for(const x of l)delete x.row;
    // Questions already answered about dates stay answered, though the tables are now numbered by the page.
    change('Loaded files',r.data.things,r.notes);for(const q of loadTables({today:localDay(),week,dates:'',tables:toTables(m.things),answers:{}}).questions)m.ok[q.key]='yes';
    m.raw={};m.answers={};result='';view='map';sel='';tab='what';open=false;done=null;draw();toast(`Loaded ${pl(r.data.things.job.length,lw('job'))}.${r.notes.length?' See the notes in History.':''}`,true);return}
  asked=r.questions;const n=r.errors.length;
  result=(n?`<div class="err"><b>${pl(n,'thing')} to fix. Nothing is loaded until the tables hold together.</b><ul>${r.errors.slice(0,40).map(e=>`<li><b>${term(cap(e.table))}${e.row?', row '+e.row:''}:</b> ${esc(e.text)}</li>`).join('')}</ul>${n>40?`<p>And ${n-40} more.</p>`:''}</div>`:'')+(asked.length?`<div class="err" style="border-color:var(--warn);margin-top:10px"><b>${pl(asked.length,'question')} for you</b>${asked.map((q,i)=>`<label>${term(cap(q.table))}, row ${q.row}: ${esc(q.text)}<select id="a${i}"><option value="">Choose</option>${q.fits.map(f=>`<option value="${esc(f.id)}">${esc(f.name)}</option>`).join('')}</select></label>`).join('')}<div class="row"><button class="b go" data-do="answer">Continue</button><button class="b" data-do="reask">Ask me everything again</button></div></div>`:Object.keys(m.answers).length?'<div class="row" style="margin-top:8px"><button class="b" data-do="reask">Ask me the questions again</button></div>':'');
  $('result').innerHTML=result;save();$('result').scrollIntoView({block:'start'});
}
// Excel's plain CSV is not UTF-8. Reading it as UTF-8 would spoil every accent.
const decode=b=>{const u=new Uint8Array(b);if(u[0]===255&&u[1]===254)return new TextDecoder('utf-16le').decode(b);try{return new TextDecoder('utf-8',{fatal:true}).decode(b)}catch{return new TextDecoder('windows-1252').decode(b)}};
async function files(l){const say=[],m=all.spaces.mine??=fresh('mine');for(const f of l){if(f.size>2e6){say.push(`${f.name} is too big.`);continue}if(/\.xlsx?$/i.test(f.name)){say.push(`${f.name} is an Excel file. Copy its cells and paste them below.`);continue}const t=decode(await f.arrayBuffer()),k=kindOf(t);if(k){$('t-'+k).value=t;m.raw[k]=t;say.push(`${f.name} is the ${k} table.`)}else say.push(`${f.name} has no headings I know. Compare them with the boxes below.`)}$('filesaid').textContent=say.join(' ')}
// On claude.ai a page may save files only through this. Anywhere else a normal download works.
let saver;window.claude?.use?.('downloads').then(x=>saver=x,()=>{});
async function out(k){const t=toTables(active(W.things))[k];if(!t)return toast('That table is empty.');
  if(window.claude?.use){try{if(saver){await saver.save({filename:k+'.csv',data:'\uFEFF'+t});return}}catch{}
    $('dlg').innerHTML=`<form method="dialog"><h2>${k}.csv</h2><p>Copy this and paste it into a spreadsheet.</p><textarea readonly id="outtext" style="height:260px">${esc(t)}</textarea><div class="row"><button type="button" class="b go" data-do="copyout">Copy</button><button class="b">Close</button></div></form>`;return $('dlg').showModal()}
  const u=URL.createObjectURL(new Blob(['\uFEFF'+t],{type:'text/csv'})),a=document.createElement('a');a.href=u;a.download=k+'.csv';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),2000);toast(`${k}.csv is on its way to your downloads.`)}
const DO={
  undo:()=>{const i=W.log.findIndex(l=>l.was);if(i>=0)back(i)},
  plan:()=>solve(),skip:()=>finish(),
  wrong:()=>{bad.k='';wrong()},help,tour:()=>{wipe=first;$('dlg').close();leg(0)},shut:()=>{open=false;sel='';draw()},mine:()=>{all.cur='mine';view='map';sel='';done=null;open=false;draw()},
  ask:()=>{const v=bad.id,n=bad.days;$('dlg').close();if(v)attempt(bad.k==='order'?{orders:[v],days:n}:bad.k==='crew'?{crew:v,days:n}:{step:v,days:n})},
  nofix:()=>{W.fixes=[];doneMsg='';draw()},
  drop:()=>{open=false;sel='';run=null;W.ev=null;W.fixes=[];doneMsg='';draw()},
  keep:()=>{W.ideas.push({name:cap(evText())+(W.fixes.length?`, with ${W.fixes.length===1?'1 fix':W.fixes.length+' fixes'}`:', no fixes'),ev:W.ev,fixes:W.fixes});draw();toast('Kept. Compare it under More, Compare plans.')},
  commit:()=>{run=null;const text=evText(),t=todo(),next=M.apply(W.ev,W.fixes,word.extra).things,more=[...W.fixes.map(fixText),`${pl(R.total.moved,lw('job'))} moved, ${R.total.late} late`],shut=W.things.order.filter(o=>o.arrived);for(const s of next.step)delete s.held;next.order.push(...shut);t.before={today:today(),week:W.week,things:W.things};t.after={things:next};change(text,next,more);W.log[0].plan=true;W.ev=null;W.fixes=[];doneMsg='';done=t;tab='what';draw();open=true;draw();toast('The schedule is updated.',true)},
  finished:()=>{done=null;open=false;draw()},
  notes:()=>notes(done.before,done.after),notecheck:noteCheck,noteex:noteExample,notecopy:()=>copy(nb.said.join('\n')),
  addop:()=>{const l=[...document.querySelectorAll('#ops .op[data-id]')],p=l[l.length-1];let start=today();if(p){const s=p.querySelector('[data-f=start]').value,n=+p.querySelector('[data-f=days]').value||1;if(s){const c=createMap({today:s,week:W.week,things:none()});start=c.toDate(c.toDay(s)+n)}}$('ops').insertAdjacentHTML('beforeend',opRow({start}));$('ops').lastElementChild.firstElementChild.focus()},
  copyout:()=>copy($('outtext').value),closedlg:()=>$('dlg').close(),delete:()=>remove(),load:doLoad,
  heads:()=>{for(const k in TABLES)if(!$('t-'+k).value.trim())$('t-'+k).value=heads(k)+'\n'},
  clearraw:()=>{if(all.spaces.mine)all.spaces.mine.raw={},all.spaces.mine.answers={};result='';draw()},
  answer:()=>{const m=all.spaces.mine;asked.forEach((q,i)=>{const v=$('a'+i).value;if(v)m.answers[q.key]=v});doLoad()},
  reask:()=>{all.spaces.mine.answers={};doLoad()},
  reset:()=>{all.spaces[all.cur]=fresh(all.cur);sel='';done=null;result='';view=all.cur==='mine'?'data':'board';draw();toast('Started over.')},
};
document.addEventListener('click',e=>{
  if(!e.target.closest('#find'))$('found').hidden=true;
  const b=e.target.closest('[data-do],[data-view],[data-flat],[data-cam],[data-ask],[data-days],[data-leg],[data-open],[data-by],[data-zoom],[data-kind],[data-try],[data-got],[data-fix],[data-unfix],[data-edit],[data-new],[data-say],[data-idea],[data-noidea],[data-back],[data-notes],[data-out],[data-delop],[data-sel]');if(!b||b.disabled)return;const D=b.dataset;
  if(D.do)return DO[D.do]();
  if(D.view){view=D.view;open=false;if(tour!==null)return;if(innerWidth<=820)scrollTo(0,0);return draw()}
  if(D.flat){flat=D.flat==='true';return draw()}if(D.cam)return D.cam==='reset'?stage.reset():stage.zoom(D.cam==='in'?1.2:.83);if(D.ask){bad={k:D.ask,id:'',days:{order:5,crew:3,step:2}[D.ask]};wrong();return $('askwhat')?.focus()}if(D.days){bad.days=+D.days;wrong();return $('dlg').querySelector(`[data-days="${D.days}"]`).focus()}
  if(D.leg)return D.leg==='end'||+D.leg>3?endTour():leg(+D.leg);if(D.open){tab=D.open;open=true;sel=tab==='what'?'':sel;return draw()}
  if(D.by){by=D.by;return draw()}if(D.zoom){zoom=+D.zoom;return draw()}if(D.kind){kind=D.kind;filter='';return draw()}
  if(D.try)return attempt(JSON.parse(D.try));
  if(D.got){const th=clone(W.things),o=th.order.find(x=>x.id===D.got);o.arrived=!o.arrived;change(`${o.id} ${o.arrived?'arrived':'has not arrived after all'}`,th);draw();return toast(o.arrived?`${o.id} is ticked off.`:'Back on the list.',true)}
  if(D.fix){W.fixes.push(offers[D.fix].fix);doneMsg='';run=null;return draw()}
  if(D.unfix){const l=W.fixes.filter((_,i)=>i!=D.unfix);if(M.play(W.ev,l)){W.fixes=l;doneMsg='';run=null}else doneMsg='That fix has to stay while a later one depends on it.';return draw()}
  if(D.edit)return edit(kindOfId(D.edit)==='step'?'job':kindOfId(D.edit),kindOfId(D.edit)==='step'?T[D.edit].job:D.edit);
  if(D.new)return edit(D.new);
  if(D.say)return copy(done.say[D.say][1]);
  if(D.idea){const i=W.ideas[D.idea];W.ev=clone(i.ev);W.fixes=clone(i.fixes);tab='what';view='map';open=false;done=null;return draw()}
  if(D.noidea){W.ideas.splice(D.noidea,1);return draw()}
  if(D.back)return back(+D.back);if(D.notes){const i=+D.notes;return notes({today:today(),week:W.week,things:W.log[i].was},{things:i?W.log.slice(0,i).reverse().find(l=>l.was)?.was||W.things:W.things})}if(D.out)return out(D.out);
  if('delop'in D)return b.closest('.op').remove();
  if(D.sel){sel=D.sel;tab='item';open=true;$('found').hidden=true;draw();[...$('main').querySelectorAll('[data-sel]')].find(n=>n.dataset.sel===sel)?.focus({preventScroll:true})}
});
document.addEventListener('submit',e=>{if(e.target===$('form')){e.preventDefault();submit()}});
document.addEventListener('change',e=>{const t=e.target;
  if(t.id==='space'){all.cur=t.value;sel='';done=null;doneMsg='';tab='what';result='';if(view==='log')view='map';run=null;open=false;return draw()}
  if(t.id==='askwhat'){bad.id=t.value;return}
  if('after'in t.dataset){
    // It can't start before that is done, so an earlier start date moves up by itself.
    const w=t.value&&W.things.step.find(s=>s.id===t.value),at=t.closest('.op').querySelector('[data-f=start]'),box=t.parentElement;
    if(w){const free=M0.toDate(M0.planned[w.id]+w.days);if(!at.value||at.value<free){at.value=free;$('formerr').innerHTML=`<p class="small soft" role="status">${esc(T[w.id].name)} ends ${d(M0.planned[w.id]+w.days-1)}, so this now starts ${day(free)}.</p>`}}
    if([...box.children].every(s=>s.value))box.insertAdjacentHTML('beforeend',waitSel(waitList(),''));return;
  }
  if(t.id==='words'){W.words=t.value;W.week=t.value==='any'?7:5;return draw()}
  if(t.id==='week'){W.week=+t.value;return draw()}
  if(t.dataset.name){folds.own2=true;W.names={...W.names,[t.dataset.name]:t.value.trim()};return draw()}
  if(t.id==='which'){const e=W.ev,m=e.main||e.orders[0];W.ev={orders:t.value==='all'?M.ships[T[m].supplier].slice():[m],main:m,days:e.days};W.fixes=[];doneMsg='';return draw()}
  if(t.id==='files')return files(t.files);if(t.value==='+')return addNamed(t.name==='supplier'?'supplier':'crew',t);
});
$('dlg').addEventListener('close',()=>{first=false});
let raf;document.addEventListener('input',e=>{const t=e.target;
  if(t.id==='days'){W.ev.days=+t.value;W.fixes=[];run=null;doneMsg='';cancelAnimationFrame(raf);raf=requestAnimationFrame(()=>{draw();$('days')?.focus()})}
  if(t.id==='filter'){filter=t.value;$('rows').innerHTML=tbody(rowsOf(kind)[1])}
  if(t.id==='q'){const q=t.value.trim().toLowerCase(),l=[];if(q)for(const k in KIND)for(const x of W.things[k]){const s=k==='order'?orderName(x)+' '+T[x.supplier].name:k==='step'?stepName(x.id):x.name+' '+(x.customer||'');if(s.toLowerCase().includes(q))l.push([x.id,k,k==='order'?orderName(x):k==='step'?stepName(x.id):x.name])}
    $('found').hidden=!q;$('found').innerHTML=l.slice(0,12).map(([id,k,n])=>`<button data-sel="${esc(id)}"><span class="grow">${esc(n)}</span><span class="soft small">${kindWord(k)}</span></button>`).join('')||'<p class="pad soft">Nothing found.</p>'}
});
document.addEventListener('keydown',e=>{if(e.key==='/'&&!/INPUT|TEXTAREA|SELECT/.test(e.target.tagName)&&!$('dlg').open){e.preventDefault();if(view!=='map')$('q').focus()}if(e.key==='Escape'&&open&&!$('dlg').open){DO.shut()}if(e.key==='Escape')$('found').hidden=true;if(e.key==='Enter'&&e.target.id==='q')$('found').querySelector('button')?.click()});
document.addEventListener('toggle',e=>{const f=e.target.dataset?.fold;if(f)folds[f]=e.target.open;const j=e.target.dataset?.job;if(j&&e.target.open&&sel!==j){sel=j;draw()}},true);
const ro=new ResizeObserver(lines);ro.observe($('main'));let wide=innerWidth>820;addEventListener('resize',()=>{if(wide!==innerWidth>820){wide=!wide;draw()}});
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&!W.today&&!$('dlg').open&&view!=='data')draw()});
$('brand').innerHTML=MARK+`<span>${NAME}</span>`;draw();document.fonts?.ready.then(lines);
if(fresh1){first=true;help();try{localStorage.setItem('tour-1','1')}catch{}}
