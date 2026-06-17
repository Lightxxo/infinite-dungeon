# Project Overview

## What It Is

Infinite Dungeon is a frontend-only, browser-playable ARPG client built with:

1. React
2. TypeScript
3. Vite
4. Zustand
5. Canvas 2D rendering

The project targets both desktop and mobile browsers, with a mobile-first control model.

## Current Gameplay Scope

Implemented in this version:

1. Top-down real-time combat loop
2. Auto-attacking player with two active skills
3. Floor progression with difficulty scaling
4. 5 enemy types
5. 20 item templates with rarity and affix rolling
6. Equipment and limited inventory
7. 10-node passive skill tree
8. Campfire checkpoints every 5 floors
9. Vendor and persistent stash
10. Local persistence for gold, stash, and active run state
11. Handcrafted SVG sprite sheets for player, enemies, terrain, obstacles, loot icons, and stairs

## Control Model

Desktop:

1. `WASD` or arrow keys to move
2. `1` for Nova
3. `2` for Rift Step
4. `I` for inventory
5. `K` for skill tree
6. `Esc` to close a modal

Mobile:

1. Left virtual joystick to move
2. Right-side touch buttons for Nova and Rift Step
3. Bag and Tree buttons for meta interfaces

## Roguelite Rules

1. Dying resets the run
2. Gold persists between runs
3. Stash contents persist between runs
4. Backpack, equipped gear, level, and skill tree reset on death

## Content Summary

### Enemies

1. Crypt Bruiser
2. Ash Bulwark
3. Skitterfang
4. Hollow Archer
5. Hex Caster

### Floor Templates

1. Ember Crossroads
2. Shattered Sanctum
3. Wound Garden

### Build Mechanics

Examples already supported:

1. Projectile builds
2. Chain attacks
3. Splash damage
4. Lifesteal
5. Barrier on kill
6. High-crit fast attack builds

## Known Deliberate Constraints

1. Current art is handcrafted SVG runtime art, not final production illustration
2. Dungeon generation is template-driven, not full procgen
3. There is no backend or multiplayer implementation yet
4. Audio is not implemented yet
