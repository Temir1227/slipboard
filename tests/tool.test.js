// node --test tests/tool.test.js
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path');
const { execFileSync } = require('node:child_process');
const { createMap } = require('../engine.js');
const { load, toTables, kindOf, sameWord, TABLES } = require('../load.js');

const file = n => fs.readFileSync(path.join(__dirname, '../sample/remodeler', n), 'utf8');
const SAMPLE = Object.fromEntries(Object.keys(TABLES).map(k => [k, file(k + '.csv')]));
const answers = JSON.parse(file('answers.json'));
const sample = (change = {}, more = {}) => load({ today: '2027-01-11', dates: '', tables: { ...SAMPLE, ...change }, answers, ...more });
const sampleInput = () => ({ today: '2027-01-11', dates: '', tables: SAMPLE, answers: { ...answers } });
// Says yes to every question until there are none left.
const settle = input => { let r; for (let i = 0; i < 9; i++) { r = load(input); if (!r.questions.length) return r; for (const q of r.questions) input.answers[q.key] = q.fits[0].id; } return r; };
// Steps that are not finished yet: only these can still take longer.
const running = data => { const m = createMap(data); return data.things.step.filter(s => m.planned[s.id] + s.days > m.now).slice(0, 5); };
const near = (a, b) => assert.ok(Math.abs(a - b) <= 5, a + ' and ' + b);

// Plans that hold together, with any weekday as today, work already under way and weekend deliveries.
function random(seed) {
  let x = seed * 7919 + 1;
  const rnd = n => (x = (x * 48271) % 2147483647) % n;
  const base = Date.UTC(2027, 2, 1 + rnd(28)), iso = t => new Date(t).toISOString().slice(0, 10);
  const today = iso(base), monday = base - ((new Date(base).getUTCDay() + 6) % 7) * 864e5;
  const date = n => iso(monday + (Math.floor(n / 5) * 7 + (((n % 5) + 5) % 5)) * 864e5);
  const crews = ['Ana', 'Bek', 'Chi', 'Dov'], free = {}, jobs = [], steps = [], orders = [];
  for (let j = 0; j < 3 + rnd(8); j++) {
    let at = rnd(14) - 7;
    const name = 'Site ' + (100 + j), count = 1 + rnd(5);
    for (let s = 1; s <= count; s++) {
      const crew = crews[rnd(4)], days = 1 + rnd(5);
      at = Math.max(at, free[crew] ?? -9) + rnd(3);
      steps.push([name, s, 'Part ' + s, crew, date(at), days]);
      if (rnd(3) === 0) orders.push(['P' + orders.length, ['Oak', 'Elm', 'Fir'][rnd(3)], name, s, iso(Date.parse(date(at)) - (1 + rnd(6)) * 864e5), 100 + rnd(900)]);
      at = free[crew] = at + days;
    }
    jobs.push([name, iso(Date.parse(date(at - 1)) + rnd(6) * 864e5), rnd(2) ? 50 + rnd(100) : '']);
  }
  const csv = (h, r) => [h, ...r.map(r => r.join(','))].join('\n');
  return { today, tables: {
    jobs: csv('Job,Promised finish,Late fee per day', jobs), steps: csv('Job,Step no,Step,Crew,Start,Workdays', steps),
    orders: csv('Order,Supplier,Job,Step no,Due,Cost', orders.length ? orders : [['P0', 'Oak', jobs[0][0], 1, '2026-12-01', 5]]),
    suppliers: 'Supplier,Sells,Lead time,Price against usual\nOak,wood,3,1\nElm,wood,2,1.2\nFir,wood,5,0.9',
    crews: 'Crew,Stand-in cost per day\n' + crews.map((c, i) => c + ',' + (300 + 50 * i)).join('\n') } };
}
const clean = [...Array(60).keys()].map(random).map(input => ({ input, got: load(input) })).filter(x => x.got.data);

test('the sample gives the same map as the first version, which Python built', () => {
  const { data } = sample(), old = JSON.parse(fs.readFileSync(path.join(__dirname, 'first_version.json'), 'utf8'));
  const link = n => Object.fromEntries(old.links.filter(l => l[0] === n).map(l => [n === 'ships' ? l[2] : l[1], n === 'ships' ? l[1] : l[2]]));
  const ships = link('ships'), need = link('needed_by'), crew = link('done_by'), O = old.things;
  const jobs = new Map(data.things.job.map((j, i) => [Object.keys(O.job)[i], j.id]));
  const key = s => jobs.get(s.split('/')[0]) + '/' + s.split('/')[1];
  assert.equal(data.things.order.length, Object.keys(O.order).length);
  for (const o of data.things.order) assert.deepEqual([o.due, o.cost, o.supplier, o.step], [O.order[o.id].due, O.order[o.id].cost, 'sup:' + O.supplier[ships[o.id]].name.toLowerCase(), key(need[o.id])]);
  for (const [id, s] of Object.entries(O.step)) { const n = data.things.step.find(x => x.id === key(id)); assert.deepEqual([n.start, n.days, n.name, n.crew], [s.start, s.days, s.name, 'crew:' + O.crew[crew[id]].name.toLowerCase()]); }
  for (const [id, j] of Object.entries(O.job)) { const n = data.things.job.find(x => x.id === jobs.get(id)); assert.deepEqual([n.promised, n.fee], [j.promised, j.fee]); }
});

