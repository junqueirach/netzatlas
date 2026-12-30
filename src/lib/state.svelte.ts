import { dayName, dayNumber } from '../data/parse.ts';
import { LAKES, type Lake } from '../data/types.ts';
import cantonShapes from '../geo/cantons.json';
import { KINDS, type Kind } from './kinds.ts';
import { files } from './remote.svelte.ts';
import { VOLTAGES, type Voltage } from './voltages.ts';

export const TABS = ['overview', 'cantons', 'lakes', 'trade', 'price', 'winter', 'grid'] as const;
/** What the canton map is shaded by. */
export const SHADES = ['head', 'use', 'made'] as const;
export type Shade = (typeof SHADES)[number];
export type Tab = (typeof TABS)[number];
/** Days in the timeline: one year, so that the seasons show. */
export const SPAN = 365;
const STEP_MS = 60;

const cantonIds = new Set(cantonShapes.features.map(f => f.properties.id));

class AppState {
  tab = $state<Tab>('overview');
  /** Day shown, as a day number. null = the latest day. */
  cursor = $state<number | null>(null);
  playing = $state(false);
  online = $state(navigator.onLine);
  now = $state(Date.now());
  /** First year of the winter shown on the winter tab. null = the latest one with data. */
  winter = $state<number | null>(null);
  /** Plant or dam chosen on the map. */
  pick = $state<number | null>(null);
  /** Region of the lakes tab. null = the whole country. */
  lake = $state<Lake | null>(null);
  /** Canton chosen. null = the whole country. */
  canton = $state<string | null>(null);
  shade = $state<Shade>('head');
  /** Cantons tab: metered by Swissgrid, or the model of the Energie Reporter. */
  model = $state(false);
  /** Power lines switched on. The two highest voltages at first, to keep the map readable. */
  lines = $state.raw<Voltage[]>(['380', '220']);
  /** Types of power plant switched on. */
  kinds = $state.raw<readonly Kind[]>(KINDS);
  /** The layer of substations, off at first, and the one chosen. */
  stations = $state(false);
  site = $state<number | null>(null);
  /** The lakes tab shows the dams instead of the filling levels. */
  dams = $state(false);

  days = $derived(files.days.value);
  first = $derived(this.days ? dayNumber(this.days.start) : 0);
  end = $derived(this.days ? dayNumber(this.days.dataTo) : 0);
  start = $derived(Math.max(this.first, this.end - SPAN + 1));
  /** A day asked for by a link that the timeline does not hold. */
  missed = $state<string | null>(null);
  shown = $derived(this.cursor ?? this.end);
  /** Winters begin on 1 October. The one chosen, if the daily file holds it, else the latest. */
  lastWinter = $derived(this.days ? Number(this.days.dataTo.slice(0, 4)) - (Number(this.days.dataTo.slice(5, 7)) >= 10 ? 0 : 1) : 0);
  winterShown = $derived(this.winter !== null && this.winter <= this.lastWinter ? this.winter : this.lastWinter);
  /** Position of the day shown in the daily series. */
  index = $derived(this.shown - this.first);
  date = $derived(dayName(this.shown));
  /** Tabs whose map follows the timeline. */
  replay = $derived(this.tab === 'overview' || this.tab === 'trade' || this.tab === 'price');
  /** The border file arrives about two days late: four is unusual. */
  late = $derived(!!this.days && this.now / 86400e3 - this.end > 5);
  #timer = 0;

