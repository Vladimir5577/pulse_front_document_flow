export const DONBASS_WORMS_GAME_KEY = 'hate';
export const DONBASS_WORMS_TITLE = 'ГУП ДНР ХЕЙТ';

export const WORLD_WIDTH = 1600;
export const WORLD_HEIGHT = 820;
export const BASE_WATER_Y = 758;
export const FIGHTER_RADIUS = 13;
export const FIGHTER_HEIGHT = 30;
export const GRAVITY_PX_PER_SEC_SQ = 520;
export const MAX_WIND_ACCEL = 190;

export type DonbassMapId =
  | 'donetsk_city'
  | 'donbass_arena'
  | 'makeyevka'
  | 'gorlovka'
  | 'mariupol'
  | 'saur_mogila';

export type ItCharacterClassId =
  | 'sysadmin'
  | 'backend'
  | 'frontend'
  | 'devops'
  | 'qa'
  | 'teamlead';

export type WormsSchemeId = 'classic' | 'pro' | 'dsk_mayhem';

export type WormsOnlineMode = 'pvp_1v1' | 'pvp_3p' | 'pvp_4p' | 'pvp_2v2';

export type WormsLocalMode = 'bot_1v1' | 'bot_4p' | 'hotseat_2p' | 'hotseat_4p';

export type BotDifficulty = 'intern' | 'middle' | 'senior' | 'architect';

export type WeaponCategory =
  | 'ballistic'
  | 'grenade'
  | 'firearm'
  | 'melee'
  | 'special'
  | 'utility';

export type WeaponId =
  | 'bazooka'
  | 'homing_missile'
  | 'grenade'
  | 'cluster_bomb'
  | 'holy_grenade'
  | 'banana_bomb'
  | 'shotgun'
  | 'uzi'
  | 'baseball_bat'
  | 'fire_punch'
  | 'dynamite'
  | 'mine'
  | 'drone_sheep'
  | 'airstrike'
  | 'napalm_strike'
  | 'ninja_rope'
  | 'jetpack'
  | 'blowtorch'
  | 'pneumatic_drill'
  | 'teleport'
  | 'girder'
  | 'skip_turn';

export type TurnPhase =
  | 'aiming'
  | 'retreat'
  | 'resolving'
  | 'turn_transition'
  | 'finished';

export interface DonbassMapSpec {
  id: DonbassMapId;
  name: string;
  city: string;
  landmark: string;
  description: string;
  backgroundPath: string;
  terrainPath: string;
  skyTopColor: string;
  skyBottomColor: string;
  waterTopColor: string;
  waterDeepColor: string;
  foamColor: string;
  craterRimColor: string;
  soilPrimaryColor: string;
  soilAccentColor: string;
  crustColor: string;
  ambientParticleKind: 'sparks' | 'petals' | 'ash' | 'spray' | 'dust' | 'lights';
}

export interface ItCharacterClassSpec {
  id: ItCharacterClassId;
  roleTitle: string;
  shortTag: string;
  spritePath: string;
  accentColor: string;
  callsigns: readonly string[];
  fireLines: readonly string[];
  hurtLines: readonly string[];
  victoryLines: readonly string[];
}

export interface TeamPaletteSpec {
  teamIndex: number;
  defaultName: string;
  primaryColor: string;
  borderColor: string;
  badgeBgColor: string;
  badgeTextColor: string;
}

export interface WeaponSpec {
  id: WeaponId;
  name: string;
  shortName: string;
  category: WeaponCategory;
  description: string;
  damage: number;
  blastRadius: number;
  knockback: number;
  isWindAffected: boolean;
  isChargeable: boolean;
  isTargetSelected: boolean;
  hasFuse: boolean;
  defaultFuseSec: number;
  shotsPerTurn: number;
  retreatSec: number;
  bounces: boolean;
  projectileSpeedMin: number;
  projectileSpeedMax: number;
  delayRounds?: number;
  iconGlyph: string;
  accentColor: string;
  hotkey: string;
}

