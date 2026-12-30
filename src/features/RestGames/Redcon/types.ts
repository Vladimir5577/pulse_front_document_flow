export const WORLD_WIDTH = 1600;
export const WORLD_HEIGHT = 900;
export const WORLD_GROUND_Y = 760;
export const FORTRESS_CELL_WIDTH = 104;
export const FORTRESS_CELL_HEIGHT = 82;
export const FORTRESS_CELL_GAP_X = 6;
export const FORTRESS_CELL_GAP_Y = 6;

export type Side = 'player' | 'enemy';

export type EquipmentTier = 1 | 2 | 3;

export type SlotKind = 'weapon' | 'utility' | 'defense';

export type WeaponCategory = 'cannon' | 'mortar' | 'missile' | 'energy';

export type WeaponId =
  | 'basilisk'
  | 'hydra'
  | 'archon'
  | 'alastor'
  | 'typhon'
  | 'omega'
  | 'talos'
  | 'tartarus'
  | 'python'
  | 'viper'
  | 'taipan'
  | 'charon'
  | 'orion'
  | 'hyperion'
  | 'solaris'
  | 'sirius';

export type WeaponFireModeId =
  | 'standard'
  | 'doubleshot'
  | 'incendiary'
  | 'neurotoxin'
  | 'flashbang'
  | 'concussion'
  | 'shredder'
  | 'emp_overcharge'
  | 'thermal_focus'
  | 'boarding_pod';

export type UtilityId =
  | 'blast_engine'
  | 'nuclear_reactor'
  | 'munitions_depot'
  | 'active_defense'
  | 'ballistic_radar'
  | 'armory'
  | 'medbay'
  | 'kinetic_shield'
  | 'scrambler'
  | 'fleet_command';

export type DefenseTurretId = 'autocannon' | 'flak' | 'laser_defense';

export type PerkId =
  | 'autoloaders'
  | 'blast_doors'
  | 'superconcrete'
  | 'asbestos'
  | 'microfiltration'
  | 'powercells'
  | 'supply_lines'
  | 'hex_aegis'
  | 'turbocharger'
  | 'war_hammers'
  | 'jackboots'
  | 'last_stand';

export type FortressId =
  | 'fort_raptor'
  | 'fort_sycamore'
  | 'fort_spire'
  | 'fort_scarabeus'
  | 'fort_rubicon';

export type SoldierActivity =
  | 'idle'
  | 'moving'
  | 'manning'
  | 'repairing'
  | 'extinguishing'
  | 'fighting'
  | 'healing'
  | 'stunned';

export type VictoryType = 'annihilation' | 'takeover' | 'attrition';

export type BattleSpeed = 1 | 2;

export type AmmoDeficitLevel = 'none' | 'low' | 'critical' | 'depleted';

export type AiDifficulty = 'recruit' | 'veteran' | 'commander' | 'general' | 'tyrant';

export type ProjectileKind = 'shell' | 'mortar' | 'missile' | 'emp' | 'boarding_icbm';

export type ParticleEventType =
  | 'muzzle_flash'
  | 'explosion'
  | 'nuclear_blast'
  | 'flak_burst'
  | 'laser_intercept'
  | 'shield_hit'
  | 'emp_pulse'
  | 'fire_ignite'
  | 'toxin_cloud'
  | 'scrambler_wave'
  | 'boarding_deploy'
  | 'airship_crash'
  | 'room_destroyed'
  | 'heal_pulse';

export type SoundEventType =
  | 'cannon_fire'
  | 'heavy_cannon_fire'
  | 'mortar_fire'
  | 'missile_launch'
  | 'emp_fire'
  | 'laser_beam'
  | 'explosion'
  | 'nuclear_explosion'
  | 'flak_burst'
  | 'autocannon_burst'
  | 'laser_intercept'
  | 'shield_absorb'
  | 'emp_hit'
  | 'scrambler_pulse'
  | 'airship_launch'
  | 'alarm_fire'
  | 'room_destroyed'
  | 'victory'
  | 'defeat'
  | 'ui_click';

export interface WeaponFireMode {
  id: WeaponFireModeId;
  name: string;
  shortLabel: string;
  description: string;
  damageMultiplier: number;
  structuralMultiplier: number;
  crewDamageMultiplier: number;
  reloadMultiplier: number;
  ammoMultiplier: number;
  burstCountOverride?: number;
  fireChance: number;
  toxinChance: number;
  empDuration: number;
  shieldDamageMultiplier: number;
  boardingCount?: number;
  projectileColor: string;
}

