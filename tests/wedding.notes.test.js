// node --test tests/wedding.notes.test.js   Made-up wedding notes, read with the small model.
const test=require('node:test'),assert=require('node:assert/strict'),path=require('path'),up=f=>require(path.join(__dirname,'..',f));
const {checkNotes}=up('notes.js'),reader=up('model.js'),plan=require('./wedding.plan.json');
const sure=t=>checkNotes(plan.before,plan.after,t,{reader}).filter(f=>f.sure).map(f=>f.now);
// note, and the new date it should give, or null when nothing is out of date
const notes=[
  ['Dress: Anna sees it on for the first time May 18','2027-05-21'],
  ['Suits: tailor measures the boys 5/24','2027-05-25'],
  ['Bridesmaid dresses go on the sewing machine 5/18','2027-05-19'],
  ['Candles and ribbon: make the table pieces May 23','2027-05-24'],
  ['Cake goes in the oven May 30',null],
  ['Rings: collect them from the jeweler May 15',null],
  ['Dress photo goes to grandma May 18',null],
  ['Gift bags: thank the shop May 26',null],
  ['Table plan: work out who sits where May 13',null],
];
for(const [text,want] of notes)test(text,()=>assert.deepEqual(sure(text),want?[want]:[]));
test('a loose flower note is read',()=>assert.deepEqual(sure('Flowers: go see roses and tulips May 28'),['2027-05-29']));
// Pasted chats and emails: 'tomorrow' counts from the day the message was written.
test('a pasted chat uses its own dates',()=>{
  assert.deepEqual(sure('[5/23/27, 6:02:11 PM] Leo: the boys get measured for the suits tomorrow at 4'),['2027-05-25']);
  assert.deepEqual(sure('5/21/27, 18:30 - Mom: gift bags: candy goes in on Wednesday'),['2027-05-27']);
  assert.deepEqual(checkNotes(plan.before,plan.after,'[5/18/27, 9:14:02 AM] Mom: hello everybody',{reader}),[]);
  assert.deepEqual(checkNotes(plan.before,plan.after,'Sent: Tuesday, May 18, 2027 9:00 AM',{reader}),[])});
test('without a written day, tomorrow is never sure',()=>assert.deepEqual(sure('Suits: the boys get measured tomorrow'),[]));
// Since round 2 the model asks more before it is sure, so this one stands under 'Check these' with the right step.
test('Mom puts sweets into the gift bags on May 26',()=>assert.ok(checkNotes(plan.before,plan.after,'Mom puts sweets into the gift bags on May 26',{reader}).some(f=>f.now==='2027-05-27')));
