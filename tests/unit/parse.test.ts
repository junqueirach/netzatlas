import { describe, expect, it } from 'vitest';
import { parseCantons, dayName, dayNumber, fill, num, parseDays, parseLakes, qualityOf, totalOf, unsettled } from '../../src/data/parse.ts';

// Real rows, 28 to 30 Dec 2026 and 29 to 30 Nov 2026.
const SOURCES = ['Flusskraft', 'Kernkraft', 'Photovoltaik', 'Speicherkraft', 'Thermische', 'Wind'];
const day = (d: string, v: (number | '')[]) => v.map((x, i) => `${d},${SOURCES[i]},${x}`).join('\n');
const production = `\uFEFFDatum,Energietraeger,Produktion_GWh\n${day('2026-11-30', [43.5, 71.1, 11.4, 87.2, 9.7, 0.1])}\n${day('2026-12-25', [36, 71.9, 6.8, -20.9, 9, 0.4])}\n${day('2026-12-28', [37.9, 71, 6.3, 20.2, 9, 0.8])}\n${day('2026-12-30', [33.7, 71.9, 5.9, '', 9, 0.6])}\n`;
const flows = '\uFEFFDate,AT_CH_GWh,DE_CH_GWh,FR_CH_GWh,IT_CH_GWh,CH_AT_GWh,CH_DE_GWh,CH_FR_GWh,CH_IT_GWh,Nettoimport\n2026-12-25,5.05,16.40,65.99,0.03,0.64,0.83,0.00,16.79,74.65\n2026-12-28,7.26,49.83,56.64,-0.00,1.70,0.00,0.00,51.49,60.54\n';
const f = parseDays({
  production, flows,
  measured: '\uFEFFDatum,Landesverbrauch_GWh,Endverbrauch_GWh\n2026-11-29,205,163\n2026-11-30,199,176\n',
  modelled: '\uFEFFDatum,Landesverbrauch_geschaetzt_SG_GWh\n2026-12-25,178\n2026-12-28,206\n2027-03-29,164\n',
  price: '\uFEFFDatum,Baseload_EUR_MWh\n2026-12-28,98\n2026-12-29,99\n',
}, '2026-11-29');
const at = (d: string) => dayNumber(d) - dayNumber(f.start);

describe('days', () => {
  it('stops at the last day with border flows, so forecasts never appear', () => {
    expect(f.dataTo).toBe('2026-12-28');
    expect(f.production.nuclear).toHaveLength(30);
    expect(f.consumption).toHaveLength(30);
  });
  it('tells measured days from estimated ones', () => {
    expect(qualityOf(f, '2026-11-30')).toBe('measured');
    expect(qualityOf(f, '2026-12-01')).toBe('estimated');
  });
  it('nets the borders with import as positive, as the source does', () => {
    expect(f.flows.IT[at('2026-12-28')]).toBe(-51.49);
    expect(f.net[at('2026-12-28')]).toBe(60.54);
  });
  it('estimated storage is what is left of the modelled consumption', () => {
    const i = at('2026-12-28');
    expect(Math.abs(totalOf(f, i)! + f.net[i]! - f.consumption[i]!)).toBeLessThan(1);
  });
  it('marks a day whose borders do not add up to the published net import', () => {
    expect(unsettled(f, at('2026-12-25'))).toBe(true); // 69.2 against 74.65
    expect(unsettled(f, at('2026-12-28'))).toBe(false);
  });
  it('keeps a negative storage value and gives no total when a source is missing', () => {
    expect(f.production.storage[at('2026-12-25')]).toBe(-20.9);
    expect(totalOf(f, at('2026-12-10'))).toBeNull();
  });
  it('stops on an unknown source or a missing column', () => {
    expect(() => parseDays({ production: production.replace('Wind', 'Fusion'), flows, measured: 'Datum,Landesverbrauch_GWh\n2026-11-30,1', modelled: 'Datum,Landesverbrauch_geschaetzt_SG_GWh\n2026-12-25,1', price: 'Datum,Baseload_EUR_MWh\n2026-12-25,1' })).toThrow('Fusion');
    expect(() => parseLakes('Datum,x\n2026-12-28,1')).toThrow('missing');
  });
});
describe('values and calendar', () => {
  it('reads blanks as no data, not zero', () => { expect([num(''), num('NA'), num('NULL'), num('-0.00')]).toEqual([null, null, null, -0]); });
  it('counts days across the change of the clocks', () => { expect(dayNumber('2026-03-30') - dayNumber('2026-03-28')).toBe(2); expect(dayName(dayNumber('2026-10-25') + 1)).toBe('2026-10-26'); });
});
describe('lakes', () => {
  const l = parseLakes('Datum,Wallis_speicherinhalt_gwh,Graubuenden_speicherinhalt_gwh,Tessin_speicherinhalt_gwh,UebrigCH_speicherinhalt_gwh,TotalCH_speicherinhalt_gwh,Wallis_max_speicherinhalt_gwh,Graubuenden_max_speicherinhalt_gwh,Tessin_max_speicherinhalt_gwh,UebrigCH_max_speicherinhalt_gwh,TotalCH_max_speicherinhalt_gwh\n2026-12-28,1768,870,473,968,4079,4070,1980,1245,1600,8895\n');
  it('dates the state on the Sunday and weights by size', () => { expect(l.dataTo).toBe('2026-12-27'); expect(fill(l, 0)).toBeCloseTo((100 * 4079) / 8895, 6); });
});

describe('cantons', () => {
  const head = 'canton,elec_consumption_mwh_per_year,elec_consumption_households_mwh_per_year,elec_consumption_mwh_per_year_per_capita,elec_consumption_date_from,elec_consumption_date_until,renelec_production_water_mwh_per_year,renelec_production_solar_mwh_per_year,renelec_production_waste_mwh_per_year,renelec_production_biomass_mwh_per_year,renelec_production_wind_mwh_per_year,renelec_production_date_from,renelec_production_date_until';
  const row = (id: string, use: number) => `${id},${use},1000,5.5,2025-10-01,2026-09-30,3000,2000,1000,500,0,2025-11-01,2026-10-31`;
  const list = (n: number) => [head, ...Array.from({ length: n }, (_, i) => row(`K${i}`, 2000))].join('\n');
  it('reads GWh and the period', () => { const f = parseCantons(list(26), [head, row('CH', 52000)].join('\n')); expect(f.cantons.K3).toEqual({ use: 2, home: 1, head: 5.5, made: { water: 3, solar: 2, waste: 1, biomass: 0.5, wind: 0 } }); expect(f.dataTo).toBe('2026-09-30'); });
  it('refuses a missing canton and a sum that does not match the country', () => { expect(() => parseCantons(list(25), [head, row('CH', 50000)].join('\n'))).toThrow('25 cantons'); expect(() => parseCantons(list(26), [head, row('CH', 60000)].join('\n'))).toThrow('add up'); });
});
