import { PLAYER_RADIUS, WORLD_HEIGHT, WORLD_WIDTH } from '../core/constants';
import type { LootDrop, Rect, WorldSnapshot } from '../core/types';
import { clamp, distance, length, rarityColor } from '../core/utils';
import { getVisualAsset } from './assetManager';
import type { SpriteAnimation, SpriteSheetDefinition, TileSheetDefinition } from './assetManifest';
import { actorSprites, lootSheet, obstacleSheets, stairsSheet, terrainSheets } from './assetManifest';

type RenderSize = {
  width: number;
  height: number;
  dpr: number;
};

const positiveModulo = (value: number, divisor: number) => ((value % divisor) + divisor) % divisor;

const snap = (value: number) => Math.round(value);

type WorldLayerCache = {
  key: string;
  canvas: HTMLCanvasElement;
};

let cachedWorldLayer: WorldLayerCache | null = null;

const pickAnimationFrame = (timeMs: number, animation: SpriteAnimation) => {
  const rawFrame = Math.floor(timeMs / (1000 / animation.fps));
  const localFrame = animation.loop === false ? Math.min(animation.count - 1, rawFrame) : rawFrame % animation.count;
  return animation.start + localFrame;
};

const drawSheetFrame = (
  ctx: CanvasRenderingContext2D,
  image: HTMLImageElement,
  sheet: TileSheetDefinition,
  frameIndex: number,
  x: number,
  y: number,
  size = sheet.tileSize,
) => {
  ctx.drawImage(
    image,
    frameIndex * sheet.tileSize,
    0,
    sheet.tileSize,
    sheet.tileSize,
    x,
    y,
    size,
    size,
  );
};

const drawActor = (
  ctx: CanvasRenderingContext2D,
  image: HTMLImageElement,
  sheet: SpriteSheetDefinition,
  animationName: string,
  timeMs: number,
  x: number,
  y: number,
  facingLeft: boolean,
  frameOverride?: number,
) => {
  const animation = sheet.animations[animationName] ?? sheet.animations.idle;
  const frameIndex = frameOverride ?? pickAnimationFrame(timeMs, animation);
  const dx = -sheet.anchorX * sheet.scale;
  const dy = -sheet.anchorY * sheet.scale;
  const dw = sheet.frameWidth * sheet.scale;
  const dh = sheet.frameHeight * sheet.scale;

  ctx.save();
  ctx.translate(snap(x), snap(y));
  if (facingLeft) {
    ctx.scale(-1, 1);
  }
  ctx.drawImage(
    image,
    frameIndex * sheet.frameWidth,
    0,
    sheet.frameWidth,
    sheet.frameHeight,
    dx,
    dy,
    dw,
    dh,
  );
  ctx.restore();
};

const terrainVariant = (tileX: number, tileY: number, floor: number, variants: number) =>
  positiveModulo(tileX * 17 + tileY * 31 + floor * 13, variants);

const lootFrameIndex = (drop: LootDrop) => {
  if (!drop.item) {
    return 0;
  }
  switch (drop.item.slot) {
    case 'weapon':
      return 1;
    case 'helm':
    case 'chest':
      return 2;
    case 'ring':
      return 3;
    case 'charm':
      return 4;
    case 'consumable':
      return 5;
    default:
      return 0;
  }
};

const drawFallbackObstacle = (ctx: CanvasRenderingContext2D, rect: Rect) => {
  ctx.fillStyle = 'rgba(13, 17, 28, 0.96)';
  ctx.fillRect(rect.x, rect.y, rect.width, rect.height);
  ctx.strokeStyle = 'rgba(198, 215, 255, 0.08)';
  ctx.lineWidth = 2;
  ctx.strokeRect(rect.x, rect.y, rect.width, rect.height);
};

const createLayerCanvas = () => {
  const layer = document.createElement('canvas');
  layer.width = WORLD_WIDTH;
  layer.height = WORLD_HEIGHT;
  return layer;
};

