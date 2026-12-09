# TOONOPOLIS – Architecture

## Summary

TOONOPOLIS separates a **deterministic, framework-free simulation** (`src/game/**`) from a **React presentation layer** (`src/components/three/**` and `src/ui/**`).

- **Ownership.** One `WorldManager` instance owns all simulation state for a session. It is created and ticked by `SessionProvider`, which is mounted at the application root, so navigating between screens never resets the world.
- **Three consumers per frame.**
  - The 3D scene reads the world directly inside `useFrame`, with no React re-render.
  - The HUD receives a serialisable snapshot through Zustand about four times a second, and immediately whenever dialogue changes.
  - Audio receives an ambience mix every half second.
- **No persistence.** Nothing is persisted. The browser tab is the session boundary.
- **Procedural assets.** All geometry, animation and sound are generated in code. The only static assets are the bundled Tamil fonts.

This document describes:

- the module layers and runtime data flow;
- each major subsystem;
- rendering and performance strategy;
- testing;
- the main design decisions and their trade-offs.

---

## 1. Layers

| Layer | Location | Depends on | Notes |
| --- | --- | --- | --- |
| Configuration data | `src/config` | core types | Tamil months and seasons, festivals and city events, location actions. Pure data and small rule types. |
| Simulation | `src/game/{core,world,navigation,characters,stories,session}` | config | No React and no DOM, except `SessionProvider`. Unit-testable in Node and jsdom. |
| Procedural assets | `src/game/{rendering,environment,audio}` | three, Web Audio | Builders that return Three.js objects or audio graphs. |
| 3D scene | `src/components/three` | simulation, assets, R3F | Mirrors world state every frame. Owns no game state. |
| UI | `src/ui`, `src/store` | simulation (read-only snapshot plus action calls) | Screens, HUD, panels, input hooks. |

The rule is one-directional: the simulation never imports from the scene or the UI.

## 2. Runtime data flow

```
            user input (keys, joystick, clicks)
                         │
                         ▼
 ┌────────────── SessionProvider (root) ───────────────┐
 │  requestAnimationFrame loop                          │
 │    world.update(dt) ──► clock, weather, events,      │
 │                         characters, NPCs, traffic,   │
 │                         stories, screenplay          │
 │    every 250 ms / on dialogue change:                │
 │      useApp.setState({ hud: buildHud(world) })       │
 │    every 500 ms: audio.setAmbience(...)              │
 └──────────────────────────────────────────────────────┘
        │ world() getter                 │ HudSnapshot (Zustand)
        ▼                                ▼
  R3F useFrame readers            React HUD components
  (characters, crowd,             (top bar, panels, map,
   traffic, lighting, FX)          story overlay)
```

- **Writes** from the UI go through `useWorldAction()`. It calls a `WorldManager` method, such as `travelTo`, `doAction`, `playStory`, `selectCharacter`, `setSpeed` or `forceWeather`, and then publishes a fresh snapshot.
- **Keyboard and joystick input** is converted from camera-relative to world space using the shared `cameraState.yaw`. The result is written to `world.input`, which the character manager consumes on the next tick.
- **The world event bus** (`EventBus<WorldEvents>`) carries `notice`, `sfx`, `storyStart`, `storyEnd`, `arrived` and `thunder` events. `SessionProvider` subscribes for audio cues.

## 3. Simulation subsystems

### 3.1 WorldClock and Tamil calendar

- `WorldClock` advances game minutes as `realSeconds × speed`, so one real second equals one game minute at 1×. Speeds are 0, 1, 2, 4 and 8.
- It exposes the hour, the day index, the Gregorian date, the Tamil date and the time-of-day phase.
- `TamilCalendar.toTamilDate` uses the solar month start table in `config/tamilCalendar.ts`. From Thai 1 the Thiruvalluvar year is the Gregorian year + 31. Each month maps to one of six seasons.

### 3.2 WeatherEngine

