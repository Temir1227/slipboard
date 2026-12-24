// node --test tests/wedding.notes.test.js   Made-up wedding notes, read with the small model.
const test=require('node:test'),assert=require('node:assert/strict'),path=require('path'),up=f=>require(path.join(__dirname,'..',f));
const {checkNotes}=up('notes.js'),reader=up('model.js'),plan=require('./wedding.plan.json');
const sure=t=>checkNotes(plan.before,plan.after,t,{reader}).filter(f=>f.sure).map(f=>f.now);
// note, and the new date it should give, or null when nothing is out of date
const notes=[
  ['Dress: Anna sees it on for the first time May 18','2027-05-21'],
  ['Mom puts sweets into the gift bags on May 26','2027-05-27'],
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
// Known miss: the model isn't sure here, so the line goes under "Check these" with the right new date.
test('a loose flower note is shown, but not as sure',()=>{const f=checkNotes(plan.before,plan.after,'Flowers: go see roses and tulips May 28',{reader});assert.equal(f.length,1);assert.equal(f[0].now,'2027-05-29');assert.equal(f[0].sure,false)});
