import { existsSync, readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
const read = (p: string) => JSON.parse(readFileSync(new URL(`../../${p}`, import.meta.url), 'utf8'));
const days = read('public/data/days.json');
/** Swissgrid's figures are in the build only with its consent. */
const metered = existsSync(new URL('../../dist/data/measured.json', import.meta.url));
const TABS = ['overview', 'cantons', 'lakes', 'trade', 'price', 'winter', 'grid'];

for (const lang of ['de', 'fr', 'it', 'en']) test(`${lang}: every tab opens, fits a phone and shows no untranslated text`, async ({ page }) => {
  const errors: string[] = []; page.on('pageerror', e => errors.push(e.message));
  await page.setViewportSize({ width: 390, height: 844 });
  const text = read(`src/i18n/${lang}.json`);
  for (const tab of TABS) {
    await page.goto(`/${lang}/?tab=${tab}`);
    await expect(page.locator('.question')).toHaveText(text[`title.${tab}`]);
    await expect(page.locator('.panel h2').first()).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), tab).toBeLessThanOrEqual(0);
    const cut = await page.locator('.map text').evaluateAll(all => all.filter(e => { const b = e.getBoundingClientRect(); return b.width > 0 && (b.left < -1 || b.right > innerWidth + 1); }).map(e => e.textContent));
    expect(cut, `${tab}: labels cut off at the edge`).toEqual([]);
    expect(await page.locator('.panel').innerText()).not.toMatch(/undefined|NaN|\b[a-z]\.[a-z]+[A-Z]\w*|\{\w+\}/);
  }
  expect(errors).toEqual([]);
});
test('an estimated day says so and is not compared with other years; a reported one is', async ({ page }) => {
  const text = read('src/i18n/en.json');
  await page.goto('/en/'); await expect(page.locator('.panel')).toContainText(text['m.noUsual']);
  await page.goto(`/en/?day=${days.measuredTo}`);
  await expect(page.locator('.panel')).toContainText('Reported values'); await expect(page.locator('.panel')).toContainText('Usual for the season');
});
test('the timeline moves the day, and the language link keeps it', async ({ page }) => {
  await page.goto('/en/'); await page.getByRole('button', { name: 'One day back' }).click();
  await expect(page).toHaveURL(/day=\d{4}-\d\d-\d\d/);
  const day = new URL(page.url()).searchParams.get('day');
  await page.getByRole('link', { name: 'Deutsch' }).click(); await expect(page).toHaveURL(new RegExp(`/de/\\?day=${day}`));
});
test('without the daily file the page says so instead of showing nothing', async ({ page }) => {
  await page.route('**/data/days.json', r => r.abort()); await page.goto('/en/');
  await expect(page.locator('.panel')).toContainText('The file could not be loaded.');
});
for (const lang of ['de', 'fr', 'it', 'en']) test(`${lang}: About opens on a phone, shows the version and data dates, and closes`, async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const text = read(`src/i18n/${lang}.json`), box = page.getByRole('dialog');
  await page.goto(`/${lang}/`); await page.getByRole('button', { name: text['nav.about'], exact: true }).click();
  await expect(box).toContainText(read('package.json').version); await expect(box.locator('table')).not.toContainText(text['status.noData']);
  expect(await box.evaluate(e => e.scrollWidth - e.clientWidth)).toBeLessThanOrEqual(0);
  await box.getByRole('button', { name: text['nav.close'] }).click(); await expect(box).toHaveCount(0);
});
test('a table saved in French has a decimal comma, in German a point', async ({ page }) => {
  for (const [lang, form] of [['fr', /;\d+,\d+;/], ['de', /;\d+\.\d+;/]] as const) {
    const text = read(`src/i18n/${lang}.json`);
    await page.goto(`/${lang}/?tab=lakes`); await page.getByText(text['save.open'], { exact: true }).first().click();
    const [file] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: text['save.csv'] }).first().click()]);
    expect(readFileSync(await file.path(), 'utf8')).toMatch(form);
  }
});
test('lakes: a region can be chosen, survives a reload, and the dams can be opened', async ({ page }) => {
  const text = read('src/i18n/en.json'), f = read('public/data/lakes.json'), i = f.days.length - 1;
  await page.goto('/en/?tab=lakes');
  await page.getByRole('button', { name: text['l.TI'], exact: true }).click(); await expect(page).toHaveURL(/lake=TI/); await page.reload();
  await expect(page.locator('.hero')).toContainText(`${((100 * f.stored.TI[i]) / f.max.TI[i]).toFixed(1)}`);
  await expect(page.locator('.dams li').first()).toContainText('Luzzone'); await page.locator('.dams button').first().click();
  await expect(page).toHaveURL(/map=dams/); await expect(page.locator('.map circle.ring')).toHaveCount(1);
});
test('cantons: the figures are those of the file, marked as an estimate; the overview has a bar for each source', async ({ page }) => {
  const text = read('src/i18n/en.json'), f = read('public/data/cantons.json'), panel = page.locator('.panel');
  await page.goto('/en/?tab=cantons&canton=AG&data=model'); await expect(panel).toContainText(text['k.estimate']); await expect(panel.locator('h1')).toHaveText('Aargau');
  await expect(panel.locator('.hero')).toContainText(Math.round(f.cantons.AG.use).toLocaleString('en-GB')); await expect(panel).toContainText('Leibstadt');
  await panel.getByRole('combobox').first().selectOption('VS'); await expect(page).toHaveURL(/canton=VS/); await expect(panel).not.toContainText('Leibstadt');
  await page.goto('/en/'); await expect(page.locator('.map text.val')).toHaveCount(6);
});
test('cantons, metered: a group is shown as one, with the figures of the file', async ({ page }) => {
  test.skip(!metered);
  const text = read('src/i18n/en.json'), f = read('public/data/measured.json'), panel = page.locator('.panel'), from = Math.round((Date.parse(`${f.months[0]}-01`) - Date.parse(f.start)) / 864e5);
  const year = Math.round(f.groups['SH-ZH'].use.slice(from).reduce((s: number, v: number) => s + v, 0)).toLocaleString('en-GB');
  await page.goto('/en/?tab=cantons&canton=ZH'); await expect(panel.locator('h1')).toHaveText('Schaffhausen, Zurich'); await expect(panel.locator('.hero')).toContainText(year);
  await expect(page.locator('.map .chosen')).toHaveCount(2); await expect(panel).not.toContainText(text['k.head']);
  await panel.getByRole('button', { name: text['k.estimate'] }).first().click(); await expect(page).toHaveURL(/data=model/); await expect(panel.locator('h1')).toHaveText('Zurich');
});
test('cantons: without the metered file the model remains', async ({ page }) => {
  await page.route('**/data/measured.json', r => r.abort()); await page.goto('/en/?tab=cantons&canton=ZH');
  await expect(page.locator('.panel')).toContainText(read('src/i18n/en.json')['k.head']); await expect(page.locator('.map .shaded')).toHaveCount(26);
});
test('grid: two voltages at first, the others can be switched on and off, and the address keeps the choice', async ({ page }) => {
  const text = read('src/i18n/en.json'), wires = page.locator('.map .wire:not(.gap)');
  await page.goto('/en/?tab=grid'); await expect(wires).toHaveCount(2);
  await page.getByRole('checkbox', { name: text['v.50'] }).check(); await expect(wires).toHaveCount(3); await expect(wires.first()).toHaveAttribute('d', /^M.{1000}/);
  await page.getByRole('checkbox', { name: text['v.380'] }).uncheck(); await page.getByRole('checkbox', { name: text['v.plants'] }).uncheck(); await expect(page).toHaveURL(/types=none/);
  await expect(wires).toHaveCount(2); await expect(page.locator('.map circle')).toHaveCount(0); await page.reload(); await expect(wires).toHaveCount(2); await expect(page.locator('.map circle')).toHaveCount(0);
});
test('grid: each type of plant has a switch, and any plant is found by name', async ({ page }) => {
  const text = read('src/i18n/en.json'), all = read('src/geo/plants.json').plants as { k: string }[], dots = page.locator('.map circle'), box = (k: string) => page.locator('.kinds').getByRole('checkbox', { name: new RegExp(`^${text[k]}`) });
  await page.goto('/en/?tab=grid&types=nuclear.wind'); await expect(dots).toHaveCount(all.filter(p => p.k === 'nuclear' || p.k === 'wind').length);
  await box('s.wind').uncheck(); await expect(page).toHaveURL(/types=nuclear$/); await expect(dots).toHaveCount(4);
  await page.getByLabel(text['g.find']).fill('grimsel 2'); await page.locator('.panel li button', { hasText: 'Grimsel 2' }).first().click();
  await expect(page.locator('.panel .card')).toContainText('388'); await expect(page.locator('.map circle.ring')).toHaveCount(1); await expect(box('s.pumped')).toBeChecked();
});
test('grid: substations are off at first, follow the voltages, open with a click or by name, and claim no live data', async ({ page }) => {
  const text = read('src/i18n/en.json'), squares = page.locator('.map rect.station'), card = page.locator('.panel .card');
  await page.goto('/en/?tab=grid&types=none'); await expect(page.locator('.map .wire').first()).toBeVisible(); await expect(squares).toHaveCount(0);
  await page.getByRole('checkbox', { name: text['st.show'] }).check(); await expect(page).toHaveURL(/stations=on/);
  const f = read('src/geo/stations.json').stations as { rail?: boolean; kv: number[] }[];
  await expect(squares).toHaveCount(f.filter(s => !s.rail && s.kv[0]! >= 220).length);
  await page.getByLabel(text['st.find']).fill('lavorgo 220'); await page.locator('.panel li button', { hasText: 'Lavorgo' }).first().click();
  await expect(card).toContainText('380 / 220 kV'); await expect(card).toContainText('derived from the lines'); await expect(card).toContainText('no data'); await expect(page.locator('.map rect.ring')).toHaveCount(1);
  await page.locator('.map').click({ position: { x: 5, y: 5 } }); await expect(card).toHaveCount(0);
  const b = (await squares.first().boundingBox())!; await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2); await expect(card).toContainText('kV');
});
test('cantons: a build without consent neither offers nor names the Swissgrid figures', async ({ page }) => {
  test.skip(metered); const text = read('src/i18n/en.json');
  await page.goto('/en/?tab=cantons&canton=ZH'); await expect(page.locator('.panel')).toContainText(text['k.head']); await expect(page.locator('.panel')).not.toContainText(text['q.metered']);
  await page.getByRole('button', { name: text['nav.about'], exact: true }).click(); await expect(page.getByRole('dialog')).not.toContainText(text['about.swissgrid']); await expect(page.getByRole('dialog').locator('tr')).toHaveCount(4);
});
test('a link to the first day of the timeline works; one outside it says so and shows the latest day', async ({ page }) => {
  const name = (n: number) => new Date(Date.parse(days.dataTo) - n * 864e5).toISOString().slice(0, 10), note = page.locator('.notice');
  await page.goto(`/en/?day=${name(364)}`); await expect(page.locator('.when strong')).toContainText(name(364).slice(0, 4)); await expect(note).toHaveText('');
  for (const d of [name(400), name(-1)]) { await page.goto(`/en/?day=${d}`); await expect(note).toContainText('outside the period shown'); await expect(page.locator('.now.on')).toHaveCount(1); }
  await page.goto('/en/?tab=winter&winter=2050'); await expect(page.locator('.panel .hero')).toContainText('TWh');
});
test('grid: a map file that cannot be fetched says so', async ({ page }) => {
  await page.route('**/assets/plants-*.js', r => r.abort()); await page.goto('/en/?tab=grid'); await expect(page.locator('.panel')).toContainText('could not be loaded');
});
test('no width makes the page scroll sideways', async ({ page }) => {
  await page.goto('/de/');
  for (const width of [1440, 1300, 1181, 1000, 768, 390, 320]) { await page.setViewportSize({ width, height: 850 }); await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth - innerWidth), `${width} px`).toBeLessThanOrEqual(0); }
});