- Weather types are picked with season weights (`SEASON_WEATHER`). Continuous parameters (cloud, rain, fog, wind, heat) ease toward each type's targets.
- Wetness accumulates during rain and dries with sun.
- Lightning is an impulse.
- `force(type, now, minutes)` overrides the weather for a while; the Calendar panel uses it.

### 3.3 EventEngine (festivals and city events)

- Festival rules come in three kinds:
  - `gregorian`: fixed month and day;
  - `tamil`: Tamil month and day, computed for any year;
  - `dated`: explicit dates for lunar festivals, verified against Tamil Nadu government holiday lists for 2026 and 2027.
- A lunar festival with no verified date for a year simply does not occur that year. Dates are never guessed.
- Active events contribute:
  - decoration tags;
  - crowd hotspots (used by NPC planning);
  - a traffic factor;
  - opening hours (`live`);
  - road closures.
- City events (cricket, wedding, school day, college fest, road works) are rolled per day from a seeded RNG.

### 3.4 Navigation

- **`NavGraph`.** A road grid with nodes every 20 m on seven arterial roads (133 nodes) and A\* with a Manhattan heuristic. Edges can be closed dynamically, for example by monsoon flooding or road works.
- **`Pathfinder.route(from, to, mode)`:**
  - **walk:** A\*, then the polyline is offset to the left-hand pavement (`PED_OFFSET` 5.3 m).
  - **auto:** A\* along the left-hand lane (`LANE_OFFSET` 2.1 m) at auto speed.
  - **bus:** walk to the best stop, ride the ring-road bus loop, then walk from the alighting stop. Boarding and alighting are coordinated with the actual buses in `TrafficEngine`.
- **`CollisionWorld`.** A spatial-hash grid of building AABBs with `pointBlocked`, `resolve` (slide along walls) and `segmentBlocked`. Free-roam movement and the camera occlusion check use it.

### 3.5 TrafficEngine

- Kinematic vehicles (car, bus, auto, motorcycle, scooter, bicycle, van) move node to node along lanes, keeping spacing behind the vehicle in front.
- Signals run a 24 s cycle with per-junction offsets. Vehicles stop on red or amber and yield to pedestrians and the player near their path.
- Closed edges force a U-turn.
- Parking bays absorb vehicles at night and release them at rush hour, holding the active count at the quality budget (`maxActive`).
- Two ring-road buses dwell at stops and carry passengers.

### 3.6 Characters and NPCs

- **`CharacterManager`** holds the ten main characters' state: position, animation, expression, route, location, indoor status, energy, mood, money, inventory, props and bus phase.
  - Uncontrolled characters follow weekday or weekend schedules, with rain rescheduling, and travel autonomously.
  - The controlled character takes input or auto-travel.
  - Characters in a scene are "directed" by the screenplay.
- **`NPCManager`** runs up to 150 townsfolk in 12 roles.
  - It plans by role, hour, weather and festival hotspots.
  - LOD tiers (near < 40 m, mid < 90 m, far) update every 1, 3 or 10 frames, and indoor NPCs every 20.
  - A budget of 6 path searches per frame applies.
  - Separation uses a spatial hash, and NPCs react to the player.
- **`RelationshipEngine`** tracks seeded pairwise friendship, trust and romance. Relationship types change as values cross thresholds.
- **`MemoryManager`** keeps per-character memories (up to 40) and a town history (up to 200), for the session only.

### 3.7 Stories

- **`storyLibrary`** holds 22 standalone stories and the Great Monsoon arc (6 staged scenes).
  - A story has an id, category, locations, cast and requirements (time window, weather, season, festival, relationship thresholds, memories, prerequisites).
  - It also has a priority, cooldown, consequences and a `script()` that returns a screenplay action list.
- **`StoryEngine`** evaluates requirements against a `StoryEvalCtx` and returns a human-readable reason when a story is locked.
  - It picks the best story for a location, tracks done, last-played and cooldown state, and advances arcs.
  - Arc stages are keyed to days since the arc started and apply world effects such as closures, closed shops and a traffic factor.
