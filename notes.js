// Reads notes, emails or work instructions and lists the lines that still state the old plan.
// Fixed rules, no page code, no network. before and after use the data shape of engine.js.
// A line is only listed when it names a job or an order, and states a date, crew or supplier that the plan changed.
// options.reader is a small model that names the step when the line doesn't use the step's own words.
// sure is false when the line doesn't say which step or order the date is for, or reads like it already talks about the change.
(function (root) {
  'use strict';
  const VETO = .4, ALONE = .8, MAILVETO = .7, MAILALONE = .4, HINT = .7, NEAR = .25, DAY = 864e5, utc = iso => Date.parse(iso + 'T00:00:00Z'), iso = ms => new Date(ms).toISOString().slice(0, 10);
  const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
  const SMALL = new Set(['co', 'inc', 'llc', 'ltd', 'the', 'and', 'group', 'supply', 'of', 'to', 'in', 'for', 'list', 'crew', 'cell', 'line', 'st', 'rd', 'ct', 'ln', 'ave', 'way', 'row']);
  const plain = s => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[’']s\b/g, '');
  const SHORT = { assy: 'assembly', asm: 'assembly', assem: 'assembly', pkg: 'packing', elec: 'electrical', plumb: 'plumbing' };
  const MOVED = /\b(moved|pushed|slid|bumped|shifted|switched)\b.*\b(from|off|back|out|to)\b|\b(supposed to|was going to|were going to|originally|used to|instead of|no longer|old date|cancel+ed|postponed|rescheduled|delayed|called off|anymore|any more)\b/i;
  // A line can name a step and its old date without stating the plan: it denies it, or tells how it went. Those are for a person to judge.
  const SAYS = [
    ['it says the date has moved', MOVED],
    ['it says "not"', /\b(?:is|are|was|were|will|does|did|could|would)(?:n['’]?t| not)\b|\bcan(?:not|['’]?t)\b|\bwon['’]?t\b|\bno go\b|\bis off\b|\bnot (?:on|happening|doing|until|till|ready)\b|\bskip(?:ped|ping)?\b/i],
    ['it sounds finished', /\b(?:went|looks|looked|turned out|came out) (?:great|good|well|fine|ok|okay|amazing|perfect|awesome|smooth\w*|bad\w*|terrible)\b|\b(?:already|yesterday|last (?:night|week|month|year)|years? ago|back then)\b|\b(?:all|is|are|it['’]?s|got it|now) (?:done|finished)\b(?! (?:by|on|before))|[-,!.]\s*(?:done|finished)\b(?! (?:by|on|before))|\b(?:we|i|he|she|they) (?:did|finished|went|had(?! to\b)|got)\b|✅|☑|\[x\]/iu],
    ['it may be about another event', /\bthat other \w+\b|\b(?:expires?|retires?)\b|\b(?:on sale|(?:store|shop) (?:sale|closes?|closed)|sale (?:ends?|starts?|at)|free samples?|samples are|tickets? (?:are|on|go|left)|out sick|on vacation|(?:a )?different (?:one|wedding|project|job|event|house|team)|not ours|someone else['’]?s|another (?:one|wedding|project|team))\b/i],
  ];
  // 'What if tile starts 3/15 instead' asks, it doesn't state.
  // 'The ballet has their rehearsal on 8 April too' is somebody else's plan.
  const PARALLEL = /\b(?:i have an?|i['’]ve got an?|too|as well|(?:the|that|their|this) other|another|theirs|other (?:show|team|group|project|one|people)|the (?:\w+ ){1,2}(?:has|have|holds?) (?:its|their|his|her)|(?<!\b(?:and|with) )(?:my|his|her) (?:own|cousin|sister|brother|boss|friend|neighbou?r|work)\w*)\b/i;
  const NOWORDS = 'only the date fits, not the words';
  const ASKS = /\b(?:what if|(?:can|could|should) (?:we|you|they|i) .*\bor\b|too (?:soon|early|late)|or is (?:that|it)|(?:if|in case|unless) .{0,40}\b(?:slips?|moves?|late|delay\w*|runs over|falls through)|any chance|would it be ok|how about|maybe we (?:can|could|should))\b/i;
  // Dates are already cut out and stand as ' ; '. Only the words right around the date count: 'measuring 3/24. They won't do it without a sink' is still the plan.
  function doubt(t) {
    if (ASKS.test(t)) return 'it asks, or says "if"';
    const l = t.split(/[.!?]+\s+|,\s+|\n/), at = l.map((x, i) => / ; /.test(` ${x} `) ? i : -1).filter(i => i >= 0);
    if (!at.length) return (SAYS.find(x => x[1].test(t)) || [])[0];
    const by = at.map(i => l[i]).join(' , '), next = at.map(i => ', ' + (l[i + 1] || '')).join(' ');
    return (SAYS.find(x => x[1].test(by)) || (SAYS[2][1].test(next) ? SAYS[2] : SAYS[3][1].test(t) ? SAYS[3] : []))[0];
  }
  // 'assembly', 'assembled' and 'assemble' share a stem. So do 'packing' and 'pack'.
  const stem = w => /\d/.test(w) ? w : w.replace(/(ing|ed|er|es|e|y|s)$/, m => w.length - m.length >= 3 ? '' : m).replace(/(.)\1$/, '$1');
  // Small words never name a step: 'on Monday' is not the step 'Test on phones'.
  const FILLER = new Set('a an and at be by do for from get go in is it its make of off on or our out put set take that the them this to up us we will with'.split(' '));
  const VAGUE = new Set(['meeting', 'call', 'update', 'report', 'review', 'change', 'visit', 'deal', 'comment', 'day', 'date', 'week', 'send', 'due', 'start', 'end', 'finish', 'final', 'back', 'off', 'schedule', 'time', 'work', 'plan', 'check'].map(stem));
  const words = s => (plain(s).match(/[\p{L}\p{N}]+/gu) || []);
  const stems = s => words(s).filter(w => !SMALL.has(w)).map(w => stem(SHORT[w] || w));

  // Pasted chats and emails say when they were written: '[3/1/27, 9:14 AM] Mom: tomorrow works' or 'Sent: March 1, 2027'.
  const CHAT = /^\s*\[?(\d{1,4}[\/.-]\d{1,2}[\/.-]\d{2,4}),?\s+\d{1,2}:\d\d(?::\d\d)?\s*(?:[ap]\.?m\.?)?\]?\s*(?:-\s*)?(?:[^:]{1,40}:\s)?/i;
  // Slack and phones copy a chat as 'Walt  10:12 AM' with the message on the next line.
  const NAME = /^\s*[\p{L}][\p{L}\p{M} .'’-]{0,30}\s+\[?\d{1,2}:\d\d\s*(?:[ap]\.?m\.?)?\]?\s*$/iu;
  // An email: the head lines, and a subject that says what the lines below are about.
  const SUBJECT = /^[>\s]*subject:\s*(.*)$/i, HEAD = /^[>\s]*(?:from|to|cc|bcc|sent|received|date received):/i;
  const MONTHEND = /\b(?:jan|feb|mar|apr|may|june?|july?|aug|sept?|oct|nov|dec)[a-z]*\.?\s*$/i;
  const YES = /^\W*(?:yes|yep|yeah|yup|ya|correct|right|exactly|confirmed|ok(?:ay)?|sure|perfect|works(?: for me)?|see you then|that works|sounds good|i(?:'|’)?ll be there|agreed)(?:\s+(?:yes|please|pls|mom|dad|thanks|then|see you then|works|correct))*\W*$/iu;
  const MAIL = /^[>\s]*(?:on\b.{5,90}\bwrote:\s*$|(?:sent|received):\s|date:.*\d\d:\d\d)/i;

  // The last workday of a step.
  function endOf(step, week) {
    let at = utc(step.start), left = step.days - 1;
    while (left > 0) { at += DAY; if (week === 7 || new Date(at).getUTCDay() % 6) left--; }
    return iso(at);
  }

  // Finds the dates in a line and takes them out, so that a '26' in a date can't be read as part of a name.
  function readDates(text, today, order, planned) {
    const dates = [], year = +today.slice(0, 4), M = '(jan|feb|mar|apr|may|jun|jul|aug|sept?|oct|nov|dec)[a-z]*\\.?';
    const add = (y, m, d) => {
      const make = yy => { const s = `${yy}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`; return m >= 1 && m <= 12 && d >= 1 && !isNaN(utc(s)) && iso(utc(s)) === s ? s : null; };
      const fits = (y ? [y < 100 ? (y > 69 ? 1900 : 2000) + y : y] : [year - 1, year, year + 1]).map(make).filter(Boolean).sort((a, b) => Math.abs(utc(a) - utc(today)) - Math.abs(utc(b) - utc(today)));
      if (!fits.length) return false;
      // A year that is not given: a day of the plan comes first, then the nearest one.
      dates.push(planned && fits.find(d => planned.has(d) && utc(d) >= utc(today) - 30 * DAY) || fits[0]); return true;
    };
    text = text.replace(/[\u2012-\u2015]/g, '-').replace(/\u202f|\u00a0/g, ' ');
    // 'Mar 12-14' and '3/12-3/14' are two dates.
    text = text.replace(new RegExp(`\\b${M}\\s+(\\d{1,2})(?:st|nd|rd|th)?\\s*(?:-|to|until|through)\\s*(\\d{1,2})(?:st|nd|rd|th)?\\b(?!\\s*(?:am|pm|:|\\/|days|people))`, 'gi'), (m, mo, a, b) => +b > +a && +b < 32 ? `${mo} ${a} ; ${mo} ${b}` : m)
      .replace(new RegExp(`\\b(\\d{1,2})\\.\\s?(?=${M}(?![a-z]))`, 'gi'), '$1 ')
      .replace(/(?<![\d/.-])(\d{1,2})\/(\d{1,2})\s*(?:-|to|until|through)\s*(\d{1,2})\/(\d{1,2})(?![\d/])/gi, '$1/$2 ; $3/$4')
      .replace(/(?<![\d/.-])(\d{1,2})\/(\d{1,2})-(\d{1,2})(?![\d/:-]|\s*(?:am|pm|"|in\b|inch))/gi, (m, a, b, c) => order === 'dmy' || +c <= +b || +c > 31 ? m : `${a}/${b} ; ${a}/${c}`);
    const ORD = ['first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth', 'ninth', 'tenth', 'eleventh', 'twelfth', 'thirteenth', 'fourteenth', 'fifteenth', 'sixteenth', 'seventeenth', 'eighteenth', 'nineteenth', 'twentieth'];
    const nth = w => { const m = w.toLowerCase().match(/^(twenty|thirty)[ -](\w+)$/); return w.toLowerCase() === 'thirtieth' ? 30 : m ? (m[1] === 'thirty' ? 30 : 20) + ORD.indexOf(m[2]) + 1 : ORD.indexOf(w.toLowerCase()) + 1; };
    const OW = `((?:twenty|thirty)[ -](?:${ORD.slice(0, 9).join('|')})|thirtieth|${ORD.join('|')})`;
    // 'april tenth', 'the tenth of april' and 'the tenth'.
    text = text.replace(new RegExp(`\\b${M}\\s+(?:the\\s+)?${OW}\\b`, 'gi'), (m, mo, o) => `${mo} ${nth(o)}`).replace(new RegExp(`\\b${OW}\\s+of\\s+${M}(?![a-z])`, 'gi'), (m, o, mo) => `${mo} ${nth(o)}`)
      .replace(new RegExp(`\\b(on|by|until|till|from|for|before|after|around|is|are|be|still|(?:sun|mon|tues|wednes|thurs|fri|satur)day) (?:the )?${OW}\\b(?!\\s+(?:of\\b|time|floor|round|day|week|coat|draft|version|half|quarter|one|step|phase|person|part|batch|set|thing))`, 'gi'), (m, p, o) => /\bthe /i.test(m) || /day$/i.test(p) ? `${p} the ${nth(o)}th` : m);
    // 'march fifteen', the way a phone writes down speech.
    const NUM = 'one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen twenty'.split(' ');
    text = text.replace(new RegExp(`\\b${M}\\s+(?:(twenty|thirty)[ -])?(${NUM.slice().reverse().join('|')}|thirty)\\b(?!\\s*(?:people|of|or|days?|weeks?|guests|kids|times|pm|am|o'clock))`, 'gi'), (m, mo, t, n) => { const k = n.toLowerCase() === 'thirty' ? 30 : NUM.indexOf(n.toLowerCase()) + 1, v = t ? (/^tw/i.test(t) ? 20 : 30) + (k < 10 ? k : 99) : k; return v < 32 ? `${mo} ${v}` : m; });
    const month = s => MONTHS.indexOf(s.slice(0, 3).toLowerCase()) + 1;
    const cut = (re, take) => { text = text.replace(re, (...m) => take(...m) ? ' ; ' : m[0]); };
    cut(/\b(\d{4})-(\d\d)-(\d\d)\b/g, (_, y, m, d) => add(+y, +m, +d));
    cut(new RegExp(`\\b${M}\\s+(\\d{1,2})(?:st|nd|rd|th)?\\b(?!:\\d)(?:,?\\s+((?:19|20)\\d\\d)\\b(?!\\s*(?:[ap]\\.?m\\b|h(?:ou)?rs?\\b)))?`, 'gi'), (_, m, d, y) => add(+y || 0, month(m), +d));
    cut(new RegExp(`\\b(\\d{1,2})(?:st|nd|rd|th)?\\s+(?:of\\s+)?${M}(?![a-z])(?:\\s+(\\d{4})\\b)?`, 'gi'), (_, d, m, y) => add(+y || 0, month(m), +d));
    cut(/(?<![\d/.-])(\d{1,2})\/(\d{1,2})(?:\/(\d{4}|\d\d))?(?![\d/]|\s*(?:in\b(?!\s+(?:the|a|an|my|our|your|his|her|their|town|person|case|front|time|class|\d+ (?:days?|weeks?)|[A-Z]))|inch|ply|mm|x\b|cups?\b|tsp|tbsp|lbs?\b|oz\b|hours?\b|day\b))/g, (_, a, b, y, at, all) => /^\s*["”]/.test(all.slice(at + _.length)) && (all.slice(0, at).match(/["“”]/g) || []).length % 2 === 0 ? false : (order === 'dmy' || +a > 12 && +a < 32 && b.length < 3 && +b < 13) && !(order === 'dmy' && +b > 12) ? add(+y || 0, +b, +a) : add(+y || 0, +a, +b));
    // 'Sat 13': the nearest Saturday that is a 13th.
    cut(/\b(sun|mon|tue|wed|thu|fri|sat)(?:day|s|sday|nesday|r|rs|rsday|urday)?\.?,?\s+(\d{1,2})(?:st|nd|rd|th)?\b(?!\s*(?:am\b|pm\b|a\.m|p\.m|:|-|\/|\.\d|x\b|h\b|o'clock))/gi, (_, w, d) => {
      const n = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'].indexOf(w.toLowerCase());
      for (let i = 0; i < 90; i++) for (const k of [i, -i]) { const at = new Date(utc(today) + k * DAY); if (at.getUTCDay() === n && at.getUTCDate() === +d) { dates.push(iso(+at)); return true; } }
      return false;
    });
    cut(/\b(sun|mon|tue|wed|thu|fri|sat)[a-z]*\.?,?\s+(\d{1,2})\.(\d{1,2})\b\.?(?!\d|\s*(?:am|pm)\b)/gi, (_, w, a, b) => { const n = dates.length; if (!add(0, +b, +a)) return false; if (new Date(utc(dates[n])).getUTCDay() === ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'].indexOf(w.toLowerCase())) return true; dates.length = n; return false; });
    if (order === 'dmy') cut(/(?<![\d/.,$€£-])(\d{1,2})\.(\d{1,2})(?:\.(\d{4}|\d\d)?)?(?![\d%]|\s*(?:am\b|pm\b|uhr\b|h\b|kg|km|cm|mm|m\b|l\b|eur|€|\$|x\b|million|hours?))/gi, (_, a, b, y) => add(+y || 0, +b, +a));
    // 'the 19th' has no month. It is the next 19th.
    // When the next one is no day of the plan but a later one is, the later one is meant, though not for sure.
    let far = false;
    const bare = (d, must) => { let first; for (let i = 0; i < 75; i++) { const s = iso(utc(today) + i * DAY); if (+s.slice(8) !== +d) continue; first = first || s; if (planned && planned.has(s)) { if (s !== first || must) far = true; dates.push(s); return true; } } if (first && !must) { dates.push(first); return true; } return false; };
    cut(/\bthe (\d{1,2})(?:st|nd|rd|th)\b/gi, (_, d) => bare(d));
    // '16th' alone, or 'tiles 12th and counter 18th': only when the plan has such a day.
    if (planned) cut(/(?<![\d/.-])\b(\d{1,2})(?:st|nd|rd|th)\b(?!\s*(?:floor|grade|grader|birthday|bday|time|street|st\b|ave|avenue|anniversary|century|place|round|draft|version|one|person|of\b))/gi, (_, d) => bare(d, true));
    // '3-19' can be a date, a range or a score. It counts only when the line has no other date, and it is never sure.
    let dash = false;
    if (!dates.length) cut(/(?<![\d/.$:-]\s?)\b(\d{1,2})-(\d{1,2})\b(?![\d/.:%-]|\s*(?:am\b|pm\b|people|ppl|days?\b|hours?\b|hrs?\b|weeks?\b|min|times|pcs|kids|guests|inch|ft\b|x\b))/gi, (_, a, b) => order === 'dmy' ? +a > 12 && add(0, +b, +a) && (dash = true) : +b > 12 && add(0, +a, +b) && (dash = true));
    // 'Wednesday', 'tomorrow' and 'in 3 days' depend on when the note was written.
    let loose = false;
    if (!dates.length) {
      const say = ms => { dates.push(iso(ms)); return loose = true; }, now = utc(today), wd = new Date(now).getUTCDay();
      cut(/\b(today|tonight|tomorrow|tmrw|tmw)\b/gi, (_, w) => say(now + (/^tod|^ton/i.test(w) ? 0 : DAY)));
      cut(/\bin (\d{1,2}|two|three|four|five|six|ten|a) (day|week)s?\b/gi, (_, n, u) => say(now + (+n || { a: 1, two: 2, three: 3, four: 4, five: 5, six: 6, ten: 10 }[n.toLowerCase()]) * (/week/i.test(u) ? 7 : 1) * DAY));
      if (!dates.length) for (const re of [/(?<!\b(?:last|first|every|second|third|each) )\b(next )?(sun|mon|tues|wednes|thurs|fri|satur)day\b/gi, /(?<!\b(?:last|first|every|second|third|each) )\b(next )?(Sun|Mon|Tues?|Wed|Thu(?:rs?)?|Fri|Sat)\b/g, /\b(?:on|by|for|until|till|this) (next )?(sun|mon|tues?|wed|thu(?:rs?)?|fri|sat)\b/g])
        cut(re, (_, next, w) => { const n = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'].indexOf(w.slice(0, 3).toLowerCase()), k = (n - wd + 7) % 7; return say(now + (next && k + (wd + 6) % 7 < 7 ? k + 7 : k) * DAY); });
    }
    return { dates, text, loose: loose || dash || far, dash: dash || far };
  }

  // '13/3' and '13.03.27' put the day first. The whole text decides, so that '3/4' next to them is read the same way.
  function dateOrder(text) {
    let day = 0, month = 0;
    for (const [, a, s, b] of text.matchAll(/(?<![\d/.-])(\d{1,2})([/.])(\d{1,2})(?:\2(?:\d{4}|\d\d))?(?![\d/])/g)) { if (s === '/' && +b > 12 && +a < 13) month++; if (+a > 12 && +a < 32 && +b < 13 && +b > 0 && (s === '/' || b.length === 2)) day++; }
    if (/^\s*\[?\d{1,2}\.\d{1,2}\.\d{2,4},?\s+\d{1,2}:\d\d/m.test(text)) day++;
    return day && !month ? 'dmy' : undefined;
  }

  // Phone exports hide direction marks at the start of some lines.
  const clear = t => t.replace(/[\u200b\u200e\u200f\u202a-\u202e\u2066-\u2069\ufeff]/g, '');

  function checkNotes(before, after, text, options = {}) {
    text = clear(text);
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
    // 'Maya' is enough for 'Maya's birthday' when no other job has that word. The step still has to be clear.
    function nearJob(t) {
      const has = new Set(stems(t)), l = B.job.filter(j => jobWords.get(j).some(w => w.length > 2 && count[w] === 1 && !shop.has(w) && !FILLER.has(w) && has.has(w)));
      return l.length === 1 ? l[0] : null;
    }
    // 'bench 2' is enough for 'Assembly bench 2'.
    const saysCrew = (t, c) => { const flat = ' ' + words(t).join(' ') + ' ', w = words(c.name); return flat.includes(` ${w.join(' ')} `) || w.length > 2 && flat.includes(` ${w.slice(-2).join(' ')} `); };
    const saysSupplier = (t, s) => { const w = words(s.name)[0]; return words(t).includes(w) && B.supplier.filter(x => words(x.name)[0] === w).length === 1; };

    function stepsIn(t, job) {
      // The job's own words don't count once: in 'bench frames', 'frames' is not the step 'Weld frames'.
      const left = stems(t); if (jobsIn(t).includes(job)) for (const w of jobWords.get(job)) if (left.includes(w)) left.splice(left.indexOf(w), 1);
      const has = new Set(left), list = stepsOf(job);
      for (const w of FILLER) has.delete(w);
      const seen = {}; for (const s of list) for (const w of new Set(stems(s.name))) seen[w] = (seen[w] || 0) + 1;
      const score = s => {
        const name = stems(s.name).filter(w => has.has(w));
        return name.reduce((n, w) => n + 2 / seen[w], 0) + (saysCrew(t, id(B.crew, s.crew)) || stems(id(B.crew, s.crew).name).some(w => has.has(w)) ? 1 : 0);
      };
      const all = list.map(s => [s, score(s)]), top = Math.max(0, ...all.map(x => x[1]));
      return top ? all.filter(x => x[1] === top).map(x => x[0]) : [];
    }

    const fullName = (t, s) => { const has = new Set(stems(t)); return stems(s.name).filter(w => !FILLER.has(w)).every(w => has.has(w)); };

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

    // What the model thinks, together with the date. A note that gives a step's own date is far more likely to be about that step.
    // Returns the share of belief for every step, and for 'not about a step'.
    function weigh(part, dates, list) {
      const skip = new Set(list.flatMap(s => { const j = id(B.job, s.job); return [...words(j.name), ...words(j.customer || '')]; }));
      const text = words(part).filter(w => !/^\d/.test(w) && !skip.has(w) && !skip.has(w + 's')).join(' ');
      const said = options.reader.whichStep(text, list.map(s => s.name));
      if (!said.all) return null;
      const bare = !words(text).some(w => !FILLER.has(w));
      const days = new Set(), fit = list.map(s => { const n = id(A.step, s.id), l = [s.start, lastDay(s), ...(n ? [n.start, lastDay(n)] : [])]; l.forEach(d => days.add(d)); return dates.includes(l[0]) || dates.includes(l[2]) ? 1 : dates.some(d => l.includes(d)) ? .7 : .04; });
      const raw = [said.all[0] * Math.min(.5, Math.max(.15, days.size / 45)), ...list.map((s, i) => said.all[i + 1] * fit[i])], sum = raw.reduce((x, y) => x + y) || 1;
      return { steps: list.map((s, i) => [s, raw[i + 1] / sum]), said: Object.fromEntries(list.map((s, i) => [s.id, said.all[i + 1]])), not: said.all[0], bare };
    }
    // The old date this note still gives for a step, or null.
    const staleDay = (s, dates) => { const n = id(A.step, s.id); if (!n) return null; for (const [was, now] of [[s.start, n.start], [lastDay(s), lastDay(n)]]) if (dates.includes(was)) return dates.includes(now) || was === now ? null : was + now; return null; };
    // The step the model is sure of. Steps that move from the same day to the same day count together.
    function readStep(part, dates, list) {
      const w = weigh(part, dates, list); if (!w) return null;
      const by = {}; for (const [s, p] of w.steps) { const k = staleDay(s, dates); if (k) (by[k] = by[k] || []).push([s, p]); }
      const best = Object.values(by).map(l => ({ p: l.reduce((n, x) => n + x[1], 0), alone: l.reduce((n, x) => n + w.said[x[0].id], 0), step: l.sort((a, b) => b[1] - a[1])[0][0] })).sort((a, b) => b.p - a.p)[0];
      // The date can't talk the model into a step when the words alone say 'not a step'.
      return { bare: w.bare, not: w.not, p: best ? best.p : 0, step: best && best.step, sure: !!best && best.p >= options.reader.cut && best.alone * 1.25 >= w.not };
    }

    function check(part, dates, job, named, loose, near = false, only) {
      // An order is named by its number, or by what is in it: 'the white fabric gets here May 12'.
      const flat = ` ${words(part).join(' ')} `, called = B.order.filter(o => { const w = words(o.name || ''); return w.length > 1 && flat.includes(` ${w.join(' ')} `) && !B.job.some(j => words(j.name).join(' ') === w.join(' ')); });
      const out = [], byId = B.order.find(o => flat.includes(` ${words(o.id).join(' ')} `)) || called.length === 1 && dates.some(d => d === called[0].due) && (!job || id(B.step, called[0].step).job === job.id) && called[0] || undefined;
      if (byId && !job) job = id(B.job, id(B.step, byId.step).job);
      if (!job) return out;
      const mine = byId ? [byId] : B.order.filter(o => id(B.step, o.step).job === job.id);
      const sold = mine.filter(o => saysSupplier(part, id(B.supplier, o.supplier)) || saysSupplier(part, id(A.supplier, id(A.order, o.id)?.supplier) || { name: '-' }));
      // 'Table pieces: glue party May 23' is not about the shop Party Barn: a shop only counts when the date or the full name fits it.
      const orders = byId ? [byId] : sold.filter(o => !dates.length || dates.includes(o.due) || dates.includes(id(A.order, o.id)?.due) || [id(B.supplier, o.supplier), id(A.supplier, id(A.order, o.id)?.supplier)].some(x => x && flat.includes(` ${words(x.name).join(' ')} `)));
      let steps = byId ? [] : only ? [only] : stepsIn(part, job), by;

      for (const o of orders) {
        const n = id(A.order, o.id); if (!n || n.supplier === o.supplier) continue;
        const was = id(B.supplier, o.supplier), now = id(A.supplier, n.supplier);
        // Another order for the same job may still come from the old supplier.
        const other = !byId && mine.some(x => x !== o && id(A.order, x.id).supplier === o.supplier);
        if (saysSupplier(part, was) && !saysSupplier(part, now) && !other) out.push({ sure: !doubt(part), kind: 'supplier', job: job.id, order: o.id, old: was.name, now: now.name });
      }

      const all = factsOf(job, stepsOf(job), mine);
      let quiet = false, shaky = false, seen = false, maybe = false;
      // Words that only look like a step ('shops' in 'copy shop') don't count when that step has another date.
      const dated = f => dates.includes(f.old) || dates.includes(f.now);
      if (options.reader && !only && !orders.length && dates.length && !MOVED.test(part) && !(steps.length && factsOf(job, steps, []).some(dated))) {
        const r = readStep(part, dates, stepsOf(job).sort((a, b) => a.no - b.no));
        if (r && r.sure) { steps = [r.step]; by = 'model'; }
        else if (r) { steps = []; maybe = r.p >= options.reader.low; seen = near && (r.p >= NEAR || r.bare); quiet = r.p < options.reader.low && !r.bare; }
      }
      // The line shares a word with the step, but the model reads it as something else: 'board meeting' is not the step 'Lay boards'.
      else if (options.reader && steps.length && dates.length && !steps.some(s => fullName(part, s))) { const w = weigh(part, dates, stepsOf(job)); shaky = !!w && (w.not >= (mail && steps.some(s => stems(s.name).filter(x => stems(part).includes(x)).length > 1) ? MAILVETO : VETO) || !named && B.job.length > 1 && w.steps.filter(x => steps.includes(x[0])).reduce((n, x) => n + x[1], 0) < (mail ? MAILALONE : ALONE)); }
      // 'meeting' alone does not say which meeting.
      if (options.reader && by !== 'model' && !only && steps.length && !shaky && !steps.some(s => fullName(part, s))) { const has = new Set(stems(part)); if (steps.every(s => stems(s.name).filter(w => has.has(w)).every(w => VAGUE.has(w)))) shaky = true; }
      const apart = !named && !!options.reader && PARALLEL.test(part);
      // 'my van fails its test' in the plan of a band with the step 'Rent van'.
      if (!named && !byId && by !== 'model' && steps.length === 1 && !fullName(part, steps[0])) { const own = part.match(/\b(?:my|his|her) (\p{L}+)/iu); if (own && stems(steps[0].name).includes(stem(own[1].toLowerCase()))) shaky = true; }
      if (near && !steps.length && !seen || quiet) return out;
      const facts = steps.length || orders.length ? factsOf(job, steps, orders) : all;
      for (const date of new Set(dates)) {
        const fits = facts.filter(f => f.old === date);
        if (!fits.length || fits.some(f => f.now === date) || facts.some(f => f.now === date && (facts !== all || f.what !== 'end'))) continue;
        const f = fits.find(x => x.what !== 'end') || fits[0];
        if (dates.includes(f.now) || out.some(x => x.step && x.step === f.step?.id)) continue;
        if (new Set(fits.filter(x => x.what === f.what).map(x => x.now)).size > 1) continue;
        const mine = steps.length === 1 && fullName(part, steps[0]) ? stems(steps[0].name) : [], twin = !!options.reader && steps.length === 1 && !fullName(part, steps[0]) && (named ? stepsOf(job) : B.step).some(s => s !== steps[0] && s.start === date && id(A.step, s.id) && id(A.step, s.id).start !== f.now), why = doubt(mine.length ? part.replace(/\b(?:sale|tickets?)\b/gi, w => mine.includes(stem(w.toLowerCase())) ? '' : w) : part) || (!steps.length && !orders.length ? (maybe ? 'it may be this step, and the date is the old one' : NOWORDS) : apart ? SAYS[3][0] : twin ? 'another step had the same day' : shaky ? 'it shares a word with this step, but may be about something else' : typeof loose === 'string' ? loose : loose ? 'the date is written loosely' : '');
        out.push({ sure: !why, why: why || (by ? 'it reads like this step, and the date is the old one' : 'it names this step, and the date is the old one'), ...(by && { by }), kind: 'date', what: f.what, job: job.id, step: f.step?.id, order: f.order?.id, old: f.old, now: f.now });
      }

      for (const s of steps.length ? steps : stepsOf(job).filter(s => saysCrew(part, id(B.crew, s.crew)))) {
        const n = id(A.step, s.id), was = id(B.crew, s.crew), now = n && id(A.crew, n.crew);
        if (now && now.id !== was.id && saysCrew(part, was) && !saysCrew(part, now)) out.push({ sure: !doubt(part), kind: 'crew', job: job.id, step: s.id, old: was.name, now: now.name });
      }

      const done = finish(A, job), wasDone = finish(B, job);
      if (named && dates.includes(job.promised) && done > job.promised && wasDone <= job.promised && !out.some(x => x.kind === 'date') && !dates.includes(done) && /\b(promis|told|finish|done|ready|complete|deliver|ship)/i.test(part))
        out.push({ sure: true, kind: 'late', job: job.id, old: job.promised, now: done });
      return out;
    }

    // The line names no job. With one job in the plan it can only be that one. Otherwise the step has to say it.
    function noJob(read) {
      const plain = check(read.text, read.dates, null, false, read.loose);
      if (plain.length || !read.dates.length || !options.reader || MOVED.test(read.text)) return plain;
      const one = B.job.length === 1 ? B.job[0] : nearJob(read.text);
      if (one) { const l = check(read.text, read.dates, one, false, read.loose, true); if (l.length || B.job.length === 1) return l; }
      const r = readStep(read.text, read.dates, B.step); if (!r) return [];
      if (!r.sure) {
        // Not sure, but some words fit a step that had this day: worth a look.
        const day = B.step.filter(s => staleDay(s, read.dates)), hit = day.filter(s => stepsIn(read.text, id(B.job, s.job)).includes(s)), pick = hit.length === 1 ? hit[0] : r.p >= HINT ? r.step : null;
        return pick ? check(read.text, read.dates, id(B.job, pick.job), false, 'the words fit only partly', true, pick) : [];
      }
      // Sure only when the line says the step's own words and no other project has such a step.
      const job = id(B.job, r.step.job), own = fullName(read.text, r.step) && !B.step.some(s => s.job !== job.id && fullName(read.text, s));
      // The words fit and only this one step had that day: that is enough too, unless the line points at something else.
      const only = B.step.filter(s => read.dates.includes(s.start) || read.dates.includes(lastDay(s))).length <= (mail ? 2 : 1) && r.p >= (mail ? MAILALONE : ALONE) && !PARALLEL.test(read.text);
      return check(read.text, read.dates, job, false, read.loose || (own || only ? false : 'the words fit, but the project is not named'), true);
    }

    // Cuts a line into parts that each hold their own dates and words. 'tape, boxes, 3/9' stays one part.
    function partsOf(line, day) {
      const out = [];
      for (const t of line.split(/[;,]\s+(?!\d{4}\b)|\.\s+(?=[A-Z])|\s+(?:&|\+|\/|and|then|but|while)\s+|\s*(?:->|→|\|)\s*/)) {
        const r = day(t), said = words(r.text).some(w => !FILLER.has(w)), last = out[out.length - 1];
        if (!last || last.dates.length && said) out.push({ t, dates: r.dates });
        else { last.t += ', ' + t; last.dates = [...last.dates, ...r.dates]; }
      }
      const end = out[out.length - 1];
      if (out.length > 1 && !end.dates.length) { out.pop(); out[out.length - 1].t += ', ' + end.t; }
      return out;
    }
    function readLine(line, read, jobs, day, setHead, head) {
      const one = (r, job, named) => job ? check(r.text, r.dates, job, named, r.loose) : noJob(r);
      if (jobs.length === 1 && !read.dates.length && words(line).length <= jobWords.get(jobs[0]).length + 3) { setHead(jobs[0]); return one(read, jobs[0], true); }
      if (jobs.length) setHead(null);
      const job = jobs.length === 1 ? jobs[0] : jobs.length ? null : head;
      const whole = () => jobs.length > 1 ? new Set(read.dates).size === 1 ? jobs.flatMap(j => one(read, j, true)) : [] : one(read, job, jobs.length > 0);
      if (new Set(read.dates).size < 2) return jobs.length < 2 ? whole() : spread(line, jobs, day, one) || whole();
      const parts = partsOf(line, day);
      if (parts.length < 2) return whole();
      let last = null; const found = [];
      parts.forEach((p, i) => {
        const r = day(p.t), j = jobsIn(r.text); if (j.length) last = j.length === 1 ? j[0] : null;
        const mine = j.length > 1 ? j : [last || job];
        // The doubt belongs to the whole line when it stands before the first date or after the last one.
        for (const k of mine) for (const f of k ? one(r, k, jobs.length > 0) : jobs.length ? [] : one(r, null, false)) {
          // 'was 3/22, now 3/29': the new date stands in the line, and no other step claims it.
          const claimed = parts.some((q, n) => n !== i && q.dates.includes(f.now) && speaks(q, f, day));
          if (f.kind === 'date' && read.dates.includes(f.now) && !claimed) continue;
          found.push(f);
        }
      });
      return found.length ? found : whole();
    }
    // Does this part name another step than the one found?
    function speaks(q, f, day) {
      const r = day(q.t), job = id(B.job, f.job), rule = stepsIn(r.text, job);
      if (rule.length) return !rule.some(s => s.id === f.step);
      if (!options.reader) return false;
      const w = weigh(r.text, q.dates, stepsOf(job)); if (!w) return false;
      const top = w.steps.slice().sort((a, b) => b[1] - a[1])[0];
      return top[0].id !== f.step && top[1] >= .5;
    }
    // 'Shelf: weld 1/29 and table glue': several jobs, one date. Each part speaks for its own job when it can.
    function spread(line, jobs, day, one) {
      const parts = line.split(/[;,]\s+(?!\d{4}\b)|\.\s+(?=[A-Z])|\s+(?:and|then|but)\s+/).map(day), own = parts.filter(p => p.dates.length);
      if (own.length !== 1) return null;
      const j = jobsIn(own[0].text); return j.length === 1 && words(own[0].text).length > jobWords.get(j[0]).length + 1 && parts.some(p => p !== own[0] && words(p.text).length > 3) ? one(own[0], j[0], true) : null;
    }

    const out = [], seen = new Set();
    let head = null, base = before.today, dated = false, before1 = null, close = null, under = false;
    const claimed = {};
    const all = text.replace(/\r\n?/g, '\n').split('\n');
    let subject = null, mail = false;
    // Mail programs break a sentence over two lines. A long line without an end goes on in the next one.
    const goesOn = l => l !== undefined && l.trim().length > 45 && !/[.!?:;]\s*$/.test(l), bareText = (l, day) => l === undefined || HEAD.test(l) || SUBJECT.test(l) ? '' : day(l).text.replace(/ ; /g, ' ');
    function inMail(line, i, day) {
      const own = day(line), few = words(own.text).filter(w => !FILLER.has(w) && !/^\d|^(?:am|pm|date|when|time|noon)$/.test(w)).length < 3, tries = [];
      let t = line; if (goesOn(all[i - 1])) t = bareText(all[i - 1], day) + ' ' + t; if (goesOn(line)) t = t + ' ' + bareText(all[i + 1], day);
      if (t !== line) tries.push([t, true, i, '']);
      if (subject) { const s = day(subject.text).text.replace(/ ; /g, ' ').replace(/^\s*(?:re|fwd?)\s*:\s*/i, ''); tries.push([s + ', ' + line, few, subject.i, 'the subject of the email says it']); if (t !== line) tries.push([s + ', ' + t, false, subject.i, 'the subject of the email says it']); }
      if (few) tries.push([bareText(all[i - 1], day) + ' ' + line, false, i - 1, 'the line above says it']);
      let ask = [];
      for (const [q, may, from, why] of tries) {
        const r = day(q), l = readLine(q, r, jobsIn(r.text), day, () => {}, head).filter(f => f.kind === 'date' && f.why !== NOWORDS && !/too vague/.test(f.why)).map(f => ({ ...f, sure: f.sure && may, why: why || f.why, ...(from !== i && { from: from + 1 }) }));
        if (l.some(f => f.sure)) return l;
        if (!ask.length) ask = l;
      }
      return ask;
    }
    const order = options.dates || dateOrder(text), olds = new Set(B.step.filter(s => (id(A.step, s.id) || s).start !== s.start).map(s => s.start));
    text.replace(/\r\n?/g, '\n').split('\n').forEach((line, i) => {
      if (!line.trim()) { head = close = before1 = null; under = false; return; }
      if (NAME.test(line)) { under = true; return; }
      const full = line, stamp = line.match(CHAT), said = stamp || under;
      if (stamp || MAIL.test(line)) {
        const at = readDates(stamp ? stamp[1].replace(/[.-]/g, m => /^\d{4}/.test(stamp[1]) ? '-' : '/') : line, before.today, order);
        base = at.dates[0] && !at.loose ? at.dates[0] : before.today; dated = base === at.dates[0];
        if (!stamp) return;
        line = line.slice(stamp[0].length); if (!line.trim()) return;
      }
      // The head of an older forwarded mail: 'Ann Lee 05/01/2001 12:44 PM'.
      const old = line.match(/^[>\s]*[^\d:]{0,70}(\d\d\/\d\d\/\d{2,4})\s+\d\d:\d\d(?::\d\d)?\s*[AP]M\s*$/);
      if (old && mail) { const at = readDates(old[1], before.today, order).dates[0]; if (at) { base = at; dated = true; } return; }
      const sub = line.match(SUBJECT);
      if (sub) { subject = { i, text: sub[1] }; mail = true; } else if (/^[>\s]*from:/i.test(line)) { subject = null; mail = true; }
      if (mail && HEAD.test(line)) return;
      const day = t => { const r = readDates(t, base, order, olds); if (dated) r.loose = r.dash; return r; };
      if (mail && all[i + 1] && MONTHEND.test(line)) { const d = all[i + 1].match(/^\s*\d{1,2}(?:st|nd|rd|th)?\b(?:,?\s+\d{4}\b)?/); if (d) line = line.trimEnd() + ' ' + d[0].trim(); }
      const read = day(line), jobs = jobsIn(read.text);
      let found = readLine(line, read, jobs, day, h => head = h, head);
      if (mail && !said && !sub && read.dates.length && !found.some(f => f.sure)) { const l = inMail(line, i, day); if (l.some(f => f.sure) || !found.length) found = l.length ? l : found; }
      // In a chat the topic often stands one message earlier: 'when does Lucia do the wall?' and then '3/25'.
      if (said) {
        const say = words(read.text).filter(w => !FILLER.has(w)).length;
        if (!found.length && read.dates.length && !jobs.length && !doubt(read.text)) {
          const same = close && i - close.i < 4 && say < 5 && close.found.filter(f => read.dates.includes(f.old) && !read.dates.includes(f.now));
          if (same && same.length) found = same.map(f => ({ ...f, sure: false, why: 'it repeats the date from the message above', from: close.i + 1 }));
          else if (before1 && i - before1.i < 3) {
            const t = before1.line.replace(/[?!.]+\s*$/, '') + ' ' + line, r = day(t);
            found = readLine(t, r, jobsIn(r.text), day, () => {}, head).filter(f => f.kind === 'date' && f.why !== NOWORDS).map(f => ({ ...f, sure: false, why: 'the topic comes from the message above', from: before1.i + 1 }));
          }
        }
        // 'Correct' right under an old date keeps that date alive.
        if (!found.length && !read.dates.length && !jobs.length && close && i - close.i <= (under ? 2 : 1) && close.sure && YES.test(line)) found = close.found.map(f => ({ ...f, sure: false, why: 'it agrees with the message above', from: close.i + 1 }));
        // A second message on the same day as a step already found needs the step's own words to be sure.
        found = found.map(f => f.kind === 'date' && f.sure && f.by && claimed[f.step] !== undefined && !fullName(read.text, id(B.step, f.step)) && !jobs.length && PARALLEL.test(read.text) ? { ...f, sure: false, why: 'it may be about another event' } : f);
        for (const f of found) if (f.kind === 'date' && f.sure) claimed[f.step] = i;
        if (found.some(f => f.kind === 'date')) close = { i, sure: !!read.dates.length, found: found.filter(f => f.kind === 'date') };
        if (say > 1) before1 = read.dates.length ? null : { i, line };
      }
      for (const f of found) {
        const key = [i, f.kind, f.step, f.order, f.old].join('|');
        if (!seen.has(key)) { seen.add(key); out.push({ line: i + 1, text: full.trim(), ...f }); }
      }
    });
    return out;
  }

  // Every step whose start moved, with the lines that still give its old date, and the dated lines nobody could place.
  // {steps: [{step, name, job, old, now, lines, ask}], rest: [{line, text, old}]}
  // Dates that can't be right: 'Tuesday, June 6' when June 6 is a Wednesday. No plan and no model needed.
  // [{line, text, said, day, date}]   said: as written. day: the weekday that date really is.
  function checkWeekdays(text, today, order) {
    text = clear(text); order = order || dateOrder(text);
    const out = [], DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'], W = '(sun|mon|tues?|wed(?:nes)?|thu(?:rs?)?|fri|sat(?:ur)?)(?:day)?', M = '(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\\.?';
    const re = new RegExp(`\\b${W}\\.?,?\\s+(?:the\\s+)?(${M}\\s+\\d{1,2}|\\d{1,2}(?:st|nd|rd|th)?\\s+(?:of\\s+)?${M}(?![a-z])|\\d{1,2}\\/\\d{1,2})(?:st|nd|rd|th)?(?![:\\d])(?:(?:,\\s*|\\s+|\\/)((?:19|20)\\d\\d|(?<=\\/)\\d\\d)\\b(?!\\s*(?:[ap]\\.?m\\b|h(?:ou)?rs?\\b)))?`, 'gi');
    const another = new RegExp(`\\b(?:sun|mon|tue|wed|thu|fri|sat)[a-z]*\\.?\\s*(?:-|–|&|\\/|,|and|or|to|through|thru|until)\\s*$`, 'i');
    let base = today;
    text.replace(/\r\n?/g, '\n').split('\n').forEach((line, i) => {
      const stamp = line.match(CHAT);
      if (stamp || MAIL.test(line)) { const at = readDates(stamp ? stamp[1].replace(/[.-]/g, m => /^\d{4}/.test(stamp[1]) ? '-' : '/') : line, today, order); if (at.dates[0] && !at.loose) base = at.dates[0]; if (!stamp) return; line = line.slice(stamp[0].length); }
      for (const m of line.matchAll(re)) {
        // 'Monday - Friday, May 21-25' gives the first date, not Friday's.
        // 'Oct. 29 Monday, Oct. 30 Tuesday' puts the weekday last.
        if (/^\s+(?:sun|mon|tues|wednes|thurs|fri|satur)day/i.test(line.slice(m.index + m[0].length))) continue;
        if (another.test(line.slice(0, m.index))) continue;
        const d = readDates(m[2] + (m[3] ? (m[2].includes('/') ? '/' : ' ') + m[3] : ''), base, order).dates[0]; if (!d) continue;
        const far = (utc(d) - utc(base)) / DAY; if (m[3] ? Math.abs(far) > 3 * 366 : far < -7 || far > 150) continue;
        const is = new Date(utc(d)).getUTCDay(); if (is !== ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'].indexOf(m[1].slice(0, 3).toLowerCase())) out.push({ line: i + 1, text: line.trim(), said: m[0], day: DAYS[is], date: d });
      }
    });
    return out;
  }

  function reviewNotes(before, after, text, options = {}) {
    text = clear(text);
    const found = checkNotes(before, after, text, options), now = Object.fromEntries(after.things.step.map(s => [s.id, s.start]));
    const steps = before.things.step.filter(s => now[s.id] && now[s.id] !== s.start).map(s => {
      const mine = found.filter(f => f.kind === 'date' && f.step === s.id), pick = v => [...new Set(mine.filter(f => f.sure === v).map(f => f.line))];
      return { step: s.id, name: s.name, job: s.job, old: s.start, now: now[s.id], lines: pick(true), ask: pick(false) };
    });
    const olds = new Set(steps.map(s => s.old)), told = new Set(found.map(f => f.line)), order = options.dates || dateOrder(text), rest = [];
    let base = before.today;
    text.replace(/\r\n?/g, '\n').split('\n').forEach((line, i) => {
      const stamp = line.match(CHAT), t = stamp ? line.slice(stamp[0].length) : line;
      if (stamp) base = readDates(stamp[1].replace(/[.-]/g, m => /^\d{4}/.test(stamp[1]) ? '-' : '/'), before.today, order).dates[0] || base;
      if (told.has(i + 1) || MAIL.test(t)) return;
      const r = readDates(t, base, order, olds), old = r.dates.find(d => olds.has(d) && !steps.some(s => s.old === d && r.dates.includes(s.now)));
      if (old && !(r.loose && !stamp)) rest.push({ line: i + 1, text: line.trim(), old });
    });
    return { found, steps, rest, odd: checkWeekdays(text, before.today, order) };
  }

  root.checkNotes = checkNotes; root.reviewNotes = reviewNotes; root.checkWeekdays = checkWeekdays;
  if (typeof module !== 'undefined') module.exports = { checkNotes, reviewNotes, checkWeekdays, readDates };
})(typeof globalThis !== 'undefined' ? globalThis : this);
