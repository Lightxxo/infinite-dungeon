import {
  AUTO_ATTACK_RADIUS,
  BASE_ATTACK_INTERVAL,
  CAMPFIRE_INTERVAL,
  EXIT_RADIUS,
  FLOOR_CLEAR_HEAL,
  HOTBAR_COOLDOWNS,
  INVENTORY_SIZE,
  LOOT_PICKUP_RADIUS,
  PLAYER_RADIUS,
  STASH_SIZE,
  VENDOR_STOCK_SIZE,
  WORLD_HEIGHT,
  WORLD_WIDTH,
} from './constants';
import { enemyDefinitions } from '../content/enemies';
import { itemTemplates } from '../content/items';
import { skillNodes } from '../content/skills';
import type {
  CampfireState,
  DerivedStats,
  EffectId,
  EnemyDefinition,
  EnemyEntity,
  EquipmentState,
  FloorTemplate,
  FloatingText,
  ItemInstance,
  ItemSlot,
  LootDrop,
  MetaState,
  PlayerRuntime,
  ProjectileEntity,
  RunPersistenceState,
  RunViewState,
  SaveRepository,
  TelegraphEntity,
  Vector2,
  WeaponBehavior,
  WorldSnapshot,
} from './types';
import {
  add,
  clamp,
  directionTo,
  distance,
  floorScale,
  mergeStats,
  normalize,
  pushOutOfRect,
  rarityColor,
  scale,
  statsToLines,
  xpForLevel,
  zeroVector,
} from './utils';
import { pickFloorTemplate } from '../services/dungeonGenerator';
import { generateItem, rollLootDrop } from '../services/lootGenerator';
import { RngService } from '../services/rng';

const starterWeaponTemplate = itemTemplates.find((entry) => entry.id === 'rustbound-sword');
const starterFlaskTemplate = itemTemplates.find((entry) => entry.id === 'minor-flask');

if (!starterWeaponTemplate || !starterFlaskTemplate) {
  throw new Error('Starter templates are missing.');
}

const emptyEquipment = (): EquipmentState => ({
  weapon: null,
  helm: null,
  chest: null,
  ring: null,
  charm: null,
});

let templateInstanceCounter = 0;

const instantiateTemplate = (templateId: string, rarity = 'common' as const): ItemInstance => {
  const template = itemTemplates.find((entry) => entry.id === templateId);
  if (!template) {
    throw new Error(`Unknown item template: ${templateId}`);
  }
  return {
    id: `${template.id}-starter-${templateInstanceCounter++}`,
    templateId: template.id,
    name: template.name,
    slot: template.slot,
    rarity,
    description: template.description,
    levelRequirement: template.levelRequirement,
    value: template.baseValue,
    color: rarityColor(rarity),
    stats: template.baseStats,
    affixes: [],
    behavior: template.behavior,
    uniqueEffectId: template.uniqueEffectId,
    consumableEffect:
      template.id === 'minor-flask' ? 'heal-small' : template.id === 'charged-flask' ? 'heal-large' : undefined,
  };
};

const defaultPlayer = (): PlayerRuntime => ({
  position: { x: 140, y: 480 },
  hp: 140,
  barrier: 0,
  maxBarrier: 40,
  xp: 0,
  nextXp: xpForLevel(1),
  level: 1,
  skillPoints: 0,
  attackCooldown: 0,
  skillCooldowns: [0, 0],
  inventory: [instantiateTemplate('minor-flask'), instantiateTemplate('minor-flask')],
  equipment: {
    weapon: instantiateTemplate('rustbound-sword'),
    helm: null,
    chest: null,
    ring: null,
    charm: null,
  },
  unlockedSkills: [],
});

const defaultCampfire = (): CampfireState => ({
  active: false,
  vendorStock: [],
  canReroll: true,
});

type SessionBindings = {
  onRunView: (state: RunViewState) => void;
  onMeta: (state: MetaState) => void;
};

type SessionState = {
  player: PlayerRuntime;
  floor: number;
  template: FloorTemplate;
  biome: string;
  enemies: EnemyEntity[];
  projectiles: ProjectileEntity[];
  telegraphs: TelegraphEntity[];
  loot: LootDrop[];
  floatingText: FloatingText[];
  exitUnlocked: boolean;
  notification: string;
  campfire: CampfireState;
};

export class GameSession {
  private readonly bindings: SessionBindings;
  private readonly repo: SaveRepository;
  private readonly rng = new RngService();
  private meta: MetaState = {
    gold: 0,
    stash: [],
    settings: {
      damageNumbers: true,
      reducedMotion: false,
    },
  };
  private state: SessionState;
  private ready = false;
  private paused = false;
  private moveInput = zeroVector();
  private lastAim = { x: 1, y: 0 };
  private playerMoving = false;
  private saveTimer = 0;
  private viewTimer = 0;
  private readonly viewInterval = 0.09;

