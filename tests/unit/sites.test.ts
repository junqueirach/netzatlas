import { expect, test } from 'vitest';
import { sitesOf, type End, type Station } from '../../scripts/lib/sites.ts';
const station = (name: string | null, e: number, net: 'public' | 'rail' = 'public'): Station => ({ name, owner: 'X', net, e, n: 0 });
const end = (kv: number, e: number, name: string | null, net: 'public' | 'rail' = 'public'): End => ({ e, n: 0, kv, net, name });
test('entries within 200 m are one site, with the voltages of the lines that end within 150 m', () => {
  const { sites, left } = sitesOf([station('A 220', 0), station('A 50 ', 190), station('B', 5000)], [end(50, 300, '50 kV A-C'), end(220, -100, '220 kV A-D'), end(220, -90, '220 kV A-D'), end(110, 5151, 'far')]);
  expect(sites).toEqual([{ names: ['A 220', 'A 50'], owners: ['X'], net: 'public', e: 95, n: 0, kv: [220, 50], lines: ['50 kV A-C', '220 kV A-D'] }]);
  expect(left).toBe(1); // B: its nearest line ends 151 m away
});
test('railway and public grid never mix, and a line without a name is not invented', () => {
  const { sites } = sitesOf([station(null, 0), station('SBB', 50, 'rail')], [end(132, 40, null, 'rail'), end(50, 10, null)]);
  expect(sites.map(s => [s.net, s.kv, s.names, s.lines])).toEqual([['rail', [132], ['SBB'], []], ['public', [50], [], []]]);
});