export interface WeaponTierStats {
  tier: EquipmentTier;
  maxHp: number;
  damage: number;
  structuralDamage: number;
  crewDamage: number;
  reloadSeconds: number;
  powerCost: number;
  ammoCost: number;
  accuracy: number;
  burstCount: number;
  burstIntervalSeconds: number;
  upgradeCost: number;
}

export interface WeaponDefinition {
  id: WeaponId;
  name: string;
  shortName: string;
  category: WeaponCategory;
  description: string;
  projectileKind: ProjectileKind;
  isEnergy: boolean;
  isBeam: boolean;
  beamDurationSeconds: number;
  isInterceptable: boolean;
  projectileHp: number;
  flightSpeed: number;
  arcHeight: number;
  splashRadius: number;
  widthUnits: number;
  baseCost: number;
  unlockMission: number;
  accentColor: string;
  fireModes: WeaponFireMode[];
  tiers: Record<EquipmentTier, WeaponTierStats>;
}

export interface UtilityTierStats {
  tier: EquipmentTier;
  maxHp: number;
  powerDelta: number;
  ammoDelta: number;
  shieldCapacity: number;
  shieldRegenPerSecond: number;
  radarAccuracyBonus: number;
  defenseBoostBonus: number;
  healPerSecond: number;
  armorBonus: number;
  abilityCooldownSeconds: number;
  abilityPower: number;
  upgradeCost: number;
}

export interface UtilityDefinition {
  id: UtilityId;
  name: string;
  shortName: string;
  description: string;
  baseCost: number;
  unlockMission: number;
  widthUnits: number;
  canExplode: boolean;
  explosionDamage: number;
  explosionFire: number;
  isNuclear: boolean;
  hasActiveAbility: boolean;
  abilityName?: string;
  accentColor: string;
  tiers: Record<EquipmentTier, UtilityTierStats>;
}

export interface DefenseTurretDefinition {
  id: DefenseTurretId;
  name: string;
  shortName: string;
  description: string;
  maxHp: number;
  powerCost: number;
  ammoCost: number;
  cooldownSeconds: number;
  interceptChance: number;
  interceptDamage: number;
  interceptRadius: number;
  grantsAuraBoost: number;
  canTargetAirships: boolean;
  canTargetHeavy: boolean;
  baseCost: number;
  unlockMission: number;
  accentColor: string;
}

export interface PerkDefinition {
  id: PerkId;
  name: string;
  description: string;
  cost: number;
  category: 'offense' | 'defense' | 'economy' | 'crew';
  bonusValue: number;
}

export interface RoomSlotDefinition {
  slotId: string;
  kind: SlotKind;
  col: number;
  row: number;
  widthUnits: number;
  heightUnits: number;
  worldX: number;
  worldY: number;
  worldWidth: number;
  worldHeight: number;
}

export interface FortressLayoutDefinition {
  id: FortressId;
  name: string;
  subtitle: string;
  description: string;
  baseHp: number;
  basePower: number;
  baseAmmo: number;
  crewCapacity: number;
  unlockCost: number;
  unlockMission: number;
  slots: RoomSlotDefinition[];
  adjacency: Record<string, string[]>;
}

export interface RoomPlacement {
  slotId: string;
  equipmentId: WeaponId | UtilityId | DefenseTurretId;
  tier: EquipmentTier;
}

export interface FortressLoadout {
  fortressId: FortressId;
  weapons: Array<{ slotId: string; weaponId: WeaponId; tier: EquipmentTier }>;
  utilities: Array<{ slotId: string; utilityId: UtilityId; tier: EquipmentTier }>;
  defenses: Array<{ slotId: string; turretId: DefenseTurretId }>;
}

export interface CampaignMission {
  missionNumber: number;
  id: string;
  title: string;
  sectorName: string;
  enemyCommander: string;
  commanderTitle: string;
  briefing: string;
  tacticalHint: string;
  enemyFortressId: FortressId;
  enemyLoadout: FortressLoadout;
  enemyCrewCount: number;
  enemyPerks: PerkId[];
  aiDifficulty: AiDifficulty;
  creditReward: number;
  xpReward: number;
  isBossMission: boolean;
}

export interface WeaponRuntimeState {
  weaponId: WeaponId;
  tier: EquipmentTier;
  reloadProgress: number;
  reloadDuration: number;
  targetRoomId: string | null;
  fireModeId: WeaponFireModeId;
  isHoldFire: boolean;
  isVolleySynced: boolean;
  recoilTimer: number;
  burstRemaining: number;
  burstTimer: number;
  barrelAngle: number;
}