  private constructor(repo: SaveRepository, bindings: SessionBindings) {
    this.repo = repo;
    this.bindings = bindings;
    const template = pickFloorTemplate(1);
    this.state = {
      player: defaultPlayer(),
      floor: 1,
      template,
      biome: template.biome,
      enemies: [],
      projectiles: [],
      telegraphs: [],
      loot: [],
      floatingText: [],
      exitUnlocked: false,
      notification: 'Descend into the first floor.',
      campfire: defaultCampfire(),
    };
  }

  static async create(repo: SaveRepository, bindings: SessionBindings) {
    const session = new GameSession(repo, bindings);
    await session.bootstrap();
    return session;
  }

  private async bootstrap() {
    this.meta = await this.repo.loadMeta();
    const persistedRun = await this.repo.loadRun();
    if (persistedRun) {
      this.restoreRun(persistedRun);
    } else {
      this.resetRun('A new descent begins.');
    }
    this.ready = true;
    this.emit(true);
  }

  getReady() {
    return this.ready;
  }

  getMetaState() {
    return this.meta;
  }

  getWorldSnapshot(): WorldSnapshot {
    return {
      floor: this.state.floor,
      template: this.state.template,
      player: this.state.player,
      playerStats: this.getPlayerStats(),
      playerFacing: this.lastAim,
      playerMoving: this.playerMoving,
      enemies: this.state.enemies,
      projectiles: this.state.projectiles,
      telegraphs: this.state.telegraphs,
      loot: this.state.loot,
      floatingText: this.state.floatingText,
      exitUnlocked: this.state.exitUnlocked,
    };
  }

  setPaused(value: boolean) {
    this.paused = value;
  }

  setMoveInput(input: Vector2) {
    this.moveInput = input;
    this.playerMoving = Math.abs(input.x) > 0.08 || Math.abs(input.y) > 0.08;
    if (Math.abs(input.x) > 0.1 || Math.abs(input.y) > 0.1) {
      this.lastAim = normalize(input);
    }
  }

  async startFreshRun() {
    this.resetRun('A fresh dive begins.');
    await this.repo.clearRun();
    this.emit(true);
  }

  private restoreRun(run: RunPersistenceState) {
    const template = pickFloorTemplate(run.floor);
    this.state = {
      player: run.player,
      floor: run.floor,
      template,
      biome: template.biome,
      enemies: this.spawnEnemies(run.floor, template),
      projectiles: [],
      telegraphs: [],
      loot: [],
      floatingText: [],
      exitUnlocked: false,
      notification: 'Run restored from local save.',
      campfire: run.campfire,
    };
    this.state.player.position = { ...template.playerStart };
  }

  private resetRun(notification: string) {
    const template = pickFloorTemplate(1);
    this.state = {
      player: defaultPlayer(),
      floor: 1,
      template,
      biome: template.biome,
      enemies: this.spawnEnemies(1, template),
      projectiles: [],
      telegraphs: [],
      loot: [],
      floatingText: [],
      exitUnlocked: false,
      notification,
      campfire: defaultCampfire(),
    };
    this.state.player.position = { ...template.playerStart };
  }

  private getPlayerStats(): DerivedStats {
    const levelStats = {
      maxHp: (this.state.player.level - 1) * 8,
      attackDamage: (this.state.player.level - 1) * 2,
      armor: Math.floor((this.state.player.level - 1) * 0.5),
    };
    const equipmentStats = Object.values(this.state.player.equipment)
      .filter((entry): entry is ItemInstance => Boolean(entry))
      .map((entry) => entry.stats);
    const skillStats = this.state.player.unlockedSkills
      .map((id) => skillNodes.find((entry) => entry.id === id))
      .filter((entry): entry is (typeof skillNodes)[number] => Boolean(entry))
      .map((entry) => entry.stats ?? {});
    const derived = mergeStats(levelStats, ...equipmentStats, ...skillStats);
    const weapon = this.state.player.equipment.weapon;
    if (weapon?.behavior === 'projectile' || weapon?.behavior === 'arrow') {
      derived.attackRange += 110;
    }
    if (weapon?.behavior === 'lance') {
      derived.attackRange += 45;
    }
    derived.attackInterval = Math.max(0.22, BASE_ATTACK_INTERVAL + derived.attackInterval - 0.72);
    return derived;
  }

  private spawnEnemies(floor: number, template: FloorTemplate) {
    const count = Math.min(template.spawns.length, 3 + Math.floor(floor * 1.35));
    const available = enemyDefinitions.filter((entry) => entry.introFloor <= floor);
    const enemies: EnemyEntity[] = [];

    for (let index = 0; index < count; index += 1) {
      const definition = this.rng.weighted(available);
      const scaleFactor = floorScale(floor);
      const spawn = template.spawns[index % template.spawns.length];
      enemies.push({
        id: `${definition.id}-${floor}-${index}`,
        defId: definition.id,
        position: { x: spawn.x + this.rng.int(-24, 24), y: spawn.y + this.rng.int(-24, 24) },
        velocity: zeroVector(),
        hp: Math.round(definition.baseHp * scaleFactor),
        maxHp: Math.round(definition.baseHp * scaleFactor),
        attackCooldown: this.rng.next() * definition.attackInterval,
        telegraphTimer: 0,
        hurtTimer: 0,
      });
    }

    return enemies;
  }

