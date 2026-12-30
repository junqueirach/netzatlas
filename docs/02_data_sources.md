# Data sources

All called and read on 30 Dec 2026 unless marked otherwise.

## In use: Swiss Federal Office of Energy (SFOE/BFE) open data

Base `https://www.bfe-ogd.ch/`. CSV with commas, UTF-8, most with a byte-order mark. No CORS header: browsers cannot read them from another site, so the jobs do.

| File | Content | Range seen | Licence |
|---|---|---|---|
| `ogd104_stromproduktion_swissgrid.csv` | Daily production by source, GWh | 2015 to **10 Jan 2027** | ask for commercial use |
| `ogd103_stromverbrauch_swissgrid_lv_und_endv.csv` | Daily national and end consumption | 2017 to 30 Nov 2026 | ask for commercial use |
| `ogd103_stromverbrauch_geschaetzt_swissgrid.csv` | Modelled national consumption | 1 Dec 2026 to **29 Mar 2027** | attribution |
| `ogd107_strom_import_export.csv` | Daily physical flow by border and direction | 2017 to 28 Dec 2026 | attribution |
| `ogd106_preise_strom_boerse.csv` | Day-ahead price, daily baseload, EUR/MWh (from ENTSO-E) | 2017 to 29 Dec 2026 | ask for commercial use |
| `ogd17/ogd17_fuellungsgrad_speicherseen.csv` | Lake storage and its maximum, GWh: Valais, Grisons, Ticino, rest | weekly, 2000 to 28 Dec 2026 | attribution |
| `ogd35/ogd35_schweizerische_elektrizitaetsbilanz_monatswerte.csv` | Monthly balance, with pumping | 2000 to Oct 2026 | free with attribution (`terms_by`) |
| `ogd32/ogd32_elektrizitaetbilanz_jahreswerte.csv` | Yearly balance | 1960 to 2025 | free with attribution (`terms_by`) |

### Trap: recent storage hydro is a remainder, not a measurement

For 1 to 28 Dec 2026, production + the published net import (`Nettoimport`) equals the **modelled** consumption within 1 GWh on 27 of 28 days (2 Dec: 2.7). So `Speicherkraft` in that period is what is left over: modelled consumption, less net imports, less other production. It even goes negative (24 to 26 Dec: -15.5, -20.9, -19.3). Thermal is a constant (9.0). On measured days the sum is above consumption instead: by a median of 7 GWh a day in 2017 and 20 in 2026.

- Days up to the last day of the measured consumption file: show as published.
- Later days: mark as estimates, storage hydro above all.
- Days after the last day of the border flow file: the storage value is partial or blank and the rest is forecast. **Do not show them as production.** Never total a day with a blank source.

**Do not compare estimated days with reported ones.** The two never overlap in the files, so their difference cannot be measured. The modelled consumption equals production + net import by construction, while the reported one runs below it: on 80 % of days by 4 to 10 GWh in 2017, by 9 to 26 GWh in 2026 (January to November), median 7 and 19 GWh. The gap comes from production, not from missing pumps: over January 2025 to November 2026 the SFOE's daily consumption equals Swissgrid's control block total (same yearly sum in 2025, at most 11 GWh apart on a day), which by definition includes pumping, losses and own use, and Swissgrid's own production, consumption and borders balance to about 0.4 TWh a year. The SFOE's production is 5.8 TWh higher in 2025 (330 to 850 GWh a month, more in summer). What makes up the difference is not documented; plants without load-profile meters are the likely part. The monthly statistics are net of pumping and add up exactly. An estimated day would look unusually high against past years, so the page gives no "usual range" for it, and the lakes are measured against the last four reported weeks.

### Trap: borders are revised for about two weeks

The four borders add up to `Nettoimport` on every day of 2017 to 2025, but not on seven days between 16 and 26 Dec 2026 (up to 11.5 GWh). Keep both, use the published net import for the country, and mark such days (`unsettled`).

Checks against the monthly statistics (`ogd35`): production of Jan and Jul 2025 within 1 GWh; net import of Jul 2025, Dec 2025 and Jun 2026 equal. October 2026 differs (production 5,473 against 5,282; net import 178 against 205): that month is not final.

### Cantons: model estimates, not measurements

`energyreporter_latest.zip` from opendata.geoimpact.ch (Energie Reporter; geoimpact and EnergieSchweiz; CC BY 4.0, name and link required; monthly). The source takes the consumption measured by Swissgrid over 12 months, removes grid losses, storage pumps, the plants' own use, the national railway and foreign areas, and shares the rest out with a model. Its total (50 TWh) is about 10 % below the electricity statistics, so it is never mixed with the daily figures. Renewable generation is scaled up from Pronovo profiles and shared out by expected output; only half of the power from waste counts; nuclear is not included. The two periods differ by a month. The job stops if a canton is missing or if the cantons do not add up to the country.

