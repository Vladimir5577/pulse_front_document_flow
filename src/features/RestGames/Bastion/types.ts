export type TeamSide = 0 | 1;

export type GameMode =
  | 'campaign'
  | 'bot_1v1'
  | 'hotseat_1v1'
  | 'pvp_1v1'
  | 'pvp_2v2'
  | 'pve_2v2';

export type BattleTopology = 'two_citadels' | 'four_bastions';

export type FourBastionArrangement = 'echelon' | 'crossfire';

export type BotDifficulty = 'squire' | 'cannoneer' | 'engineer' | 'king';

export type BattlePhase = 'aim' | 'firing' | 'settling' | 'build' | 'victory';

export type WeaponClass =
  | 'siege'
  | 'cluster'
  | 'breacher'
  | 'aerial'
  | 'trick'
  | 'tactical';

export type WeaponDelivery =
  | 'ballistic'
  | 'heavy_arc'
  | 'scatter'
  | 'burrow'
  | 'pierce'
  | 'bouncer'
  | 'cluster_impact'
  | 'timed_grenade'
  | 'airstrike'
  | 'homing_hawk'
  | 'glider'
  | 'boomerang'
  | 'gravity_orb'
  | 'emp_pulse'
  | 'chain_lightning'
  | 'teleport_shell'
  | 'mine_rain'
  | 'seismic_wave'
  | 'banana_cluster'
  | 'harpoon'
  | 'orbital_beam'
  | 'underground_mine'
  | 'ally_repair'
  | 'holy_grenade'
  | 'armageddon_salvo'
  | 'leviathan';

export type DamageElement =
  | 'physical'
  | 'blast'
  | 'pierce'
  | 'fire'
  | 'ice'
  | 'acid'
  | 'electric'
  | 'seismic'
  | 'holy'
  | 'heal';

export type StatusEffectKind =
  | 'burn'
  | 'freeze'
  | 'acid'
  | 'emp'
  | 'smoke'
  | 'gravity_well';

export type WeaponId =
  | 'iron_cannonball'
  | 'heavy_mortar'
  | 'grapeshot_fan'
  | 'mole_drill'
  | 'armor_piercing_bolt'
  | 'ricochet_disc'
  | 'cluster_grenade'
  | 'siege_trebuchet'
  | 'battering_hammer'
  | 'skipping_bomb'
  | 'burning_pitch'
  | 'fire_keg'
  | 'thermite_lance'
  | 'acid_vat'
  | 'timed_grenade'
  | 'smoke_curtain'
  | 'airship_barrage'
  | 'homing_hawk'
  | 'kamikaze_glider'
  | 'frost_spear'
  | 'wind_tornado'
  | 'gravity_sphere'
  | 'boomerang_axe'
  | 'emp_discharge'
  | 'chain_lightning'
  | 'teleport_shell'
  | 'mine_rain'
  | 'seismic_shell'
  | 'banana_bundle'
  | 'harpoon_hook'
  | 'orbital_sunbeam'
  | 'burrow_seismic_mine'
  | 'ally_repair_volley'
  | 'holy_grenade'
  | 'phantom_armageddon'
  | 'siege_leviathan';

export type FortificationId =
  | 'wood_wall'
  | 'stone_wall'
  | 'iron_plate'
  | 'ricochet_roof'
  | 'treasury_vault'
  | 'buttress_arch'
  | 'alchemy_cauldron'
  | 'interceptor_ballista'
  | 'windmill_deflector'
  | 'watchtower_spire'
  | 'granite_monolith'
  | 'lightning_rod'
  | 'ammo_forge'
  | 'rune_barrier'
  | 'decoy_throne'
  | 'trapdoor_hatch'
  | 'artillery_bastion'
  | 'repair_scaffold'
  | 'fire_brazier'
  | 'royal_bunker_core';

export type FortificationCategory =
  | 'structure'
  | 'armor'
  | 'defense'
  | 'economy'
  | 'tactical';