export interface WormsSchemeSpec {
  id: WormsSchemeId;
  name: string;
  description: string;
  fightersPerTeam: number;
  startingHealth: number;
  turnTimeSec: number;
  suddenDeathRound: number;
  crateChancePerTurn: number;
  startingAmmo: Record<WeaponId, number>;
}

export interface TeamParticipantConfig {
  slotIndex: number;
  teamIndex: number;
  name: string;
  playerName: string;
  isBot: boolean;
  botDifficulty: BotDifficulty;
}

export interface FighterUnit {
  id: string;
  name: string;
  classId: ItCharacterClassId;
  slotIndex: number;
  teamIndex: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  facing: -1 | 1;
  aimAngleRad: number;
  hp: number;
  maxHp: number;
  isAlive: boolean;
  isGrounded: boolean;
  walkCycle: number;
  fallStartY: number | null;
  damageThisTurn: number;
  hurtFlashSec: number;
  recoilSec: number;
}

export interface Projectile {
  id: string;
  weaponId: WeaponId;
  ownerUnitId: string;
  ownerTeamIndex: number;
  kind:
    | 'rocket'
    | 'homing'
    | 'grenade'
    | 'cluster_parent'
    | 'cluster_shard'
    | 'holy'
    | 'banana_parent'
    | 'banana_shard'
    | 'dynamite'
    | 'drone_sheep'
    | 'airstrike_missile'
    | 'napalm_drop'
    | 'bullet';
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  damage: number;
  blastRadius: number;
  knockback: number;
  ageSec: number;
  fuseSec: number | null;
  bounces: boolean;
  bounciness: number;
  isWindAffected: boolean;
  targetX?: number;
  targetY?: number;
  facing?: -1 | 1;
  trailTimer: number;
  bounceCount?: number;
  didPlaySpecialCue?: boolean;
}

export interface PlacedMine {
  id: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  isGrounded: boolean;
  isTriggered: boolean;
  fuseSec: number;
  armDelaySec: number;
}

export interface SupplyCrate {
  id: string;
  kind: 'weapon' | 'medkit';
  x: number;
  y: number;
  vy: number;
  isGrounded: boolean;
  weaponId?: WeaponId;
  healAmount?: number;
}

export interface FuelBarrel {
  id: string;
  x: number;
  y: number;
  vy: number;
  hp: number;
  isGrounded: boolean;
}

export interface Gravestone {
  id: string;
  x: number;
  y: number;
  vy: number;
  teamIndex: number;
  unitName: string;
}

export interface VisualParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  alpha: number;
  lifeSec: number;
  maxLifeSec: number;
  gravityScale: number;
  kind: 'spark' | 'smoke' | 'fire' | 'debris' | 'splash' | 'ring' | 'confetti';
}

export interface FloatingTextEffect {
  id: string;
  x: number;
  y: number;
  text: string;
  color: string;
  lifeSec: number;
  maxLifeSec: number;
}

export interface SpeechBubbleEffect {
  unitId: string;
  text: string;
  lifeSec: number;
}

export interface RopeState {
  isAttached: boolean;
  anchorX: number;
  anchorY: number;
  length: number;
  unitId: string;
}

export interface JetpackState {
  isActive: boolean;
  isThrusting?: boolean;
  fuel: number;
  unitId: string;
}

export interface BlowtorchState {
  isActive: boolean;
  remainingSec: number;
  unitId: string;
  angleRad: number;
  lastRecordedX?: number;
  lastRecordedY?: number;
  damageAccumulatorByUnitId?: Record<string, number>;
  totalDamageByUnitId?: Record<string, number>;
}

export interface DrillState {
  isActive: boolean;
  remainingSec: number;
  unitId: string;
  lastRecordedX?: number;
  lastRecordedY?: number;
  damageAccumulatorByUnitId?: Record<string, number>;
  totalDamageByUnitId?: Record<string, number>;
}

export type TerrainOperation =
  | {
      kind: 'crater';
      x: number;
      y: number;
      radius: number;
    }
  | {
      kind: 'tunnel';
      x: number;
      y: number;
      radius: number;
    }
  | {
      kind: 'girder';
      x: number;
      y: number;
      width: number;
      height: number;
      angleRad: number;
    };

