import type { MechanismId, MechanismInstance, MechanismSpec } from './types';

const INDESTRUCTIBLE_MECHANISM_HP = 9999;
const SHIELD_WALL_AMPLITUDE_PX = 75;
const ELEVATOR_AMPLITUDE_PX = 65;
const PENDULUM_MAX_ANGLE_RAD = 0.9;
const PENDULUM_ARM_RADIUS_PX = 110;
const PORTCULLIS_OPEN_HEIGHT_RATIO = 0.85;
const CRUSHER_GEARS_ANGULAR_SPEED_RAD_PER_SEC = 1.4;
const DEFLECTOR_MIRROR_TILT_RAD = Math.PI / 4;

const SOLID_STATIC_MECHANISM_IDS: ReadonlySet<MechanismId> = new Set<MechanismId>([
  'crumbling_bridge',
  'powder_barrel',
  'dam_sluice',
]);

export const MECHANISMS: readonly MechanismSpec[] = [
  {
    id: 'powder_barrel',
    name: 'Пороховая бочка',
    description: 'Взрывается при попадании и вызывает цепную детонацию соседних объектов.',
    unlockLevel: 8,
    width: 26,
    height: 32,
    destructible: true,
    maxHp: 25,
    cyclePeriodSec: 0,
    accentColor: '#d9480f',
  },
  {
    id: 'portcullis_gate',
    name: 'Опускная решётка',
    description: 'Открывается на чётных раундах и перекрывает линию огня на нечётных.',
    unlockLevel: 19,
    width: 28,
    height: 110,
    destructible: false,
    maxHp: INDESTRUCTIBLE_MECHANISM_HP,
    cyclePeriodSec: 0,
    accentColor: '#6c757d',
  },
  {
    id: 'moving_shield_wall',
    name: 'Подвижный щит',
    description: 'Бронированная плита плавно движется вверх и вниз, перехватывая снаряды.',
    unlockLevel: 21,
    width: 24,
    height: 116,
    destructible: false,
    maxHp: INDESTRUCTIBLE_MECHANISM_HP,
    cyclePeriodSec: 6,
    accentColor: '#495057',
  },
  {
    id: 'giant_pendulum',
    name: 'Гигантский маятник',
    description: 'Тяжёлый груз раскачивается по дуге и отбивает пролетающие снаряды.',
    unlockLevel: 25,
    width: 44,
    height: 44,
    destructible: false,
    maxHp: INDESTRUCTIBLE_MECHANISM_HP,
    cyclePeriodSec: 5,
    accentColor: '#b08968',
  },
  {
    id: 'deflector_mirror',
    name: 'Зеркало-отражатель',
    description: 'Наклонная пластина отражает снаряды и лучи под углом падения.',
    unlockLevel: 28,
    width: 64,
    height: 14,
    destructible: false,
    maxHp: INDESTRUCTIBLE_MECHANISM_HP,
    cyclePeriodSec: 0,
    accentColor: '#38bdf8',
  },
  {
    id: 'catapult_pad',
    name: 'Катапультная плита',
    description: 'Подбрасывает попавший снаряд вверх и вперёд с дополнительным ускорением.',
    unlockLevel: 30,
    width: 56,
    height: 22,
    destructible: false,
    maxHp: INDESTRUCTIBLE_MECHANISM_HP,
    cyclePeriodSec: 0,
    accentColor: '#c27803',
  },
  {
    id: 'air_geyser',
    name: 'Воздушный гейзер',
    description: 'Мощный восходящий поток поднимает снаряды выше преград.',
    unlockLevel: 43,
    width: 48,
    height: 140,
    destructible: false,
    maxHp: INDESTRUCTIBLE_MECHANISM_HP,
    cyclePeriodSec: 3.5,
    accentColor: '#7dd3fc',
  },
  {
    id: 'floating_elevator',
    name: 'Парящий лифт',
    description: 'Платформа курсирует по вертикали, открывая и закрывая коридор обстрела.',
    unlockLevel: 54,
    width: 72,
    height: 20,
    destructible: false,
    maxHp: INDESTRUCTIBLE_MECHANISM_HP,
    cyclePeriodSec: 6.5,
    accentColor: '#a78bfa',
  },
  {
    id: 'crumbling_bridge',
    name: 'Ветхий мост',
    description: 'Каменная переправа разрушается от взрывов и обрушивает всё сверху.',
    unlockLevel: 55,
    width: 112,
    height: 22,
    destructible: true,
    maxHp: 75,
    cyclePeriodSec: 0,
    accentColor: '#a68a64',
  },
  {
    id: 'magnetic_spire',
    name: 'Магнитный шпиль',
    description: 'Притягивает металлические снаряды к своей вершине, искажая траекторию.',
    unlockLevel: 63,
    width: 30,
    height: 88,
    destructible: true,
    maxHp: 110,
    cyclePeriodSec: 4,
    accentColor: '#6366f1',
  },
  {
    id: 'crusher_gears',
    name: 'Шестерни-дробилки',
    description: 'Вращающиеся зубчатые колёса перемалывают и отбрасывают снаряды.',
    unlockLevel: 65,
    width: 68,
    height: 68,
    destructible: false,
    maxHp: INDESTRUCTIBLE_MECHANISM_HP,
    cyclePeriodSec: 4.5,
    accentColor: '#d97706',
  },
  {
    id: 'neutral_clockwork_turret',
    name: 'Заводная турель',
    description: 'Нейтральная пушка переходит под контроль попавшей стороны на несколько раундов.',
    unlockLevel: 67,
    width: 44,
    height: 48,
    destructible: true,
    maxHp: 140,
    cyclePeriodSec: 0,
    accentColor: '#eab308',
  },
  {
    id: 'resonator_bell',
    name: 'Резонансный колокол',
    description: 'Удар снаряда вызывает звуковую волну, сотрясающую ближайшие укрепления.',
    unlockLevel: 70,
    width: 46,
    height: 52,
    destructible: false,
    maxHp: INDESTRUCTIBLE_MECHANISM_HP,
    cyclePeriodSec: 0,
    accentColor: '#f59e0b',
  },
  {
    id: 'paired_portals',
    name: 'Парные порталы',
    description: 'Телепортируют снаряд из входного кольца в связанную точку с сохранением импульса.',
    unlockLevel: 71,
    width: 34,
    height: 68,
    destructible: false,
    maxHp: INDESTRUCTIBLE_MECHANISM_HP,
    cyclePeriodSec: 3,
    accentColor: '#c026d3',
  },
  {
    id: 'crystal_prism',
    name: 'Кристальная призма',
    description: 'Расщепляет прошедший сквозь неё снаряд на несколько расходящихся зарядов.',
    unlockLevel: 74,
    width: 42,
    height: 54,
    destructible: true,
    maxHp: 85,
    cyclePeriodSec: 4,
    accentColor: '#22d3ee',
  },
  {
    id: 'volcanic_vent',
    name: 'Вулканический разлом',
    description: 'Извергает столп огня на чётных раундах, поджигая и отклоняя снаряды.',
    unlockLevel: 81,
    width: 52,
    height: 120,
    destructible: false,
    maxHp: INDESTRUCTIBLE_MECHANISM_HP,
    cyclePeriodSec: 3,
    accentColor: '#f97316',
  },
  {
    id: 'dam_sluice',
    name: 'Шлюз плотины',
    description: 'Разрушение затвора спускает воду и резко поднимает уровень затопления.',
    unlockLevel: 86,
    width: 36,
    height: 84,
    destructible: true,
    maxHp: 100,
    cyclePeriodSec: 0,
    accentColor: '#0284c7',
  },
  {
    id: 'wind_tunnel',
    name: 'Аэротруба',
    description: 'Ускоряет снаряды вдоль горизонтального воздушного коридора.',
    unlockLevel: 92,
    width: 124,
    height: 46,
    destructible: false,
    maxHp: INDESTRUCTIBLE_MECHANISM_HP,
    cyclePeriodSec: 2.5,
    accentColor: '#34d399',
  },
];