- **`ScreenplayEngine`** stages a script relative to a scene anchor (a location entrance).
  - Actions: enter, walk-to-mark, face, animation, expression, say, camera shot, wait, prop, choice, leave, sfx, fx and title.
  - Blocking types are walk, line, choice and time.
  - Line length scales with text length (2.6–7.5 s).
  - It supports pause, next, skip (auto-chooses and applies consequences once) and replay (never re-applies consequences).
- **`DialogueEngine`** generates procedural chats from greetings, weather, festival, topic, reply and farewell tables. Lines carry each character's honorifics and fillers in Tamil, Tanglish and English.

### 3.8 Session and HUD snapshot

- **`SessionProvider`** exposes `world()`, `start()`, `end()` and `publishNow()`.
- **`buildHud(world)`** produces a plain object that React can diff cheaply. It includes:
  - clock, weather, festivals, events and upcoming festivals;
  - player details;
  - all characters;
  - nearby interactables and location actions;
  - story status list and arc progress;
  - scene view, notices and history;
  - closures and performance counters.

## 4. Rendering

| Component | Technique | Draw calls (approx.) |
| --- | --- | --- |
| `CityStatic` | City geometry merged per material through `GeoBuilder`: ground, blocks, walls, windows, glow, signs, lamps | ~10 |
| Trees | Two InstancedMeshes (palm, neem) with a wind vertex shader injected via `onBeforeCompile` | 2 |
| Signboards | Tamil/English canvas atlas (2048²) rendered after fonts load, on textured quads | 1 |
| `MainCharacters` | Ten procedural rigs: joint hierarchy (hips → spine → shoulders → elbows, thighs → knees, neck → head) with per-joint merged meshes and a face (brows, lids, pupils, mouth) | ~10 per character |
| `NPCRenderer` | Ten shared InstancedMeshes (torso, pelvis, skirt, legs, arms, head, hair, umbrella) with matrices composed per frame; limbs swing from walk phase | 10 |
| `TrafficRenderer` | Two InstancedMeshes per vehicle type (tinted body, fixed details), plus the train | 15 |
| `WeatherFX` | GPU rain (line segments animated in the vertex shader inside a camera-following box), instanced clouds and birds | 3 |
| `FestivalDecor` | Merged geometry rebuilt only when the active event set changes; a glow mesh for lamps and string lights; the moving chariot | ≤ 3 |
| `EnvironmentController` | Sun direction, colour and intensity; hemisphere light; fog; sky shader; lamp, window and sign emissives; wet roads; puddles; signals | 0 |
| `CameraRig` | Follow (orbit, zoom, travel auto-align, occlusion lift), map (pan, zoom, isometric) and cinematic (wide, two, close, over, low, top, orbit with hard cuts) | 0 |

- **Materials.** Most geometry shares one vertex-coloured `MeshStandardMaterial`, so the GPU binds few states.
- **Lighting.** `computeLighting(hour, cloud)` returns a coherent palette blended between night, dawn, day, dusk and overcast. Nights stay readable with a moonlit ambient.
- **Quality profiles** (`QualityManager`):

| | HIGH | MEDIUM | LOW |
| --- | --- | --- | --- |
| Pixel ratio | 1–2 | 1–1.5 | 0.75–1 |
| Shadows | 2048² | 1024² | off |
| NPC budget | 150 | 90 | 45 |
| Active vehicles | 40 | 26 | 14 |
| Rain drops | 2400 | 1300 | 500 |
| Clouds | 26 | 18 | 10 |
| Decoration density | 1.0 | 0.7 | 0.4 |
| Name tags | yes | yes | no |

- The initial profile comes from `detectQuality()`, which looks at the GPU renderer string, device memory, CPU cores and whether the device is mobile or touch.
- With auto quality on, drei's `PerformanceMonitor` steps down or up on sustained frame-rate changes.
- Changing quality re-budgets NPCs and traffic without resetting the world.

## 5. UI

