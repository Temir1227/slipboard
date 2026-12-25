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
  const stem = w => (w.length > 4 ? w.replace(/(ing|ers|er|ed|es|s)$/, '') : w.replace(/s$/, '')).replace(/(?<=..v)e$/, '');
  const keys = s => flat(s).split(' ').filter(w => w.length > 1 && !DULL.has(w)).map(stem);
  const same = (a, b) => a === b || Math.min(a.length, b.length) > 3 && (a.startsWith(b) || b.startsWith(a));
  const NUM = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, another: 1, 'a couple of': 2, 'a few': 3 };

  // Words the rules below know. Any other word that is no name of something in the plan is shown as not used.
  const KNOWN = new Set(('sick ill flu covid hospital hurt injured stuck vacation holiday leave trip travel travelling traveling unavailable available busy gone away off back better called couple few half ' +
    'delay delayed slip slipped push pushed bumped behind ahead additional overrun held set moved move changed change instead date reschedule rescheduled postpone postponed brought forward ' +
    'arrival deliver delivered landed land lands received picked shipped ship ships shipping showed show shows here there landing damaged broken wrong defective cracked missing short faulty complete completed completely wrapped over through approved passed signed paid bought sent ' +
    'cancel cancelled canceled called dropped quit longer handle handles make makes made doing going gonna goes give swap cover covers covering covered help helps everyone everybody nobody one crew guy guys team snowed rained closed today tomorrow deadline due wants want ' +
    'say says said told tells tell me i im ive ill us just only also again then than now really very about around least most whole full extra other another only because due yes sorry unfortunately ok okay hi hey please think know probably maybe might could would should perhaps possibly if can cannot cant could planned plan plans original originally scheduled schedule time times task job am pm noon morning afternoon evening hour hours one two three four five six seven eight nine ten no yet still any anymore more much part rest work works working workday workdays weekend monday tuesday wednesday thursday friday saturday sunday failed redo behind started start starts starting began begin early earlier later sooner asap').split(' ').map(w => w.replace(/s$/, '')));
  // Two pieces of news in one sentence are taken apart when each stands on its own.
  function readSay(raw, c) {
    const one = readOne(raw, c); if (one.rest || one.no === '') return one;
    const text = raw.trim(), strong = r => !r.weak && r.no === undefined;
    for (const m of text.matchAll(/(?:,? +(?:and|but|also|plus)|[,;]) +/gi)) { const a = text.slice(0, m.index), b = text.slice(m.index + m[0].length), x = readOne(a, c); if (!strong(x)) continue; const y = readOne(b, c); if (strong(y) && y.found && x.found) return { ...x, rest: b }; }
    return one;
  }
  function readOne(raw, c) {
    const { things: T, today, week } = c, tests = root.planTests || {}, read = tests.readDate, DATE = tests.DATE;
    // One thing at a time. The rest is handed back, so that it can be said next.
    const parts = raw.trim().split(/(?<=[.!?;])\s+|\n+/).map(s => s.trim()).filter(Boolean), text = (parts[0] || '').replace(/[.!?;]+$/, ''), used = new Set(), rest = parts.slice(1).join(' ');
    const t = text.toLowerCase().replace(/[’]/g, "'").replace(/\s+/g, ' '), out = x => { const l = extras(x); return { ...x, found: used.size > 0, ...(maybe && { maybe }), ...(l.length && { unused: l }), ...(rest && { rest }) }; }, maybe = /\b(might|maybe|may|could|perhaps|possibly|probably|if)\b/.test(t) && !/\bcouldn/.test(t);
    if (!t) return { no: '' };
    // Every word that belongs to nothing in the answer.
    const extras = x => { const ids = new Set(), walk = a => { if (!a || typeof a !== 'object') return; for (const v of Object.values(a)) if (typeof v === 'string' && name[v]) ids.add(v); else if (Array.isArray(v)) v.forEach(q => typeof q === 'string' && name[q] ? ids.add(q) : walk(q)); else walk(v); }; walk(x); const near = new Set([...ids].flatMap(i => { const s = [...T.step, ...T.order].find(q => q.id === i); return [i, ...(s ? [s.job, s.crew, s.supplier, s.step, ...(s.with || [])] : [])]; }).filter(Boolean).flatMap(i => flat(name[i]).split(' ').map(stem))); if (!ids.size) return []; return [...new Set(flat(left).split(' ').filter(w => w.length > 1 && !/^\d+$/.test(w) && !DULL.has(w) && !KNOWN.has(w.replace(/s$/, '')) && ![...near].some(k => same(k, stem(w)))))].slice(0, 6); };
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
    left = left.replace(/\b(a|an|one|\d+) (day|week)s? and a half\b/g, (_, n, u) => `${Math.ceil((NUM[n] ?? +n) * (u === 'week' ? 7 : 1) + (u === 'week' ? 3.5 : .5))} days`).replace(/\bhalf a week\b/g, '4 days').replace(/\b(?:half a|a half) day\b/g, '1 day').replace(/\b(\d+)\.(\d+) (day|week)s?\b/g, (_, a, b, u) => `${Math.ceil(+`${a}.${b}` * (u === 'week' ? 7 : 1))} days`).replace(/\b(\w+) (?:-|–|or|to) (?=\w+ (?:more |extra )?(?:days|weeks)\b)/g, (s, a) => /^\d+$/.test(a) || NUM[a] ? '' : s);
    let days = 0; const LEN = new RegExp(`\\b(\\d+|${Object.keys(NUM).sort((a, b) => b.length - a.length).join('|')})(?: (?:more|extra|other|whole|full|additional))* (day|week|month)s?\\b`);
    const len = left.match(LEN); if (len) { days = (NUM[len[1]] ?? +len[1]) * (len[2] === 'week' ? week === 5 ? 5 : 7 : len[2] === 'month' ? week === 5 ? 21 : 30 : 1); left = left.replace(LEN, ' '); }
    days = Math.min(400, days);
    const work = (a, b) => { let n = 0; for (let x = utc(a); x < utc(b); x += DAY) if (week !== 5 || ![0, 6].includes(new Date(x).getUTCDay())) n++; return n; };

    // Who and what is it about?
    const words = flat(left).split(' '), people = T.crew.filter(p => p.name !== 'Me' && p.name !== 'Nobody yet' && p.name !== 'Waiting' && (n => words.join(' ').includes(n) && new RegExp(`(^| )${n.replace(/[^\p{L}\p{N} ]/gu, '')}( |$)`, 'u').test(words.join(' ')) || n.split(' ')[0].length > 2 && words.includes(n.split(' ')[0]))(flat(p.name))).sort((a, b) => words.indexOf(flat(a.name).split(' ')[0]) - words.indexOf(flat(b.name).split(' ')[0]));
    const mine = /(^|\W)(i|i'm|i've|i'll|me|myself)(\W|$)/.test(t), said = keys(left.replace(/\bmoved\b/g, ' ')).filter(k => !people.some(p => flat(p.name).split(' ').map(stem).includes(k)));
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

    const through = /\b(got|came through|went through|approved|passed|signed|paid|sent|bought|printed|received|picked up)\b/.test(t);
    // 'The posters are printed' is about Print posters.
    const did = () => { const l = t.match(/\b\p{L}+(?:ed|ilt|ut|ung|own)\b/gu) || []; return /\b(is|are|was|were|has|have|been|got|all)\b/.test(t) && steps.some(([, s]) => { const v = keys(s.name)[0]; return v && l.some(w => same(stem(w), v)); }); };
    const no = /\b(not|isn't|aren't|hasn't|haven't|wasn't|won't|never|didn't|no)\b/.test(t), yet = /\b(yet|still)\b/.test(t);
    const landed = /\b(arrived|came|is here|are here|has come|have come|showed up|were delivered|was delivered|got delivered|delivered|landed|received|got the|picked up)\b/.test(t), coming = /\b(com(e|es|ing)|arriv\w*|deliver\w*|land(s|ing)?|ship\w*|show(s|ing)? up|here)\b/.test(t);
    const doneWord = /\b(done|finished|complete|completed|ready|did|all set|wrapped up|over with)\b/.test(t), bad = /\b(damaged|broken|wrong|defective|cracked|missing|short|faulty)\b/.test(t);
    const away = /\b(sick|ill|away|out|off|gone|vacation|holiday|leave|unavailable|not available|busy|travel\w*|flu|covid|hospital|hurt|injured|stuck|not coming in|not coming|can'?t (make it|come|work|be there|help)|cannot (make it|come|work)|won'?t (make it|be there|be here|come|be in)|isn'?t (coming|here|available|in)|called in|day off|days off|no show|no-show)\b/.test(t);
    const slow = /\b(longer|more|another|extra|late|behind|delay\w*|slip\w*|push\w*|still needs?|additional|over ?run\w*|held up|set back|back ?ordered)\b/.test(t), moved = /\b(moved|changed|now|instead|new date|reschedul\w*|postpon\w*|push\w*|bumped|brought forward|delay\w*)\b/.test(t);
    const to_ = found.find(f => f.how === 'to' && f.on), end = to_ && found.some(f => f.how === 'from') ? to_ : found.find(f => f.on), back = found.find(f => /^(until|till|til)$/.test(f.how || '')), thru = found.find(f => /^(through|thru)$/.test(f.how || '') || f.how === 'to' && found.length > 1), from = found.find(f => f.on && /^(from|on|since|)$/.test(f.how || ''));

    for (const p of people) used.add(p.id); for (const [, x] of [...steps, ...orders, ...jobs]) used.add(x.id); if (mine) used.add('me');
    const early = /\b(early|earlier|sooner|ahead)\b/.test(t), part = /\bdone\b.*\b(except|but not|apart from|other than|besides)\b/.test(t) || /\b(half|halfway|almost|nearly|partly|partially|mostly|part of)\b/.test(t), fine = /\b(not|isn't|aren't|won't be|no longer) (?:late|delayed|behind)\b|\bno delays?\b|\bon (?:time|schedule|track)\b/.test(t);
    const gone_ = v => v < today ? { no: `${nice(v)} has passed. Which day did you mean?` } : null;
    if (fine && !days && !end) return out({ no: 'Good. Then nothing changes.' });
    if (/\b(cancel\w*|called off|dropped out|quit|no longer (need|happening))\b/.test(t)) {
      const x = steps[0]?.[1] || (jobs[0] && open.find(s => s.job === jobs[0][1].id)); return out(x && steps.length < 2 ? { link: x.id, note: `Open ${label(x)} and press Edit. There you can delete it or change it to what comes instead.` } : { no: 'Something is cancelled. Open the task on the schedule and press Edit to delete it or to change it.' });
    }
    // Somebody else does it now: "Sam will do the drinks instead of me", "Tom can't do the posters anymore".
    const cant = /\b(can'?t|cannot|won'?t|not able to|no longer)\b.*\b(do|finish|make|handle|help with)\b/.test(t), takes = /\b(instead of|take\w* over|taking over|will do|is doing|does|will handle|can do|goes to|give \w+ to|swap)\b/.test(t);
    if (steps.length && !doneWord && !slow && (cant || takes && people.length)) {
      const over = t.search(/\binstead of\b/), to = cant && !/\bso\b|\binstead\b/.test(t) ? null : people.find(p => over < 0 || t.indexOf(flat(p.name).split(' ')[0]) < over);
      // 'Sam can't do ...' is about a task of Sam. When none fits, Sam is away that day, or it asks.
      if (cant && people.length) { const p = people[0], own = open.filter(s => s.crew === p.id || s.with?.includes(p.id)); steps = steps.filter(x => own.includes(x[1])); if (!steps.length) { if (end) return out({ event: { crew: p.id, days: 1, ...(end.on > today && { from: end.on }) } }); if (!own.length) return out({ no: `${p.name} has no open task in this plan.` }); return out({ ask: `Which task of ${p.name}?`, options: own.slice(0, 6).map(s => [label(s), { ask: `Who does ${s.name} instead?`, options: T.crew.filter(q => q.id !== s.crew && !['Nobody yet', 'Waiting'].includes(q.name)).slice(0, 12).map(q => [q.name === 'Me' ? 'I do' : q.name, { give: [s.id, q.id] }]) }]) }); } }
      const r = pickStep(s => to ? to.id === s.crew ? { no: `${label(s)} is with ${to.name} already.` } : { give: [s.id, to.id] } : { ask: `Who does ${s.name} instead?`, options: T.crew.filter(p => p.id !== s.crew && !['Nobody yet', 'Waiting'].includes(p.name)).slice(0, 12).map(p => [p.name === 'Me' ? 'I do' : p.name, { give: [s.id, p.id] }]) });
      if (r) return out(r);
    }
    // A person is away.
    const pair = people.length > 1 && raw.match(new RegExp(`\\b${people[0].name.replace(/[^\p{L}\p{N} ]/gu, '.')}\\s+(?:and|&)\\s+(?=${people[1].name.replace(/[^\p{L}\p{N} ]/gu, '.')})`, 'iu'));
    const everyone = /\b(everyone|everybody|nobody|no one|all of us|the crew|snowed|rained|closed)\b/.test(t), who = people[0] || (mine && me) || (everyone && T.crew.find(p => p.name === 'Everyone'));
    const both = x => { const r = out(x); if (pair) { r.rest = raw.replace(pair[0], ''); delete r.unused; } return r; };
    if (away && who && !(orders.length && at(orders) > 1) && !(slow && steps.length && !/\b(sick|ill|away|vacation|holiday)\b/.test(t))) {
      const span = found.find(f => f.span), several = found.filter(f => f.on).map(f => f.on).sort(), make = (a, n) => n < 1 ? { no: 'That day is not a workday in this plan.' } : { event: { crew: who.id, days: Math.min(400, n), ...(a > today && { from: a }) } };
      if (/\b(back|better)\b/.test(t) && !back && !thru && end && !no) return both(make(today, work(today, end.on)));
      if (thru) { const a = from && from !== thru ? from.on : today; return both(make(a, work(a, iso(utc(thru.on) + DAY)))); }
      if (back) { const a = found.find(f => f.on && f !== back)?.on || today; const to = back.on; return both({ ask: `Is ${who.name === 'Me' ? 'that day, ' : who.name + ' back on '}${nice(to)}${who.name === 'Me' ? ', a day you are back' : ''}, or still away that day?`, options: [[`Back on ${nice(to)}`, make(a, work(a, to))], [`Away on ${nice(to)} too`, make(a, work(a, iso(utc(to) + DAY)))]] }); }
      if (span) return both(make(span.from, work(span.from, iso(utc(span.to) + DAY))));
      if (several.length > 1 && !days) { const run = several.every((x, i) => !i || work(several[i - 1], x) <= 1); return both(run ? make(several[0] < today ? today : several[0], work(several[0] < today ? today : several[0], iso(utc(several.at(-1)) + DAY))) : { no: 'Those days do not follow each other. Say them one at a time.' }); }
      const a = end && end.on >= today ? end.on : today; if (days) return both(make(a, days)); if (end) return both(make(a, work(a, iso(utc(a) + DAY)))); if (/\btoday\b/.test(t)) return both(make(today, 1));
      return both(howMany(n => make(today, n)));
    }
    if (people.length && /\bback\b/.test(t)) { const p = people[0]; return out({ link: p.id, note: `Open ${p.name}, press Edit, and take the days off away.` }); }
    // Something was delivered, or it comes on another day.
    const stuff = orders.length && at(orders) >= at(steps) - .45 && (coming || landed || bad || at(orders) > at(steps) + .3 && !doneWord);
    if (stuff) {
      const later = o => { const d = end && end.on, base = o.due > today ? o.due : today; if (d) return d > base ? { event: { orders: o.ids, days: work(base, d) } } : d === o.due ? { no: `${o.name} was planned for ${nice(d)} already. Nothing changes.` } : { ordered: [o.ids, d] }; if (days && early) { const d = iso(Math.max(utc(o.due) - days * DAY, utc(today))); return { ordered: [o.ids, d] }; } return days ? { event: { orders: o.ids, days } } : null; };
      if (landed && !bad && !no && !yet && !part && !days && (!end || end.on <= today)) return out(pickOrder(o => ({ got: o.ids })));
      if (end || days) return out(pickOrder(o => later(o)));
      if (no || yet || slow || bad || moved || coming) return out(pickOrder(o => howMany(n => ({ event: { orders: o.ids, days: n } }))));
    }
    // A goal has to be ready on another day.
    // The day a goal is about, such as the fair in 'School fair'. Moving it moves the due date. Moving any other task never does.
    const main = s => { const j = T.job.find(x => x.id === s.job), l = T.step.filter(x => x.job === s.job); return !!j && !j.free && s.on && s.start === j.promised && !l.some(x => x.start > s.start) && (l.length === 1 || T.crew.find(c => c.id === s.crew)?.name === 'Everyone' || keys(j.name).some(a => keys(s.name).some(b => same(a, b)))); };
    const moveTo = s => { const n = end.on > s.start ? work(s.start > today ? s.start : today, end.on) : 0; return main(s) ? null : n > 0 ? { event: { step: s.id, days: n, later: true } } : { promised: [s.job, end.on], day: s.id, keep: true }; };
    const fixed = steps.filter(x => x[1].on); if (end && fixed.length === 1 && fixed.length === steps.length && moved && gone_(end.on)) return out(gone_(end.on));
    if (end && fixed.length === 1 && fixed.length === steps.length && moved) { const s = fixed[0][1]; if (moveTo(s)) return out(moveTo(s)); const also = open.filter(x => x.on && x.id !== s.id && (x.job === s.job && x.start < s.start || x.start === s.start)).map(x => x.id); return out({ promised: [s.job, end.on], day: s.id, ...(also.length && { also }) }); }
    if (end && jobs.length && (at(jobs) >= at(steps) || !steps.length) && /\b(by|due|deadline|needs? it|wants? it|moved|moving|is now|now|instead|postponed|rescheduled|brought forward|delay\w*|push\w*|chang\w*|have to|has to|must)\b/.test(t)) { const f = j => gone_(end.on) || ({ promised: [j.id, end.on] }); return out(jobs.length === 1 ? f(jobs[0][1]) : { ask: 'Which one do you mean?', options: jobs.slice(0, 6).map(([, j]) => [j.name, f(j)]) }); }
    if (steps.length) {
      // 'The flight moved to the 15th' while the plan says 'Book the flights': the booking or the flight?
      const verb = s => (s.name.match(/^(book|order|buy|reserve|plan|call|email|ask|invite|pack for|prepare for)\b/i) || [])[1]; const shift = /\b(moved|changed|resched\w*|postponed|delayed|pushed|brought forward|is on|are on|is now|leaves|now on)\b/.test(t);
      if (shift && steps.length === 1 && (end || days) && verb(steps[0][1]) && !new RegExp(`\\b${stem(verb(steps[0][1]).toLowerCase())}`).test(t)) { const s = steps[0][1], v = verb(s), what = s.name.slice(v.length).trim(), w = days || Math.max(1, work(s.start > today ? s.start : today, end.on)); return out({ ask: `Is it “${s.name}” that is later, or ${/^(the|my|our) /i.test(what) ? what : 'the ' + what} itself?`, options: [[`“${s.name}” is later`, { event: { step: s.id, days: w, later: true } }], ['The thing itself', end ? gone_(end.on) || { ask: `What has to be ready on ${nice(end.on)} now?`, options: T.job.filter(j => open.some(x => x.job === j.id)).slice(0, 6).map(j => [j.name, { promised: [j.id, end.on] }]) } : { no: 'Say which day it is now, or change the date of the goal it belongs to.' }]] }); }
      // A task of one day, or one with a set day, that has not begun: a new date moves it. It does not get longer.
      const whole = s => s.start >= today && (s.on || s.days === 1), set = !/\b(until|till|til|by|ready|done|finish\w*|complete\w*|longer|still|need\w*)\b/.test(t);
      if (end && set && !days && steps.every(x => whole(x[1]))) return out(pickStep(s => { const n = work(s.start, end.on); return gone_(end.on) || (n > 0 ? { event: { step: s.id, days: n, later: true } } : end.on === s.start ? { no: `${label(s)} is planned for ${nice(s.start)} already. Nothing changes.` } : s.on ? { promised: [s.job, end.on], day: s.id, ...(!main(s) && { keep: true }) } : { no: `${label(s)} is planned for ${nice(s.start)}. To do it earlier, open it on the schedule and change its start.` }); }));
      if (days && !early && /\b(delayed|pushed|postponed|moved|starts?)\b/.test(t) && !/\b(longer|more|extra|still)\b/.test(t) && steps.every(x => whole(x[1]))) return out(pickStep(s => ({ event: { step: s.id, days, later: true } })));
      if (early && days && !no) return out(pickStep(s => ({ no: `${label(s)} is ahead. Nothing has to move. Say when it is done.` })));
      if ((doneWord || through || did()) && !part && !no && !yet && !days && (!end || end.on <= today)) return out(pickStep(s => ({ done: s.id })));
      // 'Demo took 5 days': that is the whole length, not extra days.
      if (days && /\b(took|takes?|taking|will take)\b/.test(t) && !/\b(longer|more|another|extra|additional|over|late|behind)\b/.test(t)) return out(pickStep(s => { const n = days - s.days, l = [['It is done', { done: s.id }]]; if (n > 0) l.push([`Not done, ${n} more than planned`, { event: { step: s.id, days: n } }]); return { ask: `${label(s)} was planned for ${s.days} ${s.days === 1 ? 'day' : 'days'}. Is it done now?`, options: l.length > 1 ? l : [...l, ['Not yet', { no: 'Then nothing changes.' }]] }; }));
      const slower = n => s => ({ event: { step: s.id, days: n } }), last = s => c.end?.(s.id) || s.start;
      if (days && (slow || no || yet || /\b(need|takes?|took|will|gonna|going to)\b/.test(t))) return out(pickStep(slower(days)));
      if (end) return out(pickStep(s => { const base = last(s) > iso(utc(today) - DAY) ? last(s) : iso(utc(today) - DAY), n = work(iso(utc(base) + DAY), iso(utc(end.on) + DAY)); return n > 0 ? { event: { step: s.id, days: n } } : { no: `${label(s)} is planned to end ${nice(last(s))}, so that still works.` }; }));
      if (no || yet || slow || bad || part || /\b(failed|stuck|started)\b/.test(t)) return out(pickStep(s => howMany(n => ({ event: { step: s.id, days: n } }))));
      return out(pickStep(s => ({ weak: true, ask: `What about ${label(s)}?`, options: [['It is done', { done: s.id }], ['It takes longer', howMany(n => ({ event: { step: s.id, days: n } }))]] })));
    }
    if (days && (slow || yet) && open.length) { const near = open.filter(s => s.start <= today).slice(0, 6), l = near.length ? near : open.slice().sort((a, b) => a.start < b.start ? -1 : 1).slice(0, 6); return out({ ask: `Which task takes ${days} ${days === 1 ? 'day' : 'days'} longer?`, options: l.map(s => [label(s), { event: { step: s.id, days } }]) }); }
    if (who && !people.length && !away) return out({ no: 'I did not find a task, a delivery or a person of this plan in that.' });
    if (who) return out({ weak: true, ask: `What about ${who.name === 'Me' ? 'you' : who.name}?`, options: [[`${who.name === 'Me' ? 'I am' : who.name + ' is'} away`, howMany(n => ({ event: { crew: who.id, days: n } }))]] });
    if (/\b(\d{1,2} ?(am|pm)|\d{1,2}:\d\d|noon|morning|afternoon|hour)\b/.test(t)) return out({ no: 'This plan counts whole days, not hours. Nothing was changed.' });
    return out({ no: 'I did not find a task, a delivery or a person of this plan in that.' });
  }
  root.readSay = readSay;
  if (typeof module !== 'undefined') module.exports = { readSay };
})(typeof globalThis !== 'undefined' ? globalThis : this);
