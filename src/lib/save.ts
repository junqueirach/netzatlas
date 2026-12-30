// Saves a chart as a table or a picture, in the visitor's browser. Source and period travel with it.
import { site } from '../site.config.ts';
import { lang } from './i18n.ts';

export interface Table { title: string; source: string; /** Said under the picture: the scale, where the chart has no axis. */ note?: string; head: string[]; rows: (string | number | null)[][] }

const slug = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 70);
function hand(blob: Blob, name: string): void {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 10_000);
}

/** Swiss spreadsheets expect a semicolon between columns. The decimal sign is a comma in French and a point in German and Italian, as on the page. */
export function csvText(t: Table, swiss = lang !== 'en', comma = lang === 'fr'): string {
  const sep = swiss ? ';' : ',';
  const cell = (v: string | number | null) => {
    if (v === null) return '';
    const s = typeof v === 'number' ? String(Math.round(v * 1e4) / 1e4).replace('.', comma ? ',' : '.') : v;
    return /["\n;,]/.test(s) && typeof v !== 'number' ? `"${s.replaceAll('"', '""')}"` : s;
  };
  const source = `${t.source}, ${site.name}`;
  return [[...t.head, ''], ...t.rows.map((r, i) => [...r, i === 0 ? source : ''])].map(r => r.map(cell).join(sep)).join('\r\n') + '\r\n';
}
export const saveCsv = (t: Table): void => hand(new Blob(['\ufeff', csvText(t)], { type: 'text/csv;charset=utf-8' }), `${slug(`${site.name} ${t.title}`)}.csv`);

const PAINT = ['fill', 'stroke', 'stroke-width', 'stroke-dasharray', 'opacity', 'text-anchor', 'font-size', 'paint-order'];
/** Draws the chart as it is on the screen, with its title above and its source below. */
export async function savePng(svg: SVGSVGElement, legend: { label: string; color: string }[], t: Table): Promise<void> {
  const w = svg.clientWidth, h = svg.clientHeight, scale = 2, pad = 20;
  const copy = svg.cloneNode(true) as SVGSVGElement;
  const from = [...svg.querySelectorAll<SVGElement>('*')], to = [...copy.querySelectorAll<SVGElement>('*')];
  from.forEach((e, i) => { const s = getComputedStyle(e); for (const p of PAINT) to[i]!.style.setProperty(p, s.getPropertyValue(p)); to[i]!.style.fontFamily = 'sans-serif'; });
  copy.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  copy.setAttribute('width', String(w)); copy.setAttribute('height', String(h)); copy.setAttribute('viewBox', `0 0 ${w} ${h}`);
  const img = new Image();
  img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(new XMLSerializer().serializeToString(copy))}`;
  await img.decode();
  const css = getComputedStyle(document.documentElement), ink = css.getPropertyValue('--ink'), soft = css.getPropertyValue('--ink-2');
  const canvas = document.createElement('canvas'), c = canvas.getContext('2d')!;
  const wrap = (s: string, font: string) => { c.font = font; const out = ['']; for (const word of s.split(' ')) { const next = `${out.at(-1)} ${word}`.trim(); if (c.measureText(next).width > w && out.at(-1)) out.push(word); else out[out.length - 1] = next; } return out; };
  const big = "600 17px 'Source Sans 3', sans-serif", small = "12px 'Source Sans 3', sans-serif";
  const title = wrap(t.title, big), foot = [...(t.note ? wrap(t.note, small) : []), ...wrap(`${t.source}, ${site.name}`, small)];
  // The legend breaks into as many lines as it needs.
  const marks: { x: number; line: number; label: string; color: string }[] = [];
  c.font = small;
  if (legend.length > 1) { let x = 0, line = 0; for (const l of legend) { const wide = 15 + c.measureText(l.label).width; if (x > 0 && x + wide > w) { x = 0; line++; } marks.push({ x, line, ...l }); x += wide + 14; } }
  const keys = marks.length ? (marks.at(-1)!.line + 1) * 18 + 4 : 0, top = pad + title.length * 21 + keys + 6;
  canvas.width = (w + pad * 2) * scale; canvas.height = (top + h + 10 + foot.length * 16 + pad) * scale;
  c.scale(scale, scale);
  c.fillStyle = css.getPropertyValue('--paper'); c.fillRect(0, 0, canvas.width, canvas.height);
  c.textBaseline = 'top'; c.fillStyle = ink; c.font = big;
  title.forEach((s, i) => c.fillText(s, pad, pad + i * 21));
  c.font = small;
  for (const m of marks) { const y = top - keys - 2 + m.line * 18; c.fillStyle = m.color; c.fillRect(pad + m.x, y + 1, 11, 11); c.fillStyle = ink; c.fillText(m.label, pad + m.x + 15, y); }
  c.drawImage(img, pad, top, w, h);
  c.fillStyle = soft; c.font = small;
  foot.forEach((s, i) => c.fillText(s, pad, top + h + 10 + i * 16));
  const blob = await new Promise<Blob | null>(r => canvas.toBlob(r, 'image/png'));
  if (blob) hand(blob, `${slug(`${site.name} ${t.title}`)}.png`);
}
