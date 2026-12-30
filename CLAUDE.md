# Netzatlas

Public, static website in four languages showing Switzerland's electricity system. Sister project of Atlas SIN (`../atlas-sin`, same owner, MIT): its code may be reused, and it must not be changed from here. Data and its traps: `docs/02_data_sources.md`.

## Rules that must hold

- **Never invent a number.** Missing data shows as "no data", with the reason. Sample data never appears in a production build.
- **Every figure carries its source and its time.** Data arrives by day, week and month.
- **Measured, estimated and forecast are never mixed in silence.** The federal files hold all three in the same columns.
- **No bypassing.** If a source blocks access or asks for consent, report it.
- **Swissgrid workbooks** (consumption and generation by canton): Swissgrid's written terms ask for prior consent for public use. They stay out of every published build until that consent exists in writing (`metered` in `src/site.config.ts`); `METERED=1` in `.env.local` shows them on one's own computer. Without them the canton tab shows the model. Not used: the live feed at data.swissgrid.ch.
- **Licences differ by dataset.** Some allow commercial use only with the owner's permission, so the site stays non-commercial: no advertising, nothing sold.
- **All visible text comes from `src/i18n/*.json`** (de, fr, it, en). German is the reference. A key missing in one language fails the build.
- Name, address and author live only in `src/site.config.ts`. Never use "StromAtlas" or "Swissgrid" as a name.
- No analytics, cookies, external fonts or external scripts. No secrets: every source is public.
- Published at https://junqueirach.github.io/netzatlas/ since 30 Dec 2026. A push to `main` publishes: push only when the owner says so.

## Conventions

- Internal units: GWh for daily energy, MW for installed power. Format only at display.
- Dates are calendar days in `Europe/Zurich` (`YYYY-MM-DD`). There is daylight saving time: never add fixed offsets.
- Border flow sign: positive is import into Switzerland.
- Map coordinates arrive in LV95 (EPSG:2056) and are converted by the jobs.
- Code and comments in English.

## Stack

As Atlas SIN: Vite, TypeScript (strict), Svelte 5, `d3-geo`, plain CSS, SVG map. Vitest and Playwright. Data jobs are Node scripts.

## Definition of done for any change

Type check, unit tests and build pass, and the page has been looked at in a browser at 1440 px and 390 px in the affected languages.