  begin(): void {
    this.#readUrl();
    this.#load();
    setInterval(() => { this.now = Date.now(); }, 600_000);
    document.addEventListener('visibilitychange', () => { if (document.hidden) this.pause(); else { this.now = Date.now(); this.#load(); } });
    addEventListener('online', () => { this.online = true; this.#load(); });
    addEventListener('offline', () => { this.online = false; });
    addEventListener('popstate', () => { this.#readUrl(); this.#settle(); });
  }
  /** Fetches what is missing or some hours old. */
  #load(): void {
    void files.days.load().then(() => this.#settle());
    for (const f of [files.lakes, files.months, files.cantons]) void f.load();
    if (__METERED__) void files.measured.load();
  }
  /** A link can name a day that has left the timeline, or has no data yet. */
  #settle(): void {
    if (!this.days || this.cursor === null) return;
    if (this.cursor < this.start || this.cursor > this.end) { this.missed = this.date; this.cursor = null; } else if (this.cursor === this.end) this.cursor = null;
  }
  open(tab: Tab): void { this.missed = null; this.tab = tab; this.pick = this.site = null; if (!this.replay) this.pause(); this.writeUrl(); }
  goTo(day: number): void { this.missed = null; const d = Math.max(this.start, Math.min(this.end, day)); this.cursor = d === this.end ? null : d; }
  step(by: number): void { this.pause(); this.goTo(this.shown + by); this.writeUrl(); }
  latest(): void { this.pause(); this.cursor = null; this.writeUrl(); }
  play(): void {
    if (this.playing || !this.days) return;
    if (this.cursor === null) this.cursor = this.start;
    this.playing = true;
    this.#timer = window.setInterval(() => { if (this.cursor === null) this.latest(); else this.goTo(this.cursor + 1); }, STEP_MS);
  }
  pause(): void { if (!this.playing) return; clearInterval(this.#timer); this.playing = false; this.writeUrl(); }
  /** A plant or dam. With its type, as from a search, it is always chosen and its type switched on; without, a second click lets go. */
  choose(i: number | null, kind?: Kind): void { this.site = null; this.pick = this.pick === i && !kind ? null : i; if (kind && !this.kinds.includes(kind)) this.showKind(kind); }
  chooseSite(i: number, always = false): void { this.pick = null; this.site = this.site === i && !always ? null : i; }
  showCanton(c: string | null): void { this.canton = c; this.writeUrl(); }
  showShade(s: Shade): void { this.shade = s; this.writeUrl(); }
  showModel(on: boolean): void { this.model = on; this.writeUrl(); }
  showLine(v: Voltage): void { this.lines = VOLTAGES.filter(x => (x === v) !== this.lines.includes(x)); this.writeUrl(); }
  showKinds(k: readonly Kind[]): void { this.kinds = k; this.writeUrl(); }
  showKind(k: Kind): void { this.showKinds(KINDS.filter(x => (x === k) !== this.kinds.includes(x))); }
  showStations(on: boolean): void { this.stations = on; this.site = null; this.writeUrl(); }
  showLake(l: Lake | null): void { this.lake = l; this.writeUrl(); }
  showDams(on: boolean): void { this.dams = on; this.pick = null; this.writeUrl(); }
  showWinter(y: number): void { this.winter = y; this.writeUrl(); }

  query(): string {
    const q = new URLSearchParams();
    if (this.tab !== 'overview') q.set('tab', this.tab);
    if (this.replay && this.cursor !== null) q.set('day', dayName(this.cursor));
    if (this.tab === 'winter' && this.winter !== null) q.set('winter', String(this.winter));
    if (this.tab === 'cantons' && this.canton) q.set('canton', this.canton);
    if (this.tab === 'cantons' && this.shade !== 'head') q.set('by', this.shade);
    if (this.tab === 'cantons' && this.model) q.set('data', 'model');
    if (this.tab === 'grid' && this.lines.join() !== '380,220') q.set('lines', this.lines.join('.') || 'none');
    if (this.tab === 'grid' && this.kinds.length < KINDS.length) q.set('types', this.kinds.join('.') || 'none');
    if (this.tab === 'grid' && this.stations) q.set('stations', 'on');
    if (this.tab === 'lakes' && this.lake) q.set('lake', this.lake);
    if (this.tab === 'lakes' && this.dams) q.set('map', 'dams');
    const s = q.toString();
    return s ? `?${s}` : '';
  }
  writeUrl(): void { history.replaceState(null, '', location.pathname + this.query()); }
  #readUrl(): void {
    const q = new URLSearchParams(location.search), tab = q.get('tab') as Tab, day = q.get('day') ?? '', w = Number(q.get('winter'));
    this.tab = TABS.includes(tab) ? tab : 'overview';
    const n = /^\d{4}-\d\d-\d\d$/.test(day) ? dayNumber(day) : NaN;
    this.cursor = Number.isFinite(n) ? n : null; this.missed = null; // checked in #settle, once the file is there
    const c = q.get('canton') ?? '';
    this.canton = /^[A-Z]{2}$/.test(c) && cantonIds.has(c) ? c : null;
    this.shade = SHADES.find(s => s === q.get('by')) ?? 'head';
    this.model = q.get('data') === 'model';
    const on = q.get('lines')?.split('.'); this.lines = on ? VOLTAGES.filter(v => on.includes(v)) : ['380', '220'];
    const types = q.get('types')?.split('.'); this.kinds = types ? KINDS.filter(k => types.includes(k)) : KINDS;
    this.stations = q.get('stations') === 'on';
    this.lake = LAKES.find(l => l === q.get('lake')) ?? null;
    this.dams = q.get('map') === 'dams';
    this.pick = this.site = null;
    this.winter = w >= 2017 && w < 2100 ? w : null;
  }
}
export const app = new AppState();
