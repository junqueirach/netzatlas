/** Groups of power lines. They differ in thickness and pattern, never in colour, so that they can be told apart in print and by everyone. */
export const VOLTAGES = ['380', '220', '110', '50', 'rail'] as const;
export type Voltage = (typeof VOLTAGES)[number];
export const LINE: Record<Voltage, { w: number; dash?: string; /** Drawn as two thin lines: width of the gap. */ gap?: number }> = {
  380: { w: 5, gap: 1.8 }, 220: { w: 2 }, 110: { w: 1.5, dash: '7 3' }, 50: { w: 1.4, dash: '1.4 2.4' }, rail: { w: 1.7, dash: '9 3 1.7 3' },
};
/** Group of a voltage in kV. */
export const classOf = (kv: number, rail: boolean): Voltage => (rail ? 'rail' : kv >= 380 ? '380' : kv >= 220 ? '220' : kv >= 110 ? '110' : '50');