test('two customers called Reyes, and shortened names: it asks, and does not guess', () => {
  const r = sample({}, { answers: {} });
  assert.equal(r.data, null);
  assert.equal(r.questions.length, 5);
  assert.equal(r.questions.filter(q => /looks short/.test(q.text)).length, 3);
  assert.deepEqual(r.questions.filter(q => /more than one/.test(q.text)).map(q => q.row), [4, 21]);
});

test('every date, fee and cost matches the day-by-day walk', () => {
  let given = 0;
  assert.ok(clean.length >= 40, 'clean plans: ' + clean.length);
  assert.equal(new Set(clean.map(c => new Date(c.input.today).getUTCDay())).size, 7);
  const sets = [sample().data, ...clean.map(c => c.got.data)].map((data, k) => {
    const map = createMap(data), cases = [{ problem: { days: 0 }, fixes: [] }];
    const problems = [...map.open.map(o => ({ orders: [o] })), ...Object.values(map.ships).map(l => ({ orders: l.filter(o => map.open.includes(o)) })), ...data.things.crew.map(c => ({ crew: c.id })), ...running(data).map(s => ({ step: s.id }))];
    for (const p of problems) for (const days of k ? [2, 7] : [1, 3, 5, 8, 13, 20]) {
      const problem = { ...p, days };
      cases.push({ problem, fixes: [] });
      for (const o of map.fixes(problem).slice(0, 4)) cases.push({ problem, fixes: [o.fix] });
      for (const o of map.helpers(problem).slice(0, 2)) { cases.push({ problem, fixes: [o.fix] }); const next = createMap(map.apply(problem, [o.fix])); assert.deepEqual(next.play().start, map.play(problem, [o.fix]).start); given++; }
      if (!k || days === 7) cases.push({ problem, fixes: map.plan(problem).fixes });
    }
    return { data, cases };
  });
  const walked = JSON.parse(execFileSync('python3', [path.join(__dirname, 'oracle.py')], { input: JSON.stringify(sets), maxBuffer: 1 << 28 }));
  let n = 0;
  sets.forEach(({ data, cases }, k) => {
    const map = createMap(data);
    cases.forEach((c, i) => {
      const r = map.play(c.problem, c.fixes), w = walked[k][i];
      n++;
      for (const id in r.start) assert.equal(map.toDate(r.start[id]), w.start[id], JSON.stringify([k, data.today, c, id]));
      assert.deepEqual([r.total.fees, r.total.late], [w.fees, w.late], JSON.stringify([k, c]));
      near(r.cost, w.cost);
    });
  });
  console.log(`${sets.length} plans, ${n} cases compared, ${given} with a task handed over`); assert.ok(given > 100);
});

test('with no problem, nothing moves', () => {
  for (const { got } of clean) { const m = createMap(got.data); assert.deepEqual(m.play().start, m.planned); }
});

test('every moved step traces back to the problem', () => {
  for (const data of [sample().data, ...clean.map(c => c.got.data)]) {
    const m = createMap(data);
    for (const w of m.weakSpots(6)) { const r = m.play(w.problem); for (const id in r.start) if (r.start[id] > m.planned[id]) assert.equal(m.why(r, id).at(-1).cause, w.id); }
  }
});

test('the order of rows in the files never changes the answer', () => {
  const flip = t => { const [h, ...r] = t.trim().split('\n'); return [h, ...r.reverse()].join('\n'); };
  const totals = d => { const m = createMap(d); return m.weakSpots(5).map(w => [w.id, w.total]); };
  const tables = Object.fromEntries(Object.entries(SAMPLE).map(([k, t]) => [k, flip(t)])), said = { ...answers };
  for (const q of load({ today: '2027-01-11', tables, answers: said }).questions) said[q.key] = /PO-2203/.test(q.text) ? 'job:marisol reyes bath' : 'job:mateo reyes kitchen';
  assert.deepEqual(totals(load({ today: '2027-01-11', tables, answers: said }).data), totals(sample().data));
});

test('three tables are enough: no crash, no invented price', () => {
  const r = settle({ ...sampleInput(), tables: { ...SAMPLE, suppliers: '', crews: '' } }), m = createMap(r.data);
  assert.equal(r.notes.length, 2);
  assert.equal(r.data.things.supplier.length, 7);
  for (const w of m.weakSpots(5)) for (const f of m.fixes(w.problem)) { assert.equal(f.fix.kind, 'first'); assert.equal(f.result.cost, 0); }
  assert.ok(!/NaN|Infinity/.test(JSON.stringify(m.weakSpots(5))));
});

