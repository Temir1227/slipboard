// Shapes that real emails have. The sentences here are made up.
const test=require('node:test'),assert=require('node:assert'),path=require('node:path'),fs=require('node:fs');
const here=f=>{const a=path.join(__dirname,'..',f);return fs.existsSync(a)?a:path.join(__dirname,f)};
const {checkNotes,checkWeekdays,reviewNotes}=require(here('notes.js')),reader=require(here('model.js'));
const st=(id,job,no,name,start)=>({id,no,name,job,crew:'c',start,days:1});
const plan=k=>({today:'2027-03-01',week:7,things:{supplier:[],order:[],crew:[{id:'c',name:'Team'}],job:[{id:'h',name:'House move',promised:'2027-06-30'},{id:'b',name:'Book club',promised:'2027-06-30'}],
 step:[['1.1','h',1,'Movers come',12,19],['1.2','h',2,'Hand over the keys',18,25],['1.3','h',3,'Internet installed',18,22],['2.1','b',1,'Dinner with the author',16,23]].map(([a,j,n,s,x,y])=>st(a,j,n,s,'2027-03-'+(k?y:x)))}});
const ask=t=>checkNotes(plan(0),plan(1),t,{reader}).filter(x=>x.kind==='date'),brief=t=>ask(t).map(x=>[x.line,x.step,x.sure]);
const mail=(subject,body)=>`From: ann\nSent: Monday, March 1, 2027 09:12\nSubject: ${subject}\n${body}`;
test('the subject says what a bare date is for',()=>assert.deepEqual(brief(mail('Dinner with the author','Tuesday, 3/16')),[[4,'2.1',true]]));
test('a subject from an older mail is not used for the next one',()=>assert.deepEqual(brief(mail('Dinner with the author','See you there.')+'\n\n'+mail('Lunch','Tuesday, 3/16')).filter(x=>x[2]),[]));
test('a sentence broken over two lines is read as one',()=>assert.deepEqual(brief(mail('Hello','I spoke to the company again and the truck and the movers will\ncome on March 12.')).map(x=>x.slice(0,2)),[[5,'1.1']]));
test('the head of an older forwarded mail is no plan date',()=>assert.deepEqual(brief(mail('Movers','Ann Lee 03/12/2027 12:44 PM')),[]));
test('two steps that left the same day are not mixed up for sure',()=>{for(const x of ask('the internet guy brings the keys 3/18'))assert.equal(x.sure,false)});
test('a vague word is not enough to be sure',()=>assert.ok(ask('book club: meeting 3/16').every(x=>!x.sure||x.by==='model')));
test('a weekday that does not fit its date is found',()=>{const f=checkWeekdays('Lunch is on Tuesday, June 6.\nParty Sat 6/5\nMonday - Friday, June 7-11\nJune 7 Monday, June 8 Tuesday','2027-05-20');assert.deepEqual(f.map(x=>[x.line,x.day]),[[1,'Sunday']])});
test('the day of the email counts for a year that is not given',()=>assert.deepEqual(checkWeekdays('Sent: Friday, June 1, 2001 09:12\nMeet me Wednesday, June 6','2027-01-01'),[]));
test('the review carries the odd dates',()=>assert.equal(reviewNotes(plan(0),plan(1),'Dinner on Friday, March 16',{reader}).odd.length,1));
test('a time is not read as a year, and 99 is 1999',()=>assert.deepEqual(checkWeekdays('Saturday, December 26, 1130 am\nSunday, May 20, 1930','2026-12-01').concat(checkWeekdays('Thursday 10/14/99','1999-10-01')),[]));
test('a wrong year is still found',()=>assert.equal(checkWeekdays('Tuesday, February 5, 2001','2002-02-01').length,1));
