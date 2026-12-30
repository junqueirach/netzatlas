# Netzatlas

**Switzerland's power system on one map.** Generation, storage lakes, exchange with the neighbours, prices and winter power, day by day, mostly from open federal data. In German, French, Italian and English.

### [Open the site →](https://junqueirach.github.io/netzatlas/en/)

Nothing to install, no account, no cookies, no trackers. For Brazil there is a sister site, [Atlas SIN](https://github.com/junqueirach/atlas-sin).

[![Update](https://github.com/junqueirach/netzatlas/actions/workflows/update.yml/badge.svg)](https://github.com/junqueirach/netzatlas/actions/workflows/update.yml)

![Overview: generation, consumption and exchange with the neighbours](docs/images/overview-en.png)

![Power plants, lines and substations](docs/images/grid-en.png)

| Tab | The question it answers |
|---|---|
| Overview | What powers Switzerland, on any day of the past year? |
| Cantons | How much power does each canton use and generate? (a model estimate, split by source) |
| Storage lakes | How much energy is in the lakes, by region and against every year since 2000? Which dams hold the most? |
| Exchange | How much power crosses each border? |
| Price | What does power cost on the exchange? |
| Winter | Does Switzerland import in winter, and how much? Since 2000 |
| Grid and plants | Where are the plants, the lines from 36 to 380 kV and the substations? Each type and voltage can be switched on and off, and plants and substations can be found by name |

## How fresh are the figures?

| Data | Source | Usual delay |
|---|---|---|
| Generation, border flows, price | SFOE, from Swissgrid and ENTSO-E | about two days |
| Consumption | SFOE, from Swissgrid | reported about a month later, estimated until then |
| Storage lakes | SFOE | weekly |
| Cantons | Energie Reporter (geoimpact, EnergieSchweiz) | yearly totals, about two to three months |
| Monthly balance | SFOE | about two months |

Days with an estimated consumption are marked, on the page and in the timeline. Missing data shows as "no data".

## Run it on your computer

1. Install [Node.js](https://nodejs.org), version 22.18 or newer.
2. Double-click `start-site.bat` (Windows), or run `sh start-site.command` (Mac, Linux).
3. Press Enter when it offers to download the data. The site opens at http://localhost:5174, so it can run next to Atlas SIN.

## Licence

Code: MIT, Luiz Junqueira. Data: Swiss Federal Office of Energy (opendata.swiss), Energie Reporter by geoimpact and EnergieSchweiz (CC BY 4.0, energiereporter.ch), geodienste.ch, swisstopo, Natural Earth. **Commercial use of the generation, consumption and price data needs permission from the SFOE.** Independent project, not affiliated with the SFOE, Swissgrid or ENTSO-E.

Development notes: `docs/05_development.md`. Data and its traps: `docs/02_data_sources.md`.
