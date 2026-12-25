// Glass tabs, a pill that slides, a page that comes in from the side it was picked from, and an eye that looks around.
// No library. It works on any row of buttons. The styles are in glass.css. With "reduce motion" on, nothing moves by itself.
(function (root) {
  'use strict';
  const still = () => matchMedia('(prefers-reduced-motion:reduce)').matches;
  const put = (pill, b) => { pill.style.width = b.offsetWidth + 'px'; pill.style.height = b.offsetHeight + 'px'; pill.style.transform = `translate(${b.offsetLeft}px,${b.offsetTop}px)`; pill.hidden = !b.offsetWidth; };
  // A bar that stays on the page. glassTabs(nav, {on, pick}): on is the selector of the picked button, pick(button) switches.
  // Tap a tab, or press the bar and slide along it as on an iPhone. Call the returned function after the pick has changed.
  function glassTabs(nav, { on = '[aria-current=page]', pick }) {
    const pill = document.createElement('i'); pill.className = 'pill'; pill.setAttribute('aria-hidden', 'true'); nav.prepend(pill); nav.classList.add('glass', 'tabs');
    const tabs = () => [...nav.querySelectorAll('button')], place = () => { const b = nav.querySelector(on); if (b) put(pill, b); else pill.hidden = true; };
    let from = null, over = null, slid = false;
    const near = x => tabs().reduce((a, b) => { const d = n => { const r = n.getBoundingClientRect(); return Math.abs(x - (r.left + r.width / 2)); }; return d(b) < d(a) ? b : a; });
    nav.addEventListener('pointerdown', e => { if (e.button) return; slid = false; from = e.clientX; });
    nav.addEventListener('pointermove', e => {
      if (from === null) return; if (!over && Math.abs(e.clientX - from) < 8) return;
      if (!over) { try { nav.setPointerCapture(e.pointerId); } catch {} nav.classList.add('sliding'); }
      const b = near(e.clientX), r = nav.getBoundingClientRect(), w = pill.offsetWidth; if (b !== over) { over?.classList.remove('under'); over = b; b.classList.add('under'); }
      pill.style.transform = `translate(${Math.max(3, Math.min(r.width - w - 3, e.clientX - r.left - w / 2))}px,${b.offsetTop}px)`;
    });
    const end = ok => { if (from === null) return; from = null; if (!over) return; const b = over; over = null; b.classList.remove('under'); nav.classList.remove('sliding'); if (ok) pick(b); place(); slid = ok; setTimeout(() => { slid = false; }, 60); };
    nav.addEventListener('pointerup', () => end(true)); nav.addEventListener('pointercancel', () => end(false)); addEventListener('pointerup', () => { if (!over) from = null; });
    // The slide has picked already, so the click that follows it is dropped.
    nav.addEventListener('click', e => { if (slid) { e.stopPropagation(); e.preventDefault(); slid = false; } }, true);
    new ResizeObserver(place).observe(nav); document.fonts?.ready.then(place); place(); return place;
  }
  // Small switches that are drawn again on each change. The pill starts where it was and slides to where it is now.
  const was = {};
  function glideSwitches(box, sel = '.seg', on = '[aria-pressed=true]') {
    for (const s of box.querySelectorAll(sel)) { const b = s.querySelector(on); if (!b) continue; const key = Object.keys(s.querySelector('button').dataset)[0], pill = document.createElement('i'); pill.className = 'pill'; pill.setAttribute('aria-hidden', 'true'); s.prepend(pill);
      const old = was[key]; put(pill, b); const now = pill.style.cssText; if (old && old !== now && !still()) { pill.style.cssText = old + ';transition:none'; pill.offsetWidth; pill.style.cssText = now; } was[key] = now; if (s.scrollWidth > s.clientWidth) s.scrollLeft = b.offsetLeft - (s.clientWidth - b.offsetWidth) / 2; }
  }
  // What closes leaves the way it came. A picture of el stays for a moment, on its own layer that nothing on the page can find or tap, and glides away.
  //   to: the transform it ends with. drop: parts that stay out of the picture. clear: without its background. page: the page it was on. z: how high it lies.
  const EASE = 'cubic-bezier(.22,1,.36,1)'; let looks;
  function goOut(el, { to = 'none', drop = '', clear = false, page, z = 1, ms = 240, ease = 'cubic-bezier(.4,0,.8,.6)' } = {}) {
    if (still() || !el?.animate || !el.offsetWidth || !('adoptedStyleSheets' in document)) return;
    if (!looks) { looks = new CSSStyleSheet(); looks.replaceSync([...document.querySelectorAll('style')].map(s => s.textContent).join('\n').replace(/@font-face\s*{[^}]*}/g, '')); }
    const r = el.getBoundingClientRect(), host = document.createElement('div'), body = document.createElement('body'), copy = el.cloneNode(true), draws = s => [...s.querySelectorAll('canvas')];
    host.setAttribute('aria-hidden', 'true'); host.style.cssText = `position:fixed;inset:0;overflow:hidden;pointer-events:none;z-index:${z}`; body.style.cssText = 'display:block;position:absolute;inset:0;height:auto;min-height:0;padding:0;background:none'; Object.assign(body.dataset, document.body.dataset, page && { page });
    draws(el).forEach((c, i) => { const n = draws(copy)[i]; n.width = c.width; n.height = c.height; if (c.width && c.height && !c.classList.contains('gate-eye')) n.getContext('2d')?.drawImage(c, 0, 0); }); if (drop) copy.querySelectorAll(drop).forEach(n => n.remove());
    copy.style.cssText += `;position:absolute;left:${r.left}px;top:${r.top}px;right:auto;bottom:auto;width:${r.width}px;height:${r.height}px;max-width:none;max-height:none;margin:0;animation:none;box-sizing:border-box${clear ? ';background:none' : ''}`; host.attachShadow({ mode: 'closed' }).append(body); body.getRootNode().adoptedStyleSheets = [looks]; body.append(copy); document.body.append(host);
    const moved = s => [s, ...s.querySelectorAll('.scroll,#board,.seg')], now = moved(copy); moved(el).forEach((n, i) => { if (now[i] && (n.scrollTop || n.scrollLeft)) { now[i].scrollTop = n.scrollTop; now[i].scrollLeft = n.scrollLeft; } });
    const a = copy.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: to }], { duration: ms, easing: ease, fill: 'forwards' }); a.onfinish = a.oncancel = () => host.remove(); setTimeout(() => host.remove(), ms + 400);
  }
  // The new page comes in from the side it was picked from. dir: 1 from the right, -1 from the left, 0 only fades.
  function comeIn(el, dir) { if (still() || !el.animate) return; el.getAnimations().forEach(a => a.id === 'in' && a.cancel()); el.animate([{ opacity: 0, ...(dir && { transform: `translateX(${dir * 36}px)` }) }, { opacity: 1, ...(dir && { transform: 'none' }) }], { id: 'in', duration: 400, delay: 70, fill: 'backwards', easing: EASE }); }
  // Bars of a schedule that is drawn again slide from where they were. Call it before the drawing, and call what it returns after.
  function glideBars(box, sel = '.blk[data-sel]') {
    const at = {}, all = b => { const n = {}; return [...(b?.querySelectorAll(sel) || [])].map(e => { const k = e.dataset.sel; n[k] = (n[k] || 0) + 1; return [k + '/' + n[k], e]; }); };
    for (const [k, e] of all(box)) at[k] = [e.offsetLeft, e.offsetWidth];
    return next => { if (still()) return; for (const [k, e] of all(next)) { const o = at[k]; if (o && e.animate && (o[0] !== e.offsetLeft || o[1] !== e.offsetWidth)) e.animate([{ transform: `translateX(${o[0] - e.offsetLeft}px)`, width: o[1] + 'px' }, { transform: 'none', width: e.offsetWidth + 'px' }], { duration: 520, easing: EASE }); } };
  }
  // The eye. EYE is the drawing. It blinks by itself (glass.css), and eyes() lets it look at the pointer or the last tap.
  const EYE = '<svg class="eyeball" viewBox="0 0 48 48" aria-hidden="true"><g class="lid"><path class="halo" d="M2.5 24C9.5 13.2 16.8 9 24 9s14.5 4.2 21.5 15C38.5 34.8 31.2 39 24 39S9.5 34.8 2.5 24z"/><path d="M2.5 24C9.5 13.2 16.8 9 24 9s14.5 4.2 21.5 15C38.5 34.8 31.2 39 24 39S9.5 34.8 2.5 24z"/><g class="gaze"><g class="drift"><circle cx="24" cy="24" r="10.3" class="iris"/><circle cx="24" cy="24" r="7.3" class="dial"/><circle cx="24" cy="24" r="4" class="pupil"/><circle cx="26.9" cy="20.9" r="1.5" class="glint"/></g></g></g></svg>';
  function eyes() {
    let back = 0, wait = false; const look = e => { if (wait || still()) return; wait = true; requestAnimationFrame(() => { wait = false; for (const s of document.querySelectorAll('.eyeball')) { const r = s.getBoundingClientRect(); if (!r.width) continue; const x = e.clientX - r.left - r.width / 2, y = e.clientY - r.top - r.height / 2, d = Math.hypot(x, y) || 1, k = Math.min(1, d / 90); s.classList.add('looking'); s.querySelector('.gaze').style.transform = `translate(${x / d * 6 * k}px,${y / d * 3.4 * k}px)`; } clearTimeout(back); back = setTimeout(() => { for (const s of document.querySelectorAll('.eyeball')) { s.classList.remove('looking'); s.querySelector('.gaze').style.transform = ''; } }, 2200); }); };
    addEventListener('pointermove', look, { passive: true }); addEventListener('pointerdown', look, { passive: true });
  }
  Object.assign(root, { glassTabs, glideSwitches, comeIn, goOut, glideBars, EYE, eyes });
})(globalThis);