export type MechanismId =
  | 'powder_barrel'
  | 'portcullis_gate'
  | 'moving_shield_wall'
  | 'giant_pendulum'
  | 'deflector_mirror'
  | 'catapult_pad'
  | 'air_geyser'
  | 'floating_elevator'
  | 'crumbling_bridge'
  | 'magnetic_spire'
  | 'crusher_gears'
  | 'neutral_clockwork_turret'
  | 'resonator_bell'
  | 'paired_portals'
  | 'crystal_prism'
  | 'volcanic_vent'
  | 'dam_sluice'
  | 'wind_tunnel';

export type BonusId =
  | 'damage_x2'
  | 'field_repair'
  | 'damage_x3'
  | 'gold_chest'
  | 'double_volley'
  | 'wind_calm'
  | 'armor_pierce_buff'
  | 'triple_fan'
  | 'spyglass_trajectory'
  | 'royal_aegis'
  | 'extra_turn'
  | 'treasury_plunder'
  | 'overcharge_blast'
  | 'ancient_relic';

export type WorldRuleId =
  | 'variable_wind'
  | 'twin_tower_citadel'
  | 'acid_rain'
  | 'fog_of_war'
  | 'storm_gusts'
  | 'frost_brittleness'
  | 'night_siege'
  | 'earthquakes'
  | 'royal_evacuation'
  | 'lava_moat'
  | 'rising_tide'
  | 'meteor_shower';

export type BiomeId =
  | 'emerald_cliffs'
  | 'iron_mines'
  | 'clockwork_valley'
  | 'alchemist_marsh'
  | 'cloud_spires'
  | 'frost_fjord'
  | 'storm_ridge'
  | 'mirror_ruins'
  | 'obsidian_crater'
  | 'eternal_citadel';

export type MechanicCategory =
  | 'weapon'
  | 'fortification'
  | 'mechanism'
  | 'bonus'
  | 'world_rule';

export type MechanicId =
  | WeaponId
  | FortificationId
  | MechanismId
  | BonusId
  | WorldRuleId;

export interface WeaponSpec {
  id: WeaponId;
  name: string;
  shortName: string;
  description: string;
  weaponClass: WeaponClass;
  delivery: WeaponDelivery;
  element: DamageElement;
  unlockLevel: number;
  cooldownRounds: number;
  maxSpeed: number;
  gravityScale: number;
  windFactor: number;
  craterRadius: number;
  blockDamage: number;
  kingDamage: number;
  armorPierceRatio: number;
  projectileCount: number;
  spreadAngleDeg: number;
  bounceLimit: number;
  burrowPixels: number;
  submunitionCount: number;
  submunitionDamage: number;
  submunitionRadius: number;
  statusEffect: StatusEffectKind | null;
  statusDurationRounds: number;
  requiresTargetPoint: boolean;
  supportsFuseSelection: boolean;
  isMetallic: boolean;
  accentColor: string;
  trailColor: string;
}

export interface FortificationSpec {
  id: FortificationId;
  name: string;
  description: string;
  category: FortificationCategory;
  unlockLevel: number;
  goldCost: number;
  maxHp: number;
  blastResistance: number;
  fireResistance: number;
  pierceResistance: number;
  acidResistance: number;
  isReflective: boolean;
  isLoadBearing: boolean;
  isMetallic: boolean;
  goldPerRound: number;
  repairRadiusCells: number;
  repairAmountPerRound: number;
  interceptRadiusPx: number;
  interceptChargesPerRound: number;
  windDeflectStrength: number;
  revealsFogRadiusPx: number;
  cooldownReductionRounds: number;
  shieldChargesPerCycle: number;
  addsTurretSlot: boolean;
  ignitesFriendlyProjectiles: boolean;
  isDecoyKing: boolean;
  ejectsSurfaceHazards: boolean;
  fillColor: string;
  trimColor: string;
}

export interface MechanismSpec {
  id: MechanismId;
  name: string;
  description: string;
  unlockLevel: number;
  width: number;
  height: number;
  destructible: boolean;
  maxHp: number;
  cyclePeriodSec: number;
  accentColor: string;
}

export interface BonusSpec {
  id: BonusId;
  name: string;
  shortLabel: string;
  description: string;
  unlockLevel: number;
  durationTurns: number;
  damageMultiplier: number;
  shotCountMultiplier: number;
  radiusMultiplier: number;
  goldAward: number;
  repairRatio: number;
  aegisShieldAmount: number;
  grantsArmorPierce: boolean;
  calmsWind: boolean;
  revealsFullArc: boolean;
  grantsExtraTurn: boolean;
  stealsGoldRatio: number;
  grantsRelicWeapon: boolean;
  badgeColor: string;
}

