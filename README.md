<div align="center">

# 🌍 Idle Nation

**An idle country simulator. Lead the fictional nation of Aurelia from a young republic to a world power, or run it as a kingdom or a planned state.**

![React](https://img.shields.io/badge/React-19-61dafb?logo=react&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-8-646cff?logo=vite&logoColor=white)
![Single file](https://img.shields.io/badge/build-single%20HTML%20file-5cc8a1)
![Backend](https://img.shields.io/badge/backend-none-lightgrey)

_It runs in your browser, saves automatically, and keeps going while you are away._

</div>

---

## What is it?

Idle Nation is a deep, slow-burning management game. You are the head of state. Cities grow, factories hum, neighbours scheme, and the clock keeps ticking at a speed you choose. You steer with budgets, buildings, laws, treaties and (when you must) war. The game rewards planning more than clicking.

The whole simulation is plain JavaScript with a seeded random number generator, and the interface is React. There is no server and no account, and the production build is a single HTML file.

## Highlights

|                           |                                                                                                                                            |
| ------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| 🏙️ **Cities and map**     | Build and upgrade districts, roads, rail, ports and airports across an interactive map with provinces, islands and neighbouring countries. |
| 🏭 **Supply chains**      | Mines and plants make steel, chemicals, textiles, microchips and machinery. A shortage in one slows everything downstream.                 |
| ⚡ **Energy and climate** | Coal, oil, gas, nuclear, wind, solar and hydro. Fuel deposits deplete, grids overload, and disasters strike.                               |
| 💱 **Trade and money**    | Import and export dozens of materials, free-trade deals and embargoes, a floating crown exchange rate, inflation and bank crises.          |
| 🏛️ **Three governments**  | Republic, Kingdom or Planned state, each with its own rules for how you rule and how you fall.                                             |
| 🪖 **War and conquest**   | Limited, province and total war goals, supply lines, garrisons and occupation unrest.                                                      |
| 💳 **Sovereign debt**     | Bonds, credit ratings from CCC to AAA, IMF programmes and the risk of default.                                                             |
| 🚀 **Space programme**    | Satellites, a spaceport, the Moon and Mars.                                                                                                |
| 🏆 **Legacy**             | Achievements and a legacy grade that scores your whole rule.                                                                               |

## Three ways to rule

### 🏛️ Republic

A parliament of 100 seats with a coalition, bills, lobbying and a cabinet. Reforms, tax changes and wars need votes. Elections can be switched on or off at the start; with them off, approval is only a statistic. Watch for no-confidence motions, impeachment and coups.

### 👑 Kingdom

You rule by decree, but four noble houses hold the land and the swords. Keep them loyal with grants and feasts, crush or buy off revolts, and secure an heir through a royal marriage. Heirs have traits, children need regencies, and an heirless king means civil war. **Legitimacy** is your lifeline.

### ☭ Planned state

A one-party state with **five-year plans**: quotas for cement, steel, chemicals, textiles, chips and machinery. Meet them for bonuses, miss them and face purges. Shortages feed a **black market**, police and militia push it back, and three party factions (hardliners, reformers and the army) can remove you.

## Supply chains

```mermaid
flowchart LR
  ore[Iron ore] --> steel[Steel]
  coal[Coal] --> steel
  oil[Oil] --> chem[Chemicals]
  gas[Gas] --> chem
  min[Minerals] --> chem
  min --> chips[Microchips]
  chem --> chips
  cu[Copper] --> chips
  chem --> tex[Textiles]
  wood[Timber] --> tex
  steel --> mach[Machinery]
  chips --> mach
  cu --> mach
  steel --> build((Construction))
  mach --> fact((Factories, farms, mines))
  steel --> cars((Car exports))
  chips --> cars
  chem --> food((Food output))
  tex --> happy((Happiness))
```

A plant runs at the speed of its scarcest input. If you cannot make something, you can import it at a premium, as long as your ports have capacity. Making it yourself turns cheap inputs into valuable goods you can export.

## Getting started

```bash
git clone https://github.com/Abdullah-z/Idle-Nation
cd idle-nation
npm install
npm run dev
```

Open the address Vite prints and press **Continue** or **New game** on the main menu.

### Build a single HTML file

```bash
SINGLE=1 npm run build
```

The output is `dist/index.html`. It contains all code and styles and needs no server, so you can host it anywhere or open it straight from disk.

## How to play

1. **Pick a government, a starting point and a difficulty** from the main menu. Developing, Emerging and Developed starts change how rich and how old the nation is.
2. **Read the Advisors tab.** Ten advisors (finance, energy, health, education, defence, interior, transport, tourism, foreign affairs and science) raise alerts, many with a one-tap fix.
3. **Grow the economy.** Build districts and plants, survey for deposits, and balance the budget on the Budget tab.
4. **Mind the clock.** In a republic with elections on, the top bar counts down to the next vote and shows the polls.
5. **Check the Legacy tab** to see how your rule is scored.

The game speeds up and slows down with the buttons in the top bar. **Space** pauses and resumes. **☰ Menu** returns to the main menu, which also holds the full changelog.

## Project layout

```
src/
├── sim/            pure-JS simulation (no React, runs in Node too)
│   ├── engine.js       the tick loop, budget, actions and save/load
│   ├── data.js         buildings, materials, techs, starting cities
│   ├── econ.js         growth, inflation, banks, the crown
│   ├── trade.js        world prices, budget flows
│   ├── parliament.js   seats, bills, cabinet, crises
│   ├── regime.js       kingdom and planned-state rules
│   ├── military.js     wars, goals, supply, occupation
│   ├── debt.js         bonds, ratings, IMF
│   ├── space.js        launch programmes
│   ├── advice.js       advisor alerts and one-tap actions
│   └── …               world, society, climate, history, tourism, hosting
├── ui/             React panels (one per tab) and the map
├── changelog.js    version history shown in the main menu
├── App.jsx         layout, game loop, main menu wiring
└── main.jsx
tools/
└── play.mjs        balance bot (see below)
```

## Development notes

- **Deterministic by design.** The simulation uses a seeded generator (`rnd(g)`), so a game can be replayed and tested.
- **Weekly ticks.** `tick(g, 0.25)` advances one week; money is in millions of dollars.
- **Saves** live in `localStorage` under `idle-nation-save-v1`. Older saves are repaired on load by the `repair*` functions in each module, so new features do not break old games.
- **Offline progress.** When you come back to the tab, the game catches up with capped offline progress.

### Balance bot

`tools/play.mjs` plays many seeded games and reports how many survive their first election. Copy it next to `package.json` and run:

```bash
node play.mjs <stage> <seeds> <years>     # e.g. node play.mjs 0 20 20
```

It is the quickest way to see whether a balance change made the early game too hard or too easy. All numbers in the game are first-guess tuning, so expect them to change.

## Changelog

The full version history lives in the game's main menu and in [`src/changelog.js`](src/changelog.js).

## Ideas for the future

- Living neighbour AIs and world events (embargoes, chip shortages, wars) that react to your government type
- Espionage and sabotage
- Migration and refugees
- A guided tutorial and richer tooltips
- Scenarios and a high-score board

---

<div align="center">

Made with React, Vite and too many spreadsheets in the head. Aurelia is fictional; any resemblance to a real country is a coincidence.

</div>