  private getEnemyDefinition(id: string): EnemyDefinition {
    const definition = enemyDefinitions.find((entry) => entry.id === id);
    if (!definition) {
      throw new Error(`Unknown enemy definition: ${id}`);
    }
    return definition;
  }

  private toPersistence(): RunPersistenceState {
    return {
      player: this.state.player,
      floor: this.state.floor,
      floorTemplateId: this.state.template.id,
      campfire: this.state.campfire,
    };
  }

  private async persist() {
    await this.repo.saveMeta(this.meta);
    await this.repo.saveRun(this.toPersistence());
  }

  private emit(force = false) {
    if (!this.ready && !force) {
      return;
    }
    const nearbyLoot = [...this.state.loot]
      .sort((left, right) => distance(left.position, this.state.player.position) - distance(right.position, this.state.player.position))
      .slice(0, 3);

    this.bindings.onRunView({
      ready: this.ready,
      player: this.state.player,
      floor: this.state.floor,
      biome: this.state.biome,
      enemiesRemaining: this.state.enemies.length,
      isFloorCleared: this.state.exitUnlocked,
      inventoryCapacity: INVENTORY_SIZE,
      campfire: this.state.campfire,
      notification: this.state.notification,
      selectedLoot: nearbyLoot,
    });
    this.bindings.onMeta(this.meta);
  }

  update(deltaSeconds: number) {
    if (!this.ready || this.paused) {
      return;
    }

    const dt = deltaSeconds;
    const player = this.state.player;
    const stats = this.getPlayerStats();
    player.maxBarrier = 30 + stats.shieldOnKill * 1.5 + stats.armor;
    player.hp = Math.min(player.hp, stats.maxHp);
    player.barrier = clamp(player.barrier, 0, player.maxBarrier);
    player.attackCooldown = Math.max(0, player.attackCooldown - dt);
    player.skillCooldowns = [
      Math.max(0, player.skillCooldowns[0] - dt),
      Math.max(0, player.skillCooldowns[1] - dt),
    ];

    this.updatePlayerMovement(dt, stats);
    this.autoAttack(stats);
    this.updateProjectiles(dt, stats);
    this.updateEnemies(dt);
    this.updateTelegraphs(dt);
    this.updateFloatingText(dt);
    this.pickupNearbyLoot(stats);
    this.checkFloorProgression();
    this.checkDeath();

    this.saveTimer += dt;
    this.viewTimer += dt;
    if (this.saveTimer >= 1.2) {
      this.saveTimer = 0;
      void this.persist();
    }
    if (this.viewTimer >= this.viewInterval) {
      this.viewTimer = 0;
      this.emit();
    }
  }

  private updatePlayerMovement(dt: number, stats: DerivedStats) {
    const input = normalize(this.moveInput);
    this.playerMoving = Math.abs(input.x) > 0.08 || Math.abs(input.y) > 0.08;
    const velocity = scale(input, stats.moveSpeed * dt);
    let nextPosition = add(this.state.player.position, velocity);
    nextPosition = {
      x: clamp(nextPosition.x, PLAYER_RADIUS, WORLD_WIDTH - PLAYER_RADIUS),
      y: clamp(nextPosition.y, PLAYER_RADIUS, WORLD_HEIGHT - PLAYER_RADIUS),
    };

    for (const obstacle of this.state.template.obstacles) {
      nextPosition = pushOutOfRect(obstacle, nextPosition, PLAYER_RADIUS);
    }

    this.state.player.position = nextPosition;
  }

  private autoAttack(stats: DerivedStats) {
    const weapon = this.state.player.equipment.weapon;
    if (!weapon || this.state.player.attackCooldown > 0 || this.state.enemies.length === 0) {
      return;
    }

    const inRange = this.state.enemies
      .map((enemy) => ({ enemy, distance: distance(enemy.position, this.state.player.position) }))
      .filter((entry) => entry.distance <= Math.max(AUTO_ATTACK_RADIUS, stats.attackRange + 110))
      .sort((left, right) => left.distance - right.distance);

    if (!inRange.length) {
      return;
    }

    const target = inRange[0].enemy;
    this.lastAim = directionTo(this.state.player.position, target.position);
    this.performWeaponAttack(weapon.behavior ?? 'slash', target, stats, weapon.uniqueEffectId);
    this.state.player.attackCooldown = stats.attackInterval;
  }

