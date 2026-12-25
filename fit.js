// Does a text agree with the plan? For each line that names a task and gives a date: is that a date of the task?
//   planFit(things, text, {today, week, dates, end})   gives [{line, text, step, said: date in the line, plan: date in the plan}]
// Fixed rules. It says what the line gives and what the plan says, and never which of the two is right.
(function (root) {
  'use strict';
  const flat = s => String(s ?? '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[’']s\b/g, '').replace(/[^\p{L}\p{N}.]+/gu, ' ').replace(/\.(?!\d)/g, ' ').trim();
  const DULL = new Set('the a an of to and or for in on at by with from is are be begin begins start starts started do get make have has our my your we i it this that all new day days week part final'.split(' '));
  const stem = w => w.length > 4 && !/\d/.test(w) ? w.replace(/(ing|ed|es|s)$/, '') : w, keys = s => [...new Set(flat(s).split(' ').filter(w => w && !DULL.has(w)).map(stem))];
  const OLD = /\b(was|were|instead of|originally|previously|moved from|not|no longer|formerly|old date|used to be|rather than)\b/i;
  function planFit(things, text, o) {
    const { spanOf, DATE } = root.planTests, out = [], any = new RegExp(`(?<![\\p{L}\\p{N}])(?:${DATE.split('|today|')[0]})(?![\\p{L}\\p{N}])`, 'giu'), open = things.step.filter(s => !s.done), job = Object.fromEntries(things.job.map(j => [j.id, j]));
    // "Code Freeze (18:00 PST)" and "Blog freeze - open the PRs" are also written as "Code Freeze" and "Blog freeze".
    const head = n => { const h = String(n).split(/\s*\(|\s+[-–—]\s+/)[0]; return keys(h).join('').length > 5 ? h : n; };
    const tasks = open.map(s => ({ s, k: keys(head(s.name)), from: o.start?.(s.id) || s.start, end: o.end?.(s.id) || s.start })).filter(t => t.k.length > 1 || t.k[0]?.length > 3);
    text.replace(/\r\n?/g, '\n').split('\n').slice(0, 5000).forEach((raw, i) => {
      const line = raw.replace(/!?\[([^\]]*)\](?:\([^)]*\)|\[[^\]]*\])/g, '$1').replace(/\*\*|__|`/g, ' ').replace(/\bhttps?:\S+/g, ' '); if (line.length > 400 || OLD.test(line)) return;
      // 1.24 on its own is a version or an amount far more often than January 24.
      const days = new Set(); for (const m of line.matchAll(any)) if (!/^\d+\.\d+$/.test(m[0])) for (const d of spanOf(m[0], o) || []) days.add(d); if (!days.size) return; const l = [...days].sort(), whole = spanOf(line.trim().slice(0, 118), o); if (whole?.length === 2) { l[0] = whole[0]; l.push(whole[1]); l.sort(); }
      const words = new Set(keys(line)), hit = tasks.filter(t => t.k.every(k => words.has(k))); 
      if (!hit.length) { // Only a goal is named: "The fair is on Jan 24". Checked when the line says little else.
        const g = things.job.filter(j => !j.free && j.promised).map(j => ({ j, k: keys(j.name) })).filter(g => g.k.length && g.k.every(k => words.has(k))).sort((a, b) => b.k.length - a.k.length)[0]; if (!g || l.includes(g.j.promised)) return;
        const left = flat(line.replace(any, ' ')).split(' ').filter(w => w && !DULL.has(w) && !/^\d/.test(w) && !/^(sun|mon|tue|wed|thu|fri|sat)/.test(w) && !g.k.includes(stem(w)) && !/^(due|deadline|ready|done|see|you|there|hi|everyone|now)$/.test(w));
        if (left.length < 3) out.push({ line: i + 1, text: raw.trim(), job: g.j.id, said: l[0], plan: g.j.promised, till: g.j.promised }); return;
      }
      const top = Math.max(...hit.map(t => t.k.length)), best = hit.filter(t => t.k.length === top);
      // A date of any task the line names is fine, and so is the due date of its goal.
      const fine = d => hit.some(t => d >= t.from && d <= t.end || d === t.s.start || d === t.s.by || d === job[t.s.job]?.promised); if (l.some(fine)) return;
      const where = best.length === 1 ? best[0] : best.filter(t => keys(job[t.s.job]?.name || '').some(k => words.has(k) && !t.k.includes(k)))[0]; if (!where) return;
      out.push({ line: i + 1, text: raw.trim(), step: where.s.id, said: l[0], plan: where.from, till: where.end });
    });
    return out;
  }
  root.planFit = planFit; if (typeof module !== 'undefined') module.exports = { planFit };
})(typeof globalThis !== 'undefined' ? globalThis : this);
