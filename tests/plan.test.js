// node --test tests/plan.test.js   Messy lists and tables, and the plans made from them.
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('fs'), path = require('path');
const { createMap } = require('../engine.js'), { load, toTables } = require('../load.js'), { readPlan, makePlan, readXlsx, toText, readDate, readDays } = require('../plan.js');
const today = '2027-01-04', go = (text, o = {}) => { const r = readPlan(text, { today, week: 7, ...o }), m = makePlan(r, { today, week: 7, ...o }); return { r, m, by: Object.fromEntries(m.tasks.map(t => [t.name, t])) }; };
// Every plan has to pass the same strict check as a loaded file, and stay still when nothing is wrong.
const holds = (m, o = {}) => { if (!m.things) return; const back = load({ today, week: 7, ...o, dates: '', answers: {}, tables: toTables(m.things) }); assert.deepEqual(back.errors, []); const map = createMap({ today, week: 7, ...o, things: m.things }); assert.deepEqual(map.play().start, map.planned); };

test('dates and lengths the way people write them', () => {
  for (const [v, want] of [['2027-01-09', '2027-01-09'], ['1/9', '2027-01-09'], ['1/9/27', '2027-01-09'], ['25/1', '2027-01-25'], ['Jan 9', '2027-01-09'], ['January 9th, 2027', '2027-01-09'], ['9 jan', '2027-01-09'], ['Sat 1/9/27', '2027-01-09'], ['12/20', '2026-12-20'], ['6/1', '2027-06-01'], ['today', today], ['tomorrow', '2027-01-05'], ['Friday', '2027-01-08'], ['next Monday', '2027-01-11'], ['2/30', null], ['soon', null], ['1/9/2027 0:00', '2027-01-09']]) assert.equal(readDate(v, today), want, v);
  assert.equal(readDate('9/1', today, 'dmy'), '2027-01-09');
  for (const [v, want] of [['2 days', 2], ['3', 3], ['1.5 days', 2], ['1 week', 7], ['two weeks', 14], ['4h', 1], ['12 hours', 2], ['half a day', 1], ['half day', 1], ['a day', 1], ['2d', 2], ['30 min', 1], ['long', null]]) assert.equal(readDays(v, 7), want, v);
  assert.equal(readDays('1 week', 5), 5);
});
test('a typed list with goals', () => {
  const { m, by } = go('Moving out, by Jan 12:\n- Pack the boxes, me, 3 days, needs boxes from U-Haul on Jan 5\n- Load the truck (Sam, 1 day, after pack the boxes)\n- Clean the old place, Dana, after load the truck\n\nNew place, by Jan 15\n- Paint the hall - me - 2 days, after Load the truck\n- Buy flour, eggs, butter, Mom\n- [x] Get the keys');
  holds(m); assert.deepEqual(m.tasks.map(t => [t.goal, t.name, t.who, t.start]), [['Moving out', 'Pack the boxes', 'Me', '2027-01-06'], ['Moving out', 'Load the truck', 'Sam', '2027-01-09'], ['Moving out', 'Clean the old place', 'Dana', '2027-01-10'], ['New place', 'Paint the hall', 'Me', '2027-01-10'], ['New place', 'Buy flour, eggs, butter', 'Mom', '2027-01-04']]);
  assert.deepEqual(m.things.job.map(j => j.promised), ['2027-01-12', '2027-01-15']); assert.deepEqual(m.things.order.map(o => [o.name, o.due]), [['Boxes', '2027-01-05']]); assert.match(m.notes.join(), /1 finished task/);
});
test('an order is only used when somebody wrote one', () => {
  let { m } = go('1. book venue\n2. send invites\n3. order cake 2 days\n4. set up by Friday'); holds(m); assert.deepEqual(m.tasks.map(t => t.start), ['2027-01-04', '2027-01-05', '2027-01-06', '2027-01-08']); assert.equal(m.things.step[3].after.length, 1);
  ({ m } = go('book venue, Ann\nsend invites, Bo\norder cake, Cy, 2 days')); holds(m); assert.deepEqual(m.tasks.map(t => t.start), [today, today, today]);
});
test('a deadline, a day, a name in the middle, and days away', () => {
  const { r, m, by } = go('Winter fair, by Jan 23:\n- Order the bounce house, Lena, by Jan 9, $250 deposit\n- Print flyers, Tom, 3 days\n- Get snacks, Ana, on Jan 21\n- Set up tables Jan 23, everyone\n- Tom is on vacation Jan 5 to Jan 9\n- Me out Jan 11-12'); holds(m);
  assert.deepEqual([by['Order the bounce house, $250 deposit'].who, by['Order the bounce house, $250 deposit'].start], ['Lena', today]); assert.equal(by['Get snacks'].start, '2027-01-21'); assert.deepEqual([by['Set up tables'].start, by['Set up tables'].who], ['2027-01-23', 'Everyone']);
  assert.deepEqual([by['Print flyers'].start, by['Print flyers'].end], [today, '2027-01-11']); assert.deepEqual(r.off.map(o => [o.who, o.from, o.to]), [['Tom', '2027-01-05', '2027-01-09'], ['Me', '2027-01-11', '2027-01-12']]); assert.equal(m.tasks.length, 4);
});
test('it says when something is not a plan, and does not say so about a plan', () => {
  for (const t of ['hello how are you\nthanks for everything', 'timeStamp,AccX,AccY,GyrX\n2000,-679,1030,-25\n2010,-729,1030,-7\n2020,-700,1031,-9']) assert.ok(go(t).r.odd || !go(t).m.things, t);
  for (const t of ['milk\neggs\nbread', 'Task,Owner,Days\nPack,me,2\nLoad,Sam,1', 'Paint the wall, Ann\nFix the door', 'Aufgabe;Verantwortlich;Dauer\nMalen;Anna;2 days\nPutzen;Bernd;1 day']) assert.equal(go(t).r.odd, '', t);
});
test('a heading is only believed when the cells agree', () => {
  let x = go('task,start,deadline_hours,duration (hours),owner\nPaint,1,40,16,Ann\nSand,2,50,4,Bo\nWash,3,60,30,Ann'); assert.deepEqual(x.m.tasks.map(t => [t.name, t.days, t.due]), [['Paint', 2, null], ['Sand', 1, null], ['Wash', 4, null]]);
  x = go('Milestone,Owner,DueDate,NextAction\nSign the lease,Ana,2027-02-04,Call\nPaint,Bo,2027-02-09,Buy paint\nOpen,Ana,2027-02-14,Post\nParty,Bo,2027-02-20,Invite'); assert.equal(x.m.tasks[0].name, 'Sign the lease');
});
test('an old plan can start again, and keeps its weekdays', () => {
  const t = 'Task,Start,End,Status\nDig,2024-09-02,2024-09-04,Done\nPour,2024-09-05,2024-09-06,Done'; const r = readPlan(t, { today, week: 5 }); assert.equal(r.old, '2024-09-02');
  const m = makePlan(r, { today, week: 5, begin: '2027-01-12' }); holds(m, { week: 5 }); assert.deepEqual(m.tasks.map(t => [t.start, t.end]), [['2027-01-18', '2027-01-20'], ['2027-01-21', '2027-01-22']]);
});
test('things that arrive, the earliest day, waiting times and weekly days off are used', () => {
  // Each of these once said "every date can be met" and was wrong.
  let x = go("Cabinets delivered Jan 18 from Lowe's\nHang cabinets, Mike, 3 days, after cabinets delivered, by Jan 16"); holds(x.m); assert.deepEqual([x.by['Hang cabinets'].start, x.by['Hang cabinets'].late, x.m.things.order[0].due, x.m.things.supplier[0].name], ['2027-01-19', true, '2027-01-18', "Lowe's"]);
  x = go('Cabinets arrive Jan 8\nOrder the cabinets, Ann\nHang cabinets, Mike, 3 days, by Jan 20'); holds(x.m); assert.deepEqual([x.by['Hang cabinets'].start, x.by['Order the cabinets'].start], ['2027-01-09', today]); assert.match(x.r.notes.join(), /Cabinets come Jan 8, so "Hang cabinets" waits for that/);
  x = go('Tile, Luis, 3 days, not before Jan 9, by Jan 10'); holds(x.m); assert.deepEqual([x.by.Tile.start, x.by.Tile.late], ['2027-01-09', true]);
  x = go('Pour slab, Mike, 1 day\nWait 7 days for concrete to cure\nFrame walls, Mike, 2 days, after pour slab, by Jan 9\nCall Ann, Mike'); holds(x.m); assert.equal(x.by['Frame walls'].start, '2027-01-12'); assert.ok(x.by['Call Ann'].start < '2027-01-08');
  x = go('Drywall, Mike, 3 days\nTape, Mike, 4 days, after drywall\nMike is off every Friday'); holds(x.m); assert.equal(x.m.tasks.length, 2); assert.deepEqual(x.m.tasks.map(t => t.end), ['2027-01-06', '2027-01-11']); assert.ok(x.m.things.crew[0].off.length > 50);
  x = go('Grandma arrives Jan 9\nMake up the bed, Ann, before grandma arrives'); holds(x.m); assert.equal(x.m.things.step.find(s => s.on).start, '2027-01-09'); assert.ok(x.by['Make up the bed'].end < '2027-01-09');
  x = go('Paint, Ann, every weekend until Easter'); assert.ok(x.r.doubt.length);
});
test('more ways of saying it, found by people who tried to break it', () => {
  let x = go('Order tile, me, Jan 4, 10 day lead time\nSet tile, Rosa, 3 days, when tile comes in, by Jan 12'); holds(x.m); assert.deepEqual([x.by['Set tile'].start, x.by['Set tile'].late], ['2027-01-15', true]);
  x = go('Tile, Rosa, 3 days, by Jan 8\nRosa works only Tuesdays and Thursdays\nTile will be here in two weeks'); holds(x.m); assert.deepEqual([x.m.tasks.length, x.by.Tile.start, x.by.Tile.end, x.by.Tile.late], [1, '2027-01-19', '2027-01-26', true]);
  x = go('Tile, Rosa, 3 days\nRosa works only Tuesdays and Thursdays', { week: 5 }); holds(x.m, { week: 5 }); assert.deepEqual([x.by.Tile.start, x.by.Tile.end], ['2027-01-05', '2027-01-12']);
  x = go("Demo - Mike - 1/4 - 1/6\nHang drywall, Mike, 3 days, no later than Jan 9\nPaint, Rosa, jan 11-13\nRosa can't work Jan 14-15"); holds(x.m); assert.deepEqual([x.by.Demo.start, x.by.Demo.end, x.by['Hang drywall'].due, x.by.Paint.start, x.by.Paint.end, x.r.off[0].to], ['2027-01-04', '2027-01-06', '2027-01-09', '2027-01-11', '2027-01-13', '2027-01-15']);
  x = go("demo Mike's crew mon-wed jan 4-6\nset counters stone guys jan 20"); holds(x.m); assert.deepEqual(x.m.tasks.map(t => [t.name, t.who, t.start, t.end]), [['demo', "Mike's crew", '2027-01-04', '2027-01-06'], ['set counters', 'Stone guys', '2027-01-20', '2027-01-20']]);
  x = go('Paint the hall when it is dry, Ana\nCall Bo at 3pm\nSweep, Ana, unless it rains'); assert.equal(x.r.doubt.length, 3);
});
test('the big day: everything else has to be ready for it', () => {
  const T = 'Ask local shops for raffle prizes, Dana, 6 days\nPrizes arrive Jan 17\nWrap the raffle prizes, Dana, 9 days\nPosters, Priya, 2 days\nSchool fair, Saturday Jan 23', { m, by, r } = go(T); holds(m);
  assert.deepEqual(m.things.job.map(j => [j.name, j.promised, !!j.free]), [['School fair', '2027-01-23', false]]); assert.ok(by['Ask local shops for raffle prizes'].end < '2027-01-17'); assert.ok(by['Wrap the raffle prizes'].late); assert.equal(r.big.date, '2027-01-23');
  assert.equal(makePlan(r, { today, week: 7, big: false }).things.job.length, 4); assert.equal(go('Paint, Ann, Jan 6\nTile, Rosa, Jan 12\nSweep, Bo').r.big, null);
});
test('two people on one task keep both of them busy', () => {
  const { m, by } = go('Build the booths, Dave and Tom, 2 days\nPaint, Tom, 1 day\nPrint, Dave, 1 day'); holds(m); assert.equal(by['Build the booths'].who, 'Dave and Tom'); assert.equal(m.things.step[0].with.length, 1);
  for (const n of ['Paint', 'Print']) assert.ok(by[n].start > by['Build the booths'].end || by[n].end < by['Build the booths'].start, n);
});
test('pasted blocks with a title each become goals', () => {
  const { m } = go('Miller kitchen\nDemo, Mike, 2 days\nRough plumbing, Luis, 1 day, after demo\n\nLopez bath, by Jan 20\nTile, Luis, 4 days\nVanity, Mike, 1 day, after tile'); holds(m); assert.deepEqual(m.things.job.map(j => [j.name, !!j.free]), [['Miller kitchen', true], ['Lopez bath', false]]); assert.equal(m.tasks.length, 4);
  assert.equal(go('Buy milk\n\nCall Ann, me\n\nPaint, Bo').m.things.job.length, 3);
});
test('600 tasks are planned in a moment', () => { const at = Date.now(), { m } = go(Array.from({ length: 600 }, (_, i) => `- Task number ${i}, Ann, ${1 + i % 3} days`).join('\n')); assert.equal(m.tasks.length, 600); assert.ok(Date.now() - at < 3000); });
test('tables with any headings', () => {
  let x = go('Task\tOwner\tDue date\tStatus\tNotes\nBook the movers\tme\t1/6\tDone\t\nPack kitchen\tme\t1/9\t\tneeds boxes\nPack bedroom\tSam\t1/9\t\t\nLoad truck\tme, Sam\t1/10\t\t\n'); holds(x.m); assert.equal(x.m.tasks.length, 3); assert.equal(x.by['Pack bedroom'].start, today); assert.equal(x.by['Load truck'].who, 'Me and Sam'); assert.ok(x.r.either);
  x = go('Office launch plan\n\nID,Task Name,Duration,Start,Finish,Predecessors,Resource Names\n1,Write spec,5 days,Mon 1/4/27,Fri 1/8/27,,Ann\n2,Build,10 days,Mon 1/11/27,Fri 1/22/27,1,Bob\n3,Test,3 days,Mon 1/25/27,Wed 1/27/27,"2FS+1 day",Ann\n4,Docs,3 days,Mon 1/11/27,Wed 1/13/27,1,Bob', { week: 5 }); holds(x.m, { week: 5 });
  assert.deepEqual(x.m.tasks.map(t => [t.name, t.who, t.days]), [['Write spec', 'Ann', 5], ['Build', 'Bob', 10], ['Test', 'Ann', 3], ['Docs', 'Bob', 3]]); assert.equal(x.by.Test.start, '2027-01-25'); assert.ok(x.by.Docs.start >= '2027-01-11'); assert.ok(x.m.things.step[2].after.length);
  x = go('What\tWho\tWhen\nKITCHEN\t\t\nTile\tJo\t2027-01-20\nPaint\tJo\t2027-01-21\nBATH\t\t\nPlumb\tAl\t2027-01-10'); holds(x.m); assert.deepEqual(x.m.things.job.map(j => [j.name, j.promised]), [['KITCHEN', '2027-01-21'], ['BATH', '2027-01-10']]);
  // No headings at all.
  x = go('Pack kitchen\tMe\t1/9\nPack bedroom\tSam\t1/9\nLoad truck\tMe\t1/10\nSweep\tSam\t1/11'); holds(x.m); assert.deepEqual(x.r.columns.map(c => c.role), ['task', 'who', 'end']);
  // The person can say what a column is.
  x = go('Foo\tBar\nPack\tMe\nLoad\tSam', { heading: true, columns: { 0: 'who', 1: 'task' } }); assert.deepEqual(x.m.tasks.map(t => [t.name, t.who]), [['Me', 'Pack'], ['Sam', 'Load']]);
});
test('what can not work is said, not hidden', () => {
  let x = go('- a one, me, after b one\n- b one, me, after a one'); holds(x.m); assert.match(x.m.notes.join(), /wait for each other/);
  x = go('- sweep, me, after the big party'); assert.match(x.m.notes.join(), /no task has that name/);
  x = go('Task,Who,Due\nOld thing,me,12/20\nNew,me,1/8\nNew,Danna,sometime\nZ,Dana,1/3'); holds(x.m); assert.match(x.m.notes.join(), /2 tasks were due before today/); assert.match(x.m.notes.join(), /same person/); assert.match(x.r.notes.join(), /could not read "sometime"/); assert.equal(x.m.things.job[2].name, 'New (2)');
  for (const t of ['', '\n\n', '- [x] done']) assert.equal(go(t).m.things, null);
});
test('a plan made from its own files is the same plan', () => { const a = go('Hall:\n- paint, Jo, 2 days\n- dry, Al, 1 day\nYard:\n- dig, Al, 3 days, after paint').m, b = go(toTables(a.things).steps); holds(b.m); assert.deepEqual(b.m.tasks.map(t => [t.goal, t.name, t.who, t.start]), a.tasks.map(t => [t.goal, t.name, t.who, t.start])); });
test('adding to a plan keeps what is there', () => { const a = go('Hall:\n- paint, Jo, 2 days\n- dry, Al, 1 day').m, r = readPlan('Hall:\n- hang the lamp, Jo\nYard:\n- dig, Jo, 1 day', { today, week: 7 }), b = makePlan(r, { today, week: 7, things: a.things }); holds(b); assert.deepEqual(b.things.step.slice(0, 2), a.things.step); assert.equal(b.things.job.length, 2); assert.ok(b.tasks[0].start > b.things.step[1].start); });
test('an Excel file: merged cells, real dates, a hidden sheet', async () => {
  const s = await readXlsx(fs.readFileSync(path.join(__dirname, 'files/opening.xlsx'))); assert.deepEqual(s.map(x => x.name), ['Read me', 'Plan']);
  const { r, m } = go(toText(s[1].rows)); holds(m); assert.deepEqual(m.tasks.map(t => [t.goal, t.name, t.who, t.days, t.due]), [['Kitchen', 'Fit the oven & hood', 'Bek', 3, '2027-01-20'], ['Front', 'Paint "Open" sign', 'Ana', 1, '2027-01-15'], ['Front', 'Hang the sign', 'Bek', 1, '2027-01-18'], ['Front', 'Print menus — spéciaux', 'Chi and Ana', 1, '2027-01-19']]); assert.equal(r.either, false);
});
test('3,000 random messy inputs: never a crash, never a plan that breaks the rules', () => {
  let x = 77; const n = k => (x = (x * 48271) % 2147483647) % k, pick = l => l[n(l.length)], word = () => pick(['pack', 'load', 'Clean up', 'paint, twice', 'fix; it', 'a/b', 'é ü', '5', '"q"', 'ship by', 'wait for Sam']), who = () => pick(['me', 'Sam', 'Dana', 'Sam & Al', '', 'TBD', 'crew 2']), date = () => pick(['1/9', '2027-01-20', 'Friday', 'soon', '', '12/1', 'Jan 30', '1/2/27', '1/10']), dur = () => pick(['2 days', '1 week', '', '3', '9d', 'x']);
  for (let k = 0; k < 3000; k++) {
    const names = Array.from({ length: 1 + n(14) }, () => word() + (n(3) ? ' ' + n(9) : '')), week = pick([5, 7]); let t;
    if (n(2)) { const cols = ['Task', 'Owner', 'Due', 'Days', 'Depends on', 'Project', 'Status', 'Start'].filter((c, i) => !i || n(3)); t = [cols, ...names.map(w => cols.map(c => c === 'Task' ? w : c === 'Owner' ? who() : /Due|Start/.test(c) ? date() : c === 'Days' ? dur() : c === 'Depends on' ? pick(['', names[n(names.length)], String(n(15)), '1, 2']) : c === 'Project' ? pick(['A', 'B', '', 'C / 2']) : pick(['', 'done', 'open'])))].map(r => r.join('\t')).join('\n'); }
    else t = names.map(w => (n(4) ? '- ' : n(2) ? '' : 'Goal ' + n(4) + ':\n- ') + [w, who(), dur(), date() && 'by ' + date(), n(3) ? '' : 'after ' + pick(names), n(5) ? '' : 'needs wood from Oak on ' + date()].filter(Boolean).join(pick([', ', ' - ']))).join('\n');
    try { const { m } = go(t, { week, any: pick([undefined, true, false]) }); holds(m, { week }); if (m.things && !n(4)) { const more = makePlan(readPlan('X:\n- one, Sam, 2 days\n- two, me', { today, week }), { today, week, things: m.things }); holds(more, { week }); } } catch (e) { e.message += '\nINPUT ' + week + '\n' + t; throw e; }
  }
});

