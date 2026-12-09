# TOONOPOLIS – A Living Tamil World

## Summary

TOONOPOLIS is a browser-based 3D cartoon simulation of a Madurai-inspired Tamil town. You play as one of ten residents and explore the town on foot, by auto or by bus. A single shared clock drives everything: one real minute is one game hour. Around you, autonomous townsfolk, traffic, weather, the six Tamil seasons, configurable festivals and a rule-based story engine keep the town busy. Stories play as cinematic scenes in Tamil, Tanglish or English.

The world lives **only in memory for the current browser session**. There is no account, no database and no browser storage, so **refreshing the page starts a brand-new world**. "End session" in Settings does the same thing.

Stack: React 19, TypeScript (strict), Vite 8, Three.js with React Three Fiber 9 and drei 10, Zustand 5, Tailwind CSS 4, Framer Motion, Lucide icons, Vitest with React Testing Library, Playwright and ESLint.

---

## Quick start

Requires Node.js 20 or newer.

```bash
npm install
npm run dev          # http://localhost:5173
```

| Command | Purpose |
| --- | --- |
| `npm run dev` | Development server with hot reload |
| `npm run build` | Type-check (`tsc -b`) and production build to `dist/` |
| `npm run preview` | Serve the production build locally |
| `npm run typecheck` | TypeScript project build without emitting |
| `npm run lint` | ESLint |
| `npm test` | Unit and component tests (Vitest + jsdom) |
| `npm run test:e2e` | Playwright end-to-end tests (builds, then serves on port 4173) |

The production build uses a relative base (`./`), so `dist/` can be hosted from any static path.

### End-to-end tests

```bash
npx playwright install chromium     # once
npm run test:e2e                    # four viewports: desktop, laptop, tablet, mobile
```

If browsers can't be downloaded (for example on an offline CI box), point Playwright at an existing Chromium:

```bash
PLAYWRIGHT_CHROMIUM_EXECUTABLE=/path/to/chrome npm run test:e2e
```

The suite runs WebGL through SwiftShader (software rendering), so frame rates in tests are low by design.

---

## How to play

1. **Intro.** Choose a language (தமிழ் / Tanglish / English). Optionally turn on sound; audio starts only after this click. Then press **Start Exploring**.
2. **Character selection.** Ten cards with rendered portraits and a live 3D turntable. Open a **profile** to see bio, traits, daily routine, interests and goals.
3. **Enter City.** You take control of the character where they currently are. The rest of the town carries on around you.

### Controls

| Action | Desktop | Touch |
| --- | --- | --- |
| Move (camera-relative) | WASD or arrow keys | Left joystick |
| Run | Hold Shift | Push the joystick to the edge |
| Interact (talk, start a story, next line) | E or Enter | Hand button |
| Orbit or zoom the camera | Drag, mouse wheel | Drag, pinch |
| Third-person / overhead camera | C, or the camera switch | Camera button |
| Map | M | Map tab |
| Pause, or next line in a scene | Space | — |
| Clock speed (pause, 1×, 2×, 4×, 8×) | 1–5 | Speed buttons |
| Close panel or pause a scene | Esc | Close button |

### Things to try

- **Map:** tap a place, compare Walk, Auto and Bus routes with ETAs, then press **Go**. The route is drawn in the world and on the map.
- **Actions:** each location offers activities, such as tea at Murugan's stall, worship at the temple, a work shift or shopping. Actions cost money and change energy and mood. Long actions fast-forward the clock.
- **People:** chat with characters near you. Relationships (friendship, trust, romance) change, and characters remember what happened for the rest of the session.
- **Calendar:** see the Tamil month, season and Thiruvalluvar year. You can also jump to an upcoming festival, change the weather, skip hours, or start **The Great Monsoon** story arc.
- **Stories:** browse all 28 scenes, see why a scene is locked (time, weather, festival, relationship or prerequisite), and play or replay scenes.
- **Switch character** at any time without resetting the world.

---

## Features at a glance

- **World clock.** One clock for every system. 1 real minute = 1 game hour at 1×, with speeds of pause, 1×, 2×, 4× and 8×. The clock freezes during cinematic scenes.
- **Tamil calendar.** Twelve solar months, six seasons (இளவேனில், முதுவேனில், கார், கூதிர், முன்பனி, பின்பனி) and the Thiruvalluvar year.
- **Weather.** Eight weather types, weighted by season. Rain is GPU-based, roads get wet with puddles, and the effects also include fog, wind on trees, lightning and drifting clouds.
- **Festivals.** Pongal, Margazhi, Chithirai (with a moving temple chariot), Tamil New Year, Aadi Perukku, Vinayagar Chathurthi, Navaratri (golu), Deepavali, Karthigai Deepam, Independence Day and Republic Day.
  - Festivals add decorations and crowd hotspots, and change traffic and shop hours.
  - Dates live in `src/config/festivals.ts`. Lunar-dated festivals appear only for years with verified dates (2026 and 2027).
