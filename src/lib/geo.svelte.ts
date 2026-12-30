/** Plants and lines come in their own files, fetched when the grid tab opens. */
import type damFile from '../geo/dams.json';
import type gridFile from '../geo/grid.json';
import type lowerFile from '../geo/grid-lower.json';
import type stationFile from '../geo/stations.json';
import type plantFile from '../geo/plants.json';
class Lazy<T> {
  state = $state<'loading' | 'ok' | 'failed'>('loading');
  value = $state.raw<T | null>(null);
  #get: () => Promise<{ default: T }>;
  constructor(get: () => Promise<{ default: T }>) { this.#get = get; }
  async load(): Promise<void> {
    if (this.value) return;
    try { this.value = (await this.#get()).default; this.state = 'ok'; } catch (e) { console.warn('map file:', e); this.state = 'failed'; }
  }
}
export const grid = new Lazy<typeof gridFile>(() => import('../geo/grid.json'));
export const lower = new Lazy<typeof lowerFile>(() => import('../geo/grid-lower.json'));
export const plants = new Lazy<typeof plantFile>(() => import('../geo/plants.json'));
interface Station { n: string; o: string; c: string; at: number[]; kv: number[]; rail?: boolean; li: string[] }
export const stations = new Lazy<Omit<typeof stationFile, 'stations'> & { stations: Station[] }>(() => import('../geo/stations.json'));
export const dams = new Lazy<typeof damFile>(() => import('../geo/dams.json'));