export interface FireEventPayload {
  seq: number;
  actorSlot: number;
  turnNumber?: number;
  unitId: string;
  weaponId: WeaponId;
  originX: number;
  originY: number;
  angleRad: number;
  power: number;
  fuseSec: number;
  facing: -1 | 1;
  targetX?: number;
  targetY?: number;
  girderAngleRad?: number;
  randomSeed: number;
}

export interface LiveSyncFrame {
  unitId: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  facing: -1 | 1;
  aimAngleRad: number;
  weaponId: WeaponId;
  chargeRatio: number;
  isMoving: boolean;
  ropeAnchorX: number | null;
  ropeAnchorY: number | null;
  isJetpacking: boolean;
}

export interface MatchSnapshot {
  units: Array<{
    id: string;
    x: number;
    y: number;
    facing: -1 | 1;
    hp: number;
    isAlive: boolean;
  }>;
  crates: SupplyCrate[];
  mines: PlacedMine[];
  barrels: FuelBarrel[];
  gravestones: Gravestone[];
  ammoByTeam: Record<number, Record<WeaponId, number>>;
  activeUnitBySlot: Record<number, number>;
  turnNumber: number;
  roundNumber: number;
  activeSlot: number;
  wind: number;
  waterRise: number;
  isSuddenDeath: boolean;
}

export interface WormsOnlineSeat {
  slotIndex: number;
  team: number;
  teamName: string;
  userId: number | null;
  name: string;
  isBot: boolean;
}

export interface WormsOnlineMatch {
  code: string;
  lobby: 'public' | 'private' | 'queue';
  mode: WormsOnlineMode;
  mapId: DonbassMapId;
  schemeId: WormsSchemeId;
  status: 'waiting' | 'active' | 'finished';
  seed: number;
  version: number;
  mySlot: number | null;
  myTeam: number | null;
  seats: WormsOnlineSeat[];
  activeSlot: number;
  roundNumber: number;
  turnNumber: number;
  wind: number;
  waterRise: number;
  terrainOps: TerrainOperation[];
  snapshot: MatchSnapshot | null;
  lastAction: FireEventPayload | null;
  winnerTeam: number | null;
  reason: string | null;
  ratingDelta: number | null;
  canClaimTimeout: boolean;
  hostUserId: number;
}

export interface OpenRoomSummary {
  code: string;
  mode: WormsOnlineMode;
  mapId: DonbassMapId;
  schemeId: WormsSchemeId;
  hostName: string;
  occupiedSlots: number;
  maxSlots: number;
  updatedAt: string;
}

export type WormsOnlineAction =
  | {
      action: 'create';
      mode: WormsOnlineMode;
      mapId: DonbassMapId;
      schemeId: WormsSchemeId;
      isPublic: boolean;
    }
  | {
      action: 'queue';
      mode: WormsOnlineMode;
      mapId: DonbassMapId;
      schemeId: WormsSchemeId;
    }
  | {
      action: 'join';
      code: string;
    }
  | {
      action: 'update_room';
      code: string;
      version: number;
      mapId: DonbassMapId;
      schemeId: WormsSchemeId;
    }
  | {
      action: 'add_bot' | 'remove_bot' | 'start' | 'cancel' | 'resign' | 'timeout';
      code: string;
      version: number;
    }
  | {
      action: 'fire';
      code: string;
      version: number;
      fire: FireEventPayload;
    }
  | {
      action: 'turn_commit';
      code: string;
      version: number;
      nextActiveSlot: number;
      nextRoundNumber: number;
      nextTurnNumber: number;
      nextWaterRise: number;
      winnerTeam: number | null;
      reason: string | null;
      snapshot: MatchSnapshot;
      terrainOps: TerrainOperation[];
    };

export interface WormsBattleConfig {
  mapId: DonbassMapId;
  schemeId: WormsSchemeId;
  seed: number;
  participants: TeamParticipantConfig[];
  isOnline: boolean;
  localSlotIndex: number | null;
  isOnlineHost: boolean;
}
