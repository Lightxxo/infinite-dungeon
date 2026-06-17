# Architecture

## High-Level Split

The codebase is intentionally split into three layers.

### 1. Simulation Layer

Location: `src/game/core`, `src/game/content`, `src/game/services`

Responsibilities:

1. Run state
2. Combat resolution
3. Enemy behavior
4. Loot generation
5. Progression
6. Floor transitions

Primary entry point:

1. `src/game/core/gameSession.ts`

### 2. Rendering Layer

Location: `src/game/render`

Responsibilities:

1. Draw the world to canvas
2. Render entities, telegraphs, projectiles, loot beams, and environment
3. Stay free of game-rule decisions
4. Resolve visual assets from the shared manifest and asset loader

Primary entry point:

1. `src/game/render/canvasRenderer.ts`
2. `src/game/render/assetManifest.ts`
3. `src/game/render/assetManager.ts`

### 3. UI Layer

Location: `src/ui`, `src/state`, `src/app`

Responsibilities:

1. HUD
2. Inventory and equipment
3. Skill tree
4. Campfire, stash, vendor
5. Mobile control overlays

## Data Flow

1. `GameSession` owns mutable runtime state
2. `GameSession` emits a lightweight `RunViewState` snapshot into Zustand
3. React components read Zustand state and call `GameSession` methods
4. Canvas rendering pulls a world snapshot directly from `GameSession`

This keeps React rerenders out of the combat loop.

## Persistence Boundary

Interface:

1. `SaveRepository`

Current adapter:

1. `createLocalSaveRepository()`

Why it matters:

1. The rest of the game does not know whether data came from localStorage, REST, or WebSocket sync
2. Backend integration later should mainly replace the repository implementation, not the simulation model

## Content Model

Content is data-first.

Examples:

1. `src/game/content/enemies.ts`
2. `src/game/content/items.ts`
3. `src/game/content/skills.ts`
4. `src/game/content/floorTemplates.ts`
5. `src/game/content/affixes.ts`

Preferred extension pattern:

1. add content data
2. add minimal runtime logic only if the new content introduces a genuinely new mechanic

## Backend-Ready Mapping

Future backend services can map cleanly to these concepts:

1. `MetaState` -> account save, stash, currency, settings
2. `RunPersistenceState` -> resumable dungeon run
3. item instances -> serialized equipment/inventory records
4. unlocked skill node ids -> passive tree allocation state

## Performance Notes

1. The world uses canvas, not DOM entities
2. Simulation runs in a fixed timestep
3. UI state is throttled before being pushed to React
4. Visuals use preloaded SVG sheets and tile atlases

## Safe Extension Points

Good places to add future work:

1. new item effects in `gameSession`
2. new content definitions in `src/game/content`
3. new save backend via `SaveRepository`
4. new visual skinning in `canvasRenderer` and `CUSTOM_VISUALS.md`
