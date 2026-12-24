// Reads notes, emails or work instructions and lists the lines that still state the old plan.
// Fixed rules, no page code, no network. before and after use the data shape of engine.js.
// A line is only listed when it names a job or an order, and states a date, crew or supplier that the plan changed.
// options.reader is a small model that names the step when the line doesn't use the step's own words.
// sure is false when the line doesn't say which step or order the date is for, or reads like it already talks about the change.
(function (root) {
  'use strict';
  const DAY = 864e5, utc = iso => Date.parse(iso + 'T00:00:00Z'), iso = ms => new Date(ms).toISOString().slice(0, 10);
  const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
  const SMALL = new Set(['co', 'inc', 'llc', 'ltd', 'the', 'and', 'group', 'supply', 'of', 'to', 'in', 'for', 'list', 'crew', 'cell', 'line', 'st', 'rd', 'ct', 'ln', 'ave', 'way', 'row']);
  const plain = s => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[’']s\b/g, '');
  const SHORT = { assy: 'assembly', asm: 'assembly', assem: 'assembly', pkg: 'packing', elec: 'electrical', plumb: 'plumbing' };
  const MOVED = /\b(moved|pushed|slid|bumped)\b.*\b(from|off|back|out)\b|\b(supposed to|was going to|were going to|originally|used to|instead of|no longer|old date|cancel+ed)\b/i;
  // 'assembly', 'assembled' and 'assemble' share a stem. So do 'packing' and 'pack'.
  const stem = w => /\d/.test(w) ? w : w.replace(/(ing|ed|er|es|e|y|s)$/, m => w.length - m.length >= 3 ? '' : m).replace(/(.)\1$/, '$1');
  const words = s => (plain(s).match(/[\p{L}\p{N}]+/gu) || []);
  const stems = s => words(s).filter(w => !SMALL.has(w)).map(w => stem(SHORT[w] || w));

  // The last workday of a step.
  function endOf(step, week) {
    let at = utc(step.start), left = step.days - 1;
    while (left > 0) { at += DAY; if (week === 7 || new Date(at).getUTCDay() % 6) left--; }
    return iso(at);
  }

  // Finds the dates in a line and takes them out, so that a '26' in a date can't be read as part of a name.
  function readDates(text, today, order) {
    const dates = [], year = +today.slice(0, 4), M = '(jan|feb|mar|apr|may|jun|jul|aug|sept?|oct|nov|dec)[a-z]*\\.?';
    const add = (y, m, d) => {
      const make = yy => { const s = `${yy}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`; return m >= 1 && m <= 12 && d >= 1 && !isNaN(utc(s)) && iso(utc(s)) === s ? s : null; };
      const fits = (y ? [y < 100 ? 2000 + y : y] : [year - 1, year, year + 1]).map(make).filter(Boolean).sort((a, b) => Math.abs(utc(a) - utc(today)) - Math.abs(utc(b) - utc(today)));
      if (!fits.length) return false;
      dates.push(fits[0]); return true;
    };
    const month = s => MONTHS.indexOf(s.slice(0, 3).toLowerCase()) + 1;
    const cut = (re, take) => { text = text.replace(re, (...m) => take(...m) ? ' ; ' : m[0]); };
    cut(/\b(\d{4})-(\d\d)-(\d\d)\b/g, (_, y, m, d) => add(+y, +m, +d));
    cut(new RegExp(`\\b${M}\\s+(\\d{1,2})(?:st|nd|rd|th)?\\b(?:,?\\s+(\\d{4})\\b)?`, 'gi'), (_, m, d, y) => add(+y || 0, month(m), +d));
    cut(new RegExp(`\\b(\\d{1,2})(?:st|nd|rd|th)?\\s+(?:of\\s+)?${M}(?![a-z])(?:\\s+(\\d{4})\\b)?`, 'gi'), (_, d, m, y) => add(+y || 0, month(m), +d));
    cut(/(?<![\d/.-])(\d{1,2})\/(\d{1,2})(?:\/(\d{4}|\d\d))?(?![\d/]|\s*(?:"|”|in\b|inch|ply|mm|x\b))/g, (_, a, b, y) => order === 'dmy' ? add(+y || 0, +b, +a) : add(+y || 0, +a, +b));
    // 'the 19th' has no month. It is the next 19th.
    cut(/\bthe (\d{1,2})(?:st|nd|rd|th)\b/gi, (_, d) => { for (let i = 0; i < 40; i++) { const s = iso(utc(today) + i * DAY); if (+s.slice(8) === +d) { dates.push(s); return true; } } return false; });
    // 'Wednesday' alone is the next one from today. Nobody wrote down which week, so these are never sure.
    let loose = false;
    if (!dates.length) cut(/(?<!\b(?:last|next|first|every|second|third) )\b(sun|mon|tues|wednes|thurs|fri|satur)day\b/gi, (_, w) => {
      const n = ['sun', 'mon', 'tues', 'wednes', 'thurs', 'fri', 'satur'].indexOf(w.toLowerCase()), d = new Date(utc(today)).getUTCDay();
      dates.push(iso(utc(today) + (n - d + 7) % 7 * DAY)); return loose = true;
    });
    return { dates, text, loose };
  }

  function checkNotes(before, after, text, options = {}) {
    const lastDay = s => endOf(s, before.week);
    const B = before.things, A = after.things, id = (l, x) => l.find(y => y.id === x);
    const stepsOf = j => B.step.filter(s => s.job === j.id);
    const count = {}, bump = l => { for (const w of new Set(l)) count[w] = (count[w] || 0) + 1; };
    const jobWords = new Map(B.job.map(j => [j, stems(j.name)]));
    for (const l of jobWords.values()) bump(l);
    // Words of crews and steps: 'powder coat' must not be read as the job 'Coat racks'.
    const shop = new Set([...B.crew, ...B.step].flatMap(x => stems(x.name)));

    // Which jobs does this text name? Its number, the words that only it has, its address, or a customer with one job.
    function jobsIn(t) {
      const has = new Set(stems(t)), flat = ' ' + words(t).join(' ') + ' ', found = [];
      const says = s => { const w = words(s); return w.length && flat.includes(' ' + w.join(' ') + ' '); };
      for (const j of B.job) {
        const number = j.name.match(/\b[A-Za-z]{1,5}-?\d{2,}\b/);
        if (says(j.name) || number && says(number[0])) { found.push(j); continue; }
        const mine = jobWords.get(j).filter(w => !(number && stems(number[0]).includes(w)));
        const own = mine.filter(w => count[w] === 1), hit = mine.filter(w => has.has(w));
        const alone = own.filter(w => !shop.has(w));
        if (alone.length && alone.every(w => has.has(w)) || mine.length > 1 && hit.length === mine.length) { found.push(j); continue; }
        if (hit.length > 1 && B.job.every(k => k === j || jobWords.get(k).filter(w => has.has(w)).length < hit.length)) { found.push(j); continue; }
        if (j.address && says(j.address.split(/\s+/).slice(0, 2).join(' ')) && B.job.filter(k => k.address && words(k.address).slice(0, 2).join() === words(j.address).slice(0, 2).join()).length === 1) { found.push(j); continue; }
        if (j.customer && B.job.filter(k => k.customer === j.customer).length === 1) {
          const own = words(j.customer).filter(w => w.length > 3 && !SMALL.has(w) && !shop.has(stem(w)) && B.job.filter(k => words(k.customer || '').includes(w)).length === 1);
          if (says(j.customer) || own.some(says)) found.push(j);
        }
      }
      return found;
    }
    // 'bench 2' is enough for 'Assembly bench 2'.
    const saysCrew = (t, c) => { const flat = ' ' + words(t).join(' ') + ' ', w = words(c.name); return flat.includes(` ${w.join(' ')} `) || w.length > 2 && flat.includes(` ${w.slice(-2).join(' ')} `); };
    const saysSupplier = (t, s) => { const w = words(s.name)[0]; return words(t).includes(w) && B.supplier.filter(x => words(x.name)[0] === w).length === 1; };

    function stepsIn(t, job) {
      // The job's own words don't count once: in 'bench frames', 'frames' is not the step 'Weld frames'.
      const left = stems(t); if (jobsIn(t).includes(job)) for (const w of jobWords.get(job)) if (left.includes(w)) left.splice(left.indexOf(w), 1);
      const has = new Set(left), list = stepsOf(job);
      const seen = {}; for (const s of list) for (const w of new Set(stems(s.name))) seen[w] = (seen[w] || 0) + 1;
      const score = s => {
        const name = stems(s.name).filter(w => has.has(w));
        return name.reduce((n, w) => n + 2 / seen[w], 0) + (saysCrew(t, id(B.crew, s.crew)) || stems(id(B.crew, s.crew).name).some(w => has.has(w)) ? 1 : 0);
      };
      const all = list.map(s => [s, score(s)]), top = Math.max(0, ...all.map(x => x[1]));
      return top ? all.filter(x => x[1] === top).map(x => x[0]) : [];
    }

    // Every date the plan holds for this job, before and after.
    function factsOf(job, steps, orders) {
      const f = [];
      for (const s of steps) {
        const n = id(A.step, s.id); if (!n) continue;
        f.push({ what: 'start', step: s, old: s.start, now: n.start });
        if (lastDay(s) !== s.start) f.push({ what: 'end', step: s, old: lastDay(s), now: lastDay(n) });
      }
      for (const o of orders) { const n = id(A.order, o.id); if (n) f.push({ what: 'due', order: o, old: o.due, now: n.due }); }
      return f;
    }
    const finish = (T, j) => T.step.filter(s => s.job === j.id).map(lastDay).sort().pop();

    function check(part, dates, job, named, loose) {
      // An order is named by its number, or by what is in it: 'the white fabric gets here May 12'.
      const flat = ` ${words(part).join(' ')} `, called = B.order.filter(o => { const w = words(o.name || ''); return w.length > 1 && flat.includes(` ${w.join(' ')} `) && !B.job.some(j => words(j.name).join(' ') === w.join(' ')); });
      const out = [], byId = B.order.find(o => flat.includes(` ${words(o.id).join(' ')} `)) || called.length === 1 && dates.some(d => d === called[0].due) && (!job || id(B.step, called[0].step).job === job.id) && called[0] || undefined;
      if (byId && !job) job = id(B.job, id(B.step, byId.step).job);
      if (!job) return out;
      const mine = byId ? [byId] : B.order.filter(o => id(B.step, o.step).job === job.id);
      const sold = mine.filter(o => saysSupplier(part, id(B.supplier, o.supplier)) || saysSupplier(part, id(A.supplier, id(A.order, o.id)?.supplier) || { name: '-' }));
      // 'Table pieces: glue party May 23' is not about the shop Party Barn: a shop only counts when the date or the full name fits it.
      const orders = byId ? [byId] : sold.filter(o => !dates.length || dates.includes(o.due) || dates.includes(id(A.order, o.id)?.due) || [id(B.supplier, o.supplier), id(A.supplier, id(A.order, o.id)?.supplier)].some(x => x && flat.includes(` ${words(x.name).join(' ')} `)));
      let steps = byId ? [] : stepsIn(part, job), by;

      for (const o of orders) {
        const n = id(A.order, o.id); if (!n || n.supplier === o.supplier) continue;
        const was = id(B.supplier, o.supplier), now = id(A.supplier, n.supplier);
        // Another order for the same job may still come from the old supplier.
        const other = !byId && mine.some(x => x !== o && id(A.order, x.id).supplier === o.supplier);
        if (saysSupplier(part, was) && !saysSupplier(part, now) && !other) out.push({ sure: !MOVED.test(part), kind: 'supplier', job: job.id, order: o.id, old: was.name, now: now.name });
      }

      const all = factsOf(job, stepsOf(job), mine);
      if (!steps.length && !orders.length && dates.length && options.reader && !MOVED.test(part)) {
        const list = stepsOf(job).sort((a, b) => a.no - b.no), skip = new Set([...words(job.name), ...words(job.customer || '')]);
        const said = options.reader.whichStep(words(part).filter(w => !skip.has(w) && !skip.has(w + 's')).join(' '), list.map(s => s.name));
        const pick = said.step >= 0 && said.sure >= options.reader.cut && list[said.step];
        // The model only counts when the date agrees with it: that step had this very date in the old plan.
        if (pick && dates.includes(pick.start) && id(A.step, pick.id)?.start !== pick.start) { steps = [pick]; by = 'model'; }
      }
      const near = steps.length || orders.length ? factsOf(job, steps, orders) : all;
      for (const date of new Set(dates)) {
        const fits = near.filter(f => f.old === date);
        if (!fits.length || fits.some(f => f.now === date) || near.some(f => f.now === date && (near !== all || f.what !== 'end'))) continue;
        const f = fits.find(x => x.what !== 'end') || fits[0];
        if (dates.includes(f.now) || out.some(x => x.step && x.step === f.step?.id)) continue;
        if (new Set(fits.filter(x => x.what === f.what).map(x => x.now)).size > 1) continue;
        out.push({ sure: (steps.length > 0 || orders.length > 0) && !MOVED.test(part) && !loose, ...(by && { by }), kind: 'date', what: f.what, job: job.id, step: f.step?.id, order: f.order?.id, old: f.old, now: f.now });
      }

      for (const s of steps.length ? steps : stepsOf(job).filter(s => saysCrew(part, id(B.crew, s.crew)))) {
        const n = id(A.step, s.id), was = id(B.crew, s.crew), now = n && id(A.crew, n.crew);
        if (now && now.id !== was.id && saysCrew(part, was) && !saysCrew(part, now)) out.push({ sure: !MOVED.test(part), kind: 'crew', job: job.id, step: s.id, old: was.name, now: now.name });
      }

      const done = finish(A, job), wasDone = finish(B, job);
      if (named && dates.includes(job.promised) && done > job.promised && wasDone <= job.promised && !out.some(x => x.kind === 'date') && !dates.includes(done) && /\b(promis|told|finish|done|ready|complete|deliver|ship)/i.test(part))
        out.push({ sure: true, kind: 'late', job: job.id, old: job.promised, now: done });
      return out;
    }

    const out = [], seen = new Set();
    let head = null;
    text.replace(/\r\n?/g, '\n').split('\n').forEach((line, i) => {
      if (!line.trim()) { head = null; return; }
      const read = readDates(line, before.today, options.dates), jobs = jobsIn(read.text);
      let found = [];
      if (jobs.length > 1) {
        // Two jobs in one line: each part of the line speaks for its own job.
        let last = null;
        for (const part of line.split(/[;,]\s+(?!\d{4}\b)|\.\s+(?=[A-Z])|\s+(?:and|then|but)\s+/)) {
          const r = readDates(part, before.today, options.dates), j = jobsIn(r.text);
          if (j.length) last = j.length === 1 ? j[0] : null;
          if (last) found.push(...check(r.text, r.dates, last, true, r.loose));
        }
      } else {
        const bare = !read.dates.length && jobs.length === 1 && words(line).length <= jobWords.get(jobs[0]).length + 3;
        if (jobs.length) head = bare ? jobs[0] : null;
        const job = jobs[0] || head, parts = line.split(/[;,]\s+(?!\d{4}\b)/).map(p => readDates(p, before.today, options.dates));
        // 'weld 1/29, coat 2/2, pack 2/10': each date belongs to the step beside it.
        if (job && parts.filter(p => p.dates.length).length > 1 && parts.every(p => !p.dates.length || stepsIn(p.text, job).length)) for (const p of parts) found.push(...check(p.text, p.dates, job, jobs.length > 0, p.loose));
        else found = check(read.text, read.dates, job, jobs.length > 0, read.loose);
      }
      for (const f of found) {
        const key = [i, f.kind, f.step, f.order, f.old].join('|');
        if (!seen.has(key)) { seen.add(key); out.push({ line: i + 1, text: line.trim(), ...f }); }
      }
    });
    return out;
  }

  root.checkNotes = checkNotes;
  if (typeof module !== 'undefined') module.exports = { checkNotes, readDates };
})(typeof globalThis !== 'undefined' ? globalThis : this);