export const MECHANISM_BY_ID: Record<MechanismId, MechanismSpec> = MECHANISMS.reduce(
  (mechanismMap, mechanismSpec) => {
    mechanismMap[mechanismSpec.id] = mechanismSpec;
    return mechanismMap;
  },
  {} as Record<MechanismId, MechanismSpec>,
);

export const ALL_MECHANISM_IDS: readonly MechanismId[] = MECHANISMS.map(
  (mechanismSpec) => mechanismSpec.id,
);

export function getMechanismSpec(id: MechanismId): MechanismSpec {
  return MECHANISM_BY_ID[id];
}

export function getUnlockedMechanismsForLevel(level: number): MechanismId[] {
  return MECHANISMS
    .filter((mechanismSpec) => mechanismSpec.unlockLevel <= level)
    .map((mechanismSpec) => mechanismSpec.id);
}

export function createMechanismInstance(
  instanceId: number,
  id: MechanismId,
  x: number,
  y: number,
  options?: { linkedX?: number; linkedY?: number; phaseOffset?: number },
): MechanismInstance {
  const mechanismSpec = MECHANISM_BY_ID[id];
  const phaseOffset = options?.phaseOffset ?? 0;
  const instance: MechanismInstance = {
    instanceId,
    id,
    x,
    y,
    baseX: x,
    baseY: y,
    width: mechanismSpec.width,
    height: mechanismSpec.height,
    angleRad: 0,
    phaseOffset,
    hp: mechanismSpec.maxHp,
    maxHp: mechanismSpec.maxHp,
    isActive: true,
    disabledRounds: 0,
    ownerTeam: null,
    controlledRoundsLeft: 0,
    triggered: false,
  };

  if (options?.linkedX !== undefined) {
    instance.linkedX = options.linkedX;
  }
  if (options?.linkedY !== undefined) {
    instance.linkedY = options.linkedY;
  }

  updateMechanismKinematics(instance, 0, 1);
  return instance;
}

