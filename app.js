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
let quiet=false;const save=()=>{if(quiet)return keep;for(;;)try{localStorage.setItem(KEY,JSON.stringify(tour===null?all:{...all,cur:tourBack.cur,spaces:{...all.spaces,tour:undefined}}));return keep=true}catch{const l=Object.values(all.spaces).map(s=>s.log.filter(x=>x.was)).sort((a,b)=>b.length-a.length)[0];if(!l?.length)return keep=false;delete l.pop().was}};
const fresh1=!seen();
let W,word,view='map',wk=0,flat=false,open=false,run=null,sel='',tab='what',M,M0,R,base,T,by='job',zoom=innerWidth<820?34:30,kind='job',filter='',weak=null,done=null,offers=[],doneMsg='',chain=new Set();

const today=()=>W.today||localDay();
const MARK=EYE;
// Messages from the loader use the plain names of the tables. The page says them in this schedule's own words.
const term=s=>s.replace(/\b(job|step|crew|supplier|order)(s?)\b/gi,(m,k,p)=>{const w=word[k.toLowerCase()],t=p?plu(w):w;return m[0]===m[0].toUpperCase()?cap(t):t.toLowerCase()});
// What is still to come. Finished tasks and things that have arrived stay in the lists, and leave the schedule.
const active=th=>{const step=th.step.filter(s=>!s.done),ids=new Set(step.map(s=>s.id)),jobs=new Set(step.map(s=>s.job)),any=new Set(th.step.map(s=>s.job));return{...th,step,job:th.job.filter(j=>jobs.has(j.id)||!any.has(j.id)),order:th.order.filter(o=>!o.arrived&&ids.has(o.step))}};
const rest=(th,next)=>{for(const k of['job','step','order']){const ids=new Set(next[k].map(x=>x.id));next[k].push(...th[k].filter(x=>!ids.has(x.id)))}return next};
// Tasks that should be finished by now, though nobody said they are. Only in real work: the examples stand still on one day.
const overdue=()=>!M0||W.today?[]:M0.data.things.step.filter(s=>M0.planEnd[s.id]<=M0.now).sort((a,b)=>M0.planned[a.id]-M0.planned[b.id]);
const d=n=>day(M.toDate(n)),iso=n=>M.toDate(n);
const jobOf=s=>T[T[s].job],stepName=s=>T[s].name===jobOf(s).name?T[s].name:`${T[s].name}, ${jobOf(s).name}`;
const kindOfId=id=>{for(const k in KIND)if(W.things[k].some(x=>x.id===id))return k;return''};
const orderName=o=>o.name.startsWith('Order ')?o.name:`${o.name} (${o.id})`;
const kindWord=k=>word[k];