export interface RoomState {
  roomId: string;
  slotId: string;
  side: Side;
  kind: 'weapon' | 'utility';
  col: number;
  row: number;
  widthUnits: number;
  heightUnits: number;
  worldX: number;
  worldY: number;
  worldWidth: number;
  worldHeight: number;
  hp: number;
  maxHp: number;
  isDestroyed: boolean;
  hasDetonated: boolean;
  isPowerRequested: boolean;
  isPowered: boolean;
  fireLevel: number;
  toxinLevel: number;
  empStunTimer: number;
  weapon: WeaponRuntimeState | null;
  utilityId: UtilityId | null;
  utilityTier: EquipmentTier;
  abilityCooldown: number;
  abilityMaxCooldown: number;
  operatorIds: string[];
  incomingWarningTimer: number;
}

export interface DefenseTurretState {
  turretId: string;
  slotId: string;
  side: Side;
  definitionId: DefenseTurretId;
  worldX: number;
  worldY: number;
  worldWidth: number;
  worldHeight: number;
  hp: number;
  maxHp: number;
  isDestroyed: boolean;
  isPowered: boolean;
  cooldownTimer: number;
  barrelAngle: number;
  targetProjectileId: string | null;
  auraBoostMultiplier: number;
  muzzleFlashTimer: number;
}

export interface SoldierState {
  soldierId: string;
  side: Side;
  name: string;
  hp: number;
  maxHp: number;
  baseArmor: number;
  armor: number;
  x: number;
  y: number;
  currentFortressSide: Side;
  currentRoomId: string;
  targetRoomId: string | null;
  pathRoomIds: string[];
  activity: SoldierActivity;
  stunTimer: number;
  attackCooldown: number;
  facing: 1 | -1;
}

export interface ProjectileState {
  projectileId: string;
  side: Side;
  kind: ProjectileKind;
  sourceRoomId: string;
  targetRoomId: string;
  startX: number;
  startY: number;
  targetX: number;
  targetY: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  arcHeight: number;
  progress: number;
  flightDuration: number;
  damage: number;
  structuralDamage: number;
  crewDamage: number;
  fireChance: number;
  toxinChance: number;
  empDuration: number;
  shieldDamageMultiplier: number;
  splashRadius: number;
  hp: number;
  isEnergy: boolean;
  isInterceptable: boolean;
  isBoardingPod: boolean;
  boardingCount: number;
  color: string;
}

export interface BeamState {
  beamId: string;
  side: Side;
  sourceRoomId: string;
  targetRoomId: string;
  startX: number;
  startY: number;
  endX: number;
  endY: number;
  remainingDuration: number;
  totalDuration: number;
  damagePerSecond: number;
  structuralDamagePerSecond: number;
  crewDamagePerSecond: number;
  shieldDamageMultiplier: number;
  firePerSecond: number;
  color: string;
  width: number;
}

export interface AirshipState {
  airshipId: string;
  side: Side;
  x: number;
  y: number;
  startX: number;
  targetX: number;
  targetRoomId: string;
  hp: number;
  maxHp: number;
  speed: number;
  boardingCount: number;
  state: 'approaching' | 'deploying' | 'returning' | 'destroyed';
}

export interface ParticleEvent {
  id: number;
  type: ParticleEventType;
  x: number;
  y: number;
  targetX?: number;
  targetY?: number;
  radius: number;
  color: string;
  intensity: number;
}

export interface SoundEvent {
  id: number;
  type: SoundEventType;
  volume: number;
  pan: number;
}

export interface FortressState {
  side: Side;
  fortressId: FortressId;
  name: string;
  hp: number;
  maxHp: number;
  powerProduced: number;
  powerConsumed: number;
  powerNet: number;
  ammoProduced: number;
  ammoConsumed: number;
  ammoDeficitLevel: AmmoDeficitLevel;
  ammoReloadMultiplier: number;
  shieldHp: number;
  shieldMaxHp: number;
  shieldRegenDelay: number;
  radarAccuracyBonus: number;
  hasEarlyWarning: boolean;
  rooms: RoomState[];
  defenseTurrets: DefenseTurretState[];
  adjacency: Record<string, string[]>;
}

export interface BattleOutcome {
  winner: Side;
  victoryType: VictoryType;
  durationSeconds: number;
  playerHpRemaining: number;
  playerMaxHp: number;
  playerCrewRemaining: number;
  playerCrewTotal: number;
  enemyHpRemaining: number;
  creditsEarned: number;
  xpEarned: number;
  medals: string[];
}