  private performWeaponAttack(
    behavior: WeaponBehavior,
    target: EnemyEntity,
    stats: DerivedStats,
    effectId?: EffectId,
  ) {
    if (behavior === 'projectile' || behavior === 'arrow') {
      this.firePlayerProjectiles(this.state.player.position, this.lastAim, stats, effectId, behavior === 'arrow' ? '#9fe881' : '#7fbaff');
      return;
    }

    const baseDamage = this.rollDamage(stats.attackDamage, stats);
    const range = stats.attackRange + (behavior === 'lance' ? 45 : 0);
    const hitTargets = this.state.enemies
      .filter((enemy) => distance(enemy.position, this.state.player.position) <= range + 36)
      .sort((left, right) => distance(left.position, this.state.player.position) - distance(right.position, this.state.player.position));

    if (!hitTargets.length) {
      return;
    }

    const primary = hitTargets[0];
    this.applyDamageToEnemy(primary, baseDamage, stats, '#ffddb5');
    if (behavior === 'cleave') {
      for (const enemy of hitTargets.slice(1)) {
        if (distance(enemy.position, primary.position) <= stats.cleaveRadius) {
          this.applyDamageToEnemy(enemy, baseDamage * 0.85, stats, '#ffb770');
        }
      }
    }

    if (effectId === 'slashWave') {
      this.spawnProjectile({
        origin: this.state.player.position,
        direction: this.lastAim,
        damage: stats.attackDamage * 0.8,
        radius: stats.projectileSize + 4,
        speed: stats.projectileSpeed * 0.9,
        from: 'player',
        color: '#ff7441',
        ttl: 0.7,
        chain: stats.chainCount,
        splash: stats.splashDamage,
      });
    }
  }

  private firePlayerProjectiles(origin: Vector2, direction: Vector2, stats: DerivedStats, effectId?: EffectId, color = '#7fbaff') {
    const count = Math.max(1, stats.projectileCount);
    const spread = count === 1 ? [0] : Array.from({ length: count }, (_, index) => -0.2 + (0.4 * index) / Math.max(1, count - 1));
    for (const offset of spread) {
      const rotated = this.rotate(direction, offset);
      this.spawnProjectile({
        origin,
        direction: rotated,
        damage: stats.attackDamage,
        radius: stats.projectileSize,
        speed: stats.projectileSpeed,
        from: 'player',
        color,
        ttl: 1.2,
        chain: effectId === 'chain' ? stats.chainCount + 1 : stats.chainCount,
        splash: stats.splashDamage,
      });
    }
  }

  private spawnProjectile(config: {
    origin: Vector2;
    direction: Vector2;
    damage: number;
    radius: number;
    speed: number;
    from: 'player' | 'enemy';
    color: string;
    ttl: number;
    chain: number;
    splash: number;
  }) {
    const velocity = scale(normalize(config.direction), config.speed);
    this.state.projectiles.push({
      id: `projectile-${Math.round(this.rng.next() * 1_000_000)}`,
      position: { ...config.origin },
      velocity,
      ttl: config.ttl,
      radius: config.radius,
      damage: config.damage,
      from: config.from,
      color: config.color,
      pierce: 0,
      chain: config.chain,
      splash: config.splash,
    });
  }

  private updateProjectiles(dt: number, stats: DerivedStats) {
    const nextProjectiles: ProjectileEntity[] = [];

    for (const projectile of this.state.projectiles) {
      projectile.ttl -= dt;
      projectile.position = add(projectile.position, scale(projectile.velocity, dt));
      if (projectile.ttl <= 0) {
        continue;
      }
      if (
        projectile.position.x < 0 ||
        projectile.position.x > WORLD_WIDTH ||
        projectile.position.y < 0 ||
        projectile.position.y > WORLD_HEIGHT
      ) {
        continue;
      }

      if (projectile.from === 'player') {
        const hit = this.state.enemies.find((enemy) => distance(enemy.position, projectile.position) <= enemyDefinitions.find((entry) => entry.id === enemy.defId)!.radius + projectile.radius);
        if (hit) {
          this.applyDamageToEnemy(hit, projectile.damage, stats, projectile.color);
          this.applyChainDamage(hit.position, hit.id, projectile.chain, projectile.damage * 0.8, stats, '#a6e2ff');
          this.applySplashDamage(hit.position, hit.id, projectile.splash, projectile.damage, stats, '#ffbc77');
          continue;
        }
      } else {
        const playerDistance = distance(projectile.position, this.state.player.position);
        if (playerDistance <= PLAYER_RADIUS + projectile.radius) {
          this.damagePlayer(projectile.damage);
          continue;
        }
      }

      nextProjectiles.push(projectile);
    }

    this.state.projectiles = nextProjectiles;
  }

