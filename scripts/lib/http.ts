/** Names the project honestly. A refusal is reported, never worked round. */
export const AGENT = { 'User-Agent': 'netzatlas/0.1' };
const wait = (ms: number) => new Promise(r => setTimeout(r, ms));
export async function get(url: string, tries = 3, seconds = 60): Promise<Buffer> {
  for (let k = 1; ; k++) {
    try {
      const res = await fetch(url, { headers: AGENT, signal: AbortSignal.timeout(seconds * 1000) });
      if (res.ok) return Buffer.from(await res.arrayBuffer());
      if (res.status < 500 || k === tries) throw Object.assign(new Error(`${url}: HTTP ${res.status}`), { final: true });
    } catch (e) { if (k === tries || (e as { final?: boolean }).final) throw e; }
    await wait(2000 * k);
  }
}
export async function csv(path: string): Promise<string> {
  const text = (await get(`https://www.bfe-ogd.ch/${path}.csv`)).toString('utf8');
  if (/^\s*</.test(text)) throw new Error(`${path}: a web page came instead of data`);
  return text;
}
/** When a file was last changed, without fetching it. */
export async function changed(url: string): Promise<string> {
  const res = await fetch(url, { method: 'HEAD', headers: AGENT, signal: AbortSignal.timeout(30_000) });
  if (!res.ok) throw new Error(`${url}: HTTP ${res.status}`);
  return res.headers.get('last-modified') ?? '';
}
