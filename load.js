// Reads tables that people paste or load, checks every cell and every link, and builds the map only if all of it holds.
// A name that is shortened, or that fits two things, becomes a question. So does a date far from its neighbours.
// Anything it can't read is listed by table and row.
(function (root) {
  'use strict';
  const TABLES = {
    jobs: { need: ['Job', 'Promised finish'], can: ['Late fee per day', 'Address', 'Customer', 'Any order', 'No due date'] },
    steps: { need: ['Job', 'Step no', 'Step', 'Crew', 'Start', 'Workdays'], can: ['Waits for', 'Also there', 'Fixed day', 'Due by', 'Note'] },
    orders: { need: ['Order', 'Supplier', 'Job', 'Step no', 'Due'], can: ['Item', 'Cost'], optional: true },
    suppliers: { need: ['Supplier', 'Sells', 'Lead time', 'Price against usual'], can: [], optional: true },
    crews: { need: ['Crew', 'Stand-in cost per day'], can: ['Several at once', 'Days off'], optional: true },
  };
  const LIMIT = { jobs: 600, steps: 600, orders: 1000 };
  const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
  const FILLER = new Set(['co', 'inc', 'llc', 'ltd', 'the', 'and', 'group', 'grp']);
  const plain = s => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
  const flat = s => s.toLowerCase().replace(/\(.*?\)/g, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();

  // Comma, semicolon or tab. Cells copied from a spreadsheet arrive with tabs.
  function parse(text, by) {
    text = text.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');
    const head = text.split('\n').find(l => l.trim()) || '';
    const sep = by || ['\t', ';', ','].sort((a, b) => head.split(b).length - head.split(a).length)[0];
    const rows = [];
    let row = [], cell = '', quoted = false;
    for (let i = 0; i < text.length; i++) {
      const c = text[i];
      if (quoted) { if (c === '"' && text[i + 1] === '"') { cell += c; i++; } else if (c === '"') quoted = false; else cell += c; }
      else if (c === '"' && !cell.trim()) { quoted = true; cell = ''; }
      else if (c === sep) { row.push(cell); cell = ''; }
      else if (c === '\n') { row.push(cell); rows.push(row); row = []; cell = ''; }
      else cell += c;
    }
    row.push(cell); rows.push(row);
    return { rows, open: quoted };
  }

  // Which table is this? Decided by its headings, so file names do not matter.
  function kindOf(text) {
    const heads = new Set((parse(text).rows.find(r => r.some(c => c.trim())) || []).map(flat));
    const fits = Object.entries(TABLES).filter(([, t]) => t.need.every(h => heads.has(flat(h))));
    return fits.length ? fits.sort((a, b) => b[1].need.length - a[1].need.length)[0][0] : null;
  }

  const words = s => (plain(s).match(/[\p{L}\p{N}]+/gu) || []).filter(w => !FILLER.has(w));
  // 'T' fits 'Tom', 'Elec' fits 'Electric', 'Cabinets' fits 'Cabinet'. '4A' only fits '4A'. 'Halloran' does not fit 'Hall'.
  function sameWord(written, full) {
    if (written === full || written === full + 's') return true;
    if (/\p{N}/u.test(written + full)) return false;
    return full.startsWith(written) && (written.length === 1 || written.length >= 4);
  }
  const fitsName = (raw, text) => { const w = words(raw), t = words(text); return w.length > 0 && w.every(x => t.some(y => sameWord(x, y))); };

  const wholeWords = (raw, text) => { const t = words(text); return words(raw).every(x => t.some(y => x === y || x === y + 's')); };
  // One letter changed, added or left out in one longer word: 'Tille crew' and 'Tile crew'.
  function typo(a, b) {
    const x = words(a), y = words(b), off = x.map((w, i) => [w, y[i]]).filter(([v, w]) => v !== w);
    if (x.length !== y.length || off.length !== 1) return off.length === 0 && x.length === y.length;
    let [v, w] = off[0].sort((p, q) => p.length - q.length);
    if (v.length < 4 || w.length - v.length > 1 || /\p{N}/u.test(v + w)) return false;
    let i = 0; while (i < v.length && v[i] === w[i]) i++;
    return v.slice(v.length === w.length ? i + 1 : i) === w.slice(i + 1);
  }

  // input: {today, dates: 'mdy' | 'dmy' | '', tables: {jobs: text, ...}, answers: {key: id}}
  function load(input) {
    const errors = [], questions = [], notes = [], matches = [], answers = input.answers || {};
    const bad = (table, row, text) => errors.push({ table, row, text });
    const ask = q => { if (!(q.key in answers) && !questions.some(x => x.key === q.key)) questions.push(q); return answers[q.key]; };
    const sure = (table, row, text) => ask({ key: ['sure', table, row, text].join('|'), table, row, text, fits: [{ id: 'yes', name: 'Yes, that is right' }] }) === 'yes';
    let slash = false;

    const read = {};
    for (const [name, spec] of Object.entries(TABLES)) {
      const text = (input.tables[name] || '').trim();
      read[name] = [];
      if (!text) { if (!spec.optional) bad(name, null, 'This table is empty. It is needed.'); continue; }
      const { rows, open } = parse(input.tables[name]);
      if (open) { bad(name, null, 'A quotation mark is opened and never closed.'); continue; }
      const at = rows.findIndex(r => r.some(c => c.trim())), heads = rows[at].map(flat);
      const missing = spec.need.filter(h => !heads.includes(flat(h)));
      const twice = [...spec.need, ...spec.can].filter(h => heads.filter(x => x === flat(h)).length > 1);
      if (missing.length) { bad(name, at + 1, `Missing column: ${missing.join(', ')}. The first row must hold the headings.`); continue; }
      if (twice.length) { bad(name, at + 1, `This column is there twice: ${twice.join(', ')}.`); continue; }
      const extra = rows[at].filter(h => h.trim() && ![...spec.need, ...spec.can].some(k => flat(k) === flat(h)));
      if (extra.length) notes.push(`Not used from the ${name} table: ${extra.join(', ')}.${spec.can.length ? ` The extra columns it knows are ${spec.can.join(', ')}.` : ''}`);
      rows.slice(at + 1).forEach((r, i) => {
        if (!r.some(c => c.trim())) return;
        const n = at + 2 + i, rec = { row: n };
        if (r.length > heads.length && r.slice(heads.length).some(c => c.trim())) return bad(name, n, 'More cells than headings. A comma inside a cell needs quotation marks around the cell.');
        for (const h of [...spec.need, ...spec.can]) { const c = heads.indexOf(flat(h)); rec[h] = c < 0 ? '' : (r[c] || '').trim(); }
        read[name].push(rec);
      });
      if (!read[name].length && !spec.optional) bad(name, null, 'There are headings but no rows.');
      if (LIMIT[name] && read[name].length > LIMIT[name]) bad(name, null, `${read[name].length} rows. This page takes up to ${LIMIT[name]}. Leave out finished jobs.`);
    }
    if (errors.some(e => /takes up to/.test(e.text))) return { data: null, errors, questions, notes, matches, slash };

    const text = (table, r, h) => { if (!r[h]) bad(table, r.row, `${h} is blank.`); return r[h]; };
    const date = (table, r, h) => {
      const v = r[h].replace(/[ T]\d{1,2}:\d\d(:\d\d(\.\d+)?)?( ?[AP]M)?Z?$/i, '');
      if (!v) { bad(table, r.row, `${h} is blank.`); return null; }
      const full = n => n.length === 2 ? 2000 + +n : +n;
      let m, y, mo, d;
      if ((m = v.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/))) [y, mo, d] = [+m[1], +m[2], +m[3]];
      else if ((m = v.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4}|\d\d)$/))) {
        slash = true;
        if (!input.dates) { bad(table, r.row, `${h} "${v}" can be read two ways. Choose month first or day first above.`); return null; }
        [y, mo, d] = input.dates === 'mdy' ? [full(m[3]), +m[1], +m[2]] : [full(m[3]), +m[2], +m[1]];
      } else if ((m = v.match(/^([a-z]{3,9})\.? (\d{1,2}),? (\d{4})$/i)) || (m = v.match(/^(\d{1,2})[ -]([a-z]{3,9})\.?,?[ -](\d{4}|\d\d)$/i))) {
        const word = isNaN(m[1]) ? m[1] : m[2];
        [y, mo, d] = [full(m[3]), MONTHS.indexOf(word.slice(0, 3).toLowerCase()) + 1, +(isNaN(m[1]) ? m[2] : m[1])];
      } else { bad(table, r.row, `${h} "${v}" is not a date I can read. Write it like 2027-01-12.`); return null; }
      const t = new Date(Date.UTC(y, mo - 1, d));
      if (!mo || t.getUTCMonth() !== mo - 1 || t.getUTCDate() !== d) { bad(table, r.row, `${h} "${v}" is not a real date.`); return null; }
      if (Math.abs(t - new Date(input.today + 'T00:00Z')) > 3 * 366 * 86400000) { bad(table, r.row, `${h} "${v}" is more than three years from today. Check the year.`); return null; }
      return t.toISOString().slice(0, 10);
    };
    const number = (table, r, h, { whole = false, min = 0, max = 1e9, ...o } = {}) => {
      const v = r[h];
      if (!v && 'blank' in o) return o.blank; // some cells may stay empty
      if (!v) { bad(table, r.row, `${h} is blank.`); return null; }
      const clean = v.replace(/^\$ ?/, '');
      const ok = /^\d{1,3}(,\d{3})+(\.\d+)?$|^\d+(\.\d+)?$/.test(clean), n = +clean.replace(/,/g, '');
      if (!ok || n < min || n > max || (whole && n % 1)) { bad(table, r.row, `${h} "${v}" should be a ${whole ? 'whole ' : ''}number${min ? ` of ${min} or more` : ''}.`); return null; }
      return n;
    };
    const yes = v => /^(y|yes|x|true|1)$/i.test(v || '');
    const isWeekend = iso => [0, 6].includes(new Date(iso + 'T00:00Z').getUTCDay());

    // Finds the one thing a written name means, or asks. list: [{id, name, text}]
    const match = (table, r, h, list, tag) => {
      const raw = r[h];
      if (!raw) { bad(table, r.row, `${h} is blank.`); return null; }
      const exact = list.filter(x => x.name.toLowerCase() === raw.toLowerCase());
      const fits = exact.length ? exact : list.filter(x => fitsName(raw, x.text));
      if (!fits.length) { bad(table, r.row, `${h} "${raw}" fits nothing in the ${h.toLowerCase()}s table.`); return null; }
      let how = exact.length ? 'same' : 'rule', found = fits[0];
      if (fits.length > 1) {
        const id = ask({ key: [table, r.row, tag, h, raw].join('|'), table, row: r.row, text: `${h} "${raw}" (${tag}) fits more than one. Which is it?`, fits: fits.map(x => ({ id: x.id, name: x.name })) });
        found = fits.find(x => x.id === id);
        if (!found) return null;
        how = 'you';
      } else if (!exact.length && !wholeWords(raw, found.text)) {
        // Shortened: only a person can say that 'Carl' is Carlos. Asked once for each spelling.
        const id = ask({ key: ['short', h, raw.toLowerCase(), found.id].join('|'), table, row: r.row, text: `${h} "${raw}" looks short for "${found.name}". Is it?`, fits: [{ id: found.id, name: 'Yes, ' + found.name }, { id: 'no', name: 'No' }] });
        if (id === 'no') bad(table, r.row, `${h} "${raw}" is not in the ${h.toLowerCase()}s table. Add it there, or write its full name here.`);
        if (id !== found.id) return null;
        how = 'you';
      }
      matches.push({ table, row: r.row, raw, name: found.name, how });
      return found.id;
    };
    const unique = (table, list, name, h) => {
      const seen = new Map();
      for (const x of list) {
        const k = x[name].toLowerCase();
        if (k && seen.has(k)) bad(table, x.row, `${h} "${x[name]}" is already on row ${seen.get(k)}.`);
        else seen.set(k, x.row);
      }
    };
    // Without a list of suppliers or crews, every spelling is its own supplier or crew, unless a person says two are the same.
    const listFrom = (rows, h, prefix) => {
      const names = [...new Map(rows.map(r => r[h]).filter(Boolean).map(n => [n.toLowerCase(), n])).values()];
      const table = h === 'Crew' ? 'steps' : 'orders', kept = [], same = {}, row = n => rows.find(r => r[h] === n).row;
      for (const n of names.sort((a, b) => b.length - a.length || (a < b ? -1 : 1))) {
        const like = kept.filter(o => fitsName(n, o) || typo(n, o));
        const id = like.length ? ask({ key: ['same', h, n.toLowerCase()].join('|'), table, row: row(n), text: `${h} "${n}" looks like ${like.map(o => `"${o}"`).join(' and ')}. Is it the same?`,
          fits: [...like.map(o => ({ id: o, name: 'Yes, ' + o })), { id: 'no', name: 'No, a different ' + h.toLowerCase() }] }) : 'no';
        if (id && id !== 'no' && names.includes(id)) same[n.toLowerCase()] = same[id.toLowerCase()] || id; else kept.push(n);
      }
      for (const r of rows) { const o = same[r[h].toLowerCase()]; if (o) { matches.push({ table, row: r.row, raw: r[h], name: o, how: 'you' }); r[h] = o; } }
      return kept.map(n => ({ id: prefix + n.toLowerCase(), name: n, text: n }));
    };

    unique('jobs', read.jobs, 'Job', 'Job');
    const jobs = read.jobs.map(r => ({ id: 'job:' + r.Job.toLowerCase(), name: text('jobs', r, 'Job'), promised: date('jobs', r, 'Promised finish'),
      fee: number('jobs', r, 'Late fee per day', { blank: 0 }), address: r.Address, customer: r.Customer, ...(yes(r['Any order']) && { any: true }), ...(yes(r['No due date']) && { free: true }), row: r.row }));
    const jobList = read.jobs.filter(r => r.Job).map(r => ({ id: 'job:' + r.Job.toLowerCase(), name: r.Job, text: [r.Job, r.Address, r.Customer].join(' ') }));

    unique('suppliers', read.suppliers, 'Supplier', 'Supplier');
    unique('crews', read.crews, 'Crew', 'Crew');
    const suppliers = read.suppliers.length
      ? read.suppliers.map(r => ({ id: 'sup:' + r.Supplier.toLowerCase(), name: text('suppliers', r, 'Supplier'), sells: flat(r.Sells),
        lead: number('suppliers', r, 'Lead time', { whole: true, max: 400, blank: undefined }), price: number('suppliers', r, 'Price against usual', { min: 0.01, max: 100, blank: undefined }) }))
      : listFrom(read.orders, 'Supplier', 'sup:').map(({ id, name }) => ({ id, name }));
    // Days off: '2027-01-05 to 2027-01-09; 2027-01-20'.
    const offs = r => { const l = []; for (const p of r['Days off'].split(';').map(s => s.trim()).filter(Boolean)) { const [a, b = a] = p.split(/ +to +/i), ok = x => /^\d{4}-\d\d-\d\d$/.test(x) && !isNaN(Date.parse(x)); if (ok(a) && ok(b) && a <= b) l.push([a, b]); else bad('crews', r.row, `Days off "${p}" has to look like 2027-01-05 to 2027-01-09.`); } return l.length ? { off: l } : {}; };
    const crews = read.crews.length
      ? read.crews.map(r => ({ id: 'crew:' + r.Crew.toLowerCase(), name: text('crews', r, 'Crew'), standin: number('crews', r, 'Stand-in cost per day', { blank: undefined }), ...(yes(r['Several at once']) && { many: true }), ...(r['Days off'] && offs(r)) }))
      : listFrom(read.steps, 'Crew', 'crew:').map(({ id, name }) => ({ id, name }));
    const named = list => list.map(x => ({ ...x, text: x.name }));

    const steps = [], stepAt = {};
    for (const r of read.steps) {
      const job = match('steps', r, 'Job', jobList, 'step ' + r['Step no'] + ' ' + r.Step), no = number('steps', r, 'Step no', { whole: true });
      const crew = match('steps', r, 'Crew', named(crews), r.Job + ' ' + r['Step no']), start = date('steps', r, 'Start');
      const name = text('steps', r, 'Step'), days = number('steps', r, 'Workdays', { whole: true, min: 1, max: 400 });
      if (start && input.week !== 7 && isWeekend(start)) { bad('steps', r.row, `Start ${start} is on a weekend. This page plans Monday to Friday.`); continue; }
      const by = r['Due by'] ? date('steps', r, 'Due by') : ''; if (!job || no === null || !crew || !start || !name || !days) continue;
      const id = job + '/' + no;
      if (stepAt[id]) { bad('steps', r.row, `Step ${no} of this job is already on row ${stepAt[id].row}.`); continue; }
      const also = (r['Also there'] || '').split(';').map(s => s.trim()).filter(Boolean).map(n => { const c = crews.find(c => c.name.toLowerCase() === n.toLowerCase()); if (!c) bad('steps', r.row, `Also there: "${n}" is nobody in these tables.`); return c?.id; }).filter(c => c && c !== crew);
      steps.push(stepAt[id] = { id, no, name, job, crew, start, days, ...(also.length && { with: also }), ...(yes(r['Fixed day']) && { on: true }), ...(by && { by }), ...(r.Note && { note: r.Note.slice(0, 200) }), row: r.row });
    }
    // 'Waits for' names steps of other jobs, with ; between them: 'Load the truck', or 'Moving day / 2' when a name is used twice.
    // A job's name alone means the whole job. Names may hold a ; themselves, so the longest piece that fits is taken.
    const named1 = raw => {
      const v = raw.toLowerCase().replace(/\s+/g, ' ').trim(), m = v.match(/^(.*\S)\s*\/\s*(\d+)$/), at = m && stepAt['job:' + m[1] + '/' + +m[2]];
      if (at) return [at];
      const by = steps.filter(s => s.name.toLowerCase() === v), mine = steps.filter(s => s.job === 'job:' + v).sort((a, b) => a.no - b.no);
      if (!by.length && mine.length > 1 && jobs.find(j => j.id === mine[0].job)?.any) return Object.assign(mine, { whole: true });
      return [...new Set([...by, ...mine.slice(-1)])];
    };
    const stepsRead = !errors.some(e => e.table === 'steps') && !questions.some(q => q.table === 'steps');
    for (const r of stepsRead ? read.steps : []) {
      const s = steps.find(x => x.row === r.row), parts = r['Waits for'].split(';'), after = [];
      for (let i = 0; s && i < parts.length; i++) {
        if (!parts[i].trim()) continue;
        let j = parts.length, fits = [];
        while (j > i && !(fits = named1(parts.slice(i, j).join(';'))).length) j--;
        if (!fits.length) { bad('steps', r.row, `Waits for "${parts[i].trim()}" fits no step in this table.`); continue; }
        if (fits.length > 1 && !fits.whole) { bad('steps', r.row, `Waits for "${parts.slice(i, j).join(';').trim()}" fits more than one step. Write the job and the step number, such as "${jobs.find(x => x.id === fits[0].job).name} / ${fits[0].no}".`); i = j - 1; continue; }
        for (const f of fits) if (!after.includes(f.id)) after.push(f.id);
        i = j - 1;
      }
      if (after.length) s.after = after;
    }
    const orders = [], lines = {};
    for (const r of read.orders) {
      const k = r.Order.toLowerCase(), first = lines[k];
      if (!k || !first) { lines[k] = { ...r, n: 1 }; continue; }
      if (first.Supplier.toLowerCase() !== r.Supplier.toLowerCase() || ['Item', 'Job', 'Step no', 'Due'].every(h => first[h] === r[h])) bad('orders', r.row, `Order "${r.Order}" is already on row ${first.row}.`);
      else r.Order += ', line ' + ++first.n;
    }
    const split = Object.values(lines).filter(l => l.n > 1).map(l => l.Order);
    if (split.length) notes.push(`${split.join(', ')}: on more than one row. Each row is treated as its own delivery.`);
    for (const r of read.orders) {
      const id = text('orders', r, 'Order'), supplier = match('orders', r, 'Supplier', named(suppliers), r.Order), job = match('orders', r, 'Job', jobList, r.Order);
      const no = number('orders', r, 'Step no', { whole: true }), due = date('orders', r, 'Due'), cost = r.Cost ? number('orders', r, 'Cost') : undefined;
      if (job && no !== null && !stepAt[job + '/' + no] && !errors.some(e => e.table === 'steps') && !questions.some(q => q.table === 'steps')) bad('orders', r.row, `There is no step ${no} on ${jobs.find(j => j.id === job).name}.`);
      orders.push({ id, name: r.Item || 'Order ' + id, supplier, step: job + '/' + no, due, cost, row: r.row });
    }

    // When the only trouble is dates that clash, draft holds the plan as written, so that the dates can be moved.
    let draft = null;
    // With no problem entered nothing may move, so a plan that already clashes with itself is listed, not mapped.
    if (!errors.length && !questions.length) {
      const map = root.createMap({ today: input.today, week: input.week, things: { supplier: suppliers, order: orders, step: steps, crew: crews, job: jobs } });
      // Steps that wait for each other, in the same job or through others, can never start.
      draft = map.data;
      const T0 = map.thing, prior = id => { const l = map.stepsOf[T0[id].job].slice().sort((a, b) => T0[a].no - T0[b].no), i = l.indexOf(id); return [...(i && !T0[T0[id].job].any ? [l[i - 1]] : []), ...(T0[id].after || [])]; };
      const state = {}, looped = new Set(), visit = (id, path) => {
        if (state[id] === 2) return;
        if (state[id] === 1) { const ring = path.slice(path.indexOf(id)); ring.forEach(x => looped.add(x)); bad('steps', T0[id].row, ring.length === 1 ? `${T0[id].name} at ${T0[T0[id].job].name} waits for itself.` : `These wait for each other, so none can start: ${ring.map(x => `${T0[x].name} at ${T0[T0[x].job].name}`).join(', ')}.`); return; }
        state[id] = 1; for (const w of prior(id)) visit(w, [...path, id]); state[id] = 2;
      };
      for (const s of steps) visit(s.id, []);
      const T = map.thing, say = id => `${T[id].name} at ${T[T[id].job].name}`, end = id => map.planEnd[id], last = id => map.toDate(end(id) - 1);
      // What started already is a fact, so two started steps may overlap. Anything later has to wait for the longest one.
      const clash = (l, say2) => { for (let i = 1, top = l[0]; i < l.length; i++) { if (map.planned[l[i]] < end(top) && !(map.locked[l[i]] && map.locked[top])) say2(l[i], top); if (end(l[i]) > end(top)) top = l[i]; } };
      for (const j of jobs) {
        const l = map.stepsOf[j.id];
        if (!l) { bad('jobs', j.row, `${j.name} has no steps.`); continue; }
        const inOrder = l.slice().sort((a, b) => T[a].no - T[b].no);
        const far = (a, b) => (Date.parse(a) - Date.parse(b)) / 86400000, done = map.toDate(Math.max(...l.map(end)) - 1);
        if (!j.any) for (let i = 1; i < l.length; i++) if (far(T[l[i]].start, last(l[i - 1])) > 90) sure('steps', T[l[i]].row, `${say(l[i])} starts ${T[l[i]].start}, more than three months after the step before it ends (${last(l[i - 1])}). Is that right?`);
        if (Math.abs(far(j.promised, done)) > 90) sure('jobs', j.row, `${j.name} is promised for ${j.promised}, but its last step ends ${done}. Is that right?`);
        if (far(input.today, done) > 30) sure('jobs', j.row, `${j.name} ended ${done}, over a month ago. Finished jobs can be left out. Keep it?`);
        if (!j.any) clash(inOrder, (a, b) => bad('steps', T[a].row, `${say(a)} starts ${T[a].start}, before step ${T[b].no} is done on ${last(b)}. Steps of a job run one after another.`));
      }
      for (const [c, l] of Object.entries(map.lineUp)) if (!T[c].many) clash(l, (a, b) => bad('steps', T[a].row, `${T[c].name} is booked twice: ${say(a)} starts ${T[a].start}, and ${say(b)} runs to ${last(b)}. If these are two teams, give them two names.`));
      for (const s of steps) for (const w of s.after || []) if (!looped.has(s.id) && map.planned[s.id] < end(w) && !(map.locked[s.id] && map.locked[w])) bad('steps', s.row, `${say(s.id)} waits for ${say(w)}, which ends ${last(w)}. It starts ${s.start}, and that is too early.`);
      for (const o of orders) {
        if (map.locked[o.step]) { if (o.due >= input.today) bad('orders', o.row, `${o.id} is due ${o.due}, but its step started ${T[o.step].start}. Correct the start or the due date, or leave the order out if it has arrived.`); continue; }
        if (map.due[o.id] >= map.planned[o.step]) bad('orders', o.row, `${o.id} is due ${o.due}, but its step starts ${T[o.step].start}. It has to land at least a day before.`);
        else if ((Date.parse(T[o.step].start) - Date.parse(o.due)) / 86400000 > 180) sure('orders', o.row, `${o.id} is due ${o.due}, over six months before its step starts (${T[o.step].start}). Is that right?`);
        else if (o.due < input.today) notes.push(`Order ${o.id} was due ${o.due}. The map takes it as delivered. If it is not here, pick it as the late order.`);
      }
      const gone = steps.filter(s => map.locked[s.id]).length;
      if (gone) notes.push(`${gone} step${gone === 1 ? '' : 's'} started before today. Their start stays. If their crew goes away, what is left of them waits until it is back.`);
      if (!orders.length) notes.push('No open orders. The map can only show what happens when a crew is away.');
      for (const j of jobs) if (map.stepsOf[j.id]) { const l = map.stepsOf[j.id], e = Math.max(...l.map(end)) - 1; if (e > map.toDay(j.promised)) notes.push(`${j.name} is planned to finish ${map.toDate(e)}, already after its promised date.`); }
      if (orders.length && !orders.some(o => Number.isFinite(o.cost)) || !read.suppliers.length) notes.push('No prices for buying elsewhere. Add the suppliers table and order costs to see those fixes.');
      if (!read.crews.length) notes.push('No prices for stand-in crews. Add the crews table to see those fixes.');
      if (!errors.length && !questions.length) return { data: map.data, errors, questions, notes, matches, slash };
    }
    return { data: null, draft, errors, questions, notes, matches, slash };
  }

  // The other way round: the same tables, from the schedule on the page. Steps are numbered in the order they happen.
  function toTables(things) {
    const cell = v => { v = v === undefined || v === null ? '' : String(v); return /[",;\t\n]/.test(v) || v !== v.trim() ? '"' + v.replace(/"/g, '""') + '"' : v; };
    const csv = (k, rows) => [[...TABLES[k].need, ...TABLES[k].can], ...rows].map(r => r.map(cell).join(',')).join('\n') + '\n';
    const name = k => Object.fromEntries(things[k].map(x => [x.id, x.name])), job = name('job'), crew = name('crew'), sup = name('supplier'), no = {}, steps = [];
    for (const j of things.job) things.step.filter(s => s.job === j.id).sort((a, b) => (a.start < b.start ? -1 : a.start > b.start ? 1 : 0)).forEach((s, i) => { no[s.id] = [j.name, i + 1]; steps.push([j.name, i + 1, s.name, crew[s.crew], s.start, s.days, s.after, (s.with || []).map(c => crew[c]).join('; '), s.on ? 'yes' : '', s.by || '', s.note || '']); });
    for (const r of steps) r[6] = (r[6] || []).filter(w => no[w]).map(w => no[w].join(' / ')).join('; ');
    return {
      jobs: csv('jobs', things.job.map(j => [j.name, j.promised, j.fee || '', j.address, j.customer, j.any ? 'yes' : '', j.free ? 'yes' : ''])), steps: csv('steps', steps),
      orders: things.order.length ? csv('orders', things.order.map(o => [o.id, sup[o.supplier], ...(no[o.step] || ['', '']), o.due, o.name, o.cost])) : '',
      suppliers: things.supplier.length ? csv('suppliers', things.supplier.map(s => [s.name, s.sells, s.lead, s.price])) : '',
      crews: things.crew.length ? csv('crews', things.crew.map(c => [c.name, c.standin, c.many ? 'yes' : '', (c.off || []).map(o => o[0] === o[1] ? o[0] : o.join(' to ')).join('; ')])) : '',
    };
  }

  Object.assign(root, { toTables, loadTables: load, kindOf, TABLES, planParse: { parse, typo } });
  if (typeof module !== 'undefined') module.exports = { load, toTables, kindOf, parse, sameWord, typo, TABLES };
})(typeof globalThis !== 'undefined' ? globalThis : this);
