// Uses the app in a browser the way a person would. node tests/page.check.js <path to playwright> <path to chrome> [folder for pictures]
const fs = require('node:fs'), path = require('node:path'), assert = require('node:assert/strict');
const { chromium } = require(process.argv[2]), pics = process.argv[4];
let url; const csv = n => fs.readFileSync(path.join(__dirname, '../sample/remodeler', n + '.csv'), 'utf8');
const K = ['jobs', 'steps', 'orders', 'suppliers', 'crews'];
// On a phone three of the views sit behind More.
const go = async (p, v) => { if (await p.locator('#side').isVisible()) await p.click('[data-do=shut]'); if (!await p.locator(`#rail [data-view=${v}]`).count()) { await p.click('#rail [data-view=more]'); await p.click(`#main [data-view=${v}]`); } else await p.click(`#rail [data-view=${v}]`); };
const wrong = async (p, kind, pick) => { await p.click('[data-do=wrong]'); await byForm(p, kind); if (pick) await p.selectOption('#askwhat', { label: pick }); await p.click('[data-do=ask]'); };
const asked = new Set();
// The form under the box where people type.
const byForm = async (p, k) => { if (!await p.locator(`[data-ask=${k}]`).isVisible()) await p.click('.byform > summary'); await p.click(`[data-ask=${k}]`); };
const flows = {
  // Fix a late delivery on the floor, save it, tick off a delivery, take it all back.
  async work(p, t) {
    assert.match(await t('#say'), /10 jobs will be late.*\$9,600/);
    await p.click(':is(#hero,#weektop) [data-open=what]'); await p.click('[data-fold=own] summary'); await p.click('[data-do=keep]'); await p.click('#foot [data-do=plan]'); await p.waitForFunction(() => /Followed the links/.test(document.querySelector('#hero,#weektop').innerText)); assert.equal(await p.locator('[data-do=commit]').count(), 0); await p.click('[data-do=skip]'); assert.match(await t('#say'), /1 job late, not 10.*Costs \$1,830/); await p.click(':is(#hero,#weektop) [data-open=what]'); assert.match(await t('#body'), /31 late days down to 3, for \$1,830/); await p.click('.run summary'); assert.match(await t('#body'), /combinations tried.*booked twice/); await p.click('[data-do=keep]');
    await p.click('#foot [data-do=commit]');
    assert.match(await t('#body'), /Saved. Now do these/); assert.match(await t('#say'), /Saved.*to do now/);
    // The notes that the saved plan made wrong. Text from outside is shown as text.
    asked.add(p); await p.click('#body [data-do=notes]'); await p.click('[data-do=notecheck]'); assert.match(await t('#nout'), /Paste something/); await p.waitForFunction(() => /is ready/.test(document.getElementById('nreader').textContent)); await p.click('[data-do=noteex]'); await p.waitForFunction(() => /out of date/.test(document.getElementById('nout').innerText)); assert.match(await t('#nout'), /boxes go out.*Read by Six Eyes/); assert.match(await t('#nout'), /[1-9] lines? out of date.*starts Jan/); assert.doesNotMatch(await t('#nout'), /gloves|undefined|null/);
    await p.fill('#ntext', '<img src=x onerror=alert(1)> PO-7104 lands Jan 19\nPO-7101 lands Jan 15'); await p.click('[data-do=notecheck]'); assert.match(await t('#nout'), /1 line out of date.*<img src=x.*Jan 19 Jan 26/); assert.equal(await p.locator('#nout img').count(), 0); assert.equal(await p.evaluate(() => document.documentElement.scrollWidth > innerWidth), false); if (pics) await p.screenshot({ path: `${pics}/notes-${await p.evaluate(() => innerWidth)}.jpg`, type: 'jpeg', quality: 80 });
    await p.fill('#ntext', 'Order more gloves'); await p.click('[data-do=notecheck]'); assert.match(await t('#nout'), /No line here gives an old date/); await p.click('.notes .b:text-is("Close")');
    await p.click('#body [data-do=finished]'); assert.match(await t('#say'), /1 job already planned late/); await p.click(':is(#hero,#weektop) [data-open=what]'); await p.locator('[data-got]').first().click(); await p.locator('#body [data-try]').first().click(); await p.click(':is(#hero,#weektop) [data-do=drop]');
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
    await two.locator('[data-f=start]').fill(right); await p.click('#ok'); assert.equal(await p.locator('#dlg').evaluate(d => d.open), false, await t('#dlg'));
    assert.equal(await p.locator('main img, aside img').count(), 0); assert.match(await t('#say'), /Your job is on time/);
    await go(p, 'board'); await p.click('[data-new=order]'); await p.fill('[name=id]', 'P1'); await p.selectOption('[name=supplier]', '+'); await p.keyboard.type('Bolt Co'); await p.keyboard.press('Enter'); await p.fill('[name=due]', work(3)); await p.click('#ok');
    assert.match(await t('#formerr'), /at least a day before/); await p.fill('[name=due]', work(1)); await p.click('#ok'); assert.equal(await p.locator('#dlg').evaluate(d => d.open), false, await t('#dlg'));
    // On a phone the details stay closed after a save, so the menu is free.
    if (!await p.locator('#side').isVisible()) await p.click('#main [data-sel=P1]');
    await p.click('#body [data-try]'); assert.match(await t('#banner'), /1 job will be late/); await p.click('#foot [data-do=plan]'); await p.click('#foot [data-do=skip]'); await p.click('#foot [data-do=commit]'); assert.match(await t('#body'), /Hello, a delay/);
    await p.reload(); assert.match(await t('#say'), /1 job already planned late/);
    await go(p, 'records'); await p.click('[data-kind=crew]'); await p.click('#rows [data-sel]'); await p.click('#body [data-edit]'); await p.click('[data-do=delete]'); assert.match(await t('#formerr'), /still has steps/); await p.click('[data-do=closedlg]');
    await p.click('[data-kind=job]'); await p.click('#rows [data-sel]'); await p.click('#body [data-edit]'); await p.click('[data-do=delete]'); await go(p, 'board'); assert.match(await t('#main'), /What do you have to get done/); await p.click('#undo'); assert.match(await t('#banner'), /1 job already|Your job/);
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
    await p.clock.setFixedTime(new Date('2027-01-14T17:00:00')); await p.reload(); await p.click(':is(#hero,#weektop) [data-open=what]'); assert.match(await t('#body'), /Did these arrive/);
    await p.locator('[data-try*="PO-2202"]').first().click(); assert.match(await t('#say'), /(jobs? will be late|moves?,).*Zellige.*3 workdays late/); if (await p.locator(':is(#hero,#weektop) [data-do=plan]').count()) { await p.click('#foot [data-do=plan]'); await p.click('#foot [data-do=skip]'); } await p.click('#foot [data-do=commit]'); assert.match(await t('#say'), /Saved/);
    await go(p, 'data'); await p.click('[data-do=reset]'); await go(p, 'board'); assert.match(await t('#main'), /What do you have to get done/);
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
    await p.click(':is(#hero,#weektop) [data-do=plan]'); await p.waitForFunction(() => /1 job late, not 10/.test(document.getElementById('say').innerText)); await p.waitForTimeout(900); assert.ok(await lit() < before);
    await p.click(':is(#hero,#weektop) [data-do=drop]');
    for (const [k, says] of [['order', /5 workdays late/], ['crew', /is down for 3/], ['step', /takes 2 workdays longer/]]) { await wrong(p, k); assert.match(await t('#say'), says); await p.click(':is(#hero,#weektop) [data-do=drop]'); }
    // Leaving in the middle of a search stops it.
    await wrong(p, 'crew'); await p.click(':is(#hero,#weektop) [data-do=plan]'); await p.selectOption('#space', 'remodeler'); await p.waitForTimeout(1200); assert.match(await t('#say'), /Zellige/); assert.equal(await p.locator('.trail').count(), 0);
  },
  // The tour uses a copy of the example, so it never touches what is open.
  async tour(p, t) {
    const kept = () => p.evaluate(() => { const v = JSON.parse(localStorage.getItem('slipboard-1')); return [v.cur, Object.keys(v.spaces).join(), JSON.stringify(v.spaces.wedding.ev)]; });
    const was = await kept(); await p.click('[data-do=help]'); await p.click('[data-do=tour]'); assert.match(await t('#tour'), /This is a wedding/);
    await p.click('[data-leg="1"]'); await p.click('[data-leg="2"]'); assert.deepEqual(await kept(), was); await p.waitForFunction(() => /Every promise is kept, for \$85/.test(document.getElementById('tour').innerText));
    await p.click('[data-leg="3"]'); await p.click('.go[data-leg="4"]'); assert.match(await t('#main'), /What do you have to get done/); await p.selectOption('#space', 'wedding'); assert.equal((await kept())[2], was[2]); assert.match(await t('#say'), /7 parts will be late/);
    await p.click('[data-do=help]'); await p.click('[data-do=tour]'); await p.click('[data-leg="1"]'); await p.reload(); assert.match(await t('#say'), /7 parts will be late/); assert.equal(await p.locator('#dlg').evaluate(d => d.open), false);
    // The very first visit ends on a calm schedule, ready to try.
    await p.evaluate(() => localStorage.clear()); await p.goto(url + '?new'); await p.click('[data-do=tour]'); await p.click('[data-leg="1"]'); await p.click('[data-leg="2"]'); await p.click('[data-leg="3"]'); assert.match(await p.evaluate(() => document.getElementById('say').textContent), /Every part is on time again/); await p.click('.go[data-leg="4"]'); assert.match(await t('#main'), /What do you have to get done/); await p.selectOption('#space', 'wedding'); assert.match(await t('#say'), /Everything is on time/);
  },
  // The wedding: weekends count, people instead of machines, and a loosely worded note.
  async wedding(p, t) {
    asked.add(p);
    assert.match(await t('#say'), /7 parts will be late White fabric is 5 days late\.$/); await p.click(':is(#hero,#weektop) [data-do=plan]'); await p.click(':is(#hero,#weektop) [data-do=skip]', { timeout: 2000 }).catch(() => {}); /* or the search is over already */ assert.match(await t('#say'), /Every part is on time again 2 changes. Costs \$85/);
    await p.click(':is(#hero,#weektop) [data-do=commit]'); assert.match(await t('#body'), /Tell Mom: .*starts May 23/); await p.click('#body [data-do=notes]'); await p.waitForFunction(() => /is ready/.test(document.getElementById('nreader').textContent)); await p.click('[data-do=noteex]'); await p.waitForFunction(() => /out of date/.test(document.getElementById('nout').innerText)); assert.match(await t('#nout'), /boys get measured.*Read by Six Eyes/); await p.click('.notes .b:text-is("Close")');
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
    await go(p, 'map'); await wrong(p, 'crew'); assert.match(await t('#say'), /late|time/); await p.click(':is(#hero,#weektop) [data-open=what]'); if (pics) await p.screenshot({ path: `${pics}/wait-map-${p.viewportSize().width}.jpg`, type: 'jpeg', quality: 80 });
    if (await p.locator('[data-do=shut]').isVisible()) await p.click('[data-do=shut]'); await go(p, 'data'); assert.match(await t('#main'), /Every link holds/);
  },
  // A plan from a plain list, more added to it later, and undo.
  async quick(p, t) {
    await p.selectOption('#space', 'mine'); await p.click('[data-do=sample]'); assert.match(await t('#readout'), /I read 5 tasks in 2 goals Every date can be met/);
    await p.fill('#plan', '<img src=x onerror=alert(1)> cake, Ana, 2 days\nIce the cake, Ana, after bake'); await p.waitForFunction(() => /I read 2 tasks/.test(document.getElementById('readout').innerText)); assert.equal(await p.locator('#readout img').count(), 0);
    await p.fill('#plan', 'Party, by Friday:\n- Bake the cake, Ana, 2 days\n- Ice the cake, Ana\n- Call the guests, me'); await p.waitForFunction(() => /I read 3 tasks/.test(document.getElementById('readout').innerText)); assert.equal(await p.evaluate(() => document.activeElement.id), 'plan');
    await p.click('[data-do=makeplan]'); assert.match(await t('#say'), /1 goal|Your goal/); await go(p, 'records'); assert.match(await t('#rows'), /Party/);
    if (await p.locator('#side').isVisible()) await p.click('[data-do=shut]'); await p.click('#rail [data-view=more]'); await p.click('#main [data-view=quick]'); await p.fill('#plan', 'Clean up, Ana'); await p.waitForFunction(() => /I read 1 task/.test(document.getElementById('readout').innerText)); await p.click('[data-do=makeplan]');
    await go(p, 'records'); await p.click('[data-kind=step]'); assert.match(await t('#rows'), /Clean up/); assert.match(await t('#rows'), /Bake the cake/); await p.click('#undo'); await go(p, 'records'); await p.click('[data-kind=step]'); assert.doesNotMatch(await t('#rows'), /Clean up/); assert.match(await t('#rows'), /Bake the cake/);
  },
  // Days go by. Nothing counts as done until somebody says so.
  async days(p, t) {
    const at = async d => { await p.clock.setFixedTime(new Date(`2027-02-${d}T17:00:00`)); await p.reload(); if (await p.locator('.help').isVisible()) await p.click('.help .b:not(.go)'); }; await at('01');
    await p.selectOption('#space', 'mine'); await p.fill('#plan', 'Shed, by Feb 10:\n- Clear the ground, me, 2 days\n- Pour the base, Lee, 2 days, needs cement from Hardware Hut on Feb 2, after clear the ground\n- Build the walls, Lee, 3 days, after pour the base'); await p.waitForFunction(() => /I read 3 tasks/.test(document.getElementById('readout').innerText)); await p.click('[data-do=makeplan]'); assert.match(await t('#say'), /on time/);
    await at('03'); assert.match(await t('#say'), /1 task and 1 delivery to check/); await p.click(':is(#hero,#weektop) [data-open=what]'); assert.match(await t('#body'), /Are these done\? Clear the ground/); await p.locator('#body [data-done]').first().click(); await p.locator('#body [data-got]').first().click();
    assert.match(await t('#say'), /on time.*1 of 3 tasks done/); await p.reload(); assert.match(await t('#say'), /1 of 3 tasks done/);
    // The base takes longer than planned: it is not done two days after it should have been.
    await at('06'); assert.match(await t('#say'), /1 task to check/); await p.click(':is(#hero,#weektop) [data-open=what]'); await p.click('#body [data-try]:text-is("Not yet")'); assert.match(await t('#say'), /still needs 1 day/); if (!await p.locator('#days').isVisible()) await p.click(':is(#hero,#weektop) [data-open=what]'); await p.fill('#days', '3'); await p.waitForFunction(() => /still needs 3/.test(document.getElementById('say').innerText)); assert.match(await t('#say'), /1 goal will be late/);
    await p.click('#foot [data-do=plan]'); await p.waitForFunction(() => /take over a task|None of the moves/.test(document.getElementById('say').innerText)); await p.locator('[data-do=commit]:visible').last().click();
    // Everything saved, finished things included. Then all of it gets done.
    await p.click('#body [data-do=finished]'); await go(p, 'records'); await p.click('[data-kind=step]'); assert.match(await t('#rows'), /Clear the ground.*Done|Done.*Clear the ground/); assert.equal(await p.locator('#rows button[data-sel]').count(), 3); await p.click('[data-kind=job]'); await p.locator('#rows [data-sel]').first().click(); await p.click('#body [data-edit]'); assert.equal(await p.locator('#ops .op[data-id]').count(), 3); await p.click('#ok');
    await at('25'); assert.match(await t('#say'), /2 tasks to check/); await p.click(':is(#hero,#weektop) [data-open=what]'); await p.locator('#body [data-done]').first().click(); await p.locator('#body [data-done]').first().click(); assert.match(await t('#main'), /Everything is done All 3 tasks/); await p.reload(); assert.match(await t('#main'), /Everything is done/);
    await p.click('#main [data-view=quick]'); await p.fill('#plan', 'Paint it, me, 1 day'); await p.waitForFunction(() => /I read 1 task/.test(document.getElementById('readout').innerText)); await p.click('[data-do=makeplan]'); assert.match(await t('#say'), /3 of 4 tasks done/);
  },
  // Text that is no plan, an old plan that starts again, an order chosen by hand, and somebody who takes over.
  async rescue(p, t) {
    const says = s => p.waitForFunction(x => new RegExp(x).test(document.getElementById('readout').innerText.replace(/\s+/g, ' ')), s);
    await p.clock.setFixedTime(new Date('2027-01-04T17:00:00')); await p.reload(); await p.selectOption('#space', 'mine'); await p.fill('#plan', 'hello how are you\nthanks for everything'); await says('may not be|does not look|not a plan'); assert.doesNotMatch(await t('#readout'), /can be met/);
    await p.fill('#plan', 'Task,Start,End\nDig,2024-09-02,2024-09-04\nPour,2024-09-05,2024-09-06'); await says('These dates are from Sep 2024'); assert.match(await t('#readout'), /Jan 4 to Jan 6/); await p.fill('[data-opt=begin]', '2027-02-01'); await p.dispatchEvent('[data-opt=begin]', 'change'); await says('Feb 1 to Feb 3'); await p.check('[data-opt=keepOld]'); await says('Tasks that are not done start from today');
    await p.fill('#plan', 'Winter fair, by Jan 12:\n- Order the tent, Lena, by Jan 6\n- Print flyers, Tom, 3 days\n- Fold flyers, Tom, 3 days, after print flyers\n- Get snacks, Ana'); await says('I read 4 tasks'); assert.match(await t('#readout'), /Print flyers Tom, Jan 4 to Jan 6/);
    await p.click('[data-any=false]'); await says('Print flyers Tom, Jan 5'); await p.click('[data-any=true]'); await says('Print flyers Tom, Jan 4'); await p.click('[data-do=makeplan]');
    if (await p.locator('#side').isVisible()) await p.click('[data-do=shut]'); await p.click('[data-do=wrong]'); await byForm(p, 'crew'); const tom = await p.locator('#askwhat option').evaluateAll(l => l.find(o => /Tom/.test(o.textContent)).value); await p.selectOption('#askwhat', tom); await p.click('[data-days="10"]'); await p.click('[data-do=ask]'); assert.match(await t('#say'), /Tom is away/);
    await p.click('[data-do=plan]:visible'); if (!await p.locator('#side').isVisible()) await p.click(':is(#hero,#weektop) [data-open=what]'); await p.waitForFunction(() => /Could someone take over/.test(document.getElementById('body').innerText)); if (pics) await p.screenshot({ path: `${pics}/give-${p.viewportSize().width}.jpg`, type: 'jpeg', quality: 80 });
    await p.locator('#body section:has(h3:text-is("Could someone take over a task?")) [data-fix]').first().click(); assert.match(await t('#body'), /takes over|You take over/); if (pics) await p.screenshot({ path: `${pics}/given-${p.viewportSize().width}.jpg`, type: 'jpeg', quality: 80, fullPage: true });
    await p.locator('[data-do=commit]:visible').last().click(); await p.click('[data-do=shut]').catch(() => {}); await go(p, 'data'); assert.match(await t('#main'), /Every link holds/);
  },
  // What happened, in one sentence: it says back what it understood, and changes nothing before a tap.
  async said(p, t) {
    const tell = async (x, back) => { if (await p.locator('#side').isVisible()) await p.click('[data-do=shut]'); await p.locator('[data-do=wrong]:visible').first().click(); await p.fill('#sayit', x); await p.waitForFunction(r => new RegExp(r).test(document.getElementById('sayout').innerText.replace(/\s+/g, ' ')), back); };
    await p.clock.setFixedTime(new Date('2027-01-04T17:00:00')); await p.reload(); await p.selectOption('#space', 'mine'); await p.fill('#plan', "Fair, by Jan 23:\n- Design posters, Tom, 2 days\n- Print posters, Tom, 1 day, after design posters\n- Paint booths, Ana, 3 days\n- Set up tables, Sam and Ana, on Jan 22\n- Fair day, everyone, on Jan 23, after set up tables\n- Paint arrives Jan 6 from Hall Hardware\n- Ana is off Jan 11 to Jan 13"); await p.waitForFunction(() => /I read 5 tasks/.test(document.getElementById('readout').innerText)); assert.match(await t('#readout'), /Every date can be met/); assert.match(await t('#readout'), /Paint comes Jan 6/); await p.click('[data-do=makeplan]');
    await tell('blue whale <b>x</b>', 'did not find'); await p.click('#dlg .b:text-is("Cancel")');
    await tell('paint comes on the 8th now', 'I understood Paint .* is 2 days late.'); if (pics) await p.screenshot({ path: `${pics}/said-${p.viewportSize().width}.jpg`, type: 'jpeg', quality: 80 }); await p.click('[data-do=sayok]'); assert.match(await t('#say'), /no date is missed.*Paint is 2 days late/); await p.locator('[data-do=commit]:visible').last().click();
    // Three days of painting from Jan 9 on would run into Ana's days off, so they go on after them.
    let th = await p.evaluate(() => JSON.parse(localStorage.getItem('slipboard-1')).spaces.mine.things); const paint = th.step.find(s => s.name === 'Paint booths'); assert.deepEqual([paint.start, paint.days], ['2027-01-09', 3]); assert.match(await t('#body'), /Paint booths/);
    await p.click('#body [data-do=finished]'); await tell('Ana is sick till Thursday', 'Is Ana back on Thu, Jan 7'); await p.click('[data-pick="0"]'); assert.match(await t('#sayout'), /Ana is away for 3 days. Ana is back Jan 7/); await p.click('#dlg .b:text-is("Cancel")');
    await tell('design posters is done', 'Design posters, Fair is done'); await p.click('[data-do=sayok]'); assert.match(await t('#say'), /1 of 5 tasks done/);
    await tell('Sam will do the booths instead of Ana', 'Sam does Paint booths'); await p.click('[data-do=sayok]'); th = await p.evaluate(() => JSON.parse(localStorage.getItem('slipboard-1')).spaces.mine.things); assert.equal(th.step.find(s => s.name === 'Paint booths').crew, 'crew:sam');
    // The day of the fair is fixed. When the tables slip, it says so and never writes that the fair moves.
    await tell('tables take 2 days longer', 'Set up tables, Fair takes 2 days longer'); await p.click('[data-do=sayok]'); assert.match(await t('#say'), /will be late/); await p.locator('[data-do=commit]:visible').last().click(); if (pics) await p.screenshot({ path: `${pics}/fixed-${p.viewportSize().width}.jpg`, type: 'jpeg', quality: 80 }); assert.match(await t('#body'), /Fair day, Fair is set for Jan 23, but Set up tables, Fair is only done Jan 24/); assert.doesNotMatch(await t('#body'), /will now be ready/);
    await p.click('#undo'); await tell('fair moved to the 30th', 'Fair day, Fair is now on Jan 30'); await p.click('[data-do=sayok]'); await go(p, 'data'); assert.match(await t('#main'), /Every link holds/);
  },
  // The week, day by day, with a done button, what moved, a copied message, and the week after.
  async week(p, t) {
    await p.evaluate(() => Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async x => { window.copied = x; } } }));
    await p.clock.setFixedTime(new Date('2027-01-04T17:00:00')); await p.selectOption('#space', 'mine'); await p.fill('#plan', "Design posters, Tom, 2 days\nPrint posters, Tom, 1 day, after design posters\nPaint booths, Ana, 3 days\nPaint arrives Jan 5 from Hall Hardware\nSet up tables, Sam, on Jan 15\nSchool fair, Saturday Jan 16"); await p.waitForFunction(() => /I read 5 tasks/.test(document.getElementById('readout').innerText)); assert.match(await t('#readout'), /Everything has to be ready for School fair, Jan 16/); await p.click('[data-do=makeplan]');
    assert.match(await t('#main'), /on time.*School fair is due in 12 days, Jan 16.*The next 7 days.*Today, .*Jan 4.*Tom Design posters.*until Jan 5.*Arrives Paint.*from Hall Hardware.*Ana Paint booths.*Ana still on Paint booths/); if (pics) await p.screenshot({ path: `${pics}/week-${p.viewportSize().width}.jpg`, type: 'jpeg', quality: 80, fullPage: true });
    await p.click('[data-do=weekcopy]'); assert.match(await p.evaluate(() => window.copied), /- Tom: Design posters \(until Jan 5\)[^]*As of/);
    await p.click('[data-do=wrong]:visible'); await p.fill('#sayit', 'Tom is away for 2 days'); await p.waitForSelector('[data-do=sayok]'); await p.click('[data-do=sayok]'); if (await p.locator('[data-do=shut]').isVisible()) await p.click('[data-do=shut]'); assert.match(await t('#main'), /Tom away.*Design posters.*was Jan 4/); await p.locator('[data-do=commit]:visible').last().click(); await p.locator('[data-do=finished]:visible').last().click();
    await p.click('[data-wk="1"]'); assert.match(await t('.week'), /Jan 11 to Jan 17.*Sam Set up tables.*Everyone|Jan 11 to Jan 17.*Sam Set up tables.*School fair/); await p.click('[data-wk="0"]'); assert.match(await t('.week'), /The next 7 days/);
    await p.click('[data-do=wrong]:visible'); await p.fill('#sayit', 'the fair moved to Jan 23'); await p.waitForSelector('[data-do=sayall]'); await p.click('[data-do=sayall]'); const th = await p.evaluate(() => JSON.parse(localStorage.getItem('slipboard-1')).spaces.mine.things); assert.deepEqual(th.step.filter(s => s.on).map(s => s.start), ['2027-01-22', '2027-01-23']); assert.equal(th.job[0].promised, '2027-01-23');
    await p.clock.setFixedTime(new Date('2027-01-06T17:00:00')); await p.reload(); await p.locator('.week [data-done]').first().click(); assert.match(await t('#main'), /1 of 5 tasks done/);
  },
  // Work that is not ticked off is never called on time, late work can start sooner, and the reason a date moved is kept.
  async why(p, t) {
    const shut = async () => { if (await p.locator('#side').isVisible()) await p.click('[data-do=shut]'); }, tell = async x => { await shut(); await p.locator('[data-do=wrong]:visible').first().click(); await p.fill('#sayit', x); await p.waitForSelector('#sayout p'); };
    await p.evaluate(() => Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async x => { window.copied = x; } } })); const copied = () => p.evaluate(() => window.copied);
    await p.clock.setFixedTime(new Date('2027-01-04T17:00:00')); await p.selectOption('#space', 'mine'); await p.fill('#plan', 'Miller, by Jan 14:\n1. Demo, Joe, 2 days\n2. Plumbing, Pat, 2 days\n3. Drywall, Joe, 3 days\n4. Cabinets, Joe, 2 days\n\nOrtiz, by Jan 25:\n1. Tile, Sam, 3 days\n2. Fixtures, Pat, 1 day'); await p.waitForFunction(() => /I read 6 tasks/.test(document.getElementById('readout').innerText)); await p.click('[data-do=makeplan]');
    // Drywall comes third: ticking it asks about the two before it.
    await tell('drywall is done'); assert.match(await t('#sayout'), /These come before it and are still open: Demo, Plumbing/); await p.click('#dlg .b:text-is("Cancel")');
    await tell('Joe is sick for 6 days'); await p.click('[data-do=sayok]'); await p.locator('[data-do=commit]:visible').last().click(); await p.locator('[data-do=finished]:visible').last().click();
    await go(p, 'more'); await p.click('[data-view=log]'); assert.match(await t('#main'), /Why the dates moved Miller First due date: Jan 14.*Expected finish.*you wrote “Joe is sick for 6 days”.*Expected finish: Jan \d+ → Jan \d+.*Not proof/); if (pics) await p.screenshot({ path: `${pics}/why-${p.viewportSize().width}.jpg`, type: 'jpeg', quality: 80, fullPage: true });
    await p.click('[data-why]'); assert.match(await copied(), /^Miller: why the date moved\nFirst due date: Jan 14/); assert.doesNotMatch(await copied(), /undefined|null|NaN/);
    // Joe is well again sooner than he said: the work can start sooner, and one tap does it.
    await p.evaluate(() => { const a = JSON.parse(localStorage.getItem('slipboard-1')); for (const c of a.spaces.mine.things.crew) delete c.off; localStorage.setItem('slipboard-1', JSON.stringify(a)); }); await p.reload(); await p.click('[data-view=week]'); assert.match(await t('#main'), /could start sooner/); if (pics) await p.screenshot({ path: `${pics}/sooner-${p.viewportSize().width}.jpg`, type: 'jpeg', quality: 80, fullPage: true });
    await p.locator('[data-do=sooner]:visible').first().click(); assert.match(await t('#body'), /Joe: Demo/); await p.locator('[data-do=finished]:visible').last().click(); assert.match(await t('#say'), /on time/i);
    // Some days on, with nothing ticked.
    await p.clock.setFixedTime(new Date('2027-01-12T17:00:00')); await p.reload(); await p.evaluate(() => Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async x => { window.copied = x; } } })); await p.click('[data-view=week]'); await p.click('[data-do=weekcopy]'); assert.match(await copied(), /Not ticked off yet:\n- /); assert.match(await copied(), /Due: Miller \(\d+ tasks? not ticked off, so not sure yet\)/); await p.locator('[data-open=what]:visible').first().click(); await p.click('[data-askwho="crew:joe"]'); assert.match(await copied(), /^Hi Joe, (is this|are these) done\?\n- .*due Jan 14/); await shut(); await go(p, 'data'); assert.match(await t('#main'), /Every link holds/);
  },
  // A task keeps its own last day, a due date never moves by itself, two tabs keep each other's work, and a weekday that can't be right is shown.
  async honest(p, t) {
    const shut = async () => { if (await p.locator('#side').isVisible()) await p.click('[data-do=shut]'); }, tell = async x => { await shut(); await p.locator('[data-do=wrong]:visible').first().click(); await p.fill('#sayit', x); await p.waitForSelector('#sayout p'); }, plan = () => p.evaluate(() => JSON.parse(localStorage.getItem('slipboard-1')).spaces.mine.things);
    await p.clock.setFixedTime(new Date('2027-01-04T17:00:00')); await p.selectOption('#space', 'mine'); await p.fill('#plan', 'Garcia bath, by Jan 20:\n- Tile, Joe, 9 days\n- Order glass, Pat, by Jan 8\n- City inspection, Lee, on Jan 15, after tile\n- Set toilet, Joe, on Jan 18'); await p.waitForFunction(() => /I read 4 tasks/.test(document.getElementById('readout').innerText)); await p.click('[data-do=makeplan]');
    await tell('Pat is away for 6 days'); assert.match(await t('#sayout'), /1 task moves. Order glass has to be done by Jan 8/); await p.click('[data-do=sayok]'); assert.match(await t('#say'), /1 task will be late.*Order glass has to be done by Jan 8/); await p.locator('[data-do=drop]:visible').last().click();
    await tell('Set toilet moved to Jan 25'); assert.match(await t('#sayout'), /starts 7 days later.*1 goal will be late/); await p.click('[data-do=sayok]'); assert.match(await t('#say'), /1 goal will be late/); await p.locator('[data-do=commit]:visible').last().click(); assert.equal((await plan()).job[0].promised, '2027-01-20'); await p.click('#undo');
    await tell('City inspection moved to Jan 11'); await p.click('[data-do=sayok]'); assert.match(await t('#toast'), /can’t be on Jan 11/); assert.equal((await plan()).step.find(s => /City/.test(s.name)).start, '2027-01-15');
    const q = await p.context().newPage(); await q.clock.setFixedTime(new Date('2027-01-04T17:00:00')); await q.goto(url); await q.locator('.week [data-done]').first().click(); await p.waitForFunction(() => /1 of 4 tasks done/.test(document.body.innerText)); await shut(); await p.locator('.week [data-done]').first().click(); assert.equal((await plan()).step.filter(s => s.done).length, 2); await q.waitForFunction(() => /2 of 4 tasks done/.test(document.body.innerText)); await q.close();
    await p.click('[data-do=precheck]'); await p.fill('#ntext', 'See you Tuesday, January 6 at the house.\nThe tile comes Friday, Jan 8.'); await p.click('[data-do=notecheck]'); await p.waitForFunction(() => /fits 2026/.test(document.getElementById('nout').innerText)); assert.match(await t('#nout'), /Check this date.*Line 1.*Tuesday, January 6.*fits 2026, not 2027.*Wednesday/); if (pics) await p.screenshot({ path: `${pics}/precheck-${p.viewportSize().width}.jpg`, type: 'jpeg', quality: 80 });
  },
  // A real kind of table, pasted from a wiki. What is on the same day can move along in one tap.
  async together(p, t) {
    await p.clock.setFixedTime(new Date('2027-01-04T17:00:00')); await p.reload(); await p.selectOption('#space', 'mine'); await p.fill('#plan', '| **What** | **Who** | **When** |\n| --- | --- | --- |\n| Code Freeze | Lead | Tuesday 12th January 2027 |\n| rc.0 released | Branch Manager | Tuesday 19th January 2027 |\n| Branch created | Branch Manager | Tuesday 19th January 2027 |\n| Docs Freeze | Docs Lead | 01:00 UTC Wednesday 27th January 2027 / 17:00 PST Tuesday 26th January 2027 |\n| Final release | Lead | Monday 9th February 2027 |');
    await p.waitForFunction(() => /I read 5 tasks/.test(document.getElementById('readout').innerText)); assert.match(await t('#readout'), /Monday 9th February 2027.* can't be right. Feb 9, 2027 is a Tuesday/); await p.click('[data-do=makeplan]');
    await p.click('[data-do=wrong]:visible'); await p.fill('#sayit', 'rc.0 released moved to Jan 21'); await p.waitForSelector('[data-do=sayall]'); assert.match(await t('#sayout'), /On the same day: Branch created, Jan 19/); await p.click('[data-do=sayall]');
    const th = await p.evaluate(() => JSON.parse(localStorage.getItem('slipboard-1')).spaces.mine.things), at = Object.fromEntries(th.step.map(s => [s.name, [s.start, th.job.find(j => j.id === s.job).promised]])); assert.deepEqual(at, { 'Code Freeze': ['2027-01-12', '2027-01-12'], 'rc.0 released': ['2027-01-21', '2027-01-21'], 'Branch created': ['2027-01-21', '2027-01-21'], 'Docs Freeze': ['2027-01-26', '2027-01-26'], 'Final release': ['2027-02-09', '2027-02-09'] });
    await go(p, 'data'); assert.match(await t('#main'), /Every link holds/); await p.click('[data-view=board]'); if (pics) await p.screenshot({ path: `${pics}/together-${p.viewportSize().width}.jpg`, type: 'jpeg', quality: 80 });
  },
  // A message that gives another day than the plan. Nothing has to be changed or saved first.
  async fits(p, t) {
    await p.clock.setFixedTime(new Date('2027-01-04T17:00:00')); await p.reload(); await p.selectOption('#space', 'mine'); await p.fill('#plan', 'School fair, by Jan 23:\n- Print posters, Tom, 2 days, Jan 11\n- Paint booths, Dave, 3 days, Jan 13'); await p.waitForFunction(() => /I read 2 tasks/.test(document.getElementById('readout').innerText)); await p.click('[data-do=makeplan]');
    if (await p.locator('.next').isVisible()) { assert.match(await t('.next'), /What has to be ready School fair \d+ days? spare Jan 23/); await p.click('.next [data-sel]'); assert.match(await t('#body'), /On time, \d+ days? spare Today due Jan 23/); await p.click('[data-do=shut]'); }
    await p.click('[data-do=precheck]:visible'); await p.fill('#ntext', 'Hi all! The school fair is on Jan 24.\nTom prints the posters on Jan 12\nDave paints the booths <b>Jan 18</b>'); await p.click('[data-do=notecheck]'); const out = await t('#nout');
    assert.match(out, /2 lines do not fit your plan/); assert.match(out, /School fair\s*here Jan 24, in your plan Jan 23/); assert.match(out, /Paint booths, School fair\s*here Jan 18, in your plan Jan 13/); assert.doesNotMatch(out, /Tom prints/); if (pics) await p.screenshot({ path: `${pics}/fits-${p.viewportSize().width}.jpg`, type: 'jpeg', quality: 80 });
    await p.fill('#ntext', 'The school fair is on Jan 23.'); await p.click('[data-do=notecheck]'); assert.match(await t('#nout'), /I found no date that differs from your plan.*I can miss some/);
  },
  // The glass tabs: a tap, a slide along the bar, and a slide that ends where it began. The pill is always under the picked tab.
  async glass(p, t) {
    const page = () => p.evaluate(() => document.body.dataset.page), box = async v => { const b = await p.locator(`#rail [data-view=${v}]`).boundingBox(); return [b.x + b.width / 2, b.y + b.height / 2]; };
    const under = v => p.waitForFunction(v => { const [a, b] = [document.querySelector('#rail .pill'), document.querySelector(`#rail [data-view=${v}]`)].map(e => { const r = e.getBoundingClientRect(); return r.left + r.width / 2; }); return Math.abs(a - b) < 1; }, v);
    await under('map'); await p.click('#rail [data-view=week]'); assert.equal(await page(), 'week'); await under('week');
    const slide = async (a, b) => { const [x, y] = await box(a), [z, w] = await box(b); await p.mouse.move(x, y); await p.mouse.down(); await p.mouse.move((x + z) / 2, y, { steps: 4 }); await p.mouse.move(z, w, { steps: 4 }); await p.mouse.up(); };
    await slide('week', 'records'); assert.equal(await page(), 'records'); await under('records'); await p.click('#rail [data-view=board]'); assert.equal(await page(), 'board'); await p.click('[data-by=crew]'); await p.waitForFunction(() => { const s = document.querySelector('.seg'), a = s.querySelector('.pill').getBoundingClientRect(), b = s.querySelector('[data-by=crew]').getBoundingClientRect(); return Math.abs(a.left - b.left) < 2 && Math.abs(a.width - b.width) < 2; });
    await go(p, 'data'); await under('more'); assert.equal(await p.locator('#rail [aria-current]').count(), 1); assert.equal(await p.evaluate(() => getComputedStyle(document.querySelector('#brand .iris')).stroke), 'rgb(169, 220, 255)');
    await p.emulateMedia({ reducedMotion: 'reduce' }); assert.equal(await p.evaluate(() => getComputedStyle(document.querySelector('#brand .lid')).animationName), 'none'); await p.click('#rail [data-view=map]'); await under('map');
  },
  // The opening screen: it waits for a choice the first time, passes by itself on a later visit, and never comes back on a reload.
  async gate(p, t) {
    const shown = () => p.locator('#gate').isVisible(); assert.equal(await shown(), false); await p.reload(); assert.equal(await shown(), false);
    await p.evaluate(() => sessionStorage.clear()); await p.reload(); assert.equal(await shown(), true); assert.equal(await p.locator('#gate .acts').count(), 0); await p.waitForFunction(() => !document.getElementById('gate').open && !document.querySelector('.gate-eye')); assert.match(await t('#say'), /10 jobs will be late/);
    await p.evaluate(() => sessionStorage.clear()); await p.reload(); await p.keyboard.press('Escape'); await p.waitForFunction(() => !document.getElementById('gate').open);
    await p.evaluate(() => { sessionStorage.clear(); localStorage.clear(); }); await p.reload(); assert.match(await t('#gate'), /See everything it touches/); await p.waitForFunction(() => !document.querySelector('.spot').hidden);
    // The points can be picked, the eye can be turned, and a tap on it is not a turn.
    await p.click('[data-spot="2"]', { force: true }); assert.match(await t('#gatesay'), /7 parts of the wedding miss their date/); await p.click('[data-spot="0"]', { force: true }); assert.match(await t('#gatesay'), /fabric 5 days late/);
    const at = () => p.locator('[data-spot="1"]').evaluate(e => e.getBoundingClientRect().left), a = await at(), b = await p.locator('[data-spot="1"]').boundingBox(), [x, y] = [b.x + b.width / 2, b.y - 60]; await p.mouse.move(x, y); await p.mouse.down(); await p.mouse.move(x - 90, y, { steps: 4 }); await p.waitForFunction(a => Math.abs(document.querySelector('[data-spot="1"]').getBoundingClientRect().left - a) > 15, a); await p.mouse.up(); await p.waitForTimeout(3000); assert.equal(await shown(), true); await p.click('#gate [data-do=mine]'); assert.equal(await shown(), false); assert.match(await t('#main'), /What do you have to get done/);
    // What closed is gone after its last movement.
    await go(p, 'more'); await go(p, 'week'); await p.waitForFunction(() => document.querySelectorAll('body > div[aria-hidden]').length === 0);
    await p.evaluate(() => { sessionStorage.clear(); localStorage.clear(); }); await p.reload(); await p.click('#gate [data-do=enter]'); assert.ok(await p.locator('#stage').evaluate(s => s.offsetHeight > 400)); await p.waitForFunction(() => { const c = document.querySelector('#stage canvas'); return c && c.width > 300 && c.height > 400; }, null, { timeout: 900 });
    // The name in the corner leads back to the eye from every page, also from the tour, and the way back leads to the same page.
    await go(p, 'week'); await p.click('#brand'); assert.equal(await shown(), true); assert.match(await t('#gate'), /Back to the app/); await p.waitForFunction(() => !document.querySelector('.spot').hidden); await p.click('#gate [data-do=enter]'); assert.equal(await shown(), false); assert.equal(await p.evaluate(() => document.body.dataset.page), 'week');
    await p.click('#brand'); await p.keyboard.press('Escape'); assert.equal(await shown(), false); await p.waitForFunction(() => !document.querySelector('.gate-eye')); await go(p, 'more'); await p.click('#main [data-do=gate]'); await p.click('#gate [data-do=tour]'); assert.match(await t('#tour'), /This is a wedding/); await p.click('#brand'); assert.equal(await p.locator('#tour').isVisible(), false); assert.equal(await shown(), true); await p.click('#gate [data-do=enter]'); await p.evaluate(() => { sessionStorage.clear(); localStorage.clear(); }); await p.reload(); await p.click('#gate [data-do=tour]'); assert.match(await t('#tour'), /This is a wedding/); await p.waitForFunction(() => !document.querySelector('.gate-eye'));
  },
  // A phone in low power mode shows 30 pictures a second whatever is drawn. The eye may try fewer dots, but it has to come back sharp.
  async sharp(p) {
    await p.addInitScript(() => { let q = [], t = 0; window.requestAnimationFrame = f => q.push(f); setInterval(() => { const r = q; q = []; t += 1000 / 30; for (const f of r) f(t); }, 8); });
    await p.evaluate(() => localStorage.clear()); await p.reload(); await p.waitForSelector('.gate-eye');
    const dots = () => p.evaluate(() => { const c = document.querySelector('.gate-eye'); return c.width / innerWidth; }), full = await dots(); assert.ok(full >= 1.8, full);
    await p.waitForFunction(f => document.querySelector('.gate-eye').width / innerWidth < f * .9, full); await p.waitForFunction(f => document.querySelector('.gate-eye').width / innerWidth === f, full); await p.waitForTimeout(1500); assert.equal(await dots(), full);
  },
  // An Excel file with its own headings, columns changed by hand, and files that can't be read.
  async sheet(p, t) {
    await p.clock.setFixedTime(new Date('2027-02-01T17:00:00')); await p.reload(); await p.selectOption('#space', 'mine'); await p.setInputFiles('#planfile', path.join(__dirname, 'files/opening.xlsx')); await p.waitForFunction(() => /I read \d+ task/.test(document.getElementById('readout').innerText)); const n = +(await t('#readout')).match(/I read (\d+) task/)[1]; assert.ok(n > 3, n);
    if (pics) await p.screenshot({ path: `${pics}/sheet-${p.viewportSize().width}.jpg`, type: 'jpeg', quality: 80, fullPage: true });
    const who = p.locator('[data-col]').filter({ has: p.locator('option[value=who]:checked') }); if (await who.count()) { await who.first().selectOption('no'); assert.match(await t('#readout'), /I read/); }
    await p.setInputFiles('#planfile', { name: 'old.xls', mimeType: 'x/y', buffer: Buffer.from('x') }); await p.waitForFunction(() => /Save it as \.xlsx/.test(document.getElementById('plansaid').innerText)); await p.setInputFiles('#planfile', { name: 'bad.xlsx', mimeType: 'x/y', buffer: Buffer.from('PK not a zip') }); await p.waitForFunction(() => /could not open/.test(document.getElementById('plansaid').innerText));
    await p.click('[data-do=makeplan]'); assert.match(await t('#say'), /goal/); await go(p, 'data'); assert.match(await t('#main'), /Every link holds/);
  },
  // The plan goes to another browser by link and by file, and comes out the same.
  async keepsafe(p, t) {
    await p.selectOption('#space', 'mine'); await p.click('[data-do=sample]'); await p.click('[data-do=makeplan]'); const things = q => q.evaluate(() => JSON.stringify(JSON.parse(localStorage.getItem('slipboard-1')).spaces.mine.things)), was = await things(p); await go(p, 'data');
    await p.evaluate(() => { window.copied = ''; Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async x => { window.copied = x; } } }); }); await p.click('[data-do=link]'); await p.waitForFunction(() => window.copied); const link = await p.evaluate(() => window.copied); assert.ok(link.startsWith(url + '#plan='), link.slice(0, 80));
    const save = async k => { const [f] = await Promise.all([p.waitForEvent('download'), p.click(`[data-do=${k}]`)]); return fs.readFileSync(await f.path()); }, file = await save('copyfile'), cal = String(await save('calendar')); assert.match(cal, /^BEGIN:VCALENDAR\r\n/); assert.equal(cal.match(/BEGIN:VEVENT/g).length, 8); assert.ok(cal.split('\r\n').every(l => Buffer.byteLength(l) <= 75));
    const other = await (await p.context().browser().newContext({ viewport: p.viewportSize() })).newPage(); await other.goto(link); await other.click('[data-do=openshared]'); assert.equal(await things(other), was); assert.equal(await other.evaluate(() => location.hash), ''); await other.reload(); assert.equal(await things(other), was);
    // A broken link says so, and changes nothing.
    await other.goto(link.slice(0, -30)); await other.waitForSelector('#dlg[open]'); assert.match(await other.innerText('#dlg'), /does not work/); await other.click('#dlg .b'); assert.equal(await things(other), was);
    await go(p, 'data'); await p.click('#main [data-do=addlist]'); await p.setInputFiles('#planfile', { name: 'argus-plan.json', mimeType: 'application/json', buffer: Buffer.from(String(file).replace('"name":"Me"', '"name":"<img src=x>"')) }); await p.waitForFunction(() => /<img/.test(localStorage.getItem('slipboard-1'))); await go(p, 'records'); await p.click('[data-kind=crew]'); assert.equal(await p.locator('#rows img').count(), 0);
    await go(p, 'data'); await p.click('#main [data-do=addlist]'); await p.setInputFiles('#planfile', { name: 'x.json', mimeType: 'application/json', buffer: Buffer.from('{"argus":1,"things":{"job":[{}],"step":[],"crew":[],"supplier":[],"order":[]}}') }); await p.waitForFunction(() => /not a copy/.test(document.getElementById('plansaid').innerText));
  },
  // Two tasks at once for one person: the form offers to move them. Also a trip that starts next week, and any order.
  async clash(p, t) {
    await p.clock.setFixedTime(new Date('2027-02-01T17:00:00')); await p.reload(); await p.selectOption('#space', 'mine'); await p.fill('#plan', 'Garden, by Feb 20:\n- Dig, Lee, 4 days\n- Plant, Lee, 3 days'); await p.waitForFunction(() => /I read 2 tasks/.test(document.getElementById('readout').innerText)); await p.click('[data-do=makeplan]');
    await go(p, 'records'); await p.click('[data-new=job]'); await p.fill('[name=name]', 'Fence'); await p.fill('[data-f=name]', 'Posts'); await p.fill('[data-f=days]', '2'); await p.selectOption('[data-f=crew]', { label: 'Lee' }); await p.fill('[data-f=start]', '2027-02-02'); await p.fill('[name=promised]', '2027-02-20'); await p.click('#ok'); assert.match(await t('#formerr'), /I can move the dates/);
    await p.click('[data-do=autodate]'); assert.equal(await p.locator('[data-f=start]').first().inputValue(), '2027-02-08'); await p.fill('[data-f=start]', '2027-02-02'); await p.click('#ok'); await p.click('[data-do=repair]'); assert.equal(await p.locator('#dlg').evaluate(d => d.open), false, await t('#dlg')); const plan = () => p.evaluate(() => JSON.parse(localStorage.getItem('slipboard-1')).spaces.mine.things); { const l = (await plan()).step.sort((a, b) => a.start < b.start ? -1 : 1), end = s => new Date(Date.parse(s.start) + s.days * 864e5).toISOString().slice(0, 10); assert.equal(l.length, 3); for (let i = 1; i < 3; i++) assert.ok(end(l[i - 1]) <= l[i].start, JSON.stringify(l)); }
    // Lee can do several things at once: the same dates are fine then.
    if (await p.locator('#side').isVisible()) await p.click('[data-do=shut]'); await p.click('[data-kind=crew]'); await p.locator('#rows [data-sel]').first().click(); await p.click('#body [data-edit]'); await p.check('[name=many]'); await p.click('#ok'); assert.equal((await plan()).crew[0].many, true);
    if (await p.locator('#side').isVisible()) await p.click('[data-do=shut]'); await go(p, 'map'); await p.click('[data-do=wrong]'); await byForm(p, 'crew'); await p.fill('#askfrom', '2027-02-05'); await p.click('[data-do=ask]'); assert.match(await t('#say'), /Lee is away for \d+ days from Feb 5/);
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
    p.setDefaultTimeout(8000); p.setDefaultNavigationTimeout(25000); p.on('pageerror', e => wrong.push(e.message)); p.on('console', m => m.type() === 'error' && !/ERR_FAILED/.test(m.text()) && wrong.push(m.text())); p.on('request', r => { const u = r.url(); if (/^(http|ws)/.test(u) && u.split('?')[0] !== url && !(u === url + 'model.js' && asked.has(p))) wrong.push(u); });
    await p.goto(url); await p.click('.help .b:not(.go)'); if (!['tour', 'wedding', 'own', 'move', 'quick', 'days', 'sheet', 'keepsafe', 'clash'].includes(name)) await p.selectOption('#space', 'factory'); if (pics) await p.screenshot({ path: `${pics}/app-${name}-${width}.jpg`, type: 'jpeg', quality: 80 });
    try { await flows[name](p, s => p.locator(s).innerText().then(x => x.replace(/\s+/g, ' '))); assert.deepEqual(wrong, []); console.log(name, width, 'fine'); }
    catch (e) { console.log(name, width, 'FAILED', wrong, String(e.stack).slice(0, 900)); if (pics) await p.screenshot({ path: `${pics}/fail-${name}-${width}.jpg`, type: 'jpeg', quality: 80 }); process.exitCode = 1; }
    await p.context().close();
  };
  // Six at a time, because without a graphics chip every open page draws its eye on the processor.
  const todo = Object.keys(flows).flatMap(n => [[n, 1280, 800, 'light'], [n, 390, 844, 'dark']]);
  // The check on sharpness draws without a pause, so it goes last and alone.
  const last = todo.filter(x => x[0] === 'sharp'), rest = todo.filter(x => x[0] !== 'sharp');
  await Promise.all(Array.from({ length: 6 }, async () => { while (rest.length) await run(...rest.shift()); })); for (const x of last) await run(...x);
  await b.close(); web.close();
})();