### Cantons: metered by Swissgrid

`EnergieUebersichtCH-YYYY.xlsx`, one workbook a year, extended about the middle of each month; the address holds an id, so the job reads it from the page "Production and consumption". Terms: see `CLAUDE.md` before publishing.

- Quarter hours in kWh, Swiss clock time at the start of the interval (since 2025; the end before). March has 92, October 100 on the day of the change. Times are texts in the 2025 file and numbers in the 2026 file.
- 18 areas: 11 single cantons and 7 groups. Never divide a group among its cantons. Two more columns belong to several cantons and to foreign areas; the job stops if any is missing or if a day does not add up to the national column.
- Consumption by canton is the control block total: with grid losses, storage pumps and the plants' own use. Glarus, with the Limmern pumped-storage plant, shows 1.9 TWh over the twelve months to November 2026, against 0.3 TWh of end use in the model of the Energie Reporter. So no figure per person. End use exists only for the country.
- Generation is 5.8 TWh below the SFOE's daily values in 2025, probably because plants without load-profile meters are missing; the reason is not documented. Swissgrid calls the data reliable after 6 months. No split by source; nuclear is included.
- Check: daily consumption agrees with the SFOE's daily file (see the note on estimated days).

### Single lakes

The SFOE collects the level of each lake but publishes four regions only. Groupe E shows the level of its own lakes on its site; that is not open data. The federal hydrological stations cover natural lakes. So the site shows dams with their capacity (`stauanlagen-bundesaufsicht`, Windows-1252, state of the file: December 2023), never a level. Six well-known lake names are added by hand in `scripts/geo.ts`.

Years are compared on the same calendar day, interpolated between Sundays. Check: 71.8 % on 30 Aug 2026, as reported in the press that week.

### Trap: reservoirs

Rows are dated Monday for the state on "Sunday 24h". Percentages must use the maximum in the same row, because it changes over the years.

## In use: federal geodata (`data.geo.admin.ch`)

Zip files at `ch.bfe.<name>/<name>/<name>_2056.csv.zip`, coordinates in LV95. Check of a conversion: 2,600,000 / 1,200,000 is Bern.

- `elektrizitaetsproduktionsanlagen`: 345,190 plants with kW, type, canton. Hydro 12.9 GW, solar 9.0 GW (343,134 plants, 367 of them of 1 MW or more), nuclear 3.0 GW. Of plants of 1 MW or more, 19 of the types drawn have no coordinates (30 Dec 2026): they are counted on the page. Show small solar by canton.
- `statistik-wasserkraftanlagen`: 728 hydro plants with name, type, MW, expected production, pump power.
- `stauanlagen-bundesaufsicht`: dams and reservoir volumes. **Not UTF-8.** `windenergieanlagen`: turbines and yearly production. `kernkraftwerke`: Mühleberg is closed (`pol3`), leave it out of running plants.

- **Substations**: 959 entries in the same file (`station_punkt`) with name, owner, public or railway grid, and type. The 7 `Uebergangsbauwerk` (cable meets overhead line) are left out. The file has **no voltage and no link to the lines**. `scripts/lib/sites.ts` joins entries of the same grid within 200 m to one site and takes the voltages and names of the lines in operation that end within 150 m: 612 sites; 72 entries have no line end near by and are counted, not drawn. Check on 30 Dec 2026: where a name holds a voltage, it agrees with the lines in 124 of 132 cases. No public live data per substation found; the grid operators report interruptions to ElCom once a year.
- **Power lines above 36 kV**: `elektrische_anlagen_ueber_36kv` from the open STAC catalogue of geodienste.ch (listed there as freely available; licence: attribution). Real geometry with voltage and status. The site draws all lines in operation in five groups, 380 and 220 kV at first. Short pieces are joined into long lines, and several circuits on one route become one. Lines with voltage "Andere" and 0 are earthing wires and fibre cables: left out. The office says the collection is not complete.
- Outlines: cantons from swisstopo (swissBOUNDARIES3D), neighbours and lakes from Natural Earth (public domain).
- Hydro plant types in `statistik-wasserkraftanlagen`: `t1` run-of-river, `t2` pure pumped storage, `t3` storage, `t4` storage with pumps. Checked on Bieudron (t3) and Limmern (t4).

`npm run geo` rebuilds all of `src/geo`.

## Not in use, and why

- **Swissgrid** live border flows (`data.swissgrid.ch/getlivedata/importexport/`): a feed for the charts of its own site, without a CORS header. Not used.
- **Energy-Charts** (`api.energy-charts.info`): error 503 on every attempt that day. Try again later.
- **ENTSO-E**: needs an account and a secret token.