export function updateMechanismKinematics(
  instance: MechanismInstance,
  elapsedSec: number,
  roundNumber: number,
): void {
  const mechanismSpec = MECHANISM_BY_ID[instance.id];

  if (mechanismSpec.destructible && instance.hp <= 0) {
    instance.isActive = false;
    return;
  }

  if (instance.disabledRounds > 0) {
    if (!SOLID_STATIC_MECHANISM_IDS.has(instance.id)) {
      instance.isActive = false;
    }
    return;
  }

  switch (instance.id) {
    case 'moving_shield_wall': {
      const angularFrequency = (Math.PI * 2) / mechanismSpec.cyclePeriodSec;
      instance.x = instance.baseX;
      instance.y =
        instance.baseY +
        Math.sin(elapsedSec * angularFrequency + instance.phaseOffset) * SHIELD_WALL_AMPLITUDE_PX;
      instance.isActive = true;
      break;
    }
    case 'giant_pendulum': {
      const angularFrequency = (Math.PI * 2) / mechanismSpec.cyclePeriodSec;
      const swingAngleRad =
        Math.sin(elapsedSec * angularFrequency + instance.phaseOffset) * PENDULUM_MAX_ANGLE_RAD;
      instance.angleRad = swingAngleRad;
      instance.x = instance.baseX + Math.sin(swingAngleRad) * PENDULUM_ARM_RADIUS_PX;
      instance.y = instance.baseY + Math.cos(swingAngleRad) * PENDULUM_ARM_RADIUS_PX;
      instance.isActive = true;
      break;
    }
    case 'portcullis_gate': {
      const isGateOpen = roundNumber % 2 === 0;
      instance.x = instance.baseX;
      instance.y = isGateOpen
        ? instance.baseY - instance.height * PORTCULLIS_OPEN_HEIGHT_RATIO
        : instance.baseY;
      instance.isActive = !isGateOpen;
      break;
    }
    case 'floating_elevator': {
      const angularFrequency = (Math.PI * 2) / mechanismSpec.cyclePeriodSec;
      instance.x = instance.baseX;
      instance.y =
        instance.baseY +
        Math.sin(elapsedSec * angularFrequency + instance.phaseOffset) * ELEVATOR_AMPLITUDE_PX;
      instance.isActive = true;
      break;
    }
    case 'crusher_gears': {
      instance.x = instance.baseX;
      instance.y = instance.baseY;
      instance.angleRad = elapsedSec * CRUSHER_GEARS_ANGULAR_SPEED_RAD_PER_SEC + instance.phaseOffset;
      instance.isActive = true;
      break;
    }
    case 'deflector_mirror': {
      instance.x = instance.baseX;
      instance.y = instance.baseY;
      instance.angleRad =
        instance.phaseOffset < 0 ? -DEFLECTOR_MIRROR_TILT_RAD : DEFLECTOR_MIRROR_TILT_RAD;
      instance.isActive = true;
      break;
    }
    case 'volcanic_vent': {
      instance.x = instance.baseX;
      instance.y = instance.baseY;
      instance.isActive = roundNumber % 2 === 0;
      break;
    }
    default: {
      instance.isActive = true;
      break;
    }
  }
}
