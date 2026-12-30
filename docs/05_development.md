# Development

```
npm ci
npm run data   # public/data, from the federal files and Swissgrid (Swissgrid's workbooks, about 50 MB, only where they are switched on)
npm run geo    # src/geo: map outlines, lines and plants. Rarely needed; the result is in the repository
npm run dev    # http://localhost:5174/de/ (5173 is Atlas SIN's, so both can run at once)
npm run check; npm test; npm run build; npm run test:e2e
```

`vite preview` locks the project: stop one before running the browser tests.

- Started on 30 Dec 2026 from Atlas SIN. Taken over: build, line chart, downloads, dialog, start files, styles. New: data library, map, timeline, panels.
- The timeline steps by day and holds one year, because the federal data are daily and the Swiss story is seasonal.
- `src/data` is shared by the page and the jobs, so a figure is parsed and checked by the same code in both.
- Forecast days in the source are cut off in `parseDays`. Estimated days are kept and marked.
- Checks made on real data: daily and monthly files agree on the net import of the last three complete winters within 2 GWh.

## Open

- `.github/workflows/update.yml` publishes to GitHub Pages and renews the data twice a day. Every push to `main` publishes. No preview picture for shared links.
- **Swissgrid's figures by canton stay out of every build** until there is written consent (`metered` in `src/site.config.ts`; rule in `CLAUDE.md`). `METERED=1` in a file `.env.local` switches them on for one computer. The build stops if the file is there without the switch.
- Swissgrid's live border flows (20 minutes behind) would need its consent too.
- Energy-Charts answered 503 on 30 Dec 2026. If it returns, its hourly generation could give a view of the day.

## Notes for the next version

Asked for by the owner on 30 Dec 2026, for both sites where data exist; the full notes are in Atlas SIN (`docs/06_next_version.md`). For Switzerland:

- **Resource map**: the natural potential, as a project developer would check it. Solar and wind first; hydro and perhaps biomass later. Sources to check, none opened yet: the federal roof and facade solar data (sonnendach.ch, sonnenfassade.ch), the federal wind atlas, the federal small hydro potential.
- **Lakes one by one:** the tab lists dams with their capacity only. The SFOE publishes levels for four regions, not for single lakes (`02_data_sources.md`, "Single lakes"), so a view by lake can show capacity, dam and plants, but no level until an open source exists.
