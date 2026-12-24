// Uses the app in a browser the way a person would. node tests/page.check.js <path to playwright> <path to chrome> [folder for pictures]
const fs = require('node:fs'), path = require('node:path'), assert = require('node:assert/strict');
const { chromium } = require(process.argv[2]), pics = process.argv[4];
let url; const csv = n => fs.readFileSync(path.join(__dirname, '../sample/remodeler', n + '.csv'), 'utf8');
const K = ['jobs', 'steps', 'orders', 'suppliers', 'crews'];
// On a phone three of the views sit behind More.
const go = async (p, v) => { if (await p.locator('#side').isVisible()) await p.click('[data-do=shut]'); if (!await p.locator(`#rail [data-view=${v}]`).count()) { await p.click('#rail [data-view=more]'); await p.click(`#main [data-view=${v}]`); } else await p.click(`#rail [data-view=${v}]`); };
const wrong = async (p, kind, pick) => { await p.click('[data-do=wrong]'); await p.click(`[data-ask=${kind}]`); if (pick) await p.selectOption('#askwhat', { label: pick }); await p.click('[data-do=ask]'); };
const asked = new Set();
const flows = {
  // Fix a late delivery on the floor, save it, tick off a delivery, take it all back.
  async work(p, t) {
    assert.match(await t('#say'), /10 jobs will be late.*\$9,600/);
    await p.click('#hero [data-open=what]'); await p.click('[data-fold=own] summary'); await p.click('[data-do=keep]'); await p.click('#foot [data-do=plan]'); await p.waitForFunction(() => /Followed the links/.test(document.getElementById('hero').innerText)); assert.equal(await p.locator('[data-do=commit]').count(), 0); await p.click('[data-do=skip]'); assert.match(await t('#say'), /1 job late, not 10.*Costs \$1,830/); await p.click('#hero [data-open=what]'); assert.match(await t('#body'), /combinations tried.*booked twice.*31 late days down to 3, for \$1,830/); await p.click('[data-do=keep]');
    await p.click('#foot [data-do=commit]');
    assert.match(await t('#body'), /Saved. Now do these/); assert.match(await t('#say'), /Saved.*to do now/);
    // The notes that the saved plan made wrong. Text from outside is shown as text.
    asked.add(p); await p.click('#body [data-do=notes]'); await p.click('[data-do=notecheck]'); assert.match(await t('#nout'), /Paste something/); await p.waitForFunction(() => /is ready/.test(document.getElementById('nreader').textContent)); await p.click('[data-do=noteex]'); await p.waitForFunction(() => /out of date/.test(document.getElementById('nout').innerText)); assert.match(await t('#nout'), /boxes go out.*Read by Six Eyes/); assert.match(await t('#nout'), /[1-9] lines? out of date.*starts Jan/); assert.doesNotMatch(await t('#nout'), /gloves|undefined|null/);
    await p.fill('#ntext', '<img src=x onerror=alert(1)> PO-7104 lands Jan 19\nPO-7101 lands Jan 15'); await p.click('[data-do=notecheck]'); assert.match(await t('#nout'), /1 line out of date.*<img src=x.*Jan 19 Jan 26/); assert.equal(await p.locator('#nout img').count(), 0); assert.equal(await p.evaluate(() => document.documentElement.scrollWidth > innerWidth), false); if (pics) await p.screenshot({ path: `${pics}/notes-${await p.evaluate(() => innerWidth)}.jpg`, type: 'jpeg', quality: 80 });
    await p.fill('#ntext', 'Order more gloves'); await p.click('[data-do=notecheck]'); assert.match(await t('#nout'), /No old dates/); await p.click('.notes .b:text-is("Close")');
    await p.click('#body [data-do=finished]'); assert.match(await t('#say'), /1 job already planned late/); await p.click('#hero [data-open=what]'); await p.locator('[data-got]').first().click(); await p.locator('#body [data-try]').first().click(); await p.click('#hero [data-do=drop]');
    await p.reload(); await go(p, 'log'); assert.equal(await p.locator('[data-back]').count(), 2); 
    // When the model can't load, the rules still answer and the page says so.
    await p.route('**/model.js', r => r.abort()); await p.click('[data-notes]'); await p.waitForFunction(() => /did not load/.test(document.getElementById('nreader').textContent)); await p.fill('#ntext', 'PO-7104 lands Jan 19'); await p.click('[data-do=notecheck]'); assert.match(await t('#nout'), /1 line out of date/); await p.click('.notes .b:text-is("Close")');
    await p.click('#undo'); await p.click('#undo'); assert.equal(await p.locator('#undo').isVisible(), false);
    await go(p, 'board'); assert.match(await t('#banner'), /Everything is on time 12 jobs/);
    await go(p, 'ideas'); assert.equal(await p.locator('[data-idea]').count(), 2); await p.click('[data-idea="1"]'); assert.match(await t('#say'), /1 job late/);
    // A machine that breaks down, a step that runs long, and the search.
    await go(p, 'records'); await p.fill('#q', 'panel saw'); await p.press('#q', 'Enter'); await p.click('#body [data-try]'); assert.match(await t('#body'), /Panel saw is down for 3 workdays/);
    await p.fill('#days', '9'); await p.waitForFunction(() => /down for 9 workdays/.test(document.querySelector('#body h2').innerText));
    await go(p, 'board'); await p.locator('.blk').first().click(); await p.click('#body [data-try]'); assert.match(await t('#banner'), /takes 2 workdays longer/);
    await p.click('#foot [data-do=plan]'); await p.click('#foot [data-do=skip]'); assert.match(await t('#body'), /How it got there/);
  },
  // Start with nothing, type in work by hand, and try to save mistakes.
  async hand(p, t) {
    await p.selectOption('#space', 'mine'); await p.selectOption('#words', 'floor'); await p.click('[data-new=job]');
    const today = await p.locator('[data-f=start]').inputValue(), work = n => { const d = new Date(today + 'T00:00Z'); while (n > 0 || [0, 6].includes(d.getUTCDay())) { d.setUTCDate(d.getUTCDate() + 1); if (![0, 6].includes(d.getUTCDay())) n--; if (n <= 0 && ![0, 6].includes(d.getUTCDay())) break; } return d.toISOString().slice(0, 10); };
    await p.click('#ok'); assert.match(await t('#formerr'), /needs a name/);
    await p.fill('[name=name]', '<img src=x onerror=alert(1)> brackets'); await p.fill('[name=promised]', work(6)); await p.fill('[data-f=name]', 'Cut'); await p.fill('[data-f=start]', work(2)); await p.fill('[data-f=days]', '2');
    await p.selectOption('[data-f=crew]', '+'); await p.keyboard.type('Saw 1'); await p.keyboard.press('Enter');
    await p.click('[data-do=addop]'); const two = p.locator('#ops .op[data-id]').nth(1); await two.locator('[data-f=name]').fill('Pack'); await two.locator('[data-f=crew]').selectOption({ label: 'Saw 1' });
    const right = await two.locator('[data-f=start]').inputValue(); await two.locator('[data-f=start]').fill(work(2)); await p.click('#ok'); assert.match(await t('#formerr'), /before step 1 is done|booked twice/);
    await two.locator('[data-f=start]').fill(right); await p.click('#ok'); assert.equal(await p.locator('#dlg').isVisible(), false, await t('#dlg'));
    assert.equal(await p.locator('main img, aside img').count(), 0); assert.match(await t('#say'), /Your job is on time/);
    await go(p, 'board'); await p.click('[data-new=order]'); await p.fill('[name=id]', 'P1'); await p.selectOption('[name=supplier]', '+'); await p.keyboard.type('Bolt Co'); await p.keyboard.press('Enter'); await p.fill('[name=due]', work(3)); await p.click('#ok');
    assert.match(await t('#formerr'), /at least a day before/); await p.fill('[name=due]', work(1)); await p.click('#ok'); assert.equal(await p.locator('#dlg').isVisible(), false, await t('#dlg'));
    // On a phone the details stay closed after a save, so the menu is free.
    if (!await p.locator('#side').isVisible()) await p.click('#main [data-sel=P1]');
    await p.click('#body [data-try]'); assert.match(await t('#banner'), /1 job will be late/); await p.click('#foot [data-do=plan]'); await p.click('#foot [data-do=skip]'); await p.click('#foot [data-do=commit]'); assert.match(await t('#body'), /Hello, a delay/);
    await p.reload(); assert.match(await t('#say'), /1 job already planned late/);
    await go(p, 'records'); await p.click('[data-kind=crew]'); await p.click('#rows [data-sel]'); await p.click('#body [data-edit]'); await p.click('[data-do=delete]'); assert.match(await t('#formerr'), /still has steps/); await p.click('[data-do=closedlg]');
    await p.click('[data-kind=job]'); await p.click('#rows [data-sel]'); await p.click('#body [data-edit]'); await p.click('[data-do=delete]'); await go(p, 'board'); assert.match(await t('#main'), /Put in your own work/); await p.click('#undo'); assert.match(await t('#banner'), /1 job already|Your job/);
  },
  // Load files: a broken one is refused, unclear names are asked about, and what comes out can go back in.
  async load(p, t) {
    await p.clock.setFixedTime(new Date('2027-01-11T17:00:00')); await p.reload();
    await go(p, 'data'); await p.setInputFiles('#files', K.map(k => ({ name: k + '.csv', mimeType: 'text/csv', buffer: Buffer.from(k === 'orders' ? csv(k).replace('2027-01-12,1890', ',1890') : csv(k)) })));
    await p.waitForFunction(() => /crews table/.test(document.getElementById('filesaid').textContent)); await p.selectOption('#rawwords', 'jobs'); await p.selectOption('#rawweek', '5'); await p.click('[data-do=load]');
    assert.match(await t('#result'), /Deliveries, row 3: Due is blank/); await p.fill('#t-orders', csv('orders')); await p.click('[data-do=load]');
    for (const a of await p.locator('#result label').all()) { const s = await a.innerText(); await a.locator('select').selectOption(/PO-2203/.test(s) ? { label: 'Marisol Reyes bath' } : /PO-2220/.test(s) ? { label: 'Mateo Reyes kitchen' } : { index: 1 }); }
    await p.click('[data-do=answer]'); assert.match(await t('#say'), /Everything is on time 8 jobs/);
    await go(p, 'data'); assert.match(await t('#main'), /Every link holds/);
    const got = {}; for (const k of K) { const [f] = await Promise.all([p.waitForEvent('download'), p.click(`[data-out=${k}]`)]); got[k] = fs.readFileSync(await f.path(), 'utf8'); }
    for (const k of K) await p.fill('#t-' + k, got[k].replace(/^\uFEFF/, '')); await p.click('[data-do=load]'); assert.match(await t('#say'), /Everything is on time 8 jobs/);
    // Two days later an order is still not here, though its step should have begun.
    await p.clock.setFixedTime(new Date('2027-01-14T17:00:00')); await p.reload(); await p.click('#hero [data-open=what]'); assert.match(await t('#body'), /Did these arrive/);
    await p.locator('[data-try*="PO-2202"]').first().click(); assert.match(await t('#say'), /(jobs? will be late|moves?,).*Zellige.*3 workdays late/); if (await p.locator('#hero [data-do=plan]').count()) { await p.click('#hero [data-do=plan]'); await p.click('#hero [data-do=skip]'); } await p.click('#hero [data-do=commit]'); assert.match(await t('#say'), /Saved/);
    await go(p, 'data'); await p.click('[data-do=reset]'); await go(p, 'board'); assert.match(await t('#main'), /Put in your own work/);
  },
  // The 3D map: it draws, turns, and a tap finds the thing under it. The three questions lead to an answer.
  async stage(p, t) {
    await p.waitForTimeout(3800); /* until the red has spread */ const c = p.locator('#stage canvas'), b = await c.boundingBox(), found = new Set();
    const lit = () => c.evaluate(e => { const d = e.getContext('2d').getImageData(0, 0, e.width, e.height).data; let red = 0; for (let i = 0; i < d.length; i += 4) if (d[i] > 150 && d[i + 1] < 90 && d[i + 2] < 110) red++; return red; });
    const before = await lit(); assert.ok(before > 300, 'red ' + before);
    for (let y = .25; y < .75; y += b.width > 820 ? .06 : .1) for (let x = b.width > 820 ? .36 : .08; x < .95; x += b.width > 820 ? .06 : .09) { if (await p.locator('#side').isVisible()) await p.click('[data-do=shut]'); await c.click({ position: { x: b.width * x, y: b.height * y }, force: true }).catch(() => {}); if (await p.locator('#body h2').count()) found.add(await t('#body h2 >> nth=0')); }
    assert.ok(found.size >= 6, [...found].join());
    if (await p.locator('#side').isVisible()) await p.click('[data-do=shut]');
    if (await p.locator('[data-cam=in]').isVisible()) { await p.click('[data-cam=in]'); await p.click('[data-cam=reset]'); } await c.focus(); await p.keyboard.press('ArrowLeft');
    // A finger can turn the map in every direction, and two fingers zoom. The browser must not take the drag for a page scroll.
    const cdp = await p.context().newCDPSession(p), pic = () => c.evaluate(e => e.toDataURL().length + e.toDataURL().slice(-4000)), touch = (type, l) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: l.map(([x, y], id) => ({ x, y, id })) });
    await c.evaluate(e => { window.lost = 0; e.addEventListener('pointercancel', () => lost++); }); const X = b.x + b.width * .55, Y = b.y + b.height * .5;
    for (const f of [k => [[X, Y + k * 90]], k => [[X + k * 90, Y + k * 90]], k => [[X - 20 - k * 50, Y], [X + 20 + k * 50, Y]]]) { const was = await pic(); await touch('touchStart', f(0)); for (let i = 1; i < 11; i++) await touch('touchMove', f(i / 10)); await touch('touchEnd', []); await p.waitForTimeout(500); assert.notEqual(await pic(), was); }
    assert.equal(await p.evaluate(() => lost), 0); await p.click('[data-cam=reset]'); await p.waitForTimeout(700);
    await p.click('[data-flat=true]'); assert.ok(await p.locator('.node').count() > 20); await p.click('[data-flat=false]');
    await p.click('#hero [data-do=plan]'); await p.waitForFunction(() => /1 job late, not 10/.test(document.getElementById('say').innerText)); await p.waitForTimeout(900); assert.ok(await lit() < before);
    await p.click('#hero [data-do=drop]');
    for (const [k, says] of [['order', /5 workdays late/], ['crew', /is down for 3/], ['step', /takes 2 workdays longer/]]) { await wrong(p, k); assert.match(await t('#say'), says); await p.click('#hero [data-do=drop]'); }
    // Leaving in the middle of a search stops it.
    await wrong(p, 'crew'); await p.click('#hero [data-do=plan]'); await p.selectOption('#space', 'remodeler'); await p.waitForTimeout(1200); assert.match(await t('#say'), /Zellige/); assert.equal(await p.locator('.trail').count(), 0);
  },
  // The tour uses a copy of the example, so it never touches what is open.
  async tour(p, t) {
    const kept = () => p.evaluate(() => { const v = JSON.parse(localStorage.getItem('slipboard-1')); return [v.cur, Object.keys(v.spaces).join(), JSON.stringify(v.spaces.wedding.ev)]; });
    const was = await kept(); await p.click('[data-do=help]'); await p.click('[data-do=tour]'); assert.match(await t('#tour'), /This is a wedding/);
    await p.click('[data-leg="1"]'); await p.click('[data-leg="2"]'); assert.deepEqual(await kept(), was); await p.waitForFunction(() => /Every promise is kept, for \$85/.test(document.getElementById('tour').innerText));
    await p.click('[data-leg="3"]'); await p.click('.go[data-leg="4"]'); assert.deepEqual(await kept(), was); assert.match(await t('#say'), /7 parts will be late/);
    await p.click('[data-do=help]'); await p.click('[data-do=tour]'); await p.click('[data-leg="1"]'); await p.reload(); assert.match(await t('#say'), /7 parts will be late/); assert.equal(await p.locator('#dlg').isVisible(), false);
    // The very first visit ends on a calm schedule, ready to try.
    await p.evaluate(() => localStorage.clear()); await p.goto(url + '?new'); await p.click('[data-do=tour]'); await p.click('[data-leg="1"]'); await p.click('[data-leg="2"]'); await p.click('[data-leg="3"]'); assert.match(await p.evaluate(() => document.getElementById('say').textContent), /Every part is on time again/); await p.click('.go[data-leg="4"]'); assert.match(await t('#say'), /Everything is on time/);
  },
  // The wedding: weekends count, people instead of machines, and a loosely worded note.
  async wedding(p, t) {
    asked.add(p);
    assert.match(await t('#say'), /7 parts will be late White fabric is 5 days late\.$/); await p.click('#hero [data-do=plan]'); await p.click('#hero [data-do=skip]', { timeout: 2000 }).catch(() => {}); /* or the search is over already */ assert.match(await t('#say'), /Every part is on time again 2 changes. Costs \$85/);
    await p.click('#hero [data-do=commit]'); assert.match(await t('#body'), /Tell Mom: .*starts May 23/); await p.click('#body [data-do=notes]'); await p.waitForFunction(() => /is ready/.test(document.getElementById('nreader').textContent)); await p.click('[data-do=noteex]'); await p.waitForFunction(() => /out of date/.test(document.getElementById('nout').innerText)); assert.match(await t('#nout'), /tailor measures.*Read by Six Eyes/); await p.click('.notes .b:text-is("Close")');
    await go(p, 'data'); assert.match(await t('#main'), /No person is booked twice/); await go(p, 'records'); assert.match(await t('#main'), /Parts 13 Tasks 27 Deliveries 11 Shops 10 People 8/); assert.doesNotMatch(await t('body'), /machine|crew|workday|\bjob|\border/i);
  },
  // Any other plan, in the person's own words.
  async own(p, t) {
    await p.selectOption('#space', 'mine'); assert.equal(await p.locator('#words').inputValue(), 'any'); await p.click('[data-fold=own2] summary'); for (const [k, v] of [['job', 'Room'], ['crew', 'Helper'], ['order', 'Box']]) { await p.fill(`[data-name=${k}]`, v); await p.locator(`[data-name=${k}]`).blur(); }
    await p.click('[data-new=job]'); assert.match(await t('#dlg'), /Add room.*Tasks, one after another.*Helper/i); const today = await p.locator('[data-f=start]').inputValue(), on = n => new Date(Date.parse(today) + n * 864e5).toISOString().slice(0, 10);
    // Nine days in a row cross a weekend, whatever today is.
    await p.fill('[name=name]', 'Kitchen'); await p.fill('[name=promised]', on(9)); await p.fill('[data-f=name]', 'Pack it'); await p.fill('[data-f=start]', on(1)); await p.fill('[data-f=days]', '9'); await p.selectOption('[data-f=crew]', '+'); await p.keyboard.type('Sam'); await p.keyboard.press('Enter'); await p.click('#ok');
    assert.match(await t('#say'), /Your room is on time 1 room, 0 boxes/); if (await p.locator('[data-do=shut]').isVisible()) await p.click('[data-do=shut]'); await wrong(p, 'crew'); assert.match(await t('#say'), /1 room will be late Sam is away for 3 days/);
    await p.reload(); assert.match(await t('#say'), /1 room will be late/); await go(p, 'data'); await p.click('[data-fold=own2] summary'); await p.fill('[data-name=job]', 'Move'); await p.locator('[data-name=job]').blur(); await go(p, 'map'); assert.match(await t('#say'), /1 move will be late/);
  },
  // A house move: cleaning waits for the truck, which waits for the boxes.
  async move(p, t) {
    await p.selectOption('#space', 'mine'); const add = async (goal, task, who, n, days, wait) => {
      if (await p.locator('#rail [data-view=records]').isVisible() && await p.locator('.card [data-new=job]').count() === 0) { await go(p, 'records'); await p.click('[data-new=job]'); } else await p.click('[data-new=job]');
      await p.fill('[name=name]', goal); await p.fill('[data-f=name]', task); const o = await p.locator('[data-f=crew] option').allInnerTexts();
      if (o.includes(who)) await p.selectOption('[data-f=crew]', { label: who }); else { await p.selectOption('[data-f=crew]', '+'); await p.keyboard.type(who); await p.keyboard.press('Enter'); }
      await p.fill('[data-f=start]', on(n)); await p.fill('[data-f=days]', String(days)); if (wait) await p.selectOption('[data-after] >> nth=0', { index: wait }); await p.fill('[name=promised]', on(n + days + 1)); if (pics && wait) await p.screenshot({ path: `${pics}/wait-form-${p.viewportSize().width}.jpg`, type: 'jpeg', quality: 80 }); await p.click('#ok');
    };
    const today = await p.evaluate(() => new Date().toLocaleDateString('en-CA')), on = n => new Date(Date.parse(today) + n * 864e5).toISOString().slice(0, 10);
    await add('Packing', 'Pack the boxes', 'Me', 0, 2); if (await p.evaluate(() => innerWidth <= 820)) assert.equal(await p.locator('#side').isVisible(), false);
    await add('Truck', 'Load the truck', 'Me', 3, 1); await add('Old place', 'Clean', 'Dana', 1, 1, 2);
    // The start moved to the day after the truck by itself.
    await go(p, 'records'); await p.click('[data-kind=step]'); assert.match(await t('#rows'), /Clean Old place Dana .* Load the truck/); await p.click('#rows [data-sel] >> text=Load the truck >> nth=0'); assert.match(await t('#body'), /Waiting for it .*Clean/i); if (await p.locator('[data-do=shut]').isVisible()) await p.click('[data-do=shut]');
    await go(p, 'map'); await wrong(p, 'crew'); assert.match(await t('#say'), /late|time/); await p.click('#hero [data-open=what]'); if (pics) await p.screenshot({ path: `${pics}/wait-map-${p.viewportSize().width}.jpg`, type: 'jpeg', quality: 80 });
    if (await p.locator('[data-do=shut]').isVisible()) await p.click('[data-do=shut]'); await go(p, 'data'); assert.match(await t('#main'), /Every link holds/);
  },
  // Every order, crew and step, short and long, in every view: no broken text and no sideways scroll.
  async sweep(p) {
    for (const space of ['wedding', 'factory', 'remodeler']) { await p.selectOption('#space', space);
      const bad = await p.evaluate(() => { const out = [], $ = i => document.getElementById(i), look = w => { if (/undefined|NaN|null|Infinity|\[object/.test(document.body.innerText)) out.push(w); if (document.documentElement.scrollWidth > innerWidth) out.push('wide ' + w); };
        for (const v of ['map', 'board', 'records', 'ideas', 'data', 'log', 'more']) { if (['ideas', 'data', 'log'].includes(v)) document.querySelector('[data-view=more]').click(); document.querySelector(`[data-view=${v}]`).click(); look(v); for (const k of document.querySelectorAll('[data-by],[data-zoom],[data-kind],[data-flat]')) { document.querySelector(`[data-${Object.keys(k.dataset)[0]}="${Object.values(k.dataset)[0]}"]`).click(); look(v + Object.values(k.dataset)[0]); } }
        document.querySelector('[data-view=board]').click(); const ids = [...new Set([...document.querySelectorAll('#board [data-sel]')].map(n => n.dataset.sel))]; document.querySelector('[data-by=crew]').click(); ids.push(...new Set([...document.querySelectorAll('.line>[data-sel]')].map(n => n.dataset.sel)));
        for (const id of ids) { [...document.querySelectorAll('[data-sel]')].find(n => n.dataset.sel === id)?.click(); look(id); const b = document.querySelector('#body [data-try]'); if (b) { b.click(); look('try ' + id); $('days').value = 30; $('days').dispatchEvent(new Event('input', { bubbles: true })); look('30 ' + id); document.querySelector('[data-do=drop]').click(); } } return [out, ids.length]; });
      assert.deepEqual(bad[0], []); assert.ok(bad[1] > 30, bad[1]); }
  },
};
(async () => {
  // The page is served the way the public host does it, because its content rule depends on the address.
  const docs = path.join(__dirname, '../docs'), web = require('node:http').createServer((q, r) => { const f = q.url.split('?')[0] === '/model.js' ? 'model.js' : 'index.html'; r.setHeader('content-type', f.endsWith('js') ? 'text/javascript' : 'text/html'); fs.createReadStream(path.join(docs, f)).pipe(r); });
  await new Promise(ok => web.listen(0, '127.0.0.1', ok)); url = `http://127.0.0.1:${web.address().port}/`;
  const b = await chromium.launch({ executablePath: process.argv[3] });
  const run = async (name, width, height, colorScheme) => {
    const p = await (await b.newContext({ viewport: { width, height }, colorScheme, acceptDownloads: true })).newPage(), wrong = [];
    p.setDefaultTimeout(8000); p.on('pageerror', e => wrong.push(e.message)); p.on('console', m => m.type() === 'error' && !/ERR_FAILED/.test(m.text()) && wrong.push(m.text())); p.on('request', r => { const u = r.url(); if (/^(http|ws)/.test(u) && u.split('?')[0] !== url && !(u === url + 'model.js' && asked.has(p))) wrong.push(u); });
    await p.goto(url); await p.click('.help .b:not(.go)'); if (!['tour', 'wedding', 'own', 'move'].includes(name)) await p.selectOption('#space', 'factory'); if (pics) await p.screenshot({ path: `${pics}/app-${name}-${width}.jpg`, type: 'jpeg', quality: 80 });
    try { await flows[name](p, s => p.locator(s).innerText().then(x => x.replace(/\s+/g, ' '))); assert.deepEqual(wrong, []); console.log(name, width, 'fine'); }
    catch (e) { console.log(name, width, 'FAILED', wrong, String(e.stack).slice(0, 900)); if (pics) await p.screenshot({ path: `${pics}/fail-${name}-${width}.jpg`, type: 'jpeg', quality: 80 }); process.exitCode = 1; }
  };
  await Promise.all(Object.keys(flows).flatMap(n => [run(n, 1280, 800, 'light'), run(n, 390, 844, 'dark')]));
  await b.close(); web.close();
})();
