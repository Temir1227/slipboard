// Cases two critics wrote against the version before this one.
const test=require('node:test'),assert=require('node:assert'),path=require('node:path');
const here=f=>{const a=path.join(__dirname,'..',f);return require('fs').existsSync(a)?a:path.join(__dirname,f)};
const {checkNotes}=require(here('notes.js')),reader=require(here('model.js'));
const step=(id,job,no,name,start)=>({id,no,name,job,crew:'c',start,days:1});
const plan=k=>({today:'2027-03-01',week:7,things:{supplier:[],order:[],crew:[{id:'c',name:'Team'}],job:[{id:'k',name:'Kitchen reno',promised:'2027-06-30'},{id:'w',name:'Lena wedding',promised:'2027-06-30'}],
 step:[['1.1','k',1,'Order tiles',9,16],['1.2','k',2,'Lay floor',12,19],['1.3','k',3,'Fit oven',18,25],['1.4','k',4,'Paint walls',15,22],['2.1','w',1,'Dress fitting',17,24],['2.2','w',2,'Ceremony',20,27]].map(([a,j,n,s,x,y])=>step(a,j,n,s,'2027-03-'+String(k?y:x).padStart(2,'0')))}});
const ask=t=>checkNotes(plan(0),plan(1),t,{reader}).filter(x=>x.kind==='date'),sure=t=>ask(t).filter(x=>x.sure).map(x=>x.step).sort();
const never=(name,lines)=>test(name,()=>{for(const l of lines)assert.deepEqual(sure(l),[],l)});
never('a line that says "not" is never sure',['wedding: dress fitting is not on 3/17','kitchen: paint walls 3/15 is off']);
never('a line about something finished is never sure',['wedding: did the dress fitting on 3/17, went great','kitchen: Order tiles 3/9, done!','kitchen: we finished lay floor 3/12']);
never('a line that already says it moved is never sure',['kitchen: lay floor slid off 3/12','wedding: ceremony was supposed to be 3/20']);
never('another event with a word of the step is never sure',['my cousin has her dress fitting 3/17 too, different wedding','kitchen: oven sale ends 3/18']);
test('two steps in one line are both found',()=>assert.deepEqual(sure('kitchen: lay floor 3/12 & fit oven 3/18'),['1.2','1.3']));
test('a list keeps every slipped step when the slips are a week apart',()=>assert.deepEqual(sure('Kitchen reno\nOrder tiles 3/9\nLay floor 3/12\nPaint walls 3/15\nFit oven 3/18'),['1.1','1.2','1.3','1.4']));
test('dates in words are read',()=>assert.deepEqual(ask('wedding: dress fitting on march seventeenth').map(x=>x.step),['2.1']));
test('every date result says why',()=>{for(const l of ['kitchen: lay floor 3/12','kitchen: something 3/12','wedding: dress fitting is not on 3/17'])for(const x of ask(l))assert.ok(x.why,l)});
never('a question or an if is never sure',['kitchen: what if we lay floor 3/12 instead','kitchen: can we fit oven 3/18 or is that too soon?']);
test('the big day itself is shown, not dropped',()=>assert.ok(ask('wedding 3/20').length));
test('spoken dates are read',()=>{for(const l of ['wedding: dress fitting before the seventeenth','wedding: dress fitting march seventeen','wedding: dress fitting is wednesday the seventeenth'])assert.deepEqual(ask(l).map(x=>x.step),['2.1'],l)});
test('in a chat the topic can stand one message earlier',()=>{
  const f=ask('3/1/27, 6:41 PM - Dana: kitchen: when does he put the oven in?\n3/1/27, 7:05 PM - Rob: thursday 3/18\n3/1/27, 7:06 PM - Dana: ok the 18th then');
  assert.deepEqual(f.map(x=>[x.line,x.step,x.sure,x.from]),[[2,'1.3',false,1],[3,'1.3',false,2]])});
test('day-first dates are seen from the chat itself',()=>assert.deepEqual(ask('01.03.27, 18:10 - Dana: kitchen: lay floor 12.03.').map(x=>x.step),['1.2']));
test('the review lists every moved step and the dated lines nobody could place',()=>{const {reviewNotes}=require(here('notes.js'));
  const r=reviewNotes(plan(0),plan(1),'kitchen: lay floor 3/12\nchoir 3/17',{reader});
  assert.equal(r.steps.length,6);assert.deepEqual(r.steps.find(s=>s.step==='1.2').lines,[1]);assert.ok(r.rest.every(x=>x.line===2));assert.deepEqual(r.found,ask('kitchen: lay floor 3/12\nchoir 3/17'))});
test('with two projects a clear line is still sure when only one step had that day',()=>assert.deepEqual(sure('the tiler puts the floor down on 3/12'),['1.2']));
never('somebody else\'s plan on the same day is never sure',['the ballet has their dress fitting on 3/17 too','that other team tests the oven 3/18 too']);
test('a bare day and a European date are read',()=>{for(const l of ['kitchen: lay floor 12th','kitchen: lay floor 12. March','kitchen: fit oven 18/3'])assert.equal(ask(l).length,1,l)});
test('a yes under an old date is shown, a thumbs up is not',()=>{const f=ask('3/1/27, 6:41 PM - Dana: kitchen: lay floor 3/12?\n3/1/27, 7:05 PM - Rob: Correct\n3/1/27, 7:06 PM - Dana: 👍');assert.deepEqual(f.map(x=>[x.line,x.sure]),[[1,true],[2,false]])});
test('a chat copied without dates is read by its name lines',()=>{const f=ask('Dana  6:41 PM\nkitchen: when does he put the oven in?\nRob  7:05 PM\n3/18');assert.deepEqual(f.map(x=>[x.line,x.step,x.sure]),[[4,'1.3',false]])});
test('a date before "in the morning" or a closing quote is not inches',()=>{for(const l of ['kitchen: fit oven 3/18 in the morning','kitchen: store wrote "fit oven 3/18"'])assert.deepEqual(sure(l),['1.3'],l);assert.deepEqual(ask('kitchen: fit oven 3/18 in screws'),[]);assert.deepEqual(ask('kitchen: fit oven 3/18" screws'),[])});
never('"I have a" is never sure without a project',['I have a dress fitting on 3/17']);
test('hidden marks from a phone export are ignored',()=>{assert.deepEqual(ask('\u200e[3/18/27, 9:16:00 AM] Kofi: kitchen fit oven photo'),[]);assert.deepEqual(ask('\u200e[3/1/27, 9:16:00 AM] Kofi: kitchen: fit oven 3/18').map(x=>x.step),['1.3'])});
test('several messages under one name are all read',()=>assert.deepEqual(ask('Kofi  9:16 AM\nnice\nso kitchen: fit oven 3/18?\nJules  9:17 AM\nyep').map(x=>x.line),[3,5]));
never('my own thing or another group\'s thing on that day is never sure',['my dress gets cleaned 3/17','the choir has its ceremony on 3/20','my oven warranty expires 3/18']);
test('a weekday with a dotted date is read when the weekday fits',()=>{assert.deepEqual(sure('kitchen: lay floor friday 12.3'),['1.2']);assert.deepEqual(ask('kitchen: lay floor monday 12.3'),[])});
