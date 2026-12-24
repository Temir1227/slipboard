// Uses the app in a browser the way a person would. node tests/page.check.js <path to playwright> <path to chrome> [folder for pictures]
const fs = require('node:fs'), path = require('node:path'), assert = require('node:assert/strict');
const { chromium } = require(process.argv[2]), pics = process.argv[4];
const url = 'file://' + path.join(__dirname, '../docs/index.html'), csv = n => fs.readFileSync(path.join(__dirname, '../sample/remodeler', n + '.csv'), 'utf8');
const K = ['jobs', 'steps', 'orders', 'suppliers', 'crews'];
const flows = {
  // Fix a late delivery on the floor, save it, tick off a delivery, take it all back.
  async work(p, t) {
    assert.match(await t('#banner'), /10 of 12/);
    await p.click('[data-do=keep]'); await p.click('[data-do=plan]'); assert.match(await t('#body'), /combinations tried/); await p.click('[data-do=keep]');
    const late = await p.locator('.fig.hot b').first().innerText(); await p.click('[data-do=commit]');
    assert.match(await t('#body'), /Saved. Now do these/); assert.match(await t('#banner'), new RegExp('^' + late + ' work order'));
    await p.click('[data-do=finished]'); await p.locator('[data-got]').first().click(); await p.locator('[data-try]').first().click(); await p.click('[data-do=drop]');
    await p.reload(); await p.click('[data-view=log]'); assert.equal(await p.locator('[data-back]').count(), 2);
    await p.click('#undo'); await p.click('#undo'); assert.equal(await p.locator('#undo').isDisabled(), true);
    await p.click('[data-view=board]'); assert.match(await t('#banner'), /All 12 work orders on time/);
    await p.click('[data-view=ideas]'); assert.equal(await p.locator('[data-idea]').count(), 2); await p.click('[data-idea="1"]'); assert.match(await t('#banner'), /What if/);
    // A machine that breaks down, a step that runs long, and the search.
    await p.fill('#q', 'panel saw'); await p.press('#q', 'Enter'); await p.click('#body [data-try]'); assert.match(await t('#banner'), /Panel saw is down for 3 workdays/);
    await p.fill('#days', '9'); await p.waitForFunction(() => /9 workdays/.test(document.getElementById('banner').innerText));
    await p.locator('.blk').first().click(); await p.click('#body [data-try]'); assert.match(await t('#banner'), /takes 2 workdays longer/);
  },
  // Start with nothing, type in work by hand, and try to save mistakes.
  async hand(p, t) {
    await p.selectOption('#space', 'mine'); await p.click('[data-new=job]');
    const today = await p.locator('[data-f=start]').inputValue(), work = n => { const d = new Date(today + 'T00:00Z'); while (n > 0 || [0, 6].includes(d.getUTCDay())) { d.setUTCDate(d.getUTCDate() + 1); if (![0, 6].includes(d.getUTCDay())) n--; if (n <= 0 && ![0, 6].includes(d.getUTCDay())) break; } return d.toISOString().slice(0, 10); };
    await p.click('#ok'); assert.match(await t('#formerr'), /needs a name/);
    await p.fill('[name=name]', '<img src=x onerror=alert(1)> brackets'); await p.fill('[name=promised]', work(6)); await p.fill('[data-f=name]', 'Cut'); await p.fill('[data-f=start]', work(2)); await p.fill('[data-f=days]', '2');
    await p.selectOption('[data-f=crew]', '+'); await p.keyboard.type('Saw 1'); await p.keyboard.press('Enter');
    await p.click('[data-do=addop]'); const two = p.locator('#ops .op[data-id]').nth(1); await two.locator('[data-f=name]').fill('Pack'); await two.locator('[data-f=crew]').selectOption({ label: 'Saw 1' });
    const right = await two.locator('[data-f=start]').inputValue(); await two.locator('[data-f=start]').fill(work(2)); await p.click('#ok'); assert.match(await t('#formerr'), /before operation 1 is done|booked twice/);
    await two.locator('[data-f=start]').fill(right); await p.click('#ok'); assert.equal(await p.locator('#dlg').isVisible(), false, await t('#dlg'));
    assert.equal(await p.locator('main img, aside img').count(), 0); assert.match(await t('#banner'), /Your work order is on time/);
    await p.click('[data-new=order]'); await p.fill('[name=id]', 'P1'); await p.selectOption('[name=supplier]', '+'); await p.keyboard.type('Bolt Co'); await p.keyboard.press('Enter'); await p.fill('[name=due]', work(3)); await p.click('#ok');
    assert.match(await t('#formerr'), /at least a day before/); await p.fill('[name=due]', work(1)); await p.click('#ok'); assert.equal(await p.locator('#dlg').isVisible(), false, await t('#dlg'));
    await p.click('#body [data-try]'); assert.match(await t('#banner'), /1 of 1/); await p.click('[data-do=commit]'); assert.match(await t('#body'), /Hello, a delay/);
    await p.reload(); assert.match(await t('#banner'), /1 work order already planned past/);
    await p.click('[data-view=records]'); await p.click('[data-kind=crew]'); await p.click('#rows [data-sel]'); await p.click('#body [data-edit]'); await p.click('[data-do=delete]'); assert.match(await t('#formerr'), /still has operations/); await p.click('[data-do=closedlg]');
    await p.click('[data-kind=job]'); await p.click('#rows [data-sel]'); await p.click('#body [data-edit]'); await p.click('[data-do=delete]'); await p.click('[data-view=board]'); assert.match(await t('#main'), /Put in your own work/); await p.click('#undo'); assert.match(await t('#banner'), /1 work order|Your work order/);
  },
  // Load files: a broken one is refused, unclear names are asked about, and what comes out can go back in.
  async load(p, t) {
    await p.clock.setFixedTime(new Date('2027-01-11T17:00:00')); await p.reload();
    await p.click('[data-view=data]'); await p.setInputFiles('#files', K.map(k => ({ name: k + '.csv', mimeType: 'text/csv', buffer: Buffer.from(k === 'orders' ? csv(k).replace('2027-01-12,1890', ',1890') : csv(k)) })));
    await p.waitForFunction(() => /crews table/.test(document.getElementById('filesaid').textContent)); await p.selectOption('#rawwords', 'jobs'); await p.click('[data-do=load]');
    assert.match(await t('#result'), /Orders, row 3: Due is blank/); await p.fill('#t-orders', csv('orders')); await p.click('[data-do=load]');
    for (const a of await p.locator('#result label').all()) { const s = await a.innerText(); await a.locator('select').selectOption(/PO-2203/.test(s) ? { label: 'Marisol Reyes bath' } : /PO-2220/.test(s) ? { label: 'Mateo Reyes kitchen' } : { index: 1 }); }
    await p.click('[data-do=answer]'); assert.match(await t('#banner'), /All 8 jobs on time/);
    await p.click('[data-view=data]'); assert.match(await t('#main'), /Every link holds/);
    const got = {}; for (const k of K) { const [f] = await Promise.all([p.waitForEvent('download'), p.click(`[data-out=${k}]`)]); got[k] = fs.readFileSync(await f.path(), 'utf8'); }
    for (const k of K) await p.fill('#t-' + k, got[k].replace(/^\uFEFF/, '')); await p.click('[data-do=load]'); assert.match(await t('#banner'), /All 8 jobs on time/);
    // Two days later an order is still not here, though its step should have begun.
    await p.clock.setFixedTime(new Date('2027-01-14T17:00:00')); await p.reload(); assert.match(await t('#body'), /Did these arrive/);
    await p.locator('[data-try*="PO-2202"]').first().click(); assert.match(await t('#banner'), /Zellige.*3 workdays late/); assert.doesNotMatch(await t('#banner'), /^0 of/); await p.click('[data-do=commit]'); assert.match(await t('#banner'), /job/);
    await p.click('[data-view=data]'); await p.click('[data-do=reset]'); await p.click('[data-view=board]'); assert.match(await t('#main'), /Put in your own work/);
  },
  // Every order, crew and step, short and long, in every view: no broken text and no sideways scroll.
  async sweep(p) {
    for (const space of ['factory', 'remodeler']) { await p.selectOption('#space', space);
      const bad = await p.evaluate(() => { const out = [], $ = i => document.getElementById(i), look = w => { if (/undefined|NaN|null|Infinity|\[object/.test(document.body.innerText)) out.push(w); if (document.documentElement.scrollWidth > innerWidth) out.push('wide ' + w); };
        for (const v of ['board', 'graph', 'records', 'ideas', 'data', 'log']) { document.querySelector(`[data-view=${v}]`).click(); look(v); for (const k of document.querySelectorAll('[data-by],[data-zoom],[data-kind]')) { document.querySelector(`[data-${Object.keys(k.dataset)[0]}="${Object.values(k.dataset)[0]}"]`).click(); look(v + Object.values(k.dataset)[0]); } }
        document.querySelector('[data-view=board]').click(); const ids = [...new Set([...document.querySelectorAll('#board [data-sel]')].map(n => n.dataset.sel))]; document.querySelector('[data-by=crew]').click(); ids.push(...new Set([...document.querySelectorAll('.line>[data-sel]')].map(n => n.dataset.sel)));
        for (const id of ids) { [...document.querySelectorAll('[data-sel]')].find(n => n.dataset.sel === id)?.click(); look(id); const b = document.querySelector('#body [data-try]'); if (b) { b.click(); look('try ' + id); $('days').value = 30; $('days').dispatchEvent(new Event('input', { bubbles: true })); look('30 ' + id); document.querySelector('[data-do=drop]').click(); } } return [out, ids.length]; });
      assert.deepEqual(bad[0], []); assert.ok(bad[1] > 40); }
  },
};
(async () => {
  const b = await chromium.launch({ executablePath: process.argv[3] });
  const run = async (name, width, height, colorScheme) => {
    const p = await (await b.newContext({ viewport: { width, height }, colorScheme, acceptDownloads: true })).newPage(), wrong = [];
    p.setDefaultTimeout(8000); p.on('pageerror', e => wrong.push(e.message)); p.on('console', m => m.type() === 'error' && wrong.push(m.text())); p.on('request', r => /^(http|ws)/.test(r.url()) && wrong.push(r.url()));
    await p.goto(url); if (pics) await p.screenshot({ path: `${pics}/app-${name}-${width}.jpg`, type: 'jpeg', quality: 80 });
    try { await flows[name](p, s => p.locator(s).innerText().then(x => x.replace(/\n/g, ' '))); assert.deepEqual(wrong, []); console.log(name, width, 'fine'); }
    catch (e) { console.log(name, width, 'FAILED', wrong, String(e.stack).slice(0, 900)); if (pics) await p.screenshot({ path: `${pics}/fail-${name}-${width}.jpg`, type: 'jpeg', quality: 80 }); process.exitCode = 1; }
  };
  await Promise.all(Object.keys(flows).flatMap(n => [run(n, 1280, 800, 'light'), run(n, 390, 844, 'dark')]));
  await b.close();
})();