export interface BiomeSpec {
  id: BiomeId;
  actNumber: number;
  name: string;
  skyTopColor: string;
  skyMidColor: string;
  skyBottomColor: string;
  farMountainColor: string;
  nearMountainColor: string;
  terrainSurfaceColor: string;
  terrainSoilColor: string;
  terrainRockColor: string;
  terrainContourColor: string;
  waterTopColor: string;
  waterDeepColor: string;
  isLavaWater: boolean;
  ambientParticleColor: string;
  torchGlowColor: string;
  windRange: [number, number];
}

export interface WorldRuleSpec {
  id: WorldRuleId;
  name: string;
  description: string;
  unlockLevel: number;
  badgeColor: string;
}

export type TerrainMaterial = 0 | 1 | 2 | 3;

export interface TerrainDirtyRect {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
}

export interface CastleBlock {
  id: number;
  fortressId: number;
  gx: number;
  gy: number;
  fortificationId: FortificationId;
  hp: number;
  maxHp: number;
  burnRounds: number;
  freezeRounds: number;
  acidRounds: number;
  empRounds: number;
  runeShieldReady: boolean;
  runeRechargeLeft: number;
  interceptsLeft: number;
  isCollapsedFalling: boolean;
  fallOffsetY: number;
  fallVelocityY: number;
}

export type KingMood = 'calm' | 'alert' | 'hurt' | 'shielded' | 'cheer' | 'defeated';

export interface KingEntity {
  fortressId: number;
  team: TeamSide;
  x: number;
  y: number;
  vx: number;
  vy: number;
  hp: number;
  maxHp: number;
  aegisShield: number;
  aegisRoundsLeft: number;
  hasEvacuated: boolean;
  mood: KingMood;
  moodTimerSec: number;
  isAlive: boolean;
}

export interface TurretMount {
  id: string;
  fortressId: number;
  ownerSlot: number;
  x: number;
  y: number;
  facingDir: 1 | -1;
  isAuxiliary: boolean;
}

export interface FortressState {
  id: number;
  team: TeamSide;
  ownerSlots: number[];
  name: string;
  originX: number;
  originY: number;
  gridCols: number;
  gridRows: number;
  cellSize: number;
  bannerColor: string;
  trimColor: string;
  king: KingEntity;
  turrets: TurretMount[];
  blocks: CastleBlock[];
  smokeRounds: number;
  fogRevealedCells: string[];
  evacuationSpotX: number;
  evacuationSpotY: number;
}

export interface MechanismInstance {
  instanceId: number;
  id: MechanismId;
  x: number;
  y: number;
  baseX: number;
  baseY: number;
  width: number;
  height: number;
  angleRad: number;
  phaseOffset: number;
  hp: number;
  maxHp: number;
  isActive: boolean;
  disabledRounds: number;
  ownerTeam: TeamSide | null;
  controlledRoundsLeft: number;
  linkedX?: number;
  linkedY?: number;
  triggered: boolean;
}

export interface BonusPickup {
  instanceId: number;
  id: BonusId;
  x: number;
  y: number;
  baseY: number;
  radius: number;
  bobPhase: number;
  collected: boolean;
}

export interface ActiveTeamBuffs {
  damageMultiplier: number;
  shotCountMultiplier: number;
  radiusMultiplier: number;
  hasArmorPierce: boolean;
  hasSpyglassArc: boolean;
  hasExtraTurn: boolean;
  relicWeaponId: WeaponId | null;
}

export interface PlayerSlotState {
  slotIndex: number;
  team: TeamSide;
  fortressId: number;
  label: string;
  isBot: boolean;
  botDifficulty: BotDifficulty;
  userId: number | null;
  gold: number;
  cooldowns: Partial<Record<WeaponId, number>>;
  buffs: ActiveTeamBuffs;
  unlockedWeapons: WeaponId[];
  unlockedFortifications: FortificationId[];
  isEliminated: boolean;
  supportDroneCooldown: number;
  buildReady: boolean;
}