const drawGround = (
  ctx: CanvasRenderingContext2D,
  snapshot: WorldSnapshot,
  cameraX: number,
  cameraY: number,
  width: number,
  height: number,
) => {
  const sheet = terrainSheets[snapshot.template.biome];
  const image = getVisualAsset(sheet.src);
  const tileSize = sheet.tileSize;
  const startX = Math.floor(cameraX / tileSize) - 1;
  const endX = Math.ceil((cameraX + width) / tileSize) + 1;
  const startY = Math.floor(cameraY / tileSize) - 1;
  const endY = Math.ceil((cameraY + height) / tileSize) + 1;

  for (let tileX = startX; tileX <= endX; tileX += 1) {
    for (let tileY = startY; tileY <= endY; tileY += 1) {
      const dx = tileX * tileSize - cameraX;
      const dy = tileY * tileSize - cameraY;
      if (image) {
        drawSheetFrame(ctx, image, sheet, terrainVariant(tileX, tileY, snapshot.floor, sheet.variants), dx, dy);
      } else {
        ctx.fillStyle = '#141b24';
        ctx.fillRect(dx, dy, tileSize, tileSize);
      }
    }
  }

};

const buildWorldLayer = (snapshot: WorldSnapshot) => {
  const canvas = createLayerCanvas();
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return canvas;
  }
  drawGround(ctx, snapshot, 0, 0, WORLD_WIDTH, WORLD_HEIGHT);
  drawObstacleTiles(ctx, snapshot, 0, 0);
  return canvas;
};

const getWorldLayer = (snapshot: WorldSnapshot) => {
  const key = `${snapshot.template.id}:${snapshot.floor}`;
  if (!cachedWorldLayer || cachedWorldLayer.key !== key) {
    cachedWorldLayer = {
      key,
      canvas: buildWorldLayer(snapshot),
    };
  }
  return cachedWorldLayer.canvas;
};

const drawPlayerAttackEffect = (
  ctx: CanvasRenderingContext2D,
  snapshot: WorldSnapshot,
  point: { x: number; y: number },
) => {
  const cooldown = snapshot.player.attackCooldown;
  const interval = Math.max(0.001, snapshot.playerStats.attackInterval);
  const activeWindow = Math.min(0.2, interval * 0.36);
  const attackElapsed = interval - cooldown;
  if (attackElapsed < 0 || attackElapsed > activeWindow) {
    return;
  }

  const progress = attackElapsed / activeWindow;
  const facingAngle = Math.atan2(snapshot.playerFacing.y, snapshot.playerFacing.x || 0.0001);
  const sweep = 0.86;
  const startAngle = facingAngle - 0.65 + progress * 0.28;
  const endAngle = startAngle + sweep;
  const radius = 34 + progress * 10;

  ctx.save();
  ctx.translate(snap(point.x), snap(point.y - 2));
  ctx.beginPath();
  ctx.arc(0, 0, radius, startAngle, endAngle);
  ctx.strokeStyle = `rgba(184, 221, 255, ${0.75 - progress * 0.35})`;
  ctx.lineWidth = 4 - progress * 1.25;
  ctx.lineCap = 'round';
  ctx.shadowColor = 'rgba(184, 221, 255, 0.45)';
  ctx.shadowBlur = 8;
  ctx.stroke();
  ctx.restore();
};

const getPlayerAttackFrame = (snapshot: WorldSnapshot) => {
  const attackAnimation = actorSprites.player.animations.attack;
  const interval = Math.max(0.001, snapshot.playerStats.attackInterval);
  const attackWindow = Math.min(0.22, interval * 0.42);
  const attackElapsed = interval - snapshot.player.attackCooldown;
  if (attackElapsed < 0 || attackElapsed > attackWindow) {
    return null;
  }

  const progress = clamp(attackElapsed / attackWindow, 0, 0.999);
  const localFrame = Math.floor(progress * attackAnimation.count);
  return attackAnimation.start + localFrame;
};

