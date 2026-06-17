# Custom Visuals Guide

## Current State

The current build now ships with a handcrafted SVG visual set:

1. animated player sprite sheet
2. animated enemy sprite sheets for all current enemy types
3. biome terrain tile sheets
4. obstacle tile sheets
5. loot icon sheet
6. stairs sheet

These assets are stylized runtime art, not final commercial-grade illustration. They establish a stronger visual identity and a clean pipeline for future swaps.

## Current Asset Locations

1. `public/assets/sprites/`
2. `public/assets/tiles/`
3. `public/assets/ui/`
4. `src/game/render/assetManifest.ts`
5. `src/game/render/assetManager.ts`

## Recommended Visual Direction

Aim for:

1. dark fantasy silhouettes
2. exaggerated enemy readability
3. high-contrast telegraphs
4. bright rarity feedback
5. chunky mobile-readable UI icons

## Asset Strategy

### Best First Upgrade

Replace primitives in this order:

1. player sprite
2. 5 enemy sprites
3. projectile sprites
4. loot icons and beams
5. floor tile/background textures
6. skill and inventory icons

### Keep Readability Rules

1. Player silhouette must stay brighter than the floor.
2. Enemy attack telegraphs must stay readable on a phone at arm's length.
3. Rare loot should be identifiable without opening the inventory.
4. Item icon color should still respect rarity colors.

## Practical Asset Specs

### Sprite Sizes

Recommended starting sizes:

1. player and enemies: `64x64`
2. projectiles: `24x24` or `32x32`
3. item icons: `48x48`
4. UI icons: `32x32`

### Export Format

1. use `PNG` for sprites and icons
2. use texture atlases only after the visual set is stable
3. keep source files in layered format outside the runtime bundle if possible

### Naming Convention

Use a consistent naming scheme:

```txt
player_idle.png
enemy_bruiser.png
enemy_archer.png
projectile_arcane_bolt.png
projectile_arrow.png
loot_beam_rare.png
icon_skill_nova.png
icon_item_rustbound_sword.png
```

## How To Integrate Art In This Project

### Phase 1

1. add files under `public/assets/` or `src/assets/`
2. register them in `src/game/render/assetManifest.ts`
3. let `src/game/render/assetManager.ts` preload them
4. consume them in `src/game/render/canvasRenderer.ts`

### Current Runtime Conventions

1. actor sheets are horizontal strips of frames
2. animation timing is defined in the manifest
3. per-actor anchor points are defined in the manifest
4. biome-to-tile mapping is defined in the manifest

### Phase 2

If you add animation:

1. define a sprite metadata table per actor type
2. track animation state separately from combat state
3. keep simulation authoritative and visuals derivative

Do not make hit timing depend on animation playback until the combat loop needs it.

## Best Asset Sources

Always check license terms before shipping. Good sources to start from:

1. `Kenney` - strong UI/icon and prototyping packs
2. `OpenGameArt` - large free library, mixed quality, check per-asset license carefully
3. `itch.io` asset packs - good for dark fantasy sprite packs and UI kits
4. `Lospec` - palettes and pixel-art tooling inspiration
5. `CraftPix` - useful if license fits your intended use

The current repo art avoids external licensing risk because the runtime set is handcrafted in-repo. If you replace it with external assets, document source and license in this file.

Helpful categories to search for:

1. top-down dungeon tileset
2. dark fantasy icon pack
3. ARPG loot icon pack
4. top-down spell VFX sprites

## Recommended Tooling For Custom Art

Pixel art:

1. Aseprite
2. LibreSprite

Vector/UI:

1. Figma
2. Affinity Designer
3. Illustrator

Texture/material generation:

1. Photoshop
2. Affinity Photo
3. Krita

## VFX Priorities

The most important effects for game feel are:

1. loot beams by rarity
2. hit flash on enemies
3. telegraph circles for casters
4. projectile trails for ranged builds
5. level-up burst and campfire glow

## Audio Resources To Pair Later

When you add sound, good starting sources are:

1. Freesound
2. itch.io SFX packs
3. Sonniss GDC free bundles

Again: validate licenses before shipping.