export interface ProjectileEntity {
  id: number;
  weaponId: WeaponId;
  ownerSlot: number;
  ownerTeam: TeamSide;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  ageSec: number;
  maxLifeSec: number;
  fuseLeftSec: number | null;
  bouncesLeft: number;
  bounceCountDone: number;
  burrowLeftPx: number;
  pierceLeft: number;
  isSubmunition: boolean;
  isIgnitedByBrazier: boolean;
  damageMultiplier: number;
  radiusMultiplier: number;
  hasArmorPierce: boolean;
  targetX: number | null;
  targetY: number | null;
  portalCooldownSec: number;
  prismSplitDone: boolean;
  boomerangTurned: boolean;
  launchHorizontalDir: 1 | -1;
  alive: boolean;
  trail: Array<{ x: number; y: number }>;
}

export interface PlacedMineEntity {
  id: number;
  ownerTeam: TeamSide;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  damage: number;
  craterRadius: number;
  roundsUntilDetonate: number | null;
  isUnderground: boolean;
  armed: boolean;
  alive: boolean;
}

export interface HazardZoneEntity {
  id: number;
  kind: 'fire' | 'acid' | 'gravity_well';
  x: number;
  y: number;
  radius: number;
  roundsLeft: number;
  damagePerRound: number;
}

export interface ExplosionParticle {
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
  kind: 'spark' | 'smoke' | 'debris' | 'splash' | 'ring' | 'beam';
  endX?: number;
  endY?: number;
}

export interface FloatingCallout {
  id: number;
  x: number;
  y: number;
  text: string;
  color: string;
  lifeSec: number;
  maxLifeSec: number;
}

export interface ShotCommand {
  kind: 'shot';
  actorSlot: number;
  weaponId: WeaponId;
  turretId: string;
  angleDeg: number;
  power: number;
  targetX?: number;
  targetY?: number;
  fuseSec?: number;
}

export interface SupportDroneCommand {
  kind: 'support_drone';
  actorSlot: number;
  targetFortressId: number;
  mode: 'repair' | 'scout';
}

export interface BuildPlacementAction {
  gx: number;
  gy: number;
  action: 'place' | 'repair';
  fortificationId?: FortificationId;
}

export interface BuildCommitCommand {
  kind: 'build_commit';
  actorSlot: number;
  placements: BuildPlacementAction[];
  allyRepairFortressId?: number;
}

export type TurnCommand = ShotCommand | SupportDroneCommand | BuildCommitCommand;

export interface CampaignLevelSpec {
  level: number;
  actNumber: number;
  title: string;
  biomeId: BiomeId;
  mechanicCategory: MechanicCategory;
  mechanicId: MechanicId;
  mechanicTitle: string;
  briefingText: string;
  tacticalTip: string;
  topology: BattleTopology;
  arrangement: FourBastionArrangement;
  seed: number;
  enemyDifficulty: BotDifficulty;
  buildIntervalRounds: number;
  startingGold: number;
  enemyKingHp: number;
  playerKingHp: number;
  featuredWeapons: WeaponId[];
  featuredFortifications: FortificationId[];
  mechanisms: Array<{
    id: MechanismId;
    xRatio: number;
    yRatio: number;
    linkedXRatio?: number;
    linkedYRatio?: number;
    phaseOffset?: number;
  }>;
  bonuses: BonusId[];
  worldRules: WorldRuleId[];
  enemyBlueprintTier: number;
  mountainHeightRatio: number;
  mountainCount: number;
  isCoopReady: boolean;
}

export interface MatchSetupConfig {
  mode: GameMode;
  topology: BattleTopology;
  arrangement: FourBastionArrangement;
  biomeId: BiomeId;
  seed: number;
  campaignLevel: number | null;
  worldRules: WorldRuleId[];
  buildIntervalRounds: number;
  startingGold: number;
  botDifficulty: BotDifficulty;
  players: Array<{
    slotIndex: number;
    team: TeamSide;
    label: string;
    isBot: boolean;
    userId: number | null;
  }>;
  unlockedWeapons?: WeaponId[];
  unlockedFortifications?: FortificationId[];
  campaignSpec?: CampaignLevelSpec;
}

