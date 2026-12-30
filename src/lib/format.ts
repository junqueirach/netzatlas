import { locale, t } from './i18n.ts';

/** A value that rounds to nothing carries no minus sign. */
const figures = (o: Intl.NumberFormatOptions) => { const f = new Intl.NumberFormat(locale, o); return { format: (v: number): string => f.format(v).replace(/^[-\u2212](?=[0.,]+$)/, '') }; };
const n0 = figures({ maximumFractionDigits: 0 });
const n1 = figures({ minimumFractionDigits: 1, maximumFractionDigits: 1 });
// Plain dates are kept as UTC noon, so no time zone or clock change can move them.
const dtf = (o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat(locale, { timeZone: 'UTC', ...o });
const day = dtf({ day: 'numeric', month: 'short', year: 'numeric' }), dayLong = dtf({ weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
const dayShort = dtf({ day: 'numeric', month: 'short' }), month = dtf({ month: 'short' }), monthYear = dtf({ month: 'long', year: 'numeric' });
export const dateMs = (d: string): number => Date.parse(`${d.length === 7 ? `${d}-01` : d}T12:00:00Z`);
export const ofDay = (n: number): number => n * 86400e3 + 43200e3;
export const fmtDay = (ms: number): string => day.format(ms);
export const fmtDayLong = (ms: number): string => dayLong.format(ms);
export const fmtDayShort = (ms: number): string => dayShort.format(ms);
export const fmtMonth = (ms: number): string => month.format(ms);
export const fmtMonthYear = (ms: number): string => monthYear.format(ms);
export const whole = (v: number): string => n0.format(v);
export const one = (v: number): string => n1.format(v);
export const percent = (v: number, digits: 0 | 1 = 1): string => `${(digits ? n1 : n0).format(v)}\u00a0%`;
export const gwh = (v: number): string => `${(Math.abs(v) < 10 ? n1 : n0).format(v)}\u00a0GWh`;
export const twh = (v: number): string => `${n1.format(v / 1000)}\u00a0TWh`;
export const mw = (v: number): string => `${(v < 10 ? n1 : n0).format(v)}\u00a0MW`;
/** Consumption of one person in a year. */
export const perHead = (v: number): string => `${one(v)} MWh`;
/** Million cubic metres. */
export const cubic = (v: number): string => `${v < 10 ? one(v) : whole(v)} ${t('u.cubic')}`;
export const euro = (v: number): string => `${n0.format(v)}\u00a0€/MWh`;
/** Where a mark's label starts, moved left when it would run off the right edge. */
export const inside = (x: number, label: string, width: number): number => Math.min(x, width - label.length * 7.5);
