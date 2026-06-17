# Next Iterations Design Doc

## Goal

Turn the current playable vertical slice into a more complete live-service-ready ARPG foundation without throwing away the current architecture.

## Near-Term Product Priorities

### 1. Improve Combat Feel

Add:

1. hitstop-lite or micro screen shake toggle
2. weapon-specific attack VFX
3. impact audio and loot audio
4. enemy wind-up animation states
5. richer player state animation sets by weapon family

### 2. Deepen Build Diversity

Add:

1. more weapon families
2. more unique items with scripted effects
3. active skill variants or support gems
4. more passive tree branches

### 3. Improve Dungeon Variety

Add:

1. more floor templates
2. room event modifiers
3. elite and champion enemies
4. miniboss and boss floors
5. biome-specific prop sets and parallax background layers

### 4. Backend Preparation

Next backend-aligned tasks:

1. save schema versioning
2. API DTO definitions
3. account identity boundary
4. offline/online sync conflict rules

## Recommended Engineering Sequence

1. Add content and combat polish first
2. Add schema versioning next
3. Add server-backed repository after schemas stabilize
4. Add multiplayer only after single-player rules are deterministic enough

## Systems To Add Next

### Procedural Layer

1. encounter packs
2. trap tiles
3. random room modifiers
4. floor affixes such as burning, cursed, or swarming

### Progression Layer

1. account unlocks
2. vendor upgrades
3. class archetypes
4. stash expansion

### Itemization Layer

1. item sockets
2. reroll currency types
3. affix tiers by item level
4. target-farm loot tables

### Live Features Layer

1. daily dungeon seed
2. leaderboard-ready run summary
3. cloud save
4. co-op support preparation

## Design Constraints To Preserve

1. mobile readability stays first-class
2. upgrades must feel mechanical, not just numeric
3. UI should stay low-friction in combat
4. backend integration should replace adapters, not core rules

## Refactor Triggers

Refactor only when one of these becomes true:

1. `GameSession` becomes too large to reason about safely
2. multiple new mechanics need reusable effect processing
3. art loading requires a proper asset manager
4. online sync introduces asynchronous authoritative state transitions

## Proposed Medium-Term Modules

If the project grows, split these out of `gameSession`:

1. `combatRuntime.ts`
2. `enemyRuntime.ts`
3. `progressionRuntime.ts`
4. `campfireRuntime.ts`
5. `serialization.ts`