  private updateEnemies(dt: number) {
    const playerPosition = this.state.player.position;
    const nextEnemies: EnemyEntity[] = [];

    for (const enemy of this.state.enemies) {
      const definition = this.getEnemyDefinition(enemy.defId);
      enemy.attackCooldown -= dt;
      enemy.hurtTimer = Math.max(0, enemy.hurtTimer - dt);
      enemy.velocity = zeroVector();
      const distanceToPlayer = distance(enemy.position, playerPosition);

      if (definition.behavior === 'caster' && enemy.telegraphTimer > 0) {
        enemy.telegraphTimer -= dt;
        if (enemy.telegraphTimer <= 0) {
          this.resolveCasterStrike(enemy);
          enemy.attackCooldown = definition.attackInterval;
        }
        nextEnemies.push(enemy);
        continue;
      }

      if (definition.behavior === 'ranged') {
        if (distanceToPlayer > definition.attackRange * 0.75) {
          this.moveEnemy(enemy, directionTo(enemy.position, playerPosition), definition.speed, dt);
        } else if (distanceToPlayer < definition.attackRange * 0.45) {
          this.moveEnemy(enemy, directionTo(playerPosition, enemy.position), definition.speed * 0.75, dt);
        }

        if (enemy.attackCooldown <= 0 && distanceToPlayer <= definition.attackRange) {
          this.spawnProjectile({
            origin: enemy.position,
            direction: directionTo(enemy.position, playerPosition),
            damage: Math.round(definition.baseDamage * floorScale(this.state.floor)),
            radius: 8,
            speed: definition.projectileSpeed ?? 320,
            from: 'enemy',
            color: definition.color,
            ttl: 1.8,
            chain: 0,
            splash: 0,
          });
          enemy.attackCooldown = definition.attackInterval;
        }
      } else if (definition.behavior === 'caster') {
        if (distanceToPlayer > 200) {
          this.moveEnemy(enemy, directionTo(enemy.position, playerPosition), definition.speed, dt);
        }
        if (enemy.attackCooldown <= 0 && distanceToPlayer <= definition.attackRange) {
          enemy.telegraphTimer = definition.telegraphTime ?? 1;
          this.state.telegraphs.push({
            id: `telegraph-${enemy.id}-${Math.round(this.rng.next() * 10_000)}`,
            sourceId: enemy.id,
            position: { ...this.state.player.position },
            radius: 80,
            ttl: definition.telegraphTime ?? 1,
            damage: Math.round(definition.baseDamage * floorScale(this.state.floor)),
          });
        }
      } else {
        if (distanceToPlayer > definition.attackRange) {
          const speedMod = definition.behavior === 'tank' ? 0.85 : definition.behavior === 'fast' ? 1.12 : 1;
          this.moveEnemy(enemy, directionTo(enemy.position, playerPosition), definition.speed * speedMod, dt);
        }
        if (enemy.attackCooldown <= 0 && distanceToPlayer <= definition.attackRange + PLAYER_RADIUS * 0.4) {
          this.damagePlayer(Math.round(definition.baseDamage * floorScale(this.state.floor)));
          enemy.attackCooldown = definition.attackInterval;
        }
      }

      nextEnemies.push(enemy);
    }

    this.state.enemies = nextEnemies;
  }

  private moveEnemy(enemy: EnemyEntity, direction: Vector2, speed: number, dt: number) {
    const normalized = normalize(direction);
    enemy.velocity = scale(normalized, speed);
    let next = add(enemy.position, scale(normalized, speed * dt));
    next = {
      x: clamp(next.x, PLAYER_RADIUS, WORLD_WIDTH - PLAYER_RADIUS),
      y: clamp(next.y, PLAYER_RADIUS, WORLD_HEIGHT - PLAYER_RADIUS),
    };
    for (const obstacle of this.state.template.obstacles) {
      next = pushOutOfRect(obstacle, next, PLAYER_RADIUS);
    }
    enemy.position = next;
  }

  private resolveCasterStrike(enemy: EnemyEntity) {
    const telegraphIndex = this.state.telegraphs.findIndex((entry) => entry.sourceId === enemy.id);
    if (telegraphIndex === -1) {
      enemy.telegraphTimer = 0;
      return;
    }
    const [telegraph] = this.state.telegraphs.splice(telegraphIndex, 1);
    if (!telegraph) {
      return;
    }
    if (distance(telegraph.position, this.state.player.position) <= telegraph.radius + PLAYER_RADIUS) {
      this.damagePlayer(telegraph.damage);
    }
    enemy.telegraphTimer = 0;
  }

  private updateTelegraphs(dt: number) {
    this.state.telegraphs = this.state.telegraphs
      .map((telegraph) => ({ ...telegraph, ttl: telegraph.ttl - dt }))
      .filter((telegraph) => telegraph.ttl > 0);
  }

  private updateFloatingText(dt: number) {
    this.state.floatingText = this.state.floatingText
      .map((entry) => ({ ...entry, ttl: entry.ttl - dt, position: { x: entry.position.x, y: entry.position.y - 18 * dt } }))
      .filter((entry) => entry.ttl > 0);
  }

  private applyDamageToEnemy(enemy: EnemyEntity, amount: number, stats: DerivedStats, color: string) {
    const actual = Math.round(amount);
    enemy.hp -= actual;
    enemy.hurtTimer = 0.16;
    this.spawnFloatingText(enemy.position, `${actual}`, color);

    if (stats.lifesteal > 0) {
      this.state.player.hp = clamp(this.state.player.hp + actual * stats.lifesteal, 0, this.getPlayerStats().maxHp);
    }

    if (enemy.hp <= 0) {
      this.killEnemy(enemy, stats);
    }
  }