test('a first task that sounds like a heading is still a task', () => {
  for (const t of ['Task number 1, Ann, 1 days\nTask number 2, Bo, 2 days', 'Task 1, Ann, 2 days\nTask 2, Bo, 1 day', 'Goal poster, Ann, 2 days\nDue diligence, Bo, 3 days'])
    assert.equal(readPlan(t, { today: '2027-02-01', week: 7 }).items.length, 2, t);
});
test('days, hours and words people put after a date', () => {
  const go = (text, today = '2027-04-05') => { const r = readPlan(text, { today, week: 7 }), m = makePlan(r, { today, week: 7 }); return { r, m, at: Object.fromEntries((m.tasks || []).map(t => [t.name, [t.who, t.start, t.days]])), step: Object.fromEntries((m.things?.step || []).map(s => [s.name, s])) }; };
  const a = go('School Fair, by 24 April\n- cake stall sign up sheet - Priya, by 16/4\n- book the hall (Maya) by 7 April DONE\n- Priya to sell tickets 12-16 April\n- collect urn from church - Sue - thurs 22nd\n- set up hall fri 23 april evening everyone\n- get nails done, Sue\n- walk through, me, April 20 at 3pm');
  assert.deepEqual(a.at['Sell tickets'], ['Priya', '2027-04-12', 5]); assert.deepEqual(a.at['collect urn from church'], ['Sue', '2027-04-22', 1]); assert.deepEqual(a.at['set up hall'], ['Everyone', '2027-04-23', 1]); assert.deepEqual(a.at['walk through'], ['Me', '2027-04-20', 1]); assert.ok(a.at['get nails done']);
  assert.equal(a.m.tasks.some(t => /hall$/.test(t.name) && /book/.test(t.name)), false); assert.ok(a.r.notes.some(n => /Times of day/.test(n))); assert.equal(a.step['cake stall sign up sheet'].by, '2027-04-16'); assert.equal(a.step['Sell tickets'].by, undefined);
  const b = go('Bath, by Jan 20\nVanity ships Jan 13\nSet the vanity, Joe, Jan 15 to Jan 16\nLumber gets here Jan 12\nFraming with lumber, Joe, 2 days\nPaint once the drywall is dry, Sam, Jan 18 to Jan 19', '2027-01-04');
  assert.deepEqual(b.m.things.order.map(o => [o.name, o.due]), [['Vanity', '2027-01-13'], ['Lumber', '2027-01-12']]); const paint = b.m.things.step.find(s => /^Paint/.test(s.name)); assert.match(paint.note, /drywall is dry/);
  const { createMap } = require('../engine.js'), m = createMap({ today: '2027-01-04', week: 7, things: b.m.things, pull: true }), r = m.play({}, [{ kind: 'sooner' }]); assert.equal(m.toDate(r.start[paint.id]), '2027-01-18'); assert.equal(m.toDate(r.start[b.step['Set the vanity'].id]) > '2027-01-13', true);
});

