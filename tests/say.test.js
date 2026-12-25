// node --test tests/say.test.js   One sentence about what happened, and what it is taken to mean.
const test = require('node:test'), assert = require('node:assert/strict');
const { createMap } = require('../engine.js'); require('../load.js'); const { readPlan, makePlan } = require('../plan.js'), { readSay } = require('../say.js');
const today = '2026-12-25', things = text => makePlan(readPlan(text, { today, week: 7 }), { today, week: 7 }).things;
// Short form of an answer: ids become names, a question becomes its options.
const short = (T, r) => { const n = Object.fromEntries(Object.values(T).flat().map(x => [x.id, x.name])), s = v => Array.isArray(v) ? v.map(s).join(' ') : n[v] ?? v, e = r.event; if (r.ask) return `? ${r.options.map(o => o[0]).join(' | ')}`; if (e) return `${s(e.crew || e.step || e.orders)} ${e.days}${e.later ? ' later' : ''}${e.from ? ' from ' + e.from : ''}`; if (r.no !== undefined) return 'no'; const k = ['done', 'got', 'give', 'promised', 'ordered', 'link'].find(k => r[k]); return `${k} ${s(r[k])}`; };
const check = (T, list) => { const m = createMap({ today, week: 7, things: T }); for (const [said, want] of list) { const r = readSay(said, { things: T, today, week: 7, end: id => m.toDate(m.planEnd[id] - 1) }), got = short(T, r); want instanceof RegExp ? assert.match(got, want, said) : assert.equal(got, want, said); } };
const fair = things(`School fair, by Jan 23:
- Design posters, Tom, 2 days
- Print posters, Tom, 1 day, after design posters
- Put up posters, Ana, 1 day, after print posters
- Paint booths, Dave, 3 days, needs paint from Hall Hardware on Dec 28
- Order prizes, Priya, 2 days
- Drinks, me, 1 day
- Book the bouncy castle, me, 1 day
- Set up tables, Sam, Jan 22
- Fair day, everyone, on Jan 23`);
test('a school fair', () => check(fair, [
  ['Ana is sick till Thursday', '? Back on Thu, Dec 31 | Away on Thu, Dec 31 too'], ['Ana is sick from Tuesday for 3 days', 'Ana 3 from 2026-12-29'], ['Ana is off Jan 4 to Jan 8', 'Ana 5 from 2027-01-04'], ['Priya is away next week', 'Priya 7 from 2026-12-28'], ["I can't make it tomorrow", 'Me 1 from 2026-12-26'], ["I'm sick", /^\? 1 \| 2/],
  ["Tom can't do the posters anymore", /Design posters.*Print posters/], ['Sam will do the drinks instead of me', 'give Drinks Sam'], ['bouncy castle cancelled', 'link Book the bouncy castle'],
  ['Dave needs 2 more days for the booths', 'Paint booths 2'], ['printer says Wednesday now', 'Print posters 3 later'], ['only half the prizes so far', /^\? 1/], ['posters are done', /Design posters.*Print posters.*Put up posters/], ['drinks are done', 'done Drinks'],
  ["paint hasn't come yet", /^\? 1/], ['the paint is coming Monday', 'no'], ['the paint comes on the 30th', 'Paint 2'], ['paint arrived', 'got Paint'], ['fair moved to the 30th', 'promised School fair 2026-12-30'],
  ['it might rain', 'no'], ['we need to get a first aid person', 'no'], ['hall only free from 3pm on the 22nd', 'no'], ['', 'no'], ['   ', 'no'], ['?!', 'no'],
]));
const homes = things(`Miller kitchen, by Jan 20
Demo, Mike, 2 days
Rough plumbing, Luis, 2 days, after demo
Tile, Luis, 3 days, after rough plumbing
Hang cabinets, Mike, 3 days, after tile
Countertop, Dave, 1 day, after hang cabinets
Tile delivered Jan 3 from Floor Depot
Cabinets delivered Jan 5 from Lowe's

Lopez bath, by Jan 25
Demo, Mike, 1 day
Tile, Luis, 4 days, after demo
Vanity, Mike, 1 day, after tile`);
test('two remodeling jobs with the same task names', () => check(homes, [
  ["Tile's not coming till the 12th", 'Tile 9'], ['Cabinets came in damaged', /^\? 1/], ['Failed rough inspection', /^\? 1/], ["Demo's done at Miller", 'done Demo'], ['Found rot, two more days', /Demo, Miller kitchen/], ["Dave can't make it Monday", 'Dave 1 from 2026-12-28'],
  ['Countertop guy pushed us a week', 'Countertop 7 later'], ['Lopez needs it by the 15th now', 'promised Lopez bath 2027-01-15'], ['tile at Lopez takes 2 days longer', 'Tile 2'], ["Lowe's says the cabinets ship a week late", 'Cabinets 7'], ['cabinets are here', 'got Cabinets'], ['tile takes 2 days longer', /Tile, Miller kitchen.*Tile, Lopez bath/],
]));
test('sentences that were once read the wrong way round', () => {
  check(fair, [["Sam can't do the shopping on Thursday, his daughter is ill", 'Sam 1 from 2026-12-31'], ['Priya got the prizes today', 'done Order prizes'], ['the paint is not late', 'no'], ['the booths are half done', /^\? 1/], ['prizes will take 2-3 days more', 'Order prizes 3'], ['Tom and Ana are sick tomorrow', 'Tom 1 from 2026-12-26']]);
  const kitchen = things(`Henderson kitchen, by Jan 20\nDemo, Mike, 3 days\nHang cabinets, Mike, 3 days, after demo\nTile, Rosa, 3 days, after hang cabinets\nCabinets delivered Jan 11 from Lowe's\nOak bath, by Jan 25`);
  check(kitchen, [["Lowe's says cabinets are 3 days early", 'ordered Cabinets 2027-01-08'], ['Demo is half done', /^\? 1/], ['Demo took 5 days', '? It is done | Not done, 2 more than planned'], ["Mike can't come Monday or Tuesday", 'Mike 2 from 2026-12-28'], ['cabinets are a day and a half late', 'Cabinets 2'], ['Cabinets moved from Jan 11 to Jan 14', 'Cabinets 3'], ['Rosa is out Tuesday but Mike can cover', 'Rosa 1 from 2026-12-29']]);
  const say = (s, T = kitchen) => readSay(s, { things: T, today, week: 7 }); assert.equal(say('Cabinets might be a week late').maybe, true); assert.deepEqual(say('Rosa is out Tuesday but Mike can cover').unused, ['mike']); assert.equal(say('demo is done and the cabinets came').rest, 'the cabinets came'); assert.equal(say('Tom and Ana are sick tomorrow', fair).rest, 'Ana are sick tomorrow');
  assert.deepEqual(say('fair moved to Feb 5', fair).also.length, 1); const two = say('The posters are printed and Priya got the prizes', fair); assert.equal(two.done, 'job:school fair/2'); assert.equal(two.rest, 'Priya got the prizes');
});
test('it takes one thing at a time and hands back the rest', () => { const r = readSay('demo at Lopez is finished. Tile comes Jan 9.', { things: homes, today, week: 7 }); assert.equal(r.done, 'job:lopez bath/1'); assert.equal(r.rest, 'Tile comes Jan 9.'); });
test('any text at all: never a crash, and never an answer about something that is not there', () => {
  let n = 7; const rnd = k => (n = n * 48271 % 2147483647) % k, W = "ana tom posters paint is are done sick till thursday the 12th 3 days more late comes arrived not can't Monday next week moved to by instead of demo miller tile . , ! ? <b> 0 400 days jan 9 13/45 émile 日本 until from back".split(' ');
  const ids = new Set(Object.values(fair).flat().map(x => x.id)); for (let i = 0; i < 6000; i++) { const s = Array.from({ length: 1 + rnd(9) }, () => W[rnd(W.length)]).join(' '), r = readSay(s, { things: fair, today, week: rnd(2) ? 7 : 5 }), walk = a => { if (a.options) return a.options.forEach(o => walk(o[1])); const e = a.event; if (e) { assert.ok(ids.has(e.crew || e.step || e.orders[0]), s); assert.ok(Number.isInteger(e.days) && e.days >= 1 && e.days <= 1000, s); } }; assert.ok(r, s); walk(r); }
});
const move = things(`House move, by Jan 14:
- Get the keys, me, on Jan 5
- Grandma takes the dog, Lily, on Jan 12
- Pack the kitchen, Tom, 3 days
- Order boxes, Tom, 1 day
- Moving day, everyone, on Jan 14`), trip = things(`Family trip, by Jan 20:
- Book the flights, Tom, 1 day
- Book the hotel, Tom, by Jan 8
- Pack bags, me, 1 day`);
test('a new date for a short task moves it and does not make it longer', () => {
  check(move, [['landlord says keys on the 8th', 'Get the keys 3 later'], ['Grandma can only take the dog on the 13th', 'Grandma takes the dog 1 later'], ['the keys are delayed 2 days', 'Get the keys 2 later'], ['packing the kitchen takes till Jan 2', /^(Pack the kitchen|\?)/],
    ['we have to move out by the 18th now', /2027-01-18/], ['the move is delayed to the 22nd', /2027-01-22/], ['we are moving on the 18th instead', /2027-01-18/], ['Moving day is Dec 20 now', 'no'], ['the kitchen is done except the plates', /^\? 1/]]);
  check(trip, [['the flight got moved to the 15th', /is later \| The thing itself/]]);
});
test('only the day a goal is about moves its due date', () => {
  const bath = things('Garcia bath, by Jan 20:\n- Tile, Joe, 3 days\n- City inspection, Pat, on Jan 15\n- Set toilet, Joe, on Jan 20');
  check(bath, [['Set toilet moved to Jan 25', 'Set toilet 5 later'], ['City inspection moved to Jan 21', 'City inspection 6 later']]);
  const r = readSay('City inspection moved to Jan 13', { things: bath, today, week: 7 }); assert.equal(r.keep, true); assert.equal(readSay('fair moved to the 30th', { things: fair, today, week: 7 }).keep, undefined);
});

test('things on the same day are offered to move along, as people do in real plans', () => {
  const k = things('| What | Who | When |\n|---|---|---|\n| Code freeze | Lead | Jan 12, 2027 |\n| rc.0 released | Branch Manager | Jan 19, 2027 |\n| Branch created | Branch Manager | Jan 19, 2027 |\n| Jobs created | Branch Manager | Jan 19, 2027 |\n| Docs freeze | Docs | Jan 26, 2027 |');
  const r = readSay('rc.0 released moved to Jan 21', { things: k, today, week: 7 }), n = Object.fromEntries(k.step.map(s => [s.id, s.name])); assert.equal(r.promised[1], '2027-01-21'); assert.deepEqual(r.also.map(x => n[x]).sort(), ['Branch created', 'Jobs created']);
});