const drawObstacleTiles = (
  ctx: CanvasRenderingContext2D,
  snapshot: WorldSnapshot,
  cameraX: number,
  cameraY: number,
) => {
  const sheet = obstacleSheets[snapshot.template.biome];
  const image = getVisualAsset(sheet.src);
  for (const obstacle of snapshot.template.obstacles) {
    const dx = obstacle.x - cameraX;
    const dy = obstacle.y - cameraY;
    if (!image) {
      drawFallbackObstacle(ctx, { ...obstacle, x: dx, y: dy });
      continue;
    }
    const columns = Math.ceil(obstacle.width / sheet.tileSize);
    const rows = Math.ceil(obstacle.height / sheet.tileSize);
    for (let column = 0; column < columns; column += 1) {
      for (let row = 0; row < rows; row += 1) {
        const tileWidth = Math.min(sheet.tileSize, obstacle.width - column * sheet.tileSize);
        const tileHeight = Math.min(sheet.tileSize, obstacle.height - row * sheet.tileSize);
        const variant = positiveModulo(column + row, sheet.variants);
        ctx.drawImage(
          image,
          variant * sheet.tileSize,
          0,
          sheet.tileSize,
          sheet.tileSize,
          dx + column * sheet.tileSize,
          dy + row * sheet.tileSize,
          tileWidth,
          tileHeight,
        );
      }
    }
    ctx.strokeStyle = 'rgba(255,255,255,0.08)';
    ctx.lineWidth = 2;
    ctx.strokeRect(dx, dy, obstacle.width, obstacle.height);
  }
};