- **City events.** Street cricket, weddings, school annual day, college culturals and road works.
- **Town layout.** Ten districts and 33 named places with bilingual Tamil/English signs.
  - Landmarks are built procedurally: a gopuram temple, railway station, bus stand, college, tech park, market, mall, cinema, hospital, park, playground and school.
- **Population.** Ten main characters with weekday and weekend schedules, rain rescheduling, wages and personal vehicles.
  - Up to 150 NPCs in 12 roles, updated through distance-based LOD.
- **Traffic.** Left-hand traffic with signals, pedestrian yielding, parking, road closures and two ring-road buses that passengers really board.
- **Stories.** 28 authored scenes across comedy, friendship, family, romance, mystery, cultural, development and everyday life, plus procedural chats.
  - Scenes include choices with consequences, camera shots, 18 animation states and facial expressions.
- **Accessibility.**
  - Reduced motion (follows the OS setting by default) and a simplified HUD.
  - Keyboard control, focus-visible styles, ARIA roles on controls and meters, and live regions for dialogue and notices.
- **Performance.** HIGH, MEDIUM and LOW profiles detected per device, adaptive switching through drei `PerformanceMonitor`, and a performance overlay (`?perf` or Settings).

---

## Project structure

```
src/
  App.tsx, main.tsx            Root: SessionProvider above all screens
  config/                      Data: Tamil calendar, festivals and city events, location actions
  game/
    core/                      Shared types, typed EventBus
    world/                     WorldManager, WorldClock, TamilCalendar, WeatherEngine, EventEngine, city layout
    navigation/                NavGraph (A*), Pathfinder (walk/auto/bus), collision, traffic
    characters/                Character definitions and manager, NPCs, relationships, memory
    stories/                   Story library, StoryEngine (rules), ScreenplayEngine (staging), dialogue
    rendering/                 Procedural character rig, vehicle models, geometry utilities, quality profiles
    environment/               City builder, buildings, landmarks, sign atlas, lighting
    audio/                     Procedural WebAudio engine
    session/                   SessionProvider (simulation loop) and HUD snapshot
  components/three/            React Three Fiber scene components
  ui/                          Screens, HUD, panels, hooks, i18n
  store/appStore.ts            Zustand UI store (non-persistent)
tests/unit/                    Vitest: simulation and UI tests
tests/e2e/                     Playwright: flows across four viewports
docs/ARCHITECTURE.md           Architecture, data flow and design decisions
```

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for details.

---

## Session model and privacy

- A single in-memory `WorldManager` is created when you enter the city. It is owned by `SessionProvider`, which is mounted at the root, so moving between screens never resets it.
- Nothing is written to `localStorage`, `sessionStorage`, IndexedDB or cookies. The unit tests and the e2e suite both assert this.
- There are no network calls at runtime. Fonts are bundled, and every 3D model and sound is generated in code. No API keys are used.
- **A refresh, or "End session", discards the world.**

---

## Known limitations

- **Procedural art only.** Characters are hierarchical primitive rigs with procedural pose animation, not skinned GLB models. Buildings, vehicles and decorations are merged primitives. This keeps the download small and fully original, but it is stylised rather than detailed.
- **No physics engine.** Rapier was deliberately left out. Movement, traffic and collisions are kinematic: footprints come from a spatial-hash AABB grid, and vehicles follow lanes. Camera occlusion uses a footprint test that lifts the camera over roofs instead of a full raycast.
- **Lunar festival dates** are included only for verified years (2026 and 2027). Solar-calendar festivals (Pongal, Tamil New Year, Aadi Perukku, Margazhi) and Gregorian ones are computed for any year. To extend coverage, add entries to `dated` in `src/config/festivals.ts`.
- **Traffic is simplified.** There is no overtaking, no lane changes and no accidents. Autos and scooters used by characters are personal vehicles separate from the traffic simulation.
- **Dialogue is text.** "Voices" are short synthesised blips, not recorded speech. Background music is a generated Mohanam-scale motif.
- **The story library is finite:** 22 standalone scenes plus the 6-scene monsoon arc, with procedural chats filling the gaps. Scenes repeat after a cooldown.
- **Rendering cost.** A discrete or integrated GPU is recommended. Software WebGL (for example SwiftShader in CI) runs at single-digit frame rates. The JavaScript bundle is about 1.7 MB (≈ 500 kB gzipped). The 3D scene is code-split from the menus.
- **Browser coverage.** The e2e suite runs on Chromium only. Firefox and Safari were not tested automatically.
- **Touch layout.** Touch tablets up to 1024 px wide use the touch layout (joystick). Desktop-class keyboards on such tablets still work.