export interface BattleState {
  missionNumber: number;
  missionTitle: string;
  enemyCommander: string;
  missionCreditReward: number;
  missionXpReward: number;
  elapsedSeconds: number;
  isPaused: boolean;
  speed: BattleSpeed;
  playerFortress: FortressState;
  enemyFortress: FortressState;
  playerPerks: PerkId[];
  enemyPerks: PerkId[];
  soldiers: SoldierState[];
  projectiles: ProjectileState[];
  beams: BeamState[];
  airships: AirshipState[];
  selectedWeaponRoomId: string | null;
  selectedSoldierIds: string[];
  aiDifficulty: AiDifficulty;
  aiDecisionTimer: number;
  nextEntitySequence: number;
  rngState: number;
  visualEvents: ParticleEvent[];
  soundEvents: SoundEvent[];
  outcome: BattleOutcome | null;
}

export type BattleAction =
  | { type: 'toggle_pause' }
  | { type: 'set_pause'; isPaused: boolean }
  | { type: 'set_speed'; speed: BattleSpeed }
  | { type: 'select_weapon_room'; roomId: string | null }
  | { type: 'set_weapon_target'; weaponRoomId: string; targetRoomId: string | null }
  | { type: 'focus_fire_all'; targetRoomId: string }
  | { type: 'toggle_weapon_hold_fire'; weaponRoomId: string }
  | { type: 'set_all_hold_fire'; isHoldFire: boolean }
  | { type: 'toggle_weapon_volley_sync'; weaponRoomId: string }
  | { type: 'fire_synced_volley' }
  | { type: 'set_weapon_fire_mode'; weaponRoomId: string; fireModeId: WeaponFireModeId }
  | { type: 'toggle_room_power'; roomId: string }
  | { type: 'select_soldiers'; soldierIds: string[] }
  | { type: 'order_soldiers_to_room'; soldierIds: string[]; targetRoomId: string }
  | { type: 'activate_scrambler'; roomId: string }
  | { type: 'launch_airship'; roomId: string; targetRoomId: string }
  | { type: 'drain_events' };

export interface HudWeaponSummary {
  roomId: string;
  slotId: string;
  weaponId: WeaponId;
  name: string;
  shortName: string;
  tier: EquipmentTier;
  reloadRatio: number;
  isReady: boolean;
  isPowered: boolean;
  isDestroyed: boolean;
  isHoldFire: boolean;
  isVolleySynced: boolean;
  isManned: boolean;
  fireModeId: WeaponFireModeId;
  targetRoomId: string | null;
  empStunTimer: number;
}

export interface HudAbilitySummary {
  roomId: string;
  utilityId: UtilityId;
  name: string;
  cooldownRemaining: number;
  cooldownMax: number;
  isReady: boolean;
  isPowered: boolean;
  isDestroyed: boolean;
}

export interface HudSoldierSummary {
  soldierId: string;
  name: string;
  hp: number;
  maxHp: number;
  currentFortressSide: Side;
  currentRoomId: string;
  activity: SoldierActivity;
  isSelected: boolean;
}

export interface HudFortressSummary {
  name: string;
  hp: number;
  maxHp: number;
  powerProduced: number;
  powerConsumed: number;
  powerNet: number;
  ammoProduced: number;
  ammoConsumed: number;
  ammoDeficitLevel: AmmoDeficitLevel;
  ammoReloadMultiplier: number;
  shieldHp: number;
  shieldMaxHp: number;
  crewAlive: number;
  crewTotal: number;
}

export interface HudSnapshot {
  missionNumber: number;
  missionTitle: string;
  enemyCommander: string;
  elapsedSeconds: number;
  isPaused: boolean;
  speed: BattleSpeed;
  player: HudFortressSummary;
  enemy: HudFortressSummary;
  weapons: HudWeaponSummary[];
  abilities: HudAbilitySummary[];
  soldiers: HudSoldierSummary[];
  selectedWeaponRoomId: string | null;
  outcome: BattleOutcome | null;
}

export interface PlayerProfile {
  version: number;
  credits: number;
  xp: number;
  level: number;
  highestUnlockedMission: number;
  completedMissions: number[];
  unlockedFortresses: FortressId[];
  activeFortressId: FortressId;
  loadoutsByFortress: Partial<Record<FortressId, FortressLoadout>>;
  unlockedPerks: PerkId[];
  activePerks: PerkId[];
  medalsByMission: Record<number, string[]>;
  totalVictories: number;
  totalBattles: number;
}