export const renderWorld = (
  canvas: HTMLCanvasElement,
  snapshot: WorldSnapshot,
  size: RenderSize,
  reducedMotion: boolean,
  timeMs: number,
) => {
  const { width, height, dpr } = size;
  const displayWidth = Math.max(1, Math.floor(width * dpr));
  const displayHeight = Math.max(1, Math.floor(height * dpr));
  if (canvas.width !== displayWidth || canvas.height !== displayHeight) {
    canvas.width = displayWidth;
    canvas.height = displayHeight;
  }

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return;
  }

  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, width, height);

  const cameraX = snap(clamp(snapshot.player.position.x - width / 2, 0, WORLD_WIDTH - width));
  const cameraY = snap(clamp(snapshot.player.position.y - height / 2, 0, WORLD_HEIGHT - height));
  const screen = (x: number, y: number) => ({ x: snap(x - cameraX), y: snap(y - cameraY) });

  const worldLayer = getWorldLayer(snapshot);
  ctx.drawImage(worldLayer, cameraX, cameraY, width, height, 0, 0, width, height);

  const vignette = ctx.createRadialGradient(width / 2, height / 2, height * 0.12, width / 2, height / 2, height * 0.82);
  vignette.addColorStop(0, 'rgba(255,255,255,0)');
  vignette.addColorStop(1, 'rgba(2,4,10,0.42)');
  ctx.fillStyle = vignette;
  ctx.fillRect(0, 0, width, height);

  const stairsImage = getVisualAsset(stairsSheet.src);
  const exitPoint = screen(snapshot.template.exit.x, snapshot.template.exit.y);
  if (stairsImage) {
    drawSheetFrame(ctx, stairsImage, stairsSheet, snapshot.exitUnlocked ? 1 : 0, exitPoint.x - 24, exitPoint.y - 24);
  }

  for (const telegraph of snapshot.telegraphs) {
    const point = screen(telegraph.position.x, telegraph.position.y);
    ctx.beginPath();
    ctx.fillStyle = 'rgba(255, 110, 128, 0.12)';
    ctx.strokeStyle = 'rgba(255, 110, 128, 0.8)';
    ctx.lineWidth = 3;
    ctx.arc(point.x, point.y, telegraph.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(point.x, point.y, Math.max(6, telegraph.radius * 0.22), 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(255, 185, 195, 0.85)';
    ctx.stroke();
  }

  const lootImage = getVisualAsset(lootSheet.src);
  for (const loot of snapshot.loot) {
    const point = screen(loot.position.x, loot.position.y);
    if (loot.item && loot.rarity !== 'common') {
      const beamColor = rarityColor(loot.rarity);
      const beam = ctx.createLinearGradient(point.x, point.y - 70, point.x, point.y + 16);
      beam.addColorStop(0, `${beamColor}00`);
      beam.addColorStop(0.4, `${beamColor}bb`);
      beam.addColorStop(1, `${beamColor}00`);
      ctx.fillStyle = beam;
      ctx.fillRect(point.x - 12, point.y - 84, 24, 102);
    }
    if (lootImage) {
      drawSheetFrame(ctx, lootImage, lootSheet, lootFrameIndex(loot), point.x - 16, point.y - 16, 32);
    } else {
      ctx.beginPath();
      ctx.fillStyle = loot.item ? rarityColor(loot.rarity) : '#f2cf7a';
      ctx.arc(point.x, point.y, 10, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  for (const projectile of snapshot.projectiles) {
    const point = screen(projectile.position.x, projectile.position.y);
    const trail = Math.max(8, length(projectile.velocity) * 0.015);
    ctx.save();
    ctx.translate(point.x, point.y);
    ctx.rotate(Math.atan2(projectile.velocity.y, projectile.velocity.x));
    ctx.fillStyle = projectile.color;
    ctx.shadowColor = projectile.color;
    ctx.shadowBlur = reducedMotion ? 0 : 14;
    ctx.beginPath();
    ctx.moveTo(projectile.radius + 4, 0);
    ctx.lineTo(-trail, -projectile.radius * 0.7);
    ctx.lineTo(-trail, projectile.radius * 0.7);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  for (const enemy of snapshot.enemies) {
    const point = screen(enemy.position.x, enemy.position.y);
    const sheet = actorSprites[enemy.defId as keyof typeof actorSprites];
    const image = sheet ? getVisualAsset(sheet.src) : null;
    const moving = length(enemy.velocity) > 12;
    const attacking = enemy.telegraphTimer > 0 || enemy.attackCooldown > 0.75;
    const animation = attacking ? 'attack' : moving ? 'walk' : 'idle';
    const facingLeft = moving ? enemy.velocity.x < 0 : snapshot.player.position.x < enemy.position.x;

    if (image && sheet) {
      drawActor(ctx, image, sheet, animation, timeMs, point.x, point.y, facingLeft);
    } else {
      ctx.beginPath();
      ctx.fillStyle = '#c05e56';
      ctx.arc(point.x, point.y, 24, 0, Math.PI * 2);
      ctx.fill();
    }

    const hpRatio = clamp(enemy.hp / enemy.maxHp, 0, 1);
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.fillRect(point.x - 26, point.y - 36, 52, 6);
    ctx.fillStyle = '#ff7d7d';
    ctx.fillRect(point.x - 26, point.y - 36, 52 * hpRatio, 6);
  }

  const playerPoint = screen(snapshot.player.position.x, snapshot.player.position.y);
  const playerAttackFrame = getPlayerAttackFrame(snapshot);
  drawPlayerAttackEffect(ctx, snapshot, playerPoint);
  const playerImage = getVisualAsset(actorSprites.player.src);
  if (playerImage) {
    const playerAnimation = playerAttackFrame !== null ? 'attack' : snapshot.playerMoving ? 'walk' : 'idle';
    drawActor(
      ctx,
      playerImage,
      actorSprites.player,
      playerAnimation,
      timeMs,
      playerPoint.x,
      playerPoint.y,
      snapshot.playerFacing.x < 0,
      playerAttackFrame ?? undefined,
    );
  } else {
    ctx.beginPath();
    ctx.fillStyle = '#f5efe2';
    ctx.arc(playerPoint.x, playerPoint.y, PLAYER_RADIUS, 0, Math.PI * 2);
    ctx.fill();
  }

  const hpRatio = clamp(snapshot.player.hp / snapshot.playerStats.maxHp, 0, 1);
  const barrierRatio = clamp(snapshot.player.barrier / Math.max(1, snapshot.player.maxBarrier), 0, 1);
  ctx.fillStyle = 'rgba(0,0,0,0.62)';
  ctx.fillRect(playerPoint.x - 40, playerPoint.y + 34, 80, 8);
  ctx.fillStyle = '#ff6176';
  ctx.fillRect(playerPoint.x - 40, playerPoint.y + 34, 80 * hpRatio, 8);
  if (barrierRatio > 0) {
    ctx.fillStyle = '#77dfff';
    ctx.fillRect(playerPoint.x - 40, playerPoint.y + 44, 80 * barrierRatio, 5);
  }

  if (snapshot.exitUnlocked) {
    ctx.fillStyle = '#d9ffe8';
    ctx.font = '600 14px Inter, system-ui, sans-serif';
    ctx.fillText('Stairs open', exitPoint.x - 32, exitPoint.y - 40);
  }

  for (const entry of snapshot.floatingText) {
    const point = screen(entry.position.x, entry.position.y);
    if (distance(entry.position, snapshot.player.position) > 500) {
      continue;
    }
    ctx.fillStyle = entry.color;
    ctx.font = '700 16px Inter, system-ui, sans-serif';
    ctx.fillText(entry.value, point.x, point.y);
  }
};
