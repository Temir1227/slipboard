// The 3D map: suppliers, machines and jobs as solids on a floor, joined by lifted lines. Plain canvas, no library.
// give(scene) hands it what to show: {nodes: [{id, kind, name, note, tone, size}], links: [{from, to, tone}], items: [{id, from, to, tone, name}], sel, focus}
function createStage(onPick, onHover) {
  const cv = document.createElement('canvas'), front = cv.getContext('2d', { alpha: false }), back = document.createElement('canvas').getContext('2d', { alpha: false }), still = matchMedia('(prefers-reduced-motion:reduce)');
  const TONE = { calm: [172, 190, 210], good: [95, 224, 168], warn: [245, 185, 66], bad: [255, 66, 84] }, home = () => W && W < H * 1.05 ? { yaw: -.34, pitch: 1, zoom: 1.1, x: 0, y: 0 } : { yaw: -.4, pitch: .7, zoom: 1, x: 0, y: 0 };
  const rgba = (t, a, k = 1) => { const c = TONE[t]; return `rgba(${c.map(v => Math.round(Math.min(255, v * k))).join()},${a})`; };
  let born = -1e9, wave = '', P = { l: 0, r: 0, t: 0, b: 0 }, now = 0;
  // cam is what you see. goal is where it is heading: wheel, keys and buttons move the goal, and the view glides there. A finger or mouse moves both at once.
  let goal = cam_(), goalFit = null, spin = null, held = false, base = false, pulses = [], tags = [], shown = new Set();
  function cam_() { return { yaw: -.4, pitch: .7, zoom: 1, x: 0, y: 0 }; }
  let S = { nodes: [], links: [], items: [], heads: [] }, at = {}, W = 0, H = 0, g = front, cam = cam_(), set = false, fit = { s: 1, x: 0, y: 0 }, grown = {}, hits = [], hover = '', last = 0, live = false, dirty = true, box = { x: 1, z: 1 };

  // Three rows from left to right. A long list folds into more rows behind it.
  function lay() {
    at = {}; let x = 0; const heads = [], most = Math.max(...['supplier', 'crew', 'job'].map(k => Math.min(14, S.nodes.filter(n => n.kind === k).length)), 1), deep = Math.max(6, most) * 50;
    for (const kind of ['supplier', 'crew', 'job']) {
      const l = S.nodes.filter(n => n.kind === kind), rows = Math.max(1, Math.ceil(l.length / 14)), per = Math.ceil(l.length / rows) || 1, x0 = x;
      l.forEach((n, i) => { const r = Math.floor(i / per), c = i % per, cnt = Math.min(per, l.length - r * per); at[n.id] = { x: x + r * 58, z: ((c + .5) / cnt - .5) * deep }; });
      x += (rows - 1) * 58; heads.push({ kind, x: (x0 + x) / 2, z: deep / 2 + 42 }); x += 270;
    }
    x -= 270; for (const id in at) at[id].x -= x / 2; heads.forEach(h => h.x -= x / 2); S.heads = heads.map(h => ({ ...h, text: S.names[h.kind][0], sub: S.names[h.kind][1] })); box = { x: x / 2 + 30, z: deep / 2 + 36 }; aim();
  }
  let turned = {};
  function raw(x, y, z, c = cam) {
    if (c.yaw !== turned.yaw || c.pitch !== turned.pitch) turned = { yaw: c.yaw, pitch: c.pitch, cy: Math.cos(c.yaw), sy: Math.sin(c.yaw), cp: Math.cos(c.pitch), sp: Math.sin(c.pitch) };
    const { cy, sy, cp, sp } = turned, X = x * cy - z * sy, Z = x * sy + z * cy, Y = y * cp - Z * sp, D = y * sp + Z * cp, k = 1100 / (1100 - D);
    return [X * k, -Y * k, k, D];
  }
  const put = (x, y, z) => { const p = raw(x, y, z); return [p[0] * fit.s * cam.zoom + fit.x + cam.x, p[1] * fit.s * cam.zoom + fit.y + cam.y, p[2] * fit.s * cam.zoom, p[3]]; };
  // The size and the middle are set once, for the view you start with. They stay put while you turn, so nothing swells or slides away.
  function aim(glide) {
    if (!W) return; let a = 1e9, b = -1e9, c = 1e9, d = -1e9; const h0 = home();
    for (const x of [-box.x, box.x]) for (const z of [-box.z, box.z]) for (const y of [0, 90]) { const p = raw(x, y, z, h0); a = Math.min(a, p[0]); b = Math.max(b, p[0]); c = Math.min(c, p[1]); d = Math.max(d, p[1]); }
    const w = Math.max(120, W - P.l - P.r), h = Math.max(120, H - P.t - P.b), s = Math.min((w - 24) / (b - a), (h - 50) / (d - c));
    goalFit = { s, x: P.l + w / 2 - (a + b) / 2 * s * h0.zoom, y: P.t + h / 2 - (c + d) / 2 * s * h0.zoom }; if (!glide || still.matches) fit = { ...goalFit }; dirty = true;
  }
  const curve = (a, b) => { const lift = 34 + Math.hypot(a.x - b.x, a.z - b.z) * .16; return t => { const u = 1 - t; return [a.x * u + b.x * t, a.h * u + b.h * t + lift * 4 * t * u * .75, a.z * u + b.z * t]; }; };
  function poly(pts, fill, stroke) { g.beginPath(); pts.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.closePath(); g.fillStyle = fill; g.fill(); if (stroke) { g.strokeStyle = stroke; g.stroke(); } }
  // A new problem spreads over the map from where it starts: supplier, then machine, then job after job.
  const starts = n => { if (still.matches) return -1e9; const from = S.nodes.some(m => m.kind === 'supplier' && m.tone === 'bad') ? 0 : 700; return born + ({ supplier: 0, crew: 700, job: 1400 }[n.kind] - from) + (n.kind === 'supplier' ? 0 : (order[n.id] || 0) * 70); };
  const toneOf = n => n.tone === 'calm' || now >= starts(n) ? n.tone : 'calm';
  let order = {};
  function solid(n0, p, h, dim) { const n = { ...n0, tone: toneOf(n0) };
    const sides = n.kind === 'supplier' ? 6 : n.kind === 'crew' ? 4 : 8, r = n.kind === 'crew' ? 25 : n.kind === 'supplier' ? 21 : 17, low = [], top = [];
    for (let i = 0; i < sides; i++) { const a = i / sides * 6.2832 + (sides === 4 ? .7854 : 0), x = p.x + Math.cos(a) * r, z = p.z + Math.sin(a) * r; low.push(put(x, 0, z)); top.push(put(x, h, z)); }
    g.lineWidth = 1; const a = dim ? .35 : 1;
    for (let i = 0; i < sides; i++) { const j = (i + 1) % sides, q = [low[i], low[j], top[j], top[i]], area = (q[1][0] - q[0][0]) * (q[2][1] - q[0][1]) - (q[1][1] - q[0][1]) * (q[2][0] - q[0][0]); if (area < 0) continue; const k = .2 + .3 * (i / sides); poly(q, '#050607'); poly(q, rgba(n.tone, a * .75, k + .15), rgba(n.tone, a * .5)); }
    poly(top, '#0a0c0e'); poly(top, rgba(n.tone, a * (n.tone === 'calm' ? .3 : .9)), rgba(n.tone, a));
    const all = [...low, ...top], xs = all.map(q => q[0]), ys = all.map(q => q[1]); hits.push({ id: n.id, a: Math.min(...xs), b: Math.max(...xs), c: Math.min(...ys), d: Math.max(...ys), depth: low[0][3] });
  }
  function ring(p, tone, t, big) { g.beginPath(); for (let i = 0; i <= 32; i++) { const a = i / 32 * 6.2832, r = big, q = put(p.x + Math.cos(a) * r, 0, p.z + Math.sin(a) * r); i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1]); } g.lineWidth = 2; g.strokeStyle = rgba(tone, .95); g.stroke(); }
  const widths = new Map(), wide_ = x => { const k = g.font + x; if (!widths.has(k)) { if (widths.size > 2000) widths.clear(); widths.set(k, g.measureText(x).width); } return widths.get(k); };
  function paint(t, quick) {
    g.setTransform(g.canvas.width / W, 0, 0, g.canvas.height / H, 0, 0); g.fillStyle = '#000'; g.fillRect(0, 0, W, H); hits = []; pulses = []; let moving = false; now = t;
    const mid = put(0, 0, 0), glow = g.createRadialGradient(mid[0], mid[1], 0, mid[0], mid[1], Math.max(W, H) * .6); glow.addColorStop(0, 'rgba(70,86,108,.26)'); glow.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = glow; g.fillRect(0, 0, W, H);
    // The floor: a field of dots that fades with distance from the middle.
    // Dots of one brightness are drawn in one go. That is much faster than one at a time.
    const lots = Array.from({ length: 8 }, () => new Path2D());
    for (let i = -Math.ceil(box.x / 26) - 5, k = 0; i * 26 < box.x + 130; i++, k++) for (let z = -box.z - 110 + (k % 2) * 15; z < box.z + 110; z += 30) { const x = i * 26, f = 1 - Math.hypot(x / (box.x + 150), z / (box.z + 130)); if (f <= .02) continue; const q = put(x, 0, z), r = Math.max(.6, 1.5 * q[2]); lots[Math.min(7, Math.floor(f * 8))].rect(q[0] - r / 2, q[1] - r / 2, r, r); }
    lots.forEach((l, i) => { g.fillStyle = `rgba(190,205,222,${((i + .5) / 8 * .55).toFixed(2)})`; g.fill(l); });
    // Thin rings on the floor, like the rings of an iris, with small marks on the outer one.
    const wide = Math.hypot(box.x, box.z);
    [.34, .66, 1.04].forEach((k, i) => { g.beginPath(); for (let j = 0; j <= 96; j++) { const a = j / 96 * 6.2832, q = put(Math.cos(a) * wide * k, 0, Math.sin(a) * wide * k); j ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1]); } g.lineWidth = 1; g.strokeStyle = `rgba(200,215,232,${[.16, .16, .3][i]})`; g.stroke(); });
    g.beginPath(); for (let j = 0; j < 72; j++) { const a = j / 72 * 6.2832, r = wide * 1.04, e = j % 6 ? 7 : 18, q = put(Math.cos(a) * r, 0, Math.sin(a) * r), u = put(Math.cos(a) * (r + e), 0, Math.sin(a) * (r + e)); g.moveTo(q[0], q[1]); g.lineTo(u[0], u[1]); } g.stroke();
    const near = S.sel && at[S.sel] ? new Set([S.sel, ...S.links.filter(l => l.from === S.sel || l.to === S.sel).flatMap(l => [l.from, l.to])]) : null, focus = S.focus?.size ? S.focus : null;
    for (const n of S.nodes) { const w = 8 + (n.kind === 'job' && toneOf(n) !== n.tone ? 4 : n.size), c = grown[n.id] ?? 8, d = w - c; if (Math.abs(d) > .3 && !still.matches) { grown[n.id] = c + d * .14; moving = true; } else grown[n.id] = w; }
    const end = id => ({ ...at[id], h: grown[id] }), rank = { calm: 0, good: 0, warn: 1, bad: 2 };
    const ways = {};
    for (const l of [...S.links].sort((a, b) => rank[a.tone] - rank[b.tone])) {
      if (!at[l.from] || !at[l.to]) continue; const f = curve(end(l.from), end(l.to)), age = l.tone === 'calm' ? 1 : (t - (S.by[l.from] ? starts(S.by[l.from]) : -1e9)) / 650, hot = l.tone !== 'calm' && age > 0, on = focus ? focus.has(l.from) && focus.has(l.to) : near ? l.from === S.sel || l.to === S.sel : hot, pts = []; ways[l.from + '|' + l.to] = f;
      for (let i = 0; i <= 14; i++) pts.push(put(...f(i / 14)));
      const upto = hot ? pts.slice(0, Math.max(2, Math.ceil(Math.min(1, age) * 15))) : pts, tint = hot ? l.tone : 'calm'; if (hot && age < 1) moving = true;
      const line = (w, a) => { g.beginPath(); upto.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.lineWidth = w; g.strokeStyle = rgba(tint, a); g.stroke(); };
      if (on) { line(7, .13); line(1.8, .9); } else line(1, hot ? .3 : near || focus || S.hot ? .08 : .22);
      if (on && hot && age > 1 && !still.matches) pulses.push([f, (l.from.length * 7 + l.to.length * 3) % 10 / 10]);
    }
    for (const n of [...S.nodes].sort((a, b) => put(at[a.id].x, 0, at[a.id].z)[3] - put(at[b.id].x, 0, at[b.id].z)[3])) {
      const p = at[n.id], h = grown[n.id], pick = n.id === S.sel, lit = focus?.has(n.id);
      if (pick || lit) { ring(p, toneOf(n), t, 32); const q = put(p.x, 0, p.z), u = put(p.x, 150, p.z), beam = g.createLinearGradient(0, q[1], 0, u[1]); beam.addColorStop(0, rgba(n.tone, .34)); beam.addColorStop(1, rgba(n.tone, 0)); g.fillStyle = beam; g.fillRect(q[0] - 9 * q[2], u[1], 18 * q[2], q[1] - u[1]); }
      solid(n, p, h, focus ? !lit : near ? !near.has(n.id) : false);
    }
    const seen = {};
    for (const o of S.items) { const f = ways[o.from + '|' + o.to]; if (!f) continue; const key = o.from + '|' + o.to, i = seen[key] = (seen[key] || 0) + 1, q = put(...f(Math.min(.88, .2 + i * .13))), r = (o.id === S.sel || o.tone === 'bad' ? 7.5 : 3.4) * Math.max(.75, Math.min(1.3, q[2])); g.save(); g.translate(q[0], q[1]); g.rotate(.7854); g.fillStyle = o.tone === 'bad' ? rgba('bad', 1) : '#0b0d10'; g.strokeStyle = rgba(o.tone, 1); g.lineWidth = o.id === S.sel ? 3 : 1.4; g.fillRect(-r, -r, 2 * r, 2 * r); g.strokeRect(-r, -r, 2 * r, 2 * r); g.restore(); hits.push({ id: o.id, a: q[0] - r, b: q[0] + r, c: q[1] - r, d: q[1] + r, depth: 1e4 }); }
    // Names, the important ones first. A name that would cover another one is left out until you point at it.
    const used = [], small = W < 560, info = id => S.nodes.find(n => n.id === id) || S.items.find(n => n.id === id), weight = n => (n.id === hover ? 9 : 0) + (n.id === S.sel ? 8 : 0) + (focus?.has(n.id) ? 6 : 0) + rank[n.tone] * 2 + (n.kind === 'crew' ? 1 : 0);
    g.textAlign = 'center'; g.textBaseline = 'middle';
    const off = (x, y) => x < -30 || x > W + 30 || y < -10 || y > H + 20; // out of sight, so its name is too
    const hidden = r => (S.cover || []).some(u => r[0] < u[2] && r[2] > u[0] && r[1] < u[3] && r[3] > u[1]);
    for (const h of S.heads) { const q = put(h.x, 0, h.z); if (off(q[0], q[1]) || hidden([q[0] - 40, q[1] - 8, q[0] + 40, q[1] + 22])) continue; g.font = `600 ${small ? 13 : 15}px Oxanium,sans-serif`; const w = wide_(h.text), x = Math.max(w / 2 + 8, Math.min(W - w / 2 - 8, q[0])), y = Math.min(H - 30, q[1]); g.fillStyle = '#fff'; g.fillText(h.text, x, y); g.font = '12px "Inter Variable",sans-serif'; const v = wide_(h.sub), m = Math.max(w, v); g.fillStyle = '#8d96a3'; g.fillText(h.sub, Math.max(v / 2 + 8, Math.min(W - v / 2 - 8, x)), y + 16); used.push([x - m / 2 - 4, y - 10, x + m / 2 + 4, y + 24]); }
    // While the map turns, the same names stay on. They are chosen again when it stops, so they don't flicker.
    const keep = quick && shown.size ? shown : null, next = new Set();
    let left = keep ? 99 : W > 900 ? 44 : S.hot ? small ? 4 : 8 : small ? 5 : 16; const mid_ = put(0, 0, 0)[0], [p0, p1] = [put(0, 0, -20), put(0, 0, 20)], upright = Math.abs(p1[1] - p0[1]) * 1.5 > Math.abs(p1[0] - p0[0]), roomy = W - (S.pad?.l || 0) - (S.pad?.r || 0) > 640;
    for (const n of [...S.nodes, ...S.items.filter(o => o.id === hover || o.id === S.sel || o.tone === 'bad')].sort((a, b) => weight(b) - weight(a))) {
      if (keep && !keep.has(n.id)) continue; const b = hits.find(h => h.id === n.id); if (!b || off((b.a + b.b) / 2, (b.c + b.d) / 2)) continue; const full = n.id === hover || n.id === S.sel, tn = n.kind ? toneOf(n) : n.tone; if (!full && (left <= 0 || !roomy && S.hot && tn === 'calm' && !near?.has(n.id))) continue; const short = full ? n.name : n.name.replace(/^[A-Z]{1,4}-?\d+\s+/, '').replace(/ \([A-Z]+-?\d+\)$/, ''), max = small && !full ? 16 : 30, name = short.length > max ? short.slice(0, max - 1).trim() + '…' : short, note = full || n.tone !== 'calm' ? n.note : ''; g.font = '600 12px "Inter Variable",sans-serif'; const w1 = wide_(name); g.font = '12px "Inter Variable",sans-serif'; const w2 = note ? wide_(note) : 0, cx = (b.a + b.b) / 2;
      // On a wide screen names stand beside the shape, on one line, so a long column still reads.
      const out = W > 900 && upright && n.kind ? n.kind === 'crew' ? 1 : Math.sign(cx - mid_) : 0, edge = W - (S.pad?.edge || 3), long = w1 + (note ? w2 + 8 : 0) + 12, bare = out > 0 && b.b + 6 + long > edge, one = bare ? w1 + 12 : long, ox = out > 0 ? b.b + 6 + one / 2 : b.a - 6 - one / 2, side = out && ox + one / 2 < edge && ox - one / 2 > 3;
      const w = side ? one : Math.max(w1, w2) + 12, h = note && !side ? 33 : 19, x = side ? ox : Math.max(w / 2 + 3, Math.min(W - w / 2 - 3, cx)), y = side ? Math.max(12, (b.c + b.d) / 2) : Math.max(h / 2 + 3, b.c - h / 2 - 4), r = [x - w / 2, y - h / 2, x + w / 2, y + h / 2];
      if (hidden(r)) { if (keep) next.add(n.id); continue; }
      if ((!keep || W > 900) && n.id !== hover && used.some(u => r[0] < u[2] && r[2] > u[0] && r[1] < u[3] && r[3] > u[1])) { if (keep) next.add(n.id); continue; } used.push(r); left--; next.add(n.id);
      const quiet = !full && n.tone === 'calm'; g.fillStyle = `rgba(0,0,0,${quiet ? .5 : .78})`; g.beginPath(); g.roundRect(r[0], r[1], w, h, 3); g.fill(); if (full) { g.strokeStyle = rgba(n.tone, .9); g.lineWidth = 1; g.stroke(); }
      g.font = '600 12px "Inter Variable",sans-serif'; g.fillStyle = quiet ? '#aab2bd' : '#fff'; g.fillText(name, side ? x - w / 2 + 6 + w1 / 2 : x, note && !side ? y - 7 : y + .5); if (note && !(side && bare)) { g.font = '12px "Inter Variable",sans-serif'; g.fillStyle = n.tone === 'calm' ? '#aab2bd' : rgba(n.tone, 1, 1.12); g.fillText(note, side ? x + w / 2 - 6 - w2 / 2 : x, side ? y + .5 : y + 8); }
    }
    if (!keep) shown = next; tags = used;
    return moving || t - born < 3200;
  }
  // Small lights run along the lines. They go on top of a finished picture, so a map at rest is not drawn again each time.
  function lights(t) { g.fillStyle = '#fff'; for (const [f, at0] of pulses) { const k = (t / 1900 + at0) % 1; for (let j = 0; j < 5; j++) { const q = put(...f(Math.max(0, k - j * .018))); if (tags.some(u => q[0] > u[0] && q[0] < u[2] && q[1] > u[1] && q[1] < u[3])) continue; g.globalAlpha = .95 - j * .19; g.beginPath(); g.arc(q[0], q[1], 2.6 - j * .35, 0, 6.3); g.fill(); } } g.globalAlpha = 1; }
  const LOW = .12, HIGH = 1.45, tidy = c => { c.pitch = Math.max(LOW, Math.min(HIGH, c.pitch)); c.zoom = Math.max(.6, Math.min(4, c.zoom)); const a = W * .5 * Math.max(1, c.zoom), b = H * .5 * Math.max(1, c.zoom); c.x = Math.max(-a, Math.min(a, c.x)); c.y = Math.max(-b, Math.min(b, c.y)); };
  // Moves the view a little closer to where it is heading. Says if it is still on the way.
  function glide(dt) {
    if (spin) { const k = Math.exp(-dt / 260); goal.yaw = cam.yaw += spin.yaw * dt; cam.pitch += spin.pitch * dt; tidy(cam); goal.pitch = cam.pitch; spin.yaw *= k; spin.pitch *= k; if (Math.hypot(spin.yaw, spin.pitch) < 4e-5) spin = null; }
    let on = !!spin; const k = still.matches ? 1 : 1 - Math.exp(-dt / 75);
    const near = (o, to, key, e) => { const d = to[key] - o[key]; if (!d) return; if (Math.abs(d) < e || k === 1) o[key] = to[key]; else o[key] += d * k; on = true; };
    near(cam, goal, 'yaw', 5e-4); near(cam, goal, 'pitch', 5e-4); near(cam, goal, 'zoom', 5e-4); near(cam, goal, 'x', .2); near(cam, goal, 'y', .2);
    if (goalFit) { near(fit, goalFit, 's', 5e-4); near(fit, goalFit, 'x', .2); near(fit, goalFit, 'y', .2); }
    return on;
  }
  // On a slow device the picture is drawn a little softer while it moves, and sharp again when it stops. If a softer step turns out no faster, it goes back one step.
  const full = () => Math.min(3, devicePixelRatio || 1), pace = { soft: 9, n: 0, sum: 0, was: 0, done: false };
  const sharp = k => { const w = Math.round(W * k), h = Math.round(H * k); if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; } };
  function feel(dt) {
    if (pace.done || dt > 200 || ++pace.n < 4) return; pace.sum += dt; if (pace.n < 16) return;
    const mean = pace.sum / 13; pace.n = 3; pace.sum = 0;
    if (pace.was && mean > pace.was * .93) { pace.soft = pace.prev; pace.done = true; } else if (mean > 22 && pace.soft > 1.25) { pace.was = mean; pace.prev = pace.soft; pace.soft = Math.max(1.2, Math.min(pace.soft, full()) * .75); } else pace.was = 0;
  }
  function loop(t) {
    if (!cv.isConnected || !W || !H) { live = false; return; } // the size watcher wakes it
    const gap = t - (loop.t || t - 16), dt = Math.min(50, Math.max(1, gap)); loop.t = t;
    const turning = glide(dt) || held, lit = pulses.length && !document.hidden;
    if (dirty || turning || !base) {
      const busy = turning || t - born < 3200; dirty = false; if (turning) feel(gap); else pace.n = pace.sum = 0; g = busy ? front : back; sharp(busy ? Math.min(2, full(), pace.soft) : full()); const more = paint(t, turning);
      if (g === back) { front.setTransform(1, 0, 0, 1, 0, 0); front.drawImage(back.canvas, 0, 0); g = front; base = true; } else base = false;
      g.setTransform(cv.width / W, 0, 0, cv.height / H, 0, 0); if (!turning) lights(t); last = t; if (more) dirty = true;
    } else if (lit && t - last > 32) { last = t; g = front; g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(back.canvas, 0, 0); g.setTransform(cv.width / W, 0, 0, cv.height / H, 0, 0); lights(t); }
    const h0 = home(); cv.parentElement.classList.toggle('moved', Math.abs(cam.yaw - h0.yaw) + Math.abs(cam.pitch - h0.pitch) + Math.abs(cam.zoom - h0.zoom) > .02 || Math.hypot(cam.x, cam.y) > 3); // Reset shows on a phone only when there is something to reset
    if (dirty || turning || lit || !base) requestAnimationFrame(loop); else live = false;
  }
  const wake = () => { dirty = true; if (!live) { live = true; loop.t = 0; requestAnimationFrame(loop); } };
  const size = new ResizeObserver(() => { if (!cv.clientWidth) return; W = cv.clientWidth; H = cv.clientHeight; if (!set) { set = true; cam = home(); goal = home(); } for (const c of [cv, back.canvas]) { c.width = Math.round(W * full()); c.height = Math.round(H * full()); } aim(); wake(); }); size.observe(cv);
  const spot = e => { const r = cv.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
  const find = e => { const { x, y } = spot(e), pad = e.pointerType === 'touch' ? 14 : 4; return hits.filter(h => x > h.a - pad && x < h.b + pad && y > h.c - pad && y < h.d + pad).sort((a, b) => b.depth - a.depth)[0]?.id || ''; };
  // What is under m stays under it while the zoom changes. from is the view it starts from, and m0 is where m was then.
  const zoomAt = (c, from, zoom, m, m0 = m) => { const z = Math.max(.6, Math.min(4, zoom)), k = z / from.zoom; c.zoom = z; c.x = m.x - fit.x - (m0.x - fit.x - from.x) * k; c.y = m.y - fit.y - (m0.y - fit.y - from.y) * k; tidy(c); };
  // One finger or the mouse turns the map: the front edge follows it. Two fingers zoom and move it. So do the wheel, and dragging with Shift or the right button.
  const down = new Map(); let grab = null;
  const middle = () => { const l = [...down.values()]; return l.length < 2 ? { ...l[0], gap: 0 } : { x: (l[0].x + l[1].x) / 2, y: (l[0].y + l[1].y) / 2, gap: Math.max(20, Math.hypot(l[0].x - l[1].x, l[0].y - l[1].y)) }; };
  const take = (far, slide) => { grab = { ...middle(), cam: { ...cam }, far, slide, on: false, path: [] }; };
  cv.addEventListener('pointerdown', e => { if (down.size > 1) return; down.set(e.pointerId, spot(e)); try { cv.setPointerCapture(e.pointerId); } catch {} spin = null; goal = { ...cam }; take(down.size > 1 ? 99 : 0, e.pointerType !== 'touch' && (e.shiftKey || e.button > 0)); });
  cv.addEventListener('pointermove', e => {
    if (down.has(e.pointerId)) {
      down.set(e.pointerId, spot(e)); const m = middle(); grab.far = Math.max(grab.far, Math.hypot(m.x - grab.x, m.y - grab.y));
      if (!grab.on) { if (grab.far <= 6) return; const far = grab.far; if (!m.gap) { take(far, grab.slide); } grab.on = held = true; cv.style.cursor = 'grabbing'; hover = ''; } // starts from here, so it doesn't jump
      if (m.gap) zoomAt(cam, grab.cam, grab.cam.zoom * m.gap / grab.gap, m, grab);
      else if (grab.slide) { cam.x = grab.cam.x + m.x - grab.x; cam.y = grab.cam.y + m.y - grab.y; }
      else { const reach = Math.max(130, Math.min(420, Math.hypot(box.x, box.z) * fit.s * cam.zoom * .8)); cam.yaw = grab.cam.yaw - (m.x - grab.x) / reach; cam.pitch = grab.cam.pitch + (m.y - grab.y) / reach; const p = cam.pitch; tidy(cam); if (p !== cam.pitch) { grab.y = m.y; grab.cam.pitch = cam.pitch; } }
      tidy(cam); goal = { ...cam }; grab.path.push({ t: e.timeStamp, yaw: cam.yaw, pitch: cam.pitch }); if (grab.path.length > 12) grab.path.shift(); wake(); return;
    }
    if (e.pointerType === 'touch') return; const h = find(e); if (h !== hover) { hover = h; cv.style.cursor = h ? 'pointer' : 'grab'; wake(); }
  });
  const lift = e => {
    if (!down.delete(e.pointerId)) return; const d = grab; if (down.size) { take(99, false); return; }
    grab = null; held = false; cv.style.cursor = 'grab'; wake();
    if (e.type === 'pointerup' && d.far <= 6) { const h = find(e); if (h) onPick(h); return; }
    // Let go while moving, and it runs on for a moment.
    const a = d.path.find(p => e.timeStamp - p.t < 90), b = d.path[d.path.length - 1]; if (still.matches || d.slide || !a || a === b || b.t <= a.t) return;
    const v = k => Math.max(-.006, Math.min(.006, (b[k] - a[k]) / (b.t - a.t))); spin = { yaw: v('yaw'), pitch: v('pitch') }; if (Math.hypot(spin.yaw, spin.pitch) < 2e-4) spin = null;
  };
  cv.addEventListener('pointerup', lift); cv.addEventListener('pointercancel', lift); cv.addEventListener('contextmenu', e => e.preventDefault());
  cv.addEventListener('pointerleave', () => { if (hover) { hover = ''; wake(); } });
  for (const k of ['touchstart', 'touchmove', 'gesturestart']) cv.addEventListener(k, e => { if (k !== 'touchstart' && e.cancelable) e.preventDefault(); }, { passive: false }); // the page itself must not scroll or zoom under the finger
  const zoom = k => { spin = null; const c = { x: P.l + (W - P.l - P.r) / 2, y: P.t + (H - P.t - P.b) / 2 }; zoomAt(goal, { ...goal }, goal.zoom * k, c); wake(); };
  // The wheel follows how far it was turned, so a trackpad is as calm as a mouse.
  cv.addEventListener('wheel', e => { e.preventDefault(); spin = null; const by = Math.max(-120, Math.min(120, e.deltaY * (e.deltaMode ? 30 : 1))); zoomAt(goal, { ...goal }, goal.zoom * Math.exp(-by * (e.ctrlKey ? .01 : .0018)), spot(e)); wake(); }, { passive: false });
  const nudge = (yaw, pitch) => { spin = null; goal.yaw += yaw; goal.pitch += pitch; tidy(goal); wake(); };
  cv.addEventListener('keydown', e => { const m = { ArrowLeft: () => nudge(.16, 0), ArrowRight: () => nudge(-.16, 0), ArrowUp: () => nudge(0, -.12), ArrowDown: () => nudge(0, .12), '+': () => zoom(1.2), '=': () => zoom(1.2), '-': () => zoom(1 / 1.2) }[e.key]; if (m) { e.preventDefault(); m(); } });
  cv.tabIndex = 0; cv.setAttribute('role', 'img');
  let shape = '';
  return { el: cv, zoom, turn: a => nudge(a, 0), reset: () => { spin = null; goal = home(); cam.yaw -= Math.round((cam.yaw - goal.yaw) / (2 * Math.PI)) * 2 * Math.PI; wake(); }, where: id => hits.find(h => h.id === id), give: s => { S = { ...s, heads: S.heads, by: Object.fromEntries(s.nodes.map(n => [n.id, n])), hot: s.links.some(l => l.tone !== 'calm') }; order = {}; for (const k of ['crew', 'job']) s.nodes.filter(n => n.kind === k && n.tone !== 'calm').forEach((n, i) => order[n.id] = i); if (s.wave !== wave) { wave = s.wave; born = wave ? performance.now() : -1e9; } if (JSON.stringify(P) !== JSON.stringify(s.pad)) { const first = !S.nodes.length || !shape; P = s.pad; aim(!first); } const k = JSON.stringify([s.names, s.nodes.map(n => n.id)]); if (k !== shape) { shape = k; grown = {}; lay(); } wake(); } };
}
