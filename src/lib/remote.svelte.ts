import type { CantonsFile, DaysFile, LakesFile, MeasuredFile, MonthsFile, StatusFile } from '../data/types.ts';

/** A page left open looks for newer files after this time. */
const STALE_MS = 3 * 3600e3;
/** A JSON file made by the data jobs, fetched when first needed. */
export class Remote<T> {
  state = $state<'idle' | 'loading' | 'ok' | 'failed'>('idle');
  value = $state.raw<T | null>(null);
  #name: string; #busy = false; #at = 0;
  constructor(name: string) { this.#name = name; }
  async load(): Promise<T | null> {
    if (this.#busy || (this.state === 'ok' && Date.now() - this.#at < STALE_MS)) return this.value;
    this.#busy = true;
    if (!this.value) this.state = 'loading';
    try {
      const res = await fetch(`${import.meta.env.BASE_URL}data/${this.#name}.json`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      this.value = (await res.json()) as T; this.#at = Date.now();
      this.state = 'ok';
    } catch (e) { console.warn(`${this.#name}.json:`, e); if (!this.value) this.state = 'failed'; } // else the figures already there stay
    this.#busy = false;
    return this.value;
  }
}
export const files = { days: new Remote<DaysFile>('days'), lakes: new Remote<LakesFile>('lakes'), months: new Remote<MonthsFile>('months'), cantons: new Remote<CantonsFile>('cantons'), measured: new Remote<MeasuredFile>('measured'), status: new Remote<StatusFile>('status') };
if (!__METERED__) files.measured.state = 'failed';