  private applyChainDamage(origin: Vector2, excludedId: string, chainCount: number, amount: number, stats: DerivedStats, color: string) {
    if (chainCount <= 0) {
      return;
    }
    const targets = [...this.state.enemies]
      .sort((left, right) => distance(left.position, origin) - distance(right.position, origin))
      .filter((enemy) => enemy.id !== excludedId && distance(enemy.position, origin) <= 180)
      .slice(0, chainCount);
    for (const enemy of targets) {
      this.applyDamageToEnemy(enemy, amount, stats, color);
    }
  }

  private applySplashDamage(origin: Vector2, excludedId: string, splashFactor: number, baseDamage: number, stats: DerivedStats, color: string) {
    if (splashFactor <= 0) {
      return;
    }
    const damage = baseDamage * splashFactor;
    for (const enemy of this.state.enemies) {
      if (enemy.id !== excludedId && distance(enemy.position, origin) <= 74) {
        this.applyDamageToEnemy(enemy, damage, stats, color);
      }
    }
  }

  private killEnemy(enemy: EnemyEntity, stats: DerivedStats) {
    const definition = this.getEnemyDefinition(enemy.defId);
    this.state.enemies = this.state.enemies.filter((entry) => entry.id !== enemy.id);
    this.grantXp(definition.xp);

    if (stats.shieldOnKill > 0) {
      this.state.player.barrier = clamp(
        this.state.player.barrier + stats.shieldOnKill,
        0,
        this.state.player.maxBarrier,
      );
    }

    const loot = rollLootDrop(this.rng, this.state.floor);
    this.state.loot.push({
      id: `loot-${Math.round(this.rng.next() * 1_000_000)}`,
      position: { ...enemy.position },
      gold: loot.gold,
      item: loot.item,
      rarity: loot.item?.rarity ?? 'common',
      label: loot.item?.name ?? `${loot.gold} gold`,
      age: 0,
    });

    if (stats.splashDamage > 0.25 || this.hasEffect('killBurst')) {
      const burst = this.hasEffect('killBurst') ? 0.32 : 0.18;
      this.applySplashDamage(enemy.position, enemy.id, burst, stats.attackDamage, stats, '#8fffac');
    }
  }

  private grantXp(amount: number) {
    const player = this.state.player;
    player.xp += amount;
    while (player.xp >= player.nextXp) {
      player.xp -= player.nextXp;
      player.level += 1;
      player.skillPoints += 1;
      player.nextXp = xpForLevel(player.level);
      const maxHp = this.getPlayerStats().maxHp;
      player.hp = clamp(player.hp + 28, 0, maxHp);
      this.state.notification = `Level ${player.level} reached. Spend your skill point.`;
    }
  }

  private damagePlayer(amount: number) {
    const stats = this.getPlayerStats();
    const mitigated = Math.max(1, Math.round(amount * (100 / (100 + stats.armor * 8))));
    let remaining = mitigated;
    if (this.state.player.barrier > 0) {
      const absorbed = Math.min(this.state.player.barrier, remaining);
      this.state.player.barrier -= absorbed;
      remaining -= absorbed;
    }
    if (remaining > 0) {
      this.state.player.hp = clamp(this.state.player.hp - remaining, 0, stats.maxHp);
    }
    this.spawnFloatingText(this.state.player.position, `${remaining || 0}`, '#ff7b87');
  }

  private pickupNearbyLoot(stats: DerivedStats) {
    const kept: LootDrop[] = [];
    const radius = Math.max(LOOT_PICKUP_RADIUS, stats.goldPickupRadius);

    for (const drop of this.state.loot) {
      if (distance(drop.position, this.state.player.position) > radius) {
        kept.push(drop);
        continue;
      }

      this.meta.gold += drop.gold;
      if (drop.item) {
        if (this.state.player.inventory.length < INVENTORY_SIZE) {
          this.state.player.inventory.push(drop.item);
          this.state.notification = `Picked up ${drop.item.name}.`;
        } else {
          kept.push({ ...drop, gold: 0 });
          this.state.notification = 'Inventory full. Clear space at the next campfire.';
          continue;
        }
      }
      this.state.notification = drop.item ? `Picked up ${drop.item.name}.` : `Collected ${drop.gold} gold.`;
    }

    this.state.loot = kept.filter((drop) => drop.item || drop.gold > 0);
  }

  private checkFloorProgression() {
    if (!this.state.exitUnlocked && this.state.enemies.length === 0) {
      this.state.exitUnlocked = true;
      this.state.player.hp = clamp(this.state.player.hp + FLOOR_CLEAR_HEAL, 0, this.getPlayerStats().maxHp);
      this.state.notification = 'Floor cleared. Reach the stairs.';
    }

    if (!this.state.exitUnlocked) {
      return;
    }

    if (distance(this.state.player.position, this.state.template.exit) > EXIT_RADIUS) {
      return;
    }

    if (this.state.floor % CAMPFIRE_INTERVAL === 0) {
      this.enterCampfire();
      return;
    }

    this.advanceFloor();
  }