test('other ways to write the same table are read the same', () => {
  const want = JSON.stringify(sample().data);
  const slash = o => t => t.replace(/(\d{4})-(\d\d)-(\d\d)/g, (_, y, m, d) => o === 'mdy' ? `${+m}/${+d}/${y}` : `${d}.${m}.${y}`);
  const all = f => Object.fromEntries(Object.entries(SAMPLE).map(([k, t]) => [k, f(t)]));
  assert.equal(JSON.stringify(sample(all(slash('mdy')), { dates: 'mdy' }).data), want);
  assert.equal(JSON.stringify(sample(all(slash('dmy')), { dates: 'dmy' }).data), want);
  assert.equal(JSON.stringify(sample(all(t => '\uFEFF' + t.replace(/\n/g, '\r\n'))).data), want);
  const tabs = t => t.split('\n').map(l => (l.match(/("([^"]|"")*"|[^,]*)(,|$)/g) || []).slice(0, l ? undefined : 0).map(c => c.replace(/,$/, '').replace(/^"|"$/g, '')).join('\t').replace(/\t$/, m => l.endsWith(',') ? m : '')).join('\n');
  assert.equal(JSON.stringify(sample(all(tabs)).data), want);
  assert.equal(JSON.stringify(sample(all(t => t.replace(/2027-01-(\d\d)/g, 'Jan $1, 2027').replace(/(^|,)(Jan \d\d, 2027)/gm, '$1"$2"'))).data), want);
});

test('tables are recognised by their headings', () => {
  for (const k in SAMPLE) assert.equal(kindOf(SAMPLE[k]), k);
  assert.equal(kindOf('a,b\n1,2'), null);
});

test('names', () => {
  for (const [w, f, ok] of [['t', 'tom', 1], ['elec', 'electric', 1], ['cabinets', 'cabinet', 1], ['4a', '4a', 1], ['4a', '4b', 0], ['halloran', 'hall', 0], ['иванов', 'иванова', 1]]) assert.equal(sameWord(w, f), !!ok, w + f);
});

// Each entry breaks one thing. It must be named with its table and row, and there must be no map.
const swap = (k, a, b) => ({ [k]: SAMPLE[k].replace(a, () => b) });
const broken = [
  ['blank delivery date', swap('orders', '2027-01-12,1890', ',1890'), 'orders', 3, /Due is blank/],
  ['blank duration', swap('steps', '2027-01-13,3', '2027-01-13,'), 'steps', 3, /Workdays is blank/],
  ['duration in words', swap('steps', '2027-01-13,3', '2027-01-13,three'), 'steps', 3, /whole number/],
  ['half a day', swap('steps', '2027-01-13,3', '2027-01-13,2.5'), 'steps', 3, /whole number/],
  ['zero days', swap('steps', '2027-01-13,3', '2027-01-13,0'), 'steps', 3, /whole number/],
  ['slash date, order not chosen', swap('steps', '2027-01-13,3', '1/13/2027,3'), 'steps', 3, /two ways/],
  ['a date that does not exist', swap('orders', '2027-01-12,1890', '2027-02-30,1890'), 'orders', 3, /not a real date/],
  ['the wrong year', swap('orders', '2027-01-12,1890', '1927-01-12,1890'), 'orders', 3, /three years/],
  ['a weekend start', swap('steps', '2027-01-13,3', '2027-01-16,3'), 'steps', 3, /weekend/],
  ['an unknown job', swap('orders', 'Okafor kitchen', 'Smith kitchen'), 'orders', 3, /fits nothing/],
  ['an unknown supplier', swap('orders', 'NORTHGATE TILE', 'Southgate'), 'orders', 3, /fits nothing/],
  ['an unknown crew', swap('steps', '2,Backsplash tile,Tile crew', '2,Backsplash tile,Roofers'), 'steps', 3, /fits nothing/],
  ['an order for a missing step', swap('orders', 'Okafor kitchen,2,', 'Okafor kitchen,9,'), 'orders', 3, /no step 9/],
  ['the same order number twice', swap('orders', 'PO-2202', 'PO-2201'), 'orders', 3, /already on row 2/],
  ['the same job twice', { jobs: SAMPLE.jobs + 'Okafor kitchen,,,2027-01-25,\n' }, 'jobs', 10, /already on row 2/],
  ['the same step twice', swap('steps', 'Okafor kitchen,2,', 'Okafor kitchen,1,'), 'steps', 3, /already on row 2/],
  ['a job with no steps', { jobs: SAMPLE.jobs + 'Garage,,,2027-03-01,\n' }, 'jobs', 10, /no steps/],
  ['a crew booked twice', swap('steps', 'Tile crew,2027-01-18,6', 'Tile crew,2027-01-15,6'), 'steps', 5, /booked twice/],
  ['a loop: a step before the one it follows', { steps: SAMPLE.steps.replace('Okafor kitchen,1,', 'Okafor kitchen,7,') }, 'steps', 2, /before step 3 is done|before step 2 is done/],
  ['an order due after its step starts', swap('orders', '2027-01-12,1890', '2027-01-13,1890'), 'orders', 3, /at least a day before/],
  ['a missing column', swap('jobs', 'Promised finish', 'Deadline'), 'jobs', 1, /Missing column: Promised finish/],
  ['a missing table', { steps: '' }, 'steps', null, /needed/],
  ['an open quotation mark', swap('orders', '42 sq ft"', '42 sq ft'), 'orders', null, /quotation mark|More cells/],
  ['an unquoted comma', swap('orders', '"Zellige backsplash, 42 sq ft"', 'Zellige backsplash, 42 sq ft'), 'orders', 3, /More cells/],
  ['too many jobs', { jobs: SAMPLE.jobs.split('\n')[0] + '\n' + [...Array(601).keys()].map(i => `J${i},,,2027-02-01,`).join('\n') }, 'jobs', null, /up to 600/],
  ['a price in words', swap('suppliers', '4,1.18', '4,more'), 'suppliers', 3, /number/],
];
for (const [name, change, table, row, says] of broken) test('refused: ' + name, () => {
  const r = sample(change);
  assert.equal(r.data, null);
  assert.ok(r.errors.some(e => e.table === table && (row === null || e.row === row) && says.test(e.text)), JSON.stringify(r.errors.slice(0, 5)));
});

test('100 jobs and 600 steps open in under 2 seconds', () => {
  const iso = n => new Date(Date.UTC(2027, 0, 11) + (Math.floor(n / 5) * 7 + n % 5) * 864e5).toISOString().slice(0, 10);
  const jobs = ['Job,Promised finish,Late fee per day'], steps = ['Job,Step no,Step,Crew,Start,Workdays'], orders = ['Order,Supplier,Job,Step no,Due,Cost'];
  for (let j = 0; j < 100; j++) {
    for (let s = 0; s < 6; s++) { const at = Math.floor(j / 5) * 2 + s * 2; steps.push(`Site ${j},${s + 1},Part ${s},Team ${s}x${j % 5},${iso(at)},2`); if (s % 2) orders.push(`P${j}-${s},Shop ${j % 4},Site ${j},${s + 1},${iso(at - 1)},500`); }
    jobs.push(`Site ${j},${iso(Math.floor(j / 5) * 2 + 12)},100`);
  }
  let t = Date.now();
  const r = load({ today: '2027-01-11', tables: { jobs: jobs.join('\n'), steps: steps.join('\n'), orders: orders.join('\n'),
    suppliers: 'Supplier,Sells,Lead time,Price against usual\n' + [0, 1, 2, 3].map(i => `Shop ${i},parts,3,1.${i}`).join('\n'),
    crews: 'Crew,Stand-in cost per day\n' + [...Array(30).keys()].map(i => `Team ${i % 6}x${Math.floor(i / 6)},400`).join('\n') } });
  assert.deepEqual(r.errors, []);
  const m = createMap(r.data), p = { orders: m.ships['sup:shop 0'].filter(o => m.open.includes(o)), days: 5 };
  m.play(p); m.fixes(p);
  const draw = Date.now() - t; t = Date.now();
  m.weakSpots(5);
  const weak = Date.now() - t; t = Date.now();
  m.plan(p);
  console.log(`open and list fixes ${draw} ms, weak spots ${weak} ms, plan search ${Date.now() - t} ms`);
  assert.ok(draw + weak < 2000);
});

// The faults a second critic found, each with the input that showed it.
const J = 'Job,Promised finish,Late fee per day\nElm bath,2027-01-22,150\nOak kitchen,2027-01-29,', O = 'Order,Supplier,Job,Step no,Due\n';
const ST = 'Job,Step no,Step,Crew,Start,Workdays\nElm bath,1,Tile,Ana,2027-01-11,5\nElm bath,2,Paint,Bek,2027-01-18,2\nOak kitchen,1,Tile,Ana,2027-01-18,4\nOak kitchen,2,Paint,Bek,2027-01-25,3';
const small = (t = {}, more = {}) => load({ today: '2027-01-11', dates: '', answers: {}, tables: { jobs: J, steps: ST, orders: '', ...t }, ...more });
const asks = (r, says) => { assert.equal(r.data, null); assert.ok(r.questions.some(q => says.test(q.text)), JSON.stringify([r.errors, r.questions])); };

test('a crew that goes away in the middle of a step does not finish it while away', () => {
  const at = today => { const m = createMap(small({}, { today }).data); return m.toDate(m.play({ crew: 'crew:ana', days: 20 }).jobs['job:elm bath'].finish); };
  assert.equal(at('2027-01-11'), '2027-02-16');
  assert.equal(at('2027-01-12'), '2027-02-16');
});
test('an order still on its way for a step that has started is refused', () => {
  const r = small({ orders: O + 'A2,Shop,Elm bath,1,2027-01-20' }, { today: '2027-01-12' });
  assert.equal(r.data, null); assert.match(r.errors[0].text, /its step started/);
});
test('names that look alike are asked about, never merged or kept apart in silence', () => {
  for (const [a, b] of [['Carl', 'Carlos'], ['José', 'Jose'], ['Tille crew', 'Tile crew']]) asks(small({ steps: ST.replace('Ana', a).replace('Ana', b) }), /looks like/);
  asks(small({ jobs: J.replace('Elm', 'Carlos'), steps: ST.replaceAll('Elm bath', 'Carl') }), /looks short/);
  const no = small({ steps: ST.replace('Ana', 'Carl').replace('Ana', 'Carlos') }, { answers: { 'same|Crew|carl': 'no' } });
  assert.equal(no.data.things.crew.length, 3);
});
test('dates far from their neighbours are asked about', () => {
  asks(small({ jobs: J.replace('2027-01-22', '2026-01-22') }), /Is that right/);
  asks(small({ jobs: J.replace('2027-01-22', '2028-01-21') }), /Is that right/);
  asks(small({ steps: ST.replace('2027-01-11', '2026-01-12') }), /Is that right/);
});
test('lateness that was in the plan is not blamed on the delay', () => {
  const m = createMap(small({ jobs: J.replace('2027-01-22', '2027-01-14') }).data), base = m.play().total.lateDays;
  assert.equal(base, 3);
  for (const w of m.weakSpots(1)) assert.equal(w.added.lateDays, w.total.lateDays - 3);
});
test('a heading it does not know is reported', () => { assert.ok(small({ jobs: J.replace('Late fee per day', 'Late fee/day') }).notes.some(n => /Late fee\/day/.test(n))); });
test('two rows with the same short name are two questions', () => {
  const jobs = 'Job,Promised finish\nMarisol Reyes bath,2027-01-22\nMateo Reyes kitchen,2027-01-22', steps = 'Job,Step no,Step,Crew,Start,Workdays\nReyes,1,Tile,Ana,2027-01-11,2\nReyes,1,Tile,Bek,2027-01-11,2';
  const r = small({ jobs, steps }); assert.equal(r.questions.length, 2);
  assert.ok(small({ jobs, steps }, { answers: { [r.questions[0].key]: 'job:marisol reyes bath', [r.questions[1].key]: 'job:mateo reyes kitchen' } }).data);
});
test('no open orders, one order on two rows, and Excel dates are all fine', () => {
  assert.ok(small().data);
  const two = small({ orders: O + 'A1,Shop,Elm bath,2,2027-01-14\nA1,Shop,Oak kitchen,1,2027-01-14' });
  assert.deepEqual(two.data.things.order.map(o => o.id), ['A1', 'A1, line 2']);
  for (const [v, dates] of [['1/22/27', 'mdy'], ['22-Jan-2027', ''], ['22-Jan-27', ''], ['2027-01-22 00:00:00', ''], ['1/22/2027 12:00 AM', 'mdy']]) assert.equal(small({ jobs: J.replace('2027-01-22', v) }, { dates }).data?.things.job[0].promised, '2027-01-22', v);
});
test('the plan search stops on time at full size', () => {
  const iso = n => new Date(Date.UTC(2027, 0, 11) + (Math.floor(n / 5) * 7 + n % 5) * 864e5).toISOString().slice(0, 10), jobs = ['Job,Promised finish,Late fee per day'], steps = ['Job,Step no,Step,Crew,Start,Workdays'], orders = ['Order,Supplier,Job,Step no,Due,Cost'];
  for (let j = 0; j < 100; j++) { for (let s = 0; s < 6; s++) { const at = Math.floor(j / 5) * 2 + s * 2; steps.push(`Site ${j},${s + 1},Part ${s},Team ${s}x${j % 5},${iso(at)},2`); if (s % 2) orders.push(`P${j}-${s},Shop 0,Site ${j},${s + 1},${iso(at - 1)},500`); } jobs.push(`Site ${j},${iso(Math.floor(j / 5) * 2 + 12)},100`); }
  const r = load({ today: '2027-01-11', tables: { jobs: jobs.join('\n'), steps: steps.join('\n'), orders: orders.join('\n'), suppliers: 'Supplier,Sells,Lead time,Price against usual\nShop 0,parts,3,1\nShop 1,parts,3,1.1', crews: 'Crew,Stand-in cost per day\n' + [...Array(30).keys()].map(i => `Team ${i % 6}x${Math.floor(i / 6)},400`).join('\n') } });
  assert.deepEqual([r.errors, r.questions], [[], []]);
  const m = createMap(r.data), p = { orders: m.open, days: 9 }, was = m.play(p).total.lateDays, t = Date.now(), best = m.plan(p, 1500), took = Date.now() - t;
  console.log(`stopped after ${took} ms, late days ${was} to ${best.result.total.lateDays}`);
  assert.ok(took < 2500); assert.ok(best.result.total.lateDays < was);
});

test('a saved schedule holds together: nothing in it moves, it passes every check, and it is the schedule that was shown', () => {
  let n = 0;
  for (const data of [sample().data, ...clean.map(c => c.got.data)]) {
    const m = createMap(data);
    for (const p of [...m.open.slice(0, 4).map(o => ({ orders: [o] })), ...data.things.crew.map(c => ({ crew: c.id })), ...running(data).map(s => ({ step: s.id }))]) for (const plan of [0, 1]) {
      const problem = { ...p, days: 4 }, fixes = plan ? m.plan(problem, 100).fixes : [], shown = m.play(problem, fixes), next = m.apply(problem, fixes), m2 = createMap(next), r = m2.play();
      n++;
      assert.deepEqual(r.start, m2.planned); assert.deepEqual(r.start, shown.start); assert.deepEqual(r.end, shown.end); assert.equal(r.total.fees, shown.total.fees);
      const back = settle({ today: data.today, dates: '', tables: toTables(next.things), answers: {} });
      assert.deepEqual(back.errors, []);
    }
  }
  console.log(n + ' saved schedules');
});
test('what the page writes to files, it reads back the same', () => {
  const d = sample().data, back = load({ today: d.today, dates: '', tables: toTables(d.things), answers: {} });
  assert.deepEqual([back.errors, back.questions], [[], []]);
  const bare = x => JSON.parse(JSON.stringify(x, (k, v) => k === 'row' ? undefined : v));
  for (const k of ['job', 'crew', 'supplier', 'order']) assert.deepEqual(bare(back.data.things[k]), bare(d.things[k]), k);
});

// Waiting for steps of other jobs. The day-by-day walk in Python knows the rule too, with and without weekends.
function withWaits(data, seed, week) {
  let x = seed * 104729 + 7; const rnd = n => (x = (x * 48271) % 2147483647) % n;
  const d = { ...data, week, things: { ...data.things, step: data.things.step.map(s => ({ ...s })) } }, m = createMap(d);
  for (const s of d.things.step) for (let k = 0; k < 2; k++) {
    const can = d.things.step.filter(w => w.job !== s.job && m.planned[w.id] + w.days <= m.planned[s.id] && !s.after?.includes(w.id));
    if (can.length && rnd(2)) (s.after ??= []).push(can[rnd(can.length)].id);
  }
  return d;
}
const waiting = [sample().data, ...clean.map(c => c.got.data)].flatMap((d, i) => [withWaits(d, i, 5), withWaits(d, i, 7)]);
test('with waits between jobs, every date still matches the day-by-day walk', () => {
  const sets = waiting.map(data => {
    const map = createMap(data), cases = [{ problem: { days: 0 }, fixes: [] }];
    for (const p of [...map.open.map(o => ({ orders: [o] })), ...data.things.crew.map(c => ({ crew: c.id })), ...running(data).map(s => ({ step: s.id }))]) {
      const problem = { ...p, days: 6 }; cases.push({ problem, fixes: [] });
      for (const o of [...map.fixes(problem).slice(0, 3), ...map.helpers(problem).slice(0, 1)]) cases.push({ problem, fixes: [o.fix] });
    }
    return { data, cases };
  });
  const walked = JSON.parse(execFileSync('python3', [path.join(__dirname, 'oracle.py')], { input: JSON.stringify(sets), maxBuffer: 1 << 28 }));
  let n = 0, by = 0;
  sets.forEach(({ data, cases }, k) => { const map = createMap(data); cases.forEach((c, i) => { const r = map.play(c.problem, c.fixes), w = walked[k][i]; n++; for (const id in r.start) { assert.equal(map.toDate(r.start[id]), w.start[id], JSON.stringify([k, data.today, c, id])); by += r.because[id].kind === 'wait'; } assert.deepEqual([r.total.fees, r.total.late], [w.fees, w.late]); }); });
  console.log(`${n} cases with waits compared, ${by} steps held up by a wait`); assert.ok(by > 200);
});
test('waits survive a save, a file and a way back, and every reason still leads to the problem', () => {
  for (const data of waiting) {
    const m = createMap(data); assert.deepEqual(m.play().start, m.planned);
    for (const w of m.weakSpots(6)) { const r = m.play(w.problem); for (const id in r.start) if (r.start[id] > m.planned[id]) assert.equal(m.why(r, id).at(-1).cause, w.id); }
    const p = { crew: data.things.crew[0].id, days: 4 }, fixes = m.plan(p, 100).fixes, next = m.apply(p, fixes);
    assert.deepEqual(createMap(next).play().start, m.play(p, fixes).start);
    const back = settle({ today: data.today, week: data.week, dates: '', tables: toTables(next.things), answers: {} }); assert.deepEqual(back.errors, []);
    const name = th => { const T = Object.fromEntries([...th.step, ...th.job].map(s => [s.id, s])), full = s => T[s.job].name + ' ' + s.name + ' ' + s.start; return th.step.map(s => full(s) + ' < ' + (s.after || []).map(w => full(T[w])).sort()).sort(); };
    assert.deepEqual(name(back.data.things), name(next.things));
  }
});
const move = (waits, more = {}) => load({ today: '2027-01-04', week: 7, dates: '', answers: {}, tables: { jobs: 'Job,Promised finish\nPacking,2027-01-06\nTruck,2027-01-08\nOld place; the flat,2027-01-10', steps: `Job,Step no,Step,Crew,Start,Workdays,Waits for\nPacking,1,Pack the boxes,Me,2027-01-04,2,${waits.pack || ''}\nTruck,1,Load the truck,Me,2027-01-07,1,${waits.load || ''}\nOld place; the flat,1,Clean,Dana,${more.clean || '2027-01-08'},1,${waits.clean || ''}\nOld place; the flat,2,Hand in the keys,Dana,2027-01-09,1,${waits.keys || ''}` } });
test('a house move: cleaning waits for the truck', () => {
  for (const w of ['Load the truck', 'truck / 1', 'Truck', 'load  the truck ;']) {
    const { data, errors } = move({ clean: w }); assert.deepEqual(errors, []); const m = createMap({ ...data, week: 7 }), r = m.play({ step: 'job:packing/1', days: 4 });
    assert.deepEqual(['job:truck/1', 'job:old place; the flat/1'].map(s => m.toDate(r.start[s])), ['2027-01-10', '2027-01-11'], w);
    assert.deepEqual(m.why(r, 'job:old place; the flat/1').map(c => c.kind), ['wait', 'crew', 'slow']);
  }
  assert.deepEqual(move({ pack: '', clean: 'Pack the boxes; Load the truck' }).data.things.step[2].after, ['job:packing/1', 'job:truck/1']);
});
test('waits that can not work are refused with the reason', () => {
  const says = (r, x) => { assert.equal(r.data, null); assert.ok(r.errors.some(e => x.test(e.text)), JSON.stringify(r.errors)); };
  says(move({ clean: 'Paint the hall' }), /"Paint the hall" fits no step/);
  says(move({ clean: 'Clean' }), /waits for itself/);
  says(move({ load: 'Clean', clean: 'Load the truck' }), /wait for each other/);
  says(move({ load: 'Hand in the keys', clean: 'Load the truck' }), /wait for each other/);
  says(move({ clean: 'Hand in the keys' }), /wait for each other/);
  says(move({ clean: 'Load the truck' }, { clean: '2027-01-07' }), /which ends 2027-01-07.*too early/);
  says(load({ today: '2027-01-04', week: 7, dates: '', answers: {}, tables: { jobs: 'Job,Promised finish\nA,2027-01-06\nB,2027-01-06\nC,2027-01-09', steps: 'Job,Step no,Step,Crew,Start,Workdays,Waits for\nA,1,Paint,X,2027-01-04,1,\nB,1,Paint,Y,2027-01-04,1,\nC,1,Dry,Z,2027-01-07,1,Paint' } }), /more than one step.*A \/ 1/);
});

// Days off, two people on one step, and jobs without a due date.
test('days off and shared steps match the day-by-day walk, and a saved plan holds still', () => {
  const sets = waiting.map((d0, k) => {
    const c0 = d0.things.crew, at = n => new Date(Date.parse(d0.today) + n * 864e5).toISOString().slice(0, 10);
    const first = { ...d0, things: { ...d0.things, job: d0.things.job.map((j, i) => (i + k) % 3 ? j : { ...j, free: true, any: k % 2 === 0 }), crew: c0.map((c, i) => (i + k) % 3 === 0 ? c : { ...c, off: [[at((i * 3 + k) % 9), at((i * 3 + k) % 9 + i % 4)], [at(14 + i), at(15 + i)]] }), step: d0.things.step.map((x, i) => (i + k) % 5 ? x : { ...x, with: [c0[(i + 1) % c0.length].id] }).map((x, i) => (i + k) % 7 === 0 ? { ...x, on: true } : (i + k) % 7 === 3 ? { ...x, from: x.start } : (i + k) % 7 === 5 ? { ...x, note: "?" } : x).map((x, i) => (i + k) % 4 ? x : { ...x, by: x.start }) } };
    // Settled once, so that it is a plan that respects all of it.
    const m0 = createMap(first); if (!m0.play()) return null; const data = m0.apply({ days: 0 }), map = createMap(data), cases = [{ problem: { days: 0 }, fixes: [] }]; assert.deepEqual(map.play().start, map.planned); assert.deepEqual(map.play().end, map.planEnd);
    for (const p of [...map.open.slice(0, 6).map(o => ({ orders: [o] })), ...c0.flatMap(c => [0, 3, 8].map(n => ({ crew: c.id, from: map.toDate(map.now + n) }))), ...running(data).map(x => ({ step: x.id })), ...data.things.step.filter(x => !map.locked[x.id]).slice(0, 8).map(x => ({ step: x.id, later: true }))]) {
      const problem = { ...p, days: 4 }; if (!map.play(problem)) continue; cases.push({ problem, fixes: [] }); if (map.play(problem, [{ kind: 'sooner' }])) cases.push({ problem, fixes: [{ kind: 'sooner' }] });
      for (const o of [...map.fixes(problem).slice(0, 3), ...map.helpers(problem).slice(0, 2)]) cases.push({ problem, fixes: [o.fix] });
    }
    return { data, cases };
  }).filter(Boolean);
  const walked = JSON.parse(execFileSync('python3', [path.join(__dirname, 'oracle.py')], { input: JSON.stringify(sets), maxBuffer: 1 << 28 }));
  let n = 0, saved = 0;
  sets.forEach(({ data, cases }, k) => { const map = createMap(data); cases.forEach((c, i) => {
    const r = map.play(c.problem, c.fixes), w = walked[k][i], tell = JSON.stringify([k, data.today, data.week, c]); n++; for (const id in r.start) assert.equal(map.toDate(r.start[id]), w.start[id], tell + id); assert.deepEqual([r.total.fees, r.total.late, Object.keys(r.missed).length], [w.fees, w.late, w.missed], tell);
    // Saved, the days away stay off, and nothing in the new plan moves by itself.
    const next = createMap(map.apply(c.problem, c.fixes)), q = next.play(); if (!c.fixes.length || c.fixes[0].kind !== 'standin') saved++; assert.deepEqual([q.start, q.end], [r.start, r.end], tell);
  }); });
  console.log(`${n} cases with days off and shared steps compared`); assert.ok(n > 1000, n);
});

// Jobs whose steps go in any order, crews that can do several things at once, time away that starts later, and steps that should be finished but are not.
test('any order, several at once, away later and overdue steps match the day-by-day walk', () => {
  const sets = waiting.map((d0, k) => {
    const data = { ...d0, things: { ...d0.things, job: d0.things.job.map((j, i) => (i + k) % 3 ? j : { ...j, any: true }), crew: d0.things.crew.map((c, i) => (i + k) % 4 ? c : { ...c, many: true }) } };
    const map = createMap(data), cases = [{ problem: { days: 0 }, fixes: [] }], over = data.things.step.filter(s => map.planned[s.id] + s.days <= map.now).slice(-3);
    for (const p of [...map.open.map(o => ({ orders: [o] })), ...data.things.crew.flatMap(c => [0, 2, 5, 9].map(n => ({ crew: c.id, from: map.toDate(map.now + n) }))), ...[...running(data), ...over].map(s => ({ step: s.id }))]) {
      const problem = { ...p, days: 4 }; cases.push({ problem, fixes: [] });
      for (const o of [...map.fixes(problem).slice(0, 3), ...map.helpers(problem).slice(0, 1)]) cases.push({ problem, fixes: [o.fix] });
    }
    return { data, cases };
  });
  const walked = JSON.parse(execFileSync('python3', [path.join(__dirname, 'oracle.py')], { input: JSON.stringify(sets), maxBuffer: 1 << 28 }));
  let n = 0;
  sets.forEach(({ data, cases }, k) => { const map = createMap(data); cases.forEach((c, i) => { const r = map.play(c.problem, c.fixes), w = walked[k][i]; n++; for (const id in r.start) assert.equal(map.toDate(r.start[id]), w.start[id], JSON.stringify([k, data.today, data.week, c, id])); assert.deepEqual([r.total.fees, r.total.late], [w.fees, w.late], JSON.stringify([k, data.today, data.week, c])); }); });
  console.log(`${n} more cases compared`);
  for (const { data } of sets) { const m = createMap(data), p = { crew: data.things.crew[0].id, days: 4, from: m.toDate(m.now + 3) }, next = m.apply(p, []); assert.deepEqual(createMap(next).play().start, m.play(p).start); const back = settle({ today: data.today, week: data.week, dates: '', tables: toTables(next.things), answers: {} }); assert.deepEqual(back.errors, []); assert.deepEqual(back.data.things.job.map(j => !!j.any), next.things.job.map(j => !!j.any)); }
});
