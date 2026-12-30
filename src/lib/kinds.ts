/** Types of power plant on the grid tab, each with its own switch. */
export const KINDS = ['storage', 'river', 'pumped', 'nuclear', 'solar', 'waste', 'gas', 'biomass', 'wind'] as const;
export type Kind = (typeof KINDS)[number];
