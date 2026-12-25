// Plays a delay forward through jobs that share crews, explains every moved date, and tries fixes before offering them.
// No libraries. Runs in a browser and in Node.
(function (root) {
  'use strict';
  const DAY = 86400000;
  const utc = iso => Date.UTC(+iso.slice(0, 4), iso.slice(5, 7) - 1, +iso.slice(8, 10));

  // A step can also wait for steps of other jobs: step.after is a list of step ids.
  function createMap(data) {
    // Days are counted from the Monday of today's week. Weekends are skipped, unless data.week is 7. Holidays are not modelled.
    const todayUtc = utc(data.today), monday = todayUtc - ((new Date(todayUtc).getUTCDay() + 6) % 7) * DAY;
    // A Saturday or Sunday counts as the Friday before it: a delivery then is there on Monday.
    const all = data.week === 7;
    const toDay = iso => { const d = Math.round((utc(iso) - monday) / DAY); if (all) return d; const w = Math.floor(d / 7); return w * 5 + Math.min(d - w * 7, 4); };
    const toDate = n => { if (all) return new Date(monday + n * DAY).toISOString().slice(0, 10); const w = Math.floor(n / 5); return new Date(monday + (w * 7 + n - w * 5) * DAY).toISOString().slice(0, 10); };
    const weekend = !all && (todayUtc - monday) / DAY > 4;
    const now = weekend ? 5 : toDay(data.today);

    const thing = {};
    for (const kind of Object.values(data.things)) for (const t of kind) thing[t.id] = t;
    const { supplier: suppliers, order: orders, step: steps, crew: crews, job: jobs } = data.things;
    const group = (list, key) => { const m = {}; for (const x of list) (m[x[key]] ??= []).push(x.id); return m; };
    const planned = {}, locked = {}, due = {};
    for (const s of steps) { planned[s.id] = toDay(s.start); locked[s.id] = planned[s.id] < now && !s.held; } // already started: it stays put, unless a person says it is still waiting
    for (const o of orders) due[o.id] = toDay(o.due);
    const byStart = (a, b) => planned[a] - planned[b] || (a < b ? -1 : 1);
    const stepsOf = group(steps, 'job'), line0 = group(steps, 'crew'), needs = group(orders, 'step'), ships = group(orders, 'supplier');
    for (const l of [...Object.values(stepsOf), ...Object.values(line0)]) l.sort(byStart);
    const before = {};
    // The steps of a job run one after another, unless the job says any: true.
    for (const [j, l] of Object.entries(stepsOf)) if (!thing[j]?.any) l.forEach((s, i) => { if (i) before[s] = l[i - 1]; });
    const open = orders.filter(o => !locked[o.step]).map(o => o.id);

    // problem: {orders: [...], days}, {crew, days} or {step, days} for a step that takes longer. A late order lands that many workdays after its due date,
    // or after today if the due date has already passed. The same goes for a step that should be finished by now: it needs that many days from today.
    // A crew is away from today, or from problem.from if that date is later. fixes: list of
    //   {kind:'swap', order, supplier}   buy it elsewhere today
    //   {kind:'first', step, before}     let a ready step go ahead of the one that is waiting
    //   {kind:'standin', step}           hire a stand-in crew for one step
    //   {kind:'give', step, to}          somebody else takes the step over. Only a person knows who can do it, so plan() never picks this one.
    function play(problem = {}, fixes = []) {
      const late = new Set(problem.orders), line = { ...line0 }, bought = {}, standin = new Set(), given = {}, crewOf = id => given[id] ?? thing[id].crew;
      let cost = 0;
      for (const f of fixes) {
        cost += fixCost(f);
        if (f.kind === 'swap') { bought[f.order] = f.supplier; continue; }
        const crew = crewOf(f.step), l = line[crew].filter(s => s !== f.step);
        if (f.kind === 'give') { const to = (line[f.to] || []).slice(), k = to.findIndex(x => !locked[x] && byStart(f.step, x) < 0); to.splice(k < 0 ? to.length : k, 0, f.step); line[f.to] = to; line[crew] = l; given[f.step] = f.to; continue; }
        if (f.kind === 'standin') standin.add(f.step);
        else l.splice(l.indexOf(f.before), 0, f.step);
        line[crew] = l;
      }
      const lands = {};
      for (const o of orders) lands[o.id] = bought[o.id] ? now + thing[bought[o.id]].lead
        : late.has(o.id) ? Math.max(due[o.id], now) + problem.days : due[o.id];
      const ahead = {};
      // A crew with many: true can do several things at once, so nothing waits for it.
      for (const [c, l] of Object.entries(line)) if (!thing[c]?.many) for (let i = 1; i < l.length; i++) ahead[l[i]] = l[i - 1];

      const gone = problem.crew && problem.from ? Math.max(now, toDay(problem.from)) : now, backAt = gone + problem.days;
      const start = {}, end = {}, because = {}, busy = new Set();
      const place = id => {
        if (id in end) return true;
        if (busy.has(id)) return false; // two steps each wait for the other
        const s = thing[id], who = crewOf(id);
        let at = planned[id], why = { kind: 'plan' };
        if (!locked[id]) {
          busy.add(id);
          for (const o of needs[id] || []) if (lands[o] + 1 > at && (late.has(o) || bought[o])) { at = lands[o] + 1; why = { kind: 'order', id: o }; }
          if (who === problem.crew && !standin.has(id) && gone === now && backAt > at) { at = backAt; why = { kind: 'out', id: who }; }
          // A step that started stays where it is, so one before it can still be running. That is why this looks back past every started step.
          for (let p = before[id]; p; p = locked[p] ? before[p] : null) { if (!place(p)) return false; if (end[p] > at) { at = end[p]; why = { kind: 'step', id: p }; } }
          for (let q = ahead[id]; q; q = locked[q] ? ahead[q] : null) { if (!place(q)) return false; if (end[q] > at) { at = end[q]; why = { kind: 'crew', id: q }; } }
          for (const w of thing[id].after || []) if (thing[w]) { if (!place(w)) return false; if (end[w] > at) { at = end[w]; why = { kind: 'wait', id: w }; } }
          if (who === problem.crew && !standin.has(id) && at >= gone && at < backAt) { at = backAt; why = { kind: 'out', id: who }; }
          busy.delete(id);
        }
        start[id] = at; end[id] = at + s.days;
        // A crew that goes away in the middle of a step finishes it after it comes back.
        if ((locked[id] || at < gone) && who === problem.crew && !standin.has(id) && end[id] > gone) { end[id] += problem.days; if (problem.days) why = { kind: 'out', id: who }; }
        if (id === problem.step && problem.days) { end[id] = Math.max(end[id], now) + problem.days; if (why.kind === 'plan') why = { kind: 'slow', id }; }
        because[id] = why;
        return true;
      };
      for (const s of steps) if (!place(s.id)) return null;

      const out = {}, total = { moved: 0, late: 0, lateDays: 0, fees: 0, slip: 0 };
      for (const j of jobs) {
        const mine = stepsOf[j.id];
        const finish = Math.max(...mine.map(s => end[s])) - 1, plan = Math.max(...mine.map(s => planned[s] + thing[s].days)) - 1, promised = toDay(j.promised), over = Math.max(0, finish - promised);
        // The fee runs per calendar day, weekends included.
        const fee = over ? Math.round((utc(toDate(finish)) - utc(j.promised)) / DAY) * j.fee : 0;
        const moved = mine.some(s => end[s] > planned[s] + thing[s].days);
        out[j.id] = { finish, plan, promised, slip: finish - plan, late: over, fee, moved };
        total.moved += moved; total.late += over > 0; total.lateDays += over; total.fees += fee; total.slip += Math.max(0, finish - plan);
      }
      return { start, end, because, lands, jobs: out, cost, total, given };
    }

    const known = Number.isFinite;
    const canSwap = (o, s) => known(thing[o].cost) && known(thing[s].price) && known(thing[s].lead) && known(thing[thing[o].supplier].price);
    const canHire = step => known(thing[thing[step].crew].standin);
    function fixCost(f) {
      if (f.kind === 'swap') return Math.round(thing[f.order].cost * (thing[f.supplier].price / thing[thing[f.order].supplier].price - 1));
      return f.kind === 'standin' ? thing[thing[f.step].crew].standin * thing[f.step].days : 0;
    }

    // Walks back from a moved step to where the trouble started.
    function why(result, id) {
      const chain = [], seen = new Set();
      while (id && !seen.has(id)) {
        seen.add(id);
        const b = result.because[id];
        chain.push({ step: id, kind: b.kind, cause: b.id });
        if (!['step', 'crew', 'wait'].includes(b.kind)) break;
        id = b.id;
      }
      return chain;
    }

    // Best first: fewest days past a promise, then least money spent and owed, then least movement.
    const better = (a, b) => a.total.lateDays - b.total.lateDays || a.cost + a.total.fees - b.cost - b.total.fees || a.total.slip - b.total.slip;

    // Every single fix worth trying now. Each one is played forward before it is offered. Fixes nobody gave a price for are not offered.
    function fixes(problem, chosen = [], now_ = play(problem, chosen), until = Infinity) {
      const tries = [];
      for (const o of problem.orders || []) {
        const own = thing[thing[o].supplier];
        if (chosen.some(f => f.order === o)) continue;
        for (const alt of suppliers) if (alt.id !== own.id && alt.sells && alt.sells === own.sells && canSwap(o, alt.id)) tries.push({ kind: 'swap', order: o, supplier: alt.id });
      }
      for (const s of steps) {
        const id = s.id, b = now_.because[id];
        if (now_.start[id] <= planned[id] || chosen.some(f => f.step === id)) continue;
        if (b.kind === 'crew' && !locked[b.id]) tries.push({ kind: 'first', step: id, before: b.id });
        if ((b.kind === 'crew' || b.kind === 'out') && canHire(id)) tries.push({ kind: 'standin', step: id });
      }
      return better_(tries, problem, chosen, now_, until);
    }
    // Who could take a step over? Every step that waits for its own person, with every other person, played forward.
    function helpers(problem, chosen = [], now_ = play(problem, chosen)) {
      const tries = []; for (const s of steps) { const b = now_.because[s.id]; if (locked[s.id] || now_.start[s.id] <= planned[s.id] || !['crew', 'out'].includes(b.kind) || chosen.some(f => f.step === s.id)) continue; for (const c of crews) if (c.id !== s.crew && c.id !== problem.crew && c.name !== 'Nobody yet') tries.push({ kind: 'give', step: s.id, to: c.id }); }
      return better_(tries, problem, chosen, now_, Date.now() + 400);
    }
    function better_(tries, problem, chosen, now_, until) {
      const out = [];
      for (const fix of tries) {
        if (Date.now() > until) break;
        const result = play(problem, [...chosen, fix]);
        if (result && better(result, now_) < 0) out.push({ fix, result });
      }
      return out.sort((a, b) => better(a.result, b.result));
    }

    // Tries many combinations and returns the best plan it found. First it follows the single best move each time, then it
    // keeps the 60 most promising part-plans at each size. It stops when the work or the time runs out, so it is a wide
    // search and not a proof.
    function plan(problem, ms = Infinity) {
      const until = Date.now() + ms, tried = new Set();
      const score = r => r.total.lateDays * 200 + r.cost + r.total.fees;
      let left = Math.ceil(900000 / steps.length), best = { fixes: [], result: play(problem) };
      const none = best, starts = [none];
      // One order bought elsewhere may not help while the others are still late, so buying all of them elsewhere is a start too.
      const all = (problem.orders || []).map(o => suppliers.filter(s => s.id !== thing[o].supplier && s.sells && s.sells === thing[thing[o].supplier].sells && canSwap(o, s.id))
        .sort((a, b) => a.lead - b.lead || a.price - b.price)[0]).map((s, i) => s && { kind: 'swap', order: problem.orders[i], supplier: s.id }).filter(Boolean);
      if (all.length > 1) { const result = play(problem, all); if (better(result, best.result) < 0) starts.push(best = { fixes: all, result }); }
      for (const width of [1, 60]) for (let size = 0, front = starts, seen = new Set(); size < (width > 1 ? 6 : 12) && front.length && left > 0 && Date.now() < until; size++) {
        const grown = [];
        for (const p of front) {
          if (left <= 0 || Date.now() > until) break;
          const offers = fixes(problem, p.fixes, p.result, until);
          left -= offers.length + 1;
          for (const t of offers) {
            const list = [...p.fixes, t.fix], key = list.map(f => JSON.stringify(f)).sort().join();
            if (seen.has(key)) continue;
            seen.add(key); tried.add(key);
            grown.push({ fixes: list, result: t.result });
          }
        }
        for (const g of grown) if (better(g.result, best.result) < 0) best = g;
        front = grown.sort((a, b) => score(a.result) - score(b.result)).slice(0, width);
      }
      // Leave out any fix the plan does not need.
      for (const f of best.fixes.slice()) {
        const less = best.fixes.filter(x => x !== f), result = play(problem, less);
        if (result && better(result, best.result) <= 0) best = { fixes: less, result };
      }
      return { ...best, tried: tried.size, stopped: Date.now() > until };
    }

    // Which single delay would hurt most: every open order and every crew, one at a time.
    // Lateness that is already in the plan is not blamed on the delay.
    function weakSpots(days) {
      const base = play().total;
      return [...open.map(o => ({ id: o, problem: { orders: [o], days } })), ...crews.map(c => ({ id: c.id, problem: { crew: c.id, days } }))]
        .map(x => { const total = play(x.problem).total; return { ...x, total, added: { lateDays: total.lateDays - base.lateDays, fees: total.fees - base.fees } }; })
        .sort((a, b) => b.added.lateDays - a.added.lateDays || b.added.fees - a.added.fees || b.total.moved - a.total.moved || (a.id < b.id ? -1 : 1));
    }

    // The schedule after the delay and the chosen fixes, written as new data. Played with no problem, nothing in it moves.
    function apply(problem, chosen = [], extra = 'stand-in') {
      const r = play(problem, chosen), copy = l => l.map(x => ({ ...x })), T = Object.fromEntries(Object.entries(data.things).map(([k, l]) => [k, copy(l)]));
      const at = (k, id) => T[k].find(x => x.id === id), late = new Set(problem.orders);
      for (const s of T.step) { if (r.start[s.id] !== planned[s.id]) { s.start = toDate(r.start[s.id]); delete s.held; } s.days = r.end[s.id] - r.start[s.id]; }
      for (const o of T.order) if (late.has(o.id)) o.due = toDate(r.lands[o.id]);
      for (const f of chosen) {
        if (f.kind === 'swap') { const o = at('order', f.order); o.cost += fixCost(f); o.supplier = f.supplier; o.due = toDate(r.lands[o.id]); }
        if (f.kind === 'give') at('step', f.step).crew = f.to;
        if (f.kind === 'standin') {
          let name, n = 1; const from = thing[thing[f.step].crew].name;
          do name = `${from} ${extra}${n > 1 ? ' ' + n : ''}`; while (++n && T.crew.some(c => c.name === name));
          T.crew.push({ id: 'crew:' + name.toLowerCase(), name }); at('step', f.step).crew = 'crew:' + name.toLowerCase();
        }
      }
      return { ...data, things: T };
    }

    return { data, thing, apply, planned, locked, due, now, open, stepsOf, lineUp: line0, needs, ships, toDay, toDate, play, why, fixes, helpers, plan, weakSpots, fixCost };
  }

  root.createMap = createMap;
  if (typeof module !== 'undefined') module.exports = { createMap };
})(typeof globalThis !== 'undefined' ? globalThis : this);
