# AGENT.md

## Purpose

This repository is a mobile-first browser ARPG client. Agents working here should preserve the separation between simulation, UI, and persistence so future backend work stays low-risk.

## Core Principles

1. Keep changes small and data-driven.
2. Prefer extending content tables before adding one-off logic.
3. Do not move runtime entity simulation into React state.
4. Preserve mobile-first readability and touch ergonomics.
5. Preserve backend-ready abstractions, especially save and content boundaries.

## Architecture Rules

1. `src/game/core/gameSession.ts` owns the live run simulation.
2. `src/game/render/*` draws the world and should stay render-only.
3. `src/state/*` exposes lightweight UI snapshots through Zustand.
4. `src/ui/*` should not contain combat or progression rules.
5. `src/game/services/localSaveRepository.ts` is an adapter, not the domain model.
6. New persistence work should go through the `SaveRepository` interface first.
7. Visual assets should be registered through `src/game/render/assetManifest.ts`.
8. Asset loading should go through `src/game/render/assetManager.ts`.

## Gameplay Rules

1. Every upgrade should create a noticeable gameplay shift.
2. Avoid filler stats and dead skill nodes.
3. New enemies must include a readable counterplay pattern.
4. Mobile fairness matters: telegraphs, hit readability, and button reach are part of correctness.

## Code Style

1. Use TypeScript types first, then implementation.
2. Prefer pure helpers for deterministic calculations.
3. Avoid hidden coupling between UI components and engine internals.
4. Keep names concrete and domain-specific.
5. Add comments only where intent is not obvious from code.

## When Adding Features

1. Start with content/config changes if possible.
2. If runtime behavior changes, update `gameSession` and keep rendering separate.
3. If the feature touches save data, document the schema impact in `docs/ARCHITECTURE.md`.
4. If the feature changes art needs, update `docs/CUSTOM_VISUALS.md`.

## Art Pipeline Rules

1. Put runtime art assets under `public/assets/`.
2. Prefer sheet-based animation over many individual frame files.
3. Keep actor frame sizes consistent unless there is a clear need.
4. Anchor points belong in the manifest, not in scattered renderer code.
5. New biome tiles and obstacle sets should keep mobile contrast and silhouette clarity.

## Verification

Run these before considering work complete:

```bash
npm run build
```

Manual checks expected for gameplay-facing changes:

1. Desktop keyboard play loop
2. Mobile/touch layout sanity
3. Inventory, stash, and vendor flow
4. Death reset and persistence behavior

## Avoid

1. Large refactors without a concrete payoff
2. Rendering world entities as DOM nodes
3. Feature logic inside Zustand stores
4. Direct localStorage calls outside the repository adapter
5. Asset additions without documenting naming and source/license constraints
