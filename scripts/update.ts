// Builds public/data from the federal open data files.
import { parseCantons, parseDays, parseLakes, parseMonths } from '../src/data/parse.ts';
import { changed, csv, get } from './lib/http.ts';
import { metered } from './lib/metered.ts';
import { unzip } from './lib/zip.ts';
import { job, load, pullPublished, reloadStatus, save } from './lib/store.ts';
import { measured, readWorkbook } from './lib/swissgrid.ts';
import type { MeasuredFile } from '../src/data/types.ts';

const published = process.env.PUBLISHED_URL;
if (published) { await pullPublished(published); await reloadStatus(); }

const results = [
  await job('days', async () => {
    const [production, measured, modelled, flows, price] = await Promise.all([
      'ogd104_stromproduktion_swissgrid', 'ogd103_stromverbrauch_swissgrid_lv_und_endv', 'ogd103_stromverbrauch_geschaetzt_swissgrid', 'ogd107_strom_import_export', 'ogd106_preise_strom_boerse',
    ].map(csv));
    const file = parseDays({ production: production!, measured: measured!, modelled: modelled!, flows: flows!, price: price! });
    await save('days', file);
    return { dataTo: file.dataTo };
  }),
  await job('lakes', async () => { const file = parseLakes(await csv('ogd17/ogd17_fuellungsgrad_speicherseen')); await save('lakes', file); return { dataTo: file.dataTo }; }),
  await job('months', async () => { const file = parseMonths(await csv('ogd35/ogd35_schweizerische_elektrizitaetsbilanz_monatswerte')); await save('months', file); return { dataTo: file.dataTo }; }),
  await job('cantons', async () => {
    const zip = unzip(await get('https://opendata.geoimpact.ch/energiereporter/energyreporter_latest.zip')), text = (n: string) => { const b = zip.get(`energyreporter_${n}_latest.csv`); if (!b) throw new Error(`no file for ${n}`); return b.toString('utf8'); };
    const file = parseCantons(text('canton'), text('national'));
    await save('cantons', file);
    return { dataTo: file.dataTo };
  }),
  ...(!metered ? [] : [await job('measured', async () => {
    // The address of a workbook holds an id, so it is read from the page. Two years, to have twelve months at any time.
    const page = (await get('https://www.swissgrid.ch/en/home/operation/grid-data/generation.html')).toString('utf8');
    const books = [...new Map([...page.matchAll(/["'(]([^"'()]*EnergieUebersichtCH-(\d{4})\.xlsx)/g)].map(m => [m[2]!, new URL(m[1]!, 'https://www.swissgrid.ch').href]))].sort().slice(-2);
    if (books.length !== 2) throw new Error('no workbooks on the page');
    const from = Object.fromEntries(await Promise.all(books.map(async ([y, url]) => [y, `${url} ${await changed(url)}`]))) as Record<string, string>, old = await load<MeasuredFile>('measured');
    if (old && JSON.stringify(old.from) === JSON.stringify(from)) { console.log('  unchanged'); return { dataTo: old.dataTo }; }
    const file = measured((await Promise.all(books.map(([, url]) => get(url, 3, 300)))).map(readWorkbook), from);
    await save('measured', file);
    return { dataTo: file.dataTo };
  })]),
];
if (results.every(ok => !ok)) process.exitCode = 1;
