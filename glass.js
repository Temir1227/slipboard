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
  // The new page comes in from the side it was picked from. dir: 1 from the right, -1 from the left, 0 only fades.
  function comeIn(el, dir) { if (still() || !el.animate) return; el.getAnimations().forEach(a => a.id === 'in' && a.cancel()); el.animate([{ opacity: 0, ...(dir && { transform: `translateX(${dir * 28}px)` }) }, { opacity: 1, ...(dir && { transform: 'none' }) }], { id: 'in', duration: 260, easing: 'cubic-bezier(.2,.8,.2,1)' }); }
  // The eye. EYE is the drawing. It blinks by itself (glass.css), and eyes() lets it look at the pointer or the last tap.
  const EYE = '<svg class="eyeball" viewBox="0 0 48 48" aria-hidden="true"><g class="lid"><path d="M3 24C10 13 17 9 24 9s14 4 21 15c-7 11-14 15-21 15S10 35 3 24z"/><g class="gaze"><g class="drift"><circle cx="24" cy="24" r="9.5" class="iris"/><circle cx="24" cy="24" r="4" class="pupil"/><circle cx="26.6" cy="21.2" r="1.3" class="glint"/></g></g></g></svg>';
  function eyes() {
    let back = 0, wait = false; const look = e => { if (wait || still()) return; wait = true; requestAnimationFrame(() => { wait = false; for (const s of document.querySelectorAll('.eyeball')) { const r = s.getBoundingClientRect(); if (!r.width) continue; const x = e.clientX - r.left - r.width / 2, y = e.clientY - r.top - r.height / 2, d = Math.hypot(x, y) || 1, k = Math.min(1, d / 90); s.classList.add('looking'); s.querySelector('.gaze').style.transform = `translate(${x / d * 6 * k}px,${y / d * 3.4 * k}px)`; } clearTimeout(back); back = setTimeout(() => { for (const s of document.querySelectorAll('.eyeball')) { s.classList.remove('looking'); s.querySelector('.gaze').style.transform = ''; } }, 2200); }); };
    addEventListener('pointermove', look, { passive: true }); addEventListener('pointerdown', look, { passive: true });
  }
  Object.assign(root, { glassTabs, glideSwitches, comeIn, EYE, eyes });
})(globalThis);