  private enterCampfire() {
    if (this.state.campfire.active) {
      return;
    }
    const vendorStock = Array.from({ length: VENDOR_STOCK_SIZE }, (_, index) =>
      generateItem(this.rng, this.state.floor + 1, index === 0 && this.rng.chance(0.3) ? 'rare' : undefined),
    );
    this.state.campfire = {
      active: true,
      vendorStock,
      canReroll: true,
    };
    this.state.player.hp = this.getPlayerStats().maxHp;
    this.state.player.barrier = this.state.player.maxBarrier;
    this.state.notification = 'Campfire reached. Heal, stash, and restock before the next descent.';
    this.emit(true);
  }

  private advanceFloor() {
    const nextFloor = this.state.floor + 1;
    const template = pickFloorTemplate(nextFloor);
    this.state.floor = nextFloor;
    this.state.template = template;
    this.state.biome = template.biome;
    this.state.player.position = { ...template.playerStart };
    this.state.enemies = this.spawnEnemies(nextFloor, template);
    this.state.projectiles = [];
    this.state.telegraphs = [];
    this.state.loot = [];
    this.state.exitUnlocked = false;
    this.state.notification = `Entered floor ${nextFloor}.`;
  }

  private checkDeath() {
    if (this.state.player.hp > 0) {
      return;
    }
    void this.repo.clearRun();
    this.resetRun('You fell in the dungeon. Gold and stash remain, but the run is gone.');
    this.emit(true);
  }

  private rollDamage(baseDamage: number, stats: DerivedStats) {
    const crit = this.rng.chance(stats.critChance);
    const variance = 0.9 + this.rng.next() * 0.25;
    return baseDamage * variance * (crit ? stats.critMultiplier : 1);
  }

  private spawnFloatingText(position: Vector2, value: string, color: string) {
    if (!this.meta.settings.damageNumbers) {
      return;
    }
    this.state.floatingText.push({
      id: `float-${Math.round(this.rng.next() * 1_000_000)}`,
      position: { x: position.x, y: position.y - 18 },
      value,
      color,
      ttl: 0.8,
    });
  }

  private rotate(direction: Vector2, radians: number): Vector2 {
    const cosine = Math.cos(radians);
    const sine = Math.sin(radians);
    return {
      x: direction.x * cosine - direction.y * sine,
      y: direction.x * sine + direction.y * cosine,
    };
  }

  private hasEffect(effectId: EffectId) {
    const equippedEffect = Object.values(this.state.player.equipment)
      .filter((entry): entry is ItemInstance => Boolean(entry))
      .some((entry) => entry.uniqueEffectId === effectId);
    const skillEffect = this.state.player.unlockedSkills
      .map((id) => skillNodes.find((entry) => entry.id === id)?.effectId)
      .includes(effectId);
    return equippedEffect || skillEffect;
  }

  private findInventoryItem(itemId: string) {
    return this.state.player.inventory.find((item) => item.id === itemId);
  }

  equipItem(itemId: string) {
    const item = this.findInventoryItem(itemId);
    if (!item || item.slot === 'consumable') {
      return;
    }
    if (this.state.player.level < item.levelRequirement) {
      this.state.notification = `Requires level ${item.levelRequirement}.`;
      this.emit(true);
      return;
    }

    const slot = item.slot as Exclude<ItemSlot, 'consumable'>;
    const previous = this.state.player.equipment[slot];
    this.state.player.equipment[slot] = item;
    this.state.player.inventory = this.state.player.inventory.filter((entry) => entry.id !== item.id);
    if (previous) {
      this.state.player.inventory.push(previous);
    }
    this.state.notification = `Equipped ${item.name}.`;
    this.emit(true);
  }

  unequip(slot: Exclude<ItemSlot, 'consumable'>) {
    const item = this.state.player.equipment[slot];
    if (!item || this.state.player.inventory.length >= INVENTORY_SIZE) {
      return;
    }
    this.state.player.inventory.push(item);
    this.state.player.equipment[slot] = null;
    this.state.notification = `Unequipped ${item.name}.`;
    this.emit(true);
  }

  useConsumable(itemId: string) {
    const item = this.findInventoryItem(itemId);
    if (!item || item.slot !== 'consumable') {
      return;
    }
    const stats = this.getPlayerStats();
    if (item.consumableEffect === 'heal-small') {
      this.state.player.hp = clamp(this.state.player.hp + 45, 0, stats.maxHp);
    } else if (item.consumableEffect === 'heal-large') {
      this.state.player.hp = clamp(this.state.player.hp + 90, 0, stats.maxHp);
    } else if (item.consumableEffect === 'dash-reset') {
      this.state.player.skillCooldowns[1] = 0;
    }
    this.state.player.inventory = this.state.player.inventory.filter((entry) => entry.id !== item.id);
    this.state.notification = `Used ${item.name}.`;
    this.emit(true);
  }

