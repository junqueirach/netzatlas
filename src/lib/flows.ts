// Geometry of the arrows between the neighbours and Switzerland.
export type Point = { x: number; y: number };
export interface Curve { points: Point[]; length: number }

export function curve(a: Point, c: Point, b: Point, trimA: number, trimB: number): Curve {
  const raw: Point[] = [];
  for (let i = 0; i <= 60; i++) {
    const t = i / 60, u = 1 - t;
    raw.push({ x: u * u * a.x + 2 * u * t * c.x + t * t * b.x, y: u * u * a.y + 2 * u * t * c.y + t * t * b.y });
  }
  const points = raw.filter(p => Math.hypot(p.x - a.x, p.y - a.y) >= trimA && Math.hypot(p.x - b.x, p.y - b.y) >= trimB);
  let length = 0;
  for (let i = 1; i < points.length; i++) length += Math.hypot(points[i]!.x - points[i - 1]!.x, points[i]!.y - points[i - 1]!.y);
  return { points, length };
}

export const reversed = (c: Curve): Curve => ({ points: [...c.points].reverse(), length: c.length });

export function at(c: Curve, distance: number): Point & { angle: number } {
  let left = distance;
  for (let i = 1; i < c.points.length; i++) {
    const p = c.points[i - 1]!, q = c.points[i]!;
    const d = Math.hypot(q.x - p.x, q.y - p.y);
    if (left <= d || i === c.points.length - 1) {
      const k = d ? Math.min(1, left / d) : 0;
      return { x: p.x + (q.x - p.x) * k, y: p.y + (q.y - p.y) * k, angle: Math.atan2(q.y - p.y, q.x - p.x) };
    }
    left -= d;
  }
  return { x: 0, y: 0, angle: 0 };
}

export const pathOf = (c: Curve): string => c.points.map((p, i) => `${i ? 'L' : 'M'}${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join('');