// Your own plan, from a plain list, a pasted table or a file. It shows how it reads each line before anything is made.
let book=null,readT=0,arrived=null;
const HOME='https://temir1227.github.io/slipboard/';
const EXAMPLE=`Moving out, by ${day(new Date(Date.now()+12*864e5).toISOString().slice(0,10))}:
- Pack the boxes, me, 3 days, needs boxes from U-Haul on ${day(new Date(Date.now()+2*864e5).toISOString().slice(0,10))}
- Load the truck, Sam, 1 day, after pack the boxes
- Clean the old place, Dana, after load the truck

New place, by ${day(new Date(Date.now()+16*864e5).toISOString().slice(0,10))}:
- Paint the bedroom, me, 2 days, after load the truck
- Put up the shelves, Sam, after paint the bedroom`;
const draftRead=()=>{const D=W.draft??={},o={today:today(),week:W.week,dates:D.dates||(/^en-US|^en$/.test(navigator.language||'en-US')?'mdy':'dmy'),columns:D.columns,heading:D.heading};const r=readPlan(D.text||'',o);const begin=r.old&&!D.keepOld?D.begin||today():undefined;return{r,begin,m:makePlan(r,{today:today(),week:W.week,begin,any:D.any,big:D.big,things:W.things.job.length&&!D.replace?W.things:undefined}),o}};
function vQuick(){
  const D=W.draft??={},adding=W.things.job.length>0;
  return`<div class="quick"><div class="card pad qleft"><h1>${adding?'Add to your plan':'What do you have to get done?'}</h1><p>Write it the way you would tell a friend, one line for each task. Or paste a table, or open an Excel or CSV file with any headings.</p>
  <textarea id="plan" class="${isTab()?'tab':''}" spellcheck="false" aria-label="Your list" placeholder="Pack the boxes, me, 3 days&#10;Load the truck, Sam&#10;Clean the old place, Dana, by Friday">${esc(D.text||'')}</textarea>
  <div class="row"><label class="b filebtn">Open a file<input type="file" id="planfile" accept=".xlsx,.csv,.tsv,.txt,.json"></label>${D.text?'<button class="b" data-do="cleardraft">Clear</button>':'<button class="b" data-do="sample">Show me an example</button>'}</div><p id="plansaid" class="small bad" role="status"></p>
  <details data-fold="how" ${folds.how?'open':''}><summary>What you can write on a line</summary><ul class="small how"><li><b>Pack the boxes, me, 3 days</b>: the task, who does it, how long it takes</li><li><b>by Jan 12</b>: the last day for it. <b>on Jan 12</b>: that very day</li><li><b>after Load the truck</b>: what has to end first</li><li><b>needs boxes from U-Haul on Jan 6</b>: something that has to arrive</li><li><b>Sam is away Jan 5 to Jan 9</b>: days that stay free</li><li><b>not before Jan 6</b>, <b>wait 7 days</b>, <b>tile arrives Jan 8</b>, <b>Ana and Tom</b></li><li><b>1. 2. 3.</b> in front of the lines: one after another</li><li><b>Moving out, by Jan 12:</b> a goal, with its tasks below it as - lines</li></ul><p class="small soft">Only the task itself is needed. Without a person it is you, and without a length it is one day.</p></details>
  <details data-fold="opts" ${folds.opts?'open':''}><summary>Weekends${adding?' and adding':''}</summary><div class="f2" style="padding-bottom:10px">${adding?'':`<label>Do weekends count?<select data-opt="week"><option value="7">Yes, every day counts</option><option value="5" ${W.week===7?'':'selected'}>No, Monday to Friday</option></select></label>`}<label>The tasks in a goal<select data-opt="any"><option value="">Decide from my list</option><option value="false" ${D.any===false?'selected':''}>One after another</option><option value="true" ${D.any===true?'selected':''}>In any order</option></select></label></div>${adding?`<label class="tick"><input type="checkbox" data-opt="replace" ${D.replace?'checked':''}> Replace my whole plan instead of adding to it</label>`:''}</details>
  </div><div id="readout" class="card pad" aria-live="polite">${readHtml()}</div>${adding?'':byHand()}</div>`;
}
const isTab=()=>/\t.*\t|^([^,\n]*,){3,}/m.test(W.draft?.text||'')&&draftRead().r.table;
function readHtml(){
  const D=W.draft??={};if(!(D.text||'').trim())return`<h3>Your plan shows up here</h3><p class="soft">${NAME} finds the dates by itself: who is free, what has to end first, and what is due soonest.</p>`;
  const{r,m,o,begin}=draftRead(),groups=new Map(),notes=[...r.notes,...m.notes];for(const t of m.tasks.slice(0,80)){if(!groups.has(t.goal))groups.set(t.goal,[]);groups.get(t.goal).push(t)}
  const adding=W.things.job.length>0&&!D.replace,late=new Set(m.tasks.filter(t=>t.late).map(t=>t.goal)).size,when=t=>t.start===t.end?day(t.start):`${day(t.start)} to ${day(t.end)}`;
  const pick=r.table?`<details data-fold="cols" ${folds.cols!==false?'open':''}><summary>What each column is</summary><div class="cols">${book&&book.length>1?`<label>Sheet<select id="sheet">${book.map((s,i)=>`<option value="${i}" ${i===D.sheet?'selected':''}>${esc(s.name)}</option>`).join('')}</select></label>`:''}${r.columns.map(c=>`<label>${esc(c.name)}<select data-col="${c.i}">${Object.entries(PLAN_KINDS).map(([k,v])=>`<option value="${k}" ${k===c.role?'selected':''}>${v}</option>`).join('')}</select><span class="small soft">${esc(c.sample.slice(0,40))}</span></label>`).join('')}</div><label class="tick"><input type="checkbox" data-opt="heading" ${r.heading?'checked':''}> The first line holds the headings</label></details>`:'';
  const dates=r.either?`<label>Dates like 1/9 are<select data-opt="dates"><option value="mdy">Month first: 1/9 is Jan 9</option><option value="dmy" ${o.dates==='dmy'?'selected':''}>Day first: 1/9 is Sep 1</option></select></label>`:'';
  // What the text says and the plan does not use. Then no green line.
  const unused=[...(r.doubt||[]).map(x=>`Line ${x.line}: “${esc(x.text)}”`),...r.columns.filter(c=>!c.role&&c.name&&/date|deliver|arriv|material|off|due|start|finish|when|wait|need/i.test(c.name)).map(c=>`Column ${esc(c.name)}`)];
  const calm=late&&!D.any&&!m.loose&&!r.odd?makePlan(r,{today:today(),week:W.week,begin,any:true,things:adding?active(W.things):undefined}):null,ease=calm&&calm.tasks.filter(t=>t.late).length<late;
  return`<h3>${m.things?`I read ${pl(m.tasks.length,lw('step'))}${m.grouped?` in ${pl(groups.size,lw('job'))}`:''}`:'No tasks to plan yet'}</h3>${m.things?`${r.odd?`<p class="warn"><b>${esc(r.odd)}</b> You can still try it.</p>`:`<p class="${late?'bad':m.due?'good':'soft'}">${late?`${pl(late,m.grouped?lw('job'):lw('step'))} can’t make the date.`:m.due?unused.length?'<span class="warn">Every date I used can be met. Look at what I did not use.</span>':'Every date can be met.':'There are no due dates yet, so nothing can be late. Add “by Jan 12” to a line, or go on.'}</p>`}<div class="qgo"><button class="b ${r.odd?'':'go '}mid" data-do="makeplan">${adding?'Add this to my plan':'Make this plan'}</button></div>${ease?`<div class="look"><b>Do the numbers mean an order?</b><p>I plan numbered lines one after another. Side by side, ${calm.tasks.some(t=>t.late)?'fewer dates are missed':'every date can be met'}.</p><div><button class="b" data-any="true">Plan them side by side</button></div></div>`:''}${unused.length?`<div class="look"><b>I did not use this</b><ul>${unused.slice(0,6).map(x=>`<li>${x}</li>`).join('')}</ul></div>`:''}<details><summary>What it doesn’t know</summary><ul class="plainlist small soft"><li>Who is able to do a task. You decide that.</li><li>Hours. It counts whole days, so two tasks of one person never share a day.</li><li>Changes on another phone. Each copy stands alone.</li></ul></details>`:''}
  ${r.old?`<div class="look"><b>These dates are from ${new Date(r.old+'T00:00Z').toLocaleDateString('en-US',{timeZone:'UTC',month:'short',year:'numeric'})}</b><p>${begin?'I moved the whole plan, with every task to do again.':'Tasks that are not done start from today.'}</p>${begin?`<label>First day<input type="date" data-opt="begin" value="${begin}"></label>`:''}<label class="tick"><input type="checkbox" data-opt="keepOld" ${D.keepOld?'checked':''}> Keep the old dates</label></div>`:''}
  ${m.tasks.length>1?`${r.big&&!adding?`<label class="tick"><input type="checkbox" data-opt="big" ${D.big===false?'':'checked'}> Everything has to be ready for ${esc(r.big.name)}, ${day(r.big.date)}</label>`:''}<div class="ord"><span class="small soft">Without a written “after”, tasks run</span>${seg('any',{true:'Side by side',false:'One after another'},String(D.any??m.loose))}</div>`:''}${pick}${dates}${notes.length?`<div class="look"><b>Worth a look</b><ul>${notes.map(n=>`<li>${esc(n)}</li>`).join('')}</ul></div>`:''}
  <div class="qlist">${[...groups].map(([g,l])=>{const row=(t,n)=>`<li><div><b>${esc(n)}</b><br><span class="small soft">${esc(t.who)}, ${when(t)}${t.due?`, due ${day(t.due)}`:''}</span></div>${t.late?'<span class="bad small">late</span>':t.ask?'<span class="warn small">who?</span>':''}</li>`;return l.length===1&&l[0].name.toLowerCase()===g.toLowerCase().replace(/ \(\d+\)$/,'')?`<ul class="list">${row(l[0],g)}</ul>`:`<h4>${esc(g)}</h4><ul class="list">${l.map(t=>row(t,t.name)).join('')}</ul>`}).join('')}</div>${m.tasks.length>80?`<p class="soft">And ${m.tasks.length-80} more.</p>`:''}`;
}
function readout(){if(!$('readout'))return;$('readout').innerHTML=readHtml();$('plan').className=isTab()?'tab':'';save()}
function makeIt(){
  const{m}=draftRead();if(!m.things)return;const n=m.tasks.length,add=W.things.job.length>0&&!W.draft.replace;W.ev=null;W.fixes=[];run=null;done=null;
  // Dates far apart were in the list itself, so they are not asked about again.
  for(const q of issues(m.things).questions)W.ok[q.key]='yes';
  change(`${add?'Added':'Made a plan with'} ${pl(n,lw('step'))}`,m.things,m.notes);W.draft={};book=null;view='week';wk=0;flat=false;open=false;sel='';tab='what';draw();scrollTo(0,0);toast(add?'Added to your plan.':'Here is your plan.',true);
}
async function takeFile(f){
  if(!f)return;const say=t=>{if($('plansaid'))$('plansaid').textContent=t};say('');if(f.size>8e6)return say('This file is too big. Up to 8 MB works.');
  try{
    const raw=await f.arrayBuffer(),zip=new Uint8Array(raw.slice(0,2)).join()==='80,75';
    // Some files called .xlsx are plain text inside.
    if(/\.xls[xm]$/i.test(f.name)&&zip){book=await readXlsx(raw);if(!book.length)return say('This file has no cells with text.');
      // The sheet with the most tasks in it opens first.
      const score=book.map(s=>{const r=readPlan(toText(s.rows),{today:today(),week:W.week});return r.table?r.columns.filter(c=>c.role).length*50+Math.min(200,r.items.length):0}),i=score.indexOf(Math.max(...score));W.draft={...W.draft,text:toText(book[i].rows),columns:{},heading:undefined,sheet:i};return draw()}
    if(zip||/\.(xls|numbers|ods|pdf|docx?)$/i.test(f.name))return say('I can’t read this kind of file. Save it as .xlsx or .csv, or copy the cells and paste them here.');
    const t=decode(raw);book=null;if(/^\s*\{/.test(t)){const v=sane(JSON.parse(t));if(!v)return say('This is not a copy that '+NAME+' saved.');return openPlan(v)}
    if(['orders','suppliers','crews','jobs'].includes(kindOf(t)))return say(`This is one of ${NAME}’s own tables. Load it under Files and sharing, together with the others.`);
    W.draft={...W.draft,text:t,columns:{},heading:undefined};draw();
  }catch{say('I could not open this file. Try to copy the cells and paste them here.')}
}
// One plan as one piece of text: for a saved copy, and for a link. Whatever comes back in is checked piece by piece.
const packed=()=>({argus:1,week:W.week,words:W.words,names:W.names,things:W.things,ok:W.ok});
function sane(v){
  try{
    const S=(x,n=200)=>typeof x==='string'?x.slice(0,n):'',D=x=>/^\d{4}-\d\d-\d\d$/.test(x)&&!isNaN(Date.parse(x))?x:null,N=(x,a,b)=>Number.isFinite(x)&&x>=a&&x<=b?x:undefined,t=v.things,out=none();if(v.argus!==1||!Object.keys(out).every(k=>Array.isArray(t[k])))return null;
    out.crew=t.crew.slice(0,600).map(x=>({id:S(x.id),name:S(x.name),standin:N(x.standin,0,1e9),many:x.many===true||undefined,off:Array.isArray(x.off)?x.off.slice(0,400).filter(o=>Array.isArray(o)&&D(o[0])&&D(o[1])&&o[0]<=o[1]).map(o=>[o[0],o[1]]):undefined}));out.supplier=t.supplier.slice(0,600).map(x=>({id:S(x.id),name:S(x.name),sells:S(x.sells),lead:N(x.lead,0,400),price:N(x.price,.01,100)}));
    out.job=t.job.slice(0,600).map(x=>({id:S(x.id),name:S(x.name),promised:D(x.promised),fee:N(x.fee,0,1e9)||0,address:S(x.address),customer:S(x.customer),any:x.any===true||undefined,free:x.free===true||undefined}));
    out.step=t.step.slice(0,1200).map(x=>({id:S(x.id),no:N(x.no,0,1e6),name:S(x.name),job:S(x.job),crew:S(x.crew),start:D(x.start),days:N(x.days,1,1000),after:Array.isArray(x.after)?x.after.map(y=>S(y)):undefined,with:Array.isArray(x.with)?x.with.slice(0,20).map(y=>S(y)):undefined,on:x.on===true||undefined,done:x.done===true||undefined}));
    out.order=t.order.slice(0,1000).map(x=>({id:S(x.id),name:S(x.name),supplier:S(x.supplier),step:S(x.step),due:D(x.due),cost:N(x.cost,0,1e9),arrived:x.arrived===true||undefined}));
    const ids=k=>new Set(out[k].map(x=>x.id)),J=ids('job'),C=ids('crew'),P=ids('supplier'),A=ids('step'),every=Object.values(out).flat();if(every.some(x=>!x.id||!x.name)||new Set(every.map(x=>x.id)).size!==every.length)return null;
    if(out.job.some(x=>!x.promised)||out.step.some(x=>!x.start||!x.days||x.days%1||!J.has(x.job)||!C.has(x.crew))||out.order.some(x=>!x.due||!P.has(x.supplier)||!A.has(x.step)))return null;for(const s of out.step)if(s.after)s.after=s.after.filter(w=>A.has(w)&&w!==s.id);for(const s of out.step)if(s.with)s.with=s.with.filter(c=>C.has(c)&&c!==s.crew);
    if(out.job.some(j=>!out.step.some(s=>s.job===j.id))||out.step.length&&!createMap({today:localDay(),week:v.week===5?5:7,things:out}).play())return null;
    return{week:v.week===5?5:7,words:SETS[v.words]?v.words:'any',names:Object.fromEntries(Object.keys(KIND).map(k=>[k,S(v.names?.[k],24)])),things:clone(out),ok:Object.fromEntries(Object.entries(v.ok||{}).slice(0,500).filter(([,x])=>x==='yes'))};
  }catch{return null}
}
function openPlan(v){const m=all.spaces.mine??=fresh('mine');all.cur='mine';W=m;m.ev=null;m.fixes=[];m.week=v.week;m.words=v.words;m.names=v.names;m.ok=v.ok;m.draft={};word=wordsOf(m);change('Opened a saved plan',v.things);view='week';wk=0;open=false;sel='';done=null;run=null;draw();toast('Here is your plan.',true)}
const b64=u=>{let s='';for(const c of u)s+=String.fromCharCode(c);return btoa(s).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'')},pipe=async(u,z)=>{const r=new Blob([u]).stream().pipeThrough(z).getReader(),l=[];let n=0;for(;;){const{done:end,value}=await r.read();if(end)break;n+=value.length;if(n>5e6)throw Error('too big');l.push(value)}return new Uint8Array(await new Blob(l).arrayBuffer())};
async function shareLink(){
  try{const u=await pipe(new TextEncoder().encode(JSON.stringify(packed())),new CompressionStream('deflate-raw')),link=(/^https?:$/.test(location.protocol)&&!window.claude?location.origin+location.pathname:HOME)+'#plan='+b64(u);
    if(link.length>30000)return toast('This plan is too long for a link. Use Save a copy instead.');await copy(link)}catch{toast('This browser can’t make a link. Use Save a copy instead.')}
}
async function readLink(){
  const m=location.hash.match(/^#plan=([\w-]+)$/);if(!m)return false;try{history.replaceState(null,'',location.pathname+location.search)}catch{}
  try{arrived=sane(JSON.parse(new TextDecoder().decode(await pipe(Uint8Array.from(atob(m[1].replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt()),new DecompressionStream('deflate-raw')))))}catch{arrived=null}
  if($('dlg').open)$('dlg').close();const t=arrived?.things,mine=all.spaces.mine?.things.job.length;
  $('dlg').innerHTML=t?`<form method="dialog" class="ask"><h2>Open this plan?</h2><p>The link holds a plan with ${pl(t.step.length,'task')}, up to ${day(t.job.map(j=>j.promised).sort().at(-1))}.${mine?' It takes the place of My own work. Undo brings yours back.':''}</p><div class="row"><button type="button" class="b go grow mid" data-do="openshared">Open it</button><button class="b">No</button></div></form>`:`<form method="dialog" class="ask"><h2>This link does not work</h2><p>A part of it is missing. Ask for it again, or use a saved copy.</p><div class="row"><button class="b go">Close</button></div></form>`;$('dlg').showModal();return true;
}
// All-day events for a calendar app: the tasks still to do, what has to arrive, and the dates promised.
function ics(){
  const D=M.data.things,E=s=>String(s).replace(/([\\;,])/g,'\\$1').replace(/\n/g,'\\n'),c=s=>s.replace(/-/g,''),next=s=>new Date(Date.parse(s)+864e5).toISOString().slice(0,10),now=new Date().toISOString().replace(/[-:]|\.\d+/g,''),l=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//'+NAME+'//EN'],ev=(id,a,b,t)=>l.push('BEGIN:VEVENT','UID:'+encodeURIComponent(id)+'@argus','DTSTAMP:'+now,'DTSTART;VALUE=DATE:'+c(a),'DTEND;VALUE=DATE:'+c(next(b)),'SUMMARY:'+E(t),'END:VEVENT');
  for(const s of D.step)ev(s.id,s.start,iso(M.planEnd[s.id]-1),`${stepName(s.id)} (${T[s.crew].name})`);for(const o of D.order)ev('order '+o.id,o.due,o.due,`Arrives: ${o.name}`);for(const j of D.job)if(!j.free)ev('due '+j.id,j.promised,j.promised,`Due: ${j.name}`);l.push('END:VCALENDAR');
  // Lines longer than 75 bytes are folded.
  const enc=new TextEncoder();return l.map(x=>{let o='',n=0;for(const ch of x){const k=enc.encode(ch).length;if(n+k>73){o+='\r\n ';n=1}o+=ch;n+=k}return o}).join('\r\n')+'\r\n';
}

function prep(){
  W=all.spaces[all.cur]??=fresh(all.cur);word=wordsOf(W);
  const th=active(W.things),ids=new Set(Object.values(th).flat().map(x=>x.id)),ev=W.ev;
  if(ev&&!(ev.orders||[ev.crew||ev.step]).every(id=>ids.has(id))){W.ev=null;W.fixes=[]}
  W.fixes=(W.fixes||[]).filter(f=>[f.order,f.supplier,f.step,f.before].every(x=>!x||ids.has(x)));
  if(!th.job.length){M=M0=null;T=Object.fromEntries(Object.values(W.things).flat().map(x=>[x.id,x]));return}
  M0=createMap({today:today(),week:W.week,things:th,pull:true});base=M0.play();
  // An order that has not come holds its step, even if the plan says the step has begun.
  M=mapFor(W.ev,th);
  T=Object.fromEntries(Object.values(W.things).flat().map(x=>[x.id,x]));
  R=M.play(W.ev||{},W.fixes);if(!R){W.fixes=[];R=M.play(W.ev||{})}
  if(sel&&!T[sel])sel='';
  chain=new Set();if(W.ev&&T[sel]&&kindOfId(sel)==='job')for(const c of whyOf(sel))chain.add(c.step);
}
// The plan as this problem finds it: what waits for something that has not come or is not finished has not begun.
function mapFor(ev,th=active(W.things)){
  const wait=new Set((ev?.orders||[]).map(o=>th.order.find(x=>x.id===o)?.step).filter(s=>M0.locked[s]));
  // The same goes for what comes after it, and after a task that should be finished and is not: the same goal, the same person, or a task that waits for it.
  const seeds=[...wait];if(ev?.step&&M0.planEnd[ev.step]<=M0.now)seeds.push(ev.step);
  const many=new Set(th.crew.filter(c=>c.many).map(c=>c.id)),loose=new Set(th.job.filter(j=>j.any).map(j=>j.id));
  for(const id of seeds){const a=th.step.find(s=>s.id===id);for(const s of th.step)if(M0.locked[s.id]&&!wait.has(s.id)&&s.id!==id&&(s.after?.includes(id)||M0.planned[s.id]>=M0.planEnd[id]&&(s.job===a.job&&!loose.has(s.job)||s.crew===a.crew&&!many.has(s.crew)))){wait.add(s.id);seeds.push(s.id)}}
  return wait.size?createMap({today:today(),week:W.week,pull:true,things:{...th,step:th.step.map(s=>wait.has(s.id)?{...s,held:true}:s)}}):M0;
}
const moved=s=>R.end[s]>M.planEnd[s];
// The step that decides when a goal is ready: the one that ends last.
const lastMoved=j=>{const m=(M.stepsOf[j]||[]).filter(moved);return m.sort((a,b)=>R.end[a]-R.end[b]).at(-1)};
// Goals this problem makes late, or later than they already were.
const newly=r=>M.data.things.job.filter(j=>r.jobs[j.id].late>(base.jobs[j.id]?.late||0));
// Tasks with a last day of their own that this makes late, or later.
const missedBy=r=>Object.keys(r.missed).filter(s=>r.missed[s]>(base.missed[s]||0));
const missedText=l=>`${l.slice(0,2).map(s=>`${T[s].name} has to be done by ${day(T[s].by)}`).join('. ')}${l.length>2?`. And ${l.length-2} more`:''}`;
const slipped=r=>M.data.things.job.filter(j=>r.jobs[j.id].slip>0);
const whyOf=j=>{const s=lastMoved(j);return s?M.why(R,s):[]};
const evDays=()=>pl(W.ev.days,unit());
function evText(e=W.ev){
  if(e.crew)return`${isAre(T[e.crew].name)} ${word.away} for ${pl(e.days,unit())}${e.from&&e.from>today()?` from ${day(e.from)}`:''}`;
  if(e.step&&e.later)return`${stepName(e.step)} starts ${pl(e.days,unit())} later`;
  if(e.step)return M0.planEnd[e.step]<=M0.now?`${stepName(e.step)} still needs ${pl(e.days,unit())}`:`${stepName(e.step)} takes ${pl(e.days,unit())} longer`;
  return e.orders.length>1?`All ${pl(e.orders.length,'open '+lw('order'))} from ${T[T[e.orders[0]].supplier].name} are ${pl(e.days,unit())} late`:`${orderName(T[e.orders[0]])} is ${pl(e.days,unit())} late`;
}
// The person who made the plan is called Me in it.
const fixedMoved=j=>M.stepsOf[j].map(s=>T[s]).find(s=>s.on&&R.start[s.id]>M.planned[s.id]);
const isAre=n=>n==='Me'?'You are':`${n} is`;
const gone=()=>W.ev?.from?Math.max(M.now,M.toDay(W.ev.from)):M.now;
// The last day of the time away that ends just before a day.
const awayTill=(id,at)=>at-1;
function because(c){
  const me=stepName(c.step),x=W.fixes.find(f=>f.order===c.cause);
  if(c.kind==='order')return`${me}: waits for ${orderName(T[c.cause])} from ${T[x?x.supplier:T[c.cause].supplier].name}. It lands ${d(R.lands[c.cause])}, not ${d(M.due[c.cause])}.`;
  if(c.kind==='step')return`${me}: waits for ${T[c.cause].name} before it, done ${d(R.end[c.cause]-1)}.`;
  if(c.kind==='wait')return`${me}: waits for ${stepName(c.cause)}, done ${d(R.end[c.cause]-1)}.`;
  if(c.kind==='crew')return`${me}: ${isAre(T[R.given[c.step]||T[c.step].crew].name)} busy with ${stepName(c.cause)} until ${d(R.end[c.cause]-1)}.`;
  if(c.kind==='out')return M.locked[c.step]||R.start[c.step]<gone()?`${me}: is under way when ${isAre(T[c.cause].name)} ${word.away}. It ends ${d(R.end[c.step]-1)}.`:`${me}: ${isAre(T[c.cause].name)} ${word.away} until ${d(awayTill(c.cause,R.start[c.step]))}.`;
  if(c.kind==='later')return`${me}: starts ${evDays()} later, ${d(R.start[c.step])}.`;
  if(c.kind==='slow')return`${me}: takes ${evDays()} longer and ends ${d(R.end[c.step]-1)}.`;
  return`${me}: starts as planned.`;
}
const fixText=f=>f.kind==='sooner'?`Start each open ${lw('step')} as early as it can, in the same order. Check that none has a reason to wait`:f.kind==='swap'?`Buy ${orderName(T[f.order])} from ${T[f.supplier].name}`:f.kind==='first'?`On ${T[T[f.step].crew].name}, do ${stepName(f.step)} before ${stepName(f.before)}`:f.kind==='give'?`${T[f.to].name==='Me'?'You take':`${T[f.to].name} takes`} over ${stepName(f.step)}`:`${word.extraDo} ${stepName(f.step)}, ${pl(T[f.step].days,'day')}`;
const effect=(a,b)=>{const p=[],f=a.total.lateDays-b.total.lateDays,m=a.total.fees-b.total.fees;if(f)p.push(`${pl(f,'late day')} fewer`);if(a.total.late>b.total.late)p.push(pl(a.total.late-b.total.late,'promise')+' kept');if(m>0)p.push(usd(m)+' less in fees');if(!p.length)p.push(pl(a.total.slip-b.total.slip,'day')+' less slipping');return p.join(', ')};
const money=n=>n?(n<0?'Saves '+usd(-n):'Costs '+usd(n)):'Free';

const ICON={eye:'M2 10c2.5-4 5-5.5 8-5.5s5.5 1.5 8 5.5c-2.5 4-5 5.5-8 5.5S4.5 14 2 10zM10 7.5a2.5 2.5 0 1 0 .1 0',check:'M4 4h12v9H9l-3 3v-3H4zM7.5 8.5l2 2 3.5-4',week:'M3 5h14v12H3zM3 9h14M7 3v4M13 3v4',map:'M10 2l7 4v8l-7 4-7-4V6zM3 6l7 4 7-4M10 10v8',board:'M3 5h9M7 10h10M4 15h8',more:'M4 10h.1M10 10h.1M16 10h.1',records:'M3 4h14v12H3zM3 8h14M8 8v8',ideas:'M10 3v4M10 7l-5 4v5M10 7l5 4v5',data:'M10 3v9M6 8l4 4 4-4M4 16h12',log:'M10 5v5l3 2M10 3a7 7 0 1 0 .1 0',help:'M7.5 8a2.5 2.5 0 1 1 3.6 2.2c-.8.4-1.1.9-1.1 1.8M10 14.8v.1',own:'M10 4v12M4 10h12',order:'M2 6h10v8H2zM12 9h4l2 3v2h-6M5 14v2M15 14v2',crew:'M10 3l8 14H2zM10 8v4M10 14.5v.1',step:'M10 5v5l3 2M10 3a7 7 0 1 0 .1 0'};
const VIEWS={quick:'Add a list',week:'Week',map:'Map',board:'Schedule',records:'Lists',ideas:'Compare plans',data:'Files and sharing',log:'History',more:'More'};
const INMORE=['ideas','data','log'],icon=k=>`<svg viewBox="0 0 20 20" aria-hidden="true"><path d="${ICON[k]}" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
function dueNow(){if(!M)return[];return active(W.things).order.filter(o=>o.due<=today()).sort((a,b)=>a.due<b.due?-1:1)}
// The bar with the sections stays on the page, so its pill can slide.
const RAIL=['week','map','board','records','more'];let setRail=null,shownView='',shownSpot=0;
// The pages behind More carry their name and the way back.
const sub=(k,f)=>()=>`<div class="subhead"><button class="back" data-view="more" aria-label="Back to More"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M12.5 4l-6 6 6 6"/></svg></button><h1>${VIEWS[k]}</h1></div>${f()}`;
function draw(){
  prep();save();
  document.body.dataset.page=view;document.body.classList.toggle('touring',tour!==null);
  if(!setRail){$('rail').innerHTML=RAIL.map(k=>`<button data-view="${k}">${icon(k)}<span>${VIEWS[k]}</span></button>`).join('');setRail=glassTabs($('rail'),{pick:b=>b.click()})}
  const spot=RAIL.indexOf(RAIL.includes(view)?view:'more');for(const b of $('rail').querySelectorAll('button'))RAIL[spot]===b.dataset.view&&(b.dataset.view===view||INMORE.includes(view)||view==='quick'&&M)?b.setAttribute('aria-current','page'):b.removeAttribute('aria-current');setRail();document.body.classList.toggle('busy',!!run&&!run.done);
  $('space').innerHTML=Object.entries(NAMES).map(([k,v])=>`<option value="${k}" ${k===all.cur?'selected':''}>${v}</option>`).join('');
  $('today').textContent=(W.today?'Example day: '+day(today()):wday(today()));$('undo').hidden=!W.log.some(l=>l.was);
  const box=$('board'),x=box?.scrollLeft,y=box?.scrollTop,way=shownView&&shownView!==view?view==='map'&&!flat?0:Math.sign(spot-shownSpot)||1:null,bars=box&&way===null?glideBars(box):null,said0=$('say')?.querySelector('h1')?.textContent;if(way!==null&&!gate)goOut($('stage')||$('main'),{page:shownView,ms:130,ease:'ease-out',to:`translateX(${way*-36}px)`});
  $('main').innerHTML=!M&&!['data','log','more','quick'].includes(view)?empty():({week:vWeek,map:vMap,board:vBoard,more:vMore,records:vRecords,ideas:sub('ideas',vIdeas),data:sub('data',vData),log:sub('log',vLog),quick:vQuick})[view]();
  if($('board')&&x!==undefined){$('board').scrollLeft=x;$('board').scrollTop=y;bars?.($('board'))}if(view==='map'&&flat)lines();
  drawSide();if(view==='map'&&!flat)mount();drawTour();glideSwitches($('main'));
  if(way!==null)comeIn($('main'),way);else if(said0&&$('say')&&said0!==$('say').querySelector('h1')?.textContent)comeIn($('say'),0);shownView=view;shownSpot=spot;
}
const own=()=>`<details data-fold="own2" ${folds.own2?'open':''}><summary>Use your own words</summary><p class="small soft" style="padding-bottom:8px">What do you call each kind of thing? Type one word each, or leave it.</p><div class="f2" style="padding-bottom:12px">${[['job','What has to be ready'],['step','What someone does for it'],['crew','Who or what does it'],['supplier','Where things come from'],['order','Something on its way']].map(([k,t])=>`<label>${t}<input data-name="${k}" maxlength="24" placeholder="${(SETS[W.words]||SETS.any)[k]}" value="${esc(W.names?.[k]||'')}"></label>`).join('')}</div></details>`;
const empty=()=>W.things.job.length?`<div class="card pad" style="display:grid;gap:14px;max-width:620px"><h1>Everything is done</h1><p>All ${pl(W.things.step.length,lw('step'))} in this plan ${W.things.step.length===1?'is':'are'} finished.</p><div class="row"><button class="b go" data-view="quick">Add more to do</button><button class="b" data-view="log">See the history</button></div></div>`:vQuick();
const byHand=()=>`<div class="card pad" style="display:grid;gap:14px"><h3>Or put it in by hand</h3><p>You need to know three things: what has to be ready and when, the ${lws('step')} to get there, and who does each one.</p><label>What are you planning?<select id="words">${Object.entries(SETNAMES).map(([k,v])=>`<option value="${k}" ${W.words===k?'selected':''}>${v}</option>`).join('')}</select></label><label>Do weekends count?<select id="week"><option value="7">Yes, every day counts</option><option value="5" ${W.week===7?'':'selected'}>No, Monday to Friday</option></select></label>${own()}<div class="row"><button class="b" data-new="job">Add ${an(lw('job'))}</button><button class="b" data-view="data">Load Argus tables</button></div></div>`;
// The whole situation in one sentence and one line below it. Every page says it the same way.
const plain=t=>t.replace(/ \([A-Z]+-?\d+\)/g,'');
function say(){
  const t=R.total,b=base.total,n=M.data.things.job.length,J=lw('job'),e=W.ev;
  if(run&&!run.done)return['Looking for a way to catch up','Each line is a real check on this schedule.',''];
  if(!e&&done)return['Saved',done.todo.length?`The schedule is updated. ${pl(done.todo.length,'thing')} to do now.`:'The schedule is updated.','good'];
  if(!e&&overdue().length+missing().length){const n=overdue().length,m=missing().length;return[[n&&pl(n,lw('step')),m&&pl(m,lw('order'))].filter(Boolean).join(' and ')+' to check',`${n===1&&!m&&T[overdue()[0].job].promised>today()&&!T[overdue()[0].job].free?`It was planned for ${d(M0.planEnd[overdue()[0].id]-1)}, and ${T[overdue()[0].job].name} is due ${d(M0.toDay(T[overdue()[0].job].promised))}`:`${n+m===1?'It was':'They were'} planned to be ${m?n?'finished':'here':'done'} by now`}. Say if ${n+m===1?'it is':'they are'}, and the plan stays true.`,'warn']}
  if(!e)return[b.late?`${pl(b.late,J)} already planned late`:b.missed?`${pl(Object.keys(base.missed).length,lw('step'))} planned after its own date`:n===1?`Your ${J} is on time`:'Everything is on time',`${pl(n,J)}, ${pl(active(W.things).order.length,lw('order'))} on the way.${W.things.step.some(s=>s.done)?` ${W.things.step.filter(s=>s.done).length} of ${pl(W.things.step.length,lw('step'))} done.`:''}`,b.late||b.missed?'bad':'good'];
  if(W.fixes.length){const o=M.play(e,[]).total,save=o.fees-t.fees-R.cost;return[t.late?t.late===o.late?`Still ${pl(t.late,J)} late`:`${pl(t.late,J)} late, not ${o.late}`:`Every ${J} is on time again`,`${pl(W.fixes.length,'change')}. ${t.late&&o.lateDays>t.lateDays?`${pl(o.lateDays-t.lateDays,'late day')} fewer. `:''}${R.cost>0?`Costs ${usd(R.cost)}`:R.cost<0?`Saves ${usd(-R.cost)}`:'Costs nothing'}${save>0&&o.fees>t.fees?`, and you end up ${usd(save)} better off`:''}.`,t.late?'warn':'good']}
  const fresh=newly(R).length,old=t.late-fresh,miss=missedBy(R),slip=slipped(R).length;
  return[fresh?`${pl(fresh,J)} will be late`:miss.length?`${pl(miss.length,lw('step'))} will be late`:slip?(slip===1?`1 ${J} moves, but stays on time`:`${slip} ${plu(J)} move, but stay on time`):t.steps?`${pl(t.steps,lw('step'))} ${t.steps===1?'moves':'move'}, no date is missed`:t.late?'Nothing moves':'Nothing moves. You have time.',`${plain(evText())}.${miss.length?` ${missedText(miss)}.`:''}${old&&!run?.done?` ${pl(old,J)} ${old===1?'was':'were'} late already.`:''}${t.fees?` That is ${usd(t.fees)} in ${word.costs}.`:''}${run?.done&&t.late?takers()?' Swaps don’t help, but someone could take over a task.':` None of the moves I know helps. Save it, then change who does ${an(lw('step'))} or move the date.`:''}`,fresh||miss.length?'bad':'good'];
}
function banner(){const[h,p,c]=say();return`<div id="banner"><i class="dot ${c}"></i><div class="grow"><h1>${esc(h)}</h1><p class="soft">${esc(p)}</p></div>${acts()}</div>`}
// One main button at a time. The rest is quiet.
// Work that somebody else could take over, when nothing the search tried keeps the date.
const takers=()=>all.cur==='mine'&&!!W.ev&&!!run?.done&&R.total.late>0&&M.helpers(W.ev,W.fixes,R).length>0;
function acts(panel){
  const go=(d,t)=>`<button class="b go" ${d}>${t}</button>`,b=(d,t)=>`<button class="b" ${d}>${t}</button>`;let l=[];
  if(run&&!run.done)l=[b('data-do="skip"','Skip to the answer')];
  else if(!W.ev&&done)l=[go('data-open="what"','Show me what to do'),b('data-do="finished"','Done')];
  else if(!W.ev&&overdue().length+missing().length)l=[go('data-open="what"','Check them'),b('data-do="wrong"','What happened?')];
  else if(!W.ev)l=[go('data-do="wrong"','What happened?'),dueNow().length?b('data-open="what"',`${pl(dueNow().length,lw('order'))} to check`):view==='week'?'':b('data-open="what"','Today')];
  else{const ready=W.fixes.length||run?.done||R.total.lateDays+R.total.missed<=base.total.lateDays+base.total.missed;if(!panel&&takers())return`<div class="acts">${go('data-open="what"','See who could help')+b('data-do="commit"',W.fixes.length?'Save this plan':'Save it as it is')+b('data-do="drop"','Close')}</div>`;l=[ready?go('data-do="commit"',W.fixes.length?'Save this plan':'Save it as it is'):go('data-do="plan"','Find a way to catch up'),W.today||ready?'':b('data-do="commit"','Just save it'),panel?'':b('data-open="what"',W.fixes.length?'See the plan':'Details'),b('data-do="drop"','Close')]}
  return`<div class="acts">${l.join('')}</div>`;
}
const seg=(name,opts,cur)=>`<div class="seg" role="group">${Object.entries(opts).map(([k,v])=>`<button data-${name}="${k}" aria-pressed="${k===String(cur)}">${v}</button>`).join('')}</div>`;
// The week, day by day: who does what, what arrives, what has to be ready.
function weekDays(){
  const D=M.data.things,t0=Date.parse(today()),mon=t0+wk*7*864e5,out=[],short=s=>D.job.length===1||T[s.job].name===s.name?s.name:`${s.name}, ${T[s.job].name}`,tail=s=>D.job.length===1||T[s.job].name===s.name?0:T[s.job].name.length+2,person=s=>[R.given[s.id]||s.crew,...(s.with||[])].filter(c=>T[c]).map(c=>T[c].name).join(' and ');
  for(let i=0;i<7;i++){const date=new Date(mon+i*864e5).toISOString().slice(0,10),wd=new Date(mon+i*864e5).getUTCDay(),shut=W.week===5&&(wd===0||wd===6),n=shut?null:M.toDay(date),l=[];
    if(!shut){
      for(const s of D.step){const a=R.start[s.id],z=R.end[s.id];if(a===n||i===0&&a<n&&z>n)l.push({id:s.id,done:n<=M.toDay(today()),who:person(s),what:short(s),tail:tail(s),more:[z-n>1?`until ${d(z-1)}`:'',a!==M.planned[s.id]?`was ${d(M.planned[s.id])}`:'',a<n?'under way':''].filter(Boolean).join(', '),tone:R.jobs[s.job].late&&a!==M.planned[s.id]?'bad':''});else if(a<n&&z>n)l.push({id:s.id,who:person(s),what:`still on ${short(s)}`,more:'',soft:true,on:true})}
      l.sort((x,y)=>!!x.on-!!y.on||(x.who<y.who?-1:1));
      for(const o of D.order)if(R.lands[o.id]===n)l.unshift({id:o.id,who:'Arrives',what:o.name.startsWith('Order ')?o.id:o.name,more:`from ${T[o.supplier].name}`});
      for(const j of D.job)if(!j.free&&R.jobs[j.id].promised===n)l.push({id:j.id,who:'Due',what:j.name,...dueNote(j)});
      const off=[...D.crew.filter(c=>(c.off||[]).some(o=>o[0]<=date&&o[1]>=date)).map(c=>c.id),...(R.away&&n>=R.away[0]&&n<=R.away[1]?[W.ev.crew]:[])];for(const c of new Set(off))l.push({id:c,who:T[c].name,what:'away',soft:true});
    }
    out.push({date,shut,l})}
  return out;
}
const weekName=()=>wk===0?'The next 7 days':wk===-1?'The 7 days before':`${day(weekDays()[0].date)} to ${day(weekDays()[6].date)}`;
// A goal is not called on time while work that should be finished is not ticked off.
const dueNote=j=>{const r=R.jobs[j.id],n=overdue().filter(s=>s.job===j.id).length;return r.late?{more:`${pl(r.late,'day')} late`,tone:'bad'}:n?{more:`${pl(n,lw('step'))} not ticked off, so not sure yet`,tone:'warn'}:{more:'on time',tone:'good'}};
const openText=()=>{const l=overdue(),m=missing();return l.length+m.length?`Not ticked off yet:\n${[...l.map(s=>`- ${stepName(s.id)} (${T[s.crew].name}), planned for ${d(M.planEnd[s.id]-1)}`),...m.map(o=>`- ${orderName(o)}, due ${day(o.due)}`)].join('\n')}\n\n`:''};
// Would late goals be helped if the open work started as early as it can?
const gain=()=>{if(W.ev||done||W.today||!base||!(base.total.lateDays+base.total.missed))return null;const r=M0.play({},[{kind:'sooner'}]);return r&&r.total.lateDays<=base.total.lateDays&&r.total.lateDays+r.total.missed<base.total.lateDays+base.total.missed?r:null};
const soonerList=(r,m)=>{const l=m.data.things.step.filter(s=>r.start[s.id]<m.planned[s.id]).sort((a,b)=>r.start[a.id]-r.start[b.id]);return`<ul class="small rec">${l.slice(0,8).map(s=>`<li>${esc(stepName(s.id))}: ${d(m.planned[s.id])} → ${d(r.start[s.id])}</li>`).join('')}${l.length>8?`<li>and ${l.length-8} more</li>`:''}</ul>`};
const gainHtml=()=>{const g=gain();return g?`<div class="card pad noprint" style="display:grid;gap:10px"><p><b>Some ${plu(lw('step'))} could start sooner.</b> ${g.total.lateDays?`That takes ${pl(base.total.lateDays,'late day')} down to ${g.total.lateDays}.`:g.total.missed?'That helps.':`Then ${W.things.job.length===1?'it is':'everything is'} on time.`} <span class="soft">Check that none has a reason to wait.</span></p>${soonerList(g,M0)}<div><button class="b" data-do="sooner">Start them sooner</button></div></div>`:''};
// Why the date of a goal moved: one line for each saved change that moved it, in the order they were saved.
const recOf=id=>W.log.filter(l=>l.jobs?.[id]).reverse();
const recLine=(l,id)=>{const x=l.jobs[id];return`${day(l.on)}: ${l.say?`you wrote “${l.say}”. `:`${l.text.replace(/\.$/,'')}. `}${l.fix?.length?`Fix: ${l.fix.join('; ')}. `:''}${[x.fin?`Ticked off as finished.`:x.end[0]!==x.end[1]?`Expected finish: ${day(x.end[0])} → ${day(x.end[1])}.`:'',!x.fin&&x.due[0]!==x.due[1]?`Due date: ${x.due[0]?day(x.due[0]):'none'} → ${x.due[1]?day(x.due[1]):'none'}.`:''].filter(Boolean).join(' ')}`};
const recHead=id=>{const l=recOf(id),j=T[id],a=l[0].jobs[id].due[0],fin=l.findLast(x=>x.jobs[id].fin),r=R?.jobs[id];return`First due date: ${a?day(a):'none'}. ${!j.free&&j.promised!==a?`Due date now: ${day(j.promised)}. `:''}${fin&&!r?`Ticked off as finished ${day(fin.on)}.`:r?`Expected finish: ${d(r.finish)}.`:''}`};
const REC='From what was typed in here, in the order it was typed. Not proof.';
const recText=id=>`${T[id].name}: why the date moved\n${recHead(id)}\n\n${recOf(id).map(l=>`- ${recLine(l,id)}`).join('\n')}\n\n${REC}`;
const recHtml=id=>`<p>${esc(recHead(id))}</p><ul class="small rec">${recOf(id).map(l=>`<li>${esc(recLine(l,id))}</li>`).join('')}</ul><p class="small soft">${REC}</p><div class="noprint"><button class="b tiny" data-why="${esc(id)}">Copy this</button></div>`;
const weekText=()=>`${weekName()}\n${openText()&&'\n'+openText().trimEnd()+'\n'}`+weekDays().filter(x=>x.l.length).map(x=>`\n${wday(x.date)}\n`+x.l.map(e=>`- ${e.who}${e.soft&&!e.on?' is':':'} ${e.what}${e.more?` (${e.more})`:''}`).join('\n')).join('\n')+`\n\nAs of ${wday(today())}.`;
// True when my own work has something in it.
const W2=()=>!!all.spaces.mine?.things?.job.length;
// Beside the days: the check for a text before it goes out, and what has to be ready next.
function weekAside(){
  const l=M.data.things.job.filter(j=>!j.free&&R.jobs[j.id]).map(j=>[R.jobs[j.id],j]).sort((a,b)=>a[0].promised-b[0].promised);
  return`<aside class="desk noprint"><div class="card pad send"><div><b>Before you send a date</b><p class="small soft">Paste a message or a page. Lines that do not fit your plan come out.</p></div><button class="b" data-do="precheck">Check a message</button></div>${l.length?`<div class="card next"><h3>What has to be ready</h3><ul>${l.slice(0,9).map(([r,j])=>{const n=dueNote(j);return`<li><button data-sel="${esc(j.id)}"><i class="dot ${n.tone}"></i><span><b>${esc(j.name)}</b><span class="small ${n.tone==='good'?'soft':n.tone}">${n.tone==='good'&&r.promised>r.finish?`${pl(r.promised-r.finish,'day')} spare`:esc(n.more)}</span></span><time>${day(j.promised)}</time></button></li>`}).join('')}</ul>${l.length>9?`<button class="lnk small pad" data-view="records">All ${l.length}</button>`:''}</div>`:''}</aside>`;
}
function vWeek(){
  const[h,p,c]=say(),l=weekDays(),D=M.data.things,next=D.job.filter(j=>!j.free).map(j=>[R.jobs[j.id],j]).filter(x=>x[0].promised>=M.now).sort((a,b)=>a[0].promised-b[0].promised)[0],left=next&&Math.round((Date.parse(next[1].promised)-Date.parse(today()))/864e5),after=D.step.filter(s=>R.start[s.id]>M.toDay(l[6].date)).length;
  return`<div id="weektop"><div id="say"><i class="dot ${c}"></i><h1>${esc(h)}</h1><p>${esc(p)}</p>${next?`<p class="small soft">${esc(next[1].name)} is due ${left===0?'today':left===1?'tomorrow':`in ${left} days, ${day(next[1].promised)}`}.</p>`:''}</div>${acts()}</div>
  ${weekAside()}<div class="weekmain">${gainHtml()}<div class="week card"><div class="row whead"><h2 class="grow">${weekName()}</h2><button class="b tiny" data-wk="-1" aria-label="7 days back">‹</button>${wk?'<button class="b tiny" data-wk="0">Today</button>':''}<button class="b tiny" data-wk="1" aria-label="7 days on">›</button></div>
  ${l.map(x=>`<section class="wday${x.l.length?'':' none'}"><h3>${x.date===today()?'Today, ':''}${wday(x.date)}</h3>${x.l.length?`<ul>${x.l.map(e=>`<li class="${e.soft?'soft':''}"><button class="lnk" data-sel="${esc(e.id)}"><b>${esc(e.who)}</b> ${e.tail?`${esc(e.what.slice(0,-e.tail))}<span class="soft">${esc(e.what.slice(-e.tail))}</span>`:esc(e.what)}${e.more?`<span class="small ${e.tone||'soft'}">${esc(e.more)}</span>`:''}</button>${e.done&&T[e.id]&&kindOfId(e.id)==='step'&&!W.today&&!W.ev?`<button class="b tiny" data-done="${esc(e.id)}">Done</button>`:''}</li>`).join('')}</ul>`:`<p class="small soft">${x.shut?'Weekend':'Nothing planned'}</p>`}</section>`).join('')}
  ${after?`<p class="small soft pad">${pl(after,lw('step'))} ${after===1?'starts':'start'} later.</p>`:''}</div><div class="row noprint"><button class="b" data-do="weekcopy">Copy as a message</button><button class="b" data-do="weekprint">Print</button><button class="b" data-view="quick">Add more</button></div></div>`;
}
function vBoard(){
  const D=M.data.things,ps=D.step.map(s=>M.planned[s.id]),lo=Math.max(Math.min(0,...ps),-10),hi=Math.max(...D.job.map(j=>Math.max(R.jobs[j.id].finish,R.jobs[j.id].promised)),lo+24)+3,w=hi-lo,lab=innerWidth<820?116:168;
  const X=n=>`calc(var(--dw)*${n-lo})`,span=(a,b)=>`left:${X(Math.max(a,lo))};width:calc(var(--dw)*${b-Math.max(a,lo)} - 2px)`;
  const WK=W.week===7?7:5;let head='';for(let n=lo;n<hi;n++){const t=iso(n);head+=`<i style="left:${X(n)}">${+t.slice(8)}</i>`;if(((n%WK)+WK)%WK===0)head+=`<em style="left:${X(n)}">${fmt(t,{month:'short'})}</em>`}
  const now=`<div class="now" style="left:${X(M.now)}"></div>`;
  const blk=s=>{if(R.end[s.id]<=lo)return'';const mv=moved(s.id),l=R.jobs[s.job].late&&R.jobs[s.job].slip>0,t=by==='job'?s.name:T[s.job].name;
    return(mv&&M.planEnd[s.id]>lo?`<div class="ghost" style="${span(M.planned[s.id],M.planEnd[s.id])}"></div>`:'')+`<button class="blk ${mv?(l?'late':'mv'):''} ${R.end[s.id]<=M.now&&W.today?'done':''} ${sel===s.id?'on':''} ${chain.has(s.id)?'chain':''}" data-sel="${esc(s.id)}" style="${span(R.start[s.id],R.end[s.id])}" title="${esc(`${s.name}, ${T[s.job].name}. ${T[s.crew].name}. ${d(R.start[s.id])} to ${d(R.end[s.id]-1)}`)}">${esc(t)}</button>`};
  const at={};for(const o of D.order){const n=R.lands[o.id];if(n>=lo)(at[n]??=[]).push(o)}
  const high=Math.max(1,...Object.values(at).map(l=>l.length));
  const drops=Object.entries(at).map(([n,l])=>l.map((o,i)=>`<button class="drop ${W.ev?.orders?.includes(o.id)||W.fixes.some(f=>f.order===o.id)?'mv':''} ${sel===o.id?'on':''}" data-sel="${esc(o.id)}" style="left:calc(var(--dw)*${n-lo} + 2px);top:${4+i*23}px" title="${esc(orderName(o)+' from '+T[o.supplier].name+', '+d(+n))}">${esc(T[o.supplier].name.split(/\s+/).map(x=>x[0]).join('').slice(0,2).toUpperCase())}</button>`).join('')).join('');
  const rows=(by==='job'?D.job:D.crew.filter(c=>M.lineUp[c.id])).map(x=>{const l=by==='job'?M.stepsOf[x.id]:M.lineUp[x.id],r=by==='job'&&R.jobs[x.id];
    const note=r?(r.late?`<span class="bad">${pl(r.late,'day')} late</span>`:r.free?'<span>no due date</span>':`<span>${r.promised-r.finish?pl(r.promised-r.finish,'day')+' spare':'just in time'}</span>`):W.ev?.crew===x.id?`<span class="bad">${word.away} ${pl(W.ev.days,'day')}</span>`:`<span>${pl(l.filter(s=>R.end[s]>M.now).length,lw('step'))} to go</span>`;
    return`<div class="line"><button data-sel="${esc(x.id)}" aria-pressed="${sel===x.id}">${esc(x.name)}${note}</button><div class="lane" style="width:calc(var(--dw)*${w})">${now}${l.map(s=>blk(T[s])).join('')}${r&&!r.free&&r.promised>=lo?`<div class="flag" title="Promised ${d(r.promised)}" style="left:${X(r.promised+1)}"></div>`:''}</div></div>`}).join('');
  return banner()+`<div class="row tools"><div class="row grow">${seg('by',{job:'By '+lw('job'),crew:'By '+lw('crew')},by)}${seg('zoom',{18:'Month',30:'Weeks',56:'Days'},zoom)}</div><button class="b" data-new="job">Add ${lw('job')}</button><button class="b" data-new="order">Add ${lw('order')}</button></div>
  <div id="board" class="card" style="--dw:${zoom}px;--wk:${WK};--lab:${lab}px"><div class="grid"><div class="line head"><b></b><div class="lane" style="width:calc(var(--dw)*${w})">${zoom<24?head.replace(/<i.*?<\/i>/g,''):head}</div></div>${D.order.length?`<div class="line"><b>${plu(word.order)}<br><span class="soft small" style="font-weight:400">by ${lw('supplier')}</span></b><div class="lane" style="width:calc(var(--dw)*${w});min-height:${high*23+6}px">${now}${drops}</div></div>`:''}${rows}</div></div>
  <p class="key"><span><i style="background:var(--step)"></i>On plan</span><span><i style="background:var(--warn)"></i>Moved, still on time</span><span><i style="background:var(--bad)"></i>Moved, misses its date</span><span><i style="border:1px dashed var(--soft)"></i>Where it was</span>${by==='job'?'<span>Flag: promised date</span>':''}</p>`;
}
function vMore(){const row=(d,i,t,p)=>`<button ${d}>${icon(i)}<span><b>${t}</b><br><span class="soft">${p}</span></span></button>`;return`<div class="more"><h1>More</h1>${M?row('data-do="precheck"','check','Check a message','See which dates in a text do not fit your plan'):''}${row('data-do="help"','help','How it works','A one minute tour, and what the colours mean')}${all.cur==='mine'?M?row('data-view="quick"','own','Add a list','Type or paste more to do, or open a file'):'':row('data-do="mine"','own','Use my own work','Type it, paste it, or open an Excel file')}${row('data-do="gate"','eye','The eye','Go back to the opening screen')}${INMORE.map(k=>row(`data-view="${k}"`,k,VIEWS[k],{ideas:'Keep several plans and pick the best one',data:'Send your plan to another device, save a copy, or load tables',log:'See every change and go back'}[k])).join('')}<p class="soft small">${keep?'Saved in this browser. Nothing is sent anywhere.':'This browser does not let the page save. Download your files before you close it.'}</p></div>`}
const stage=createStage(id=>{if(tour!==null)return;sel=id;tab='item';open=true;draw()});
const trail=()=>run&&!run.done?`<ol class="trail">${run.steps.slice(Math.max(0,run.n-3),run.n).map((s,i,l)=>`<li class="${i===l.length-1?'at':''}"><b>${esc(s.t)}</b><span>${esc(plain(s.more).replace(/\b[A-Z]{1,4}-\d+ (?=[A-Z])/g,''))}</span></li>`).join('')}</ol>`:'';
function vMap(){
  const bar=`<div class="mapbar">${flat?'':'<button class="b" data-cam="in" aria-label="Closer">+</button><button class="b" data-cam="out" aria-label="Farther">−</button><button class="b" data-cam="reset">Reset</button>'}<button class="b" data-flat="${!flat}">${flat?'Back to 3D':'Flat'}</button></div>`;
  if(flat)return vGraph(bar.replace('mapbar','row'));
  const[h,p,c]=say(),at=trail();
  return`<div id="stage"><div id="hero"><div id="say"><i class="dot ${c}"></i><h1>${esc(h)}</h1><p>${esc(p)}</p>${innerWidth>820?'':at}</div>${acts()}${innerWidth>820?at:''}</div>${bar}<p class="key"><span><i class="k0"></i>On time</span><span><i class="k1"></i>Moved, still on time</span><span><i class="k2"></i>Late</span></p></div>`;
}
// What the 3D map shows, from the same numbers as the board.
// The map draws in the space the words leave free.
function pads(){const b=$('stage').getBoundingClientRect(),w=$('say').getBoundingClientRect(),a=$('hero').querySelector('.acts').getBoundingClientRect(),c=$('tour').getBoundingClientRect();if(innerWidth>820)return{l:Math.min(380,b.width*.3),r:open?500:130,t:10,b:20,edge:open?404:3};return{l:0,r:0,t:w.bottom-b.top,b:tour!==null?b.bottom-Math.min(b.bottom,c.top||b.bottom):b.bottom-a.top+26}}
// The words and buttons that lie over the map. Name tags keep clear of them.
function covers(){const b=$('stage').getBoundingClientRect();return[$('top'),$('say'),$('hero').querySelector('.acts'),$('stage').querySelector('.mapbar'),tour!==null&&$('tour')].filter(Boolean).map(e=>e.getBoundingClientRect()).filter(r=>r.width&&r.height).map(r=>[r.left-b.left,r.top-b.top,r.right-b.left,r.bottom-b.top])}
// Measures the page as it is when it stands still, also while it is still moving in.
const steady=f=>{const l=$('main').getAnimations?.({subtree:true}).filter(a=>a.id==='in').map(a=>[a,a.currentTime])||[];for(const[a]of l)a.currentTime=1e6;try{return f()}finally{for(const[a,t]of l)a.currentTime=t}};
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
  box.prepend(stage.el);stage.give({wave:W.ev?JSON.stringify([W.ev.orders||W.ev.crew||W.ev.step,tour]):'',quiet:innerWidth<=820,...steady(()=>({pad:pads(),cover:covers()})),names:{supplier:[plu(word.supplier),word.subs[0]],crew:[plu(word.crew),word.subs[1]],job:[plu(word.job),word.subs[2]]},nodes,links:[...links.values()],items,sel:T[sel]&&kindOfId(sel)==='step'?T[sel].job:sel,focus:run&&!run.done?run.steps[run.n-1]?.focus:null});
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
  job:()=>[[word.job,word.who,'Finishes','Promised','Spare','Cost per late day'],j=>{const r=R.jobs[j.id];if(!r)return[j.name,j.customer,'Done',day(j.promised),'',''];return[j.name,j.customer,d(r.finish),j.free?'no due date':day(j.promised),j.free?'':r.late?`!${pl(r.late,'day')} late`:pl(r.promised-r.finish,'day'),j.fee?usd(j.fee):'']}],
  step:()=>[[word.step,word.job,word.crew,'Starts','Ends','Days','Waits for'],s=>s.done?[s.name,T[s.job].name,T[s.crew].name,'Done','','','']:[s.name,T[s.job].name,T[s.crew].name,d(R.start[s.id]),d(R.end[s.id]-1),R.end[s.id]-R.start[s.id],(s.after||[]).filter(w=>T[w]).map(stepName).join('; ')]],
  order:()=>[[word.order,'What it is',word.supplier,'Needed for','Due','Cost','Status'],o=>[o.id,o.name.startsWith('Order ')?'':o.name,T[o.supplier].name,T[o.step]?stepName(o.step):'',o.arrived||T[o.step]?.done?day(o.due):d(R.lands[o.id]),Number.isFinite(o.cost)?usd(o.cost):'',o.arrived?'Arrived':W.ev?.orders?.includes(o.id)?'!Late in this problem':o.due<today()?'!Overdue':o.due===today()?'Due today':'On the way']],
  supplier:()=>[[word.supplier,'Sells','Lead time','Price against usual',plu(word.order)+' on the way'],s=>[s.name,s.sells,Number.isFinite(s.lead)?pl(s.lead,unit()):'',Number.isFinite(s.price)?s.price+'x':'',(M.ships[s.id]||[]).length]],
  crew:()=>[[word.crew,word.step+'s to go',cap(plu(unit()))+' to go',cap(word.extra)+' cost a day'],c=>{const l=(M.lineUp[c.id]||[]).filter(s=>R.end[s]>M.now);return[c.name,l.length,l.reduce((n,s)=>n+R.end[s]-Math.max(R.start[s],M.now),0),Number.isFinite(c.standin)?usd(c.standin):'']}]};
const rowsAll=k=>{const f=COLS[k]()[1];return W.things[k].map(x=>[x.id,f(x)])};
function rowsOf(k){const[h,f]=COLS[k](),l=W.things[k].map(x=>[x.id,f(x)]);if(k==='step')l.sort((a,b)=>(R.start[a[0]]??1e9)-(R.start[b[0]]??1e9));if(k==='order')l.sort((a,b)=>!!T[a[0]].arrived-!!T[b[0]].arrived||(T[a[0]].due<T[b[0]].due?-1:1));return[h,filter?l.filter(([,c])=>c.join(' ').toLowerCase().includes(filter.toLowerCase())):l]}
const tbody=l=>l.map(([id,c])=>`<tr data-sel="${esc(id)}" aria-selected="${sel===id}">${c.map((x,i)=>{x=String(x??'');const bad=x[0]==='!';return`<td>${i?bad?`<span class="bad">${esc(x.slice(1))}</span>`:esc(x):`<button class="lnk" data-sel="${esc(id)}">${esc(x)}</button>`}</td>`}).join('')}</tr>`).join('');
// A column with nothing in it is left out.
const used=(h,l)=>h.map((_,i)=>i<1||l.some(([,c])=>String(c[i]??'')!==''));
function vRecords(){
  let[h,l]=rowsOf(kind);const keep=used(h,rowsAll(kind)),cut=x=>x.filter((_,i)=>keep[i]);h=cut(h);l=l.map(([id,c])=>[id,cut(c)]);
  return`<div class="row">${seg('kind',Object.fromEntries(Object.keys(KIND).map(k=>[k,`${plu(kindWord(k))} ${W.things[k].length}`])),kind)}</div><div class="row"><input id="filter" type="search" class="grow" style="max-width:320px" placeholder="Filter this table" aria-label="Filter this table" value="${esc(filter)}"><span class="grow hideS"></span><button class="b go" data-new="${kind==='step'?'job':kind}">Add ${kindWord(kind==='step'?'job':kind).toLowerCase()}</button></div>${W.ev?`<p class="small soft">Dates include the problem you have open.</p>`:''}<div class="card scroll"><table><thead><tr>${h.map(x=>`<th>${esc(x)}</th>`).join('')}</tr></thead><tbody id="rows">${tbody(l)}</tbody></table></div>`;
}
function vIdeas(){
  const ids=new Set(Object.values(active(W.things)).flat().map(x=>x.id)),run=i=>{const p=i.ev,refs=[...(p.orders||[p.crew||p.step]),...i.fixes.flatMap(f=>[f.order,f.supplier,f.step,f.before])];return refs.every(x=>!x||ids.has(x))?M0.play(p,i.fixes):null};
  const l=W.ideas.map((i,n)=>[i,run(i),n]),fees=W.things.job.some(j=>j.fee);
  return banner()+`${!l.length?`<div class="card pad"><h3>Saved plans</h3><p class="soft">None yet. Open a problem, then press <b>Keep to compare</b>. Try other fixes and keep those too.</p></div>`:`<div class="card scroll"><table><thead><tr><th>Saved plan</th><th>Late ${lws('job')}</th><th>Late days</th><th>Fees</th><th>Fixes cost</th><th>Total money</th><th></th></tr></thead><tbody>${l.map(([i,r,n])=>`<tr><td><b>${esc(i.name)}</b><br><span class="small soft">${i.fixes.length===1?'1 fix':i.fixes.length+' fixes'}</span></td>${r?[r.total.late,r.total.lateDays,usd(r.total.fees),usd(r.cost),usd(r.total.fees+r.cost)].map(x=>`<td>${x}</td>`).join(''):'<td colspan="5">The schedule changed, so this one no longer fits.</td>'}<td class="row">${r?`<button class="b tiny" data-idea="${n}">Open</button>`:''}<button class="b tiny" data-noidea="${n}">Delete</button></td></tr>`).join('')}</tbody></table></div>`}`+
  `<div class="card"><h3 class="pad" style="margin:0">What would hurt most</h3><p class="pad small soft" style="padding-top:0">Every open ${lw('order')} and every ${lw('crew')}, five ${plu(unit())} late or ${word.away}, one at a time.</p><div class="scroll"><table><thead><tr><th>If this happens</th><th>${plu(word.job)} that move</th><th>Late days added</th>${fees?'<th>Fees added</th>':''}</tr></thead><tbody>${weakList().slice(0,12).map(w=>`<tr data-try="${esc(JSON.stringify(w.problem))}"><td><button class="lnk" data-try="${esc(JSON.stringify(w.problem))}">${esc(evText(w.problem))}</button></td><td>${w.total.moved}</td><td>${w.added.lateDays}</td>${fees?`<td>${usd(w.added.fees)}</td>`:''}</tr>`).join('')}</tbody></table></div></div>`;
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
  <div class="card pad"><h3>Keep it safe, and use it elsewhere</h3><p class="small soft" style="margin-bottom:8px">Your plan is only in this browser, and a browser can clear it. The link holds the whole plan, so anyone you send it to can read it. It is a copy: later changes are not sent along.</p><div class="row"><button class="b go" data-do="link">Copy a link to this plan</button><button class="b" data-do="copyfile">Save a copy</button><button class="b" data-do="calendar">Calendar file</button></div></div>
  <div class="card pad"><h3>Tables for Excel</h3><p class="small soft" style="margin-bottom:8px">CSV files that open in Excel. You can load them back here.</p><div class="row">${Object.keys(TABLES).map(k=>`<button class="b" data-out="${k}">${plu(kindWord(LABEL[k]))}</button>`).join('')}</div></div>`:''}
  <div class="card pad" style="display:grid;gap:12px"><div><h3>Load Argus tables into My own work</h3><p class="small soft">For the five tables above, with deliveries and prices. A plain list or your own spreadsheet is easier under <button class="lnk" data-do="addlist">Add a list</button>. This replaces what is in My own work. Undo brings it back.</p></div>
  <div class="f2"><label>CSV files<input type="file" id="files" accept=".csv,.tsv,.txt,text/csv" multiple></label><label>Dates like 1/12/2027 are<select id="dates"><option value="">Choose if you use them</option><option value="mdy">Month first</option><option value="dmy">Day first</option></select></label><label>What are you planning?<select id="rawwords">${Object.entries(SETNAMES).map(([k,v])=>`<option value="${k}" ${(all.spaces.mine?.words||'any')===k?'selected':''}>${v}</option>`).join('')}</select></label><label>Do weekends count?<select id="rawweek"><option value="7">Yes, every day counts</option><option value="5" ${all.spaces.mine&&all.spaces.mine.week!==7?'selected':''}>No, Monday to Friday</option></select></label></div><p id="filesaid" class="small" role="status"></p>
  <div class="f2">${Object.keys(TABLES).map(k=>`<label>${plu(kindWord(LABEL[k]))} <span class="soft" style="font-weight:400">${HINT[k]}</span><textarea id="t-${k}" data-raw="${k}" spellcheck="false" placeholder="${esc(TABLES[k].need.join(', '))}">${esc((all.spaces.mine?.raw||{})[k]||'')}</textarea></label>`).join('')}</div>
  <div class="row"><button class="b go" data-do="load">Check and load</button><button class="b" data-do="heads">Put in the headings</button><button class="b" data-do="clearraw">Clear these boxes</button></div><div id="result" role="status">${result}</div></div>
  ${M?`<div class="card pad"><h3>Words</h3>${own()}</div>`:''}
  <div class="card pad"><h3>Start over</h3><p class="small soft" style="margin-bottom:8px">${all.cur==='mine'?'Removes your work and its history from this browser. This cannot be undone.':'Puts this example back the way it was.'}</p><button class="b" data-do="reset">${all.cur==='mine'?'Delete my work':'Reset this example'}</button></div>`;
}
function vLog(){const js=W.things.job.filter(j=>recOf(j.id).length);return`${js.length?`<div class="card pad"><h3>Why the dates moved</h3>${js.map((j,i)=>`<details ${i?'':'open'}><summary>${esc(j.name)}</summary><div class="in">${recHtml(j.id)}</div></details>`).join('')}</div>`:''}<div class="card pad log"><h3>What changed in this schedule</h3><ul class="list">${W.log.map((l,i)=>`<li><div><b>${esc(l.text)}</b><br><span class="small soft">${esc(l.at)}</span>${l.more?.length?`<ul class="small" style="margin-top:4px">${l.more.map(m=>`<li>${esc(m)}</li>`).join('')}</ul>`:''}</div>${l.was?`<div class="row">${l.plan?`<button class="b tiny" data-notes="${i}">Check my notes</button>`:''}<button class="b tiny" data-back="${i}">Go back to before this</button></div>`:''}</li>`).join('')||'<li><span class="soft">Nothing yet. Every change you save is listed here, and you can go back.</span></li>'}</ul></div><p class="small soft">Up to the last 20 changes can be undone.</p>`}

function drawSide(){
  if(!M){$('side').hidden=true;document.body.classList.remove('open');return}
  if(run&&(!W.ev||run.of!==W.ev))run=null;
  if(!open&&!$('side').hidden)goOut($('side'),{z:11,to:innerWidth>820?'translateX(40px)':'translateY(60%)',ms:260});$('side').hidden=!open;document.body.classList.toggle('open',open);if(!open)return;
  $('tabs').innerHTML=(tab==='item'?`<button class="lnk" data-open="what">${W.ev?'Back to the problem':'Back to today'}</button>`:`<b>${W.ev?'The problem':done?'To do now':'Today'}</b>`)+'<button class="x" data-do="shut" aria-label="Close this panel">✕</button>';
  $('body').innerHTML=tab==='item'?sItem():W.ev?sWhat():done?sDone():sToday();
  $('foot').hidden=!(tab==='what'&&W.ev);if(!$('foot').hidden)$('foot').innerHTML=acts(true);
}
// Telling it what went wrong: what kind, which one, how long.
let bad={k:'',id:'',days:5,from:''};
// One sentence about what happened. It says back what it understood, and nothing changes before a tap.
let said={text:'',path:[],rest:''},sayT;
const sayHint=()=>{const D=M.data.things,c=D.crew.find(c=>!['Me','Nobody yet','Everyone','Waiting'].includes(c.name)&&M.lineUp[c.id]),o=D.order.find(o=>!M.locked[o.step]);return`${c&&all.cur!=='factory'?`${c.name} is ${all.cur==='mine'?'sick':'away'} until Thursday`:`${D.step.find(s=>base.end[s.id]>M.now)?.name||'The first task'} takes 2 days longer`}${o?`, or: the ${o.name.toLowerCase()} comes a week late`:''}`};
const sayRead=()=>{let a=readSay(said.text,{things:active(W.things),today:today(),week:W.week,dates:/^en-US|^en$/.test(navigator.language||'en-US')?'mdy':'dmy',end:id=>iso(M0.planEnd[id]-1)});const rest=a.rest;for(const i of said.path)a=a.options?.[i]?.[1]||a;return{...a,rest}};
function sayHtml(){
  if(!said.text.trim())return'';const a=sayRead(),more=a.rest?`<p class="small soft">One thing at a time. Next you can say: “${esc(a.rest)}”</p>`:'',go=(t,x='')=>`<button type="button" class="b go mid" data-do="sayok">${t}</button>${x}`,extra=(a.maybe?'<p class="warn small">You are not sure yet. This only shows what would happen. Save it when you know.</p>':'')+(a.unused?`<p class="warn small">I did not use: ${a.unused.map(esc).join(', ')}</p>`:''),line=t=>`<p class="heard"><span class="small soft">I understood</span><b>${esc(cap(t))}.</b></p>${extra}`;
  if(a.ask)return`<p><b>${esc(a.ask)}</b></p>${extra}<div class="opts">${a.options.map(([l],i)=>`<button type="button" class="b" data-pick="${i}">${esc(l)}</button>`).join('')}</div>${more}`;
  if(a.no!==undefined)return a.no?`<p class="warn">${esc(a.no)}</p><p class="small soft">Say it with the name of a person, a ${lw('step')} or a ${lw('order')} in your plan. Nothing has changed.</p>`:'';
  if(a.link)return`<p>${esc(a.note)}</p><button type="button" class="b go mid" data-do="sayok">Open it</button>`;
  if(a.event){const m=mapFor(a.event).play(a.event),t=m&&newly(m).length,miss=m?missedBy(m):[],n=m?.total.steps,e=a.event,swap=!m?'':e.orders?`. ${day(T[e.orders[0]].due)} → ${d(m.lands[e.orders[0]])}`:e.step&&e.later?`. ${d(M0.planned[e.step])} → ${d(m.start[e.step])}`:e.step?`. Planned to end ${d(M0.planEnd[e.step]-1)}, now ${d(m.end[e.step]-1)}`:'',x=e.crew?`. ${T[e.crew].name==='Me'?'You are':T[e.crew].name+' is'} back ${d(M0.toDay(e.from&&e.from>today()?e.from:today())+e.days)}`:'';return line(evText(e)+x+swap)+`<p class="${t||miss.length?'bad':'soft'}">${n?`${pl(n,lw('step'))} ${n===1?'moves':'move'}${t?`, and ${pl(t,lw('job'))} will be late`:miss.length?'':'. No date is missed'}.${miss.length?` ${esc(missedText(miss))}.`:''}`:'Nothing moves.'}</p>`+go('Show me what happens')+more}
  if(a.done){const b=before(a.done);return line(`${stepName(a.done)} is done`)+(b.length?`<p class="warn small">${b.length===1?'This comes':'These come'} before it and ${b.length===1?'is':'are'} still open: ${b.map(s=>esc(T[s].name)).join(', ')}.</p><button type="button" class="b go mid" data-do="sayall">${b.length===1?'That is done too':'They are done too'}</button><button type="button" class="b mid" data-do="sayok">Tick only ${esc(T[a.done].name)}</button>`:go('Tick it off'))+more}
  if(a.got)return line(`${orderName(T[a.got[0]])} is here`)+go('Tick it off')+more;
  if(a.ordered)return line(`${orderName(T[a.ordered[0][0]])} comes ${day(a.ordered[1])}, earlier than ${day(T[a.ordered[0][0]].due)}`)+go('Save the new day')+more;
  if(a.promised)return line(a.day?`${stepName(a.day)} is now on ${day(a.promised[1])}, not ${day(T[a.day].start)}${a.keep?'':`. ${T[a.promised[0]].name} is due that day too`}`:`${T[a.promised[0]].name} has to be ready by ${day(a.promised[1])}, not ${day(T[a.promised[0]].promised)}`)+(a.also?`<p>${a.also.every(s=>T[s].start===T[a.day].start)?'On the same day':'These have a set day too'}: ${a.also.slice(0,8).map(s=>`${esc(T[s].name)}, ${day(T[s].start)}`).join('; ')}${a.also.length>8?` and ${a.also.length-8} more`:''}.</p><button type="button" class="b go mid" data-do="sayall">Move them along</button><button type="button" class="b mid" data-do="sayok">Change only ${esc(T[a.day].name)}</button>`:go('Change it'))+more;
  if(a.give)return line(`${T[a.give[1]].name==='Me'?'You do':T[a.give[1]].name+' does'} ${stepName(a.give[0])}, not ${T[T[a.give[0]].crew].name==='Me'?'you':T[T[a.give[0]].crew].name}`)+go('Change it')+more;
  return'';
}
// Puts it into the plan. A delay is only shown first. Everything else is saved, and Undo takes it back.
// Open tasks that have to be finished before this one.
const before=id=>{const o=new Set(),go=i=>{for(const w of T[i]?.after||[])if(T[w]&&!T[w].done&&!o.has(w)){o.add(w);go(w)}const l=M0.stepsOf[T[i]?.job]||[];if(!T[T[i]?.job]?.any)for(const w of l.slice(0,Math.max(0,l.indexOf(i))))o.add(w)};go(id);return[...o]};
function sayDo(all){
  const a=sayRead(),th=clone(W.things),keep=a.rest||'',quote=(keep&&said.text.endsWith(keep)?said.text.slice(0,-keep.length):said.text).trim().replace(/[.,;\s]+$/,'').slice(0,200);$('dlg').close();said={text:keep,path:[],rest:''};
  const save=(t,x,msg)=>{const f=repair(x);change(t,f||x,undefined,{say:quote});W.ev=null;W.fixes=[];done=null;draw();toast(msg,true)};
  if(a.event)return attempt({...a.event,say:quote});if(a.link){sel=a.link;tab='item';open=true;return draw()}
  if(a.done){const n=stepName(a.done);for(const s of all===true?[a.done,...before(a.done)]:[a.done])th.step.find(x=>x.id===s).done=true;return save(`${n}: done`,th,`${T[a.done].name}: done.`)}
  if(a.got){for(const o of th.order)if(a.got.includes(o.id))o.arrived=true;return save(`${T[a.got[0]].name} arrived`,th,`${T[a.got[0]].name} is ticked off.`)}
  if(a.ordered){for(const o of th.order)if(a.ordered[0].includes(o.id))o.due=a.ordered[1];return save(`${T[a.ordered[0][0]].name} comes ${day(a.ordered[1])}`,th,'Saved.')}
  if(a.promised){const[j,v]=a.promised,x=th.job.find(o=>o.id===j);if(a.day){const s0=th.step.find(s=>s.id===a.day),by=Date.parse(v)-Date.parse(s0.start);s0.start=v;if(a.keep){const f=repair(th),s=f?.step.find(s=>s.id===a.day);if(!s||s.start!==v){draw();return toast(`${s0.name} can’t be on ${day(v)}: something before it is not done by then. Nothing was changed.`)}}if(all===true)for(const s of th.step)if(a.also?.includes(s.id)){let t=new Date(Date.parse(s.start)+by).toISOString().slice(0,10);if(t<today())t=today();const j2=th.job.find(o=>o.id===s.job);if(j2.id!==j&&!j2.free&&j2.promised===s.start&&!th.step.some(o=>o.job===j2.id&&o.start>s.start))j2.promised=t;s.start=t}}if(!a.keep){x.promised=v;delete x.free}return save(`${T[a.day||j].name} is now ${a.day?'on':'due'} ${day(v)}${a.day&&!a.keep?`, and ${T[j].name} is due then`:''}`,th,'Saved.')}
  if(a.give){const[s,c]=a.give,x=th.step.find(o=>o.id===s);x.crew=c;if(x.with)x.with=x.with.filter(y=>y!==c);return save(`${T[c].name} takes over ${stepName(s)}`,th,'Saved.')}
}
function wrong(){
  const D=M.data.things,L={order:()=>D.order.filter(o=>!M.locked[o.step]).sort((a,b)=>a.due<b.due?-1:1).map(o=>[o.id,`${plain(orderName(o))}, from ${T[o.supplier].name}, due ${day(o.due)}`]),crew:()=>D.crew.filter(c=>(M.lineUp[c.id]||[]).some(s=>base.end[s]>M.now)).map(c=>[c.id,c.name]),step:()=>D.step.filter(s=>!W.today||base.end[s.id]>M.now).sort((a,b)=>M.planned[a.id]-M.planned[b.id]).map(s=>[s.id,`${s.name}, for ${T[s.job].name}`])},A=[['order',`${cap(an(lw('order')))} is late`],['crew',`${cap(an(lw('crew')))} is ${word.away}`],['step',`${cap(an(lw('step')))} takes longer`]],l=bad.k?L[bad.k]():[];
  if(!l.some(x=>x[0]===bad.id))bad.id=l[0]?.[0]||'';
  $('dlg').innerHTML=`<form method="dialog" class="ask"><h2>What happened?</h2><label class="sayl">Say it in one sentence<textarea id="sayit" rows="2" maxlength="300" placeholder="${esc(sayHint())}">${esc(said.text)}</textarea></label><div id="sayout" aria-live="polite">${sayHtml()}</div><details class="byform" ${bad.k?'open':''}><summary>Or pick it from a list</summary><div class="asks">${A.map(([k,t])=>`<button type="button" data-ask="${k}" aria-pressed="${bad.k===k}">${icon(k)}${t}</button>`).join('')}</div>${bad.k?l.length?`<label>Which one?<select id="askwhat">${l.map(([id,n])=>`<option value="${esc(id)}" ${id===bad.id?'selected':''}>${esc(n)}</option>`).join('')}</select></label><div><p class="lab" id="hl">How many ${plu(unit())}?</p><div class="days" role="group" aria-labelledby="hl">${[1,2,3,5,10,15].map(n=>`<button type="button" data-days="${n}" aria-pressed="${bad.days===n}">${n}</button>`).join('')}</div></div>${bad.k==='crew'?`<label>From<input type="date" id="askfrom" min="${today()}" value="${bad.from||today()}"></label>`:''}`:'<p class="soft">Nothing here to choose from.</p>':''}${bad.k?`<button type="button" class="b go mid" data-do="ask" ${bad.id?'':'disabled'}>Show me what happens</button>`:''}</details><div class="row"><button class="b">Cancel</button></div></form>`;
  if(!$('dlg').open)$('dlg').showModal();
}
// The overview. It opens by itself the first time, and from the question mark after that.
let tour=null,tourBack=null,first=false,wipe=false;
function help(){
  $('dlg').innerHTML=`<form method="dialog" class="help"><p class="eye">${MARK}</p><h2>One thing goes wrong.<br>See everything it touches.</h2><p>The fabric comes late, so the dress is late. The seamstress is busy, so the suits are late too. ${NAME} follows that chain, for any plan with a date.</p><ol class="three"><li><b>Say what went wrong</b><span>Something comes late, someone is away, or a task takes longer.</span></li><li><b>See what it hits</b><span>You see everything that will be late.</span></li><li><b>Get a plan</b><span>It tries the possible fixes and shows the best it found.</span></li><li><b>Check what you send</b><span>Paste a message. It shows the dates that do not fit your plan.</span></li></ol><p class="key"><span><i class="k0"></i>On time</span><span><i class="k1"></i>Moved, still on time</span><span><i class="k2"></i>Late</span></p><div class="row"><button type="button" class="b go grow mid" data-do="tour">Show me, in 4 steps</button><button class="b">${first?'Skip':'Close'}</button></div><div><button type="button" class="b mid" style="width:100%" data-do="mine">Make my own plan</button></div><p class="small soft">The schedule follows fixed rules. A small model${MODEL&&` named ${MODEL}`} helps read your notes. Both run in your browser, and your own work stays there. The examples are made up.</p></form>`;
  $('dlg').showModal();
}
// The opening screen: the eye opens, and going in flies through it to the map. The first time it waits for a choice. After that it
// passes by itself, once for each time the page is opened, and any tap skips it.
let gate=null;
// Around the eye: what the example is made of. Each point tells its part of the story and the delay moves on to the next one.
const GATE=[['Shops','A shop sends the fabric 5 days late.',-2.72,'#ff4254'],['People','So the seamstress starts late, and everything after it moves.',-1.57,'#f5b942'],['Parts','So 7 parts of the wedding miss their date.',-.42,'#ff4254']],onRing=a=>[1.72*Math.cos(a),0,-1.72*Math.sin(a)];
function gateSpot(i){if(!gate?.eye)return;const g=GATE[i];gate.at=i;gate.since=performance.now()/1000;gate.eye.look(onRing(g[2]));$('gatesay').textContent=g[1];for(const b of document.querySelectorAll('.spot'))b.setAttribute('aria-pressed',+b.dataset.spot===i)}
function gateLines(spot,t){
  const c=$('gatelines');if(!c||!gate)return;const r=Math.min(devicePixelRatio||1,3),w=innerWidth,h=innerHeight;if(c.width!==Math.round(w*r)||c.height!==Math.round(h*r)){c.width=Math.round(w*r);c.height=Math.round(h*r)}
  const x=c.getContext('2d');x.setTransform(r,0,0,r,0,0);x.clearRect(0,0,w,h);const still=matchMedia('(prefers-reduced-motion:reduce)').matches,grown=still?1:Math.min(1,(t-(gate.since||t))/.9);
  // The delay, along the ring from one point to the next.
  for(let i=1;i<=gate.at;i++){const a=GATE[i-1][2],b=GATE[i][2],k=i===gate.at?grown:1;x.beginPath();for(let n=0;n<=32;n++){const p=spot(onRing(a+(b-a)*k*n/32));n?x.lineTo(p.x,p.y):x.moveTo(p.x,p.y)}x.strokeStyle=i===1?GATE[0][3]:GATE[1][3];x.lineWidth=2;x.stroke();if(!still){const p=spot(onRing(a+(b-a)*((t*.55+i*.4)%1)*k));x.fillStyle='#fff';x.beginPath();x.arc(p.x,p.y,2.4,0,6.3);x.fill()}}
  document.querySelectorAll('.spot').forEach((b,i)=>{const p=spot(onRing(GATE[i][2])),far=p.near<-.2,on=i<=gate.at&&(i<gate.at||grown>.8||i===0);b.hidden=false;b.style.transform=`translate(${Math.max(46,Math.min(w-46,p.x))}px,${p.y}px) translate(-50%,-9px)`;b.style.opacity=far?.35:1;b.style.setProperty('--c',on?GATE[i][3]:'#c3c9d1');b.classList.toggle('hit',on)});
}
function openGate(fresh,back){
  if(gate)return;
  try{if(!fresh&&sessionStorage.getItem('in-1'))return;sessionStorage.setItem('in-1','1')}catch{if(!fresh)return}
  let words=null;const b=$('gate'),put=()=>{const l=[...b.querySelectorAll('form>*:not(.skip)')].map(e=>[e.offsetLeft,e.offsetTop,e.offsetLeft+e.offsetWidth,e.offsetTop+e.offsetHeight]);return l.length?[0,1].map(i=>Math.min(...l.map(r=>r[i]))).concat([2,3].map(i=>Math.max(...l.map(r=>r[i])))):null},side=()=>{const key=innerWidth+'x'+innerHeight;if(words?.key!==key){const q=b.open&&put();if(q)words={key,q}}return{...spotAt(),quiet:words?.q}},spotAt=()=>{const w=innerWidth,h=innerHeight,m=Math.min(w,h);const z=Math.max(1.25,1.125*m/Math.max(200,w-Math.min(110,Math.max(28,w*.07))-540));return w>820?{x:fresh?(w/2-.5625*m/z-60)*z/m:0,y:fresh?0:.06,zoom:fresh?z:1.12}:{x:0,y:fresh?.2*h/m:.1*h/m,zoom:1.28}};
  b.innerHTML=`<form method="dialog" class="help${fresh?'':' brief'}"><p class="name">${NAME}</p>${fresh?`<h2>One thing goes wrong.<br>See everything it touches.</h2><p id="gatesay">For any plan with a date: a wedding, a move, a launch.</p><div class="acts"><button type="button" autofocus class="b go mid" data-do="tour">Show me, in 4 steps</button><button type="button" class="b mid" data-do="enter">${back?'Back to the app':'Look around'}</button><button type="button" class="b mid" data-do="mine">Make my own plan</button></div><p class="small soft">Drag the eye to turn it. Your own work stays in your browser. The example is made up.</p>`:'<button type="button" class="skip" data-do="enter" aria-label="Go in"></button>'}</form>${fresh?`<canvas id="gatelines" aria-hidden="true"></canvas>${GATE.map((g,i)=>`<button type="button" class="spot" data-spot="${i}" hidden><i></i>${g[0]}</button>`).join('')}`:''}`;
  const eye=eyeGate(b,side,fresh?{follow:gateLines,from:back}:{});b.className=back&&eye?'return':'';if(!eye&&!fresh)return;try{localStorage.setItem('tour-1','1')}catch{}
  gate={eye,first:fresh&&!back,at:-1};b.showModal();
  // Going back: the page moves away behind the pupil while the eye flies out of it.
  if(back&&eye&&!matchMedia('(prefers-reduced-motion:reduce)').matches)($('stage')||$('main')).animate?.([{opacity:1,transform:'none'},{opacity:.2,transform:'scale(.86)'}],{duration:1050,easing:'cubic-bezier(.3,0,.2,1)',id:'in'});if(fresh&&eye)gate.play=setTimeout(function next(){if(!gate)return;gateSpot(gate.at+1);if(gate.at<2)gate.play=setTimeout(next,2800)},2600);if(!fresh)setTimeout(leaveGate,matchMedia('(prefers-reduced-motion:reduce)').matches?700:2300);
}
function leaveGate(){if(!gate)return;const g=gate;gate=null;clearTimeout(g.play);goOut($('gate'),{z:31,clear:true,drop:'.gate-eye,.skip',to:'translateY(-14px)',ms:300});g.eye?.leave(document.body,()=>{});$('gate').close();$('gate').innerHTML='';
  // The page behind the pupil comes closer while the eye flies towards it.
  if(!matchMedia('(prefers-reduced-motion:reduce)').matches)($('stage')||$('main')).animate?.([{opacity:.2,transform:'scale(.86)'},{opacity:1,transform:'none'}],{duration:1150,easing:'cubic-bezier(.3,0,.2,1)',id:'in'})}
$('gate').addEventListener('cancel',e=>{e.preventDefault();leaveGate()});
const LEGS=[
  ['This is a wedding, four weeks before the day','Shops send things. People do the tasks. Every part must be ready in time. A line means one waits for the other.','Next'],
  ['The fabric comes 5 days late','It is only fabric. Watch where the delay goes: the seamstress first, then Mom, then everything they still have to do.','Find a way out'],
  ['Now it looks for a way to catch up','It tries moves on the real plan: do things in another order, buy from another shop, hire help.','Next'],
  ['That is all there is to it','Drag the map to turn it. Tap anything to see what it is. When something breaks, press “What happened?”. Your own plan starts with a plain list.','Make my own plan']];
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
// Deliveries that should have come before today, though nobody ticked them off.
const missing=()=>W.today?[]:dueNow().filter(o=>o.due<today());
function sToday(){
  const due=dueNow(),over=overdue(),now=M.data.things.step.filter(s=>M.planned[s.id]<=M.now&&M.planEnd[s.id]>M.now).sort((a,b)=>M.planned[a.id]-M.planned[b.id]),next=M.data.things.step.filter(s=>M.planned[s.id]>M.now&&M.planned[s.id]<M.now+4).sort((a,b)=>M.planned[a.id]-M.planned[b.id]);
  return`${over.length?`<section><h2>Are these done?</h2>${[...new Set(over.map(s=>s.crew))].filter(c=>!['Me','Nobody yet','Waiting','Everyone'].includes(T[c].name)).length?`<div class="row">${[...new Set(over.map(s=>s.crew))].filter(c=>!['Me','Nobody yet','Waiting','Everyone'].includes(T[c].name)).slice(0,6).map(c=>`<button class="b tiny" data-askwho="${esc(c)}">Copy a message to ${esc(T[c].name)}</button>`).join('')}</div>`:''}<ul class="list">${over.map(s=>`<li><div><button class="lnk" data-sel="${esc(s.id)}">${esc(stepName(s.id))}</button><br><span class="small soft">${esc(T[s.crew].name)}, planned to end ${d(M.planEnd[s.id]-1)}</span></div><button class="b tiny" data-done="${esc(s.id)}">Done</button><button class="b tiny" data-try="${esc(JSON.stringify({step:s.id,days:1}))}">Not yet</button></li>`).join('')}</ul>${over.length>2?`<div><button class="b" data-do="alldone">All of these are done</button></div>`:''}</section>`:''}${due.length?`<section><h2>Did these arrive?</h2><ul class="list">${due.map(o=>`<li><div><button class="lnk" data-sel="${esc(o.id)}">${esc(orderName(o))}</button><br><span class="small soft">${esc(T[o.supplier].name)}, due ${day(o.due)}</span></div><button class="b tiny" data-got="${esc(o.id)}">Arrived</button><button class="b tiny" data-try="${esc(JSON.stringify({orders:[o.id],days:3}))}">Not yet</button></li>`).join('')}</ul></section>`:''}
  ${gainHtml()}<section><h2>Today</h2><ul class="list">${now.map(s=>`<li><div><button class="lnk" data-sel="${esc(s.id)}">${esc(stepName(s.id))}</button><br><span class="small soft">${esc(T[s.crew].name)}, until ${d(M.planEnd[s.id]-1)}</span></div><button class="b tiny" data-done="${esc(s.id)}">Done</button></li>`).join('')||'<li class="soft">Nothing is planned for today.</li>'}</ul></section>
  ${weakList().some(w=>w.problem.orders)?`<section><h2>Calls worth making</h2><p class="small soft">These would do the most damage if they were five ${plu(unit())} late. Tap one to see it.</p><ul class="list">${weakList().filter(w=>w.problem.orders).slice(0,5).map(w=>`<li><div><button class="lnk" data-try="${esc(JSON.stringify(w.problem))}">${esc(T[T[w.id].supplier].name)}: ${esc(orderName(T[w.id]))}</button><br><span class="small soft">due ${day(T[w.id].due)}, would add ${pl(w.added.lateDays,'late day')}</span></div></li>`).join('')}</ul></section>`:''}
  <section><h2>Coming up</h2><ul class="list">${next.map(s=>`<li><div><button class="lnk" data-sel="${esc(s.id)}">${esc(stepName(s.id))}</button><br><span class="small soft">${esc(T[s.crew].name)}, ${d(M.planned[s.id])}</span></div></li>`).join('')||'<li class="soft">Nothing starts in the next few days.</li>'}</ul></section>
`;
}
function until(){const e=W.ev;if(e.crew)return`${T[e.crew].name==='Me'?'You are back':`${T[e.crew].name} ${word.back}`} ${wday(iso(gone()+e.days))}`;if(e.step&&e.later)return`Now on ${wday(iso(R.start[e.step]))}`;if(e.step)return`Now ends ${wday(iso(R.end[e.step]-1))}`;const l=e.orders.map(o=>Math.max(M.due[o],M.now)+e.days);return e.orders.length>1?`They land from ${day(iso(Math.min(...l)))} to ${day(iso(Math.max(...l)))}`:`Lands ${wday(iso(l[0]))}`}
function sWhat(){
  const e=W.ev,t=R.total,js=M.data.things.job.filter(j=>R.jobs[j.id].slip>0).sort((a,b)=>R.jobs[b.id].late-R.jobs[a.id].late||R.jobs[b.id].slip-R.jobs[a.id].slip);
  offers=M.fixes(e,W.fixes,R).slice(0,5);const own=offers.length,help=all.cur==='mine'&&t.moved&&!(run&&!run.done)?M.helpers(e,W.fixes,R).filter((o,i,l)=>l.findIndex(x=>x.fix.step===o.fix.step&&x.result.total.lateDays===o.result.total.lateDays)>i-3).slice(0,4):[];offers.push(...help);const same=e.orders&&(M.ships[T[e.orders[0]].supplier]||[]);
  return`<section><h2>${esc(evText())}</h2><label>How long: ${evDays()}<input type="range" id="days" min="1" max="30" value="${e.days}"></label><p>${esc(until())}</p>${same?.length>1?`<label>Which ${lws('order')}<select id="which"><option value="one">Only ${esc(orderName(T[e.main||e.orders[0]]))}</option><option value="all" ${e.orders.length>1?'selected':''}>All ${pl(same.length,'open '+lw('order'))} from here</option></select></label>`:''}</section>
  ${run?sRun():''}${doneMsg?`<p role="status">${esc(doneMsg)}</p>`:''}
  ${run&&!run.done?'':`${W.fixes.length?`<section><h3>The plan</h3><ul class="list">${W.fixes.map((f,i)=>`<li><div>${esc(fixText(f))}<br><span class="small soft">${money(M.fixCost(f))}</span>${f.kind==='sooner'?soonerList(R,M):''}</div><button class="b tiny" data-unfix="${i}">Remove</button></li>`).join('')}</ul><div class="row"><button class="b tiny" data-do="nofix">Remove all</button><button class="b tiny" data-do="plan">Search again</button><button class="b tiny" data-do="keep">Keep to compare</button></div></section>`:''}
  ${help.length?`<section><h3>Could someone take over a task?</h3><p class="small soft">Only you know who is able to. These would help the most.</p><ul class="list">${help.map((o,i)=>`<li><div>${esc(fixText(o.fix))}<br><span class="small soft">${effect(R,o.result)}</span></div><button class="b tiny" data-fix="${own+i}">Use</button></li>`).join('')}</ul></section>`:''}
  <details data-fold="own" ${folds.own?'open':''}><summary>Pick a fix yourself${own?` (${own})`:''}</summary>${W.fixes.length?'':'<div class="row" style="padding-bottom:8px"><button class="b tiny" data-do="keep">Keep to compare</button></div>'}${own?`<ul class="list">${offers.slice(0,own).map((o,i)=>`<li><div>${esc(fixText(o.fix))}<br><span class="small soft">${effect(R,o.result)}. ${money(M.fixCost(o.fix))}</span></div><button class="b tiny" data-fix="${i}">Use</button></li>`).join('')}</ul>`:`<p class="soft">${t.moved?'No single move helps from here.':'Nothing moves, so there is nothing to fix.'}</p>`}</details>
  <details data-fold="why" ${folds.why||js.some(j=>j.id===sel)?'open':''}><summary>${js.length?`${pl(js.length,lw('job'))} ${js.length===1?'finishes':'finish'} later, and why`:`Every ${lw('job')} finishes when it did`}</summary><div class="in">${js.map(j=>{const r=R.jobs[j.id];return`<details data-job="${esc(j.id)}" ${sel===j.id?'open':''}><summary>${esc(j.name)}: ${d(r.finish)}, ${r.late?`<span class="bad">${pl(r.late,'day')} late</span>`:'<span class="good">on time</span>'}</summary><ol>${whyOf(j.id).map(c=>`<li>${esc(because(c))}</li>`).join('')}</ol></details>`}).join('')}</div></details>`}`;
}
const folds={own:false,why:false,own2:false,how:false,opts:false};
// The search, shown one step at a time. Every line is something the engine really did, with its own numbers.
function sRun(){
  return`${run.done?`<section aria-live="polite"><p class="win-line ${run.good?'':'meh'}">${esc(run.line)}</p><details class="run"><summary>How it got there</summary><div class="in">`:'<section class="win pad run" aria-live="polite"><h3>Working through it</h3>'}<ol>${run.steps.slice(0,run.n).map((s,i)=>`<li class="${!run.done&&i===run.n-1?'at':'ok'}"><b>${esc(s.t)}</b><span class="small soft">${esc(s.more)}</span></li>`).join('')}</ol>${run.done?`<p class="small soft">Fixed rules. The same problem always gets the same answer.</p></div></details>`:''}</section>`;
}
function solve(){
  W.fixes=[];doneMsg='';prep();const e=W.ev,b=R,D=M.data.things,mv=D.step.filter(s=>moved(s.id)),J=lw('job'),first=M.fixes(e,[],b),p=M.plan(e,1500),t=p.result.total;
  const src=new Set(e.crew?[e.crew]:e.step?[T[e.step].crew,T[e.step].job]:e.orders.flatMap(o=>[T[o].supplier,T[T[o].step].crew])),count={};for(const s of mv)count[s.crew]=(count[s.crew]||0)+1;
  const hub=Object.entries(count).sort((x,y)=>y[1]-x[1])[0],hit=new Set(mv.flatMap(s=>[s.crew,s.job])),was=issues(W.things).errors.length,next=p.fixes.length?issues(M.apply(e,p.fixes,word.extra).things).errors.length:0;
  const steps=[{t:'Read the problem',more:`${cap(evText())}. ${until()}.`,focus:src},
    {t:'Followed the links',more:`${mv.length} of ${D.step.length} ${lws('step')} move, in ${pl(b.total.moved,J)}. ${b.total.late} would be late.`,focus:hit}];
  if(hub)steps.push({t:'Found where it piles up',more:`${T[hub[0]].name}: ${pl(hub[1],lw('step'))} move there.`,focus:new Set([hub[0],...mv.filter(s=>s.crew===hub[0]).map(s=>s.job)])});
  steps.push({t:'Tried one move at a time',more:first.length?`${pl(first.length,'move')} would help. The best one: ${fixText(first[0].fix)}.`:'No single move helps.',focus:hit},
    {t:'Tried moves together',more:p.tried?`${p.tried.toLocaleString('en-US')} ${p.tried===1?'combination':'combinations'} tried${p.stopped?', until time was up':''}.`:'There was nothing to combine.',focus:hit});
  if(p.fixes.length)steps.push({t:'Checked the plan',more:next<=was?`No ${lw('crew')} is booked twice, and everything lands before it is needed.`:'The plan has a problem. See Files, health of this schedule.',focus:new Set(D.job.map(j=>j.id))});
  const cost=p.result.cost>0?`for ${usd(p.result.cost)}`:p.result.cost<0?`and it saves ${usd(-p.result.cost)}`:'at no cost';
  run={of:e,steps,n:0,fixes:p.fixes,done:false,good:!!p.fixes.length,line:!p.fixes.length?(b.total.lateDays+b.total.missed?'Nothing it tried helps. Tell people early.':'Nothing is late, so there is nothing to fix.'):!t.lateDays&&!t.missed?`Every promise is kept, ${cost}.`:b.total.lateDays>t.lateDays?`${b.total.lateDays} late days down to ${t.lateDays}, ${cost}.`:`Less slipping, ${cost}.`};
  tab='what';open=view!=='map'||flat;tick(run);
}
// While it searches only the list of steps is drawn again. The button under the pointer stays the same one, so a slow press still counts.
function step(r){if(view!=='map'||flat||r.n<2){draw();return}prep();save();const e=document.querySelector('#hero .trail');if(!e){draw();return}e.outerHTML=trail();drawSide();mount();drawTour()}
function tick(r){if(run!==r||r.done||W.ev!==r.of)return;if(r.n>=r.steps.length||matchMedia('(prefers-reduced-motion:reduce)').matches)return finish();r.n++;step(r);$('body').querySelector('.run li:last-child')?.scrollIntoView({block:'nearest'});setTimeout(()=>tick(r),850)}
function finish(){if(!run||run.done)return;run.n=run.steps.length;run.done=true;W.fixes=run.fixes;draw()}
const offNext=x=>(x.off||[]).filter(o=>o[1]>=today()).sort((a,b)=>a[0]<b[0]?-1:1),offSay=o=>o[0]===o[1]?day(o[0]):`${day(o[0])} to ${day(o[1])}`;
// One line from today to the due date, with the day it finishes on it.
function left(x,r){
  if(x.free)return'';const n=dueNote(x),a=M.now,z=Math.max(r.promised,r.finish),w=Math.max(1,z-a),at=k=>Math.max(0,Math.min(100,(k-a)/w*100)),f=at(r.finish),p=at(r.promised);
  return`<p class="${n.tone}"><b>${r.late?`${pl(r.late,'day')} late`:n.tone==='warn'?esc(cap(n.more)):r.promised>r.finish?`On time, ${pl(r.promised-r.finish,'day')} spare`:'On time, nothing to spare'}</b></p><div class="left" aria-hidden="true"><div><i style="width:${Math.min(f,p)}%"></i>${r.late?`<i class="over" style="left:${p}%;width:${f-p}%"></i>`:`<i class="room" style="left:${f}%;width:${p-f}%"></i>`}</div><p><span>Today</span><span>${r.late?`finishes ${d(r.finish)}`:`due ${d(r.promised)}`}</span></p></div>`;
}
function sItem(){
  if(!sel)return'<p class="soft">Tap anything on the map, the schedule or a list.</p>';
  const x=T[sel],k=kindOfId(sel),go=(id,t)=>`<button class="lnk" data-sel="${esc(id)}">${esc(t??T[id].name)}</button>`,props=l=>`<dl>${l.filter(p=>p[1]!==''&&p[1]!==undefined&&p[1]!==null).map(p=>`<dt>${p[0]}</dt><dd>${p[1]}</dd>`).join('')}</dl>`,li=l=>`<ul class="list">${l.map(([a,b])=>`<li><div>${a}<br><span class="small soft">${esc(b)}</span></div></li>`).join('')}</ul>`;
  const acts=l=>`<div class="row">${l.filter(Boolean).join('')}<button class="b" data-edit="${esc(sel)}">Edit</button></div>`,tryB=(p,t)=>`<button class="b go" data-try="${esc(JSON.stringify(p))}">${t}</button>`,head=`<section><h2>${esc(k==='order'?orderName(x):x.name)}</h2>`;
  const ords=l=>l.map(o=>[go(o.id,orderName(o)),`${T[o.supplier].name}, ${o.arrived?'arrived':'due '+(o.id in R.lands?d(R.lands[o.id]):day(o.due))}`]);
  if(k==='step'&&x.done)return head+acts([`<button class="b" data-done="${esc(x.id)}">Not done after all</button>`])+`</section>${props([[word.job,go(x.job)],[word.crew,go(x.crew)],['Status','Done']])}`;
  if(k==='step'){const over=R.end[x.id]<=M.now,o=W.things.order.filter(o=>o.step===x.id),l=M.stepsOf[x.job],i=l.indexOf(x.id),q=M.lineUp[x.crew],n=q.indexOf(x.id);
    return head+acts([W.today&&over?'':tryB({step:x.id,days:over?1:2},over?'It is not done yet':'It takes longer'),`<button class="b" data-done="${esc(x.id)}">Done</button>`])+`</section>${props([[word.job,go(x.job)],[word.crew,[x.crew,...(x.with||[])].filter(c=>T[c]).map(c=>go(c)).join(' and ')],['Starts',d(R.start[x.id])],['Ends',d(R.end[x.id]-1)],['Has to be done by',x.by?`${day(x.by)}${R.missed[x.id]?`, <span class="bad">${pl(R.missed[x.id],'day')} late</span>`:''}`:''],['I could not use',x.note?esc(x.note):''],[cap(plu(unit())),R.end[x.id]-R.start[x.id]],['Before it',l[i-1]&&go(l[i-1])],['After it',l[i+1]&&go(l[i+1])],['Waits for',(x.after||[]).filter(w=>T[w]).map(w=>go(w,stepName(w))).join('<br>')],['Waiting for it',W.things.step.filter(s=>s.after?.includes(x.id)).map(s=>go(s.id,stepName(s.id))).join('<br>')],[`Next on ${esc(T[x.crew].name)}`,q[n+1]&&go(q[n+1],stepName(q[n+1]))]])}${o.length?`<section><h3>Needs these ${lws('order')}</h3>${li(ords(o))}</section>`:''}`}
  if(k==='order')return head+acts(x.arrived?[`<button class="b" data-got="${esc(x.id)}">Not arrived after all</button>`]:[tryB({orders:[x.id],days:5},'It is late'),`<button class="b" data-got="${esc(x.id)}">Arrived</button>`])+`</section>${props([[word.supplier,go(x.supplier)],['Needed for',T[x.step]&&go(x.step,stepName(x.step))],['Due',x.id in R.lands?d(R.lands[x.id]):day(x.due)],[`${word.step} starts`,T[x.step]&&x.step in R.start&&d(R.start[x.step])],['Cost',Number.isFinite(x.cost)?usd(x.cost):''],['Status',x.arrived?'Arrived':'On the way']])}`;
  if(k==='crew'){const l=(M.lineUp[x.id]||[]).filter(s=>R.end[s]>M.now);return head+acts([l.length&&tryB({crew:x.id,days:3},x.name==='Me'?`I am ${word.away}`:`${esc(x.name)} is ${word.away}`),l.length&&`<button class="b" data-list="${esc(x.id)}">Copy this list</button>`])+`</section>${props([[cap(word.extra)+' cost a day',Number.isFinite(x.standin)?usd(x.standin):'not set'],['Days off',offNext(x).slice(0,6).map(offSay).join('<br>')+(offNext(x).length>6?`<br>and ${offNext(x).length-6} more`:'')]])}<section><h3>${pl(l.length,lw('step'))} to go</h3>${li(l.map(s=>[go(s,stepName(s)),`${d(R.start[s])} to ${d(R.end[s]-1)}`]))}</section>`}
  if(k==='supplier'){const l=W.things.order.filter(o=>o.supplier===x.id),open=l.filter(o=>!o.arrived);return head+acts([open.length&&tryB({orders:open.map(o=>o.id),days:5},'Everything is late')])+`</section>${props([['Sells',esc(x.sells)],['Lead time',Number.isFinite(x.lead)?pl(x.lead,unit()):'not set'],['Price against usual',Number.isFinite(x.price)?x.price+'x':'not set']])}<section><h3>${pl(open.length,lw('order'))} on the way</h3>${li(ords(open))}</section>`}
  if(!R.jobs[x.id])return head+acts([])+`</section>${props([['Status','Done'],['Promised',long(x.promised)]])}<section><h3>${plu(word.step)}</h3>${li(W.things.step.filter(s=>s.job===x.id).map(s=>[go(s.id),`${T[s.crew].name}, done`]))}</section>`;
  const r=R.jobs[x.id],l=M.stepsOf[x.id],o=W.things.order.filter(o=>T[o.step]?.job===x.id),c=W.ev&&r.moved?whyOf(x.id):[];
  return head+left(x,r)+acts([])+`</section>${props([[word.who,esc(x.customer)],['Address',esc(x.address)],['Promised',x.free?'no due date':long(x.promised)],['Finishes',`${d(r.finish)}${r.late?`, <span class="bad">${pl(r.late,'day')} late</span>`:''}`],['Cost per late day',x.fee?usd(x.fee):'']])}${recOf(x.id).length?`<section><h3>Why the date moved</h3>${recHtml(x.id)}</section>`:''}${c.length?`<section><h3>Why it moved</h3><ol style="list-style:decimal;padding-left:20px;display:grid;gap:4px">${c.map(c=>`<li>${esc(because(c))}</li>`).join('')}</ol></section>`:''}<section><h3>${plu(word.step)}</h3>${li(l.map(s=>[go(s),`${T[T[s].crew].name}, ${d(R.start[s])} to ${d(R.end[s]-1)}`]))}</section>${o.length?`<section><h3>${plu(word.order)}</h3>${li(ords(o))}</section>`:''}`;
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
const readerLine=()=>{if($('nreader'))$('nreader').textContent=reader?`${MODEL||'The model'} is ready. ${MODEL?'It is a small model that':'It'} helps read loosely worded lines. It runs in your browser, and your notes stay there.`:readerJob?`Loading ${MODEL?MODEL+', ':''}the small model that helps read your notes. About 3.9 MB, once.`:(MODEL||'The model')+' did not load, so only the fixed rules read your notes. Your notes stay in your browser.'};
function notes(before,after){
  const only=before.things===after.things;nb={before,after,said:[],only};const ex=all.cur!=='mine'&&!only;
  $('dlg').innerHTML=`<form method="dialog" class="notes"><h2>${only?'Check a message':'Check my notes'}</h2><p>${only?'Paste a message, an invitation or a page. Dates that do not fit your plan come out below, and so do weekdays that do not fit their date.':'Paste notes, messages or emails. The lines that still state the old plan come out below.'}</p><label>${only?'Your message':'Your notes'}<textarea id="ntext" maxlength="100000" spellcheck="false" style="white-space:pre-wrap;height:150px"></textarea></label><div class="row"><button type="button" class="b go" data-do="notecheck">${only?'Check it':'Check them'}</button>${ex?'<button type="button" class="b" data-do="noteex">Fill in example notes</button>':''}<button class="b">Close</button></div><p id="nreader" class="small soft" role="status"></p><div id="nout" role="status"></div><label>Dates like 1/12 are<select id="ndates"><option value="mdy">Month first</option><option value="dmy" ${W.rawDates==='dmy'?'selected':''}>Day first</option></select></label><p class="small soft">${only?'It checks lines that name something in your plan the way your plan does. It says what differs, not which one is right. The message stays in your browser and is not saved.':`It can miss lines, so still read the important ones. In a pasted chat or email, “tomorrow” counts from the day of the message. In plain notes, “tomorrow” and “Thursday” count from today, so check those lines yourself. Your notes are not saved.`}</p></form>`;
  $('dlg').showModal();if(!only){loadReader();readerLine()}$('ntext').focus();
}
const noteSays=f=>{const A=nb.after.things,B=nb.before.things,j=B.job.find(x=>x.id===f.job)?.name||'',s=B.step.find(x=>x.id===f.step)?.name,x=j+(s?`, ${s}`:f.order?`, ${lw('order')} ${f.order}`:'');
  if(f.kind==='late')return[x,`promised ${day(f.old)}`,`done ${day(f.now)}`];
  if(f.kind==='date')return[x,`${{start:'starts',end:'ends',due:'lands'}[f.what]} ${day(f.old)}`,day(f.now)];
  return[x,f.old,f.now]};
// What a text says against what the plan says now. No change has to be saved first.
function fitHtml(t,cut){
  const m=mapFor(null),T2=T,l=planFit(active(W.things),t,{today:today(),week:W.week,dates:$('ndates').value,start:id=>m.planned[id]!==undefined?m.toDate(m.planned[id]):'',end:id=>m.planEnd[id]!==undefined?m.toDate(m.planEnd[id]-1):''});
  nb.said=l.map(f=>`"${f.text}"\n  My plan has ${T2[f.step||f.job].name} on ${day(f.plan)}`);
  return l.length?`<section><h3>${l.length===1?'This line does':pl(l.length,'line')+' do'} not fit your plan</h3><ul class="found">${l.slice(0,60).map(f=>`<li class="late"><p>${cut(f.text)}</p><span class="small soft">Line ${f.line}. ${f.step?esc(stepName(f.step)):esc(T2[f.job].name)}</span><span>here <b>${day(f.said)}</b>, in your plan <b>${day(f.plan)}</b>${f.step&&!T2[f.step].on?' (worked out, not set by you)':''}</span></li>`).join('')}</ul></section><div><button type="button" class="b" data-do="notecopy">Copy this list</button></div>`:'';
}
async function noteCheck(){
  const mine=nb;if(!$('ntext').value.trim()){$('nout').innerHTML='<p class="soft">Paste something first.</p>';return}
  if(!reader&&readerJob){$('nout').innerHTML=`<p class="soft">One moment. ${MODEL||'The model'} is still loading.</p>`;await readerJob;if(nb!==mine||!$('ntext'))return}
  const t=$('ntext').value;
  const all_=reviewNotes(nb.before,nb.after,t,{dates:$('ndates').value,...(reader&&{reader})}),l=all_.found,rows=t.replace(/\r\n?/g,'\n').split('\n'),cut=s=>esc(s.length>300?s.slice(0,300)+'…':s),quiet=all_.steps.filter(s=>!s.lines.length&&!s.ask.length),group=(h,g,c)=>g.length?`<section><h3>${h}</h3><ul class="found">${g.map(f=>{const[x,o,n]=noteSays(f);return`<li class="${c}">${f.from?`<p class="small soft">Answers line ${f.from}: ${cut(rows[f.from-1]||'')}</p>`:''}<p>${cut(f.text)}</p><span class="small soft">Line ${f.line}. ${esc(x)}${f.by?`. <b class="by">Read by ${MODEL||'the model'}</b>`:''}${f.why&&!f.sure?`. ${esc(cap(f.why))}`:''}</span><span><s>${esc(o)}</s> <b>${esc(n)}</b></span></li>`}).join('')}</ul></section>`:'',sure=l.filter(f=>f.sure),ask=l.filter(f=>!f.sure);
  nb.said=l.map(f=>{const[x,o,n]=noteSays(f);return`${f.sure?'':'Check: '}"${f.text}"\n  ${x}: ${o} is now ${n}`});
  $('nout').innerHTML=l.length?group(`${pl(sure.length,'line')} out of date`,sure,'late')+group('Check these too',ask,'mv')+'<div><button type="button" class="b" data-do="notecopy">Copy this list</button></div>':`<p>No line here gives an old date, ${lw('crew')} or ${lw('supplier')} that I could match. I can miss some.</p>`;
  if(all_.odd?.length)$('nout').innerHTML=`<section><h3>Check ${all_.odd.length===1?'this date':'these dates'}</h3><ul class="found">${all_.odd.slice(0,40).map(o=>`<li class="mv"><p>${cut(o.text)}</p><span class="small soft">Line ${o.line}. ${esc(oddDay(o))}</span></li>`).join('')}</ul></section>`+(nb.only?'':$('nout').innerHTML);else if(nb.only)$('nout').innerHTML='';
  if(nb.only)$('nout').innerHTML=fitHtml(t,cut)+$('nout').innerHTML||'<p>I found no date that differs from your plan, and no weekday that does not fit its date. I can miss some.</p>';
  const fold=(h,g)=>g.length?`<details><summary>${h}</summary><ul class="list">${g.slice(0,60).map(([a,b])=>`<li><div>${a}<br><span class="small soft">${b}</span></div></li>`).join('')}</ul></details>`:'';
  $('nout').innerHTML+=fold(`${pl(all_.rest.length,'more line')} with a date that moved`,all_.rest.map(x=>[cut(x.text),`Line ${x.line}. ${day(x.old)} is an old date, but I can’t tell what it is about.`]))+fold(`${pl(quiet.length,'moved '+lw('step'))} with no note found`,quiet.map(s=>[esc(`${s.name}, ${nb.before.things.job.find(j=>j.id===s.job)?.name||''}`),`${day(s.old)} is now ${day(s.now)}. Is this written down somewhere else?`]));
  $('nout').scrollIntoView({block:'nearest'});
}
// Made-up notes for the examples: a few that the change made wrong, one that is still right.
function noteExample(){
  const B=nb.before.things,A=nb.after.things,name=(k,id)=>B[k].find(x=>x.id===id).name,mv=B.step.filter(s=>{const n=A.step.find(x=>x.id===s.id);return n&&n.start!==s.start}),same=B.step.find(s=>s.start>=nb.before.today&&A.step.find(x=>x.id===s.id)?.start===s.start),o=B.order.find(x=>{const n=A.order.find(y=>y.id===x.id);return n&&n.due!==x.due}),l=['Notes, made up'];
  for(const s of mv.filter((s,i)=>mv.findIndex(x=>x.job===s.job)===i).slice(0,3))l.push(`${name('job',s.job)}: ${s.name} starts ${day(s.start)} on ${name('crew',s.crew)}`);
  const suit=W.words==='wedding'&&mv.find(s=>s.name==='Fit the suits');if(suit){const[y,m,t]=new Date(Date.parse(suit.start)-864e5).toISOString().slice(0,10).split('-').map(Number);l.push(`[${m}/${t}/${y%100}, 6:02 PM] Leo: the boys get measured for the suits tomorrow at 4`)}
  const pk=W.words==='floor'&&mv.find(s=>/^pack/i.test(s.name)&&!l.some(x=>x.includes(name('job',s.job))));if(pk)l.push(`${name('job',pk.job)}: boxes go out ${day(pk.start)}`);
  if(o)l.push(`${o.id} lands ${day(o.due)}`);if(same)l.push(`${name('job',same.job)}: ${same.name} starts ${day(same.start)}`);l.push('Buy more tape');
  $('ntext').value=l.join('\n');noteCheck();
}

function todo(){
  const w=[],say=[];
  for(const f of W.fixes){if(f.kind==='swap')w.push(`Cancel ${orderName(T[f.order])} with ${T[T[f.order].supplier].name}. Order ${T[f.order].name} from ${T[f.supplier].name}, about ${usd(T[f.order].cost+M.fixCost(f))}, to land ${d(R.lands[f.order])}.`);if(f.kind==='standin')w.push(`Book ${word.extra==='hired help'?word.extra:an(word.extra)} for ${stepName(f.step)}, ${d(R.start[f.step])} to ${d(R.end[f.step]-1)}, about ${usd(M.fixCost(f))}.`)}
  for(const f of W.fixes)if(f.kind==='give'){const n=T[f.to].name,when=R.end[f.step]-R.start[f.step]>1?`${d(R.start[f.step])} to ${d(R.end[f.step]-1)}`:d(R.start[f.step]);w.push(n==='Me'?`You: do ${stepName(f.step)}, ${when}.`:`Ask ${n} to take over ${stepName(f.step)}, ${when}.`);if(n!=='Me')say.push([`To ${n}`,`Hi ${n}. Could you take over ${T[f.step].name} for ${T[T[f.step].job].name}? It would be ${when}. Tell me if that does not work.`])}
  for(const c of M.data.things.crew){const l=(M.lineUp[c.id]||[]).filter(s=>R.start[s]!==M.planned[s]&&!T[s].on&&!W.fixes.some(f=>['standin','give'].includes(f.kind)&&f.step===s));if(l.length&&c.name==='Waiting')continue;if(l.length&&c.name==='Nobody yet'){w.push(`Find someone for ${l.map(s=>`${stepName(s)}, ${d(R.start[s])}`).join('; ')}.`);continue}if(l.length)w.push(`${c.name==='Me'?'You':`Tell ${c.name}`}: ${l.sort((a,b)=>R.start[a]-R.start[b]).map(s=>`${stepName(s)} ${R.start[s]>M.planned[s]?'now ':''}starts ${d(R.start[s])}`).join('; ')}.`)}
  for(const j of M.data.things.job){const r=R.jobs[j.id],fix=fixedMoved(j.id);
    if(fix){const c=M.why(R,fix.id)[0],x=['step','crew','wait'].includes(c.kind)?`, but ${stepName(c.cause)} is only done ${d(R.end[c.cause]-1)}`:c.kind==='order'?`, but ${orderName(T[c.cause])} only comes ${d(R.lands[c.cause])}`:'';w.unshift(`${stepName(fix.id)} is set for ${d(M.planned[fix.id])}${x}. Move that day, or get help so it is ready in time.`);continue}
    if(r.late&&r.slip>0)say.push([`To ${j.customer||(word.who==='Customer'?'the customer':'anyone waiting')} about ${j.name}`,word.who==='Customer'?`Hello, a delay on our side moves ${j.name}. We promised ${long(j.promised)}. It will now be finished on ${long(iso(r.finish))}. I am sorry about this, and I will tell you if anything changes.`:`Hello. ${j.name}: this was planned for ${long(j.promised)}. It will now be ready on ${long(iso(r.finish))}. I will tell you if anything changes.`])}
  return{todo:w,say};
}
const stamp=()=>new Date().toLocaleString('en-US',{month:'short',day:'numeric',hour:'numeric',minute:'2-digit'});
// What a saved change does to each goal that is there before and after it.
function endsOf(th){try{const a=active(th),m=createMap({today:today(),week:W.week,things:a}),r=a.job.length?m.play():null;return Object.fromEntries(th.job.map(j=>[j.id,{due:j.free?'':j.promised,end:r?.jobs[j.id]?m.toDate(r.jobs[j.id].finish):''}]))}catch{return{}}}
function jobsMoved(a,b){const x=endsOf(a),y=endsOf(b),o={};for(const id in y){const p=x[id],q=y[id];if(!p)continue;if(p.end&&!q.end&&b.step.some(s=>s.job===id))o[id]={due:[p.due,q.due],end:[p.end,''],fin:true};else if(p.end&&q.end&&p.end!==q.end||p.due!==q.due)o[id]={due:[p.due,q.due],end:[p.end||q.end,q.end||p.end]}}return Object.keys(o).length?o:undefined}
function change(text,things,more,x){const jobs=jobsMoved(W.things,things);W.log.unshift({at:stamp(),text,more,was:W.things,...(jobs&&{jobs,on:today()}),...x});W.log.forEach((l,i)=>{if(i>=20)delete l.was});W.log.length=Math.min(W.log.length,200);W.things=things}
function back(i){open=false;tab='what';W.things=W.log[i].was;const n=i+1;W.log.splice(0,n);W.ev=null;W.fixes=[];done=null;draw();toast(`Took back ${pl(n,'change')}.`)}
let tt;function toast(m,undo){$('toast').innerHTML=`<span>${esc(m)}</span>${undo?'<button data-do="undo">Undo</button>':''}`;$('toast').hidden=false;clearTimeout(tt);tt=setTimeout(()=>$('toast').hidden=true,6000)}
const copy=async t=>{try{await navigator.clipboard.writeText(t);toast('Copied.')}catch{toast('This browser did not allow copying. Select the text instead.')}};
function attempt(p){run=null;const l=p.orders;W.ev={...p,...(l?.length===1?{main:l[0]}:{})};W.fixes=[];doneMsg='';done=null;tab='what';open=view!=='map'||flat;sel='';draw()}

// Editing. Each change is checked against the whole schedule before it is kept, and only new problems stop it.
const issues=th=>{const r=th.job.length?loadTables({today:today(),week:W.week,dates:'',tables:toTables(active(th)),answers:W.ok}):{errors:[],questions:[]};return r};
let form=null;
// Moves only what clashes: work that starts before a person is free, before the task it waits for, or before what it needs has landed.
function repair(th){try{const a=active(th),m=createMap({today:today(),week:W.week,things:a}),l=a.order.filter(o=>!m.locked[o.step]&&m.due[o.id]>=m.planned[o.step]).map(o=>o.id),r=m.play({orders:l,days:0});return r?rest(th,m.apply({orders:l,days:0}).things):null}catch{return null}}
// Fills in the dates of the form: the first days on which each person is free, in the order of the rows.
function autoDate(){
  const rows=[...document.querySelectorAll('#ops .op[data-id]')],th=active(W.things),cal=createMap({today:today(),week:W.week,things:none()}),mine=new Set(rows.map(r=>r.dataset.id).filter(Boolean)),busy={},any=$('form').elements.any?.checked;let last=cal.now,end=cal.now;
  for(const s of th.step)if(!mine.has(s.id)&&s.job!==form.id&&!T[s.crew]?.many)(busy[s.crew]??=[]).push([cal.toDay(s.start),cal.toDay(s.start)+s.days]);
  for(const r of rows){const get=f=>r.querySelector(`[data-f=${f}]`),old=W.things.step.find(s=>s.id===r.dataset.id),c=get('crew').value,n=Math.max(1,+get('days').value||1);let a=any?cal.now:last;if(old?.done)continue;
    if(old&&M0&&M0.locked[old.id])a=M0.planned[old.id];else{for(const i of r.querySelectorAll('[data-after]'))if(i.value&&T[i.value]&&!T[i.value].done)a=Math.max(a,M0.planned[i.value]+T[i.value].days);for(const o of th.order)if(o.step===r.dataset.id)a=Math.max(a,cal.toDay(o.due)+1);while((busy[c]||[]).some(([p,q])=>a<q&&a+n>p))a++}
    get('start').value=cal.toDate(a);last=a+n;end=Math.max(end,last);if(c&&!T[c]?.many)(busy[c]??=[]).push([a,a+n])}
  const p=$('form').elements.promised;if(!p.value)p.value=cal.toDate(end-1);$('formerr').innerHTML='<p class="small soft" role="status">These are the first days on which everyone is free.</p>';
}
const opt=(l,v,t)=>l.map(x=>`<option value="${esc(x.id)}" ${x.id===v?'selected':''}>${esc(t?t(x):x.name)}</option>`).join(''),inp=(n,l,v,more='')=>`<label>${l}<input name="${n}" value="${esc(v??'')}" ${more}></label>`;
// What a task can also wait for: any task of another goal. A new empty choice appears after each one that is filled in.
const waitSel=(l,v)=>`<select data-after aria-label="Also waits for"><option value="">${v?'Nothing':'Also waits for...'}</option>${l.map(s=>`<option value="${esc(s.id)}" ${s.id===v?'selected':''}>Waits for ${esc(s.name)} (${esc(T[s.job].name)}, ends ${d(M0.planned[s.id]+s.days-1)})</option>`).join('')}</select>`;
const waitList=()=>W.things.step.filter(s=>s.job!==form.id&&!s.done&&M0).sort((a,b)=>a.start<b.start?-1:a.start>b.start?1:0);
const opRow=s=>`<div class="op" data-id="${esc(s.id||'')}"><input data-f="name" aria-label="${word.step}" placeholder="${word.step}" value="${esc(s.name||'')}"><select data-f="crew" aria-label="${word.crew}"><option value="">${word.crew}</option>${opt(W.things.crew,s.crew)}<option value="+">New ${lw('crew')}...</option></select><input type="date" data-f="start" aria-label="Start" value="${esc(s.start||'')}"><span class="dn" data-u="${plu(unit())}"><input type="number" min="1" max="400" data-f="days" aria-label="${cap(plu(unit()))}" value="${esc(s.days||1)}"></span><button type="button" class="b" data-delop aria-label="Remove this ${lw('step')}">✕</button>${waitList().length?`<div class="waits">${s.by?`<label class="small">Has to be done by<input type="date" data-f="by" value="${esc(s.by)}"></label>`:''}${[...(s.after||[]).filter(w=>T[w]&&!T[w].done),''].map(w=>waitSel(waitList(),w)).join('')}</div>`:''}</div>`;
function edit(k,id){
  const x=id?W.things[k].find(o=>o.id===id):{},th=W.things;form={k,id,sure:null};let h='';
  if(k==='order'&&(!th.step.length))return toast(`Add a ${lw('job')} first.`);
  if(k==='job'){const l=id?th.step.filter(s=>s.job===id).sort((a,b)=>a.start<b.start?-1:1):[{start:today()}];h=`<div class="f2">${inp('name','Name',x.name,'required')}${inp('customer',word.who,x.customer)}${inp('promised','Promised finish',x.promised,'type="date" required')}${inp('fee','Cost per late day (optional)',x.fee||'','inputmode="decimal"')}${inp('address','Address (optional)',x.address)}</div><div class="ops" id="ops"><h3>${plu(word.step)}, one after another</h3><div class="op h"><span>Name</span><span>${word.crew}</span><span>Start</span><span>${cap(plu(unit()))}</span></div>${l.map(opRow).join('')}</div><div><button type="button" class="b" data-do="addop">Add ${lw('step')}</button> <button type="button" class="b" data-do="autodate">Find the dates for me</button></div>${id&&T[id]&&l.length>1||!id?`<label class="tick"><input type="checkbox" name="any" ${x.any?'checked':''}> These can be done in any order</label>`:''}`}
  if(k==='order')h=`<div class="f2">${inp('id','Short number, such as D-1',x.id,'required')}${inp('name','What it is',x.name?.startsWith('Order ')?'':x.name)}<label>${word.supplier}<select name="supplier"><option value="">Choose</option>${opt(th.supplier,x.supplier)}<option value="+">New ${lw('supplier')}...</option></select></label><label>Needed for<select name="step">${opt(th.step.filter(s=>s.id===x.step||!s.done&&M0.planEnd[s.id]>M0.now).sort((a,b)=>T[a.job].name<T[b.job].name?-1:T[a.job].name>T[b.job].name?1:a.start<b.start?-1:1),x.step,s=>`${T[s.job].name}: ${s.name}, starts ${day(s.start)}`)}</select></label>${inp('due','Due',x.due,'type="date" required')}${inp('cost','Cost (optional)',x.cost,'inputmode="decimal"')}</div>`;
  if(k==='supplier')h=`<div class="f2">${inp('name','Name',x.name,'required')}${inp('sells','Sells, one word, such as steel',x.sells)}${inp('lead',`Lead time in ${plu(unit())}`,x.lead,'inputmode="numeric"')}${inp('price','Price against usual, 1.18 is 18% dearer',x.price,'inputmode="decimal"')}</div><p class="small soft">Two ${lws('supplier')} that sell the same thing can stand in for each other. For that, fill in all of it.</p>`;
  if(k==='crew')h=`<div class="f2">${inp('name','Name',x.name,'required')}${inp('standin',cap(word.extra)+' cost a day (optional)',x.standin,'inputmode="decimal"')}</div><label class="tick"><input type="checkbox" name="many" ${x.many?'checked':''}> Can do several things at once</label>${(l=>l.length?`<fieldset style="border:0;padding:0;margin:0;display:grid;gap:4px"><legend class="lab">Days off</legend>${l.slice(0,8).map(o=>`<label class="tick"><input type="checkbox" checked data-offkeep="${o.join()}"> ${offSay(o)}</label>`).join('')}${l.length>8?`<p class="small soft">and ${l.length-8} more</p>`:''}</fieldset>`:'')(offNext(x))}<div class="f2">${inp('offfrom','Add days off, from','','type="date"')}${inp('offto','to','','type="date"')}</div>`;
  $('dlg').innerHTML=`<form method="dialog" id="form" novalidate><h2>${id?'Edit':'Add'} ${kindWord(k).toLowerCase()}</h2>${h}<div id="formerr"></div><div class="row"><button class="b go" id="ok">Save</button><button type="button" class="b" data-do="closedlg">Cancel</button><span class="grow"></span>${id?`<button type="button" class="b bad" data-do="delete">Delete</button>`:''}</div></form>`;$('dlg').showModal();
}
const complain=(l,sure)=>{$('formerr').innerHTML=`<div class="err"><b>${sure?'Please check':'Not saved yet'}</b><ul style="display:grid;gap:4px">${l.slice(0,6).map(x=>`<li>${esc(term(x))}</li>`).join('')}</ul>${form.fix?`<p style="margin:8px 0">I can move the dates so that everything fits.</p><button type="button" class="b" data-do="repair">Move the dates and save</button>`:''}</div>`;$('ok').textContent=sure?'It is right, save':'Save';$('formerr').scrollIntoView({block:'nearest'});return false};
function newId(k,name,old){const p={job:'job:',supplier:'sup:',crew:'crew:'}[k]+name.toLowerCase();return old||p}
// Days off in the form for a person: the ones that are kept, and one new stretch.
function offRead(x){const keep=[...$('form').querySelectorAll('[data-offkeep]')],gone=new Set(keep.filter(i=>!i.checked).map(i=>i.dataset.offkeep)),l=(x?.off||[]).filter(o=>!gone.has(o.join())),a=$('form').elements.offfrom.value,b=$('form').elements.offto.value||a;if(a&&b>=a)l.push([a,b]);return l.length?l:undefined}
function submit(fix){
  form.fix=false;
  const f=Object.fromEntries(new FormData($('form')));let th=clone(W.things);const {k,id}=form,bad=[],num=(v,l)=>{v=(v||'').trim().replace(/^\$ ?/,'').replace(/,/g,'');if(!v)return undefined;if(!/^\d+(\.\d+)?$/.test(v)){bad.push(`${l} should be a number.`);return undefined}return+v};
  for(const n in f)f[n]=f[n].trim();
  const taken=n=>th[k].some(o=>o.id!==id&&(k==='order'?o.id:o.name).toLowerCase()===n.toLowerCase());
  const nm=k==='order'?f.id:f.name;if(!nm)bad.push('It needs a '+(k==='order'?'number.':'name.'));else if(taken(nm))bad.push(`"${nm}" is already there.`);
  let x=id&&th[k].find(o=>o.id===id);const put=v=>{if(x)Object.assign(x,v);else th[k].push(x=v)};
  if(k==='crew')put({id:newId(k,f.name,id),name:f.name,standin:num(f.standin,'The cost'),many:f.many?true:undefined,off:offRead(x)});
  if(k==='supplier')put({id:newId(k,f.name,id),name:f.name,sells:f.sells.toLowerCase(),lead:num(f.lead,'Lead time'),price:num(f.price,'Price')});
  if(k==='order'){const was=id;if(!f.due)bad.push('Due is blank.');if(!f.supplier)bad.push(`Choose ${an(lw('supplier'))}.`);if(!f.step)bad.push(`Choose what it is needed for.`);put({id:f.id,name:f.name||'Order '+f.id,supplier:f.supplier,step:f.step,due:f.due,cost:num(f.cost,'Cost')});if(was&&was!==f.id)sel=f.id}
  if(k==='job'){
    if(!f.promised)bad.push('Promised finish is blank.');const jid=newId(k,f.name,id);put({id:jid,name:f.name,customer:f.customer,address:f.address,promised:f.promised,fee:num(f.fee,'The late fee')||0,any:f.any?true:undefined,free:x?.free&&f.promised===x.promised?true:undefined});
    const rows=[...document.querySelectorAll('#ops .op[data-id]')].map(r=>({id:r.dataset.id,...Object.fromEntries([...r.querySelectorAll('[data-f]')].map(i=>[i.dataset.f,i.value.trim()])),after:[...new Set([...r.querySelectorAll('[data-after]')].map(i=>i.value).filter(Boolean))]}));if(!rows.length)bad.push(`It needs at least one step.`);
    let no=Math.max(0,...th.step.filter(s=>s.job===jid).map(s=>+s.id.split('/').pop()||0));const old=th.step.filter(s=>s.job===jid),kept=new Set(rows.map(r=>r.id));
    rows.forEach((r,i)=>{if(!r.name||!r.crew||r.crew==='+'||!r.start||!/^\d+$/.test(r.days)||+r.days<1)bad.push(`Step ${i+1} needs a name, a crew, a start date and whole ${plu(unit())}.`)});
    const lost=th.order.filter(o=>!o.arrived&&old.some(s=>s.id===o.step&&!kept.has(s.id)));if(lost.length)bad.push(`${lost.map(o=>o.id).join(', ')} is needed for a step you removed. Move or delete the order first.`);
    th.order=th.order.filter(o=>!old.some(s=>s.id===o.step&&!kept.has(s.id)));
    th.step=[...th.step.filter(s=>s.job!==jid),...rows.map(r=>({...(old.find(s=>s.id===r.id)||{id:`${jid}/${++no}`,job:jid}),name:r.name,crew:r.crew,start:r.start,days:+r.days,...('by'in r&&{by:r.by||undefined}),after:r.after.length?r.after:undefined}))];
    const cut=th.step.filter(s=>s.after?.some(w=>old.some(o=>o.id===w&&!kept.has(o.id))));if(cut.length)bad.push(`${cut.map(s=>s.name).join(', ')} waits for a step you removed. Change that first.`);
  }
  if(bad.length)return complain(bad);
  const was=new Set(issues(W.things).errors.map(e=>e.text));let r=issues(th),err=r.errors.filter(e=>!was.has(e.text));
  if(err.length){const m=repair(th),r2=m&&issues(m);if(r2&&!r2.errors.some(e=>!was.has(e.text))){if(fix){th=m;r=r2;err=[];x=th[k].find(o=>o.id===x.id)}else form.fix=true}}
  if(err.length){form.sure=null;return complain([...new Set(err.map(e=>e.text))])}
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

function doLoad(fix){
  const m=all.spaces.mine??=fresh('mine');m.raw={};for(const k in TABLES)m.raw[k]=$('t-'+k).value;m.rawDates=$('dates').value;m.answers??={};const words=$('rawwords').value,week=+$('rawweek').value;
  const r=loadTables({today:localDay(),week,dates:m.rawDates,tables:m.raw,answers:m.answers});
  if(!r.data&&r.draft&&!r.questions.length){const was=[W,word];W={...m,week};const f=repair(r.draft.things);[W,word]=was;if(f){const again=loadTables({today:localDay(),week,dates:'',tables:toTables(f),answers:{}});if(!again.errors.length){if(fix===true){r.data={things:f};r.notes.push('Dates that clashed were moved.')}else r.fix=true}}}
  if(r.data){all.cur='mine';W=m;m.words=words;m.week=week;m.ev=null;m.fixes=[];for(const l of Object.values(r.data.things))for(const x of l)delete x.row;
    // Questions already answered about dates stay answered, though the tables are now numbered by the page.
    change('Loaded files',r.data.things,r.notes);for(const q of loadTables({today:localDay(),week,dates:'',tables:toTables(m.things),answers:{}}).questions)m.ok[q.key]='yes';
    m.raw={};m.answers={};result='';view='map';sel='';tab='what';open=false;done=null;draw();toast(`Loaded ${pl(r.data.things.job.length,lw('job'))}.${r.notes.length?' See the notes in History.':''}`,true);return}
  asked=r.questions;const n=r.errors.length;
  result=(n?`<div class="err"><b>${pl(n,'thing')} to fix. Nothing is loaded until the tables hold together.</b><ul>${r.errors.slice(0,40).map(e=>`<li><b>${term(cap(e.table))}${e.row?', row '+e.row:''}:</b> ${esc(e.text)}</li>`).join('')}</ul>${n>40?`<p>And ${n-40} more.</p>`:''}${r.fix?'<p style="margin:8px 0">Only the dates clash. I can move them so that everything fits.</p><button class="b go" data-do="loadfix">Load it and move the dates</button>':''}</div>`:'')+(asked.length?`<div class="err" style="border-color:var(--warn);margin-top:10px"><b>${pl(asked.length,'question')} for you</b>${asked.map((q,i)=>`<label>${term(cap(q.table))}, row ${q.row}: ${esc(q.text)}<select id="a${i}"><option value="">Choose</option>${q.fits.map(f=>`<option value="${esc(f.id)}">${esc(f.name)}</option>`).join('')}</select></label>`).join('')}<div class="row"><button class="b go" data-do="answer">Continue</button><button class="b" data-do="reask">Ask me everything again</button></div></div>`:Object.keys(m.answers).length?'<div class="row" style="margin-top:8px"><button class="b" data-do="reask">Ask me the questions again</button></div>':'');
  $('result').innerHTML=result;save();$('result').scrollIntoView({block:'start'});
}
// Excel's plain CSV is not UTF-8. Reading it as UTF-8 would spoil every accent.
const decode=b=>{const u=new Uint8Array(b);if(u[0]===255&&u[1]===254)return new TextDecoder('utf-16le').decode(b);try{return new TextDecoder('utf-8',{fatal:true}).decode(b)}catch{return new TextDecoder('windows-1252').decode(b)}};
async function files(l){const say=[],m=all.spaces.mine??=fresh('mine');for(const f of l){if(f.size>2e6){say.push(`${f.name} is too big.`);continue}if(/\.xlsx?$/i.test(f.name)){say.push(`${f.name} is an Excel file. Open it under Add a list.`);continue}const t=decode(await f.arrayBuffer()),k=kindOf(t);if(k){$('t-'+k).value=t;m.raw[k]=t;say.push(`${f.name} is the ${k} table.`)}else say.push(`${f.name} has no headings I know. Compare them with the boxes below.`)}$('filesaid').textContent=say.join(' ')}
// On claude.ai a page may save files only through this. Anywhere else a normal download works.
let saver;window.claude?.use?.('downloads').then(x=>saver=x,()=>{});
async function out(k){const t=toTables(active(W.things))[k];if(!t)return toast('That table is empty.');return give(k+'.csv','text/csv','\uFEFF'+t)}
async function give(name,type,data){const t=data.replace(/^\uFEFF/,'');
  if(window.claude?.use){try{if(saver){await saver.save({filename:name,data});return}}catch{}
    $('dlg').innerHTML=`<form method="dialog"><h2>${name}</h2><p>This page can’t save files here. Copy the text and keep it in a file with this name.</p><textarea readonly id="outtext" style="height:260px">${esc(t)}</textarea><div class="row"><button type="button" class="b go" data-do="copyout">Copy</button><button class="b">Close</button></div></form>`;return $('dlg').showModal()}
  const u=URL.createObjectURL(new Blob([data],{type})),a=document.createElement('a');a.href=u;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),2000);toast(`${name} is on its way to your downloads.`)}
const DO={
  alldone:()=>{const ids=new Set(overdue().map(s=>s.id)),th=clone(W.things);for(const s of th.step)if(ids.has(s.id))s.done=true;change(`${pl(ids.size,lw('step'))} done`,th);draw();toast('Good. The plan is up to date.',true)},
  autodate:autoDate,repair:()=>{if(form?.fix)submit(true)},loadfix:()=>doLoad(true),makeplan:makeIt,
  sample:()=>{W.draft={...W.draft,text:EXAMPLE,columns:{}};draw();$('plan').focus()},cleardraft:()=>{W.draft={};book=null;draw();$('plan').focus()},
  addlist:()=>{all.cur='mine';view='quick';sel='';open=false;run=null;draw()},copyfile:()=>give('argus-plan.json','application/json',JSON.stringify(packed())),link:shareLink,calendar:()=>give('argus-calendar.ics','text/calendar',ics()),openshared:()=>{const v=arrived;arrived=null;$('dlg').close();openPlan(v)},
  undo:()=>{const i=W.log.findIndex(l=>l.was);if(i>=0)back(i)},
  plan:()=>solve(),skip:()=>finish(),
  wrong:()=>{bad.k='';wrong()},help,tour:()=>{wipe=first||gate?.first;if($('dlg').open)$('dlg').close();leg(0);leaveGate()},enter:()=>leaveGate(),gate:()=>{if($('dlg').open)$('dlg').close();if(tour!==null)endTour();openGate(true,true)},shut:()=>{open=false;sel='';draw()},mine:()=>{leaveGate();if($('dlg').open)$('dlg').close();all.cur='mine';view='week';wk=0;run=null;sel='';done=null;open=false;draw()},
  precheck:()=>{const x={today:today(),week:W.week,things:W.things};notes(x,x)},
  weekcopy:()=>copy(weekText()),weekprint:()=>print(),sayok:()=>sayDo(),sayall:()=>sayDo(true),ask:()=>{const v=bad.id,n=bad.days;$('dlg').close();if(v)attempt(bad.k==='order'?{orders:[v],days:n}:bad.k==='crew'?{crew:v,days:n,...(bad.from>today()&&{from:bad.from})}:{step:v,days:n})},
  nofix:()=>{W.fixes=[];doneMsg='';draw()},
  drop:()=>{open=false;sel='';run=null;W.ev=null;W.fixes=[];doneMsg='';draw()},
  keep:()=>{W.ideas.push({name:cap(evText())+(W.fixes.length?`, with ${W.fixes.length===1?'1 fix':W.fixes.length+' fixes'}`:', no fixes'),ev:W.ev,fixes:W.fixes});draw();toast('Kept. Compare it under More, Compare plans.')},
  commit:()=>{run=null;const text=evText(),t=todo(),next=M.apply(W.ev,W.fixes,word.extra).things,more=[...W.fixes.map(fixText),`${pl(R.total.steps,lw('step'))} moved. ${R.total.late?pl(R.total.late,lw('job'))+' late':`Every ${lw('job')} on time`}`];for(const s of next.step)delete s.held;rest(W.things,next);t.before={today:today(),week:W.week,things:W.things};t.after={things:next};change(text,next,more,{...(W.ev.say&&{say:W.ev.say}),...(W.fixes.length&&{fix:W.fixes.map(fixText)})});W.log[0].plan=true;W.ev=null;W.fixes=[];doneMsg='';done=t;tab='what';draw();open=true;draw();toast('The schedule is updated.',true)},
  sooner:()=>{const g=gain();if(!g)return;const f=[{kind:'sooner'}];W.fixes=f;R=g;const t=todo(),next=M0.apply({},f).things;W.fixes=[];rest(W.things,next);t.before={today:today(),week:W.week,things:W.things};t.after={things:next};change(`Open ${plu(lw('step'))} start sooner`,next,[`${pl(base.total.lateDays+base.total.missed,'late day')} before, ${g.total.lateDays+g.total.missed} after`]);W.log[0].plan=true;done=t;tab='what';open=true;draw();toast('The schedule is updated.',true)},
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
  const b=e.target.closest('[data-do],[data-view],[data-flat],[data-cam],[data-ask],[data-pick],[data-wk],[data-days],[data-leg],[data-open],[data-by],[data-zoom],[data-kind],[data-try],[data-got],[data-done],[data-list],[data-any],[data-fix],[data-unfix],[data-edit],[data-new],[data-say],[data-idea],[data-noidea],[data-back],[data-notes],[data-out],[data-why],[data-askwho],[data-delop],[data-spot],[data-sel]');if(!b||b.disabled)return;const D=b.dataset;
  if(D.do)return DO[D.do]();
  if(D.wk){wk=D.wk==='0'?0:wk+ +D.wk;return draw()}
  if(D.pick){said.path.push(+D.pick);$('sayout').innerHTML=sayHtml();return $('sayout').querySelector('button')?.focus()}
  if(D.spot){clearTimeout(gate?.play);return gateSpot(+D.spot)}
  if(D.view){view=D.view;open=false;if(tour!==null)return;draw();if(innerWidth<=820)scrollTo(0,0);return}
  if(D.flat){flat=D.flat==='true';return draw()}if(D.cam)return D.cam==='reset'?stage.reset():stage.zoom(D.cam==='in'?1.2:.83);if(D.ask){bad={k:D.ask,id:'',from:'',days:{order:5,crew:3,step:2}[D.ask]};wrong();return $('askwhat')?.focus()}if(D.days){bad.days=+D.days;wrong();return $('dlg').querySelector(`[data-days="${D.days}"]`).focus()}
  if(D.leg){if(D.leg==='end')return endTour();if(+D.leg>3){endTour();return DO.mine()}return leg(+D.leg)}if(D.open){tab=D.open;open=true;sel=tab==='what'?'':sel;return draw()}
  if(D.by){by=D.by;return draw()}if(D.zoom){zoom=+D.zoom;return draw()}if(D.kind){kind=D.kind;filter='';return draw()}
  if(D.try)return attempt(JSON.parse(D.try));
  if(D.got){const th=clone(W.things),o=th.order.find(x=>x.id===D.got);o.arrived=!o.arrived;change(`${o.id} ${o.arrived?'arrived':'has not arrived after all'}`,th);draw();return toast(o.arrived?`${o.id} is ticked off.`:'Back on the list.',true)}
  if(D.any){W.draft.any=D.any==='true';return readout()}
  if(D.done){const th=clone(W.things),s=th.step.find(x=>x.id===D.done);s.done=!s.done||undefined;change(`${stepName(s.id)}: ${s.done?'done':'not done after all'}`,th);if(W.ev?.step===s.id)W.ev=null;draw();return toast(s.done?`${s.name}: done.`:'Back in the plan.',true)}
  if(D.list){const l=(M.lineUp[D.list]||[]).filter(s=>R.end[s]>M.now);return copy(`${T[D.list].name}\n`+l.map(s=>`- ${stepName(s)}: ${R.end[s]-R.start[s]>1?`${d(R.start[s])} to ${d(R.end[s]-1)}`:d(R.start[s])}`).join('\n'))}
  if(D.fix){W.fixes.push(offers[D.fix].fix);doneMsg='';run=null;return draw()}
  if(D.unfix){const l=W.fixes.filter((_,i)=>i!=D.unfix);if(M.play(W.ev,l)){W.fixes=l;doneMsg='';run=null}else doneMsg='That fix has to stay while a later one depends on it.';return draw()}
  if(D.edit)return edit(kindOfId(D.edit)==='step'?'job':kindOfId(D.edit),kindOfId(D.edit)==='step'?T[D.edit].job:D.edit);
  if(D.new)return edit(D.new);
  if(D.say)return copy(done.say[D.say][1]);
  if(D.idea){const i=W.ideas[D.idea];W.ev=clone(i.ev);W.fixes=clone(i.fixes);tab='what';view='map';open=false;done=null;return draw()}
  if(D.noidea){W.ideas.splice(D.noidea,1);return draw()}
  if(D.why)return copy(recText(D.why));if(D.askwho){const l=overdue().filter(s=>s.crew===D.askwho);return copy(`Hi ${T[D.askwho].name}, ${l.length===1?'is this':'are these'} done?\n`+l.map(s=>`- ${stepName(s.id)}${T[s.job].free?'':` (${T[s.job].name===s.name?'':T[s.job].name+' is '}due ${day(T[s.job].promised)})`}`).join('\n'))}
  if(D.back)return back(+D.back);if(D.notes){const i=+D.notes;return notes({today:today(),week:W.week,things:W.log[i].was},{things:i?W.log.slice(0,i).reverse().find(l=>l.was)?.was||W.things:W.things})}if(D.out)return out(D.out);
  if('delop'in D)return b.closest('.op').remove();
  if(D.sel){sel=D.sel;tab='item';open=true;$('found').hidden=true;draw();[...$('main').querySelectorAll('[data-sel]')].find(n=>n.dataset.sel===sel)?.focus({preventScroll:true})}
});
document.addEventListener('submit',e=>{if(e.target===$('form')){e.preventDefault();submit()}});
document.addEventListener('change',e=>{const t=e.target;
  if(t.id==='space'){all.cur=t.value;sel='';done=null;doneMsg='';tab='what';result='';wk=0;if(view==='log'||view==='week'||view==='map'||view==='quick'||all.cur==='mine'&&!W2())view=all.cur==='mine'?'week':'map';run=null;open=false;return draw()}
  if(t.id==='askwhat'){bad.id=t.value;return}if(t.id==='askfrom'){bad.from=t.value;return}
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
  if(t.id==='planfile')return takeFile(t.files[0]);
  if(t.dataset.col){W.draft.columns={...W.draft.columns,[t.dataset.col]:t.value};if(t.value)for(const c in W.draft.columns)if(c!==t.dataset.col&&W.draft.columns[c]===t.value)W.draft.columns[c]='';return readout()}
  if(t.id==='sheet'){W.draft.text=toText(book[t.value].rows);W.draft.columns={};W.draft.sheet=+t.value;return draw()}
  if(t.dataset.opt){const k=t.dataset.opt,v=t.type==='checkbox'?t.checked:t.value;if(k==='week')W.week=+v;else W.draft[k]=v===''?undefined:v==='true'?true:v==='false'?false:v;return readout()}
  if(t.id==='files')return files(t.files);if(t.value==='+')return addNamed(t.name==='supplier'?'supplier':'crew',t);
});
$('dlg').addEventListener('close',()=>{first=false});
let raf;document.addEventListener('input',e=>{const t=e.target;
  if(t.id==='days'){W.ev.days=+t.value;W.fixes=[];run=null;doneMsg='';cancelAnimationFrame(raf);raf=requestAnimationFrame(()=>{draw();$('days')?.focus()})}
  if(t.id==='sayit'){said={text:t.value,path:[],rest:''};clearTimeout(sayT);sayT=setTimeout(()=>{if($('sayout'))$('sayout').innerHTML=sayHtml()},250);return}
  if(t.id==='plan'){W.draft={...W.draft,text:t.value};if(!t.value)W.draft.columns={};clearTimeout(readT);readT=setTimeout(readout,200);return}
  if(t.id==='filter'){filter=t.value;$('rows').innerHTML=tbody(rowsOf(kind)[1])}
  if(t.id==='q'){const q=t.value.trim().toLowerCase(),l=[];if(q)for(const k in KIND)for(const x of W.things[k]){const s=k==='order'?orderName(x)+' '+T[x.supplier].name:k==='step'?stepName(x.id):x.name+' '+(x.customer||'');if(s.toLowerCase().includes(q))l.push([x.id,k,k==='order'?orderName(x):k==='step'?stepName(x.id):x.name])}
    $('found').hidden=!q;$('found').innerHTML=l.slice(0,12).map(([id,k,n])=>`<button data-sel="${esc(id)}"><span class="grow">${esc(n)}</span><span class="soft small">${kindWord(k)}</span></button>`).join('')||'<p class="pad soft">Nothing found.</p>'}
});
document.addEventListener('keydown',e=>{if(e.key==='/'&&!/INPUT|TEXTAREA|SELECT/.test(e.target.tagName)&&!$('dlg').open){e.preventDefault();if(view!=='map')$('q').focus()}if(e.key==='Escape'&&open&&!$('dlg').open){DO.shut()}if(e.key==='Escape')$('found').hidden=true;if(e.key==='Enter'&&e.target.id==='q')$('found').querySelector('button')?.click()});
document.addEventListener('toggle',e=>{const f=e.target.dataset?.fold;if(f)folds[f]=e.target.open;const j=e.target.dataset?.job;if(j&&e.target.open&&sel!==j){sel=j;draw()}},true);
const ro=new ResizeObserver(lines);ro.observe($('main'));let wide=innerWidth>820;addEventListener('resize',()=>{if(wide!==innerWidth>820){wide=!wide;draw()}});
// Another tab of this browser changed the plan: take it over, so that neither tab writes over the other.
function sync(){if(tour!==null)return false;try{const s=localStorage.getItem(KEY),v=JSON.parse(s);if(!v?.spaces||JSON.stringify(v.spaces)===JSON.stringify(all.spaces))return false;const cur=all.cur;all=v;all.cur=cur;if(done&&view!=='quick')done=null;run=null;return true}catch{return false}}
addEventListener('storage',e=>{if(e.key!==KEY||!sync())return;if($('dlg').open)return prep();quiet=true;draw();quiet=false});
document.addEventListener('visibilitychange',()=>{if(!document.hidden)sync();if(!document.hidden&&!W.today&&!$('dlg').open&&view!=='data')draw()});
$('brand').innerHTML=MARK+`<span>${NAME}</span>`;if(all.cur==='mine')view='week';draw();eyes();document.fonts?.ready.then(lines);
for(const k of['dragover','drop'])document.addEventListener(k,e=>{if(!$('plan'))return;e.preventDefault();if(k==='drop'&&e.dataTransfer.files[0])takeFile(e.dataTransfer.files[0])});
addEventListener('hashchange',readLink);
if(/^#plan=/.test(location.hash))readLink();
else openGate(fresh1);
