// The 3D map: suppliers, machines and jobs as solids on a floor, joined by lifted lines. Plain canvas, no library.
// give(scene) hands it what to show: {nodes: [{id, kind, name, note, tone, size}], links: [{from, to, tone}], items: [{id, from, to, tone, name}], sel, focus}
function createStage(onPick, onHover) {
  const cv = document.createElement('canvas'), g = cv.getContext('2d'), still = matchMedia('(prefers-reduced-motion:reduce)');
  const TONE = { calm: [76, 195, 255], good: [79, 224, 166], warn: [242, 193, 78], bad: [255, 61, 84] }, home = () => W && W < H * 1.05 ? { yaw: -1.02, pitch: .8, zoom: 1 } : { yaw: -.4, pitch: .7, zoom: 1 };
  const rgba = (t, a, k = 1) => { const c = TONE[t]; return `rgba(${c.map(v => Math.round(Math.min(255, v * k))).join()},${a})`; };
  let S = { nodes: [], links: [], items: [], heads: [] }, at = {}, W = 0, H = 0, cam = { yaw: -.4, pitch: .7, zoom: 1 }, set = false, fit = { s: 1, x: 0, y: 0 }, grown = {}, hits = [], hover = '', drag = null, last = 0, live = false, dirty = true, box = { x: 1, z: 1 };

  // Three rows from left to right. A long list folds into more rows behind it.
  function lay() {
    at = {}; let x = 0; const heads = [], most = Math.max(...['supplier', 'crew', 'job'].map(k => Math.min(14, S.nodes.filter(n => n.kind === k).length)), 1), deep = Math.max(6, most) * 50;
    for (const kind of ['supplier', 'crew', 'job']) {
      const l = S.nodes.filter(n => n.kind === kind), rows = Math.max(1, Math.ceil(l.length / 14)), per = Math.ceil(l.length / rows) || 1, x0 = x;
      l.forEach((n, i) => { const r = Math.floor(i / per), c = i % per, cnt = Math.min(per, l.length - r * per); at[n.id] = { x: x + r * 58, z: ((c + .5) / cnt - .5) * deep }; });
      x += (rows - 1) * 58; heads.push({ kind, x: (x0 + x) / 2, z: deep / 2 + 42 }); x += 270;
    }
    x -= 270; for (const id in at) at[id].x -= x / 2; heads.forEach(h => h.x -= x / 2); S.heads = heads.map(h => ({ ...h, text: S.names[h.kind] })); box = { x: x / 2 + 30, z: deep / 2 + 36 }; aim();
  }
  function raw(x, y, z) {
    const cy = Math.cos(cam.yaw), sy = Math.sin(cam.yaw), cp = Math.cos(cam.pitch), sp = Math.sin(cam.pitch), X = x * cy - z * sy, Z = x * sy + z * cy, Y = y * cp - Z * sp, D = y * sp + Z * cp, k = 1100 / (1100 - D);
    return [X * k, -Y * k, k, D];
  }
  const put = (x, y, z) => { const p = raw(x, y, z); return [p[0] * fit.s * cam.zoom + fit.x, p[1] * fit.s * cam.zoom + fit.y, p[2] * fit.s * cam.zoom, p[3]]; };
  function aim() {
    if (!W) return; let a = 1e9, b = -1e9, c = 1e9, d = -1e9;
    for (const x of [-box.x, box.x]) for (const z of [-box.z, box.z]) for (const y of [0, 90]) { const p = raw(x, y, z); a = Math.min(a, p[0]); b = Math.max(b, p[0]); c = Math.min(c, p[1]); d = Math.max(d, p[1]); }
    const s = Math.min((W - 24) / (b - a), (H - 90) / (d - c)); fit = { s, x: W / 2 - (a + b) / 2 * s * cam.zoom, y: H / 2 + (W < 560 ? 4 : 18) - (c + d) / 2 * s * cam.zoom }; dirty = true;
  }
  const curve = (a, b) => { const lift = 34 + Math.hypot(a.x - b.x, a.z - b.z) * .16; return t => { const u = 1 - t; return [a.x * u + b.x * t, a.h * u + b.h * t + lift * 4 * t * u * .75, a.z * u + b.z * t]; }; };
  function poly(pts, fill, stroke) { g.beginPath(); pts.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.closePath(); g.fillStyle = fill; g.fill(); if (stroke) { g.strokeStyle = stroke; g.stroke(); } }
  function solid(n, p, h, dim) {
    const sides = n.kind === 'supplier' ? 6 : n.kind === 'crew' ? 4 : 8, r = n.kind === 'crew' ? 25 : n.kind === 'supplier' ? 21 : 17, low = [], top = [];
    for (let i = 0; i < sides; i++) { const a = i / sides * 6.2832 + (sides === 4 ? .7854 : 0), x = p.x + Math.cos(a) * r, z = p.z + Math.sin(a) * r; low.push(put(x, 0, z)); top.push(put(x, h, z)); }
    g.lineWidth = 1; const a = dim ? .35 : 1;
    for (let i = 0; i < sides; i++) { const j = (i + 1) % sides, q = [low[i], low[j], top[j], top[i]], area = (q[1][0] - q[0][0]) * (q[2][1] - q[0][1]) - (q[1][1] - q[0][1]) * (q[2][0] - q[0][0]); if (area < 0) continue; const k = .2 + .3 * (i / sides); poly(q, '#060b16'); poly(q, rgba(n.tone, a * .75, k + .15), rgba(n.tone, a * .5)); }
    poly(top, '#081020'); poly(top, rgba(n.tone, a * (n.tone === 'calm' ? .5 : .85)), rgba(n.tone, a));
    const all = [...low, ...top], xs = all.map(q => q[0]), ys = all.map(q => q[1]); hits.push({ id: n.id, a: Math.min(...xs), b: Math.max(...xs), c: Math.min(...ys), d: Math.max(...ys), depth: low[0][3] });
  }
  function ring(p, tone, t, big) { g.beginPath(); for (let i = 0; i <= 32; i++) { const a = i / 32 * 6.2832, r = big + (still.matches ? 0 : Math.sin(t / 260) * 3), q = put(p.x + Math.cos(a) * r, 0, p.z + Math.sin(a) * r); i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1]); } g.lineWidth = 2; g.strokeStyle = rgba(tone, .95); g.stroke(); }
  function paint(t) {
    const pr = Math.min(2, devicePixelRatio || 1); g.setTransform(pr, 0, 0, pr, 0, 0); g.clearRect(0, 0, W, H); hits = []; let moving = false;
    const mid = put(0, 0, 0), glow = g.createRadialGradient(mid[0], mid[1], 0, mid[0], mid[1], Math.max(W, H) * .6); glow.addColorStop(0, 'rgba(24,74,120,.42)'); glow.addColorStop(1, 'rgba(4,6,11,0)'); g.fillStyle = glow; g.fillRect(0, 0, W, H);
    // The floor: a field of dots that fades with distance from the middle.
    for (let i = -Math.ceil(box.x / 26) - 5, k = 0; i * 26 < box.x + 130; i++, k++) for (let z = -box.z - 110 + (k % 2) * 15; z < box.z + 110; z += 30) { const x = i * 26, f = 1 - Math.hypot(x / (box.x + 150), z / (box.z + 130)); if (f <= 0) continue; const q = put(x, 0, z), r = Math.max(.6, 1.5 * q[2]); g.fillStyle = `rgba(76,195,255,${(f * .62).toFixed(2)})`; g.fillRect(q[0] - r / 2, q[1] - r / 2, r, r); }
    const near = S.sel && at[S.sel] ? new Set([S.sel, ...S.links.filter(l => l.from === S.sel || l.to === S.sel).flatMap(l => [l.from, l.to])]) : null, focus = S.focus?.size ? S.focus : null;
    for (const n of S.nodes) { const w = 8 + n.size, c = grown[n.id] ?? 8, d = w - c; if (Math.abs(d) > .3 && !still.matches) { grown[n.id] = c + d * .14; moving = true; } else grown[n.id] = w; }
    const end = id => ({ ...at[id], h: grown[id] }), rank = { calm: 0, good: 0, warn: 1, bad: 2 };
    const ways = {};
    for (const l of [...S.links].sort((a, b) => rank[a.tone] - rank[b.tone])) {
      if (!at[l.from] || !at[l.to]) continue; const f = curve(end(l.from), end(l.to)), hot = l.tone !== 'calm', on = focus ? focus.has(l.from) && focus.has(l.to) : near ? l.from === S.sel || l.to === S.sel : hot, pts = []; ways[l.from + '|' + l.to] = f;
      for (let i = 0; i <= 18; i++) pts.push(put(...f(i / 18)));
      const line = (w, a) => { g.beginPath(); pts.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.lineWidth = w; g.strokeStyle = rgba(l.tone, a); g.stroke(); };
      if (on) { line(7, .13); line(1.8, .9); } else line(1, hot ? .3 : near || focus ? .07 : .2);
      if (on && hot && !still.matches) { const k = ((t / 1900 + (l.from.length * 7 + l.to.length * 3) % 10 / 10) % 1); for (let j = 0; j < 5; j++) { const q = put(...f(Math.max(0, k - j * .018))); g.fillStyle = `rgba(255,255,255,${.95 - j * .19})`; g.beginPath(); g.arc(q[0], q[1], 2.6 - j * .35, 0, 6.3); g.fill(); } }
    }
    for (const n of [...S.nodes].sort((a, b) => put(at[a.id].x, 0, at[a.id].z)[3] - put(at[b.id].x, 0, at[b.id].z)[3])) {
      const p = at[n.id], h = grown[n.id], pick = n.id === S.sel, lit = focus?.has(n.id);
      if (pick || lit) { ring(p, n.tone, t, 32); const q = put(p.x, 0, p.z), u = put(p.x, 150, p.z), beam = g.createLinearGradient(0, q[1], 0, u[1]); beam.addColorStop(0, rgba(n.tone, .34)); beam.addColorStop(1, rgba(n.tone, 0)); g.fillStyle = beam; g.fillRect(q[0] - 9 * q[2], u[1], 18 * q[2], q[1] - u[1]); }
      solid(n, p, h, focus ? !lit : near ? !near.has(n.id) : false);
    }
    const seen = {};
    for (const o of S.items) { const f = ways[o.from + '|' + o.to]; if (!f) continue; const key = o.from + '|' + o.to, i = seen[key] = (seen[key] || 0) + 1, q = put(...f(Math.min(.88, .2 + i * .13))), r = (o.id === S.sel || o.tone === 'bad' ? 6.5 : 4) * Math.max(.75, Math.min(1.3, q[2])); g.save(); g.translate(q[0], q[1]); g.rotate(.7854); g.fillStyle = o.tone === 'bad' ? rgba('bad', 1) : '#0b1a30'; g.strokeStyle = rgba(o.tone, 1); g.lineWidth = o.id === S.sel ? 3 : 1.4; g.fillRect(-r, -r, 2 * r, 2 * r); g.strokeRect(-r, -r, 2 * r, 2 * r); g.restore(); hits.push({ id: o.id, a: q[0] - r, b: q[0] + r, c: q[1] - r, d: q[1] + r, depth: 1e4 }); }
    // Names, the important ones first. A name that would cover another one is left out until you point at it.
    const used = [], small = W < 560, info = id => S.nodes.find(n => n.id === id) || S.items.find(n => n.id === id), weight = n => (n.id === hover ? 9 : 0) + (n.id === S.sel ? 8 : 0) + (focus?.has(n.id) ? 6 : 0) + rank[n.tone] * 2 + (n.kind === 'crew' ? 1 : 0);
    g.textAlign = 'center'; g.textBaseline = 'middle';
    for (const h of S.heads) { const q = put(h.x, 0, h.z); g.font = `600 ${small ? 13 : 15}px Oxanium,sans-serif`; const w = g.measureText(h.text).width, x = Math.max(w / 2 + 8, Math.min(W - w / 2 - 8, q[0])), y = Math.min(H - 14, q[1]); g.fillStyle = '#7fd4ff'; g.fillText(h.text, x, y); used.push([x - w / 2 - 4, y - 10, x + w / 2 + 4, y + 10]); }
    for (const n of [...S.nodes, ...S.items.filter(o => o.id === hover || o.id === S.sel || o.tone === 'bad')].sort((a, b) => weight(b) - weight(a))) {
      const b = hits.find(h => h.id === n.id); if (!b) continue; const full = n.id === hover || n.id === S.sel, max = small && !full ? 16 : 30, name = n.name.length > max ? n.name.slice(0, max - 1).trim() + '…' : n.name, note = full || n.tone !== 'calm' ? n.note : ''; g.font = '600 12px "Inter Variable",sans-serif'; const w1 = g.measureText(name).width; g.font = '12px "Inter Variable",sans-serif'; const w = Math.max(w1, note ? g.measureText(note).width : 0) + 12, h = note ? 33 : 19, x = Math.max(w / 2 + 3, Math.min(W - w / 2 - 3, (b.a + b.b) / 2)), y = Math.max(h / 2 + 3, b.c - h / 2 - 4), r = [x - w / 2, y - h / 2, x + w / 2, y + h / 2];
      if (n.id !== hover && used.some(u => r[0] < u[2] && r[2] > u[0] && r[1] < u[3] && r[3] > u[1])) continue; used.push(r);
      const quiet = !full && n.tone === 'calm' && S.links.some(l => l.tone !== 'calm'); g.fillStyle = `rgba(4,8,16,${quiet ? .45 : .8})`; g.beginPath(); g.roundRect(r[0], r[1], w, h, 3); g.fill(); if (full) { g.strokeStyle = rgba(n.tone, .9); g.lineWidth = 1; g.stroke(); }
      g.font = '600 12px "Inter Variable",sans-serif'; g.fillStyle = quiet ? '#9db2cb' : '#eaf3fc'; g.fillText(name, x, note ? y - 7 : y + .5); if (note) { g.font = '12px "Inter Variable",sans-serif'; g.fillStyle = n.tone === 'calm' ? '#a9bbd0' : rgba(n.tone, 1, 1.12); g.fillText(note, x, y + 8); }
    }
    return moving;
  }
  function loop(t) { if (!cv.isConnected) { live = false; return; } const busy = !still.matches && !document.hidden && S.links.some(l => l.tone !== 'calm') || S.focus?.size; if (dirty || busy && t - last > 32) { last = t; dirty = false; if (paint(t)) dirty = true; } requestAnimationFrame(loop); }
  const wake = () => { dirty = true; if (!live) { live = true; requestAnimationFrame(loop); } };
  const size = new ResizeObserver(() => { const r = cv.getBoundingClientRect(); if (!r.width) return; W = r.width; H = r.height; if (!set) { set = true; cam = home(); } const p = Math.min(2, devicePixelRatio || 1); cv.width = W * p; cv.height = H * p; aim(); wake(); }); size.observe(cv);
  const find = e => { const r = cv.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top, pad = e.pointerType === 'touch' ? 14 : 4; return hits.filter(h => x > h.a - pad && x < h.b + pad && y > h.c - pad && y < h.d + pad).sort((a, b) => b.depth - a.depth)[0]?.id || ''; };
  cv.addEventListener('pointerdown', e => { drag = { x: e.clientX, y: e.clientY, yaw: cam.yaw, pitch: cam.pitch, far: 0 }; if (e.pointerType !== 'touch') cv.setPointerCapture(e.pointerId); });
  cv.addEventListener('pointermove', e => {
    if (drag) { const dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag.far = Math.max(drag.far, Math.hypot(dx, dy)); if (drag.far > 5) { cam.yaw = drag.yaw + dx * .006; if (e.pointerType !== 'touch') cam.pitch = Math.max(.2, Math.min(1.35, drag.pitch + dy * .005)); aim(); wake(); } return; }
    const h = find(e); if (h !== hover) { hover = h; cv.style.cursor = h ? 'pointer' : 'grab'; wake(); }
  });
  cv.addEventListener('pointerup', e => { const d = drag; drag = null; if (d && d.far <= 5) { const h = find(e); if (h) onPick(h); } });
  cv.addEventListener('pointercancel', () => { drag = null; }); cv.addEventListener('pointerleave', () => { if (hover) { hover = ''; wake(); } });
  const zoom = k => { cam.zoom = Math.max(.6, Math.min(4, cam.zoom * k)); aim(); wake(); };
  cv.addEventListener('wheel', e => { e.preventDefault(); zoom(e.deltaY < 0 ? 1.1 : .9); }, { passive: false });
  cv.addEventListener('keydown', e => { const m = { ArrowLeft: () => cam.yaw -= .12, ArrowRight: () => cam.yaw += .12, ArrowUp: () => cam.pitch = Math.min(1.35, cam.pitch + .1), ArrowDown: () => cam.pitch = Math.max(.2, cam.pitch - .1), '+': () => zoom(1.15), '-': () => zoom(.87) }[e.key]; if (m) { e.preventDefault(); m(); aim(); wake(); } });
  cv.tabIndex = 0; cv.setAttribute('role', 'img');
  let shape = '';
  return { el: cv, zoom, turn: a => { cam.yaw += a; aim(); wake(); }, reset: () => { cam = home(); aim(); wake(); }, where: id => hits.find(h => h.id === id), give: s => { S = { ...s, heads: S.heads }; const k = JSON.stringify([s.names, s.nodes.map(n => n.id)]); if (k !== shape) { shape = k; grown = {}; lay(); } wake(); } };
}
