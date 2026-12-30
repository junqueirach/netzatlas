import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { gzipSync } from 'node:zlib';
import type { StatusFile } from '../../src/data/types.ts';
import { AGENT } from './http.ts';
import { metered } from './metered.ts';

const DATA = new URL('../../public/data/', import.meta.url);

/** Writes to a temporary file, then replaces: a reader never sees half a file. */
export async function save(name: string, value: unknown): Promise<void> {
  await mkdir(DATA, { recursive: true });
  const body = JSON.stringify(value);
  const part = new URL(`${name}.json.part`, DATA);
  await writeFile(part, body);
  // On Windows another program can hold the file for a moment.
  for (let k = 1; ; k++) {
    try { await rename(part, new URL(`${name}.json`, DATA)); break; }
    catch (e) { if (k === 6 || !['EPERM', 'EBUSY', 'EACCES'].includes((e as { code?: string }).code ?? '')) throw e; await new Promise(r => setTimeout(r, 100 * k)); }
  }
  console.log(`  ${name}.json ${(gzipSync(body).length / 1024).toFixed(0)} KB compressed`);
}
export async function load<T>(name: string): Promise<T | null> {
  try { return JSON.parse(await readFile(new URL(`${name}.json`, DATA), 'utf8')) as T; } catch { return null; }
}
/**
 * Brings the files the site already serves, so that the history does not live in Git. A 404 is a file not made yet. Anything
 * else stops the run: carrying on would publish the site without that file.
 */
export async function pullPublished(site: string): Promise<void> {
  for (const name of ['days', 'lakes', 'months', 'cantons', ...(metered ? ['measured'] : []), 'status']) {
    const res = await fetch(`${site.replace(/\/$/, '')}/data/${name}.json`, { headers: AGENT, signal: AbortSignal.timeout(30_000) });
    if (res.status === 404) { console.log(`  ${name}.json: not published yet`); continue; }
    if (!res.ok) throw new Error(`published ${name}.json: HTTP ${res.status}`);
    await save(name, await res.json());
  }
}

const status: StatusFile = (await load<StatusFile>('status')) ?? {};
/** Runs one dataset. A failure keeps the previous file, is recorded, and does not stop the others. */
export async function job(name: string, run: () => Promise<{ dataTo: string; dropped?: number }>): Promise<boolean> {
  console.log(name);
  const tried = new Date().toISOString();
  try {
    status[name] = { ...(await run()), tried, ok: true };
    return true;
  } catch (e) {
    const cause = (e as { cause?: { code?: string } }).cause?.code;
    const error = [(e as Error).message, cause].filter(Boolean).join(': ');
    console.error(`  FAILED ${error}`);
    status[name] = { ...status[name], dataTo: status[name]?.dataTo ?? null, tried, ok: false, error };
    return false;
  } finally { await save('status', status); }
}
export async function reloadStatus(): Promise<void> { Object.assign(status, await load<StatusFile>('status')); }
