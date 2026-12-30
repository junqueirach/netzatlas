// Swissgrid's figures by canton may be published only with its written consent (see CLAUDE.md). `metered` in src/site.config.ts
// says whether there is one. METERED=1, or a file .env.local with that line, switches them on for one computer.
import { readFileSync } from 'node:fs';
import { site } from '../../src/site.config.ts';
const own = () => { try { return /^METERED=1\s*$/m.test(readFileSync(new URL('../../.env.local', import.meta.url), 'utf8')); } catch { return false; } };
export const metered: boolean = site.metered || process.env.METERED === '1' || (!process.env.CI && own());
