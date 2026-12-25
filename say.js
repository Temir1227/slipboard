// Reads one sentence about what happened to a plan: "Ana is sick till Thursday", "the paint comes Monday", "posters are done".
//   readSay(text, {things, today, week, dates, now, end, due})   gives one of
//     {event: {crew|step|orders, days, from}}   {done: step}   {got: order}   {promised: [job, date]}   {give: [step, crew]}   {link: id, note}
//     {ask: question, options: [[words, answer], ...]}   {no: why it could not be used}
// Fixed rules. It never guesses between two things that fit equally well: it asks.
(function (root) {
  'use strict';
  const DAY = 864e5, utc = s => Date.parse(s + 'T00:00:00Z'), iso = t => new Date(t).toISOString().slice(0, 10);
  const flat = s => String(s ?? '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[’']s\b/g, '').replace(/n[’']t\b/g, 'nt').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
  const DULL = new Set('the a an of to is are was be been my our your his her their for on in at and or it its this that with from by up out we you they he she as so but now will wont not nt all some more new get got do does did done finished ready late early take takes took longer day days week weeks need needs come comes coming arrive arrives arrived delivery delivered order until till still yet'.split(' '));
  const stem = w => w.length > 4 ? w.replace(/(ing|ers|er|ed|es|s)$/, '') : w.replace(/s$/, '');
  const keys = s => flat(s).split(' ').filter(w => w.length > 1 && !DULL.has(w)).map(stem);
  const same = (a, b) => a === b || Math.min(a.length, b.length) > 3 && (a.startsWith(b) || b.startsWith(a));
  const NUM = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, another: 1, 'a couple of': 2, 'a few': 3 };

  function readSay(raw, c) {
    const { things: T, today, week } = c, tests = root.planTests || {}, read = tests.readDate, DATE = tests.DATE;
    // One thing at a time. The rest is handed back, so that it can be said next.
    const parts = raw.trim().split(/(?<=[.!?;])\s+|\n+/).map(s => s.trim()).filter(Boolean), text = (parts[0] || '').replace(/[.!?;]+$/, ''), rest = parts.slice(1).join(' ');
    const t = text.toLowerCase().replace(/[’]/g, "'").replace(/\s+/g, ' '), out = x => ({ ...x, ...(rest && { rest }) });
    if (!t) return { no: '' };
    const open = T.step.filter(s => !s.done), me = T.crew.find(x => x.name === 'Me'), name = Object.fromEntries([...T.step, ...T.job, ...T.crew, ...T.supplier, ...T.order].map(x => [x.id, x.name]));
    const label = s => name[s.job] && flat(name[s.job]) !== flat(s.name) ? `${s.name}, ${name[s.job]}` : s.name;

    // Dates and lengths.
    const found = []; let left = t;
    const nice = s => new Date(s + 'T00:00Z').toLocaleDateString('en-US', { timeZone: 'UTC', weekday: 'short', month: 'short', day: 'numeric' });
    const wd = new Date(utc(today)).getUTCDay(), monday = utc(today) - ((wd + 6) % 7) * DAY;
    left = left.replace(/\b(?:the |rest of )*(next|this|all) week\b/, (_, k) => { const a = k === 'next' ? monday + 7 * DAY : utc(today); found.push({ from: iso(a), to: iso(monday + (k === 'next' ? 13 : 6) * DAY), span: true }); return ' '; });
    if (DATE) left = left.replace(new RegExp(`(?<![\\p{L}\\p{N}])(until|till|til|through|thru|by|on|from|since|before|to|after)? ?(?:the )?(${DATE})(?![\\p{L}\\p{N}])`, 'giu'), (m, how, v) => { const d = read(v, today, c.dates); if (!d) return m; found.push({ on: d, how: (how || '').toLowerCase() }); return ' '; });
    left = left.replace(/\b(until|till|til|through|thru|by|on|from|to|before|after)? ?the (\d{1,2})(?:st|nd|rd|th)\b/g, (m, how, n) => { let [y, mo] = today.split('-').map(Number); for (let i = 0; i < 3; i++) { const x = new Date(Date.UTC(y, mo - 1 + i, +n)); if (x.getUTCDate() === +n && x.getTime() >= utc(today)) { found.push({ on: iso(x), how: how || '' }); return ' '; } } return m; });
    left = left.replace(/\b(?:the )?weekend\b/, () => { found.push({ from: iso(monday + 5 * DAY), to: iso(monday + 6 * DAY), span: true }); return ' '; });
    let days = 0; const LEN = new RegExp(`\\b(\\d+|${Object.keys(NUM).sort((a, b) => b.length - a.length).join('|')})(?: (?:more|extra|other|whole|full|additional))* (day|week|month)s?\\b`);
    const len = left.match(LEN); if (len) { days = (NUM[len[1]] ?? +len[1]) * (len[2] === 'week' ? week === 5 ? 5 : 7 : len[2] === 'month' ? week === 5 ? 21 : 30 : 1); left = left.replace(LEN, ' '); }
    days = Math.min(400, days);
    const work = (a, b) => { let n = 0; for (let x = utc(a); x < utc(b); x += DAY) if (week !== 5 || ![0, 6].includes(new Date(x).getUTCDay())) n++; return n; };

    // Who and what is it about?
    const words = flat(left).split(' '), people = T.crew.filter(p => p.name !== 'Me' && p.name !== 'Nobody yet' && p.name !== 'Waiting' && (n => words.join(' ').includes(n) && new RegExp(`(^| )${n.replace(/[^\p{L}\p{N} ]/gu, '')}( |$)`, 'u').test(words.join(' ')) || n.split(' ')[0].length > 2 && words.includes(n.split(' ')[0]))(flat(p.name)));
    const mine = /(^|\W)(i|i'm|i've|i'll|me|myself)(\W|$)/.test(t), said = keys(left).filter(k => !people.some(p => flat(p.name).split(' ').map(stem).includes(k)));
    const score = s => { const k = [...new Set(keys(s))]; return k.length ? said.filter(w => k.some(x => same(x, w))).length + (k.every(x => said.some(w => same(x, w))) ? .5 : 0) : 0; };
    const best = (l, f) => { const s = l.map(x => [f(x), x]).filter(x => x[0] >= 1).sort((a, b) => b[0] - a[0]); return s.length ? s.filter(x => x[0] === s[0][0]) : []; };
    const jobHint = new Set(best(T.job, j => score(j.name)).map(x => x[1].id));
    let steps = best(open, s => { const n = score(s.name); return n && n + (flat(name[s.job]) !== flat(s.name) && jobHint.has(s.job) ? .4 : 0) + (people.some(p => p.id === s.crew) || mine && s.crew === me?.id ? .3 : 0); });
    const lists = best(T.order.filter(o => !o.arrived), o => Math.max(score(o.name), score(o.id), T.supplier.length > 1 || T.order.length < 3 ? score(name[o.supplier]) - .2 : 0) + (jobHint.has(T.step.find(s => s.id === o.step)?.job) ? .2 : 0));
    // One truck can serve several tasks. It is one delivery to people.
    const orders = Object.values(lists.reduce((m, x) => { const o = x[1]; (m[[o.name, o.supplier, o.due].join()] ??= [x[0], { ...o, ids: [] }])[1].ids.push(o.id); return m; }, {}));
    const jobs = best(T.job.filter(j => open.some(s => s.job === j.id)), j => score(j.name));
    const at = l => l[0]?.[0] || 0; const pickStep = f => steps.length === 1 ? f(steps[0][1]) : steps.length ? { ask: 'Which one do you mean?', options: steps.slice(0, 6).map(([, s]) => [label(s), f(s)]) } : null;
    const pickOrder = f => orders.length === 1 ? f(orders[0][1]) : orders.length ? { ask: 'Which delivery do you mean?', options: orders.slice(0, 6).map(([, o]) => [`${o.name}, from ${name[o.supplier]}, due ${nice(o.due)}`, f(o)]) } : null;
    const howMany = f => ({ ask: `How many ${week === 5 ? 'workdays' : 'days'}?`, options: [1, 2, 3, 5, 7, 14].map(n => [String(n), f(n)]) });

    const no = /\b(not|isn't|aren't|hasn't|haven't|wasn't|won't|never|didn't|no)\b/.test(t), yet = /\b(yet|still)\b/.test(t);
    const landed = /\b(arrived|came|is here|are here|has come|have come|showed up|were delivered|was delivered|got delivered|delivered|landed|received|got the|picked up)\b/.test(t), coming = /\b(com(e|es|ing)|arriv\w*|deliver\w*|land(s|ing)?|ship\w*|show(s|ing)? up|here)\b/.test(t);
    const doneWord = /\b(done|finished|complete|completed|ready|did|all set|wrapped up|over with)\b/.test(t), bad = /\b(damaged|broken|wrong|defective|cracked|missing|short|faulty)\b/.test(t);
    const away = /\b(sick|ill|away|out|off|gone|vacation|holiday|leave|unavailable|not available|busy|travel\w*|flu|covid|hospital|hurt|injured|stuck|not coming in|not coming|can'?t (make it|come|work|be there|help)|cannot (make it|come|work)|won'?t (make it|be there|be here|come|be in)|isn'?t (coming|here|available|in)|called in|day off|days off|no show|no-show)\b/.test(t);
    const slow = /\b(longer|more|another|extra|late|behind|delay\w*|slip\w*|push\w*|still needs?|additional|over ?run\w*|held up|set back|back ?ordered)\b/.test(t), moved = /\b(moved|changed|now|instead|new date|reschedul\w*|postpon\w*|push\w*|bumped|brought forward|delay\w*)\b/.test(t);
    const end = found.find(f => f.on), back = found.find(f => /^(until|till|til)$/.test(f.how || '')), thru = found.find(f => /^(through|thru)$/.test(f.how || '') || f.how === 'to' && found.length > 1), from = found.find(f => f.on && /^(from|on|since|)$/.test(f.how || ''));

    if (/\b(cancel\w*|called off|dropped out|quit|no longer (need|happening))\b/.test(t)) {
      const x = steps[0]?.[1] || (jobs[0] && open.find(s => s.job === jobs[0][1].id)); return out(x && steps.length < 2 ? { link: x.id, note: `Open ${label(x)} and press Edit. There you can delete it or change it to what comes instead.` } : { no: 'Something is cancelled. Open the task on the schedule and press Edit to delete it or to change it.' });
    }
    // Somebody else does it now: "Sam will do the drinks instead of me", "Tom can't do the posters anymore".
    const cant = /\b(can'?t|cannot|won'?t|not able to|no longer)\b.*\b(do|finish|make|handle|help with)\b/.test(t), takes = /\b(instead of|take\w* over|taking over|will do|is doing|does|will handle|can do|goes to|give \w+ to|swap)\b/.test(t);
    if (steps.length && !doneWord && !slow && (cant || takes && people.length)) {
      const over = t.search(/\binstead of\b/), to = cant && !/\bso\b|\binstead\b/.test(t) ? null : people.find(p => over < 0 || t.indexOf(flat(p.name).split(' ')[0]) < over);
      if (cant && !to && people.length) steps = steps.filter(x => x[1].crew === people[0].id || !steps.some(y => y[1].crew === people[0].id));
      const r = pickStep(s => to ? to.id === s.crew ? { no: `${label(s)} is with ${to.name} already.` } : { give: [s.id, to.id] } : { ask: `Who does ${s.name} instead?`, options: T.crew.filter(p => p.id !== s.crew && !['Nobody yet', 'Waiting'].includes(p.name)).slice(0, 12).map(p => [p.name === 'Me' ? 'I do' : p.name, { give: [s.id, p.id] }]) });
      if (r) return out(r);
    }
    // A person is away.
    const everyone = /\b(everyone|everybody|nobody|no one|all of us|the crew|snowed|rained|closed)\b/.test(t), who = people[0] || (mine && me) || (everyone && T.crew.find(p => p.name === 'Everyone'));
    if (away && who && !(orders.length && at(orders) > 1) && !(slow && steps.length && !/\b(sick|ill|away|vacation|holiday)\b/.test(t))) {
      const span = found.find(f => f.span), make = (a, n) => n < 1 ? { no: 'That day is not a workday in this plan.' } : { event: { crew: who.id, days: Math.min(400, n), ...(a > today && { from: a }) } };
      if (/\b(back|better)\b/.test(t) && !back && !thru && end && !no) return out(make(today, work(today, end.on)));
      if (thru) { const a = from && from !== thru ? from.on : today; return out(make(a, work(a, iso(utc(thru.on) + DAY)))); }
      if (back) { const a = found.find(f => f.on && f !== back)?.on || today; const to = back.on; return out({ ask: `Is ${who.name === 'Me' ? 'that day, ' : who.name + ' back on '}${nice(to)}${who.name === 'Me' ? ', a day you are back' : ''}, or still away that day?`, options: [[`Back on ${nice(to)}`, make(a, work(a, to))], [`Away on ${nice(to)} too`, make(a, work(a, iso(utc(to) + DAY)))]] }); }
      if (span) return out(make(span.from, work(span.from, iso(utc(span.to) + DAY))));
      const a = end && end.on >= today ? end.on : today; if (days) return out(make(a, days)); if (end) return out(make(a, work(a, iso(utc(a) + DAY)))); if (/\btoday\b/.test(t)) return out(make(today, 1));
      return out(howMany(n => make(today, n)));
    }
    if (people.length && /\bback\b/.test(t)) { const p = people[0]; return out({ link: p.id, note: `Open ${p.name}, press Edit, and take the days off away.` }); }
    // Something was delivered, or it comes on another day.
    const stuff = orders.length && at(orders) >= at(steps) - .45 && (coming || landed || bad || at(orders) > at(steps) + .3 && !doneWord);
    if (stuff) {
      const later = o => { const d = end && end.on, base = o.due > today ? o.due : today; if (d) return d > base ? { event: { orders: o.ids, days: work(base, d) } } : d === o.due ? { no: `${o.name} was planned for ${nice(d)} already. Nothing changes.` } : { ordered: [o.ids, d] }; return days ? { event: { orders: o.ids, days } } : null; };
      if (landed && !bad && !no && !yet && (!end || end.on <= today)) return out(pickOrder(o => ({ got: o.ids })));
      if (end || days) return out(pickOrder(o => later(o)));
      if (no || yet || slow || bad || moved || coming) return out(pickOrder(o => howMany(n => ({ event: { orders: o.ids, days: n } }))));
    }
    // A goal has to be ready on another day.
    const fixed = steps.filter(x => x[1].on); if (end && fixed.length === 1 && fixed.length === steps.length && moved) return out({ promised: [fixed[0][1].job, end.on], day: fixed[0][1].id });
    if (end && jobs.length && (at(jobs) >= at(steps) || !steps.length) && /\b(by|due|deadline|needs? it|wants? it|moved|is now|postponed|rescheduled|brought forward)\b/.test(t)) { const f = j => ({ promised: [j.id, end.on] }); return out(jobs.length === 1 ? f(jobs[0][1]) : { ask: 'Which one do you mean?', options: jobs.slice(0, 6).map(([, j]) => [j.name, f(j)]) }); }
    if (steps.length) {
      if (doneWord && !no && !yet && !days && (!end || end.on <= today)) return out(pickStep(s => ({ done: s.id })));
      const slower = n => s => ({ event: { step: s.id, days: n } }), last = s => c.end?.(s.id) || s.start;
      if (days && (slow || no || yet || /\b(need|takes?|took|will|gonna|going to)\b/.test(t))) return out(pickStep(slower(days)));
      if (end) return out(pickStep(s => { const base = last(s) > iso(utc(today) - DAY) ? last(s) : iso(utc(today) - DAY), n = work(iso(utc(base) + DAY), iso(utc(end.on) + DAY)); return n > 0 ? { event: { step: s.id, days: n } } : { no: `${label(s)} is planned to end ${nice(last(s))}, so that still works.` }; }));
      if (no || yet || slow || bad || /\b(half|failed|stuck|started)\b/.test(t)) return out(pickStep(s => howMany(n => ({ event: { step: s.id, days: n } }))));
      return out(pickStep(s => ({ ask: `What about ${label(s)}?`, options: [['It is done', { done: s.id }], ['It takes longer', howMany(n => ({ event: { step: s.id, days: n } }))]] })));
    }
    if (days && (slow || yet) && open.length) { const near = open.filter(s => s.start <= today).slice(0, 6), l = near.length ? near : open.slice().sort((a, b) => a.start < b.start ? -1 : 1).slice(0, 6); return out({ ask: `Which task takes ${days} ${days === 1 ? 'day' : 'days'} longer?`, options: l.map(s => [label(s), { event: { step: s.id, days } }]) }); }
    if (who && !people.length && !away) return out({ no: 'I did not find a task, a delivery or a person of this plan in that.' });
    if (who) return out({ ask: `What about ${who.name === 'Me' ? 'you' : who.name}?`, options: [[`${who.name === 'Me' ? 'I am' : who.name + ' is'} away`, howMany(n => ({ event: { crew: who.id, days: n } }))]] });
    if (/\b(\d{1,2} ?(am|pm)|\d{1,2}:\d\d|noon|morning|afternoon|hour)\b/.test(t)) return out({ no: 'This plan counts whole days, not hours. Nothing was changed.' });
    return out({ no: 'I did not find a task, a delivery or a person of this plan in that.' });
  }
  root.readSay = readSay;
  if (typeof module !== 'undefined') module.exports = { readSay };
})(typeof globalThis !== 'undefined' ? globalThis : this);