// Shapes taken from real public plans: the Python and Kubernetes release schedules.
test('real tables: a wiki table, two time zones in a cell, a stretch of days, and one person twice on a day', () => {
  require('../notes.js');
  const text = `| **What** | **Who** | **When** | **Week** |
| --- | --- | --- | --- |
| Start of Release Cycle | Lead | Monday 13th May 2024 | week 1 |
| Schedule finalized | Lead | Friday 17th May 2024 | week 1 |
| Team finalized | Lead | Friday 17th May 2024 | week 1 |
| **Begin [Enhancements Freeze]** | [Enhancements Lead](http://x.y) | 02:00 UTC Friday 14th June 2024 / 19:00 PDT Thursday 13th June 2024 | week 5 |
| Meetup | Comms | June 17-21, 2024 | week 6 |
| Code Freeze | Branch Manager | Wednesday 23rd July 2024 | week 11 |`;
  const o = { today: '2024-05-13', week: 7 }, r = readPlan(text, o), m = makePlan(r, o), at = Object.fromEntries(m.tasks.map(t => [t.name, [t.who, t.start, t.end]]));
  assert.deepEqual(at, { 'Start of Release Cycle': ['Lead', '2024-05-13', '2024-05-13'], 'Schedule finalized': ['Lead', '2024-05-17', '2024-05-17'], 'Team finalized': ['Lead', '2024-05-17', '2024-05-17'], 'Begin Enhancements Freeze': ['Enhancements Lead', '2024-06-13', '2024-06-13'], Meetup: ['Comms', '2024-06-17', '2024-06-21'], 'Code Freeze': ['Branch Manager', '2024-07-23', '2024-07-23'] });
  assert.ok(r.notes.some(n => /Line 8: "Wednesday 23rd July 2024" can't be right. Jul 23, 2024 is a Tuesday/.test(n)), r.notes.join('\n')); assert.ok(m.notes.some(n => /Lead has several things on one day/.test(n))); assert.equal(m.things.crew.find(c => c.name === 'Lead').many, true);
});
test('real lists: the comma before a year, and a remark in brackets', () => {
  const o = { today: '2014-09-24', week: 7 }, r = readPlan('- 3.5.0 beta 1: May 24, 2015\n- 3.5.0 beta 2: July 5, 2015\n- 3.5.0 final: Sunday, September 13, 2015\n(No new features beyond this point.)', o);
  assert.deepEqual(r.items.map(x => [x.name, x.start]), [['3.5.0 beta 1', '2015-05-24'], ['3.5.0 beta 2', '2015-07-05'], ['3.5.0 final', '2015-09-13']]);
});

test('a weekday without a year may be from the year before, and is not called wrong', () => {
  const { oddDay } = globalThis; assert.equal(oddDay({ said: 'Thursday, May 14', date: '2027-05-14', day: 'Friday' }), '"Thursday, May 14" fits 2026, not 2027. In 2027 it is a Friday.');
  assert.equal(oddDay({ said: 'Monday, January 27, 2026', date: '2026-01-27', day: 'Tuesday' }), '"Monday, January 27, 2026" can\'t be right. Jan 27, 2026 is a Tuesday.');
});