- **Screens:** `IntroScreen` (lightweight animated diorama), `CharacterSelect` (offscreen-rendered portraits plus one live turntable), `CharacterProfile` and `CityScreen`.
- `CityCanvas` is code-split with `React.lazy`, so the menus load without the full 3D scene.
- **HUD:**
  - top bar (clock, Gregorian and Tamil date, season, weather, festival badge, speed);
  - character panel;
  - interaction panel (location actions, stories here, nearby people, pending story);
  - bottom bar;
  - minimap;
  - map overlay (SVG, with zoom, pan, search, mode-specific route preview and ETA);
  - drawers for stories, people, memories, calendar, settings and character switching;
  - story overlay (letterbox, title cards, typewriter dialogue, choices, controls);
  - toasts, NPC speech bubble and performance overlay.
- **Mobile and touch layout** (≤ 767 px, or a coarse pointer up to 1024 px): compact HUD, joystick, interact button, an actions sheet in place of the side panel, and bottom navigation.
- **Accessibility:**
  - reduced motion (a Framer `MotionConfig` plus a CSS override; the camera snaps and orbit shots become static);
  - simplified HUD;
  - full keyboard control and focus-visible outlines;
  - ARIA roles on radio groups, switches and meters;
  - `aria-live` dialogue and notices;
  - screen-reader text for typewriter dialogue.

## 6. Audio

`AudioManager` builds a Web Audio graph only after a user gesture:

- music, ambience, sfx and voice buses under a master gain;
- ambience layers (traffic, rain, wind, market chatter, night drone) mixed from the world state around the player;
- synthesised sound effects (horn, bell, thunder, cheer, pour, whistle, drum, firecracker, blips);
- birdsong;
- festival percussion;
- a Mohanam-scale melodic motif.

## 7. Testing

| Suite | Tool | Scope |
| --- | --- | --- |
| `tests/unit/calendar.test.ts` | Vitest | Tamil months and seasons, Thiruvalluvar year, 1 real minute = 1 game hour, date progression, time-of-day phases |
| `tests/unit/weather-events.test.ts` | Vitest | Deterministic weather, wetness, Tamil/Gregorian/verified-date festival rules, live hours, upcoming list |
| `tests/unit/navigation.test.ts` | Vitest | Connected graph, reachable doors, routes avoid buildings, closures, left-hand offsets, collision sliding, bus routing |
| `tests/unit/world.test.ts` | Vitest | Initialisation, one-loop advancement, character selection, travel, free roam, story consequences, monsoon arc, festival jump, dispose, location actions |
| `tests/unit/stories-dialogue.test.ts` | Vitest | Every script builds, story gating and prerequisites, non-repeatable stories, honorifics, trilingual chats, relationship evolution, bounded memories |
| `tests/unit/ui.test.tsx` | Vitest + RTL | Intro, selection (10 characters), top bar speed, map routing and travel, character switching keeps the world, story overlay, no browser storage, session end and restart |
| `tests/e2e/app.spec.ts` | Playwright × 4 viewports | Full flow, map travel and cancel, switching, calendar, weather, stories, refresh and End session resets, no storage, layout fit, zero console errors |

WebGL components are mocked in jsdom tests. The simulation under test is always the real one.

## 8. Design decisions

1. **Simulation outside React.** Hundreds of agents updating at 60 Hz would overwhelm React reconciliation. The world is plain TypeScript, and React sees a throttled snapshot.
2. **Single loop, single clock.** One `requestAnimationFrame` loop in `SessionProvider` drives every system from the same `WorldClock`. This rules out drift between time of day, schedules, weather and traffic.
3. **Procedural rather than downloaded assets.** No asset licensing questions, a tiny payload and a consistent cartoon look. The trade-off is stylised fidelity.
4. **Kinematic movement instead of Rapier.** Lane- and path-following agents do not need rigid-body dynamics. Kinematic updates are cheaper, deterministic and easy to test.
5. **Deterministic seeds.** Every subsystem draws from seeded `mulberry32` streams, so tests can reproduce exact worlds (`new WorldManager({ seed })`).
6. **Verified dates only.** Lunar festival dates are data, not guesses. Missing years produce no festival rather than a wrong one.
7. **Session-only state.** This is required by the brief: a refresh resets the world. The no-storage guarantee is asserted in both unit and e2e tests.
