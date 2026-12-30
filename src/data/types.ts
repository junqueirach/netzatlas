// Shapes of the files in public/data, shared by the jobs that write them and the page that reads them.
export const SOURCES = ['nuclear', 'river', 'storage', 'thermal', 'solar', 'wind'] as const;
export type Source = (typeof SOURCES)[number];
export const BORDERS = ['DE', 'FR', 'IT', 'AT'] as const;
export type Border = (typeof BORDERS)[number];
export const LAKES = ['VS', 'GR', 'TI', 'REST'] as const;
export type Lake = (typeof LAKES)[number];
export type Series = (number | null)[];
/**
 * measured: up to the last day of measured consumption. estimated: later days, on which the office fills storage hydro with
 * what is left of a modelled consumption. Forecast days are never written.
 */
export type Quality = 'measured' | 'estimated';

/** One value a day from `start`, GWh. Flows: positive is import into Switzerland. */
export interface DaysFile {
  start: string; dataTo: string; measuredTo: string;
  production: Record<Source, Series>;
  /** National consumption, pumping included: measured up to `measuredTo`, modelled after. */
  consumption: Series;
  flows: Record<Border, Series>;
  /** Net import as published. On recent days it can differ from the sum of the borders, which is still being revised. */
  net: Series;
  /** Day-ahead price, mean of the day, EUR/MWh. */
  price: Series;
}
/** One value a week, GWh, state on Sunday at 24h. `days` holds that Sunday. */
export interface LakesFile { dataTo: string; days: string[]; stored: Record<Lake, Series>; max: Record<Lake, Series> }
/** GWh a month. `final` is false while the office may still revise the month. */
export interface MonthsFile {
  dataTo: string; months: string[]; final: boolean[];
  production: Series; consumption: Series; pumping: Series; imports: Series; exports: Series;
}
export interface StatusFile { [dataset: string]: { dataTo: string | null; tried: string; ok: boolean; error?: string } }
/** Region of the lake statistics a canton belongs to. */
export const regionOf = (canton: string): Lake => (canton === 'VS' || canton === 'GR' || canton === 'TI' ? canton : 'REST');
/** Sources of the canton file. Only renewable production is in it; of waste, half. */
export const GREEN = ['water', 'solar', 'biomass', 'waste', 'wind'] as const;
export type Green = (typeof GREEN)[number];
export interface Canton { /** GWh a year. */ use: number; home: number; /** MWh a year and person. */ head: number; made: Record<Green, number> }
/** Model estimates by the Energie Reporter: national totals shared out among the cantons. */
export interface CantonsFile { dataTo: string; use: { from: string; to: string }; made: { from: string; to: string }; all: Canton; cantons: Record<string, Canton> }
/** Metered at Swissgrid, by canton or group of cantons ("SH-ZH"). X: belongs to no single canton. A: foreign areas in the control area. */
export interface Area { /** GWh a day from `start`. */ made: number[]; use: number[]; /** Average day of each month in `months`: MW for each hour of the clock. */ dayMade: number[][]; dayUse: number[][] }
/** `from`: address of each yearly workbook read. */
export interface MeasuredFile { dataTo: string; start: string; from: Record<string, string>; months: string[]; groups: Record<string, Area> }