  allocateSkill(nodeId: string) {
    if (this.state.player.skillPoints <= 0 || this.state.player.unlockedSkills.includes(nodeId)) {
      return;
    }
    const node = skillNodes.find((entry) => entry.id === nodeId);
    if (!node) {
      return;
    }
    const requirementsMet = node.requires.every((requiredId) => this.state.player.unlockedSkills.includes(requiredId));
    if (!requirementsMet) {
      this.state.notification = 'Unlock prerequisite nodes first.';
      this.emit(true);
      return;
    }
    this.state.player.skillPoints -= 1;
    this.state.player.unlockedSkills.push(nodeId);
    this.state.notification = `Unlocked ${node.name}.`;
    this.emit(true);
  }

  triggerSkill(slotIndex: 0 | 1) {
    const stats = this.getPlayerStats();
    if (this.state.player.skillCooldowns[slotIndex] > 0) {
      return;
    }
    if (slotIndex === 0) {
      const bolts = Math.max(6, 6 + stats.projectileCount);
      for (let index = 0; index < bolts; index += 1) {
        const angle = (Math.PI * 2 * index) / bolts;
        this.spawnProjectile({
          origin: this.state.player.position,
          direction: { x: Math.cos(angle), y: Math.sin(angle) },
          damage: stats.attackDamage * 0.9,
          radius: stats.projectileSize,
          speed: stats.projectileSpeed * 0.9,
          from: 'player',
          color: '#e3a8ff',
          ttl: 0.9,
          chain: stats.chainCount,
          splash: stats.splashDamage,
        });
      }
    } else {
      const dashDirection = Math.abs(this.moveInput.x) > 0.1 || Math.abs(this.moveInput.y) > 0.1 ? normalize(this.moveInput) : this.lastAim;
      this.state.player.position = {
        x: clamp(this.state.player.position.x + dashDirection.x * 170, PLAYER_RADIUS, WORLD_WIDTH - PLAYER_RADIUS),
        y: clamp(this.state.player.position.y + dashDirection.y * 170, PLAYER_RADIUS, WORLD_HEIGHT - PLAYER_RADIUS),
      };
      this.state.player.barrier = clamp(this.state.player.barrier + 22, 0, this.state.player.maxBarrier);
      this.state.player.attackCooldown = 0;
    }

    const recovery = 1 - stats.cooldownReduction;
    this.state.player.skillCooldowns[slotIndex] = HOTBAR_COOLDOWNS[slotIndex] * recovery;
    this.emit(true);
  }

  resumeFromCampfire() {
    if (!this.state.campfire.active) {
      return;
    }
    this.state.campfire = defaultCampfire();
    this.advanceFloor();
    this.emit(true);
  }

  rerollVendor() {
    if (!this.state.campfire.active || !this.state.campfire.canReroll || this.meta.gold < 40) {
      return;
    }
    this.meta.gold -= 40;
    this.state.campfire.vendorStock = Array.from({ length: VENDOR_STOCK_SIZE }, () => generateItem(this.rng, this.state.floor + 2));
    this.state.campfire.canReroll = false;
    this.state.notification = 'Vendor stock rerolled.';
    this.emit(true);
  }

  buyVendorItem(itemId: string) {
    const item = this.state.campfire.vendorStock.find((entry) => entry.id === itemId);
    if (!item || this.meta.gold < item.value || this.state.player.inventory.length >= INVENTORY_SIZE) {
      return;
    }
    this.meta.gold -= item.value;
    this.state.player.inventory.push(item);
    this.state.campfire.vendorStock = this.state.campfire.vendorStock.filter((entry) => entry.id !== item.id);
    this.state.notification = `Bought ${item.name}.`;
    this.emit(true);
  }

  stashItem(itemId: string) {
    if (!this.state.campfire.active || this.meta.stash.length >= STASH_SIZE) {
      return;
    }
    const item = this.findInventoryItem(itemId);
    if (!item) {
      return;
    }
    this.meta.stash.push(item);
    this.state.player.inventory = this.state.player.inventory.filter((entry) => entry.id !== item.id);
    this.state.notification = `Stashed ${item.name}.`;
    this.emit(true);
  }

  withdrawStashItem(itemId: string) {
    if (!this.state.campfire.active || this.state.player.inventory.length >= INVENTORY_SIZE) {
      return;
    }
    const item = this.meta.stash.find((entry) => entry.id === itemId);
    if (!item) {
      return;
    }
    this.state.player.inventory.push(item);
    this.meta.stash = this.meta.stash.filter((entry) => entry.id !== item.id);
    this.state.notification = `Withdrew ${item.name}.`;
    this.emit(true);
  }

  sellInventoryItem(itemId: string) {
    if (!this.state.campfire.active) {
      return;
    }
    const item = this.findInventoryItem(itemId);
    if (!item) {
      return;
    }
    this.meta.gold += Math.round(item.value * 0.55);
    this.state.player.inventory = this.state.player.inventory.filter((entry) => entry.id !== item.id);
    this.state.notification = `Sold ${item.name}.`;
    this.emit(true);
  }

  getSkillNodeDetails() {
    return skillNodes;
  }

  describeItem(item: ItemInstance) {
    return [item.description, ...statsToLines(item.stats), ...item.affixes.map((entry) => entry.description)].join(' | ');
  }
}
