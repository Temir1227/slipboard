// Makes a plan from what people already have: a typed list, or a table with any column names. Fixed rules, no page code, no network.
//   readPlan(text, options)   says how it reads the text: {columns, items, goals, notes}
//   makePlan(items, options)  sets the dates and returns things in the data shape of engine.js
//   readXlsx(buffer)          the sheets of an Excel file as rows of text
(function (root) {
  'use strict';
  const DAY = 864e5, MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'], WEEK = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
  const M = '(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)';
  const W = '(?:sun(?:day)?|mon(?:day)?|tue(?:s(?:day)?)?|wed(?:nesday)?|thu(?:rs?(?:day)?)?|fri(?:day)?|sat(?:urday)?)';
  // Every way of writing a date that is understood.
  const DATE = `(?:${W},? +)?(?:\\d{4}-\\d{1,2}-\\d{1,2}|\\d{1,2}[/.]\\d{1,2}(?:[/.]\\d{2,4})?|${M}\\.? +\\d{1,2}(?:st|nd|rd|th)?(?:,? +\\d{4})?|\\d{1,2}(?:st|nd|rd|th)?[ -]${M}\\.?(?:,?[ -]\\d{2,4})?)|today|tomorrow|(?:this |next )?${W}`;
  const LONG = '(\\d+(?:\\.\\d+)?|an?|one|two|three|four|five|six|seven|half an?|half)[ -]*(days?|d|weeks?|wks?|w|hours?|hrs?|h|minutes?|mins?)\\b';
  const flat = s => String(s ?? '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^\p{L}\p{N}#%]+/gu, ' ').trim();
  const iso = t => new Date(t).toISOString().slice(0, 10), utc = s => Date.parse(s + 'T00:00:00Z');

  // order: 'mdy' or 'dmy', for dates like 1/9. seen gets a mark when that choice matters.
  function readDate(raw, today, order = 'mdy', seen = {}) {
    let v = String(raw ?? '').trim().toLowerCase().replace(/[ t]\d{1,2}:\d\d(:\d\d(\.\d+)?)?( ?[ap]m)?z?$/, ''); const now = utc(today);
    if (v === 'today') return today; if (v === 'tomorrow') return iso(now + DAY);
    let m = v.match(new RegExp(`^(this |next )?(${W})$`)); if (m) { const k = (WEEK.indexOf(m[2].slice(0, 3)) - new Date(now).getUTCDay() + 7) % 7; return iso(now + (m[1] === 'next ' && k === 0 ? 7 : k) * DAY); }
    v = v.replace(new RegExp(`^${W},? +`), ''); let y, mo, d;
    if ((m = v.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})$/))) [y, mo, d] = [+m[1], +m[2], +m[3]];
    else if ((m = v.match(/^(\d{1,2})[/.-](\d{1,2})(?:[/.-](\d{4}|\d\d))?$/))) { let a = +m[1], b = +m[2]; if (a <= 12 && b <= 12 && a !== b) seen.either = true; const dmy = a > 12 || order === 'dmy' && b <= 12; [mo, d] = dmy ? [b, a] : [a, b]; y = m[3]; }
    else if ((m = v.match(new RegExp(`^(${M})\\.? +(\\d{1,2})(?:st|nd|rd|th)?(?:,? +(\\d{4}))?$`)))) [mo, d, y] = [MONTHS.indexOf(m[1].slice(0, 3)) + 1, +m[2], m[3]];
    else if ((m = v.match(new RegExp(`^(\\d{1,2})(?:st|nd|rd|th)?[ -](${M})\\.?(?:,?[ -](\\d{4}|\\d\\d))?$`)))) [mo, d, y] = [MONTHS.indexOf(m[2].slice(0, 3)) + 1, +m[1], m[3]];
    else return null;
    const real = Y => { const t = new Date(Date.UTC(Y, mo - 1, d)); return t.getUTCMonth() === mo - 1 && t.getUTCDate() === d ? t.getTime() : null; };
    if (y) { y = +y; return real(y < 100 ? y + 2000 : y) === null ? null : iso(real(y < 100 ? y + 2000 : y)); }
    // No year: the one that is closest to today, and rather ahead than behind.
    const Y = +today.slice(0, 4), t = [Y - 1, Y, Y + 1].map(real).filter(x => x !== null && x >= now - 90 * DAY)[0]; return t === undefined ? null : iso(t);
  }
  // '2 days', '1 week', '3h'. A part of a day counts as a whole one.
  function readDays(raw, week) {
    const v = String(raw ?? '').trim().toLowerCase(); if (!v) return null; if (/^\d+(\.\d+)?$/.test(v)) return Math.min(400, Math.max(1, Math.ceil(+v)));
    const m = v.match(new RegExp('^' + LONG + '[?.]?$')); if (!m) return null;
    const n = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7 }[m[1]] || (/^half/.test(m[1]) ? .5 : +m[1]);
    return Math.min(400, Math.max(1, Math.ceil(/^w/.test(m[2]) ? n * (week === 7 ? 7 : 5) : /^d/.test(m[2]) ? n : /^h/.test(m[2]) ? n / 8 : 0)));
  }

  // What a column is, judged by its heading. The first pattern that fits best wins, and each kind is used once.
  const ROLES = {
    after: [/^(depends on|dependency|dependencies|predecessors?|waits? for|blocked by|after|requires|prerequisites?)$/, /depend|predecessor|blocked/],
    done: [/^(done|status|state|complete|completed|finished|progress|% ?complete|percent complete|checked)$/, /status|% ?complete/],
    end: [/^(due|due date|deadline|end|end date|finish|finish date|promised finish|target date|due by|needed by|complete by|by when|by)$/, /due|deadline|finish|end date|target/],
    start: [/^(start|start date|starts|begin|begins|begin date|from)$/, /start|begin/],
    days: [/^(days|workdays|duration|length|how long|estimate|time needed|effort|days needed|duration days|lead time)$/, /duration|days|estimate|how long/],
    who: [/^(who|owner|assigned to|assignee|assignees|assigned|person|responsible|crew|by whom|lead|staff|worker|machine|resource|resource names|team member|name of person)$/, /assign|owner|responsib|resource|\bwho\b/],
    no: [/^(#|no|nr|id|step no|number|task id|wbs|key|issue key)$/],
    goal: [/^(goal|job|project|group|phase|section|category|area|room|event|epic|bucket|workstream|part|list|milestone|parent|parent task|team|site|order|customer|client)$/, /project|category|phase|section|group/],
    task: [/^(task|tasks|task name|step|activity|to do|todo|to dos|what|action|action item|work|summary|title|subject)$/, /task|activity|action|to ?do/, /^(item|items|name|description|details|job)$/],
  };
  const KINDS = { task: 'Task', goal: 'Goal', who: 'Who does it', days: 'How long', start: 'Start', end: 'Due', done: 'Done or not', after: 'Waits for', no: 'Number', '': 'Not used' };
  function guess(heads) {
    const out = heads.map(() => ''), h = heads.map(flat), used = new Set();
    for (let level = 0; level < 3; level++) for (const [role, tests] of Object.entries(ROLES)) { if (used.has(role) || !tests[level]) continue; const i = h.findIndex((x, k) => x && !out[k] && (level !== 1 || !/\d/.test(x) && x.split(' ').length < 5) && tests[level].test(x)); if (i >= 0) { out[i] = role; used.add(role); } }
    return out;
  }
  const DONE = /^(done|complete|completed|finished|closed|yes|y|x|true|100 ?%|✓|✔|✅|☑|resolved|cancel+ed|n\/a)$/i;

  function table(rows, o) {
    const notes = [], seen = {}, wide = Math.max(...rows.map(r => r.length)), cell = (r, i) => (r[i] ?? '').trim();
    // A loose fit has to look like a heading: a few words, and no number. "Task 12, Ann, 2 days" is a task.
    // The headings are the row near the top that names the most kinds of column.
    let at = -1, best = 1; for (let i = 0; i < Math.min(rows.length, 15); i++) { const n = guess(rows[i]).filter(Boolean).length; if (n > best && rows[i].some((c, k) => guess(rows[i])[k] && !readDate(c, o.today))) { best = n; at = i; } }
    if (o.heading === true && at < 0) at = 0; if (o.heading === false) at = -1;
    const heads = Array.from({ length: wide }, (_, i) => at < 0 ? '' : cell(rows[at], i)), body = rows.map((r, i) => ({ r, line: i + 1 })).slice(at + 1).filter(x => x.r.some(c => (c ?? '').trim())), roles = guess(heads);
    const col = i => body.map(x => cell(x.r, i)).filter(Boolean), share = (i, f) => { const l = col(i); return l.length ? l.filter(f).length / l.length : 0; };
    // Columns nobody named are judged by what is in them.
    const free = () => heads.map((_, i) => i).filter(i => !roles[i]), has = k => roles.includes(k);
    if (!has('end') && !has('start')) for (const i of free()) if (!has('end') && share(i, v => !!readDate(v, o.today, o.dates)) > .7) roles[i] = 'end';
    if (!has('days')) for (const i of free()) if (!has('days') && at < 0 && share(i, v => !!readDays(v, o.week)) > .8) roles[i] = 'days';
    if (!has('task')) { const l = free().filter(i => col(i).length && share(i, v => /\p{L}/u.test(v)) > .6).sort((a, b) => new Set(col(b)).size * 100 + col(b).join('').length / 50 - new Set(col(a)).size * 100 - col(a).join('').length / 50); if (l.length) roles[l[0]] = 'task'; else { const g = roles.indexOf('goal'); if (g >= 0) roles[g] = 'task'; } }
    if (!has('who') && at < 0) for (const i of free()) if (!has('who') && col(i).length > 2 && new Set(col(i)).size <= col(i).length * .7 && share(i, v => /^\p{L}[\p{L} .'-]{0,24}$/u.test(v)) > .8) roles[i] = 'who';
    for (const [i, k] of Object.entries(o.columns || {})) if (+i < wide) { if (k) roles.forEach((r, j) => { if (r === k) roles[j] = ''; }); roles[i] = k; }
    const columns = heads.map((h, i) => ({ name: h || `Column ${i + 1}`, role: roles[i], sample: col(i).slice(0, 2).join(', ') })).filter((c, i) => heads[i] || col(i).length ? Object.assign(c, { i }) : false);
    const ix = Object.fromEntries(Object.keys(ROLES).map(k => [k, roles.indexOf(k)])), get = (x, k) => ix[k] < 0 ? '' : cell(x.r, ix[k]), items = [];
    if (ix.task < 0) return { columns, items, notes: ['No column looks like the tasks. Choose it above.'], either: false, table: true };
    let goal = '', filled = false; const unread = {};
    for (const x of body) {
      const name = get(x, 'task'), others = x.r.filter((c, i) => (c ?? '').trim() && i !== ix.task && i !== ix.no).length;
      if (get(x, 'goal')) goal = get(x, 'goal'); else if (ix.goal >= 0 && goal && name) filled = true;
      if (!name) continue;
      // A row with nothing but a name is a heading for the rows below it, when no column holds the goal.
      if (ix.goal < 0 && !others && wide > 1) { goal = name; continue; }
      const read = (k, f) => { const v = get(x, k); if (!v || /^(-|–|n\/?a|tbd|tba|\?)$/i.test(v)) return null; const r = f(v); if (r === null) (unread[k] ??= []).push(v); return r; };
      const state = get(x, 'done'), number = ix.no >= 0 ? get(x, 'no') : String(items.length + 1);
      items.push({ line: x.line, name: name.replace(/\s+/g, ' ').slice(0, 120), goal: goal.replace(/\s+/g, ' ').slice(0, 80), who: get(x, 'who'), days: read('days', v => readDays(v, o.week)), start: read('start', v => readDate(v, o.today, o.dates, seen)), end: read('end', v => readDate(v, o.today, o.dates, seen)), done: DONE.test(state) || state === '1' && /%|percent|progress/i.test(heads[ix.done]), after: get(x, 'after'), no: number });
    }
    for (const [k, l] of Object.entries(unread)) notes.push(`${KINDS[k]}: I could not read ${[...new Set(l)].slice(0, 3).map(v => `"${v.slice(0, 40)}"`).join(', ')}${l.length > 3 ? ` and ${l.length - 3} more` : ''}. I left ${l.length === 1 ? 'it' : 'them'} out.`);
    if (filled) notes.push('An empty goal cell takes the goal above it.');
    return { columns, items, notes, either: !!seen.either, table: true, heading: at + 1 };
  }

  const BULLET = /^\s*(?:[-*•–▪◦‣·]|\d{1,3}[.)])\s+/, BOX = /^\s*(?:[-*•]\s*)?\[( |x|X|✓)?\]\s*/;
  const TITLE = s => /^(me|i|us|we|my \w+|mom|dad)$/i.test(s) || /^(\p{Lu}[\p{L}.'’-]*)( (\p{Lu}[\p{L}.'’-]*|and|&|\+|of|the)){0,4}$/u.test(s) && s.length < 40;
  function list(lines, o) {
    const notes = [], seen = {}, items = [], goals = {}, date = v => readDate(v, o.today, o.dates, seen);
    const marked = lines.filter(l => BULLET.test(l.text) || BOX.test(l.text)).length, one = new RegExp(`^(?:${DATE})$`, 'i');
    const isGoal = (l, i) => { const t = l.text.trim(); if (/^#+\s/.test(t) || /:$/.test(t)) return true; if (BULLET.test(l.text) || BOX.test(l.text) || /^\s/.test(l.text)) return false; const n = lines[i + 1]?.text; return !!n && (marked ? BULLET.test(n) || BOX.test(n) : /^\s+\S/.test(n)); };
    let goal = '';
    lines.forEach((l, i) => {
      const head = isGoal(l, i), done = /^\s*(?:[-*•]\s*)?\[[xX✓]\]/.test(l.text) || /[✓✔✅]\s*$/.test(l.text) || /[,(]\s*done\)?\s*$/i.test(l.text);
      let t = l.text.replace(BOX, '').replace(BULLET, '').replace(/^#+\s*/, '').replace(/[✓✔✅]\s*$/, '').replace(/[,(]\s*done\)?\s*$/i, '').trim().replace(/:$/, '').trim(); if (!t) return;
      const it = { line: l.n, name: '', goal, who: '', days: null, start: null, end: null, done, after: '', needs: [], no: '' };
      // Commas, brackets and spaced dashes split a line. What is left over is the name first, and then who does it.
      const parts = t.split(/\s*[,;|()\t]\s*|\s+[-–—]+\s+/).map(s => s.trim()).filter(Boolean), rest = [];
      for (let p of parts) {
        let m;
        if ((m = p.match(new RegExp(`^needs? (.+?)(?: from (.+?))?,? (?:by|on|due|arriv\\w+(?: on)?|comes?(?: on)?) (${DATE})$`, 'i'))) && date(m[3])) { it.needs.push({ name: m[1], from: m[2] || '', due: date(m[3]) }); continue; }
        if ((m = p.match(new RegExp(`^(?:by|due(?: on| by)?|before|until|deadline:?|ends?(?: on)?|finish(?: by)?) +(${DATE})$`, 'i'))) && date(m[1])) { it.end = date(m[1]); continue; }
        if ((m = p.match(new RegExp(`^(?:starts?(?: on)?|from|on) +(${DATE})$`, 'i'))) && date(m[1])) { it.start = date(m[1]); continue; }
        if ((m = p.match(new RegExp(`^(?:from +)?(${DATE}) +(?:to|until|through) +(${DATE})$`, 'i'))) && date(m[1]) && date(m[2])) { it.start = date(m[1]); it.end = date(m[2]); continue; }
        if (one.test(p) && date(p)) { it.end = date(p); continue; }
        if (readDays(p, o.week) && /\D/.test(p)) { it.days = readDays(p, o.week); continue; }
        if ((m = p.match(/^(?:after|once|waits? for) +(.+)$/i)) && rest.length) { it.after += (it.after ? ';' : '') + m[1]; continue; }
        if ((m = p.match(/^(?:@|by +|who: *|owner: *)(.+)$/i)) && rest.length && !date(m[1])) { it.who = m[1]; continue; }
        // The same things at the end of a piece, without a comma.
        for (let go = true; go;) { go = false;
          if ((m = p.match(new RegExp(`^(.+?) +(?:by|due|before|until) +(${DATE})$`, 'i'))) && date(m[2])) { it.end = date(m[2]); p = m[1]; go = true; }
          else if ((m = p.match(new RegExp(`^(.+?) +${LONG}$`, 'i'))) && !/\b(for|in|every|within|the|last|first|next)$/i.test(m[1])) { it.days ??= readDays(p.slice(m[1].length), o.week); p = m[1]; go = true; }
          else if ((m = p.match(/^(.+?) +@(\S+)$/))) { it.who = m[2]; p = m[1]; go = true; }
        }
        rest.push(p);
      }
      it.rest = rest; it.name = rest[0] || t;
      if (head) { goal = rest.join(', ') || t; goals[goal] = { ...goals[goal], ...(it.end && { end: it.end }) }; return; }
      items.push(it);
    });
    // The last left-over piece is a person when it looks like a name, or is on two lines or more.
    const count = {}; for (const it of items) if (it.rest.length > 1) { const k = it.rest.at(-1).toLowerCase(); count[k] = (count[k] || 0) + 1; }
    for (const it of items) { if (it.rest.length > 1 && !it.who) { const p = it.rest.at(-1); if (TITLE(p) || count[p.toLowerCase()] > 1 && p.length < 30) { it.who = p; it.rest.pop(); } } it.name = it.rest.join(', ').slice(0, 120) || it.name; delete it.rest; }
    // 'after ...' without a comma counts only when it names another line.
    for (const it of items) if (!it.after) { const m = it.name.match(/^(.+?) +(?:after|once) +(.+)$/i); if (m && find(m[2], items.filter(x => x !== it)).length) { it.name = m[1]; it.after = m[2]; } }
    return { columns: [], items, goals, notes, either: !!seen.either, table: false };
  }

  const words = s => flat(s).split(' ').filter(w => w && !['the', 'a', 'an', 'of', 'to', 'is', 'are', 'done', 'finished'].includes(w));
  // Finds the lines a 'waits for' means: a number, a goal and number, a task, or a goal.
  function find(raw, items) {
    const v = flat(raw), num = String(raw).trim().match(/^#?(\d+(?:\.\d+)*)(?: ?(?:FS|SS|FF|SF)?(?: ?[+-] ?\d+ ?\w*)?)?$/i), pair = String(raw).match(/^(.*\S)\s*\/\s*(\S+)$/);
    if (num) return items.filter(x => x.no === num[1]);
    if (pair) { const l = items.filter(x => flat(x.goal) === flat(pair[1]) && x.no === pair[2]); if (l.length) return l; }
    const same = items.filter(x => flat(x.name) === v || x.no && flat(x.no) === v); if (same.length) return same.slice(0, 1);
    const goal = items.filter(x => x.goal && flat(x.goal) === v); if (goal.length) return goal;
    const w = words(raw); if (!w.length) return []; const near = items.filter(x => { const t = words(x.name); return w.every(a => t.some(b => a === b || a.length > 3 && b.length > 3 && (a.startsWith(b.slice(0, 4)) && b.startsWith(a.slice(0, 4))))); }); return near.length === 1 ? near : [];
  }

  function readPlan(text, options = {}) {
    const o = { today: options.today, week: options.week || 7, dates: options.dates || 'mdy', columns: options.columns, heading: options.heading };
    text = text.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n'); const lines = text.split('\n').map((t, i) => ({ text: t, n: i + 1 })).filter(l => l.text.trim());
    if (!lines.length) return { columns: [], items: [], notes: [], goals: {}, either: false, table: false };
    // It is a table when tabs, or the same number of commas or semicolons, cut most lines into columns. Bullets mean a list.
    const cut = c => lines.filter(l => l.text.split(c).length > 1).length / lines.length, bullets = lines.filter(l => BULLET.test(l.text) || BOX.test(l.text)).length / lines.length;
    let rows = null; const { parse } = root.planParse || {};
    const first = lines.slice(0, 15).some(l => [',', ';'].some(c => guess(l.text.split(c)).filter(Boolean).length > 1));
    const by = cut('\t') > .5 ? '\t' : bullets < .3 && first ? [',', ';'].sort((a, b) => cut(b) - cut(a)).find(c => cut(c) > .6) : null; if (by) rows = parse(text, by).rows;
    const r = rows ? table(rows, o) : list(lines, o); r.goals ??= {};
    if (r.items.length > 600) { r.notes.unshift(`There are ${r.items.length} tasks. I used the first 600.`); r.items.length = 600; }
    return r;
  }

  // options: {today, week, any: true | false | undefined, things: a plan to add to, me: the name used when nobody is named}
  function makePlan(read, options) {
    const { today, week } = options, notes = [], old = options.things || { job: [], step: [], order: [], supplier: [], crew: [] }, blank = { job: [], step: [], order: [], supplier: [], crew: [] };
    const cal = root.createMap({ today, week, things: blank }), now = cal.now, off = s => week !== 7 && [0, 6].includes(new Date(utc(s)).getUTCDay()), dayOf = s => cal.toDay(s) + (off(s) ? 1 : 0);
    const all = read.items, items = all.filter(x => !x.done), left = all.length - items.length; if (left) notes.push(`${left} finished ${left === 1 ? 'task is' : 'tasks are'} left out.`);
    if (!items.length) return { things: null, notes: [...notes, all.length ? 'Everything on this list is done.' : 'There are no tasks yet.'], tasks: [] };
    const things = { job: old.job.map(x => ({ ...x })), step: old.step.map(x => ({ ...x })), order: old.order.map(x => ({ ...x })), supplier: old.supplier.map(x => ({ ...x })), crew: old.crew.map(x => ({ ...x })) };
    const grouped = items.some(x => x.goal), dated = items.filter(x => x.start || x.end).length >= items.length / 2, linked = items.some(x => x.after);
    // In order, or any order? When most tasks have their own dates, or a table or a list without goals says what waits for what, those decide. Anything else is taken from top to bottom.
    const loose = options.any ?? (dated || linked && (read.table || !grouped));

    // People. The first name of several does the task, because one task has one person here.
    const crews = {}, who = {}; for (const c of things.crew) crews[c.name.toLowerCase()] = c; let shared = 0, nobody = 0;
    const person = raw => { let l = raw.split(/\s*(?:,|;|\/|&|\+|\band\b)\s*/i).map(s => s.replace(/^@/, '').trim()).filter(Boolean); if (l.length > 1) shared++; let n = l[0] || ''; if (/^(i|myself|my ?self)$/i.test(n)) n = 'Me'; if (/^me$/i.test(n)) n = 'Me';
      if (!n || /^(tbd|tba|\?|-|n\/a|none|nobody|unassigned|open)$/i.test(n)) { nobody++; n = items.some(x => x.who) ? 'Nobody yet' : options.me || 'Me'; }
      n = cap(n).slice(0, 60); return (crews[n.toLowerCase()] ??= (() => { const c = { id: 'crew:' + n.toLowerCase(), name: n, ...(n === 'Nobody yet' && { many: true }) }; things.crew.push(c); return c; })()).id; };
    // Goals. A task without a goal is its own goal, so its own date is kept.
    const jobs = {}; for (const j of things.job) jobs[j.name.toLowerCase()] = { j, own: false, last: null };
    const count = {}, tasks = items.map(x => {
      let name = cap(x.goal || x.name); if (!x.goal) { const k = name.toLowerCase(); if (jobs[k]) { let n = 2; while (jobs[`${k} (${n})`]) n++; name += ` (${n})`; } }
      const k = name.toLowerCase(); let g = jobs[k];
      if (!g) { const j = { id: 'job:' + k, name, promised: '', fee: 0, address: '', customer: '', ...(x.goal && loose && { any: true }) }; things.job.push(j); g = jobs[k] = { j, own: true, last: null }; }
      const no = count[g.j.id] = (count[g.j.id] ?? Math.max(0, ...things.step.filter(s => s.job === g.j.id).map(s => +s.id.split('/').pop() || 0))) + 1;
      const t = { x, g, id: `${g.j.id}/${no}`, crew: person(x.who || ''), days: x.days || (x.start && x.end && x.end >= x.start ? Math.max(1, Math.min(400, dayOf(x.end) - dayOf(x.start) + (off(x.end) ? 0 : 1))) : 1), pre: [], got: null };
      if (!g.j.any) { if (g.last) { t.pre.push(g.last); t.chain = g.last; } else if (!g.own) t.floor = Math.max(now, ...things.step.filter(s => s.job === g.j.id && !s.done).map(s => cal.toDay(s.start) + s.days)); }
      g.last = t; return t;
    });
    if (!grouped && !loose) tasks.forEach((t, i) => { if (i) { t.pre.push(tasks[i - 1]); t.chain = tasks[i - 1]; } });
    const of = new Map(tasks.map(t => [t.x, t])), lost = [];
    for (const t of tasks) for (const p of (t.x.after || '').split(/\s*[;]\s*|,\s*(?=#?\d)|\s+and\s+(?=#?\d+\b)/).filter(s => s.trim())) {
      const near = all.filter(x => x !== t.x); let l = find(p, near.filter(x => x.goal === t.x.goal)); if (!l.length || /\//.test(p)) l = find(p, near); if (!l.length && /[, ]/.test(p)) l = p.split(/\s*,\s*|\s+and\s+/i).flatMap(q => find(q, near));
      if (!l.length) lost.push(`"${t.x.name}" waits for "${p.trim().slice(0, 50)}", and no task has that name.`);
      for (const x of l) { const w = of.get(x); if (w && w !== t && !t.pre.includes(w)) t.pre.push(w); if (w && w !== t && !(t.chain === w)) (t.waits ??= new Set()).add(w); }
    }
    notes.push(...lost.slice(0, 4)); if (lost.length > 4) notes.push(`${lost.length - 4} more like that.`);
    // Tasks that wait for each other can't start. The wait that closes the ring is dropped, and said.
    // The order inside a goal is never the one to go: only a wait somebody wrote.
    const ring = () => { const state = new Map(), path = []; let found = null; const visit = t => { if (found || state.get(t) === 2) return; if (state.get(t) === 1) { found = path.slice(path.indexOf(t)); return; } state.set(t, 1); path.push(t); for (const p of t.pre) visit(p); path.pop(); state.set(t, 2); }; for (const t of tasks) visit(t); return found; };
    for (let l; (l = ring());) { const k = l.findIndex((t, i) => t.waits?.has(l[(i + 1) % l.length])), t = l[Math.max(0, k)], p = l[(Math.max(0, k) + 1) % l.length]; t.pre.splice(t.pre.indexOf(p), 1); t.waits?.delete(p); notes.push(`"${t.x.name}" and "${p.x.name}" wait for each other. I left that wait out.`); }
    const post = new Map(tasks.map(t => [t, []])); for (const t of tasks) for (const p of t.pre) post.get(p).push(t);

    // Things that have to arrive first.
    for (const t of tasks) for (const n of t.x.needs || []) { const from = cap(n.from || 'Supplier'), id = 'sup:' + from.toLowerCase(); if (!things.supplier.some(s => s.id === id)) things.supplier.push({ id, name: from, sells: '' }); let k = things.order.length + 1; while (things.order.some(o => o.id === 'D-' + k)) k++; things.order.push({ id: 'D-' + k, name: cap(n.name), supplier: id, step: t.id, due: n.due }); t.land = Math.max(t.land ?? -1e9, cal.toDay(n.due) + 1); }

    // Dates. Each person does one thing at a time. A date from the list is kept when it can be. Three ways of choosing what goes first are tried, and the one with the fewest late days wins.
    const goalEnd = g => { const own = read.goals?.[g.j.name] ?? Object.entries(read.goals || {}).find(([k]) => k.toLowerCase() === g.j.name.toLowerCase())?.[1]; const l = tasks.filter(t => t.g === g).map(t => t.x.end).filter(Boolean).sort(); return own?.end || l.at(-1) || null; };
    for (const g of new Set(tasks.map(t => t.g))) g.end = goalEnd(g);
    const latest = new Map(), last = t => { if (!latest.has(t)) { const mine = [t.x.end, t.g.end].filter(Boolean).map(s => cal.toDay(s)); latest.set(t, Math.min(...post.get(t).map(p => last(p) - p.days), ...mine, 1e6)); } return latest.get(t); };
    const base = {}; for (const s of old.step) if (!s.done) (base[s.crew] ??= []).push([cal.toDay(s.start), cal.toDay(s.start) + s.days]);
    const many = Object.fromEntries(things.crew.map(c => [c.id, !!c.many]));
    const wants = t => { if (!t.x.start) return null; const s = dayOf(t.x.start); return s >= now || s + t.days > now ? s : null; };
    function lay(rule) {
      const busy = {}; for (const c in base) busy[c] = base[c].slice(); const at = new Map(), rest = new Set(tasks);
      const fits = (c, a, n) => many[c] || !(busy[c] || []).some(([p, q]) => a < q && a + n > p);
      const soon = t => { const w = wants(t); let a = Math.max(now, t.land ?? now, t.floor ?? now, ...t.pre.map(p => at.get(p) + p.days)); if (w !== null) { if (w < now && !t.pre.length && !t.land && fits(t.crew, w, t.days)) return w; a = Math.max(a, w); } while (!fits(t.crew, a, t.days)) a++; return a; };
      // Work that is under way comes first, because it already has its place.
      while (rest.size) {
        const ready = [...rest].filter(t => t.pre.every(p => at.has(p))).map(t => ({ t, a: soon(t), l: last(t) - t.days, i: tasks.indexOf(t) }));
        ready.sort((x, y) => (y.a < now) - (x.a < now) || rule(x, y) || x.i - y.i); const { t, a } = ready[0]; at.set(t, a); (busy[t.crew] ??= []).push([a, a + t.days]); rest.delete(t);
      }
      let late = 0, end = 0; for (const t of tasks) { const e = at.get(t) + t.days - 1, by = t.x.end ? cal.toDay(t.x.end) : null; if (by !== null) late += Math.max(0, e - by); if (t.g.end) late += Math.max(0, e - cal.toDay(t.g.end)); end += e; }
      return { at, late, end };
    }
    const best = [(x, y) => x.l - y.l, (x, y) => x.a - y.a || x.l - y.l, (x, y) => x.i - y.i].map(lay).sort((a, b) => a.late - b.late || a.end - b.end)[0], { at } = best;
    let moved = 0, past = 0, open = 0; const tight = [];
    for (const t of tasks) {
      const a = at.get(t), e = cal.toDate(a + t.days - 1); t.start = cal.toDate(a); t.end = e;
      if (t.x.start) { if (wants(t) === null) past++; else if (a !== wants(t)) moved++; } else if (t.x.end && t.x.end < today) past++;
      if (t.x.end && e > t.x.end && t.x.end >= today) tight.push(`"${t.x.name}" is planned to end ${say(e)}. It is due ${say(t.x.end)}.`);
      things.step.push({ id: t.id, no: +t.id.split('/').pop(), name: t.x.name, job: t.g.j.id, crew: t.crew, start: t.start, days: t.days, ...(t.waits?.size || !grouped && !loose && t.pre.length ? { after: [...new Set([...(t.waits || []), ...(!grouped && !loose ? t.pre : [])])].filter(p => t.pre.includes(p)).map(p => p.id) } : {}) });
    }
    for (const g of new Set(tasks.map(t => t.g))) { const e = tasks.filter(t => t.g === g).map(t => t.end).sort().at(-1); if (g.end && (g.own || g.end > g.j.promised)) g.j.promised = g.end; else if (g.own) { g.j.promised = e; open++; } else if (e > g.j.promised && !g.end) g.j.promised = e; }
    if (past) notes.push(`${past} ${past === 1 ? 'task was' : 'tasks were'} due before today and not marked done. ${past === 1 ? 'It is' : 'They are'} planned again from today.`);
    if (moved) notes.push(`${moved} start ${moved === 1 ? 'date' : 'dates'} moved, because someone was busy or another task had to end first.`);
    notes.push(...tight.slice(0, 4)); if (tight.length > 4) notes.push(`${tight.length - 4} more tasks end after their date.`);
    if (open) notes.push(open === things.job.length - old.job.length ? 'There are no due dates, so everything is due on the day it is planned to end.' : `${open} without a due date ${open === 1 ? 'is' : 'are'} due on the day ${open === 1 ? 'it is' : 'they are'} planned to end.`);
    if (shared) notes.push(`${shared} ${shared === 1 ? 'task has' : 'tasks have'} more than one person. The first one is used.`);
    if (nobody && items.some(x => x.who)) notes.push(`${nobody} ${nobody === 1 ? 'task has' : 'tasks have'} nobody yet. ${nobody === 1 ? 'It is' : 'They are'} under "Nobody yet".`);
    const names = things.crew.map(c => c.name); for (let i = 0; i < names.length; i++) for (let j = i + 1; j < names.length; j++) if (root.planParse.typo(names[i], names[j]) && flat(names[i]) !== flat(names[j])) notes.push(`"${names[i]}" and "${names[j]}" look like the same person. They are planned as two.`);
    return { things, notes, loose, grouped, tasks: tasks.map(t => ({ id: t.id, name: t.x.name, goal: t.g.j.name, who: things.crew.find(c => c.id === t.crew).name, start: t.start, end: t.end, days: t.days, due: t.x.end, late: !!(t.g.j.promised && t.end > t.g.j.promised), line: t.x.line })) };
  }
  const cap = s => s ? s[0].toUpperCase() + s.slice(1) : s, say = s => new Date(s + 'T00:00Z').toLocaleDateString('en-US', { timeZone: 'UTC', month: 'short', day: 'numeric' });

  // An .xlsx file is a zip with XML inside. This reads the cells and turns date numbers into dates.
  async function readXlsx(buffer) {
    const u = new Uint8Array(buffer), v = new DataView(u.buffer, u.byteOffset, u.byteLength), files = {}; let at = u.length - 22; while (at >= 0 && v.getUint32(at, true) !== 0x06054b50) at--; if (at < 0) throw new Error('not a zip');
    const count = v.getUint16(at + 10, true); let p = v.getUint32(at + 16, true);
    for (let i = 0; i < count && v.getUint32(p, true) === 0x02014b50; i++) { const n = v.getUint16(p + 28, true); files[new TextDecoder().decode(u.subarray(p + 46, p + 46 + n))] = { how: v.getUint16(p + 10, true), size: v.getUint32(p + 20, true), big: v.getUint32(p + 24, true), at: v.getUint32(p + 42, true) }; p += 46 + n + v.getUint16(p + 30, true) + v.getUint16(p + 32, true); }
    const open = async name => { const f = files[name]; if (!f) return ''; if (f.big > 4e7) throw new Error('too big'); const s = f.at + 30 + v.getUint16(f.at + 26, true) + v.getUint16(f.at + 28, true), raw = u.subarray(s, s + f.size); if (!f.how) return new TextDecoder().decode(raw); return new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).text(); };
    const plain = s => s.replace(/&(?:#x([\da-f]+)|#(\d+)|(lt|gt|quot|apos|amp));/gi, (_, h, d, n) => h ? String.fromCodePoint(parseInt(h, 16)) : d ? String.fromCodePoint(+d) : { lt: '<', gt: '>', quot: '"', apos: "'", amp: '&' }[n.toLowerCase()]);
    const attr = (s, n) => { const m = s.match(new RegExp(`(?:^|\\s)${n}="([^"]*)"`)); return m ? plain(m[1]) : ''; }, inner = s => plain([...s.replace(/<(?:\w+:)?rPh[\s\S]*?<\/(?:\w+:)?rPh>/g, '').matchAll(/<(?:\w+:)?t(?:\s[^>]*)?>([\s\S]*?)<\/(?:\w+:)?t>/g)].map(m => m[1]).join(''));
    const shared = [...(await open('xl/sharedStrings.xml')).matchAll(/<(?:\w+:)?si>([\s\S]*?)<\/(?:\w+:)?si>/g)].map(m => inner(m[1])), style = await open('xl/styles.xml'), book = await open('xl/workbook.xml'), rels = await open('xl/_rels/workbook.xml.rels');
    const own = {}; for (const m of style.matchAll(/<(?:\w+:)?numFmt\s([^>]*)>/g)) own[attr(m[1], 'numFmtId')] = attr(m[1], 'formatCode').replace(/"[^"]*"|\[[^\]]*\]|\\./g, '');
    const xfs = (style.match(/<(?:\w+:)?cellXfs[\s\S]*?<\/(?:\w+:)?cellXfs>/) || [''])[0], isDate = [...xfs.matchAll(/<(?:\w+:)?xf\s([^>]*)>/g)].map(m => { const n = attr(m[1], 'numFmtId'); return +n >= 14 && +n <= 17 || +n === 22 || +n >= 27 && +n <= 36 || +n >= 50 && +n <= 58 || !!own[n] && /[dy]/i.test(own[n]) && !/[0#]/.test(own[n]); });
    const zero = /date1904="(1|true)"/.test(book) ? Date.UTC(1904, 0, 1) : Date.UTC(1899, 11, 30), target = Object.fromEntries([...rels.matchAll(/<(?:\w+:)?Relationship\s([^>]*)>/g)].map(m => [attr(m[1], 'Id'), attr(m[1], 'Target').replace(/^\/?(xl\/)?/, 'xl/')])), sheets = [];
    for (const m of book.matchAll(/<(?:\w+:)?sheet\s([^>]*)>/g)) {
      if (/hidden/i.test(attr(m[1], 'state'))) continue; const xml = await open(target[attr(m[1], 'r:id')] || ''), rows = [];
      for (const r of xml.matchAll(/<(?:\w+:)?row(?:\s([^>]*?))?(?:\/>|>([\s\S]*?)<\/(?:\w+:)?row>)/g)) {
        if (rows.length > 3000) break; const row = []; rows.push(row);
        for (const c of (r[2] || '').matchAll(/<(?:\w+:)?c(?:\s([^>]*?))?(?:\/>|>([\s\S]*?)<\/(?:\w+:)?c>)/g)) {
          const a = c[1] || '', ref = (attr(a, 'r').match(/^[A-Z]+/) || [''])[0], i = ref ? [...ref].reduce((n, x) => n * 26 + x.charCodeAt() - 64, 0) - 1 : row.length, t = attr(a, 't'), body = c[2] || '', raw = (body.match(/<(?:\w+:)?v(?:\s[^>]*)?>([\s\S]*?)<\/(?:\w+:)?v>/) || [])[1]; if (i > 200) continue;
          let x = t === 's' ? shared[+raw] ?? '' : t === 'inlineStr' ? inner(body) : t === 'b' ? raw === '1' ? 'yes' : 'no' : t === 'e' ? '' : raw === undefined ? '' : plain(raw);
          if (!t || t === 'n') if (x !== '' && isDate[+attr(a, 's')] && +x > 0) x = iso(zero + Math.floor(+x) * DAY); else if (/^-?\d*\.\d{6,}$|e/i.test(x)) x = String(+(+x).toFixed(4));
          row[i] = x;
        }
        for (let i = 0; i < row.length; i++) row[i] ??= '';
      }
      if (rows.some(r => r.some(Boolean))) sheets.push({ name: attr(m[1], 'name'), rows });
    }
    return sheets;
  }
  // Rows as text with tabs, the way a copy from a spreadsheet looks.
  const toText = rows => rows.map(r => r.map(c => /[\t\n"]/.test(c) ? '"' + c.replace(/"/g, '""') + '"' : c).join('\t')).join('\n');

  Object.assign(root, { readPlan, makePlan, readXlsx, toText, PLAN_KINDS: KINDS });
  if (typeof module !== 'undefined') module.exports = { readPlan, makePlan, readXlsx, toText, readDate, readDays, guess };
})(typeof globalThis !== 'undefined' ? globalThis : this);