export interface SoundTriggerEvent {
  type:
    | 'cannon_fire'
    | 'mortar_fire'
    | 'energy_fire'
    | 'explosion_small'
    | 'explosion_large'
    | 'holy_choir'
    | 'block_wood'
    | 'block_stone'
    | 'block_metal'
    | 'ricochet'
    | 'mechanism_trigger'
    | 'bonus_pickup'
    | 'build_place'
    | 'build_horn'
    | 'king_hurt'
    | 'splash'
    | 'victory'
    | 'defeat';
  intensity: number;
}

export interface SimulationHudSnapshot {
  phase: BattlePhase;
  roundNumber: number;
  roundsUntilBuild: number;
  activeSlotIndex: number;
  activeTeam: TeamSide;
  activeSlotLabel: string;
  activeSlotIsBot: boolean;
  wind: number;
  waterLevelY: number;
  isLavaWater: boolean;
  winnerTeam: TeamSide | null;
  fortresses: Array<{
    id: number;
    team: TeamSide;
    name: string;
    kingHp: number;
    kingMaxHp: number;
    aegisShield: number;
    blockCount: number;
    isAlive: boolean;
    bannerColor: string;
    centerX: number;
  }>;
  players: Array<{
    slotIndex: number;
    team: TeamSide;
    fortressId: number;
    label: string;
    isBot: boolean;
    gold: number;
    isEliminated: boolean;
    buildReady: boolean;
    buffs: ActiveTeamBuffs;
    cooldowns: Partial<Record<WeaponId, number>>;
    unlockedWeapons: WeaponId[];
    unlockedFortifications: FortificationId[];
  }>;
  worldRules: WorldRuleId[];
  biomeId: BiomeId;
  campaignLevel: number | null;
  commandCount: number;
}

export interface BastionOnlineSeat {
  slotIndex: number;
  team: TeamSide;
  userId: number | null;
  name: string;
  isBot: boolean;
}

export interface BastionOnlineMatch {
  code: string;
  lobby?: 'private' | 'queue';
  mode: 'pvp_1v1' | 'pvp_2v2' | 'pve_2v2' | 'campaign';
  topology: BattleTopology;
  arrangement: FourBastionArrangement;
  biomeId: BiomeId;
  campaignLevel: number | null;
  status: 'waiting' | 'active' | 'finished';
  seed: number;
  version: number;
  mySlot: number | null;
  myTeam: TeamSide | null;
  seats: BastionOnlineSeat[];
  activeSlot: number;
  phase: 'aim' | 'build' | 'finished';
  roundNumber: number;
  commands: TurnCommand[];
  winnerTeam: TeamSide | null;
  reason: 'king_slain' | 'resigned' | 'timeout' | null;
  ratingDelta: number | null;
  canClaimTimeout: boolean;
  hostUserId: number;
}

export interface BastionCampaignProgress {
  completed: number;
  stars: Record<number, number>;
}

export type BastionMatchAction =
  | {
      action: 'create' | 'queue';
      mode: 'pvp_1v1' | 'pvp_2v2' | 'pve_2v2' | 'campaign';
      topology: BattleTopology;
      arrangement?: FourBastionArrangement;
      biomeId?: BiomeId;
      campaignLevel?: number;
    }
  | { action: 'join'; code: string }
  | { action: 'add_bot' | 'start' | 'cancel' | 'resign' | 'timeout'; code: string; version: number }
  | {
      action: 'command';
      code: string;
      version: number;
      command: TurnCommand;
      nextActiveSlot: number;
      nextPhase: 'aim' | 'build' | 'finished';
      nextRoundNumber: number;
      winnerTeam: TeamSide | null;
    };

export const BASTION_TITLE = 'ГУП ДНР Бастион';
export const BASTION_GAME_KEY = 'bastion';
export const BASTION_CAMPAIGN_LEVELS = 100;
export const BASTION_BUILD_INTERVAL_DEFAULT = 5;
export const BASTION_CELL_SIZE = 20;
export const BASTION_FIXED_DT = 1 / 60;
export const BASTION_WORLD_TWO_WIDTH = 1600;
export const BASTION_WORLD_TWO_HEIGHT = 900;
export const BASTION_WORLD_FOUR_WIDTH = 2200;
export const BASTION_WORLD_FOUR_HEIGHT = 950;
