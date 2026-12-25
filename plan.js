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
  // A cell with more around the date: 'Friday 14th June 2024, 02:00 UTC', 'October 11-15, 2021', 'Mon 7th - Wed 9th Sept 2026'. Gives [day] or [first, last].
  function spanOf(raw, o, seen) {
    const one = readDate(raw, o.today, o.dates, seen); if (one) return [one];
    let t = String(raw ?? '').replace(/\s+/g, ' ').replace(/(\d)(st|nd|rd|th)\./gi, '$1$2').replace(new RegExp(`(${M})(\\d{4})\\b`, 'gi'), '$1 $2').trim();
    t = t.replace(new RegExp(`\\b(${M})\\.? (\\d{1,2})(?:st|nd|rd|th)? ?(?:-|–|to) ?(\\d{1,2})(?:st|nd|rd|th)?(?![\\d/-])(?:,? (\\d{4}))?`, 'gi'), (_, m, a, b, y) => `${m} ${a}${y ? ' ' + y : ''} to ${m} ${b}${y ? ' ' + y : ''}`)
      .replace(new RegExp(`\\b(\\d{1,2})(?:st|nd|rd|th)? ?(?:-|–|to) ?(?:${W},? )?(\\d{1,2})(?:st|nd|rd|th)? (${M})\\b(?:,? (\\d{4}))?`, 'gi'), (_, a, b, m, y) => `${a} ${m}${y ? ' ' + y : ''} to ${b} ${m}${y ? ' ' + y : ''}`);
    const found = []; for (const m of t.matchAll(new RegExp(`(?<![\\p{L}\\p{N}])(?:${DATE.split('|today|')[0]})(?![\\p{L}\\p{N}])`, 'giu'))) { const d = readDate(m[0], o.today, o.dates, seen); if (d) found.push([d, m.index, m.index + m[0].length]); }
    if (!found.length || t.length > 120) return null; const l = found.map(f => f[0]), gap = found[1] && t.slice(found[0][2], found[1][1]);
    if (found.length === 2 && l[1] > l[0] && /^ ?(?:-|–|—|to|until|through)[ \p{L}.,]*$/iu.test(gap)) return l;
    return Object.assign([l.slice().sort()[0]], new Set(l).size > 1 && { two: true });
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
    after: [/^(dependances?|depend de|vorganger|abhangigkeit(en)?|predecesoras?|dependencias?|зависимости|зависит от|前置任务|依赖|depends on|dependency|dependencies|predecessors?|waits? for|blocked by|after|requires|prerequisites?)$/, /depend|predecessor|blocked/],
    done: [/^(statut|estado|erledigt|статус|готово|状态|状態|ステータス|进度|done|status|state|complete|completed|finished|progress|% ?complete|percent complete|checked)$/, /status|% ?complete/],
    end: [/^(fin|date de fin|echeance|ende|enddatum|fallig|fallig am|frist|fecha de fin|fecha fin|vencimiento|fim|data de fim|prazo|срок|окончание|дата окончания|конец|дедлайн|结束|结束日期|结束时间|截止日期|終了|終了日|期限|due|due date|deadline|end|end date|finish|finish date|promised finish|target date|due by|needed by|complete by|by when|by)$/, /due|deadline|finish|end date|target/],
    day: [/^(when|date|dates|day|on|scheduled|scheduled for|event date|wann|datum|quand|cuando|fecha|data|когда|дата|日期|日付)$/],
    start: [/^(debut|date de debut|beginn|startdatum|anfang|inicio|fecha de inicio|fecha inicio|data de inicio|начало|дата начала|开始|开始日期|开始时间|開始|開始日|start|start date|starts|begin|begins|begin date|from)$/, /start|begin/],
    days: [/^(duree|dauer|tage|duracion|duracao|jours|dias|длительность|дней|дни|工期|期間|持续时间|days|workdays|duration|length|how long|estimate|time needed|effort|days needed|duration days|lead time)$/, /duration|days|estimate|how long/],
    who: [/^(responsable|verantwortlich|zustandig|bearbeiter|ressourcen?|responsavel|encargado|ответственный|исполнитель|кто|负责人|担当|担当者|who|owner|assigned to|assignee|assignees|assigned|person|responsible|crew|by whom|lead|staff|worker|machine|resource|resource names|team member|name of person)$/, /assign|owner|responsib|resource|\bwho\b/],
    no: [/^(#|no|nr|id|step no|number|task id|wbs|key|issue key)$/],
    goal: [/^(projet|projekt|proyecto|projeto|etape|проект|этап|раздел|阶段|项目|フェーズ|工程|goal|job|project|group|phase|section|category|area|room|event|epic|bucket|workstream|part|list|milestone|parent|parent task|team|site|order|customer|client)$/, /project|category|phase|section|group/],
    task: [/^(taches?|aufgaben?|vorgang|vorgangsname|tareas?|actividad(es)?|tarefas?|atividades?|задач[аи]|работ[аы]|название|任务|任务名称|任務|タスク|タスク名|作業|作業名|工作|task|tasks|task name|step|activity|to do|todo|to dos|what|action|action item|work|summary|title|subject)$/, /task|activity|action|to ?do/, /^(item|items|name|(?:item|project|ticket|issue|card) (?:title|name)|description|details|job)$/],
  };
  const KINDS = { task: 'Task', goal: 'Goal', who: 'Who does it', days: 'How long', start: 'Start', end: 'Due', day: 'On this day', done: 'Done or not', after: 'Waits for', no: 'Number', '': 'Not used' };
  function guess(heads) {
    const out = heads.map(() => ''), h = heads.map(flat), used = new Set();
    for (let level = 0; level < 3; level++) for (const [role, tests] of Object.entries(ROLES)) { if (used.has(role) || !tests[level]) continue; const i = h.findIndex((x, k) => x && !out[k] && !(level && /colou?r|\btype$|\blink$|\burl$/.test(x)) && (level !== 1 || !/\d/.test(x) && x.split(' ').length < 5) && tests[level].test(x)); if (i >= 0) { out[i] = role; used.add(role); } }
    return out;
  }
  const DONE = /^(done|complete|completed|finished|closed|yes|y|x|true|100 ?%|✓|✔|✅|☑|resolved|cancel+ed|n\/a|termine|terminée?|erledigt|fertig|hecho|completad[oa]|concluid[oa]|concluíd[oa]|готово|выполнен[оа]|сделано|完了|已完成|完成)$/i;

  const EMPTY = /^(-|–|n\/?a|tbd|tba|\?|0)$/i, unitOf = h => /hour|hrs?\b|\(h\)|heures?|stunden/i.test(h) ? ' hours' : /\bmin/i.test(h) ? ' minutes' : /week|wk|semaine|woche/i.test(h) ? ' weeks' : '';
  function table(rows, o) {
    const notes = [], seen = {}, wide = Math.max(...rows.map(r => r.length)), cell = (r, i) => (r[i] ?? '').trim();
    // A loose fit has to look like a heading: a few words, and no number. "Task 12, Ann, 2 days" is a task.
    // The headings are the row near the top that names the most kinds of column.
    let at = -1, best = 1; for (let i = 0; i < Math.min(rows.length, 15); i++) { const n = guess(rows[i]).filter(Boolean).length; if (n > best && rows[i].some((c, k) => guess(rows[i])[k] && !readDate(c, o.today))) { best = n; at = i; } }
    if (o.heading === true && at < 0) at = 0; if (o.heading === false) at = -1;
    const heads = Array.from({ length: wide }, (_, i) => at < 0 ? '' : cell(rows[at], i)), body = rows.map((r, i) => ({ r, line: i + 1 })).slice(at + 1).filter(x => x.r.some(c => (c ?? '').trim())), roles = guess(heads);
    const col = i => body.map(x => cell(x.r, i)).filter(Boolean), share = (i, f) => { const l = col(i); return l.length ? l.filter(f).length / l.length : 0; };
    // A heading is only believed when the cells agree with it. 'start' over plain numbers is no date.
    const near = (k, i) => o.columns?.[i] !== k, drop = (k, bad) => { const i = roles.indexOf(k); if (i >= 0 && near(k, i) && col(i).length && bad(i)) roles[i] = ''; };
    for (const k of ['start', 'end', 'day']) drop(k, i => share(i, v => !!spanOf(v, o) || EMPTY.test(v)) < .3);
    drop('done', i => share(i, v => !!spanOf(v, o)) > .5);
    drop('days', i => share(i, v => !!readDays(v, o.week) || /^0+(\.0+)?$|^-$/.test(v)) < .3);
    drop('who', i => share(i, v => /\p{L}/u.test(v)) < .3);
    drop('task', i => share(i, v => /\p{L}/u.test(v)) < .3);
    // A goal that is different on every row groups nothing. A milestone like that is the task itself.
    drop('goal', i => { const l = col(i); if (l.length < 4 || new Set(l).size < l.length * .9) return false; const t = roles.indexOf('task'); if (share(i, v => /\p{L}{3}/u.test(v)) > .6 && !/\d$/.test(l[0]) && (t < 0 || /next|action|note|desc/i.test(heads[t]))) { if (t >= 0) roles[t] = ''; roles[i] = 'task'; return false; } return true; });
    // Columns nobody named are judged by what is in them.
    const likely = i => { const l = col(i), long = l.join('').length / l.length; return new Set(l).size / l.length * 100 + Math.min(40, long) - (long > 120 ? 40 : 0) - (/note|comment|remark|descr|detail|url|link|path|file|attach/i.test(heads[i]) ? 50 : 0) - (share(i, v => /^\S*[_\d/.]\S*$/.test(v)) > .6 ? 60 : 0); };
    const free = () => heads.map((_, i) => i).filter(i => !roles[i]), has = k => roles.includes(k);
    if (!has('end') && !has('start') && !has('day')) for (const i of free()) if (!has('end') && !/number|\bno\b|\bid\b|wbs|version/i.test(heads[i]) && share(i, v => !!readDate(v, o.today, o.dates)) > .7) roles[i] = 'end';
    if (!has('days')) for (const i of free()) if (!has('days') && at < 0 && share(i, v => !!readDays(v, o.week)) > .8) roles[i] = 'days';
    if (!has('task')) { const l = free().filter(i => col(i).length && share(i, v => /\p{L}/u.test(v)) > .6).sort((a, b) => likely(b) - likely(a)); if (l.length) roles[l[0]] = 'task'; else { const g = roles.indexOf('goal'); if (g >= 0) roles[g] = 'task'; } }
    if (!has('who') && at < 0) for (const i of free()) if (!has('who') && col(i).length > 2 && new Set(col(i)).size <= col(i).length * .7 && share(i, v => /^\p{L}[\p{L} .'-]{0,24}$/u.test(v)) > .8) roles[i] = 'who';
    for (const [i, k] of Object.entries(o.columns || {})) if (+i < wide) { if (k) roles.forEach((r, j) => { if (r === k) roles[j] = ''; }); roles[i] = k; }
    const columns = heads.map((h, i) => ({ name: h || `Column ${i + 1}`, role: roles[i], sample: col(i).slice(0, 2).join(', ') })).filter((c, i) => heads[i] || col(i).length ? Object.assign(c, { i }) : false);
    const ix = Object.fromEntries(Object.keys(ROLES).map(k => [k, roles.indexOf(k)])), get = (x, k) => ix[k] < 0 ? '' : cell(x.r, ix[k]), items = [];
    if (ix.task < 0) return { columns, items, notes: ['No column looks like the tasks. Choose it above.'], either: false, table: true };
    let goal = '', filled = false, twice = 0; const unread = {}, when = v => { const l = spanOf(v, o, seen); if (l?.two) twice++; return l; };
    for (const x of body) {
      const name = get(x, 'task'), others = x.r.filter((c, i) => (c ?? '').trim() && i !== ix.task && i !== ix.no).length;
      if (get(x, 'goal')) goal = get(x, 'goal'); else if (ix.goal >= 0 && goal && name) filled = true;
      if (!name) continue;
      // A row with nothing but a name is a heading for the rows below it, when no column holds the goal.
      if (ix.goal < 0 && !others && wide > 1) { goal = name; continue; }
      const read = (k, f) => { const v = get(x, k); if (!v || /^(-|–|n\/?a|tbd|tba|\?)$/i.test(v)) return null; const r = f(v); if (r === null) (unread[k] ??= []).push(v); return r; };
      const on = read('day', when), state = get(x, 'done'), number = ix.no >= 0 ? get(x, 'no') : String(items.length + 1);
      items.push({ line: x.line, name: name.replace(/\s+/g, ' ').slice(0, 120), goal: goal.replace(/\s+/g, ' ').slice(0, 80), who: get(x, 'who'), days: read('days', v => readDays(/^\d+(\.\d+)?$/.test(v) ? v + unitOf(heads[ix.days]) : v, o.week) || (/^0+(\.0+)?$/.test(v) ? 1 : null)), start: read('start', v => when(v)?.[0] ?? null) || on?.[0] || null, end: read('end', v => when(v)?.at(-1) ?? null) || on?.at(-1) || null, ...(on && { on: true }), done: DONE.test(state) || state === '1' && /%|percent|progress/i.test(heads[ix.done]), after: get(x, 'after'), no: number });
    }
    for (const [k, l] of Object.entries(unread)) notes.push(`${KINDS[k]}: I could not read ${[...new Set(l)].slice(0, 3).map(v => `"${v.slice(0, 40)}"`).join(', ')}${l.length > 3 ? ` and ${l.length - 3} more` : ''}. I left ${l.length === 1 ? 'it' : 'them'} out.`);
    if (twice) notes.push(`${twice} ${twice === 1 ? 'cell has' : 'cells have'} two dates that are not a stretch. I used the first day.`);
    if (filled) notes.push('An empty goal cell takes the goal above it.');
    return { columns, items, notes, either: !!seen.either, table: true, heading: at + 1, odd: at < 0 || guess(heads).filter(Boolean).length > (guess(heads).includes('task') ? 0 : 1) ? '' : 'None of these headings is one I know, so this may not be a list of tasks.' };
  }

  const BULLET = /^\s*(?:[-*•–▪◦‣·]|\d{1,3}[.)])\s+/, BOX = /^\s*(?:[-*•]\s*)?\[( |x|X|✓)?\]\s*/;
  const GROUP = /^(everyone|everybody|all of us|all|the team|team|whole team|us|we)$/i;
  const TITLE = s => /^(me|i|us|we|my \w+|mom|dad)$/i.test(s) || /^(\p{Lu}[\p{L}.'’-]*)( (\p{Lu}[\p{L}.'’-]*|and|&|\+|of|the)){0,4}$/u.test(s) && s.length < 40;
  // 'Cabinets delivered Jan 8 from Lowe's', 'Tile arrives Friday': something that comes. It is no task of a person.
  const LANDS = new RegExp(`^(.+?),? +(?:(?:is|are|gets?|will be|will|to be|should) +)?(?:delivered|delivery|ships?|shipping|shipped|gets? here|arriv(?:es?|ing|al)|comes?|coming|due in|lands?|shows? up|here)(?: in(?= +(?:on|by|from|\\d+[/-]|${M}|${W}|today|tomorrow)))?,?(?: (?:from|by|via) ((?!the \\d)[^,]+?))?,?(?: +(?:on|by))? *(${DATE}|in ${LONG.replace(/\((?!\?)/g, '(?:')})(?:,? +(?:from|by|via) (.+))?$`, 'i'), later = (v, today, o) => { const m = v.match(/^in (.+)$/i), n = m && readDays(m[1], 7); return n ? iso(utc(today) + n * DAY) : null; };
  const DAYNAME = '(?:sun|mon|tues?|wednes|thurs?|fri|satur)day', WEEKLY = new RegExp(`^(I|\\p{L}[\\p{L} .'-]{0,30}?)(?: is| are| am|'s|’s|'m|’m)?,? +(?:away|off|out|gone|busy|unavailable|not available|not working|not here|doesn['’]?t work|does not work|don['’]?t work|do not work|never works?|can['’]?t work|cannot work)(?: on)? +(?:every +(${DAYNAME}(?:(?:,| and| &) *${DAYNAME})*)|(${DAYNAME}s(?:(?:,| and| &) *${DAYNAME}s)*))$`, 'iu');
  const ONLY = new RegExp(`^(I|\\p{L}[\\p{L} .'-]{0,30}?),? +(?:(?:can )?only (?:works?|comes?|is here|is available|is free)|(?:can )?(?:works?|comes?|is here|is available|is free) only)(?: on)? +((?:${DAYNAME}s?|weekends|weekdays)(?:(?:,| and| &) *${DAYNAME}s?)*)$`, 'iu');
  // 'by 7 April DONE': finished. In small letters it only counts after a date, because 'get nails done' is a task.
  const FIN = new RegExp(`\\s+DONE\\W*$|(?<=(?:${M}|${M}\\.? +\\d{1,2}(?:st|nd|rd|th)?|\\d[/.]\\d{1,2})) +(?:is |was )?(?:done|finished|complete)\\W*$`.replace(/DONE/, '(?:DONE|Done|FINISHED)')), TIME = /,? *(?:\bat |\bfrom |\baround |\bby |@ ?)?\b(?:\d{1,2}(?:[:.]\d\d)? ?[ap]\.?m\b\.?(?: *(?:-|–|to|until) *\d{1,2}(?:[:.]\d\d)? ?[ap]\.?m\b\.?)?|\d{1,2}:\d\d(?: *(?:-|–|to) *\d{1,2}:\d\d)?|noon\b|midday\b)/i;
  const WAITING = new RegExp(`^(?:wait(?:ing)?|allow|let|leave|drying|curing|dry|cure)\\b(.*)$`, 'i');
  const FETCH = /^(ask|request|collect|email|arrange|source|track down|order|buy|pick|choose|call|measure|get|book|pay|confirm|cancel|return|select|find|reserve|design|track|chase|receive|unload)\b/i;
  function list(lines, o) {
    const notes = [], seen = {}, items = [], goals = {}, date = v => readDate(v, o.today, o.dates, seen);
    const marked = lines.filter(l => BULLET.test(l.text) || BOX.test(l.text)).length, one = new RegExp(`^(?:${DATE})$`, 'i');
    const isGoal = (l, i) => { const t = l.text.trim(); if (/^#+\s/.test(t) || /:$/.test(t)) return true; if (BULLET.test(l.text) || BOX.test(l.text) || /^\s/.test(l.text)) return false; const n = lines[i + 1]?.text; return !!n && (marked ? BULLET.test(n) || BOX.test(n) : /^\s+\S/.test(n) || block(i)); };
    // Blocks with an empty line between them: a first line without any details is the goal of the lines under it.
    const bare = t => !/[,;|\t]|\d/.test(t.replace(new RegExp(`,? *(?:by|due(?: on)?|on)? *(?:${DATE})\\.?$`, 'i'), '')), parts = t => /[,;|\t]/.test(t);
    const block = i => { const l = lines[i], n = lines[i + 1]; if (i && l.n === lines[i - 1].n + 1 || !n || n.n !== l.n + 1 || !bare(l.text.trim()) || LANDS.test(l.text.trim())) return false; const under = []; for (let k = i + 1; k < lines.length && lines[k].n === lines[k - 1].n + 1; k++) under.push(lines[k].text); return under.filter(parts).length >= under.length * .6 && !lines.every((x, k) => k === 0 || x.n !== lines[k - 1].n + 1); };
    let goal = '', numbered = 0, solid = 0; let clock = false; const off = [], lands = [], doubt = [];
    lines.forEach((l, i) => {
      // '(No new features after this.)' is a remark, unless it holds a date.
      if (/^\s*\([^()]*\)\.?\s*$/.test(l.text) && !new RegExp(DATE, 'i').test(l.text)) return;
      // 'Ana is on vacation Jan 5 to Jan 9' is no task. Those days stay free.
      const gone = l.text.replace(BULLET, '').trim().replace(/[.!]$/, '').match(new RegExp(`^(I|[\\p{L}][\\p{L} .'-]{0,30}?)(?: is| are| am| will be|'s|’s|'m|’m)?,? +(?:gone|away|off|out|sick|ill|busy|travell?ing|unavailable|not available|not here|not working|can['’]?t (?:work|come|make it|be there)|cannot (?:work|come)|won['’]?t be (?:here|there|in|around)|(?:doesn|don)['’]?t work|(?:on|has|have|having) (?:a |an )?(?:vacation|holiday|leave|trip|day off|days off)|on (?:his|her|their|my) (?:vacation|holiday))(?: from| on| until| till| through)?,? +(${DATE})(?: *(?:-|–|to|until|till|through|and) *(${DATE}|\\d{1,2}))?$`, 'iu'));
      if (gone && date(gone[2])) { const a = date(gone[2]), b = gone[3] ? /^\d+$/.test(gone[3]) ? a.slice(0, 8) + gone[3].padStart(2, '0') : date(gone[3]) : a, till = /\b(until|till|through) +\S+( \S+)?$/i.test(l.text) && !gone[3]; if (b && b >= a) { off.push({ who: /^(i|me)$/i.test(gone[1]) ? 'Me' : gone[1].trim(), from: till ? o.today : a, to: b, line: l.n }); return; } }
      const clean = l.text.replace(BOX, '').replace(BULLET, '').trim().replace(/[.!]$/, ''), weekly = clean.match(WEEKLY), only = !weekly && clean.match(ONLY);
      if (only) { const v = only[2].toLowerCase(), on = /weekends/.test(v) ? [0, 6] : /weekdays/.test(v) ? [1, 2, 3, 4, 5] : v.match(/sun|mon|tue|wed|thu|fri|sat/g).map(d => WEEK.indexOf(d)), who = /^(i|me)$/i.test(only[1]) ? 'Me' : only[1].trim(); let a = null; for (let d = utc(o.today), n = 0; n < 367; n++, d += DAY) { const free = !on.includes(new Date(d).getUTCDay()) && n < 366; if (free) a ??= d; else if (a !== null) { off.push({ who, from: iso(a), to: iso(d - DAY), line: l.n, weekly: clean }); a = null; } } return; }
      if (weekly) { const days = (weekly[2] || weekly[3]).toLowerCase().match(/sun|mon|tue|wed|thu|fri|sat/g).map(d => WEEK.indexOf(d)), who = /^(i|me)$/i.test(weekly[1]) ? 'Me' : weekly[1].trim(); for (let d = utc(o.today), n = 0; n < 366; n++, d += DAY) if (days.includes(new Date(d).getUTCDay())) off.push({ who, from: iso(d), to: iso(d), line: l.n, weekly: clean }); return; }
      const comes = clean.match(LANDS); if (comes && !isGoal(l, i) && !FETCH.test(comes[1]) && !/[,;]/.test(comes[1]) && (date(comes[3]) || later(comes[3], o.today))) { const it = { line: l.n, name: cap(clean.replace(new RegExp(`,?(?: +(?:on|by))? *${comes[3].replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`, 'i'), '')).slice(0, 120), thing: cap(comes[1].trim()), from: (comes[2] || comes[4] || '').trim(), due: date(comes[3]) || later(comes[3], o.today), goal }; lands.push(it); solid++; return; }
      const head = isGoal(l, i), done = /^\s*(?:[-*•]\s*)?\[[xX✓]\]/.test(l.text) || /[✓✔✅]\s*$/.test(l.text) || /[,(]\s*done\)?\s*$/i.test(l.text) || FIN.test(l.text);
      let t = l.text.replace(BOX, '').replace(BULLET, '').replace(/^#+\s*/, '').replace(/[✓✔✅]\s*$/, '').replace(/[,(]\s*done\)?\s*$/i, '').replace(FIN, '').trim().replace(/:$/, '').trim(); if (!t) return;
      const it = { line: l.n, name: '', goal, who: '', days: null, start: null, end: null, done, after: '', needs: [], no: '' };
      // Commas, brackets and spaced dashes split a line. What is left over is the name first, and then who does it.
      // The comma in 'July 5, 2027' belongs to the date and splits nothing.
      t = t.replace(new RegExp(`(${M}\\.? +\\d{1,2}(?:st|nd|rd|th)?) *, *(\\d{4})\\b`, 'gi'), '$1 $2').replace(new RegExp(`\\b(${W}) *, *(?=\\d{4}-|${M}|\\d)`, 'gi'), '$1 ');
      // '3pm' is left out: whole days only. '12-16 April' and 'the 22nd' are written out in full.
      if (new RegExp(DATE, 'i').test(t.replace(TIME, '')) && TIME.test(t)) { t = t.replace(TIME, ' ').replace(/ {2,}/g, ' ').trim(); clock = true; }
      t = t.replace(new RegExp(`\\b(\\d{1,2})(?:st|nd|rd|th)? *(?:-|–|to) *(\\d{1,2})(?:st|nd|rd|th)? +(${M})\\b`, 'gi'), '$1 $3 to $2 $3');
      t = t.replace(new RegExp(`(?:\\b${W},? +(?:the +)?|\\b(?:on|by|due|before|until) +the +)(\\d{1,2})(?:st|nd|rd|th)\\b(?! +(?:of|${M}))`, 'gi'), (s, n) => { const [y, mo] = o.today.split('-').map(Number); for (let i = 0; i < 3; i++) { const d = new Date(Date.UTC(y, mo - 1 + i, +n)); if (d.getUTCDate() === +n && iso(d) >= o.today) return (s.match(/^(on|by|due|before|until)\b/i)?.[0] || '') + ' ' + iso(d); } return s; });
      t = t.replace(new RegExp(`(${DATE}) +(?:in the +)?(?:morning|afternoon|evening|night)\\b`, 'gi'), '$1').replace(new RegExp(`(${DATE}) +(everyone|everybody|all of us|me)$`, 'i'), '$1, $2');
      t = t.replace(new RegExp(`(?<![\\p{L}\\p{N}])(?:${W}) *(?:-|–|to) *(?:${W}),? +(?=(?:${M}|\\d{1,2}/))`, 'giu'), '').replace(new RegExp(`(${M}\\.? +\\d{1,2}) *[-–] *(\\d{1,2})(?![\\d/-])`, 'gi'), (s, a, b) => `${a} to ${a.replace(/\d+$/, b)}`).replace(new RegExp(`(${DATE}) +[-–—]+ +(${DATE})(?![\\p{L}\\p{N}])`, 'giu'), '$1 to $2').replace(new RegExp(`(?<![\\p{L}\\p{N}])(\\d{1,2}/\\d{1,2}(?:/\\d{2,4})?) *[-–] *(\\d{1,2}/\\d{1,2}(?:/\\d{2,4})?)(?![\\d/])`, 'gu'), '$1 to $2').replace(/\bno later than\b|\bat the latest\b|\blatest(?: by)?\b/gi, s => /than|by|latest$/i.test(s) && !/at the/i.test(s) ? 'by' : '').replace(/\bby +by\b/gi, 'by');
      const parts = t.split(/\s*[,;|()\t]\s*|\s+[-–—]+\s+/).map(s => s.trim()).filter(Boolean), rest = [];
      for (let p of parts) {
        let m;
        if ((m = p.match(new RegExp(`^needs? (.+?)(?: from (.+?))?,? (?:by|on|due|arriv\\w+(?: on)?|comes?(?: on)?) (${DATE})$`, 'i'))) && date(m[3])) { it.needs.push({ name: m[1], from: m[2] || '', due: date(m[3]) }); continue; }
        if ((m = p.match(new RegExp(`^(?:by|due(?: on| by)?|before|until|deadline:?|ends?(?: on)?|finish(?: by)?) +(${DATE})$`, 'i'))) && date(m[1])) { it.end = date(m[1]); continue; }
        if ((m = p.match(new RegExp(`^(.*?)(?:^|\\s)(?:(?:can['’]?t|cannot|can not|do not|don['’]?t) (?:start|begin) (?:before|until|till)|not (?:before|until|till)|no (?:earlier|sooner) than|earliest(?: on)?:?) +(${DATE})$`, 'i'))) && date(m[2])) { it.min = date(m[2]); if (!m[1].trim()) continue; p = m[1].trim(); }
        if ((m = p.match(/^before +(.+)$/i)) && rest.length && !date(m[1])) { it.before = m[1]; continue; }
        if ((m = p.match(new RegExp(`^(?:starts?(?: on)?|from|on) +(${DATE})$`, 'i'))) && date(m[1])) { it.start = date(m[1]); it.on = /^on /i.test(p); continue; }
        if ((m = p.match(new RegExp(`^(?:(?:with |takes? )?(?:an? )?${LONG} lead(?:[ -]time)?|lead[ -]time:? (?:of |is )?${LONG}|takes? ${LONG} to (?:come|arrive|ship|get here))$`, 'i')))) { it.lead = readDays(p.match(new RegExp(LONG, 'i'))[0], 7); continue; }
        if ((m = p.match(new RegExp(`^(?:from +)?(${DATE}) +(?:to|until|through) +(${DATE})$`, 'i'))) && date(m[1]) && date(m[2])) { it.start = date(m[1]); it.end = date(m[2]); continue; }
        // 'by Jan 9' is a deadline. 'on Jan 9', or the date alone, is the day itself.
        if (one.test(p) && date(p)) { it.start = date(p); it.on = true; continue; }
        if (readDays(p, o.week) && /\D/.test(p)) { it.days = readDays(p, o.week); continue; }
        if ((m = p.match(/^(?:after|once|when|as soon as|waits? for|waiting (?:for|on)) +(.+)$/i)) && rest.length) { it.after += (it.after ? ';' : '') + m[1].replace(/ +(?:(?:has|have|is|are|gets?) +)?(?:come|comes|came|arrives?|arrived|here|in|ready|there|dry|over|delivered)(?: in)?$/i, ''); it.soft = m[1]; continue; }
        if ((m = p.match(/^(?:@|by +|who: *|owner: *)(.+)$/i)) && rest.length && !date(m[1]) && !/\d/.test(m[1])) { it.who = m[1]; continue; }
        // The same things at the end of a piece, without a comma.
        for (let go = true; go;) { go = false;
          if ((m = p.match(new RegExp(`^(.+?) +(?:from +)?(${DATE}) +(?:to|until|through) +(${DATE})$`, 'i'))) && date(m[2]) && date(m[3])) { it.start = date(m[2]); it.end = date(m[3]); p = m[1]; go = true; }
          else if ((m = p.match(new RegExp(`^(.+?) +(?:by|due|before|until) +(${DATE})$`, 'i'))) && date(m[2])) { it.end = date(m[2]); p = m[1]; go = true; }
          else if ((m = p.match(new RegExp(`^(.+?) +(?:on +)?(${DATE})$`, 'i'))) && date(m[2]) && !/\b(the|a|for|every|each|next|last|this|before|after|until|from|since)$/i.test(m[1])) { it.start = date(m[2]); it.on = true; p = m[1]; go = true; }
          else if ((m = p.match(new RegExp(`^(.+?) +${LONG}$`, 'i'))) && !/\b(for|in|every|within|the|last|first|next)$/i.test(m[1])) { it.days ??= readDays(p.slice(m[1].length), o.week); p = m[1]; go = true; }
          else if (parts.length === 1 && (m = p.match(/^(.+?) +((?:\p{Lu}[\p{L}]+['’]s|the \p{L}+|\p{L}+) (?:crew|team|guys?))$/u)) && !/^(a|for|call|find|hire|book|pay|with|and)$/i.test(m[2].split(' ')[0]) && m[1].length > 2) { it.who = cap(m[2].replace(/^the /, '')); p = m[1]; go = true; }
          else if ((m = p.match(/^(.+?) +@(\S+)$/))) { it.who = m[2]; p = m[1]; go = true; }
        }
        rest.push(p);
      }
      it.rest = rest.map((p, i) => i ? p : p.replace(/\s*:$/, '') || p); it.name = it.rest[0] || t; const w = clean.match(WAITING), span = w && w[1].match(new RegExp(LONG, 'i')); if (span && !head && rest.length < 2) { it.wait = true; it.days = readDays(span[0], 7); it.rest = rest.length > 1 ? rest : [clean.replace(/\s+/g, ' ')]; it.who = 'Waiting'; }
      if (head) { goal = rest.join(', ') || t; const e = it.end || it.on && it.start; goals[goal] = { ...goals[goal], ...(e && { end: e }) }; return; }
      if (it.on && !it.end && !(it.days > 1)) it.end = it.start; if (/^\s*\d{1,3}[.)]\s/.test(l.text)) numbered++; if (it.on || it.end || it.days || it.start || BULLET.test(l.text) || BOX.test(l.text)) solid++;
      items.push(it);
    });
    // The last left-over piece is a person when it looks like a name, or is on two lines or more.
    const count = {}; for (const it of items) if (it.rest.length > 1) { const k = it.rest.at(-1).toLowerCase(); count[k] = (count[k] || 0) + 1; }
    // Names seen at the end of a line are names in the middle of another line too.
    const sure = new Set(items.filter(x => x.who || x.rest.length > 1 && TITLE(x.rest.at(-1))).map(x => (x.who || x.rest.at(-1)).toLowerCase()));
    for (const it of items) { if (it.rest.length > 1 && !it.who) { const like = p => TITLE(p) || GROUP.test(p) || p.length < 30 && (count[p.toLowerCase()] > 1 || sure.has(p.toLowerCase())); let k = it.rest.length - 1; while (k > 0 && !sure.has(it.rest[k].toLowerCase())) k--; if (!k) { k = it.rest.length - 1; while (k > 0 && !like(it.rest[k])) k--; } if (k > 0) { it.who = it.rest[k]; it.rest.splice(k, 1); } } it.name = it.rest.join(', ').slice(0, 120) || it.name; delete it.rest; }
    // 'Priya to sell tickets': Priya is known from another line.
    for (const it of items) if (!it.who) { const m = it.name.match(/^(\p{Lu}[\p{L}'’-]+) (?:to|will|should|has to|needs to) (\p{Ll}.+)$/u); if (m && items.some(x => x.who && x.who.toLowerCase() === m[1].toLowerCase())) { it.who = m[1]; it.name = cap(m[2]); } }
    if (clock) notes.push('Times of day are left out. Argus plans whole days.');
    // 'after ...' without a comma counts only when it names another line.
    for (const it of items) if (!it.after) { const m = it.name.match(/^(.+?) +(?:after|once) +(.+)$/i); if (m && find(m[2], items.filter(x => x !== it)).length) { it.name = m[1]; it.after = m[2]; } }
    const chat = items.filter(x => /^(hi|hey|hello|thanks?|thank you|ok|okay|yes|no|how|what|why|who|when|where|is|are|do|does|can|could|would|i|we|you|he|she|it|they|this|that|there|the|a|an|<|\{|\/\/|[-\d.,;]+$)(?=\b|$|\W)/i.test(x.name)).length;
    // Something that comes belongs to the tasks that name it. When none does, it is a fixed day of its own.
    const stem = s => flat(s).split(' ').filter(w => w.length > 3 && !/^(from|with|new|the|delivery|order|some|more)$/.test(w)).map(w => w.replace(/(es|s)$/, '')), named = new RegExp(`\\b(delivered|delivery|arrives?|arrived?|arrival|comes?|came|here|in|lands?|is|are)\\b`, 'gi');
    for (const g of lands) {
      const key = stem(g.thing), has = s => { const w = stem(s); return key.length && key.every(k => w.includes(k)); }, users = [];
      for (const it of items) {
        const keep = [], hit = []; for (const p of (it.after || '').split(';').filter(Boolean)) (!items.some(x => x !== it && flat(x.name) === flat(p)) && (has(p) || flat(p.replace(named, '')) === flat(g.thing)) ? hit : keep).push(p);
        if (hit.length) it.after = keep.join(';'); if (hit.length || !FETCH.test(it.name) && (!g.goal || it.goal === g.goal) && has(it.name)) { it.needs.push({ name: g.thing, from: g.from, due: g.due }); users.push(it.name); }
      }
      // What you do to get it has to happen before it comes.
      for (const it of items) if (FETCH.test(it.name) && has(it.name) && (!g.goal || it.goal === g.goal) && !it.end && !it.after) it.end = g.due;
      if (users.length) notes.push(`${g.thing} ${/s$/i.test(g.thing) ? 'come' : 'comes'} ${say(g.due)}, so ${users.slice(0, 3).map(u => `"${u}"`).join(' and ')} ${users.length === 1 ? 'waits' : 'wait'} for that.`);
      else items.push({ line: g.line, name: g.name, goal: g.goal, who: '', days: null, start: g.due, end: g.due, on: true, done: false, after: '', needs: [], no: '', event: true });
    }
    // 'Order tile, me, 10 day lead time': it is on its way for ten days, and whoever needs it waits for that.
    for (const it of items.slice()) if (it.lead) {
      const thing = it.name.replace(FETCH, '').replace(/^ *(?:the|new|some|more) +/i, '').trim() || it.name, key = stem(thing), way = { line: it.line + .5, name: `${cap(thing)} on the way`, goal: it.goal, who: 'Waiting', days: it.lead, start: null, end: null, done: false, after: '', needs: [], no: '', way: it.line };
      for (const x of items) if (x !== it && !FETCH.test(x.name) && (!it.goal || x.goal === it.goal)) { const l = (x.after || '').split(';').filter(Boolean), said = l.filter(p => { const w = stem(p); return key.length && key.every(k => w.includes(k)); }); if (said.length || key.length && key.every(k => stem(x.name).includes(k))) { x.after = l.filter(p => !said.includes(p)).join(';'); (x.ways ??= []).push(way.line); } }
      items.push(way);
    }
    items.sort((a, b) => a.line - b.line);
    // The big day: one fixed day after everything else, in a list without goals. The rest has to be ready for it.
    let big = null; if (!items.some(x => x.goal) && items.length > 2) { const l = items.filter(x => x.on && x.start && !x.event && (!x.who || GROUP.test(x.who))).sort((a, b) => a.start < b.start ? 1 : -1), top = l[0]; if (top && (l.length === 1 || l[1].start < top.start) && !items.some(x => x !== top && x.end && x.end > top.start) && !lands.some(g => g.due > top.start) && !FETCH.test(top.name)) big = { line: top.line, name: top.name, date: top.start }; }
    // Words that change a date and that nothing here used. They are shown, never passed over.
    for (const it of items) { const m = !it.wait && it.name.match(new RegExp(`\\b(?:not before|unless|except|only (?:on|after|if)|every|weekly|daily|(?:after|before|until|once|when|if|while|as soon as|later|earlier|lead time|works?|only|can['’]?t|cannot|won['’]?t|doesn['’]?t|not|no|except|half) .+|\\d+ ?(?:am|pm)|\\d+(?:\\.\\d+)? ?(?:days?|weeks?|months?|hours?|hrs?)|(?:mon|tues|wednes|thurs|fri|satur|sun)days?|${M} \\d{1,2}|\\d{1,2}(?:st|nd|rd|th)?[ -]${M}|\\d{1,2}(?:st|nd|rd|th)|\\d{1,2}/\\d{1,2}(?:/\\d{2,4})?)\\b`, 'i')); if (m) doubt.push({ line: it.line, text: m[0] }); }
    return { columns: [], items, goals, notes, doubt, big, off, numbered: numbered > items.length / 2, either: !!seen.either, table: false, odd: items.length && !solid && !Object.keys(goals).length && !items.some(x => x.who) && chat >= items.length / 2 ? 'This does not look like a list of tasks.' : '' };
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
    // A table copied out of a wiki or a README: | What | Who | When |, with a line of dashes under the headings.
    const bar = lines.findIndex((l, i) => i && /^\s*\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)+\|?\s*$/.test(l.text) && lines[i - 1].text.includes('|')), wiki = bar > 0 && lines.slice(bar + 1).filter(l => l.text.includes('|')).length > (lines.length - 2) * .5;
    let rows = null; const { parse } = root.planParse || {};
    // The same number of cells on nearly every line, under a first line without dates or numbers, is a table too, whatever the headings say.
    const steady = c => { if (lines.length < 3 || cut(c) < .8) return false; const l = parse(text, c).rows.filter(r => r.some(x => (x ?? '').trim())), n = l[0]?.length || 0; if (n < 3 || l.filter(r => r.length === n).length < l.length * .8) return false; const cells = l[0].map(x => (x ?? '').trim()); return !cells.some(x => readDate(x, o.today) || readDays(x, o.week) || /^\d/.test(x) || /^(me|i)$/i.test(x)) && (n > 3 || cells.some(x => /_|[a-z][A-Z]/.test(x))) && !cells.some(x => /^(after|by|needs?|due) /i.test(x)); };
    const first = lines.slice(0, 15).some(l => [',', ';'].some(c => guess(l.text.split(c)).filter(Boolean).length > 1));
    // Cells with several lines inside quotes hide the columns from a line by line look.
    const quoted = c => { if (!text.includes('"') || guess(lines[0].text.split(c)).filter(Boolean).length < 3) return false; const l = parse(text, c).rows.filter(r => r.some(x => (x ?? '').trim())); return l.length > 1 && l.length < lines.length && l.filter(r => r.length === l[0].length).length > l.length * .8; };
    const by = cut('\t') > .5 ? '\t' : [',', ';'].find(quoted) || (bullets < .3 && first ? [',', ';'].sort((a, b) => cut(b) - cut(a)).find(c => cut(c) > .6) : bullets < .3 ? [',', ';', '|'].find(steady) ?? null : null); if (o.heading === undefined && by && !first) o.heading = by !== '\t' || undefined; if (by) rows = parse(text, by).rows;
    if (wiki) { const cell = s => s.replace(/!?\[([^\]]*)\](?:\([^)]*\)|\[[^\]]*\])/g, '$1').replace(/\[([^\]]{2,})\]/g, '$1').replace(/\*\*|__|`|<br ?\/?>/g, ' ').replace(/\s+/g, ' ').trim(); rows = text.split('\n').map((t, i) => i === lines[bar].n - 1 || !t.includes('|') ? [] : t.trim().replace(/^\||\|$/g, '').split(/(?<!\\)\|/).map(cell)); }
    const r = rows ? table(rows, o) : list(lines, o); r.goals ??= {}; r.off ??= [];
    // 'Wednesday 27th February' in a year when that is a Tuesday: one of the two is wrong, and only the writer knows which.
    if (root.checkWeekdays && text.length < 2e5) { const l = root.checkWeekdays(text, o.today, o.dates).slice(0, 20); r.wrong = l; if (l.length) r.notes.unshift(...l.slice(0, 3).map(x => `Line ${x.line}: ${oddDay(x)} I used ${say(x.date)}, ${x.date.slice(0, 4)}.`), ...(l.length > 3 ? [`${l.length - 3} more dates have a weekday that does not fit.`] : [])); }
    // Most dates long past: an old plan. The page asks if it should start again.
    const days = r.items.flatMap(x => [x.start, x.end]).filter(Boolean).sort(); if (days.length && days[Math.floor(days.length * .8)] < iso(utc(o.today) - 45 * DAY)) r.old = days[0];
    if (r.items.length > 600) r.odd ||= 'This is far longer than a plan. It may be data and not a list of tasks.';
    if (r.items.length > 600) { r.notes.unshift(`There are ${r.items.length} tasks. I used the first 600.`); r.items.length = 600; }
    return r;
  }

  // options: {today, week, begin: a new first day for the whole list, any: true | false | undefined, things: a plan to add to, me: the name used when nobody is named}
  function makePlan(read, options) {
    const { today, week } = options, notes = [], old = options.things || { job: [], step: [], order: [], supplier: [], crew: [] }, blank = { job: [], step: [], order: [], supplier: [], crew: [] };
    const cal = root.createMap({ today, week, things: blank }), now = cal.now, off = s => week !== 7 && [0, 6].includes(new Date(utc(s)).getUTCDay()), dayOf = s => cal.toDay(s) + (off(s) ? 1 : 0);
    // An old plan, or one that is finished, can be used again from a new first day. Weekdays stay weekdays.
    let all = read.items; const firsts = all.flatMap(x => [x.start, x.end]).filter(Boolean).sort();
    if (options.begin && firsts.length) { let by = Math.round((utc(options.begin) - utc(firsts[0])) / DAY); if (week !== 7) by = Math.ceil(by / 7) * 7; const mv = s => s && iso(utc(s) + by * DAY); all = all.map(x => ({ ...x, done: false, start: mv(x.start), end: mv(x.end) })); read = { ...read, items: all, goals: Object.fromEntries(Object.entries(read.goals || {}).map(([k, g]) => [k, { ...g, end: mv(g.end) }])) }; }
    const items = all.filter(x => !x.done), left = all.length - items.length; if (left) notes.push(`${left} finished ${left === 1 ? 'task is' : 'tasks are'} left out.`);
    if (!items.length) return { things: null, notes: [...notes, all.length ? 'Everything on this list is done.' : 'There are no tasks yet.'], tasks: [] };
    const things = { job: old.job.map(x => ({ ...x })), step: old.step.map(x => ({ ...x })), order: old.order.map(x => ({ ...x })), supplier: old.supplier.map(x => ({ ...x })), crew: old.crew.map(x => ({ ...x })) };
    if (read.big && options.big === false) for (const x of all) x.goal = ''; else if (read.big && !old.job.length && items.some(x => x.line === read.big.line)) { for (const x of all) x.goal = read.big.name; read = { ...read, goals: { [read.big.name]: { end: read.big.date } } }; notes.push(`Everything has to be ready for ${read.big.name}, ${say(read.big.date)}.`); }
    const grouped = items.some(x => x.goal);
    // In order, or side by side? An order is never made up: only a numbered list, or a written 'after', gives one.
    const loose = options.any ?? !read.numbered;

    // People. The first name of several does the task, because one task has one person here.
    // A list with its own dates and no names at all doesn't say that one person does everything, so its tasks may overlap.
    const alone = !items.some(x => x.who) && !old.step.length && items.length > 1 && items.filter(x => x.start || x.end).length >= items.length * .6; if (alone) notes.push('Nobody is named, so tasks may run at the same time.');
    const crews = {}; for (const c of things.crew) crews[c.name.toLowerCase()] = c; let nobody = 0;
    const team = raw => raw.split(/\s*(?:,|;|\/|&|\+|\band\b)\s*/i).map(s => s.replace(/^@/, '').trim()).filter(Boolean).slice(0, 6);
    const person = raw => { let l = raw.split(/\s*(?:,|;|\/|&|\+|\band\b)\s*/i).map(s => s.replace(/^@/, '').trim()).filter(Boolean); let n = l[0] || ''; if (/^(i|myself|my ?self)$/i.test(n)) n = 'Me'; if (/^me$/i.test(n)) n = 'Me';
      if (!n || /^(tbd|tba|\?|-|n\/a|none|nobody|unassigned|open)$/i.test(n)) { nobody++; n = items.some(x => x.who) ? 'Nobody yet' : options.me || 'Me'; }
      if (GROUP.test(n)) n = 'Everyone'; if (n === 'Waiting') { const c = crews.waiting ??= { id: 'crew:waiting', name: 'Waiting', many: true }; if (!things.crew.includes(c)) things.crew.push(c); return c.id; }
      n = cap(n).slice(0, 60); return (crews[n.toLowerCase()] ??= (() => { const c = { id: 'crew:' + n.toLowerCase(), name: n, ...((/^(Nobody yet|Everyone)$/.test(n) || alone) && { many: true }) }; things.crew.push(c); return c; })()).id; };
    // Goals. A task without a goal is its own goal, so its own date is kept.
    const jobs = {}; for (const j of things.job) jobs[j.name.toLowerCase()] = { j, own: false, last: null };
    const count = {}, tasks = items.map(x => {
      let name = cap(x.goal || x.name); if (!x.goal) { const k = name.toLowerCase(); if (jobs[k]) { let n = 2; while (jobs[`${k} (${n})`]) n++; name += ` (${n})`; } }
      const k = name.toLowerCase(); let g = jobs[k];
      if (!g) { const j = { id: 'job:' + k, name, promised: '', fee: 0, address: '', customer: '', ...(x.goal && loose && { any: true }) }; things.job.push(j); g = jobs[k] = { j, own: true, last: null }; }
      const no = count[g.j.id] = (count[g.j.id] ?? Math.max(0, ...things.step.filter(s => s.job === g.j.id).map(s => +s.id.split('/').pop() || 0))) + 1;
      const t = { x, g, id: `${g.j.id}/${no}`, crew: person(x.event ? 'Nobody yet' : x.who || ''), with: x.wait ? [] : team(x.who || '').slice(1).map(person), days: x.days || (x.start && x.end && x.end >= x.start ? Math.max(1, Math.min(400, dayOf(x.end) - dayOf(x.start) + (off(x.end) ? 0 : 1))) : 1), pre: [], got: null };
      if (!g.j.any) { if (g.last) { t.pre.push(g.last); t.chain = g.last; } else if (!g.own) t.floor = Math.max(now, ...things.step.filter(s => s.job === g.j.id && !s.done).map(s => cal.toDay(s.start) + s.days)); }
      g.last = t; return t;
    });
    if (!grouped && !loose) tasks.forEach((t, i) => { if (i) { t.pre.push(tasks[i - 1]); t.chain = tasks[i - 1]; } });
    for (const t of tasks) { t.with = [...new Set(t.with)].filter(c => c !== t.crew); t.team = [t.crew, ...t.with]; }
    const of = new Map(tasks.map(t => [t.x, t])), lost = [];
    for (const t of tasks) for (const p of (t.x.after || '').split(/\s*[;]\s*|,\s*(?=#?\d)|\s+and\s+(?=#?\d+\b)/).filter(s => s.trim())) {
      const near = all.filter(x => x !== t.x); let l = find(p, near.filter(x => x.goal === t.x.goal)); if (!l.length || /\//.test(p)) l = find(p, near); if (!l.length && /[, ]/.test(p)) l = p.split(/\s*,\s*|\s+and\s+/i).flatMap(q => find(q, near));
      if (!l.length) lost.push(`"${t.x.name}" waits for "${p.trim().slice(0, 50)}", and no task has that name.`);
      for (const x of l) { const w = of.get(x); if (w && w !== t && !t.pre.includes(w)) t.pre.push(w); if (w && w !== t && !(t.chain === w)) (t.waits ??= new Set()).add(w); }
    }
    const link = (t, w) => { if (!t.pre.includes(w)) t.pre.push(w); if (t.chain !== w) (t.waits ??= new Set()).add(w); };
    for (const t of tasks) if (t.x.before) { const near = all.filter(x => x !== t.x); let l = find(t.x.before, near.filter(x => x.goal === t.x.goal)); if (!l.length) l = find(t.x.before, near); if (!l.length) lost.push(`"${t.x.name}" comes before "${t.x.before.slice(0, 50)}", and no task has that name.`); for (const x of l) if (of.get(x)) link(of.get(x), t); }
    for (const t of tasks) { const by = l => tasks.find(x => x.x.line === l); if (t.x.way && by(t.x.way)) link(t, by(t.x.way)); for (const w of t.x.ways || []) if (by(w)) link(t, by(w)); }

    // 'Wait 7 days' stands between the task above it and whatever comes after that task.
    tasks.forEach((t, i) => { if (!t.x.wait || !i || tasks[i - 1].g !== t.g && t.x.goal) return; const p = tasks[i - 1], later = tasks.slice(i + 1).filter(x => x.waits?.has(p)); link(t, p); if (later.length) for (const x of later) link(x, t); else if (tasks[i + 1] && (tasks[i + 1].g === t.g || !t.x.goal)) link(tasks[i + 1], t); });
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
    const base = {}, was = old.step.length && root.createMap({ today, week, things: old }).planEnd; for (const s of old.step) if (!s.done) for (const c of [s.crew, ...(s.with || [])]) (base[c] ??= []).push([cal.toDay(s.start), was[s.id]]);
    const busyDay = [], many = Object.fromEntries(things.crew.map(c => [c.id, !!c.many]));
    for (const t of tasks) if (t.x.min) t.land = Math.max(t.land ?? -1e9, dayOf(t.x.min));
    const wants = t => { if (!t.x.start) return null; const s = dayOf(t.x.start); return s >= now || s + t.days > now ? s : null; };
    // Somebody with two things written down for the same day can evidently do both. The written days win.
    const same = {}; for (const t of tasks) if (t.x.on && t.x.start && t.days === 1) for (const c of t.team) { const k = c + t.x.start; if (same[k] && !many[c]) { many[c] = true; const w = things.crew.find(x => x.id === c); w.many = true; busyDay.push(w.name); } same[k] = true; }
    if (busyDay.length) notes.push(`${busyDay.slice(0, 3).join(', ')}${busyDay.length > 3 ? ` and ${busyDay.length - 3} more` : ''} ${busyDay.length === 1 ? 'has' : 'have'} several things on one day, so their tasks may overlap.`);
    // Days somebody is away. They stay free when the dates are set.
    const away = {}; for (const c of things.crew) for (const [a, b] of c.off || []) (away[c.id] ??= []).push([a, b]);
    const weekly = new Set(); for (const x of read.off || []) { const id = person(x.who), c = things.crew.find(c => c.id === id); (c.off = [...(c.off || [])]).push([x.from, x.to]); (away[id] ??= []).push([x.from, x.to]); if (x.weekly) { if (!weekly.has(x.weekly)) notes.push(`${x.weekly}. Those days stay free for a year.`); weekly.add(x.weekly); } else notes.push(`${c.name === 'Me' ? 'You are' : c.name + ' is'} away ${x.from === x.to ? 'on ' + say(x.from) : `from ${say(x.from)} to ${say(x.to)}`}. Those days stay free.`); }
    // Work pauses on days off: a task can start before them and end after them.
    const free = {}; for (const c in away) { const k = free[c] = new Set(); for (const [a, z] of away[c]) for (let d = utc(a); d <= utc(z); d += DAY) if (!off(iso(d))) k.add(cal.toDay(iso(d))); }
    const rest = (t, d) => t.team.some(c => free[c]?.has(d)), till = (t, a) => { if (!t.team.some(c => free[c])) return a + t.days; let n = t.days, d = a; for (; n; d++) if (!rest(t, d) || d - a > 4000) n--; return d; };
    const spot = new Map(tasks.map((t, i) => [t, i]));
    function lay(rule) {
      // Taken days for each person. A place only ever moves later, so each task keeps its last try.
      const busy = {}, take = (c, a, z) => { const k = busy[c] ??= new Set(); for (let d = a; d < z; d++) k.add(d); }; for (const c in base) for (const [a, z] of base[c]) take(c, a, z); 
      const at = new Map(), fin = new Map(), wait = new Map(tasks.map(t => [t, t.pre.length])), ready = [];
      const hit = (c, a, z) => { const k = busy[c]; if (many[c] || !k) return -1; for (let d = z - 1; d >= a; d--) if (k.has(d)) return d; return -1; };
      const clash = (t, a) => Math.max(rest(t, a) ? a : -1, ...t.team.map(c => hit(c, a, till(t, a)))), push = (t, a) => { for (let d; (d = clash(t, a)) >= 0;) a = d + 1; return a; };
      const soon = t => { const w = wants(t); let a = Math.max(now, t.land ?? now, t.floor ?? now, ...t.pre.map(p => fin.get(p))); if (w !== null) { if (w < now && !t.pre.length && !t.land && clash(t, w) < 0) return w; a = Math.max(a, w); } return push(t, a); };
      const add = t => ready.push({ t, a: soon(t), l: last(t) - t.days, i: spot.get(t) }); for (const t of tasks) if (!t.pre.length) add(t);
      // Work that is under way comes first, because it already has its place.
      const first = (x, y) => (y.a < now) - (x.a < now) || rule(x, y) || x.i - y.i;
      while (ready.length) {
        let k = 0; for (let i = 1; i < ready.length; i++) if (first(ready[i], ready[k]) < 0) k = i;
        const { t, a } = ready[k]; ready[k] = ready.at(-1); ready.pop(); at.set(t, a); for (const c of t.team) take(c, a, till(t, a)); fin.set(t, till(t, a));
        for (const x of ready) if (x.t.team.some(c => !many[c] && t.team.includes(c)) && x.a < fin.get(t) && a < till(x.t, x.a)) x.a = x.a < now ? soon(x.t) : push(x.t, x.a);
        for (const p of post.get(t)) { const n = wait.get(p) - 1; wait.set(p, n); if (!n) add(p); }
      }
      let late = 0, end = 0; for (const t of tasks) { const e = fin.get(t) - 1, by = t.x.end ? cal.toDay(t.x.end) : null; if (by !== null) late += Math.max(0, e - by); if (t.g.end) late += Math.max(0, e - cal.toDay(t.g.end)); end += e; }
      return { at, fin, late, end };
    }
    const best = [(x, y) => x.l - y.l, (x, y) => x.a - y.a || x.l - y.l, (x, y) => x.i - y.i].map(lay).sort((a, b) => a.late - b.late || a.end - b.end)[0], { at, fin } = best;
    const noted = Object.fromEntries((read.doubt || []).map(x => [x.line, x.text.slice(0, 200)])); let moved = 0, past = 0, open = 0; const tight = [];
    for (const t of tasks) {
      const a = at.get(t), e = cal.toDate(fin.get(t) - 1); t.start = cal.toDate(a); t.end = e;
      if (t.x.start) { if (wants(t) === null) past++; else if (a !== wants(t)) moved++; } else if (t.x.end && t.x.end < today) past++;
      if (t.x.end && e > t.x.end && t.x.end >= today) tight.push(`"${t.x.name}" is planned to end ${say(e)}. It is due ${say(t.x.end)}.`);
      things.step.push({ id: t.id, no: +t.id.split('/').pop(), name: t.x.name, job: t.g.j.id, crew: t.crew, start: t.start, days: t.days, ...(t.with.length && { with: t.with }), ...(t.x.on && { on: true }), ...(t.x.end && !t.x.on && !t.x.start && (t.g.end && t.x.end < t.g.end) && { by: t.x.end }), ...(noted[t.x.line] && { note: noted[t.x.line] }), ...(t.waits?.size || !grouped && !loose && t.pre.length ? { after: [...new Set([...(t.waits || []), ...(!grouped && !loose ? t.pre : [])])].filter(p => t.pre.includes(p)).map(p => p.id) } : {}) });
    }
    for (const g of new Set(tasks.map(t => t.g))) { const e = tasks.filter(t => t.g === g).map(t => t.end).sort().at(-1); if (g.end && (g.own || g.end > g.j.promised)) { g.j.promised = g.end; delete g.j.free; } else if (g.own) { g.j.promised = e; g.j.free = true; open++; } else if (e > g.j.promised && !g.end) g.j.promised = e; }
    if (past) notes.push(`${past} ${past === 1 ? 'task was' : 'tasks were'} due before today and not marked done. ${past === 1 ? 'It is' : 'They are'} planned again from today.`);
    if (moved) notes.push(`${moved} start ${moved === 1 ? 'date' : 'dates'} moved, because someone was busy or another task had to end first.`);
    notes.push(...tight.slice(0, 4)); if (tight.length > 4) notes.push(`${tight.length - 4} more tasks end after their date.`);
    if (open) notes.push(open === things.job.length - old.job.length ? 'There are no due dates, so nothing can be late.' : `${open} ${open === 1 ? 'has' : 'have'} no due date, so ${open === 1 ? 'it' : 'they'} can’t be late.`);
    if (nobody && items.some(x => x.who)) notes.push(`${nobody} ${nobody === 1 ? 'task has' : 'tasks have'} nobody yet. ${nobody === 1 ? 'It is' : 'They are'} under "Nobody yet".`);
    const names = things.crew.map(c => c.name); for (let i = 0; i < names.length; i++) for (let j = i + 1; j < names.length; j++) if (root.planParse.typo(names[i], names[j]) && flat(names[i]) !== flat(names[j])) notes.push(`"${names[i]}" and "${names[j]}" look like the same person. They are planned as two.`);
    return { things, notes, loose, grouped, due: tasks.some(t => t.x.end || t.g.end), tasks: tasks.map(t => ({ id: t.id, name: t.x.name, goal: t.g.j.name, who: t.team.map(id => things.crew.find(c => c.id === id).name).join(' and '), ask: !t.x.who && !t.x.event && items.some(x => x.who), start: t.start, end: t.end, days: t.days, due: t.x.end, late: !!(t.g.j.promised && t.end > t.g.j.promised), line: t.x.line })) };
  }
  const cap = s => s ? s[0].toUpperCase() + s.slice(1) : s, say = s => new Date(s + 'T00:00Z').toLocaleDateString('en-US', { timeZone: 'UTC', month: 'short', day: 'numeric' });

  // What is wrong with 'Thursday, May 14'. Without a year it may just be from the year before, and then that is what it says.
  function oddDay(x) {
    const y = +x.date.slice(0, 4), want = (x.said.match(new RegExp(W, 'i')) || [''])[0].slice(0, 3).toLowerCase(), fits = /\b(?:19|20)\d\d\b/.test(x.said) ? [] : [y - 1, y + 1].filter(Y => WEEK[new Date(utc(Y + x.date.slice(4))).getUTCDay()] === want);
    return fits.length ? `"${x.said}" fits ${fits[0]}, not ${y}. In ${y} it is a ${x.day}.` : `"${x.said}" can't be right. ${say(x.date)}, ${y} is a ${x.day}.`;
  }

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

  Object.assign(root, { readPlan, makePlan, readXlsx, toText, PLAN_KINDS: KINDS, oddDay, planTests: { readDate, DATE, spanOf } });
  if (typeof module !== 'undefined') module.exports = { readPlan, makePlan, readXlsx, toText, readDate, readDays, guess };
})(typeof globalThis !== 'undefined' ? globalThis : this);
