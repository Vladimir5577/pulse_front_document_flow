import type {
  ConstellationNode,
  EpochCore,
  EpochMeta,
  EpochTargetType,
  MilestoneDef,
  RelativeScaleRule,
  TuningConfig,
} from './types';

export const CRIT_DAMAGE_BY_EPOCH = [2, 2, 2, 2, 2, 2, 3, 3, 3, 3] as const;

export const SIZE_MULT_DEBUT = [1, 4 / 3, 7 / 3] as const;
export const SIZE_MULT_GAP = [1, 2, 3] as const;
export const SIZE_VALUE_MULT_DEBUT = [1, 1.55, 2.75] as const;
export const SIZE_VALUE_MULT_GAP = [1, 2.0, 3.3] as const;

export const LATE_SIZE_SCALES = [1.05, 1.5, 2.0] as const;
export const LATE_PAST1_SIZE_SCALES = [0.72, 0.86, 0.98] as const;
export const LATE_PAST2_SIZE_SCALES = [0.46, 0.55, 0.64] as const;

export const BRIDGE_MIN_SIDE_PURCHASES = 3;

export const TUNING: TuningConfig = {
  'impact': {
    'baseImpactPower': 1.0,
    'sameTargetImpactCooldown': 0.18,
    'baseCollisionSlowdown': 0.72,
    'recoilRatioMin': 0.12,
    'recoilRatioMax': 0.82,
    'targetPushFactor': 0.35
  },
  'captureBuff': {
    'duration': 8.0,
    'stackCap': 3,
    'impactPerStack': 3.0,
    'speedPerStack': 8.0,
    'gravityPerStack': 5.0,
    'lootFoodRatio': 0.5
  },
  'player': {
    'baseMaxSpeed': 300.0,
    'baseAcceleration': 400.0,
    'baseTurnAssist': 6.5,
    'cameraFollowSmoothing': 7.0,
    'pointerDeadzone': 14.0,
    'radiusBase': 14.0,
    'radiusLogCoeff': 6.5,
    'radiusMax': 78.0,
    'massGainMultiplier': 1.0,
    'startMassBase': 1.0,
    'startMassRatioOfPrevFinal': 0.02
  },
  'fragment': {
    'baseGravityRadius': 75.0,
    'baseGravityStrength': 1200.0,
    'pullExponent': 2.0,
    'pullSoftening': 0.5,
    'swirlRatio': 1.5,
    'orbitDrag': 3.0,
    'captureHysteresis': 1.15,
    'pullRampDelay': 1.0,
    'pullRampRate': 0.67,
    'enemyPullFactor': 0.35,
    'enemyPullVmax': 250.0,
    'enemyPullRampDelay': 1.0,
    'enemyPullRampRate': 0.67,
    'enemyPullVmaxChaseMult': 2.0,
    'enemyPullAccelRampMult': 4.0,
    'enemyPullSizeResist': 0.5,
    'freeFlightMin': 0.18,
    'freeFlightMax': 0.35,
    'looseLifetime': 8.0,
    'hardCap': 2000,
    'absorbDistanceBonus': 12.0
  },
  'chain': {
    'perKill': 0.025,
    'maxCount': 20,
    'baseCap': 1.5,
    'extPerDouble': 0.1,
    'extCap': 2.2
  },
  'run': {
    'countdownSec': 0.65,
    'graceMaxSec': 1.5,
    'successFreezeSec': 0.35,
    'noTargetPauseSec': 6.0,
    'maxTimeGainSec': 5.0
  },
  'world': {
    'wrapMarginRatio': 1.3,
    'appearSec': 0.35,
    'futurePreviewHpMult': 12.0,
    'emChargeChance': 0.12,
    'emChargeChanceNext': 0.06,
    'emChargeChanceTail': 0.05,
    'gravityChargeChance': 0.08,
    'gravityChargeChanceNext': 0.045,
    'gravityChargeChanceTail': 0.032,
    'cataclysmChargeChance': 0.2,
    'chainDepthMax': 3
  },
  'economy': {
    'comboCap': 2.0,
    'disturbanceAfterRuns': 8,
    'disturbanceRefillBonus': 0.1,
    'goldEpochMultipliers': [
      1,
      1,
      1,
      1,
      3,
      6,
      18,
      36,
      108,
      432
    ],
    'diamondEpochMultipliers': [
      1,
      1,
      1,
      1,
      1,
      1,
      1,
      1,
      3,
      12
    ]
  },
  'spawn': {
    'targetHardCap': 200,
    'effectHardCap': 300,
    'refillInterval': 0.75,
    'refillSpreadSec': 0.35,
    'scatterMin': 240.0,
    'scatterMax': 1200.0,
    'clusterChance': 0.35,
    'cometShare': 0.15
  },
  'limits': {
    'maxBaseTimeTotal': 14.0
  }
};

export const RELATIVE_SCALE: Record<
  'future2' | 'future1' | 'current' | 'past1' | 'past2' | 'past3' | 'past4Plus',
  RelativeScaleRule
> = {
  'future2': {
    'visual': 5.5,
    'collision': 0.0
  },
  'future1': {
    'visual': 2.4,
    'collision': 2.2
  },
  'current': {
    'visual': 1.0,
    'collision': 1.0
  },
  'past1': {
    'visual': 0.7,
    'collision': 0.7
  },
  'past2': {
    'visual': 0.55,
    'collision': 0.55
  },
  'past3': {
    'visual': 0.43,
    'collision': 0.43
  },
  'past4Plus': {
    'visual': 0.03,
    'collision': 0.0
  }
};

export const SPAWN_BUDGET = {
  past2: 0.1,
  past1: 0.45,
};

export const LATE_FIELD_MIX: Record<number, Record<number, number>> = {
  '6': {
    '6': 0.4,
    '5': 0.45,
    '4': 0.15
  },
  '7': {
    '7': 0.38,
    '6': 0.38,
    '5': 0.16,
    '4': 0.08
  },
  '8': {
    '8': 0.38,
    '7': 0.37,
    '6': 0.15,
    '5': 0.06,
    '4': 0.04
  },
  '9': {
    '9': 0.15,
    '8': 0.22,
    '7': 0.2,
    '6': 0.18,
    '5': 0.15,
    '4': 0.1
  }
};

export const LATE_FIELD_DIAMETERS: Record<number, Record<number, [number, number, number]>> = {
  '7': {
    '7': [
      88.2,
      126.0,
      168.0
    ],
    '6': [
      64.0,
      74.0,
      84.0
    ],
    '5': [
      46.0,
      53.0,
      60.0
    ],
    '4': [
      32.0,
      37.0,
      42.0
    ]
  },
  '8': {
    '8': [
      94.5,
      135.0,
      180.0
    ],
    '7': [
      74.0,
      81.0,
      88.2
    ],
    '6': [
      60.0,
      64.0,
      68.0
    ],
    '5': [
      42.0,
      49.0,
      56.0
    ],
    '4': [
      28.0,
      32.0,
      36.0
    ]
  },
  '9': {
    '9': [
      180.0,
      240.0,
      300.0
    ],
    '8': [
      120.0,
      144.0,
      168.0
    ],
    '7': [
      92.0,
      102.0,
      112.0
    ],
    '6': [
      70.0,
      78.0,
      86.0
    ],
    '5': [
      48.0,
      56.0,
      64.0
    ],
    '4': [
      32.0,
      38.0,
      44.0
    ]
  }
};

export const EPOCHS: EpochMeta[] = [
  {
    'id': 'E0',
    'index': 0,
    'displayName': 'Межзвёздная пыль',
    'kind': 'D',
    'unit': 2.8
  },
  {
    'id': 'E1',
    'index': 1,
    'displayName': 'Скопление обломков',
    'kind': 'D',
    'unit': 30.8
  },
  {
    'id': 'E2',
    'index': 2,
    'displayName': 'Астероид',
    'kind': 'D',
    'unit': 334.817161953248
  },
  {
    'id': 'E3',
    'index': 3,
    'displayName': 'Спутник',
    'kind': 'G',
    'unit': 1239.7238372093
  },
  {
    'id': 'E4',
    'index': 4,
    'displayName': 'Карликовая планета',
    'kind': 'D',
    'unit': 3900.0
  },
  {
    'id': 'E5',
    'index': 5,
    'displayName': 'Планета',
    'kind': 'G',
    'unit': 16712.819677479
  },
  {
    'id': 'E6',
    'index': 6,
    'displayName': 'Звезда',
    'kind': 'D',
    'unit': 46831.3167314173
  },
  {
    'id': 'E7',
    'index': 7,
    'displayName': 'Звезда-гигант',
    'kind': 'G',
    'unit': 192426.188372423
  },
  {
    'id': 'E8',
    'index': 8,
    'displayName': 'Сверхгигант',
    'kind': 'D',
    'unit': 710341.55742665
  },
  {
    'id': 'E9',
    'index': 9,
    'displayName': 'Чёрная дыра',
    'kind': 'G',
    'unit': 3900000.0
  }
];

export const EPOCH_TARGETS: EpochTargetType[] = [
  {
    'epoch': 0,
    'id': 'dust_mote',
    'displayName': 'Комок пыли',
    'fractureProfile': 'ice',
    'baseRadius': 18.0,
    'hp': 3.0,
    'massValue': 9.0,
    'stardustValue': 3.0,
    'shapePoints': [
      5,
      7
    ],
    'shapeRough': 0.2,
    'fillColor': '#ded8ca',
    'edgeColor': '#9a948a'
  },
  {
    'epoch': 1,
    'id': 'rubble_chunk',
    'displayName': 'Обломки',
    'fractureProfile': 'rubble',
    'baseRadius': 20.0,
    'hp': 12.0,
    'massValue': 60.0,
    'stardustValue': 12.0,
    'shapePoints': [
      6,
      9
    ],
    'shapeRough': 0.16,
    'fillColor': '#cfc3ac',
    'edgeColor': '#8d8168'
  },
  {
    'epoch': 2,
    'id': 'asteroid',
    'displayName': 'Астероид',
    'fractureProfile': 'stone',
    'baseRadius': 23.0,
    'hp': 48.0,
    'massValue': 460.0,
    'stardustValue': 48.0,
    'shapePoints': [
      8,
      12
    ],
    'shapeRough': 0.13,
    'fillColor': '#bdb2a0',
    'edgeColor': '#7d7264'
  },
  {
    'epoch': 3,
    'id': 'moon_rock',
    'displayName': 'Каменистый спутник',
    'fractureProfile': 'stone',
    'baseRadius': 26.0,
    'hp': 85.0,
    'massValue': 1260.0,
    'stardustValue': 85.0,
    'shapePoints': [
      10,
      14
    ],
    'shapeRough': 0.1,
    'fillColor': '#b0aca8',
    'edgeColor': '#706c68'
  },
  {
    'epoch': 4,
    'id': 'dwarf_planet',
    'displayName': 'Карликовая планета',
    'fractureProfile': 'planet',
    'baseRadius': 30.0,
    'hp': 255.0,
    'massValue': 3458.0,
    'stardustValue': 255.0,
    'shapePoints': [
      12,
      16
    ],
    'shapeRough': 0.07,
    'fillColor': '#b39d88',
    'edgeColor': '#7c6a58'
  },
  {
    'epoch': 5,
    'id': 'rocky_planet',
    'displayName': 'Каменистая планета',
    'fractureProfile': 'planet',
    'baseRadius': 34.0,
    'hp': 453.0,
    'massValue': 26000.0,
    'stardustValue': 453.0,
    'shapePoints': [
      16,
      20
    ],
    'shapeRough': 0.04,
    'fillColor': '#7d9a8a',
    'edgeColor': '#4a6a58'
  },
  {
    'epoch': 6,
    'id': 'star_body',
    'displayName': 'Звезда',
    'fractureProfile': 'star',
    'baseRadius': 38.0,
    'hp': 1359.0,
    'massValue': 72000.0,
    'stardustValue': 1359.0,
    'shapePoints': [
      18,
      22
    ],
    'shapeRough': 0.03,
    'fillColor': '#eec988',
    'edgeColor': '#c08a3e'
  },
  {
    'epoch': 7,
    'id': 'giant_star',
    'displayName': 'Звезда-гигант',
    'fractureProfile': 'star',
    'baseRadius': 42.0,
    'hp': 2416.0,
    'massValue': 198000.0,
    'stardustValue': 2416.0,
    'shapePoints': [
      20,
      24
    ],
    'shapeRough': 0.03,
    'fillColor': '#dd9a5e',
    'edgeColor': '#a05a2e'
  },
  {
    'epoch': 8,
    'id': 'supergiant',
    'displayName': 'Сверхгигант',
    'fractureProfile': 'star',
    'baseRadius': 45.0,
    'hp': 7248.0,
    'massValue': 544995.0,
    'stardustValue': 7248.0,
    'shapePoints': [
      20,
      24
    ],
    'shapeRough': 0.04,
    'fillColor': '#cc7a62',
    'edgeColor': '#8e3b5e'
  },
  {
    'epoch': 9,
    'id': 'collapsed_core',
    'displayName': 'Схлопнувшееся звездное ядро',
    'fractureProfile': 'metal',
    'baseRadius': 48.0,
    'hp': 28992.0,
    'massValue': 1500000.0,
    'stardustValue': 28992.0,
    'shapePoints': [
      22,
      26
    ],
    'shapeRough': 0.03,
    'fillColor': '#a394cc',
    'edgeColor': '#6a5a9c'
  }
];

export const EPOCH_CORES: EpochCore[] = [
  {
    'id': 'EC0',
    'epoch': 0,
    'displayName': 'Межзвездное пылевое ядро',
    'desc': 'Переход на этап «Межзвёздная пыль».',
    'cost': 0,
    'position': [
      0.0,
      0.0
    ],
    'grants': {},
    'effects': []
  },
  {
    'id': 'EC1',
    'epoch': 1,
    'displayName': 'Ядро скопления обломков',
    'desc': 'Переход на этап «Скопление обломков»; Бонус к начальному времени +3 с',
    'cost': 0,
    'position': [
      8.0,
      0.0
    ],
    'grants': {
      'base_time_add': 3.0
    },
    'effects': []
  },
  {
    'id': 'EC2',
    'epoch': 2,
    'displayName': 'Ядро астероида',
    'desc': 'Переход к стадии астероида; появляются белые метеоры: в течение 5 секунд после разрушения одного из них столкновения разбивают любое тело с одного удара, и вы невосприимчивы ко всем негативным эффектам',
    'cost': 0,
    'position': [
      16.0,
      0.0
    ],
    'grants': {},
    'effects': []
  },
  {
    'id': 'EC3',
    'epoch': 3,
    'displayName': 'Лунное ядро',
    'desc': 'Переход на стадию спутника; появляются синие магнитные метеоры. При разрушении они притягивают все фрагменты ресурсов, уже находящиеся на поле; Бонус к начальному времени +3 с.',
    'cost': 0,
    'position': [
      24.0,
      0.0
    ],
    'grants': {
      'base_time_add': 3.0,
      'magnetic_comets': 1.0
    },
    'effects': []
  },
  {
    'id': 'EC4',
    'epoch': 4,
    'displayName': 'Ядро карликовой планеты',
    'desc': 'Переход на этап «Карликовая планета». Появляются опасные красные метеоры; перед появлением их местоположение отмечается красным предупреждением. Столкновение с метеором отнимает 50% звёздной пыли и массы, полученных за текущий забег; достигнутые деления роста и размер сохраняются.',
    'cost': 0,
    'position': [
      32.0,
      0.0
    ],
    'grants': {
      'danger_comets': 1.0
    },
    'effects': []
  },
  {
    'id': 'EC5',
    'epoch': 5,
    'displayName': 'Ядро Планеты',
    'desc': 'Переход на этап «Планета».',
    'cost': 0,
    'position': [
      40.0,
      0.0
    ],
    'grants': {},
    'effects': []
  },
  {
    'id': 'EC6',
    'epoch': 6,
    'displayName': 'Звездное ядро',
    'desc': 'Переход на этап «Звезда»; появляются звёздные системы со спутниками на орбитах; усиление орбитального захвата +20% за уровень заряда.',
    'cost': 0,
    'position': [
      48.0,
      0.0
    ],
    'grants': {},
    'effects': [
      {
        'type': 'grant',
        'key': 'planet_orbiters',
        'value': 1.0
      },
      {
        'type': 'param',
        'family': 'capture',
        'key': 'capture_buff_potency_add',
        'value': 0.2
      }
    ]
  },
  {
    'id': 'EC7',
    'epoch': 7,
    'displayName': 'Гигантское звездное ядро',
    'desc': 'Переход на этап «Звезда-гигант»; появляются опасные гамма-всплески: при попадании вы теряете 20% звёздной пыли и массы, накопленных за забег, а скорость снижается на 80% и постепенно восстанавливается за 5 с.',
    'cost': 0,
    'position': [
      56.0,
      0.0
    ],
    'grants': {
      'gamma_bursts': 1.0
    },
    'effects': []
  },
  {
    'id': 'EC8',
    'epoch': 8,
    'displayName': 'Ядро сверхгиганта',
    'desc': 'Переход на этап «Сверхгигант».',
    'cost': 0,
    'position': [
      64.0,
      0.0
    ],
    'grants': {},
    'effects': []
  },
  {
    'id': 'EC9',
    'epoch': 9,
    'displayName': 'Ядро черной дыры',
    'desc': 'Переход на этап «Чёрная дыра»; радиус притяжения +322,67%; все положительные и отрицательные эффекты перестают действовать на вас; открываются предел Роша и горизонт событий; недействующий закон: Закон сохранения импульса.',
    'cost': 0,
    'position': [
      72.0,
      0.0
    ],
    'grants': {
      'horizon_swallow_base': 1.0
    },
    'effects': [
      {
        'type': 'stat',
        'key': 'absorb_radius_add',
        'value': 3.22666666666667
      }
    ]
  }
];

export const MILESTONES: MilestoneDef[] = [
  {
    'id': 'M0',
    'index': 0,
    'displayName': 'Межзвёздная пыль',
    'baseDurationSec': 21.0,
    'growthThresholds': [
      886.0,
      1771.0,
      2643.0
    ],
    'sessionFieldSize': 10,
    'behaviorFlags': [],
    'previewLine': 'Скопление обломков: появляются цели, требующие двух столкновений с сохранением скорости.',
    'nextEpochId': 'E1'
  },
  {
    'id': 'M1',
    'index': 1,
    'displayName': 'Скопление обломков',
    'baseDurationSec': 21.0,
    'growthThresholds': [
      11734.0,
      23614.0,
      35346.0
    ],
    'sessionFieldSize': 11,
    'behaviorFlags': [],
    'previewLine': 'Астероид: бронированные минеральные ядра и скопления фрагментов.',
    'nextEpochId': 'E2'
  },
  {
    'id': 'M2',
    'index': 2,
    'displayName': 'Астероид',
    'baseDurationSec': 22.0,
    'growthThresholds': [
      187597.0,
      375194.0,
      562791.0,
      750388.0
    ],
    'sessionFieldSize': 13,
    'behaviorFlags': [],
    'previewLine': 'Спутник: пролетающие метеоры и формирующиеся орбитальные структуры.',
    'nextEpochId': 'E3'
  },
  {
    'id': 'M3',
    'index': 3,
    'displayName': 'Спутник',
    'baseDurationSec': 22.0,
    'growthThresholds': [
      1439560.0,
      2879118.0,
      4318678.0,
      5308995.0
    ],
    'sessionFieldSize': 18,
    'behaviorFlags': [],
    'previewLine': 'Карликовая планета: разбивайте луны, чтобы ослабить их хозяина.',
    'nextEpochId': 'E4'
  },
  {
    'id': 'M4',
    'index': 4,
    'displayName': 'Карликовая планета',
    'baseDurationSec': 23.0,
    'growthThresholds': [
      3687680.0,
      7387697.0,
      11075383.0,
      14763064.0,
      18450751.0
    ],
    'sessionFieldSize': 21,
    'behaviorFlags': [],
    'previewLine': 'Планета: неоднократное проникновение и крупные цели.',
    'nextEpochId': 'E5'
  },
  {
    'id': 'M5',
    'index': 5,
    'displayName': 'Планета',
    'baseDurationSec': 23.0,
    'growthThresholds': [
      28344085.0,
      56688170.0,
      85032254.0,
      113376339.0,
      141720424.0
    ],
    'sessionFieldSize': 25,
    'behaviorFlags': [],
    'previewLine': 'Звезда: звездное зажигание и тепловые импульсы.',
    'nextEpochId': 'E6'
  },
  {
    'id': 'M6',
    'index': 6,
    'displayName': 'Звезда',
    'baseDurationSec': 24.0,
    'growthThresholds': [
      171247519.0,
      342495039.0,
      513742558.0,
      684865352.0,
      856112872.0
    ],
    'sessionFieldSize': 29,
    'behaviorFlags': [],
    'previewLine': 'Гигантская звезда: ценные цепные взрывы и нестабильные звездные ядра.',
    'nextEpochId': 'E7'
  },
  {
    'id': 'M7',
    'index': 7,
    'displayName': 'Звезда-гигант',
    'baseDurationSec': 25.0,
    'growthThresholds': [
      291640110.0,
      583837849.0,
      875477959.0,
      1167118069.0,
      1458758179.0,
      1750955917.0
    ],
    'sessionFieldSize': 32,
    'behaviorFlags': [],
    'previewLine': 'Сверхгигант: плотные ядра и объекты масштаба сверхгигантов.',
    'nextEpochId': 'E8'
  },
  {
    'id': 'M8',
    'index': 8,
    'displayName': 'Сверхгигант',
    'baseDurationSec': 26.0,
    'growthThresholds': [
      1306329253.0,
      2611994045.0,
      3917658837.0,
      5225317013.0,
      6531646266.0,
      7837311059.0
    ],
    'sessionFieldSize': 34,
    'behaviorFlags': [],
    'previewLine': 'Черная дыра: вы стали черной дырой. Появляются якоря и эндшпильные сборки.',
    'nextEpochId': 'E9'
  },
  {
    'id': 'M9',
    'index': 9,
    'displayName': 'Чёрная дыра',
    'baseDurationSec': 27.0,
    'growthThresholds': [
      13738348248.0,
      27476696495.0,
      41215044743.0,
      54953392991.0,
      68691741237.0,
      82430089485.0
    ],
    'sessionFieldSize': 37,
    'behaviorFlags': [
      'final_anchors'
    ],
    'previewLine': 'Путешествие завершено.',
    'nextEpochId': null
  }
];

export const CONSTELLATION_NODES: ConstellationNode[] = [
  {
    'id': 'E0F1',
    'epoch': 0,
    'displayName': 'Момент импульса',
    'desc': 'Отзывчивость поворота +25%',
    'category': 'numeric',
    'slot': 'F1',
    'cost': 3,
    'goldCost': 0,
    'diamondCost': 0,
    'maxRank': 1,
    'position': [
      0.8,
      -2.4
    ],
    'primaryFamily': '',
    'bridgeEpochs': null,
    'requiresEpoch': 0,
    'requiresAny': [
      'EC0'
    ],
    'requiresAnyCount': 1,
    'requiresPurchased': [],
    'requiresPurchasedPerEpoch': null,
    'requiresPurchasedInEitherEpoch': null,
    'tags': [
      'numeric'
    ],
    'effects': [
      {
        'type': 'stat',
        'key': 'turn_response_add',
        'value': 0.25
      }
    ]
  },
  {
    'id': 'E0F2',
    'epoch': 0,
    'displayName': 'Нежная гравитация',
    'desc': 'Дальность притяжения +25%',
    'category': 'numeric',
    'slot': 'F2',
    'cost': 3,
    'goldCost': 0,
    'diamondCost': 0,
    'maxRank': 1,
    'position': [
      1.8,
      -1.3
    ],
    'primaryFamily': '',
    'bridgeEpochs': null,
    'requiresEpoch': 0,
    'requiresAny': [
      'EC0'
    ],
    'requiresAnyCount': 1,
    'requiresPurchased': [],
    'requiresPurchasedPerEpoch': null,
    'requiresPurchasedInEitherEpoch': null,
    'tags': [
      'numeric'
    ],
    'effects': [
      {
        'type': 'stat',
        'key': 'absorb_radius_add',
        'value': 0.25
      }
    ]
  },
  {
    'id': 'E0F3',
    'epoch': 0,
    'displayName': 'Дрейф звёздного ветра',
    'desc': 'Максимальная скорость +15%',
    'category': 'numeric',
    'slot': 'F3',
    'cost': 7,
    'goldCost': 0,
    'diamondCost': 0,
    'maxRank': 1,
    'position': [
      0.8,
      2.4
    ],
    'primaryFamily': '',
    'bridgeEpochs': null,
    'requiresEpoch': 0,
    'requiresAny': [
      'E0F1'
    ],
    'requiresAnyCount': 1,
    'requiresPurchased': [],
    'requiresPurchasedPerEpoch': null,
    'requiresPurchasedInEitherEpoch': null,
    'tags': [
      'numeric'
    ],
    'effects': [
      {
        'type': 'stat',
        'key': 'max_speed_add',
        'value': 0.15
      }
    ]
  },
  {
    'id': 'E0F4',
    'epoch': 0,
    'displayName': 'Обогащенное пылевое облако',
    'desc': 'Прирост массы +28%',
    'category': 'numeric',
    'slot': 'F4',
    'cost': 7,
    'goldCost': 0,
    'diamondCost': 0,
    'maxRank': 1,
    'position': [
      1.8,
      1.3
    ],
    'primaryFamily': '',
    'bridgeEpochs': null,
    'requiresEpoch': 0,
    'requiresAny': [
      'E0F2'
    ],
    'requiresAnyCount': 1,
    'requiresPurchased': [],
    'requiresPurchasedPerEpoch': null,
    'requiresPurchasedInEitherEpoch': null,
    'tags': [
      'numeric'
    ],
    'effects': [
      {
        'type': 'stat',
        'key': 'mass_gain_add',
        'value': 0.28
      }
    ]
  },
  {
    'id': 'E0A1',
    'epoch': 0,
    'displayName': 'Сжатие пыли',
    'desc': 'Прирост массы +38%',
    'category': 'direct_mechanic',
    'slot': 'A1',
    'cost': 7,
    'goldCost': 0,
    'diamondCost': 0,
    'maxRank': 1,
    'position': [
      2.8,
      -1.8
    ],
    'primaryFamily': '',
    'bridgeEpochs': null,
    'requiresEpoch': 0,
    'requiresAny': [
      'E0F1'
    ],
    'requiresAnyCount': 1,
    'requiresPurchased': [],
    'requiresPurchasedPerEpoch': null,
    'requiresPurchasedInEitherEpoch': null,
    'tags': [
      'direct_mechanic'
    ],
    'effects': [
      {
        'type': 'stat',
        'key': 'mass_gain_add',
        'value': 0.38
      }
    ]
  },
  {
    'id': 'E0B1',
    'epoch': 0,
    'displayName': 'Цепное послесвечение',
    'desc': 'Время продолжения комбо +1 с',
    'category': 'direct_mechanic',
    'slot': 'B1',
    'cost': 13,
    'goldCost': 0,
    'diamondCost': 0,
    'maxRank': 1,
    'position': [
      2.8,
      1.8
    ],
    'primaryFamily': '',
    'bridgeEpochs': null,
    'requiresEpoch': 0,
    'requiresAny': [
      'E0F3'
    ],
    'requiresAnyCount': 1,
    'requiresPurchased': [],
    'requiresPurchasedPerEpoch': null,
    'requiresPurchasedInEitherEpoch': null,
    'tags': [
      'direct_mechanic'
    ],
    'effects': [
      {
        'type': 'stat',
        'key': 'chain_window_add',
        'value': 1.0
      }
    ]
  },
  {
    'id': 'E0M1',
    'epoch': 0,
    'displayName': 'Поток Космической Материи',
    'desc': 'Разблокируйте потоки материи: группы небесных тел пересекают пространство по прямым линиям. Разбейте их, чтобы собрать фрагменты',
    'category': 'direct_mechanic',
    'slot': 'M1',
    'cost': 20,
    'goldCost': 0,
    'diamondCost': 0,
    'maxRank': 1,
    'position': [
      3.8,
      0.0
    ],
    'primaryFamily': 'matter_stream',
    'bridgeEpochs': null,
    'requiresEpoch': 0,
    'requiresAny': [
      'E0B1'
    ],
    'requiresAnyCount': 1,
    'requiresPurchased': [],
    'requiresPurchasedPerEpoch': null,
    'requiresPurchasedInEitherEpoch': null,
    'tags': [
      'priority_shift',
      'mechanism_unlock',
      'direct_mechanic',
      'matter_stream'
    ],
    'effects': [
      {
        'type': 'unlock_event',
        'id': 'matter_stream'
      }
    ]
  },
  {
    'id': 'E0A2',
    'epoch': 0,
    'displayName': 'Критическая точка удара',
    'desc': 'Шанс критического удара +5%',
    'category': 'direct_mechanic',
    'slot': 'A2',
    'cost': 22,
    'goldCost': 0,
    'diamondCost': 0,
    'maxRank': 1,
    'position': [
      4.7,
      -1.6
    ],
    'primaryFamily': '',
    'bridgeEpochs': null,
    'requiresEpoch': 0,
    'requiresAny': [
      'E0M1'
    ],
    'requiresAnyCount': 1,
    'requiresPurchased': [],
    'requiresPurchasedPerEpoch': null,
    'requiresPurchasedInEitherEpoch': null,
    'tags': [
      'direct_mechanic'
    ],
    'effects': [
      {
        'type': 'stat',
        'key': 'crit_chance_add',
        'value': 0.05
      }
    ]
  },
  {
    'id': 'E0B2',
    'epoch': 0,
    'displayName': 'Сбор пыли',
    'desc': 'Лимит небесных тел на поле +27%',
    'category': 'direct_mechanic',
    'slot': 'B2',
    'cost': 28,
    'goldCost': 0,
    'diamondCost': 0,
    'maxRank': 1,
    'position': [
      4.7,
      1.6
    ],
    'primaryFamily': '',
    'bridgeEpochs': null,
    'requiresEpoch': 0,
    'requiresAny': [
      'E0M1'
    ],
    'requiresAnyCount': 1,
    'requiresPurchased': [],
    'requiresPurchasedPerEpoch': null,
    'requiresPurchasedInEitherEpoch': null,
    'tags': [
      'direct_mechanic'
    ],
    'effects': [
      {
        'type': 'stat',
        'key': 'target_cap_add',
        'value': 0.27
      }
    ]
  },
  {
    'id': 'E0A3',
    'epoch': 0,
    'displayName': 'Гравитационный колодец',
    'desc': 'Ускорение +25%',
    'category': 'direct_mechanic',
    'slot': 'A3',
    'cost': 35,
    'goldCost': 0,
    'diamondCost': 0,
    'maxRank': 1,
    'position': [
      5.6,
      -2.5
    ],
    'primaryFamily': '',
    'bridgeEpochs': null,
    'requiresEpoch': 0,
    'requiresAny': [
      'E0A2'
    ],
    'requiresAnyCount': 1,
    'requiresPurchased': [],
    'requiresPurchasedPerEpoch': null,
    'requiresPurchasedInEitherEpoch': null,
    'tags': [
      'direct_mechanic'
    ],
    'effects': [
      {
        'type': 'stat',
        'key': 'accel_add',
        'value': 0.25
      }
    ]
  },
  {
    'id': 'E0B3',
    'epoch': 0,
    'displayName': 'Пылевой гравитационный колодец',
    'desc': 'Сила гравитации +20%',
    'category': 'direct_mechanic',
    'slot': 'B3',
    'cost': 37,
    'goldCost': 0,
    'diamondCost': 0,
    'maxRank': 1,
    'position': [
      5.6,
      2.5
    ],
    'primaryFamily': '',
    'bridgeEpochs': null,
    'requiresEpoch': 0,
    'requiresAny': [
      'E0B2'
    ],
    'requiresAnyCount': 1,
    'requiresPurchased': [],
    'requiresPurchasedPerEpoch': null,
    'requiresPurchasedInEitherEpoch': null,
    'tags': [
      'direct_mechanic'
    ],
    'effects': [
      {
        'type': 'stat',
        'key': 'pull_strength_add',
        'value': 0.2
      }
    ]
  },
  {
    'id': 'E0S1',
    'epoch': 0,
    'displayName': 'Широкая полоса пыли',
    'desc': 'Ширина потока материи +30%',
    'category': 'synergy',
    'slot': 'S1',
    'cost': 66,
    'goldCost': 0,
    'diamondCost': 0,
    'maxRank': 1,
    'position': [
      6.5,
      -1.3
    ],
    'primaryFamily': 'matter_stream',
    'bridgeEpochs': null,
    'requiresEpoch': 0,
    'requiresAny': [
      'E0A3'
    ],
    'requiresAnyCount': 1,
    'requiresPurchased': [],
    'requiresPurchasedPerEpoch': null,
    'requiresPurchasedInEitherEpoch': null,
    'tags': [
      'synergy',
      'matter_stream'
    ],
    'effects': [
      {
        'type': 'param',
        'family': 'matter_stream',
        'key': 'width_add',
        'value': 0.3
      }
    ]
  },
  {
    'id': 'E0S2',
    'epoch': 0,
    'displayName': 'Всемирное тяготение',
    'desc': 'Сила гравитации +15%',
    'category': 'synergy',
    'slot': 'S2',
    'cost': 71,
    'goldCost': 0,
    'diamondCost': 0,
    'maxRank': 1,
    'position': [
      6.5,
      1.3
    ],
    'primaryFamily': '',
    'bridgeEpochs': null,
    'requiresEpoch': 0,
    'requiresAny': [
      'E0B3'
    ],
    'requiresAnyCount': 1,
    'requiresPurchased': [],
    'requiresPurchasedPerEpoch': null,
    'requiresPurchasedInEitherEpoch': null,
    'tags': [
      'synergy'
    ],
    'effects': [
      {
        'type': 'stat',
        'key': 'pull_strength_add',
        'value': 0.15
      }
    ]
  },
  {
    'id': 'E0K1',
    'epoch': 0,
    'displayName': 'Коллапс молекулярного облака',
    'desc': 'При достижении деления шкалы массы запускаются потоки материи: 1',
    'category': 'big_node',
    'slot': 'K1',
    'cost': 91,
    'goldCost': 0,
    'diamondCost': 0,
    'maxRank': 1,
    'position': [
      7.2,
      0.0
    ],
    'primaryFamily': '',
    'bridgeEpochs': null,
    'requiresEpoch': 0,
    'requiresAny': [
      'E0S1'
    ],
    'requiresAnyCount': 1,
    'requiresPurchased': [],
    'requiresPurchasedPerEpoch': null,
    'requiresPurchasedInEitherEpoch': null,
    'tags': [
      'big_node'
    ],
    'effects': [
      {
        'type': 'param',
        'family': 'matter_stream',
        'key': 'k_growth_ring_stream',
        'value': 1.0
      }
    ]
  },
  {
    'id': 'E0D1',
    'epoch': 0,
    'displayName': 'Сбор импульсов',
    'desc': 'Сила удара +1',
    'category': 'numeric',
    'slot': 'D1',
    'cost': 2,
    'goldCost': 0,
    'diamondCost': 0,
    'maxRank': 1,
    'position': [
      1.8,
      4.4
    ],
    'primaryFamily': '',
    'bridgeEpochs': null,
    'requiresEpoch': 0,
    'requiresAny': [
      'EC0'
    ],
    'requiresAnyCount': 1,
    'requiresPurchased': [],
    'requiresPurchasedPerEpoch': null,
    'requiresPurchasedInEitherEpoch': null,
    'tags': [
      'numeric'
    ],
    'effects': [
      {
        'type': 'stat',
        'key': 'impact_power_add',
        'value': 1.0
      }
    ]
  },
  {
    'id': 'E0D2',
    'epoch': 0,
    'displayName': 'Связь импульсов',
    'desc': 'Сила удара +1',
    'category': 'numeric',
    'slot': 'D2',
    'cost': 10,
    'goldCost': 0,
    'diamondCost': 0,
    'maxRank': 1,
    'position': [
      4.8,
      4.4
    ],
    'primaryFamily': '',
    'bridgeEpochs': null,
    'requiresEpoch': 0,
    'requiresAny': [
      'E0V0'
    ],
    'requiresAnyCount': 1,
    'requiresPurchased': [],
    'requiresPurchasedPerEpoch': null,
    'requiresPurchasedInEitherEpoch': null,
    'tags': [
      'numeric'
    ],
    'effects': [
      {
        'type': 'stat',
        'key': 'impact_power_add',
        'value': 1.0
      }
    ]
  },
  {
    'id': 'E0D3',
    'epoch': 0,
    'displayName': 'Импульсный прорыв',
    'desc': 'Сила удара +1',
    'category': 'numeric',
    'slot': 'D3',
    'cost': 28,
    'goldCost': 0,
    'diamondCost': 0,
    'maxRank': 1,
    'position': [
      7.2,
      4.4
    ],
    'primaryFamily': '',
    'bridgeEpochs': null,
    'requiresEpoch': 0,
    'requiresAny': [
      'E0V1'
    ],
    'requiresAnyCount': 1,
    'requiresPurchased': [],
    'requiresPurchasedPerEpoch': null,
    'requiresPurchasedInEitherEpoch': null,
    'tags': [
      'numeric'
    ],
    'effects': [
      {
        'type': 'stat',
        'key': 'impact_power_add',
        'value': 1.0
      }
    ]
  },
  {
    'id': 'E0V0',
    'epoch': 0,
    'displayName': 'Расширение масштаба',
    'desc': 'Размер небесного тела врага +1; разрушение даёт больше ресурсов и массы',
    'category': 'direct_mechanic',
    'slot': 'V0',
    'cost': 4,
    'goldCost': 0,
    'diamondCost': 0,
    'maxRank': 1,
    'position': [
      3.6,
      0.0
    ],
    'primaryFamily': '',
    'bridgeEpochs': null,
    'requiresEpoch': 0,
    'requiresAny': [
      'E0D1'
    ],
    'requiresAnyCount': 1,
    'requiresPurchased': [],
    'requiresPurchasedPerEpoch': null,
    'requiresPurchasedInEitherEpoch': null,
    'tags': [
      'direct_mechanic'
    ],
    'effects': [
      {
        'type': 'stat',
        'key': 'size_cap_add',
        'value': 1.0
      }
    ]
  },
  {
    'id': 'E0V1',
    'epoch': 0,
    'displayName': 'Скачок масштаба',
    'desc': 'Размер небесного тела врага +1; разрушение даёт больше ресурсов и массы',
    'category': 'direct_mechanic',
    'slot': 'V1',
    'cost': 21,
    'goldCost': 0,
    'diamondCost': 0,
    'maxRank': 1,
    'position': [
      6.0,
      0.0
    ],
    'primaryFamily': '',
    'bridgeEpochs': null,
    'requiresEpoch': 0,
    'requiresAny': [
      'E0D2'
    ],
    'requiresAnyCount': 1,
    'requiresPurchased': [],
    'requiresPurchasedPerEpoch': null,
    'requiresPurchasedInEitherEpoch': null,
    'tags': [
      'direct_mechanic'
    ],
    'effects': [
      {
        'type': 'stat',
        'key': 'size_cap_add',
        'value': 1.0
      }
    ]
  },
  {
    'id': 'E1F1',
    'epoch': 1,
    'displayName': 'Орбитальное ускорение',
    'desc': 'Максимальная скорость +15%',
    'category': 'numeric',
    'slot': 'F1',
    'cost': 40,
    'goldCost': 0,
    'diamondCost': 0,
    'maxRank': 1,
    'position': [
      8.8,
      -2.4
    ],
    'primaryFamily': '',
    'bridgeEpochs': null,
    'requiresEpoch': 1,
    'requiresAny': [
      'EC1'
    ],
    'requiresAnyCount': 1,
    'requiresPurchased': [],
    'requiresPurchasedPerEpoch': null,
    'requiresPurchasedInEitherEpoch': null,
    'tags': [
      'numeric'
    ],
    'effects': [
      {
        'type': 'stat',
        'key': 'max_speed_add',
        'value': 0.15
      }
    ]
  },
  {
    'id': 'E1F2',
    'epoch': 1,
    'displayName': 'Гравитационный захват',
    'desc': 'Дальность притяжения +35% за ранг',
    'category': 'numeric',
    'slot': 'F2',
    'cost': 47,
    'goldCost': 0,
    'diamondCost': 0,
    'maxRank': 2,
    'position': [
      9.8,
      -1.3
    ],
    'primaryFamily': '',
    'bridgeEpochs': null,
    'requiresEpoch': 1,
    'requiresAny': [
      'EC1'
    ],
    'requiresAnyCount': 1,
    'requiresPurchased': [],
    'requiresPurchasedPerEpoch': null,
    'requiresPurchasedInEitherEpoch': null,
    'tags': [
      'numeric'
    ],
    'effects': [
      {
        'type': 'stat',
        'key': 'absorb_radius_add',
        'value': 0.35
      }
    ]
  },
  {
    'id': 'E1F3',
    'epoch': 1,
    'displayName': 'Сохранение инерции',
    'desc': 'Уменьшение замедления при столкновении +8%',
    'category': 'numeric',
    'slot': 'F3',
    'cost': 62,
    'goldCost': 0,
    'diamondCost': 0,
    'maxRank': 1,
    'position': [
      8.8,
      2.4
    ],
    'primaryFamily': '',
    'bridgeEpochs': null,
    'requiresEpoch': 1,
    'requiresAny': [
      'EC1'
    ],
    'requiresAnyCount': 1,
    'requiresPurchased': [],
    'requiresPurchasedPerEpoch': null,
    'requiresPurchasedInEitherEpoch': null,
    'tags': [
      'numeric'
    ],
    'effects': [
      {
        'type': 'stat',
        'key': 'speed_retention_add',
        'value': 0.08
      }
    ]
  },
  {
    'id': 'E1F4',
    'epoch': 1,
    'displayName': 'Минеральное просеивание',
    'desc': 'Доход звёздной пыли +26%',
    'category': 'numeric',
    'slot': 'F4',
    'cost': 100,
    'goldCost': 0,
    'diamondCost': 0,
    'maxRank': 1,
    'position': [
      9.8,
      1.3
    ],
    'primaryFamily': '',
    'bridgeEpochs': null,
    'requiresEpoch': 1,
    'requiresAny': [
      'E1F1'
    ],
    'requiresAnyCount': 1,
    'requiresPurchased': [],
    'requiresPurchasedPerEpoch': null,
    'requiresPurchasedInEitherEpoch': null,
    'tags': [
      'numeric'
    ],
    'effects': [
      {
        'type': 'stat',
        'key': 'stardust_gain_add',
        'value': 0.26
      }
    ]
  },
  {
    'id': 'E1A1',
    'epoch': 1,
    'displayName': 'Обогащенная пылевая полоса',
    'desc': 'Тела потока материи: звёздная пыль +25%/ранг; масса +25%/ранг',
    'category': 'direct_mechanic',
    'slot': 'A1',
    'cost': 100,
    'goldCost': 0,
    'diamondCost': 0,
    'maxRank': 2,
    'position': [
      10.8,
      -1.8
    ],
    'primaryFamily': 'matter_stream',
    'bridgeEpochs': null,
    'requiresEpoch': 1,
    'requiresAny': [
      'E1F1'
    ],
    'requiresAnyCount': 1,
    'requiresPurchased': [
      'E0M1'
    ],
    'requiresPurchasedPerEpoch': null,
    'requiresPurchasedInEitherEpoch': null,
    'tags': [
      'priority_shift',
      'direct_mechanic',
      'matter_stream'
    ],
    'effects': [
      {
        'type': 'param',
        'family': 'matter_stream',
        'key': 'value_add',
        'value': 0.25
      },
      {
        'type': 'param',
        'family': 'matter_stream',
        'key': 'stream_mass_value_add',
        'value': 0.25
      }
    ]
  },
  {
    'id': 'E1B1',
    'epoch': 1,
    'displayName': 'Сбор обломков',
    'desc': 'Лимит небесных тел на поле +18%',
    'category': 'direct_mechanic',
    'slot': 'B1',
    'cost': 120,
    'goldCost': 0,
    'diamondCost': 0,
    'maxRank': 1,
    'position': [
      10.8,
      1.8
    ],
    'primaryFamily': '',
    'bridgeEpochs': null,
    'requiresEpoch': 1,
    'requiresAny': [
      'E1F4'
    ],
    'requiresAnyCount': 1,
    'requiresPurchased': [],
    'requiresPurchasedPerEpoch': null,
    'requiresPurchasedInEitherEpoch': null,
    'tags': [
      'direct_mechanic'
    ],
    'effects': [
      {
        'type': 'stat',
        'key': 'target_cap_add',
        'value': 0.18
      }
    ]
  },
  {
    'id': 'E1M1',
    'epoch': 1,
    'displayName': 'Сохранение импульса',
    'desc': 'Разрушение тела прямым столкновением выпускает 1 осколок с базовым уроном 4; он исчезает после попадания в 1 тело',
    'category': 'direct_mechanic',
    'slot': 'M1',
    'cost': 140,
    'goldCost': 0,
    'diamondCost': 0,
    'maxRank': 1,
    'position': [
      11.8,
      0.0
    ],
    'primaryFamily': 'cascade',
    'bridgeEpochs': null,
    'requiresEpoch': 1,
    'requiresAny': [
      'E1A1'
    ],
    'requiresAnyCount': 1,
    'requiresPurchased': [],
    'requiresPurchasedPerEpoch': null,
    'requiresPurchasedInEitherEpoch': null,
    'tags': [
      'priority_shift',
      'mechanism_unlock',
      'direct_mechanic',
      'cascade'
    ],
    'effects': [
      {
        'type': 'grant',
        'key': 'unlock_cascade',
        'value': 1.0
      }
    ]
  },
  {
    'id': 'E1A2',
    'epoch': 1,
    'displayName': 'Дальний рикошет',
    'desc': 'Дальность полёта осколков +25%; Отскоки осколков +1; каждый отскок сохраняет 35% урона предыдущего попадания',
    'category': 'direct_mechanic',
    'slot': 'A2',
    'cost': 250,
    'goldCost': 0,
    'diamondCost': 0,
    'maxRank': 1,
    'position': [
      12.7,
      -1.6
    ],
    'primaryFamily': 'cascade',
    'bridgeEpochs': null,
    'requiresEpoch': 1,
    'requiresAny': [
      'E1M1'
    ],
    'requiresAnyCount': 1,
    'requiresPurchased': [],
    'requiresPurchasedPerEpoch': null,
    'requiresPurchasedInEitherEpoch': null,
    'tags': [
      'direct_mechanic',
      'cascade'
    ],
    'effects': [
      {
        'type': 'param',
        'family': 'cascade',
        'key': 'range_add',
        'value': 0.25
      },
      {
        'type': 'param',
        'family': 'cascade',
        'key': 'hop_add',
        'value': 1.0
      }
    ]
  },
  {
    'id': 'E1B2',
    'epoch': 1,
    'displayName': 'Сохранение энергии',
    'desc': 'Сохраняемый урон от осколков за отскок повышается до 70%',
    'category': 'direct_mechanic',
    'slot': 'B2',
    'cost': 370,
    'goldCost': 0,
    'diamondCost': 0,
    'maxRank': 1,
    'position': [
      12.7,
      1.6
    ],
    'primaryFamily': 'cascade',
    'bridgeEpochs': null,
    'requiresEpoch': 1,
    'requiresAny': [
      'E1A2'
    ],
    'requiresAnyCount': 1,
    'requiresPurchased': [],
    'requiresPurchasedPerEpoch': null,
    'requiresPurchasedInEitherEpoch': null,
    'tags': [
      'direct_mechanic',
      'cascade'
    ],
    'effects': [
      {
        'type': 'param',
        'family': 'cascade',
        'key': 'decay_set',
        'value': 0.7
      }
    ]
  },
  {
    'id': 'E1A3',
    'epoch': 1,
    'displayName': 'Вторичное деление',
    'desc': 'При первом попадании осколок создаёт малые осколки: 1 за ранг; каждый наносит 35% урона этого попадания исходного осколка, исчезает после попадания и больше не отскакивает и не разделяется',
    'category': 'direct_mechanic',
    'slot': 'A3',
    'cost': 280,
    'goldCost': 0,
    'diamondCost': 0,
    'maxRank': 2,
    'position': [
      13.6,
      -2.5
    ],
    'primaryFamily': 'cascade',
    'bridgeEpochs': null,
    'requiresEpoch': 1,
    'requiresAny': [
      'E1A2'
    ],
    'requiresAnyCount': 1,
    'requiresPurchased': [],
    'requiresPurchasedPerEpoch': null,
    'requiresPurchasedInEitherEpoch': null,
    'tags': [
      'direct_mechanic',
      'cascade'
    ],
    'effects': [
      {
        'type': 'param',
        'family': 'cascade',
        'key': 'split_count',
        'value': 1.0
      },
      {
        'type': 'param',
        'family': 'cascade',
        'key': 'split_ratio',
        'value': 0.35,
        'perRank': false
      }
    ]
  },
  {
    'id': 'E1B3',
    'epoch': 1,
    'displayName': 'Цепной распад',
    'desc': 'Когда осколок разбивает тело, создаются восстановленные осколки: 1. Они тоже могут вызвать этот эффект; малые осколки исключены',
    'category': 'direct_mechanic',
    'slot': 'B3',
    'cost': 620,
    'goldCost': 0,
    'diamondCost': 0,
    'maxRank': 1,
    'position': [
      13.6,
      2.5
    ],
    'primaryFamily': 'cascade',
    'bridgeEpochs': null,
    'requiresEpoch': 1,
    'requiresAny': [
      'E1B2'
    ],
    'requiresAnyCount': 1,
    'requiresPurchased': [],
    'requiresPurchasedPerEpoch': null,
    'requiresPurchasedInEitherEpoch': null,
    'tags': [
      'direct_mechanic',
      'cascade'
    ],
    'effects': [
      {
        'type': 'param',
        'family': 'cascade',
        'key': 'regen_per_kill',
        'value': 1.0
      }
    ]
  },
  {
    'id': 'E1S1',
    'epoch': 1,
    'displayName': 'Повышение дезинтеграции',
    'desc': 'Урон восстановленных осколков +15%',
    'category': 'synergy',
    'slot': 'S1',
    'cost': 630,
    'goldCost': 0,
    'diamondCost': 0,
    'maxRank': 1,
    'position': [
      14.5,
      -1.3
    ],
    'primaryFamily': '',
    'bridgeEpochs': null,
    'requiresEpoch': 1,
    'requiresAny': [
      'E1B3'
    ],
    'requiresAnyCount': 1,
    'requiresPurchased': [],
    'requiresPurchasedPerEpoch': null,
    'requiresPurchasedInEitherEpoch': null,
    'tags': [
      'synergy'
    ],
    'effects': [
      {
        'type': 'param',
        'family': 'cascade',
        'key': 'regen_damage_add',
        'value': 0.15
      }
    ]
  },
  {
    'id': 'E1S2',
    'epoch': 1,
    'displayName': 'Просеивание фрагментов',
    'desc': 'Прирост массы +75%, когда осколки разбивают небесные тела потока материи.',
    'category': 'synergy',
    'slot': 'S2',
    'cost': 750,
    'goldCost': 0,
    'diamondCost': 0,
    'maxRank': 1,
    'position': [
      14.5,
      1.3
    ],
    'primaryFamily': '',
    'bridgeEpochs': null,
    'requiresEpoch': 1,
    'requiresAny': [
      'E1B3'
    ],
    'requiresAnyCount': 1,
    'requiresPurchased': [],
    'requiresPurchasedPerEpoch': null,
    'requiresPurchasedInEitherEpoch': null,
    'tags': [
      'synergy'
    ],
    'effects': [
      {
        'type': 'param',
        'family': 'matter_stream',
        'key': 'cascade_kill_mass_add',
        'value': 0.75
      }
    ]
  },
  {
    'id': 'E1K1',
    'epoch': 1,
    'displayName': 'Звёздный поток',
    'desc': 'Прирост массы +88%; при комбо 10+ небесные тела потока материи дают +30% звёздной пыли и +30% массы',
    'category': 'big_node',
    'slot': 'K1',
    'cost': 930,
    'goldCost': 0,
    'diamondCost': 0,
    'maxRank': 1,
    'position': [
      15.2,
      0.0
    ],
    'primaryFamily': '',
    'bridgeEpochs': null,
    'requiresEpoch': 1,
    'requiresAny': [
      'E1S2'
    ],
    'requiresAnyCount': 1,
    'requiresPurchased': [],
    'requiresPurchasedPerEpoch': null,
    'requiresPurchasedInEitherEpoch': null,
    'tags': [
      'big_node'
    ],
    'effects': [
      {
        'type': 'stat',
        'key': 'mass_gain_add',
        'value': 0.88
      },
      {
        'type': 'param',
        'family': 'cascade',
        'key': 'k_chain_stream_bonus',
        'value': 0.3
      }
    ]
  },
  {
    'id': 'E1D1',
    'epoch': 1,
    'displayName': 'Сбор импульсов',
    'desc': 'Сила удара +4',
    'category': 'numeric',
    'slot': 'D1',
    'cost': 92,
    'goldCost': 0,
    'diamondCost': 0,
    'maxRank': 1,
    'position': [
      10.4,
      4.4
    ],
    'primaryFamily': '',
    'bridgeEpochs': null,
    'requiresEpoch': 1,
    'requiresAny': [
      'E1F1'
    ],
    'requiresAnyCount': 1,
    'requiresPurchased': [],
    'requiresPurchasedPerEpoch': null,
    'requiresPurchasedInEitherEpoch': null,
    'tags': [
      'numeric'
    ],
    'effects': [
      {
        'type': 'stat',
        'key': 'impact_power_add',
        'value': 4.0
      }
    ]
  },
  {
    'id': 'E1D2',
    'epoch': 1,
    'displayName': 'Связь импульсов',
    'desc': 'Сила удара +4',
    'category': 'numeric',
    'slot': 'D2',
    'cost': 230,
    'goldCost': 0,
    'diamondCost': 0,
    'maxRank': 1,
    'position': [
      12.8,
      4.4
    ],
    'primaryFamily': '',
    'bridgeEpochs': null,
    'requiresEpoch': 1,
    'requiresAny': [
      'E1V0'
    ],
    'requiresAnyCount': 1,
    'requiresPurchased': [],
    'requiresPurchasedPerEpoch': null,
    'requiresPurchasedInEitherEpoch': null,
    'tags': [
      'numeric'
    ],
    'effects': [
      {
        'type': 'stat',
        'key': 'impact_power_add',
        'value': 4.0
      }
    ]
  },
  {
    'id': 'E1D3',
    'epoch': 1,
    'displayName': 'Импульсный прорыв',
    'desc': 'Сила удара +4',
    'category': 'numeric',
    'slot': 'D3',
    'cost': 460,
    'goldCost': 0,
    'diamondCost': 0,
    'maxRank': 1,
    'position': [
      15.2,
      4.4
    ],
    'primaryFamily': '',
    'bridgeEpochs': null,
    'requiresEpoch': 1,
    'requiresAny': [
      'E1V1'
    ],
    'requiresAnyCount': 1,
    'requiresPurchased': [],
    'requiresPurchasedPerEpoch': null,
    'requiresPurchasedInEitherEpoch': null,
    'tags': [
      'numeric'
    ],
    'effects': [
      {
        'type': 'stat',
        'key': 'impact_power_add',
        'value': 4.0
      }
    ]
  },
  {
    'id': 'E1V0',
    'epoch': 1,
    'displayName': 'Расширение масштаба',
    'desc': 'Размер небесного тела врага +1; разрушение даёт больше ресурсов и массы',
    'category': 'direct_mechanic',
    'slot': 'V0',
    'cost': 120,
    'goldCost': 0,
    'diamondCost': 0,
    'maxRank': 1,
    'position': [
      11.6,
      0.0
    ],
    'primaryFamily': '',
    'bridgeEpochs': null,
    'requiresEpoch': 1,
    'requiresAny': [
      'E1D1'
    ],
    'requiresAnyCount': 1,
    'requiresPurchased': [],
    'requiresPurchasedPerEpoch': null,
    'requiresPurchasedInEitherEpoch': null,
    'tags': [
      'direct_mechanic'
    ],
    'effects': [
      {
        'type': 'stat',
        'key': 'size_cap_add',
        'value': 1.0
      }
    ]
  },
  {
    'id': 'E1V1',
    'epoch': 1,
    'displayName': 'Скачок масштаба',
    'desc': 'Размер небесного тела врага +1; разрушение даёт больше ресурсов и массы',
    'category': 'direct_mechanic',
    'slot': 'V1',
    'cost': 260,
    'goldCost': 0,
    'diamondCost': 0,
    'maxRank': 1,
    'position': [
      14.0,
      0.0
    ],
    'primaryFamily': '',
    'bridgeEpochs': null,
    'requiresEpoch': 1,
    'requiresAny': [
      'E1D2'
    ],
    'requiresAnyCount': 1,
    'requiresPurchased': [],
    'requiresPurchasedPerEpoch': null,
    'requiresPurchasedInEitherEpoch': null,
    'tags': [
      'direct_mechanic'
    ],
    'effects': [
      {
        'type': 'stat',
        'key': 'size_cap_add',
        'value': 1.0
      }
    ]
  },
  {
    'id': 'E1G2',
    'epoch': 1,
    'displayName': 'Упругое рассеяние',
    'desc': 'Отскоки осколков +1',
    'category': 'direct_mechanic',
    'slot': 'G2',
    'cost': 400,
    'goldCost': 0,
    'diamondCost': 0,
    'maxRank': 1,
    'position': [
      13.6,
      3.4
    ],
    'primaryFamily': 'cascade',
    'bridgeEpochs': null,
    'requiresEpoch': 1,
    'requiresAny': [
      'E1A2'
    ],
    'requiresAnyCount': 1,
    'requiresPurchased': [],
    'requiresPurchasedPerEpoch': null,
    'requiresPurchasedInEitherEpoch': null,
    'tags': [
      'direct_mechanic',
      'cascade'
    ],
    'effects': [
      {
        'type': 'param',
        'family': 'cascade',
        'key': 'hop_add',
        'value': 1.0
      }
    ]
  },
  {
    'id': 'E1G3',
    'epoch': 1,
    'displayName': 'Вторичное зажигание',
    'desc': 'Непрямой урон +27%',
    'category': 'direct_mechanic',
    'slot': 'G3',
    'cost': 150,
    'goldCost': 0,
    'diamondCost': 0,
    'maxRank': 1,
    'position': [
      12.0,
      3.4
    ],
    'primaryFamily': 'cascade',
    'bridgeEpochs': null,
    'requiresEpoch': 1,
    'requiresAny': [
      'E1M1'
    ],
    'requiresAnyCount': 1,
    'requiresPurchased': [],
    'requiresPurchasedPerEpoch': null,
    'requiresPurchasedInEitherEpoch': null,
    'tags': [
      'direct_mechanic',
      'cascade'
    ],
    'effects': [
      {
        'type': 'stat',
        'key': 'secondary_damage_add',
        'value': 0.27
      }
    ]
  },
  {
    'id': 'E2F1',
    'epoch': 2,
    'displayName': 'Плотное каменное ядро',
    'desc': 'Урон без столкновений +20%',
    'category': 'numeric',
    'slot': 'F1',
    'cost': 1500,
    'goldCost': 0,
    'diamondCost': 0,
    'maxRank': 1,
    'position': [
      16.8,
      -2.4
    ],
    'primaryFamily': '',
    'bridgeEpochs': null,
    'requiresEpoch': 2,
    'requiresAny': [
      'E2M1'
    ],
    'requiresAnyCount': 1,
    'requiresPurchased': [],
    'requiresPurchasedPerEpoch': null,
    'requiresPurchasedInEitherEpoch': null,
    'tags': [
      'numeric'
    ],
    'effects': [
      {
        'type': 'stat',
        'key': 'secondary_damage_add',
        'value': 0.2
      }
    ]
  },
  {
    'id': 'E2F2',
    'epoch': 2,
    'displayName': 'Магнитная оболочка',
    'desc': 'Сила гравитации +12%',
    'category': 'numeric',
    'slot': 'F2',
    'cost': 380,
    'goldCost': 0,
    'diamondCost': 0,
    'maxRank': 1,
    'position': [
      17.8,
      -1.3
    ],
    'primaryFamily': '',
    'bridgeEpochs': null,
    'requiresEpoch': 2,
    'requiresAny': [
      'EC2'
    ],
    'requiresAnyCount': 1,
    'requiresPurchased': [],
    'requiresPurchasedPerEpoch': null,
    'requiresPurchasedInEitherEpoch': null,
    'tags': [
      'numeric'
    ],
    'effects': [
      {
        'type': 'stat',
        'key': 'pull_strength_add',
        'value': 0.12
      }
    ]
  },
  {
    'id': 'E2F5',
    'epoch': 2,
    'displayName': 'Гравитация астероида',
    'desc': 'Дальность притяжения +45%',
    'category': 'numeric',
    'slot': 'F2',
    'cost': 580,
    'goldCost': 0,
    'diamondCost': 0,
    'maxRank': 1,
    'position': [
      17.8,
      -2.4
    ],
    'primaryFamily': '',
    'bridgeEpochs': null,
    'requiresEpoch': 2,
    'requiresAny': [
      'EC2'
    ],
    'requiresAnyCount': 1,
    'requiresPurchased': [],
    'requiresPurchasedPerEpoch': null,
    'requiresPurchasedInEitherEpoch': null,
    'tags': [
      'numeric'
    ],
    'effects': [
      {
        'type': 'stat',
        'key': 'absorb_radius_add',
        'value': 0.45
      }
    ]
  },
  {
    'id': 'E2F3',
    'epoch': 2,
    'displayName': 'Выход на орбиту',
    'desc': 'Максимальная скорость +6% за ранг',
    'category': 'numeric',
    'slot': 'F3',
    'cost': 850,
    'goldCost': 0,
    'diamondCost': 0,
    'maxRank': 2,
    'position': [
      16.8,
      2.4
    ],
    'primaryFamily': '',
    'bridgeEpochs': null,
    'requiresEpoch': 2,
    'requiresAny': [
      'EC2'
    ],
    'requiresAnyCount': 1,
    'requiresPurchased': [],
    'requiresPurchasedPerEpoch': null,
    'requiresPurchasedInEitherEpoch': null,
    'tags': [
      'numeric'
    ],
    'effects': [
      {
        'type': 'stat',
        'key': 'max_speed_add',
        'value': 0.06
      }
    ]
  },
  {
    'id': 'E2F4',
    'epoch': 2,
    'displayName': 'Обогащение металлов',
    'desc': 'Прирост звёздной пыли +15%',
    'category': 'numeric',
    'slot': 'F4',
    'cost': 2400,
    'goldCost': 0,
    'diamondCost': 0,
    'maxRank': 1,
    'position': [
      17.8,
      1.3
    ],
    'primaryFamily': '',
    'bridgeEpochs': null,
    'requiresEpoch': 2,
    'requiresAny': [
      'E2F1'
    ],
    'requiresAnyCount': 1,
    'requiresPurchased': [],
    'requiresPurchasedPerEpoch': null,
    'requiresPurchasedInEitherEpoch': null,
    'tags': [
      'numeric'
    ],
    'effects': [
      {
        'type': 'stat',
        'key': 'stardust_gain_add',
        'value': 0.15
      }
    ]
  },
  {
    'id': 'E2A1',
    'epoch': 2,
    'displayName': 'Пробитие плотного ядра',
    'desc': 'Урон без столкновений +25%',
    'category': 'direct_mechanic',
    'slot': 'A1',
    'cost': 2400,
    'goldCost': 0,
    'diamondCost': 0,
    'maxRank': 1,
    'position': [
      18.8,
      -1.8
    ],
    'primaryFamily': '',
    'bridgeEpochs': null,
    'requiresEpoch': 2,
    'requiresAny': [
      'E2F1'
    ],
    'requiresAnyCount': 1,
    'requiresPurchased': [],
    'requiresPurchasedPerEpoch': null,
    'requiresPurchasedInEitherEpoch': null,
    'tags': [
      'direct_mechanic'
    ],
    'effects': [
      {
        'type': 'stat',
        'key': 'secondary_damage_add',
        'value': 0.25
      }
    ]
  },
  {
    'id': 'E2B1',
    'epoch': 2,
    'displayName': 'Магнитная конвергенция',
    'desc': 'Максимум небесных тел +10%; Сила гравитации +12%',
    'category': 'direct_mechanic',
    'slot': 'B1',
    'cost': 990,
    'goldCost': 0,
    'diamondCost': 0,
    'maxRank': 1,
    'position': [
      18.8,
      1.8
    ],
    'primaryFamily': '',
    'bridgeEpochs': null,
    'requiresEpoch': 2,
    'requiresAny': [
      'E2F3'
    ],
    'requiresAnyCount': 1,
    'requiresPurchased': [],
    'requiresPurchasedPerEpoch': null,
    'requiresPurchasedInEitherEpoch': null,
    'tags': [
      'direct_mechanic'
    ],
    'effects': [
      {
        'type': 'stat',
        'key': 'target_cap_add',
        'value': 0.1
      },
      {
        'type': 'stat',
        'key': 'pull_strength_add',
        'value': 0.12
      }
    ]
  },
  {
    'id': 'E2M1',
    'epoch': 2,
    'displayName': 'Уравнения Максвелла',
    'desc': 'Открывает небесные тела с электромагнитной аномалией. При разрушении они выпускают 2 дуги: по 17 базового урона первым ударом и до 1 дополнительного скачка с сохранением 70% урона предыдущего удара. Дуги аномалий из прошлых эпох наносят половину урона.',
    'category': 'direct_mechanic',
    'slot': 'M1',
    'cost': 950,
    'goldCost': 0,
    'diamondCost': 0,
    'maxRank': 1,
    'position': [
      19.8,
      0.0
    ],
    'primaryFamily': 'em_anomaly',
    'bridgeEpochs': null,
    'requiresEpoch': 2,
    'requiresAny': [
      'E2F2'
    ],
    'requiresAnyCount': 1,
    'requiresPurchased': [],
    'requiresPurchasedPerEpoch': null,
    'requiresPurchasedInEitherEpoch': null,
    'tags': [
      'priority_shift',
      'mechanism_unlock',
      'direct_mechanic',
      'em_anomaly'
    ],
    'effects': [
      {
        'type': 'unlock_event',
        'id': 'em_anomaly'
      }
    ]
  },
  {
    'id': 'E2A2',
    'epoch': 2,
    'displayName': 'Дальняя проводимость',
    'desc': 'Дальность скачка дуги +25%',
    'category': 'direct_mechanic',
    'slot': 'A2',
    'cost': 1700,
    'goldCost': 0,
    'diamondCost': 0,
    'maxRank': 1,
    'position': [
      20.7,
      -1.6
    ],
    'primaryFamily': 'em_anomaly',
    'bridgeEpochs': null,
    'requiresEpoch': 2,
    'requiresAny': [
      'E2M1'
    ],
    'requiresAnyCount': 1,
    'requiresPurchased': [],
    'requiresPurchasedPerEpoch': null,
    'requiresPurchasedInEitherEpoch': null,
    'tags': [
      'direct_mechanic',
      'em_anomaly'
    ],
    'effects': [
      {
        'type': 'param',
        'family': 'em_anomaly',
        'key': 'arc_range_add',
        'value': 0.25
      }
    ]
  },
  {
    'id': 'E2B2',
    'epoch': 2,
    'displayName': 'Ионизационный знак',
    'desc': 'Дуги ионизируют поражённые тела на 3 с; Урон, получаемый ионизированными небесными телами +25%',
    'category': 'direct_mechanic',
    'slot': 'B2',
    'cost': 2300,
    'goldCost': 0,
    'diamondCost': 0,
    'maxRank': 1,
    'position': [
      20.7,
      1.6
    ],
    'primaryFamily': 'em_anomaly',
    'bridgeEpochs': null,
    'requiresEpoch': 2,
    'requiresAny': [
      'E2M1'
    ],
    'requiresAnyCount': 1,
    'requiresPurchased': [],
    'requiresPurchasedPerEpoch': null,
    'requiresPurchasedInEitherEpoch': null,
    'tags': [
      'direct_mechanic',
      'em_anomaly'
    ],
    'effects': [
      {
        'type': 'param',
        'family': 'em_anomaly',
        'key': 'ionize_sec',
        'value': 3.0
      },
      {
        'type': 'param',
        'family': 'em_anomaly',
        'key': 'ionize_taken_add',
        'value': 0.25
      }
    ]
  },
  {
    'id': 'E2A3',
    'epoch': 2,
    'displayName': 'Многократный разряд',
    'desc': 'Тела с электромагнитной аномалией: Начальные дуги +1 за ранг',
    'category': 'direct_mechanic',
    'slot': 'A3',
    'cost': 2600,
    'goldCost': 0,
    'diamondCost': 0,
    'maxRank': 2,
    'position': [
      21.6,
      -2.5
    ],
    'primaryFamily': 'em_anomaly',
    'bridgeEpochs': null,
    'requiresEpoch': 2,
    'requiresAny': [
      'E2A2'
    ],
    'requiresAnyCount': 1,
    'requiresPurchased': [],
    'requiresPurchasedPerEpoch': null,
    'requiresPurchasedInEitherEpoch': null,
    'tags': [
      'direct_mechanic',
      'em_anomaly'
    ],
    'effects': [
      {
        'type': 'param',
        'family': 'em_anomaly',
        'key': 'arc_targets_add',
        'value': 1.0
      }
    ]
  },
  {
    'id': 'E2B3',
    'epoch': 2,
    'displayName': 'Электрические осколки',
    'desc': 'Когда дуга разрушает тело, выпускаются осколки: 1; базовый урон каждого — 5, с учётом бонусов урона без столкновений',
    'category': 'direct_mechanic',
    'slot': 'B3',
    'cost': 2700,
    'goldCost': 0,
    'diamondCost': 0,
    'maxRank': 1,
    'position': [
      21.6,
      2.5
    ],
    'primaryFamily': 'cascade',
    'bridgeEpochs': null,
    'requiresEpoch': 2,
    'requiresAny': [
      'E2B2'
    ],
    'requiresAnyCount': 1,
    'requiresPurchased': [
      'E1M1'
    ],
    'requiresPurchasedPerEpoch': null,
    'requiresPurchasedInEitherEpoch': null,
    'tags': [
      'direct_mechanic',
      'cascade'
    ],
    'effects': [
      {
        'type': 'param',
        'family': 'em_anomaly',
        'key': 'kill_cascade_shards',
        'value': 1.0
      },
      {
        'type': 'param',
        'family': 'em_anomaly',
        'key': 'kill_cascade_damage',
        'value': 5.0
      }
    ]
  },
  {
    'id': 'E2S1',
    'epoch': 2,
    'displayName': 'Проводящий каскад',
    'desc': 'Попадание осколка в ионизированное тело с вероятностью 20% выпускает 1 дугу; первое попадание наносит 25% базового урона дуги; Действуют бонусы к урону дуги и урону без столкновений; дальность и число скачков дуги общие; Интервал срабатывания: 0,5 с',
    'category': 'synergy',
    'slot': 'S1',
    'cost': 3300,
    'goldCost': 0,
    'diamondCost': 0,
    'maxRank': 1,
    'position': [
      22.5,
      -1.3
    ],
    'primaryFamily': '',
    'bridgeEpochs': null,
    'requiresEpoch': 2,
    'requiresAny': [
      'E2B3'
    ],
    'requiresAnyCount': 1,
    'requiresPurchased': [],
    'requiresPurchasedPerEpoch': null,
    'requiresPurchasedInEitherEpoch': null,
    'tags': [
      'synergy'
    ],
    'effects': [
      {
        'type': 'param',
        'family': 'em_anomaly',
        'key': 'cascade_on_ionized_arc_chance',
        'value': 0.2
      },
      {
        'type': 'param',
        'family': 'em_anomaly',
        'key': 'cascade_on_ionized_arc_ratio',
        'value': 0.25
      }
    ]
  },
  {
    'id': 'E2S2',
    'epoch': 2,
    'displayName': 'Расширенная проводимость',
    'desc': 'Число скачков дуги +1 за ранг',
    'category': 'synergy',
    'slot': 'S2',
    'cost': 2800,
    'goldCost': 0,
    'diamondCost': 0,
    'maxRank': 2,
    'position': [
      22.5,
      1.3
    ],
    'primaryFamily': '',
    'bridgeEpochs': null,
    'requiresEpoch': 2,
    'requiresAny': [
      'E2A3'
    ],
    'requiresAnyCount': 1,
    'requiresPurchased': [],
    'requiresPurchasedPerEpoch': null,
    'requiresPurchasedInEitherEpoch': null,
    'tags': [
      'synergy'
    ],
    'effects': [
      {
        'type': 'param',
        'family': 'em_anomaly',
        'key': 'hop_add',
        'value': 1.0
      }
    ]
  },
  {
    'id': 'E2K1',
    'epoch': 2,
    'displayName': 'Магнитное расширение',
    'desc': 'Дальность скачка дуги +25%',
    'category': 'big_node',
    'slot': 'K1',
    'cost': 3400,
    'goldCost': 0,
    'diamondCost': 0,
    'maxRank': 1,
    'position': [
      23.2,
      0.0
    ],
    'primaryFamily': '',
    'bridgeEpochs': null,
    'requiresEpoch': 2,
    'requiresAny': [
      'E2S2'
    ],
    'requiresAnyCount': 1,
    'requiresPurchased': [],
    'requiresPurchasedPerEpoch': null,
    'requiresPurchasedInEitherEpoch': null,
    'tags': [
      'big_node'
    ],
    'effects': [
      {
        'type': 'param',
        'family': 'em_anomaly',
        'key': 'arc_range_add',
        'value': 0.25
      }
    ]
  },
  {
    'id': 'E2K2',
    'epoch': 2,
    'displayName': 'Каменная аккреция',
    'desc': 'Прирост массы +25% за ранг',
    'category': 'numeric',
    'slot': 'A3',
    'cost': 4250,
    'goldCost': 0,
    'diamondCost': 0,
    'maxRank': 2,
    'position': [
      24.2,
      -1.3
    ],
    'primaryFamily': '',
    'bridgeEpochs': null,
    'requiresEpoch': 2,
    'requiresAny': [
      'E2K1'
    ],
    'requiresAnyCount': 1,
    'requiresPurchased': [],
    'requiresPurchasedPerEpoch': null,
    'requiresPurchasedInEitherEpoch': null,
    'tags': [
      'numeric'
    ],
    'effects': [
      {
        'type': 'stat',
        'key': 'mass_gain_add',
        'value': 0.25
      }
    ]
  },
  {
    'id': 'E2D1',
    'epoch': 2,
    'displayName': 'Сбор импульсов',
    'desc': 'Сила удара +16',
    'category': 'numeric',
    'slot': 'D1',
    'cost': 390,
    'goldCost': 0,
    'diamondCost': 0,
    'maxRank': 1,
    'position': [
      18.4,
      4.4
    ],
    'primaryFamily': '',
    'bridgeEpochs': null,
    'requiresEpoch': 2,
    'requiresAny': [
      'EC2'
    ],
    'requiresAnyCount': 1,
    'requiresPurchased': [],
    'requiresPurchasedPerEpoch': null,
    'requiresPurchasedInEitherEpoch': null,
    'tags': [
      'numeric'
    ],
    'effects': [
      {
        'type': 'stat',
        'key': 'impact_power_add',
        'value': 16.0
      }
    ]
  },
  {
    'id': 'E2D2',
    'epoch': 2,
    'displayName': 'Связь импульсов',
    'desc': 'Сила удара +16',
    'category': 'numeric',
    'slot': 'D2',
    'cost': 2000,
    'goldCost': 0,
    'diamondCost': 0,
    'maxRank': 1,
    'position': [
      20.8,
      4.4
    ],
    'primaryFamily': '',
    'bridgeEpochs': null,
    'requiresEpoch': 2,
    'requiresAny': [
      'E2V0'
    ],
    'requiresAnyCount': 1,
    'requiresPurchased': [],
    'requiresPurchasedPerEpoch': null,
    'requiresPurchasedInEitherEpoch': null,
    'tags': [
      'numeric'
    ],
    'effects': [
      {
        'type': 'stat',
        'key': 'impact_power_add',
        'value': 16.0
      }
    ]
  },
  {
    'id': 'E2D3',
    'epoch': 2,
    'displayName': 'Импульсный прорыв',
    'desc': 'Сила удара +16',
    'category': 'numeric',
    'slot': 'D3',
    'cost': 3300,
    'goldCost': 0,
    'diamondCost': 0,
    'maxRank': 1,
    'position': [
      23.2,
      4.4
    ],
    'primaryFamily': '',
    'bridgeEpochs': null,
    'requiresEpoch': 2,
    'requiresAny': [
      'E2V1'
    ],
    'requiresAnyCount': 1,
    'requiresPurchased': [],
    'requiresPurchasedPerEpoch': null,
    'requiresPurchasedInEitherEpoch': null,
    'tags': [
      'numeric'
    ],
    'effects': [
      {
        'type': 'stat',
        'key': 'impact_power_add',
        'value': 16.0
      }
    ]
  },
  {
    'id': 'E2V0',
    'epoch': 2,
    'displayName': 'Расширение масштаба',
    'desc': 'Размер небесного тела врага +1; разрушение даёт больше ресурсов и массы',
    'category': 'direct_mechanic',
    'slot': 'V0',
    'cost': 960,
    'goldCost': 0,
    'diamondCost': 0,
    'maxRank': 1,
    'position': [
      19.6,
      0.0
    ],
    'primaryFamily': '',
    'bridgeEpochs': null,
    'requiresEpoch': 2,
    'requiresAny': [
      'E2D1'
    ],
    'requiresAnyCount': 1,
    'requiresPurchased': [],
    'requiresPurchasedPerEpoch': null,
    'requiresPurchasedInEitherEpoch': null,
    'tags': [
      'direct_mechanic'
    ],
    'effects': [
      {
        'type': 'stat',
        'key': 'size_cap_add',
        'value': 1.0
      }
    ]
  },
  {
    'id': 'E2V1',
    'epoch': 2,
    'displayName': 'Скачок масштаба',
    'desc': 'Размер небесного тела врага +1; разрушение даёт больше ресурсов и массы',
    'category': 'direct_mechanic',
    'slot': 'V1',
    'cost': 2400,
    'goldCost': 0,
    'diamondCost': 0,
    'maxRank': 1,
    'position': [
      22.0,
      0.0
    ],
    'primaryFamily': '',
    'bridgeEpochs': null,
    'requiresEpoch': 2,
    'requiresAny': [
      'E2D2'
    ],
    'requiresAnyCount': 1,
    'requiresPurchased': [],
    'requiresPurchasedPerEpoch': null,
    'requiresPurchasedInEitherEpoch': null,
    'tags': [
      'direct_mechanic'
    ],
    'effects': [
      {
        'type': 'stat',
        'key': 'size_cap_add',
        'value': 1.0
      }
    ]
  },
  {
    'id': 'E2W1',
    'epoch': 2,
    'displayName': 'Критическое напряжение',
    'desc': 'Шанс критического удара +5%',
    'category': 'numeric',
    'slot': 'W1',
    'cost': 2400,
    'goldCost': 0,
    'diamondCost': 0,
    'maxRank': 1,
    'position': [
      22.6,
      -4.4
    ],
    'primaryFamily': '',
    'bridgeEpochs': null,
    'requiresEpoch': 2,
    'requiresAny': [
      'E2A2'
    ],
    'requiresAnyCount': 1,
    'requiresPurchased': [],
    'requiresPurchasedPerEpoch': null,
    'requiresPurchasedInEitherEpoch': null,
    'tags': [
      'numeric'
    ],
    'effects': [
      {
        'type': 'stat',
        'key': 'crit_chance_add',
        'value': 0.05
      }
    ]
  },
  {
    'id': 'E2V2',
    'epoch': 2,
    'displayName': 'Перегруженный разряд',
    'desc': 'Урон дуги +35%',
    'category': 'direct_mechanic',
    'slot': 'V2',
    'cost': 2300,
    'goldCost': 0,
    'diamondCost': 0,
    'maxRank': 1,
    'position': [
      19.8,
      -1.5
    ],
    'primaryFamily': 'em_anomaly',
    'bridgeEpochs': null,
    'requiresEpoch': 2,
    'requiresAny': [
      'E2M1'
    ],
    'requiresAnyCount': 1,
    'requiresPurchased': [],
    'requiresPurchasedPerEpoch': null,
    'requiresPurchasedInEitherEpoch': null,
    'tags': [
      'direct_mechanic',
      'em_anomaly'
    ],
    'effects': [
      {
        'type': 'param',
        'family': 'em_anomaly',
        'key': 'arc_damage_add',
        'value': 0.35
      }
    ]
  },
  {
    'id': 'E3F1',
    'epoch': 3,
    'displayName': 'Лунная плотность',
    'desc': 'Урон без столкновений +20%',
    'category': 'numeric',
    'slot': 'F1',
    'cost': 7600,
    'goldCost': 0,
    'diamondCost': 0,
    'maxRank': 1,
    'position': [
      24.8,
      -2.4
    ],
    'primaryFamily': '',
    'bridgeEpochs': null,
    'requiresEpoch': 3,
    'requiresAny': [
      'E3A1'
    ],
    'requiresAnyCount': 1,
    'requiresPurchased': [],
    'requiresPurchasedPerEpoch': null,
    'requiresPurchasedInEitherEpoch': null,
    'tags': [
      'numeric'
    ],
    'effects': [
      {
        'type': 'stat',
        'key': 'secondary_damage_add',
        'value': 0.2
      }
    ]
  },
  {
    'id': 'E3F2',
    'epoch': 3,
    'displayName': 'Орбитальная осведомленность',
    'desc': 'Дальность притяжения +26%',
    'category': 'numeric',
    'slot': 'F2',
    'cost': 6300,
    'goldCost': 0,
    'diamondCost': 0,
    'maxRank': 1,
    'position': [
      25.8,
      -1.3
    ],
    'primaryFamily': '',
    'bridgeEpochs': null,
    'requiresEpoch': 3,
    'requiresAny': [
      'EC3'
    ],
    'requiresAnyCount': 1,
    'requiresPurchased': [],
    'requiresPurchasedPerEpoch': null,
    'requiresPurchasedInEitherEpoch': null,
    'tags': [
      'numeric'
    ],
    'effects': [
      {
        'type': 'stat',
        'key': 'absorb_radius_add',
        'value': 0.26
      }
    ]
  },
  {
    'id': 'E3F3',
    'epoch': 3,
    'displayName': 'Скользящая тяга',
    'desc': 'Максимальная скорость +6%',
    'category': 'numeric',
    'slot': 'F3',
    'cost': 7400,
    'goldCost': 0,
    'diamondCost': 0,
    'maxRank': 1,
    'position': [
      24.8,
      2.4
    ],
    'primaryFamily': '',
    'bridgeEpochs': null,
    'requiresEpoch': 3,
    'requiresAny': [
      'EC3'
    ],
    'requiresAnyCount': 1,
    'requiresPurchased': [],
    'requiresPurchasedPerEpoch': null,
    'requiresPurchasedInEitherEpoch': null,
    'tags': [
      'numeric'
    ],
    'effects': [
      {
        'type': 'stat',
        'key': 'max_speed_add',
        'value': 0.06
      }
    ]
  },
  {
    'id': 'E3F4',
    'epoch': 3,
    'displayName': 'Орбитальные месторождения',
    'desc': 'Прирост звёздной пыли +16%',
    'category': 'numeric',
    'slot': 'F4',
    'cost': 7700,
    'goldCost': 0,
    'diamondCost': 0,
    'maxRank': 1,
    'position': [
      25.8,
      1.3
    ],
    'primaryFamily': '',
    'bridgeEpochs': null,
    'requiresEpoch': 3,
    'requiresAny': [
      'E3F1'
    ],
    'requiresAnyCount': 1,
    'requiresPurchased': [],
    'requiresPurchasedPerEpoch': null,
    'requiresPurchasedInEitherEpoch': null,
    'tags': [
      'numeric'
    ],
    'effects': [
      {
        'type': 'stat',
        'key': 'stardust_gain_add',
        'value': 0.16
      }
    ]
  },
  {
    'id': 'E3A1',
    'epoch': 3,
    'displayName': 'Усиление дуги',
    'desc': 'Урон дуги +22% за ур.',
    'category': 'direct_mechanic',
    'slot': 'A1',
    'cost': 7500,
    'goldCost': 0,
    'diamondCost': 0,
    'maxRank': 2,
    'position': [
      26.8,
      -1.8
    ],
    'primaryFamily': 'em_anomaly',
    'bridgeEpochs': null,
    'requiresEpoch': 3,
    'requiresAny': [
      'E3F2'
    ],
    'requiresAnyCount': 1,
    'requiresPurchased': [
      'E2M1'
    ],
    'requiresPurchasedPerEpoch': null,
    'requiresPurchasedInEitherEpoch': null,
    'tags': [
      'direct_mechanic',
      'em_anomaly'
    ],
    'effects': [
      {
        'type': 'param',
        'family': 'em_anomaly',
        'key': 'arc_damage_add',
        'value': 0.22
      }
    ]
  },
  {
    'id': 'E3B1',
    'epoch': 3,
    'displayName': 'Разветвленный разряд',
    'desc': 'Тела с электромагнитной аномалией: Начальные дуги +1',
    'category': 'direct_mechanic',
    'slot': 'B1',
    'cost': 7600,
    'goldCost': 0,
    'diamondCost': 0,
    'maxRank': 1,
    'position': [
      26.8,
      1.8
    ],
    'primaryFamily': 'em_anomaly',
    'bridgeEpochs': null,
    'requiresEpoch': 3,
    'requiresAny': [
      'E3A1'
    ],
    'requiresAnyCount': 1,
    'requiresPurchased': [],
    'requiresPurchasedPerEpoch': null,
    'requiresPurchasedInEitherEpoch': null,
    'tags': [
      'direct_mechanic',
      'em_anomaly'
    ],
    'effects': [
      {
        'type': 'param',
        'family': 'em_anomaly',
        'key': 'arc_targets_add',
        'value': 1.0
      }
    ]
  },
  {
    'id': 'E3M1',
    'epoch': 3,
    'displayName': 'Золотой сигнал',
    'desc': 'Открывает золотые небесные тела, дающие золото при разрушении; Шанс появления золотых небесных тел: 5%',
    'category': 'direct_mechanic',
    'slot': 'M1',
    'cost': 8200,
    'goldCost': 0,
    'diamondCost': 0,
    'maxRank': 1,
    'position': [
      27.8,
      0.0
    ],
    'primaryFamily': 'gold_diamond',
    'bridgeEpochs': null,
    'requiresEpoch': 3,
    'requiresAny': [
      'E3B1'
    ],
    'requiresAnyCount': 1,
    'requiresPurchased': [],
    'requiresPurchasedPerEpoch': null,
    'requiresPurchasedInEitherEpoch': null,
    'tags': [
      'priority_shift',
      'mechanism_unlock',
      'direct_mechanic',
      'gold_diamond'
    ],
    'effects': [
      {
        'type': 'unlock_affix',
        'id': 'rare_gold'
      }
    ]
  },
  {
    'id': 'E3A2',
    'epoch': 3,
    'displayName': 'Перегрузка терминала',
    'desc': 'Тела с электромагнитной аномалией: Урон последнего скачка дуги +45%',
    'category': 'direct_mechanic',
    'slot': 'A2',
    'cost': 10000,
    'goldCost': 1,
    'diamondCost': 0,
    'maxRank': 1,
    'position': [
      28.7,
      -1.6
    ],
    'primaryFamily': 'em_anomaly',
    'bridgeEpochs': null,
    'requiresEpoch': 3,
    'requiresAny': [
      'E3M1'
    ],
    'requiresAnyCount': 1,
    'requiresPurchased': [],
    'requiresPurchasedPerEpoch': null,
    'requiresPurchasedInEitherEpoch': null,
    'tags': [
      'direct_mechanic',
      'em_anomaly'
    ],
    'effects': [
      {
        'type': 'param',
        'family': 'em_anomaly',
        'key': 'last_hop_damage_add',
        'value': 0.45
      }
    ]
  },
  {
    'id': 'E3B2',
    'epoch': 3,
    'displayName': 'Золотое ядро',
    'desc': 'Прирост золота +50%',
    'category': 'direct_mechanic',
    'slot': 'B2',
    'cost': 9000,
    'goldCost': 0,
    'diamondCost': 0,
    'maxRank': 1,
    'position': [
      28.7,
      1.6
    ],
    'primaryFamily': 'gold_diamond',
    'bridgeEpochs': null,
    'requiresEpoch': 3,
    'requiresAny': [
      'E3M1'
    ],
    'requiresAnyCount': 1,
    'requiresPurchased': [],
    'requiresPurchasedPerEpoch': null,
    'requiresPurchasedInEitherEpoch': null,
    'tags': [
      'direct_mechanic',
      'gold_diamond'
    ],
    'effects': [
      {
        'type': 'param',
        'family': 'gold_diamond',
        'key': 'gold_reward_add',
        'value': 0.5
      }
    ]
  },
  {
    'id': 'E3A3',
    'epoch': 3,
    'displayName': 'Скачок потенциала',
    'desc': 'Урон дуги +33% за ур.',
    'category': 'direct_mechanic',
    'slot': 'A3',
    'cost': 12000,
    'goldCost': 1,
    'diamondCost': 0,
    'maxRank': 2,
    'position': [
      29.6,
      -2.5
    ],
    'primaryFamily': 'em_anomaly',
    'bridgeEpochs': null,
    'requiresEpoch': 3,
    'requiresAny': [
      'E3A2'
    ],
    'requiresAnyCount': 1,
    'requiresPurchased': [],
    'requiresPurchasedPerEpoch': null,
    'requiresPurchasedInEitherEpoch': null,
    'tags': [
      'direct_mechanic',
      'em_anomaly'
    ],
    'effects': [
      {
        'type': 'param',
        'family': 'em_anomaly',
        'key': 'arc_damage_add',
        'value': 0.33
      }
    ]
  },
  {
    'id': 'E3B3',
    'epoch': 3,
    'displayName': 'Электромагнитная очистка',
    'desc': 'Разрушение ионизированного золотого небесного тела с вероятностью 50% приведет к появлению 1 золотого небесного тела рядом с вами.',
    'category': 'direct_mechanic',
    'slot': 'B3',
    'cost': 14000,
    'goldCost': 5,
    'diamondCost': 0,
    'maxRank': 1,
    'position': [
      29.6,
      2.5
    ],
    'primaryFamily': 'em_anomaly',
    'bridgeEpochs': null,
    'requiresEpoch': 3,
    'requiresAny': [
      'E3S1'
    ],
    'requiresAnyCount': 1,
    'requiresPurchased': [
      'E2B2'
    ],
    'requiresPurchasedPerEpoch': null,
    'requiresPurchasedInEitherEpoch': null,
    'tags': [
      'direct_mechanic',
      'em_anomaly'
    ],
    'effects': [
      {
        'type': 'param',
        'family': 'em_anomaly',
        'key': 'ionized_gold_spawns_gold',
        'value': 0.5
      }
    ]
  },
  {
    'id': 'E3S1',
    'epoch': 3,
    'displayName': 'Металлический проводник',
    'desc': 'Дополнительные скачки дуги после попадания в золото +1 за ранг',
    'category': 'synergy',
    'slot': 'S1',
    'cost': 10000,
    'goldCost': 4,
    'diamondCost': 0,
    'maxRank': 2,
    'position': [
      30.5,
      -1.3
    ],
    'primaryFamily': '',
    'bridgeEpochs': null,
    'requiresEpoch': 3,
    'requiresAny': [
      'E3M1'
    ],
    'requiresAnyCount': 1,
    'requiresPurchased': [],
    'requiresPurchasedPerEpoch': null,
    'requiresPurchasedInEitherEpoch': null,
    'tags': [
      'synergy'
    ],
    'effects': [
      {
        'type': 'param',
        'family': 'em_anomaly',
        'key': 'gold_conduct_hop_add',
        'value': 1.0
      }
    ]
  },
  {
    'id': 'E3S2',
    'epoch': 3,
    'displayName': 'Золотой поток пыли',
    'desc': 'Потоки материи могут порождать золотые небесные тела.',
    'category': 'synergy',
    'slot': 'S2',
    'cost': 10000,
    'goldCost': 3,
    'diamondCost': 0,
    'maxRank': 1,
    'position': [
      30.5,
      1.3
    ],
    'primaryFamily': '',
    'bridgeEpochs': null,
    'requiresEpoch': 3,
    'requiresAny': [
      'E3M1'
    ],
    'requiresAnyCount': 1,
    'requiresPurchased': [
      'E0M1'
    ],
    'requiresPurchasedPerEpoch': null,
    'requiresPurchasedInEitherEpoch': null,
    'tags': [
      'synergy'
    ],
    'effects': [
      {
        'type': 'param',
        'family': 'gold_diamond',
        'key': 'stream_gold_enabled',
        'value': 1.0
      }
    ]
  },
  {
    'id': 'E3K1',
    'epoch': 3,
    'displayName': 'Индуцированный заряд',
    'desc': 'При разрушении золотого тела выпускается волна зарядки радиусом 250; затронутые тела с вероятностью 30% получают электромагнитную аномалию, не более 1 тела на волну',
    'category': 'big_node',
    'slot': 'K1',
    'cost': 10000,
    'goldCost': 4,
    'diamondCost': 0,
    'maxRank': 1,
    'position': [
      31.2,
      0.0
    ],
    'primaryFamily': '',
    'bridgeEpochs': null,
    'requiresEpoch': 3,
    'requiresAny': [
      'E3M1'
    ],
    'requiresAnyCount': 1,
    'requiresPurchased': [],
    'requiresPurchasedPerEpoch': null,
    'requiresPurchasedInEitherEpoch': null,
    'tags': [
      'big_node'
    ],
    'effects': [
      {
        'type': 'param',
        'family': 'gold_diamond',
        'key': 'induction_charge_chance',
        'value': 0.3
      },
      {
        'type': 'param',
        'family': 'gold_diamond',
        'key': 'induction_wave_radius',
        'value': 250.0
      },
      {
        'type': 'param',
        'family': 'gold_diamond',
        'key': 'induction_charge_cap',
        'value': 1.0
      }
    ]
  },
  {
    'id': 'E3K2',
    'epoch': 3,
    'displayName': 'Индуктивная связь',
    'desc': 'Шанс индуцированного заряда +20% за ранг',
    'category': 'direct_mechanic',
    'slot': 'A3',
    'cost': 11000,
    'goldCost': 13,
    'diamondCost': 0,
    'maxRank': 2,
    'position': [
      32.2,
      0.0
    ],
    'primaryFamily': 'gold_diamond',
    'bridgeEpochs': null,
    'requiresEpoch': 3,
    'requiresAny': [
      'E3K1'
    ],
    'requiresAnyCount': 1,
    'requiresPurchased': [],
    'requiresPurchasedPerEpoch': null,
    'requiresPurchasedInEitherEpoch': null,
    'tags': [
      'direct_mechanic',
      'gold_diamond'
    ],
    'effects': [
      {
        'type': 'param',
        'family': 'gold_diamond',
        'key': 'induction_charge_chance',
        'value': 0.2
      }
    ]
  },
  {
    'id': 'E3K3',
    'epoch': 3,
    'displayName': 'Диффузия индукции',
    'desc': 'Радиус индуцированного заряда +20% за ранг',
    'category': 'direct_mechanic',
    'slot': 'A3',
    'cost': 14000,
    'goldCost': 13,
    'diamondCost': 0,
    'maxRank': 2,
    'position': [
      31.2,
      1.1
    ],
    'primaryFamily': 'gold_diamond',
    'bridgeEpochs': null,
    'requiresEpoch': 3,
    'requiresAny': [
      'E3K1'
    ],
    'requiresAnyCount': 1,
    'requiresPurchased': [],
    'requiresPurchasedPerEpoch': null,
    'requiresPurchasedInEitherEpoch': null,
    'tags': [
      'direct_mechanic',
      'gold_diamond'
    ],
    'effects': [
      {
        'type': 'param',
        'family': 'gold_diamond',
        'key': 'induction_wave_radius_add',
        'value': 0.2
      }
    ]
  },
  {
    'id': 'E3D1',
    'epoch': 3,
    'displayName': 'Сбор импульсов',
    'desc': 'Сила удара +21',
    'category': 'numeric',
    'slot': 'D1',
    'cost': 6300,
    'goldCost': 0,
    'diamondCost': 0,
    'maxRank': 1,
    'position': [
      25.8,
      4.4
    ],
    'primaryFamily': '',
    'bridgeEpochs': null,
    'requiresEpoch': 3,
    'requiresAny': [
      'EC3'
    ],
    'requiresAnyCount': 1,
    'requiresPurchased': [],
    'requiresPurchasedPerEpoch': null,
    'requiresPurchasedInEitherEpoch': null,
    'tags': [
      'numeric'
    ],
    'effects': [
      {
        'type': 'stat',
        'key': 'impact_power_add',
        'value': 21.0
      }
    ]
  },
  {
    'id': 'E3V0',
    'epoch': 3,
    'displayName': 'Расширение масштаба',
    'desc': 'Размер небесного тела врага +1; разрушение даёт больше ресурсов и массы',
    'category': 'direct_mechanic',
    'slot': 'V0',
    'cost': 7500,
    'goldCost': 0,
    'diamondCost': 0,
    'maxRank': 1,
    'position': [
      28.8,
      0.0
    ],
    'primaryFamily': '',
    'bridgeEpochs': null,
    'requiresEpoch': 3,
    'requiresAny': [
      'E3D1'
    ],
    'requiresAnyCount': 1,
    'requiresPurchased': [],
    'requiresPurchasedPerEpoch': null,
    'requiresPurchasedInEitherEpoch': null,
    'tags': [
      'direct_mechanic'
    ],
    'effects': [
      {
        'type': 'stat',
        'key': 'size_cap_add',
        'value': 1.0
      }
    ]
  },
  {
    'id': 'E4F1',
    'epoch': 4,
    'displayName': 'Тектоническое сжатие',
    'desc': 'Урон без столкновений +22%',
    'category': 'numeric',
    'slot': 'F1',
    'cost': 16000,
    'goldCost': 0,
    'diamondCost': 0,
    'maxRank': 1,
    'position': [
      32.8,
      -2.4
    ],
    'primaryFamily': '',
    'bridgeEpochs': null,
    'requiresEpoch': 4,
    'requiresAny': [
      'E4M1'
    ],
    'requiresAnyCount': 1,
    'requiresPurchased': [],
    'requiresPurchasedPerEpoch': null,
    'requiresPurchasedInEitherEpoch': null,
    'tags': [
      'numeric'
    ],
    'effects': [
      {
        'type': 'stat',
        'key': 'secondary_damage_add',
        'value': 0.22
      }
    ]
  },
  {
    'id': 'E4F2',
    'epoch': 4,
    'displayName': 'Гравитационный градиент',
    'desc': 'Сила гравитации +9%; Дальность притяжения +35%',
    'category': 'numeric',
    'slot': 'F2',
    'cost': 18000,
    'goldCost': 0,
    'diamondCost': 0,
    'maxRank': 1,
    'position': [
      33.8,
      -1.3
    ],
    'primaryFamily': '',
    'bridgeEpochs': null,
    'requiresEpoch': 4,
    'requiresAny': [
      'E4M1'
    ],
    'requiresAnyCount': 1,
    'requiresPurchased': [],
    'requiresPurchasedPerEpoch': null,
    'requiresPurchasedInEitherEpoch': null,
    'tags': [
      'numeric'
    ],
    'effects': [
      {
        'type': 'stat',
        'key': 'pull_strength_add',
        'value': 0.09
      },
      {
        'type': 'stat',
        'key': 'absorb_radius_add',
        'value': 0.35
      }
    ]
  },
  {
    'id': 'E4F3',
    'epoch': 4,
    'displayName': 'Орбитальная коррекция',
    'desc': 'Максимальная скорость +8%; Отзывчивость поворота +10%',
    'category': 'numeric',
    'slot': 'F3',
    'cost': 6500,
    'goldCost': 0,
    'diamondCost': 0,
    'maxRank': 1,
    'position': [
      32.8,
      2.4
    ],
    'primaryFamily': '',
    'bridgeEpochs': null,
    'requiresEpoch': 4,
    'requiresAny': [
      'EC4'
    ],
    'requiresAnyCount': 1,
    'requiresPurchased': [],
    'requiresPurchasedPerEpoch': null,
    'requiresPurchasedInEitherEpoch': null,
    'tags': [
      'numeric'
    ],
    'effects': [
      {
        'type': 'stat',
        'key': 'max_speed_add',
        'value': 0.08
      },
      {
        'type': 'stat',
        'key': 'turn_response_add',
        'value': 0.1
      }
    ]
  },
  {
    'id': 'E4F4',
    'epoch': 4,
    'displayName': 'Плотная область',
    'desc': 'Максимум небесных тел +5%; Прирост звёздной пыли +10%',
    'category': 'numeric',
    'slot': 'F4',
    'cost': 30000,
    'goldCost': 0,
    'diamondCost': 0,
    'maxRank': 1,
    'position': [
      33.8,
      1.3
    ],
    'primaryFamily': '',
    'bridgeEpochs': null,
    'requiresEpoch': 4,
    'requiresAny': [
      'E4F1'
    ],
    'requiresAnyCount': 1,
    'requiresPurchased': [],
    'requiresPurchasedPerEpoch': null,
    'requiresPurchasedInEitherEpoch': null,
    'tags': [
      'numeric'
    ],
    'effects': [
      {
        'type': 'stat',
        'key': 'target_cap_add',
        'value': 0.05
      },
      {
        'type': 'stat',
        'key': 'stardust_gain_add',
        'value': 0.1
      }
    ]
  },
  {
    'id': 'E4A1',
    'epoch': 4,
    'displayName': 'Сжатые пласты',
    'desc': 'Урон без столкновений +28%',
    'category': 'direct_mechanic',
    'slot': 'A1',
    'cost': 31000,
    'goldCost': 0,
    'diamondCost': 0,
    'maxRank': 1,
    'position': [
      34.8,
      -1.8
    ],
    'primaryFamily': '',
    'bridgeEpochs': null,
    'requiresEpoch': 4,
    'requiresAny': [
      'E4F1'
    ],
    'requiresAnyCount': 1,
    'requiresPurchased': [],
    'requiresPurchasedPerEpoch': null,
    'requiresPurchasedInEitherEpoch': null,
    'tags': [
      'direct_mechanic'
    ],
    'effects': [
      {
        'type': 'stat',
        'key': 'secondary_damage_add',
        'value': 0.28
      }
    ]
  },
  {
    'id': 'E4B1',
    'epoch': 4,
    'displayName': 'Ионизационный фокус',
    'desc': 'Урон дуги +35%; Урон, получаемый ионизированными небесными телами +25%',
    'category': 'direct_mechanic',
    'slot': 'B1',
    'cost': 40000,
    'goldCost': 0,
    'diamondCost': 0,
    'maxRank': 1,
    'position': [
      34.8,
      1.8
    ],
    'primaryFamily': 'em_anomaly',
    'bridgeEpochs': null,
    'requiresEpoch': 4,
    'requiresAny': [
      'E4F4'
    ],
    'requiresAnyCount': 1,
    'requiresPurchased': [
      'E2B2'
    ],
    'requiresPurchasedPerEpoch': null,
    'requiresPurchasedInEitherEpoch': null,
    'tags': [
      'direct_mechanic',
      'em_anomaly'
    ],
    'effects': [
      {
        'type': 'param',
        'family': 'em_anomaly',
        'key': 'arc_damage_add',
        'value': 0.35
      },
      {
        'type': 'param',
        'family': 'em_anomaly',
        'key': 'ionize_taken_add',
        'value': 0.25
      }
    ]
  },
  {
    'id': 'E4M1',
    'epoch': 4,
    'displayName': 'Гравитационное излучение',
    'desc': 'Открывает тела с гравитационной аномалией; их разрушение выпускает 1 расширяющуюся гравитационную волну, которая наносит затронутым телам 25 базового урона',
    'category': 'direct_mechanic',
    'slot': 'M1',
    'cost': 15000,
    'goldCost': 0,
    'diamondCost': 0,
    'maxRank': 1,
    'position': [
      35.8,
      0.0
    ],
    'primaryFamily': 'gravity_anomaly',
    'bridgeEpochs': null,
    'requiresEpoch': 4,
    'requiresAny': [
      'EC4'
    ],
    'requiresAnyCount': 1,
    'requiresPurchased': [],
    'requiresPurchasedPerEpoch': null,
    'requiresPurchasedInEitherEpoch': null,
    'tags': [
      'priority_shift',
      'mechanism_unlock',
      'direct_mechanic',
      'gravity_anomaly'
    ],
    'effects': [
      {
        'type': 'unlock_event',
        'id': 'gravity_anomaly'
      }
    ]
  },
  {
    'id': 'E4A2',
    'epoch': 4,
    'displayName': 'Широкий волновой фронт',
    'desc': 'Радиус гравитационной волны +16%; Урон гравитационной волны +33%',
    'category': 'direct_mechanic',
    'slot': 'A2',
    'cost': 23000,
    'goldCost': 0,
    'diamondCost': 0,
    'maxRank': 1,
    'position': [
      36.7,
      -1.6
    ],
    'primaryFamily': 'gravity_anomaly',
    'bridgeEpochs': null,
    'requiresEpoch': 4,
    'requiresAny': [
      'E4M1'
    ],
    'requiresAnyCount': 1,
    'requiresPurchased': [],
    'requiresPurchasedPerEpoch': null,
    'requiresPurchasedInEitherEpoch': null,
    'tags': [
      'direct_mechanic',
      'gravity_anomaly'
    ],
    'effects': [
      {
        'type': 'param',
        'family': 'gravity_anomaly',
        'key': 'radius_add',
        'value': 0.16
      },
      {
        'type': 'param',
        'family': 'gravity_anomaly',
        'key': 'pulse_damage_add',
        'value': 0.33
      }
    ]
  },
  {
    'id': 'E4B2',
    'epoch': 4,
    'displayName': 'Продвижение волнового фронта',
    'desc': 'Радиус гравитационной волны +31% за ранг',
    'category': 'direct_mechanic',
    'slot': 'B2',
    'cost': 25000,
    'goldCost': 0,
    'diamondCost': 0,
    'maxRank': 2,
    'position': [
      36.7,
      1.6
    ],
    'primaryFamily': 'gravity_anomaly',
    'bridgeEpochs': null,
    'requiresEpoch': 4,
    'requiresAny': [
      'E4M1'
    ],
    'requiresAnyCount': 1,
    'requiresPurchased': [],
    'requiresPurchasedPerEpoch': null,
    'requiresPurchasedInEitherEpoch': null,
    'tags': [
      'direct_mechanic',
      'gravity_anomaly'
    ],
    'effects': [
      {
        'type': 'param',
        'family': 'gravity_anomaly',
        'key': 'radius_add',
        'value': 0.31
      }
    ]
  },
  {
    'id': 'E4A3',
    'epoch': 4,
    'displayName': 'Расширение волнового фронта',
    'desc': 'Радиус гравитационной волны +21%',
    'category': 'direct_mechanic',
    'slot': 'A3',
    'cost': 39000,
    'goldCost': 0,
    'diamondCost': 0,
    'maxRank': 1,
    'position': [
      37.6,
      -2.5
    ],
    'primaryFamily': 'gravity_anomaly',
    'bridgeEpochs': null,
    'requiresEpoch': 4,
    'requiresAny': [
      'E4A2'
    ],
    'requiresAnyCount': 1,
    'requiresPurchased': [],
    'requiresPurchasedPerEpoch': null,
    'requiresPurchasedInEitherEpoch': null,
    'tags': [
      'direct_mechanic',
      'gravity_anomaly'
    ],
    'effects': [
      {
        'type': 'param',
        'family': 'gravity_anomaly',
        'key': 'radius_add',
        'value': 0.21
      }
    ]
  },
  {
    'id': 'E4B3',
    'epoch': 4,
    'displayName': 'Критическое сжатие',
    'desc': 'Урон гравитационной волны +23% за уровень, если в радиусе гравитационной волны находится хотя бы 6 тел.',
    'category': 'direct_mechanic',
    'slot': 'B3',
    'cost': 39500,
    'goldCost': 0,
    'diamondCost': 0,
    'maxRank': 2,
    'position': [
      37.6,
      2.5
    ],
    'primaryFamily': 'gravity_anomaly',
    'bridgeEpochs': null,
    'requiresEpoch': 4,
    'requiresAny': [
      'E4B2'
    ],
    'requiresAnyCount': 1,
    'requiresPurchased': [],
    'requiresPurchasedPerEpoch': null,
    'requiresPurchasedInEitherEpoch': null,
    'tags': [
      'direct_mechanic',
      'gravity_anomaly'
    ],
    'effects': [
      {
        'type': 'param',
        'family': 'gravity_anomaly',
        'key': 'crowd6_damage_add',
        'value': 0.23
      }
    ]
  },
  {
    'id': 'E4S1',
    'epoch': 4,
    'displayName': 'Суперпозиция волновых полей',
    'desc': 'Урон гравитационной волны +3% за уровень за каждое тело в радиусе гравитационной волны, не более 10 тел.',
    'category': 'synergy',
    'slot': 'S1',
    'cost': 45000,
    'goldCost': 150,
    'diamondCost': 0,
    'maxRank': 2,
    'position': [
      38.5,
      -1.3
    ],
    'primaryFamily': '',
    'bridgeEpochs': null,
    'requiresEpoch': 4,
    'requiresAny': [
      'E4A3'
    ],
    'requiresAnyCount': 1,
    'requiresPurchased': [],
    'requiresPurchasedPerEpoch': null,
    'requiresPurchasedInEitherEpoch': null,
    'tags': [
      'synergy'
    ],
    'effects': [
      {
        'type': 'param',
        'family': 'gravity_anomaly',
        'key': 'per_body_damage_add',
        'value': 0.03
      }
    ]
  },
  {
    'id': 'E4S2',
    'epoch': 4,
    'displayName': 'Центральная фокусировка',
    'desc': 'Урон в центре гравитационной волны +40%; бонус линейно уменьшается с расстоянием до 0% на краю.',
    'category': 'synergy',
    'slot': 'S2',
    'cost': 48000,
    'goldCost': 0,
    'diamondCost': 0,
    'maxRank': 1,
    'position': [
      38.5,
      1.3
    ],
    'primaryFamily': '',
    'bridgeEpochs': null,
    'requiresEpoch': 4,
    'requiresAny': [
      'E4B3'
    ],
    'requiresAnyCount': 1,
    'requiresPurchased': [],
    'requiresPurchasedPerEpoch': null,
    'requiresPurchasedInEitherEpoch': null,
    'tags': [
      'synergy'
    ],
    'effects': [
      {
        'type': 'param',
        'family': 'gravity_anomaly',
        'key': 'center_damage_add',
        'value': 0.4
      }
    ]
  },
  {
    'id': 'E4K1',
    'epoch': 4,
    'displayName': 'Возвращение Пуанкаре',
    'desc': 'При разрушении тела с гравитационной аномалией с вероятностью 10% появляется ещё 1 такое тело',
    'category': 'big_node',
    'slot': 'K1',
    'cost': 68000,
    'goldCost': 300,
    'diamondCost': 0,
    'maxRank': 1,
    'position': [
      39.2,
      0.0
    ],
    'primaryFamily': '',
    'bridgeEpochs': null,
    'requiresEpoch': 4,
    'requiresAny': [
      'E4S2'
    ],
    'requiresAnyCount': 1,
    'requiresPurchased': [],
    'requiresPurchasedPerEpoch': null,
    'requiresPurchasedInEitherEpoch': null,
    'tags': [
      'big_node'
    ],
    'effects': [
      {
        'type': 'param',
        'family': 'gravity_anomaly',
        'key': 'k_grav_recharge',
        'value': 0.1
      }
    ]
  },
  {
    'id': 'E4D1',
    'epoch': 4,
    'displayName': 'Сбор импульсов',
    'desc': 'Сила удара +85',
    'category': 'numeric',
    'slot': 'D1',
    'cost': 7000,
    'goldCost': 0,
    'diamondCost': 0,
    'maxRank': 1,
    'position': [
      34.4,
      4.4
    ],
    'primaryFamily': '',
    'bridgeEpochs': null,
    'requiresEpoch': 4,
    'requiresAny': [
      'EC4'
    ],
    'requiresAnyCount': 1,
    'requiresPurchased': [],
    'requiresPurchasedPerEpoch': null,
    'requiresPurchasedInEitherEpoch': null,
    'tags': [
      'numeric'
    ],
    'effects': [
      {
        'type': 'stat',
        'key': 'impact_power_add',
        'value': 85.0
      }
    ]
  },
  {
    'id': 'E4D2',
    'epoch': 4,
    'displayName': 'Связь импульсов',
    'desc': 'Сила удара +85',
    'category': 'numeric',
    'slot': 'D2',
    'cost': 32000,
    'goldCost': 0,
    'diamondCost': 0,
    'maxRank': 1,
    'position': [
      36.8,
      4.4
    ],
    'primaryFamily': '',
    'bridgeEpochs': null,
    'requiresEpoch': 4,
    'requiresAny': [
      'E4V0'
    ],
    'requiresAnyCount': 1,
    'requiresPurchased': [],
    'requiresPurchasedPerEpoch': null,
    'requiresPurchasedInEitherEpoch': null,
    'tags': [
      'numeric'
    ],
    'effects': [
      {
        'type': 'stat',
        'key': 'impact_power_add',
        'value': 85.0
      }
    ]
  },
  {
    'id': 'E4D3',
    'epoch': 4,
    'displayName': 'Импульсный прорыв',
    'desc': 'Сила удара +85',
    'category': 'numeric',
    'slot': 'D3',
    'cost': 58000,
    'goldCost': 210,
    'diamondCost': 0,
    'maxRank': 1,
    'position': [
      39.2,
      4.4
    ],
    'primaryFamily': '',
    'bridgeEpochs': null,
    'requiresEpoch': 4,
    'requiresAny': [
      'E4V1'
    ],
    'requiresAnyCount': 1,
    'requiresPurchased': [],
    'requiresPurchasedPerEpoch': null,
    'requiresPurchasedInEitherEpoch': null,
    'tags': [
      'numeric'
    ],
    'effects': [
      {
        'type': 'stat',
        'key': 'impact_power_add',
        'value': 85.0
      }
    ]
  },
  {
    'id': 'E4V0',
    'epoch': 4,
    'displayName': 'Расширение масштаба',
    'desc': 'Размер небесного тела врага +1; разрушение даёт больше ресурсов и массы',
    'category': 'direct_mechanic',
    'slot': 'V0',
    'cost': 17000,
    'goldCost': 0,
    'diamondCost': 0,
    'maxRank': 1,
    'position': [
      35.6,
      0.0
    ],
    'primaryFamily': '',
    'bridgeEpochs': null,
    'requiresEpoch': 4,
    'requiresAny': [
      'E4D1'
    ],
    'requiresAnyCount': 1,
    'requiresPurchased': [],
    'requiresPurchasedPerEpoch': null,
    'requiresPurchasedInEitherEpoch': null,
    'tags': [
      'direct_mechanic'
    ],
    'effects': [
      {
        'type': 'stat',
        'key': 'size_cap_add',
        'value': 1.0
      }
    ]
  },
  {
    'id': 'E4V1',
    'epoch': 4,
    'displayName': 'Скачок масштаба',
    'desc': 'Размер небесного тела врага +1; разрушение даёт больше ресурсов и массы',
    'category': 'direct_mechanic',
    'slot': 'V1',
    'cost': 48000,
    'goldCost': 0,
    'diamondCost': 0,
    'maxRank': 1,
    'position': [
      38.0,
      0.0
    ],
    'primaryFamily': '',
    'bridgeEpochs': null,
    'requiresEpoch': 4,
    'requiresAny': [
      'E4D2'
    ],
    'requiresAnyCount': 1,
    'requiresPurchased': [],
    'requiresPurchasedPerEpoch': null,
    'requiresPurchasedInEitherEpoch': null,
    'tags': [
      'direct_mechanic'
    ],
    'effects': [
      {
        'type': 'stat',
        'key': 'size_cap_add',
        'value': 1.0
      }
    ]
  },
  {
    'id': 'E4W1',
    'epoch': 4,
    'displayName': 'Критическое напряжение',
    'desc': 'Шанс критического удара +5%',
    'category': 'numeric',
    'slot': 'W1',
    'cost': 30000,
    'goldCost': 0,
    'diamondCost': 0,
    'maxRank': 1,
    'position': [
      36.0,
      -3.8
    ],
    'primaryFamily': '',
    'bridgeEpochs': null,
    'requiresEpoch': 4,
    'requiresAny': [
      'EC4'
    ],
    'requiresAnyCount': 1,
    'requiresPurchased': [],
    'requiresPurchasedPerEpoch': null,
    'requiresPurchasedInEitherEpoch': null,
    'tags': [
      'numeric'
    ],
    'effects': [
      {
        'type': 'stat',
        'key': 'crit_chance_add',
        'value': 0.05
      }
    ]
  },
  {
    'id': 'E5F1',
    'epoch': 5,
    'displayName': 'Внутреннее ядро планеты',
    'desc': 'Урон без столкновений +24%',
    'category': 'numeric',
    'slot': 'F1',
    'cost': 26000,
    'goldCost': 0,
    'diamondCost': 0,
    'maxRank': 1,
    'position': [
      40.8,
      -2.4
    ],
    'primaryFamily': '',
    'bridgeEpochs': null,
    'requiresEpoch': 5,
    'requiresAny': [
      'E4M1'
    ],
    'requiresAnyCount': 1,
    'requiresPurchased': [],
    'requiresPurchasedPerEpoch': null,
    'requiresPurchasedInEitherEpoch': null,
    'tags': [
      'numeric'
    ],
    'effects': [
      {
        'type': 'stat',
        'key': 'secondary_damage_add',
        'value': 0.24
      }
    ]
  },
  {
    'id': 'E5F2',
    'epoch': 5,
    'displayName': 'Захват атмосферы',
    'desc': 'Дальность притяжения +46%; Сила гравитации +14%',
    'category': 'numeric',
    'slot': 'F2',
    'cost': 33000,
    'goldCost': 0,
    'diamondCost': 0,
    'maxRank': 1,
    'position': [
      41.8,
      -1.3
    ],
    'primaryFamily': '',
    'bridgeEpochs': null,
    'requiresEpoch': 5,
    'requiresAny': [
      'EC5'
    ],
    'requiresAnyCount': 1,
    'requiresPurchased': [],
    'requiresPurchasedPerEpoch': null,
    'requiresPurchasedInEitherEpoch': null,
    'tags': [
      'numeric'
    ],
    'effects': [
      {
        'type': 'stat',
        'key': 'absorb_radius_add',
        'value': 0.46
      },
      {
        'type': 'stat',
        'key': 'pull_strength_add',
        'value': 0.14
      }
    ]
  },
  {
    'id': 'E5F3',
    'epoch': 5,
    'displayName': 'Гравитационная помощь',
    'desc': 'Максимальная скорость +8%; Уменьшение замедления при столкновении +8%',
    'category': 'numeric',
    'slot': 'F3',
    'cost': 78000,
    'goldCost': 0,
    'diamondCost': 0,
    'maxRank': 1,
    'position': [
      40.8,
      2.4
    ],
    'primaryFamily': '',
    'bridgeEpochs': null,
    'requiresEpoch': 5,
    'requiresAny': [
      'E5F1'
    ],
    'requiresAnyCount': 1,
    'requiresPurchased': [],
    'requiresPurchasedPerEpoch': null,
    'requiresPurchasedInEitherEpoch': null,
    'tags': [
      'numeric'
    ],
    'effects': [
      {
        'type': 'stat',
        'key': 'max_speed_add',
        'value': 0.08
      },
      {
        'type': 'stat',
        'key': 'speed_retention_add',
        'value': 0.08
      }
    ]
  },
  {
    'id': 'E5F4',
    'epoch': 5,
    'displayName': 'Обогащение мантии',
    'desc': 'Прирост звёздной пыли +18%',
    'category': 'numeric',
    'slot': 'F4',
    'cost': 50000,
    'goldCost': 0,
    'diamondCost': 0,
    'maxRank': 1,
    'position': [
      41.8,
      1.3
    ],
    'primaryFamily': '',
    'bridgeEpochs': null,
    'requiresEpoch': 5,
    'requiresAny': [
      'EC5'
    ],
    'requiresAnyCount': 1,
    'requiresPurchased': [],
    'requiresPurchasedPerEpoch': null,
    'requiresPurchasedInEitherEpoch': null,
    'tags': [
      'numeric'
    ],
    'effects': [
      {
        'type': 'stat',
        'key': 'stardust_gain_add',
        'value': 0.18
      }
    ]
  },
  {
    'id': 'E5A1',
    'epoch': 5,
    'displayName': 'Гравитационное давление',
    'desc': 'Урон гравитационной волны +28%',
    'category': 'direct_mechanic',
    'slot': 'A1',
    'cost': 78000,
    'goldCost': 0,
    'diamondCost': 0,
    'maxRank': 1,
    'position': [
      42.8,
      -1.8
    ],
    'primaryFamily': 'gravity_anomaly',
    'bridgeEpochs': null,
    'requiresEpoch': 5,
    'requiresAny': [
      'E5F1'
    ],
    'requiresAnyCount': 1,
    'requiresPurchased': [],
    'requiresPurchasedPerEpoch': null,
    'requiresPurchasedInEitherEpoch': null,
    'tags': [
      'direct_mechanic',
      'gravity_anomaly'
    ],
    'effects': [
      {
        'type': 'param',
        'family': 'gravity_anomaly',
        'key': 'pulse_damage_add',
        'value': 0.28
      }
    ]
  },
  {
    'id': 'E5B1',
    'epoch': 5,
    'displayName': 'Гравитационный сдвиг',
    'desc': 'Урон гравитационной волны +19%',
    'category': 'direct_mechanic',
    'slot': 'B1',
    'cost': 98000,
    'goldCost': 0,
    'diamondCost': 0,
    'maxRank': 1,
    'position': [
      42.8,
      1.8
    ],
    'primaryFamily': 'gravity_anomaly',
    'bridgeEpochs': null,
    'requiresEpoch': 5,
    'requiresAny': [
      'E5F3'
    ],
    'requiresAnyCount': 1,
    'requiresPurchased': [],
    'requiresPurchasedPerEpoch': null,
    'requiresPurchasedInEitherEpoch': null,
    'tags': [
      'direct_mechanic',
      'gravity_anomaly'
    ],
    'effects': [
      {
        'type': 'param',
        'family': 'gravity_anomaly',
        'key': 'pulse_damage_add',
        'value': 0.19
      }
    ]
  },
  {
    'id': 'E5M1',
    'epoch': 5,
    'displayName': 'Законы Кеплера',
    'desc': 'Открывает орбитальные системы из планеты и её спутников; разрушение орбитальной системы позволяет захватить спутники и получить орбитальное усиление',
    'category': 'direct_mechanic',
    'slot': 'M1',
    'cost': 150000,
    'goldCost': 0,
    'diamondCost': 0,
    'maxRank': 1,
    'position': [
      43.8,
      -1.2
    ],
    'primaryFamily': 'capture',
    'bridgeEpochs': null,
    'requiresEpoch': 5,
    'requiresAny': [
      'E5B1'
    ],
    'requiresAnyCount': 1,
    'requiresPurchased': [],
    'requiresPurchasedPerEpoch': null,
    'requiresPurchasedInEitherEpoch': null,
    'tags': [
      'priority_shift',
      'mechanism_unlock',
      'direct_mechanic',
      'capture'
    ],
    'effects': [
      {
        'type': 'unlock_affix',
        'id': 'captured'
      }
    ]
  },
  {
    'id': 'E5M2',
    'epoch': 5,
    'displayName': 'Обогащение тяжёлыми элементами',
    'desc': 'Прирост золота +25%',
    'category': 'direct_mechanic',
    'slot': 'M1',
    'cost': 150000,
    'goldCost': 0,
    'diamondCost': 0,
    'maxRank': 1,
    'position': [
      43.8,
      1.2
    ],
    'primaryFamily': 'gold_diamond',
    'bridgeEpochs': null,
    'requiresEpoch': 5,
    'requiresAny': [
      'E5B1'
    ],
    'requiresAnyCount': 1,
    'requiresPurchased': [
      'E3M1'
    ],
    'requiresPurchasedPerEpoch': null,
    'requiresPurchasedInEitherEpoch': null,
    'tags': [
      'priority_shift',
      'direct_mechanic',
      'gold_diamond'
    ],
    'effects': [
      {
        'type': 'param',
        'family': 'gold_diamond',
        'key': 'gold_reward_add',
        'value': 0.25
      }
    ]
  },
  {
    'id': 'E5A2',
    'epoch': 5,
    'displayName': 'Расширенные орбиты',
    'desc': 'Максимум орбитальных систем +2',
    'category': 'direct_mechanic',
    'slot': 'A2',
    'cost': 150000,
    'goldCost': 0,
    'diamondCost': 0,
    'maxRank': 1,
    'position': [
      44.7,
      -1.6
    ],
    'primaryFamily': 'capture',
    'bridgeEpochs': null,
    'requiresEpoch': 5,
    'requiresAny': [
      'E5M1'
    ],
    'requiresAnyCount': 1,
    'requiresPurchased': [],
    'requiresPurchasedPerEpoch': null,
    'requiresPurchasedInEitherEpoch': null,
    'tags': [
      'direct_mechanic',
      'capture'
    ],
    'effects': [
      {
        'type': 'param',
        'family': 'capture',
        'key': 'host_count_add',
        'value': 2.0
      }
    ]
  },
  {
    'id': 'E5B2',
    'epoch': 5,
    'displayName': 'Рост золотого ядра',
    'desc': 'Выход массы золотого небесного тела +80%',
    'category': 'direct_mechanic',
    'slot': 'B2',
    'cost': 150000,
    'goldCost': 600,
    'diamondCost': 0,
    'maxRank': 1,
    'position': [
      44.7,
      1.6
    ],
    'primaryFamily': 'gold_diamond',
    'bridgeEpochs': null,
    'requiresEpoch': 5,
    'requiresAny': [
      'E5M2'
    ],
    'requiresAnyCount': 1,
    'requiresPurchased': [],
    'requiresPurchasedPerEpoch': null,
    'requiresPurchasedInEitherEpoch': null,
    'tags': [
      'direct_mechanic',
      'gold_diamond'
    ],
    'effects': [
      {
        'type': 'param',
        'family': 'gold_diamond',
        'key': 'gold_mass_add',
        'value': 0.8
      }
    ]
  },
  {
    'id': 'E5A3',
    'epoch': 5,
    'displayName': 'Орбитальная перегрузка',
    'desc': 'Максимум зарядов орбитального усиления +1',
    'category': 'direct_mechanic',
    'slot': 'A3',
    'cost': 230000,
    'goldCost': 0,
    'diamondCost': 0,
    'maxRank': 1,
    'position': [
      45.6,
      -2.5
    ],
    'primaryFamily': 'capture',
    'bridgeEpochs': null,
    'requiresEpoch': 5,
    'requiresAny': [
      'E5A2'
    ],
    'requiresAnyCount': 1,
    'requiresPurchased': [],
    'requiresPurchasedPerEpoch': null,
    'requiresPurchasedInEitherEpoch': null,
    'tags': [
      'direct_mechanic',
      'capture'
    ],
    'effects': [
      {
        'type': 'param',
        'family': 'capture',
        'key': 'capture_buff_cap_add',
        'value': 1.0
      }
    ]
  },
  {
    'id': 'E5B3',
    'epoch': 5,
    'displayName': 'Орбитальная связь',
    'desc': 'Бонус усиления захвата за уровень +32%',
    'category': 'direct_mechanic',
    'slot': 'B3',
    'cost': 150000,
    'goldCost': 0,
    'diamondCost': 0,
    'maxRank': 2,
    'position': [
      45.6,
      2.5
    ],
    'primaryFamily': 'capture',
    'bridgeEpochs': null,
    'requiresEpoch': 5,
    'requiresAny': [
      'E5M1'
    ],
    'requiresAnyCount': 1,
    'requiresPurchased': [],
    'requiresPurchasedPerEpoch': null,
    'requiresPurchasedInEitherEpoch': null,
    'tags': [
      'direct_mechanic',
      'capture'
    ],
    'effects': [
      {
        'type': 'param',
        'family': 'capture',
        'key': 'capture_buff_potency_add',
        'value': 0.32
      }
    ]
  },
  {
    'id': 'E5S1',
    'epoch': 5,
    'displayName': 'Приливное освобождение',
    'desc': 'Разрушение орбитальной системы гравитационной волной даёт дополнительные заряды орбитального усиления: 1 за ранг',
    'category': 'synergy',
    'slot': 'S1',
    'cost': 165000,
    'goldCost': 480,
    'diamondCost': 0,
    'maxRank': 2,
    'position': [
      46.5,
      -1.3
    ],
    'primaryFamily': '',
    'bridgeEpochs': null,
    'requiresEpoch': 5,
    'requiresAny': [
      'E5A2'
    ],
    'requiresAnyCount': 1,
    'requiresPurchased': [],
    'requiresPurchasedPerEpoch': null,
    'requiresPurchasedInEitherEpoch': null,
    'tags': [
      'synergy'
    ],
    'effects': [
      {
        'type': 'param',
        'family': 'capture',
        'key': 'gravity_center_stack_add',
        'value': 1.0
      }
    ]
  },
  {
    'id': 'E5S2',
    'epoch': 5,
    'displayName': 'Приливный захват',
    'desc': 'Длительность орбитального усиления +3 с',
    'category': 'synergy',
    'slot': 'S2',
    'cost': 160000,
    'goldCost': 480,
    'diamondCost': 0,
    'maxRank': 1,
    'position': [
      46.5,
      1.3
    ],
    'primaryFamily': '',
    'bridgeEpochs': null,
    'requiresEpoch': 5,
    'requiresAny': [
      'E5B3'
    ],
    'requiresAnyCount': 1,
    'requiresPurchased': [],
    'requiresPurchasedPerEpoch': null,
    'requiresPurchasedInEitherEpoch': null,
    'tags': [
      'synergy'
    ],
    'effects': [
      {
        'type': 'param',
        'family': 'capture',
        'key': 'capture_buff_duration_add',
        'value': 3.0
      }
    ]
  },
  {
    'id': 'E5K1',
    'epoch': 5,
    'displayName': 'Зарождение орбитальной системы',
    'desc': 'Первое золотое тело, разрушенное за забег, создаёт орбитальную систему',
    'category': 'big_node',
    'slot': 'K1',
    'cost': 210000,
    'goldCost': 300,
    'diamondCost': 0,
    'maxRank': 1,
    'position': [
      47.2,
      0.0
    ],
    'primaryFamily': '',
    'bridgeEpochs': null,
    'requiresEpoch': 5,
    'requiresAny': [
      'E5B3'
    ],
    'requiresAnyCount': 1,
    'requiresPurchased': [
      'E5M2'
    ],
    'requiresPurchasedPerEpoch': null,
    'requiresPurchasedInEitherEpoch': null,
    'tags': [
      'big_node'
    ],
    'effects': [
      {
        'type': 'param',
        'family': 'capture',
        'key': 'k_gold_converts_capture',
        'value': 1.0
      }
    ]
  },
  {
    'id': 'E5D1',
    'epoch': 5,
    'displayName': 'Сбор импульсов',
    'desc': 'Каждое убийство в цепочке даёт +10 к силе удара (макс. +120)',
    'category': 'numeric',
    'slot': 'D1',
    'cost': 51000,
    'goldCost': 0,
    'diamondCost': 0,
    'maxRank': 1,
    'position': [
      41.8,
      4.4
    ],
    'primaryFamily': '',
    'bridgeEpochs': null,
    'requiresEpoch': 5,
    'requiresAny': [
      'EC5'
    ],
    'requiresAnyCount': 1,
    'requiresPurchased': [],
    'requiresPurchasedPerEpoch': null,
    'requiresPurchasedInEitherEpoch': null,
    'tags': [
      'numeric'
    ],
    'effects': [
      {
        'type': 'stat',
        'key': 'chain_impact_per_count_add',
        'value': 10.0
      },
      {
        'type': 'stat',
        'key': 'chain_impact_cap_add',
        'value': 120.0
      }
    ]
  },
  {
    'id': 'E5V0',
    'epoch': 5,
    'displayName': 'Расширение масштаба',
    'desc': 'Размер небесного тела врага +1; разрушение даёт больше ресурсов и массы',
    'category': 'direct_mechanic',
    'slot': 'V0',
    'cost': 97000,
    'goldCost': 0,
    'diamondCost': 0,
    'maxRank': 1,
    'position': [
      44.8,
      0.0
    ],
    'primaryFamily': '',
    'bridgeEpochs': null,
    'requiresEpoch': 5,
    'requiresAny': [
      'E5D1'
    ],
    'requiresAnyCount': 1,
    'requiresPurchased': [],
    'requiresPurchasedPerEpoch': null,
    'requiresPurchasedInEitherEpoch': null,
    'tags': [
      'direct_mechanic'
    ],
    'effects': [
      {
        'type': 'stat',
        'key': 'size_cap_add',
        'value': 1.0
      }
    ]
  },
  {
    'id': 'E5R1',
    'epoch': 4,
    'displayName': 'Защита от метеоров',
    'desc': 'Потери звёздной пыли и массы от красных метеоров -10% за ур.',
    'category': 'direct_mechanic',
    'slot': 'S1',
    'cost': 15500,
    'goldCost': 45,
    'diamondCost': 0,
    'maxRank': 2,
    'position': [
      38.6,
      -4.4
    ],
    'primaryFamily': 'misc',
    'bridgeEpochs': null,
    'requiresEpoch': 4,
    'requiresAny': [
      'E4A2'
    ],
    'requiresAnyCount': 1,
    'requiresPurchased': [],
    'requiresPurchasedPerEpoch': null,
    'requiresPurchasedInEitherEpoch': null,
    'tags': [
      'direct_mechanic',
      'misc'
    ],
    'effects': [
      {
        'type': 'param',
        'family': 'misc',
        'key': 'danger_comet_loss_reduction',
        'value': 0.1,
        'perRank': true
      }
    ]
  },
  {
    'id': 'E6F1',
    'epoch': 6,
    'displayName': 'Ядерное возбуждение',
    'desc': 'Урон без столкновений +26%',
    'category': 'numeric',
    'slot': 'F1',
    'cost': 300000,
    'goldCost': 0,
    'diamondCost': 0,
    'maxRank': 1,
    'position': [
      48.8,
      -2.4
    ],
    'primaryFamily': '',
    'bridgeEpochs': null,
    'requiresEpoch': 6,
    'requiresAny': [
      'E6M1'
    ],
    'requiresAnyCount': 1,
    'requiresPurchased': [],
    'requiresPurchasedPerEpoch': null,
    'requiresPurchasedInEitherEpoch': null,
    'tags': [
      'numeric'
    ],
    'effects': [
      {
        'type': 'stat',
        'key': 'secondary_damage_add',
        'value': 0.26
      }
    ]
  },
  {
    'id': 'E6F2',
    'epoch': 6,
    'displayName': 'Расширенная Корона',
    'desc': 'Дальность звёздного извержения +13%',
    'category': 'numeric',
    'slot': 'F2',
    'cost': 360000,
    'goldCost': 0,
    'diamondCost': 0,
    'maxRank': 1,
    'position': [
      49.8,
      -1.3
    ],
    'primaryFamily': '',
    'bridgeEpochs': null,
    'requiresEpoch': 6,
    'requiresAny': [
      'E6M1'
    ],
    'requiresAnyCount': 1,
    'requiresPurchased': [],
    'requiresPurchasedPerEpoch': null,
    'requiresPurchasedInEitherEpoch': null,
    'tags': [
      'numeric'
    ],
    'effects': [
      {
        'type': 'param',
        'family': 'eruption',
        'key': 'reach_add',
        'value': 0.13
      }
    ]
  },
  {
    'id': 'E6F5',
    'epoch': 6,
    'displayName': 'Звёздная гравитация',
    'desc': 'Дальность притяжения +60%',
    'category': 'numeric',
    'slot': 'F2',
    'cost': 130000,
    'goldCost': 0,
    'diamondCost': 0,
    'maxRank': 1,
    'position': [
      47.2,
      -2.4
    ],
    'primaryFamily': '',
    'bridgeEpochs': null,
    'requiresEpoch': 6,
    'requiresAny': [
      'EC6'
    ],
    'requiresAnyCount': 1,
    'requiresPurchased': [],
    'requiresPurchasedPerEpoch': null,
    'requiresPurchasedInEitherEpoch': null,
    'tags': [
      'numeric'
    ],
    'effects': [
      {
        'type': 'stat',
        'key': 'absorb_radius_add',
        'value': 0.6
      }
    ]
  },
  {
    'id': 'E6F3',
    'epoch': 6,
    'displayName': 'Тяга светового давления',
    'desc': 'Максимальная скорость +9%',
    'category': 'numeric',
    'slot': 'F3',
    'cost': 130000,
    'goldCost': 0,
    'diamondCost': 0,
    'maxRank': 1,
    'position': [
      48.8,
      2.4
    ],
    'primaryFamily': '',
    'bridgeEpochs': null,
    'requiresEpoch': 6,
    'requiresAny': [
      'EC6'
    ],
    'requiresAnyCount': 1,
    'requiresPurchased': [],
    'requiresPurchasedPerEpoch': null,
    'requiresPurchasedInEitherEpoch': null,
    'tags': [
      'numeric'
    ],
    'effects': [
      {
        'type': 'stat',
        'key': 'max_speed_add',
        'value': 0.09
      }
    ]
  },
  {
    'id': 'E6F4',
    'epoch': 6,
    'displayName': 'Звёздный нуклеосинтез',
    'desc': 'Каждое убийство в цепочке повышает доход звёздной пыли на +0,25% (макс. +20%)',
    'category': 'numeric',
    'slot': 'F4',
    'cost': 460000,
    'goldCost': 0,
    'diamondCost': 0,
    'maxRank': 1,
    'position': [
      49.8,
      1.3
    ],
    'primaryFamily': '',
    'bridgeEpochs': null,
    'requiresEpoch': 6,
    'requiresAny': [
      'E6F1'
    ],
    'requiresAnyCount': 1,
    'requiresPurchased': [],
    'requiresPurchasedPerEpoch': null,
    'requiresPurchasedInEitherEpoch': null,
    'tags': [
      'numeric'
    ],
    'effects': [
      {
        'type': 'stat',
        'key': 'chain_stardust_per_count_add',
        'value': 0.0025
      },
      {
        'type': 'stat',
        'key': 'chain_stardust_cap_add',
        'value': 0.2
      }
    ]
  },
  {
    'id': 'E6A1',
    'epoch': 6,
    'displayName': 'Термоядерное накопление',
    'desc': 'Урон без столкновений +15%',
    'category': 'direct_mechanic',
    'slot': 'A1',
    'cost': 445000,
    'goldCost': 0,
    'diamondCost': 0,
    'maxRank': 2,
    'position': [
      50.8,
      -1.8
    ],
    'primaryFamily': '',
    'bridgeEpochs': null,
    'requiresEpoch': 6,
    'requiresAny': [
      'E6F1'
    ],
    'requiresAnyCount': 1,
    'requiresPurchased': [],
    'requiresPurchasedPerEpoch': null,
    'requiresPurchasedInEitherEpoch': null,
    'tags': [
      'direct_mechanic'
    ],
    'effects': [
      {
        'type': 'stat',
        'key': 'secondary_damage_add',
        'value': 0.15
      }
    ]
  },
  {
    'id': 'E6B1',
    'epoch': 6,
    'displayName': 'Звёздные ясли',
    'desc': 'Максимум небесных тел +5%',
    'category': 'direct_mechanic',
    'slot': 'B1',
    'cost': 730000,
    'goldCost': 0,
    'diamondCost': 0,
    'maxRank': 1,
    'position': [
      50.8,
      1.8
    ],
    'primaryFamily': '',
    'bridgeEpochs': null,
    'requiresEpoch': 6,
    'requiresAny': [
      'E6F4'
    ],
    'requiresAnyCount': 1,
    'requiresPurchased': [],
    'requiresPurchasedPerEpoch': null,
    'requiresPurchasedInEitherEpoch': null,
    'tags': [
      'direct_mechanic'
    ],
    'effects': [
      {
        'type': 'stat',
        'key': 'target_cap_add',
        'value': 0.05
      }
    ]
  },
  {
    'id': 'E6M1',
    'epoch': 6,
    'displayName': 'Магнитное пересоединение',
    'desc': 'Разрушение тела столкновением с вероятностью 20% вызывает извержение в направлении удара: базовый урон 30, базовый угол 60°. Применяются бонусы к урону без столкновений.',
    'category': 'direct_mechanic',
    'slot': 'M1',
    'cost': 260000,
    'goldCost': 0,
    'diamondCost': 0,
    'maxRank': 1,
    'position': [
      51.8,
      0.0
    ],
    'primaryFamily': 'eruption',
    'bridgeEpochs': null,
    'requiresEpoch': 6,
    'requiresAny': [
      'EC6'
    ],
    'requiresAnyCount': 1,
    'requiresPurchased': [],
    'requiresPurchasedPerEpoch': null,
    'requiresPurchasedInEitherEpoch': null,
    'tags': [
      'priority_shift',
      'mechanism_unlock',
      'direct_mechanic',
      'eruption'
    ],
    'effects': [
      {
        'type': 'unlock_event',
        'id': 'eruption'
      }
    ]
  },
  {
    'id': 'E6A2',
    'epoch': 6,
    'displayName': 'Множественные выбросы',
    'desc': 'При извержении в направлении удара дополнительно происходит извержение в сторону 1 случайного тела в пределах дальности; урон извержения +80%',
    'category': 'direct_mechanic',
    'slot': 'A2',
    'cost': 360000,
    'goldCost': 0,
    'diamondCost': 0,
    'maxRank': 1,
    'position': [
      52.7,
      -1.6
    ],
    'primaryFamily': 'eruption',
    'bridgeEpochs': null,
    'requiresEpoch': 6,
    'requiresAny': [
      'E6M1'
    ],
    'requiresAnyCount': 1,
    'requiresPurchased': [],
    'requiresPurchasedPerEpoch': null,
    'requiresPurchasedInEitherEpoch': null,
    'tags': [
      'direct_mechanic',
      'eruption'
    ],
    'effects': [
      {
        'type': 'param',
        'family': 'eruption',
        'key': 'burst_targets_add',
        'value': 1.0
      },
      {
        'type': 'param',
        'family': 'eruption',
        'key': 'damage_add',
        'value': 0.8
      }
    ]
  },
  {
    'id': 'E6B2',
    'epoch': 6,
    'displayName': 'Радиационные следы',
    'desc': 'При разрушении тела звёздным выбросом на его месте на 2,4 с остаётся зона радиации, каждые 0,35 с наносящая целям в радиусе 31 базового урона (усиливается непрямым уроном).',
    'category': 'direct_mechanic',
    'slot': 'B2',
    'cost': 360000,
    'goldCost': 0,
    'diamondCost': 0,
    'maxRank': 1,
    'position': [
      52.7,
      1.6
    ],
    'primaryFamily': 'eruption',
    'bridgeEpochs': null,
    'requiresEpoch': 6,
    'requiresAny': [
      'E6M1'
    ],
    'requiresAnyCount': 1,
    'requiresPurchased': [],
    'requiresPurchasedPerEpoch': null,
    'requiresPurchasedInEitherEpoch': null,
    'tags': [
      'direct_mechanic',
      'eruption'
    ],
    'effects': [
      {
        'type': 'param',
        'family': 'eruption',
        'key': 'radiation_enabled',
        'value': 1.0
      }
    ]
  },
  {
    'id': 'E6A3',
    'epoch': 6,
    'displayName': 'Более широкая корона',
    'desc': 'Угол звёздного извержения +30°',
    'category': 'direct_mechanic',
    'slot': 'A3',
    'cost': 460000,
    'goldCost': 0,
    'diamondCost': 0,
    'maxRank': 1,
    'position': [
      53.6,
      -2.5
    ],
    'primaryFamily': 'eruption',
    'bridgeEpochs': null,
    'requiresEpoch': 6,
    'requiresAny': [
      'E6A2'
    ],
    'requiresAnyCount': 1,
    'requiresPurchased': [],
    'requiresPurchasedPerEpoch': null,
    'requiresPurchasedInEitherEpoch': null,
    'tags': [
      'direct_mechanic',
      'eruption'
    ],
    'effects': [
      {
        'type': 'param',
        'family': 'eruption',
        'key': 'sector_deg_add',
        'value': 30.0
      }
    ]
  },
  {
    'id': 'E6B3',
    'epoch': 6,
    'displayName': 'Плазменное дробление',
    'desc': 'Когда извержение разрушает тело, выпускаются осколки: 1 за ранг; каждый наносит 40% базового урона извержения с учётом бонусов к урону без столкновений.',
    'category': 'direct_mechanic',
    'slot': 'B3',
    'cost': 470000,
    'goldCost': 1050,
    'diamondCost': 0,
    'maxRank': 2,
    'position': [
      53.6,
      2.5
    ],
    'primaryFamily': 'cascade',
    'bridgeEpochs': null,
    'requiresEpoch': 6,
    'requiresAny': [
      'E6B2'
    ],
    'requiresAnyCount': 1,
    'requiresPurchased': [
      'E1M1'
    ],
    'requiresPurchasedPerEpoch': null,
    'requiresPurchasedInEitherEpoch': null,
    'tags': [
      'direct_mechanic',
      'cascade'
    ],
    'effects': [
      {
        'type': 'param',
        'family': 'eruption',
        'key': 'kill_cascade_shards',
        'value': 1.0
      },
      {
        'type': 'param',
        'family': 'eruption',
        'key': 'kill_cascade_ratio',
        'value': 0.4,
        'perRank': false
      }
    ]
  },
  {
    'id': 'E6S1',
    'epoch': 6,
    'displayName': 'Намагниченное извержение',
    'desc': 'Попадание выброса по ионизированному телу выпускает 1 электрическую дугу (масштабируется уроном дуг и непрямым уроном; интервал срабатывания 0,5 с).',
    'category': 'synergy',
    'slot': 'S1',
    'cost': 700000,
    'goldCost': 1050,
    'diamondCost': 0,
    'maxRank': 1,
    'position': [
      54.5,
      -1.3
    ],
    'primaryFamily': '',
    'bridgeEpochs': null,
    'requiresEpoch': 6,
    'requiresAny': [
      'E6A3'
    ],
    'requiresAnyCount': 1,
    'requiresPurchased': [
      'E2B2'
    ],
    'requiresPurchasedPerEpoch': null,
    'requiresPurchasedInEitherEpoch': null,
    'tags': [
      'synergy'
    ],
    'effects': [
      {
        'type': 'param',
        'family': 'em_anomaly',
        'key': 'ionized_hit_arc_ratio',
        'value': 1.0
      }
    ]
  },
  {
    'id': 'E6S2',
    'epoch': 6,
    'displayName': 'Длительное излучение',
    'desc': 'Длительность зоны радиации +35%; Радиус зоны радиации +13%',
    'category': 'synergy',
    'slot': 'S2',
    'cost': 500000,
    'goldCost': 0,
    'diamondCost': 0,
    'maxRank': 1,
    'position': [
      54.5,
      1.3
    ],
    'primaryFamily': '',
    'bridgeEpochs': null,
    'requiresEpoch': 6,
    'requiresAny': [
      'E6B2'
    ],
    'requiresAnyCount': 1,
    'requiresPurchased': [],
    'requiresPurchasedPerEpoch': null,
    'requiresPurchasedInEitherEpoch': null,
    'tags': [
      'synergy'
    ],
    'effects': [
      {
        'type': 'param',
        'family': 'eruption',
        'key': 'radiation_duration_add',
        'value': 0.35
      },
      {
        'type': 'param',
        'family': 'eruption',
        'key': 'radiation_radius_add',
        'value': 0.13
      }
    ]
  },
  {
    'id': 'E6K1',
    'epoch': 6,
    'displayName': 'Корональный выброс массы',
    'desc': 'Вероятность кругового выброса на 360° +15% за ур.',
    'category': 'big_node',
    'slot': 'K1',
    'cost': 860000,
    'goldCost': 1440,
    'diamondCost': 0,
    'maxRank': 2,
    'position': [
      55.2,
      0.0
    ],
    'primaryFamily': '',
    'bridgeEpochs': null,
    'requiresEpoch': 6,
    'requiresAny': [
      'E6S2'
    ],
    'requiresAnyCount': 1,
    'requiresPurchased': [],
    'requiresPurchasedPerEpoch': null,
    'requiresPurchasedInEitherEpoch': null,
    'tags': [
      'big_node'
    ],
    'effects': [
      {
        'type': 'param',
        'family': 'eruption',
        'key': 'ring_chance',
        'value': 0.15
      }
    ]
  },
  {
    'id': 'E6D1',
    'epoch': 6,
    'displayName': 'Сбор импульсов',
    'desc': 'Сила удара +453',
    'category': 'numeric',
    'slot': 'D1',
    'cost': 140000,
    'goldCost': 0,
    'diamondCost': 0,
    'maxRank': 1,
    'position': [
      50.4,
      4.4
    ],
    'primaryFamily': '',
    'bridgeEpochs': null,
    'requiresEpoch': 6,
    'requiresAny': [
      'EC6'
    ],
    'requiresAnyCount': 1,
    'requiresPurchased': [],
    'requiresPurchasedPerEpoch': null,
    'requiresPurchasedInEitherEpoch': null,
    'tags': [
      'numeric'
    ],
    'effects': [
      {
        'type': 'stat',
        'key': 'impact_power_add',
        'value': 453.0
      }
    ]
  },
  {
    'id': 'E6D2',
    'epoch': 6,
    'displayName': 'Связь импульсов',
    'desc': 'Сила удара +453',
    'category': 'numeric',
    'slot': 'D2',
    'cost': 460000,
    'goldCost': 0,
    'diamondCost': 0,
    'maxRank': 1,
    'position': [
      52.8,
      4.4
    ],
    'primaryFamily': '',
    'bridgeEpochs': null,
    'requiresEpoch': 6,
    'requiresAny': [
      'E6V0'
    ],
    'requiresAnyCount': 1,
    'requiresPurchased': [],
    'requiresPurchasedPerEpoch': null,
    'requiresPurchasedInEitherEpoch': null,
    'tags': [
      'numeric'
    ],
    'effects': [
      {
        'type': 'stat',
        'key': 'impact_power_add',
        'value': 453.0
      }
    ]
  },
  {
    'id': 'E6D3',
    'epoch': 6,
    'displayName': 'Импульсный прорыв',
    'desc': 'Сила удара +453',
    'category': 'numeric',
    'slot': 'D3',
    'cost': 1100000,
    'goldCost': 1260,
    'diamondCost': 0,
    'maxRank': 1,
    'position': [
      55.2,
      4.4
    ],
    'primaryFamily': '',
    'bridgeEpochs': null,
    'requiresEpoch': 6,
    'requiresAny': [
      'E6V1'
    ],
    'requiresAnyCount': 1,
    'requiresPurchased': [],
    'requiresPurchasedPerEpoch': null,
    'requiresPurchasedInEitherEpoch': null,
    'tags': [
      'numeric'
    ],
    'effects': [
      {
        'type': 'stat',
        'key': 'impact_power_add',
        'value': 453.0
      }
    ]
  },
  {
    'id': 'E6V0',
    'epoch': 6,
    'displayName': 'Расширение масштаба',
    'desc': 'Размер небесного тела врага +1; разрушение даёт больше ресурсов и массы',
    'category': 'direct_mechanic',
    'slot': 'V0',
    'cost': 300000,
    'goldCost': 0,
    'diamondCost': 0,
    'maxRank': 1,
    'position': [
      51.6,
      0.0
    ],
    'primaryFamily': '',
    'bridgeEpochs': null,
    'requiresEpoch': 6,
    'requiresAny': [
      'E6D1'
    ],
    'requiresAnyCount': 1,
    'requiresPurchased': [],
    'requiresPurchasedPerEpoch': null,
    'requiresPurchasedInEitherEpoch': null,
    'tags': [
      'direct_mechanic'
    ],
    'effects': [
      {
        'type': 'stat',
        'key': 'size_cap_add',
        'value': 1.0
      }
    ]
  },
  {
    'id': 'E6V1',
    'epoch': 6,
    'displayName': 'Скачок масштаба',
    'desc': 'Размер небесного тела врага +1; разрушение даёт больше ресурсов и массы',
    'category': 'direct_mechanic',
    'slot': 'V1',
    'cost': 750000,
    'goldCost': 0,
    'diamondCost': 0,
    'maxRank': 1,
    'position': [
      54.0,
      0.0
    ],
    'primaryFamily': '',
    'bridgeEpochs': null,
    'requiresEpoch': 6,
    'requiresAny': [
      'E6D2'
    ],
    'requiresAnyCount': 1,
    'requiresPurchased': [],
    'requiresPurchasedPerEpoch': null,
    'requiresPurchasedInEitherEpoch': null,
    'tags': [
      'direct_mechanic'
    ],
    'effects': [
      {
        'type': 'stat',
        'key': 'size_cap_add',
        'value': 1.0
      }
    ]
  },
  {
    'id': 'E6W1',
    'epoch': 6,
    'displayName': 'Критическое напряжение',
    'desc': 'Шанс критического удара +5%',
    'category': 'numeric',
    'slot': 'W1',
    'cost': 480000,
    'goldCost': 0,
    'diamondCost': 0,
    'maxRank': 1,
    'position': [
      54.6,
      -4.4
    ],
    'primaryFamily': '',
    'bridgeEpochs': null,
    'requiresEpoch': 6,
    'requiresAny': [
      'E6A2'
    ],
    'requiresAnyCount': 1,
    'requiresPurchased': [],
    'requiresPurchasedPerEpoch': null,
    'requiresPurchasedInEitherEpoch': null,
    'tags': [
      'numeric'
    ],
    'effects': [
      {
        'type': 'stat',
        'key': 'crit_chance_add',
        'value': 0.05
      }
    ]
  },
  {
    'id': 'E7F1',
    'epoch': 7,
    'displayName': 'Оболочка звезды-гиганта',
    'desc': 'Урон без столкновений +28%',
    'category': 'numeric',
    'slot': 'F1',
    'cost': 600000,
    'goldCost': 0,
    'diamondCost': 0,
    'maxRank': 1,
    'position': [
      56.8,
      -2.4
    ],
    'primaryFamily': '',
    'bridgeEpochs': null,
    'requiresEpoch': 7,
    'requiresAny': [
      'E6M1'
    ],
    'requiresAnyCount': 1,
    'requiresPurchased': [],
    'requiresPurchasedPerEpoch': null,
    'requiresPurchasedInEitherEpoch': null,
    'tags': [
      'numeric'
    ],
    'effects': [
      {
        'type': 'stat',
        'key': 'secondary_damage_add',
        'value': 0.28
      }
    ]
  },
  {
    'id': 'E7F2',
    'epoch': 7,
    'displayName': 'Расширение Короны',
    'desc': 'Дальность звёздного извержения +14%',
    'category': 'numeric',
    'slot': 'F2',
    'cost': 600000,
    'goldCost': 0,
    'diamondCost': 0,
    'maxRank': 1,
    'position': [
      57.8,
      -1.3
    ],
    'primaryFamily': '',
    'bridgeEpochs': null,
    'requiresEpoch': 7,
    'requiresAny': [
      'EC7'
    ],
    'requiresAnyCount': 1,
    'requiresPurchased': [
      'E6M1'
    ],
    'requiresPurchasedPerEpoch': null,
    'requiresPurchasedInEitherEpoch': null,
    'tags': [
      'numeric'
    ],
    'effects': [
      {
        'type': 'param',
        'family': 'eruption',
        'key': 'reach_add',
        'value': 0.14
      }
    ]
  },
  {
    'id': 'E7F3',
    'epoch': 7,
    'displayName': 'Радиационная тяга',
    'desc': 'Максимальная скорость +8%',
    'category': 'numeric',
    'slot': 'F3',
    'cost': 850000,
    'goldCost': 0,
    'diamondCost': 0,
    'maxRank': 1,
    'position': [
      56.8,
      2.4
    ],
    'primaryFamily': '',
    'bridgeEpochs': null,
    'requiresEpoch': 7,
    'requiresAny': [
      'EC7'
    ],
    'requiresAnyCount': 1,
    'requiresPurchased': [],
    'requiresPurchasedPerEpoch': null,
    'requiresPurchasedInEitherEpoch': null,
    'tags': [
      'numeric'
    ],
    'effects': [
      {
        'type': 'stat',
        'key': 'max_speed_add',
        'value': 0.08
      }
    ]
  },
  {
    'id': 'E7F4',
    'epoch': 7,
    'displayName': 'Изобилие звезды-гиганта',
    'desc': 'Прирост звёздной пыли +20%',
    'category': 'numeric',
    'slot': 'F4',
    'cost': 900000,
    'goldCost': 0,
    'diamondCost': 0,
    'maxRank': 1,
    'position': [
      57.8,
      1.3
    ],
    'primaryFamily': '',
    'bridgeEpochs': null,
    'requiresEpoch': 7,
    'requiresAny': [
      'E7F1'
    ],
    'requiresAnyCount': 1,
    'requiresPurchased': [],
    'requiresPurchasedPerEpoch': null,
    'requiresPurchasedInEitherEpoch': null,
    'tags': [
      'numeric'
    ],
    'effects': [
      {
        'type': 'stat',
        'key': 'stardust_gain_add',
        'value': 0.2
      }
    ]
  },
  {
    'id': 'E7A1',
    'epoch': 7,
    'displayName': 'Корональное эхо',
    'desc': 'Через 0,4 с после звёздного выброса в обратном направлении срабатывает корональное эхо: урон 45%, угол раскрытия 85% от основного выброса.',
    'category': 'direct_mechanic',
    'slot': 'A1',
    'cost': 900000,
    'goldCost': 0,
    'diamondCost': 0,
    'maxRank': 1,
    'position': [
      58.8,
      -1.8
    ],
    'primaryFamily': 'eruption',
    'bridgeEpochs': null,
    'requiresEpoch': 7,
    'requiresAny': [
      'E7F1'
    ],
    'requiresAnyCount': 1,
    'requiresPurchased': [],
    'requiresPurchasedPerEpoch': null,
    'requiresPurchasedInEitherEpoch': null,
    'tags': [
      'direct_mechanic',
      'eruption'
    ],
    'effects': [
      {
        'type': 'param',
        'family': 'eruption',
        'key': 'second_wave_ratio',
        'value': 0.45
      }
    ]
  },
  {
    'id': 'E7B1',
    'epoch': 7,
    'displayName': 'Орбитальная вместимость',
    'desc': 'Максимум зарядов орбитального усиления +1',
    'category': 'direct_mechanic',
    'slot': 'B1',
    'cost': 1200000,
    'goldCost': 0,
    'diamondCost': 0,
    'maxRank': 1,
    'position': [
      58.8,
      1.8
    ],
    'primaryFamily': 'capture',
    'bridgeEpochs': null,
    'requiresEpoch': 7,
    'requiresAny': [
      'E7F4'
    ],
    'requiresAnyCount': 1,
    'requiresPurchased': [
      'E5M1'
    ],
    'requiresPurchasedPerEpoch': null,
    'requiresPurchasedInEitherEpoch': null,
    'tags': [
      'direct_mechanic',
      'capture'
    ],
    'effects': [
      {
        'type': 'param',
        'family': 'capture',
        'key': 'capture_buff_cap_add',
        'value': 1.0
      }
    ]
  },
  {
    'id': 'E7M1',
    'epoch': 7,
    'displayName': 'Звёздная система',
    'desc': 'Бонус усиления захвата за уровень +30%',
    'category': 'numeric',
    'slot': 'M1',
    'cost': 1200000,
    'goldCost': 0,
    'diamondCost': 0,
    'maxRank': 1,
    'position': [
      59.8,
      0.0
    ],
    'primaryFamily': 'capture',
    'bridgeEpochs': null,
    'requiresEpoch': 7,
    'requiresAny': [
      'E7A1',
      'E7B1'
    ],
    'requiresAnyCount': 2,
    'requiresPurchased': [],
    'requiresPurchasedPerEpoch': null,
    'requiresPurchasedInEitherEpoch': null,
    'tags': [
      'numeric'
    ],
    'effects': [
      {
        'type': 'param',
        'family': 'capture',
        'key': 'capture_buff_potency_add',
        'value': 0.3
      }
    ]
  },
  {
    'id': 'E7A2',
    'epoch': 7,
    'displayName': 'Усиление эха',
    'desc': 'Урон коронального эха +100%',
    'category': 'direct_mechanic',
    'slot': 'A2',
    'cost': 1000000,
    'goldCost': 0,
    'diamondCost': 0,
    'maxRank': 2,
    'position': [
      60.7,
      -1.6
    ],
    'primaryFamily': 'eruption',
    'bridgeEpochs': null,
    'requiresEpoch': 7,
    'requiresAny': [
      'E7A1'
    ],
    'requiresAnyCount': 1,
    'requiresPurchased': [],
    'requiresPurchasedPerEpoch': null,
    'requiresPurchasedInEitherEpoch': null,
    'tags': [
      'direct_mechanic',
      'eruption'
    ],
    'effects': [
      {
        'type': 'param',
        'family': 'eruption',
        'key': 'second_wave_damage_add',
        'value': 1.0
      }
    ]
  },
  {
    'id': 'E7B2',
    'epoch': 7,
    'displayName': 'Орбитальный резонанс',
    'desc': 'Бонус усиления захвата за уровень +43%',
    'category': 'direct_mechanic',
    'slot': 'B2',
    'cost': 1700000,
    'goldCost': 0,
    'diamondCost': 0,
    'maxRank': 2,
    'position': [
      60.7,
      1.6
    ],
    'primaryFamily': 'capture',
    'bridgeEpochs': null,
    'requiresEpoch': 7,
    'requiresAny': [
      'E7M1'
    ],
    'requiresAnyCount': 1,
    'requiresPurchased': [],
    'requiresPurchasedPerEpoch': null,
    'requiresPurchasedInEitherEpoch': null,
    'tags': [
      'direct_mechanic',
      'capture'
    ],
    'effects': [
      {
        'type': 'param',
        'family': 'capture',
        'key': 'capture_buff_potency_add',
        'value': 0.43
      }
    ]
  },
  {
    'id': 'E7A3',
    'epoch': 7,
    'displayName': 'Радиационное осаждение',
    'desc': 'Урон зоны радиации +19% за ур.; радиус зоны радиации +23% за ур.',
    'category': 'direct_mechanic',
    'slot': 'A3',
    'cost': 1200000,
    'goldCost': 0,
    'diamondCost': 0,
    'maxRank': 2,
    'position': [
      61.6,
      -2.5
    ],
    'primaryFamily': 'gold_diamond',
    'bridgeEpochs': null,
    'requiresEpoch': 7,
    'requiresAny': [
      'E7A2'
    ],
    'requiresAnyCount': 1,
    'requiresPurchased': [
      'E6B2'
    ],
    'requiresPurchasedPerEpoch': null,
    'requiresPurchasedInEitherEpoch': null,
    'tags': [
      'direct_mechanic',
      'gold_diamond'
    ],
    'effects': [
      {
        'type': 'param',
        'family': 'eruption',
        'key': 'radiation_damage_add',
        'value': 0.19
      },
      {
        'type': 'param',
        'family': 'eruption',
        'key': 'radiation_radius_add',
        'value': 0.23
      }
    ]
  },
  {
    'id': 'E7B3',
    'epoch': 7,
    'displayName': 'Прочные кольца',
    'desc': 'Длительность орбитального усиления +4 с',
    'category': 'direct_mechanic',
    'slot': 'B3',
    'cost': 2000000,
    'goldCost': 7560,
    'diamondCost': 0,
    'maxRank': 1,
    'position': [
      61.6,
      2.5
    ],
    'primaryFamily': 'capture',
    'bridgeEpochs': null,
    'requiresEpoch': 7,
    'requiresAny': [
      'E7B2'
    ],
    'requiresAnyCount': 1,
    'requiresPurchased': [],
    'requiresPurchasedPerEpoch': null,
    'requiresPurchasedInEitherEpoch': null,
    'tags': [
      'direct_mechanic',
      'capture'
    ],
    'effects': [
      {
        'type': 'param',
        'family': 'capture',
        'key': 'capture_buff_duration_add',
        'value': 4.0
      }
    ]
  },
  {
    'id': 'E7S1',
    'epoch': 7,
    'displayName': 'Корональная зачистка',
    'desc': 'Разрушение орбитальной системы звёздным извержением даёт дополнительные заряды орбитального усиления: 1',
    'category': 'synergy',
    'slot': 'S1',
    'cost': 1800000,
    'goldCost': 6300,
    'diamondCost': 0,
    'maxRank': 1,
    'position': [
      62.5,
      -1.3
    ],
    'primaryFamily': '',
    'bridgeEpochs': null,
    'requiresEpoch': 7,
    'requiresAny': [
      'E7A3'
    ],
    'requiresAnyCount': 1,
    'requiresPurchased': [
      'E5M1'
    ],
    'requiresPurchasedPerEpoch': null,
    'requiresPurchasedInEitherEpoch': null,
    'tags': [
      'synergy'
    ],
    'effects': [
      {
        'type': 'param',
        'family': 'capture',
        'key': 'eruption_center_stack_add',
        'value': 1.0
      }
    ]
  },
  {
    'id': 'E7S2',
    'epoch': 7,
    'displayName': 'Орбитальное паломничество',
    'desc': 'Максимум орбитальных систем +1',
    'category': 'synergy',
    'slot': 'S2',
    'cost': 1800000,
    'goldCost': 0,
    'diamondCost': 0,
    'maxRank': 1,
    'position': [
      62.5,
      1.3
    ],
    'primaryFamily': '',
    'bridgeEpochs': null,
    'requiresEpoch': 7,
    'requiresAny': [
      'E7M1'
    ],
    'requiresAnyCount': 1,
    'requiresPurchased': [],
    'requiresPurchasedPerEpoch': null,
    'requiresPurchasedInEitherEpoch': null,
    'tags': [
      'synergy'
    ],
    'effects': [
      {
        'type': 'param',
        'family': 'capture',
        'key': 'host_count_add',
        'value': 1.0
      }
    ]
  },
  {
    'id': 'E7K1',
    'epoch': 7,
    'displayName': 'Предел Роша',
    'desc': 'При разрушении орбитальной системы с вероятностью 50% появляется белый или синий метеор.',
    'category': 'big_node',
    'slot': 'K1',
    'cost': 2200000,
    'goldCost': 8820,
    'diamondCost': 0,
    'maxRank': 1,
    'position': [
      63.2,
      0.0
    ],
    'primaryFamily': '',
    'bridgeEpochs': null,
    'requiresEpoch': 7,
    'requiresAny': [
      'E7S2'
    ],
    'requiresAnyCount': 1,
    'requiresPurchased': [],
    'requiresPurchasedPerEpoch': null,
    'requiresPurchasedInEitherEpoch': null,
    'tags': [
      'big_node'
    ],
    'effects': [
      {
        'type': 'param',
        'family': 'capture',
        'key': 'k_harvest_comet',
        'value': 0.5
      }
    ]
  },
  {
    'id': 'E7D1',
    'epoch': 7,
    'displayName': 'Сбор импульсов',
    'desc': 'Сила удара +604',
    'category': 'numeric',
    'slot': 'D1',
    'cost': 900000,
    'goldCost': 0,
    'diamondCost': 0,
    'maxRank': 1,
    'position': [
      58.4,
      4.4
    ],
    'primaryFamily': '',
    'bridgeEpochs': null,
    'requiresEpoch': 7,
    'requiresAny': [
      'EC7'
    ],
    'requiresAnyCount': 1,
    'requiresPurchased': [],
    'requiresPurchasedPerEpoch': null,
    'requiresPurchasedInEitherEpoch': null,
    'tags': [
      'numeric'
    ],
    'effects': [
      {
        'type': 'stat',
        'key': 'impact_power_add',
        'value': 604.0
      }
    ]
  },
  {
    'id': 'E7V0',
    'epoch': 7,
    'displayName': 'Расширение масштаба',
    'desc': 'Размер небесного тела врага +1; разрушение даёт больше ресурсов и массы',
    'category': 'direct_mechanic',
    'slot': 'V0',
    'cost': 1200000,
    'goldCost': 0,
    'diamondCost': 0,
    'maxRank': 1,
    'position': [
      60.8,
      0.0
    ],
    'primaryFamily': '',
    'bridgeEpochs': null,
    'requiresEpoch': 7,
    'requiresAny': [
      'E7D1'
    ],
    'requiresAnyCount': 1,
    'requiresPurchased': [],
    'requiresPurchasedPerEpoch': null,
    'requiresPurchasedInEitherEpoch': null,
    'tags': [
      'direct_mechanic'
    ],
    'effects': [
      {
        'type': 'stat',
        'key': 'size_cap_add',
        'value': 1.0
      }
    ]
  },
  {
    'id': 'E7M2',
    'epoch': 7,
    'displayName': 'Алмазный сигнал',
    'desc': 'Открывает алмазные небесные тела, дающие алмазы при разрушении; Шанс появления алмазных небесных тел: 2,5%',
    'category': 'direct_mechanic',
    'slot': 'M1',
    'cost': 1100000,
    'goldCost': 0,
    'diamondCost': 0,
    'maxRank': 1,
    'position': [
      59.8,
      3.8
    ],
    'primaryFamily': 'gold_diamond',
    'bridgeEpochs': null,
    'requiresEpoch': 7,
    'requiresAny': [
      'EC7'
    ],
    'requiresAnyCount': 1,
    'requiresPurchased': [
      'E3M1'
    ],
    'requiresPurchasedPerEpoch': null,
    'requiresPurchasedInEitherEpoch': null,
    'tags': [
      'priority_shift',
      'mechanism_unlock',
      'direct_mechanic',
      'gold_diamond'
    ],
    'effects': [
      {
        'type': 'unlock_affix',
        'id': 'rare_diamond'
      }
    ]
  },
  {
    'id': 'E7B4',
    'epoch': 7,
    'displayName': 'Алмазное ядро',
    'desc': 'Доход алмазов и Звёздная пыль от алмазных тел +80%',
    'category': 'direct_mechanic',
    'slot': 'B2',
    'cost': 1200000,
    'goldCost': 0,
    'diamondCost': 3,
    'maxRank': 1,
    'position': [
      61.3,
      4.6
    ],
    'primaryFamily': 'gold_diamond',
    'bridgeEpochs': null,
    'requiresEpoch': 7,
    'requiresAny': [
      'E7M2'
    ],
    'requiresAnyCount': 1,
    'requiresPurchased': [],
    'requiresPurchasedPerEpoch': null,
    'requiresPurchasedInEitherEpoch': null,
    'tags': [
      'direct_mechanic',
      'gold_diamond'
    ],
    'effects': [
      {
        'type': 'param',
        'family': 'gold_diamond',
        'key': 'diamond_reward_add',
        'value': 0.8
      }
    ]
  },
  {
    'id': 'E7S3',
    'epoch': 7,
    'displayName': 'Сжатие кристаллического ядра',
    'desc': 'Алмазные тела, разбитые гравитационной волной, дают на 25% больше алмазов и звёздной пыли',
    'category': 'synergy',
    'slot': 'S1',
    'cost': 1100000,
    'goldCost': 0,
    'diamondCost': 2,
    'maxRank': 1,
    'position': [
      61.3,
      3.0
    ],
    'primaryFamily': '',
    'bridgeEpochs': null,
    'requiresEpoch': 7,
    'requiresAny': [
      'E7M2'
    ],
    'requiresAnyCount': 1,
    'requiresPurchased': [
      'E4M1'
    ],
    'requiresPurchasedPerEpoch': null,
    'requiresPurchasedInEitherEpoch': null,
    'tags': [
      'synergy'
    ],
    'effects': [
      {
        'type': 'param',
        'family': 'gold_diamond',
        'key': 'diamond_in_gravity_reward_add',
        'value': 0.25
      }
    ]
  },
  {
    'id': 'E8M2',
    'epoch': 8,
    'displayName': 'Предел Чандрасекара',
    'desc': 'Открывает сверхновые: после разрушения на 4,5 с остаётся пульсар с вращающимися двунаправленными джетами; джеты мгновенно разрушают обычные тела.',
    'category': 'direct_mechanic',
    'slot': 'M1',
    'cost': 1300000,
    'goldCost': 0,
    'diamondCost': 0,
    'maxRank': 1,
    'position': [
      64.8,
      -1.2
    ],
    'primaryFamily': 'cataclysm',
    'bridgeEpochs': null,
    'requiresEpoch': 8,
    'requiresAny': [
      'EC8'
    ],
    'requiresAnyCount': 1,
    'requiresPurchased': [],
    'requiresPurchasedPerEpoch': null,
    'requiresPurchasedInEitherEpoch': null,
    'tags': [
      'priority_shift',
      'mechanism_unlock',
      'direct_mechanic',
      'cataclysm'
    ],
    'effects': [
      {
        'type': 'unlock_event',
        'id': 'cataclysm'
      }
    ]
  },
  {
    'id': 'E8F1',
    'epoch': 8,
    'displayName': 'Давление вырождения',
    'desc': 'Урон без столкновений +30%',
    'category': 'numeric',
    'slot': 'F1',
    'cost': 1700000,
    'goldCost': 0,
    'diamondCost': 0,
    'maxRank': 1,
    'position': [
      64.8,
      -2.4
    ],
    'primaryFamily': '',
    'bridgeEpochs': null,
    'requiresEpoch': 8,
    'requiresAny': [
      'E8M2'
    ],
    'requiresAnyCount': 1,
    'requiresPurchased': [],
    'requiresPurchasedPerEpoch': null,
    'requiresPurchasedInEitherEpoch': null,
    'tags': [
      'numeric'
    ],
    'effects': [
      {
        'type': 'stat',
        'key': 'secondary_damage_add',
        'value': 0.3
      }
    ]
  },
  {
    'id': 'E8F2',
    'epoch': 8,
    'displayName': 'Продление импульсов',
    'desc': 'Длительность пульсара +0,74 с; дальность джетов пульсара +18%',
    'category': 'numeric',
    'slot': 'F2',
    'cost': 1500000,
    'goldCost': 0,
    'diamondCost': 0,
    'maxRank': 1,
    'position': [
      65.8,
      -1.3
    ],
    'primaryFamily': '',
    'bridgeEpochs': null,
    'requiresEpoch': 8,
    'requiresAny': [
      'E8M2'
    ],
    'requiresAnyCount': 1,
    'requiresPurchased': [],
    'requiresPurchasedPerEpoch': null,
    'requiresPurchasedInEitherEpoch': null,
    'tags': [
      'numeric'
    ],
    'effects': [
      {
        'type': 'param',
        'family': 'cataclysm',
        'key': 'duration_add',
        'value': 0.74
      },
      {
        'type': 'param',
        'family': 'cataclysm',
        'key': 'jet_reach_add',
        'value': 0.18
      }
    ]
  },
  {
    'id': 'E8F3',
    'epoch': 8,
    'displayName': 'Критический импульс',
    'desc': 'Уменьшение замедления при столкновении +8%; Максимальная скорость +12%',
    'category': 'numeric',
    'slot': 'F3',
    'cost': 3100000,
    'goldCost': 0,
    'diamondCost': 0,
    'maxRank': 1,
    'position': [
      64.8,
      2.4
    ],
    'primaryFamily': '',
    'bridgeEpochs': null,
    'requiresEpoch': 8,
    'requiresAny': [
      'E8F1'
    ],
    'requiresAnyCount': 1,
    'requiresPurchased': [],
    'requiresPurchasedPerEpoch': null,
    'requiresPurchasedInEitherEpoch': null,
    'tags': [
      'numeric'
    ],
    'effects': [
      {
        'type': 'stat',
        'key': 'speed_retention_add',
        'value': 0.08
      },
      {
        'type': 'stat',
        'key': 'max_speed_add',
        'value': 0.12
      }
    ]
  },
  {
    'id': 'E8F4',
    'epoch': 8,
    'displayName': 'Выброшенная материя',
    'desc': 'Прирост звёздной пыли +21%',
    'category': 'numeric',
    'slot': 'F4',
    'cost': 4400000,
    'goldCost': 0,
    'diamondCost': 0,
    'maxRank': 1,
    'position': [
      65.8,
      1.3
    ],
    'primaryFamily': '',
    'bridgeEpochs': null,
    'requiresEpoch': 8,
    'requiresAny': [
      'E8F2'
    ],
    'requiresAnyCount': 1,
    'requiresPurchased': [],
    'requiresPurchasedPerEpoch': null,
    'requiresPurchasedInEitherEpoch': null,
    'tags': [
      'numeric'
    ],
    'effects': [
      {
        'type': 'stat',
        'key': 'stardust_gain_add',
        'value': 0.21
      }
    ]
  },
  {
    'id': 'E8A1',
    'epoch': 8,
    'displayName': 'Критическое зажигание',
    'desc': 'Урон звёздного извержения +100%',
    'category': 'direct_mechanic',
    'slot': 'A1',
    'cost': 4700000,
    'goldCost': 0,
    'diamondCost': 0,
    'maxRank': 1,
    'position': [
      66.8,
      -1.8
    ],
    'primaryFamily': 'eruption',
    'bridgeEpochs': null,
    'requiresEpoch': 8,
    'requiresAny': [
      'E8F1'
    ],
    'requiresAnyCount': 1,
    'requiresPurchased': [
      'E6M1'
    ],
    'requiresPurchasedPerEpoch': null,
    'requiresPurchasedInEitherEpoch': null,
    'tags': [
      'direct_mechanic',
      'eruption'
    ],
    'effects': [
      {
        'type': 'param',
        'family': 'eruption',
        'key': 'damage_add',
        'value': 1.0
      }
    ]
  },
  {
    'id': 'E8B1',
    'epoch': 8,
    'displayName': 'Накопление тяжёлых элементов',
    'desc': 'Урон без столкновений +30%; Максимум небесных тел +5%',
    'category': 'direct_mechanic',
    'slot': 'B1',
    'cost': 4200000,
    'goldCost': 0,
    'diamondCost': 0,
    'maxRank': 1,
    'position': [
      66.8,
      1.8
    ],
    'primaryFamily': '',
    'bridgeEpochs': null,
    'requiresEpoch': 8,
    'requiresAny': [
      'E8F3'
    ],
    'requiresAnyCount': 1,
    'requiresPurchased': [],
    'requiresPurchasedPerEpoch': null,
    'requiresPurchasedInEitherEpoch': null,
    'tags': [
      'direct_mechanic'
    ],
    'effects': [
      {
        'type': 'stat',
        'key': 'secondary_damage_add',
        'value': 0.3
      },
      {
        'type': 'stat',
        'key': 'target_cap_add',
        'value': 0.05
      }
    ]
  },
  {
    'id': 'E8M1',
    'epoch': 8,
    'displayName': 'Усиление пульсара',
    'desc': 'Скорострельность пульсара +10%; длительность пульсара +0,6 с',
    'category': 'direct_mechanic',
    'slot': 'M1',
    'cost': 4300000,
    'goldCost': 0,
    'diamondCost': 0,
    'maxRank': 1,
    'position': [
      67.8,
      0.0
    ],
    'primaryFamily': 'cataclysm',
    'bridgeEpochs': null,
    'requiresEpoch': 8,
    'requiresAny': [
      'E8A1'
    ],
    'requiresAnyCount': 1,
    'requiresPurchased': [],
    'requiresPurchasedPerEpoch': null,
    'requiresPurchasedInEitherEpoch': null,
    'tags': [
      'priority_shift',
      'direct_mechanic',
      'cataclysm'
    ],
    'effects': [
      {
        'type': 'param',
        'family': 'cataclysm',
        'key': 'fire_rate_add',
        'value': 0.1
      },
      {
        'type': 'param',
        'family': 'cataclysm',
        'key': 'duration_add',
        'value': 0.6
      }
    ]
  },
  {
    'id': 'E8A2',
    'epoch': 8,
    'displayName': 'Многополярные джеты',
    'desc': 'Дальность джетов пульсара +12%; количество джетов пульсара +1',
    'category': 'direct_mechanic',
    'slot': 'A2',
    'cost': 4500000,
    'goldCost': 0,
    'diamondCost': 0,
    'maxRank': 1,
    'position': [
      68.7,
      -1.6
    ],
    'primaryFamily': 'cataclysm',
    'bridgeEpochs': null,
    'requiresEpoch': 8,
    'requiresAny': [
      'E8M1'
    ],
    'requiresAnyCount': 1,
    'requiresPurchased': [],
    'requiresPurchasedPerEpoch': null,
    'requiresPurchasedInEitherEpoch': null,
    'tags': [
      'direct_mechanic',
      'cataclysm'
    ],
    'effects': [
      {
        'type': 'param',
        'family': 'cataclysm',
        'key': 'jet_reach_add',
        'value': 0.12
      },
      {
        'type': 'param',
        'family': 'cataclysm',
        'key': 'jet_count_add',
        'value': 1.0
      }
    ]
  },
  {
    'id': 'E8B2',
    'epoch': 8,
    'displayName': 'Выброс тяжелых элементов',
    'desc': 'При разрушении тела джетом пульсара с вероятностью 8% создаётся малое золотое тело.',
    'category': 'direct_mechanic',
    'slot': 'B2',
    'cost': 4300000,
    'goldCost': 0,
    'diamondCost': 0,
    'maxRank': 1,
    'position': [
      68.7,
      1.6
    ],
    'primaryFamily': 'gold_diamond',
    'bridgeEpochs': null,
    'requiresEpoch': 8,
    'requiresAny': [
      'E8M1'
    ],
    'requiresAnyCount': 1,
    'requiresPurchased': [],
    'requiresPurchasedPerEpoch': null,
    'requiresPurchasedInEitherEpoch': null,
    'tags': [
      'direct_mechanic',
      'gold_diamond'
    ],
    'effects': [
      {
        'type': 'param',
        'family': 'cataclysm',
        'key': 'debris_rare_share',
        'value': 0.08
      }
    ]
  },
  {
    'id': 'E8A3',
    'epoch': 8,
    'displayName': 'Разветвление джетов',
    'desc': 'Количество джетов пульсара +1',
    'category': 'direct_mechanic',
    'slot': 'A3',
    'cost': 4400000,
    'goldCost': 0,
    'diamondCost': 0,
    'maxRank': 1,
    'position': [
      69.6,
      -2.5
    ],
    'primaryFamily': 'cataclysm',
    'bridgeEpochs': null,
    'requiresEpoch': 8,
    'requiresAny': [
      'E8A2'
    ],
    'requiresAnyCount': 1,
    'requiresPurchased': [],
    'requiresPurchasedPerEpoch': null,
    'requiresPurchasedInEitherEpoch': null,
    'tags': [
      'direct_mechanic',
      'cataclysm'
    ],
    'effects': [
      {
        'type': 'param',
        'family': 'cataclysm',
        'key': 'jet_count_add',
        'value': 1.0
      }
    ]
  },
  {
    'id': 'E8B3',
    'epoch': 8,
    'displayName': 'Каскад импульсов',
    'desc': 'При разрушении тела пульсаром дополнительно вылетает 1 осколок с базовым уроном 110 (усиливается непрямым уроном).',
    'category': 'direct_mechanic',
    'slot': 'B3',
    'cost': 6200000,
    'goldCost': 34000,
    'diamondCost': 0,
    'maxRank': 1,
    'position': [
      69.6,
      2.5
    ],
    'primaryFamily': 'cascade',
    'bridgeEpochs': null,
    'requiresEpoch': 8,
    'requiresAny': [
      'E8B2'
    ],
    'requiresAnyCount': 1,
    'requiresPurchased': [
      'E1M1'
    ],
    'requiresPurchasedPerEpoch': null,
    'requiresPurchasedInEitherEpoch': null,
    'tags': [
      'direct_mechanic',
      'cascade'
    ],
    'effects': [
      {
        'type': 'param',
        'family': 'cataclysm',
        'key': 'kill_cascade_shards',
        'value': 1.0
      },
      {
        'type': 'param',
        'family': 'cataclysm',
        'key': 'kill_cascade_damage',
        'value': 110.0
      }
    ]
  },
  {
    'id': 'E8S1',
    'epoch': 8,
    'displayName': 'Импульсный резонанс',
    'desc': 'Скорострельность пульсара +10%',
    'category': 'synergy',
    'slot': 'S1',
    'cost': 8000000,
    'goldCost': 0,
    'diamondCost': 6,
    'maxRank': 1,
    'position': [
      70.5,
      -1.3
    ],
    'primaryFamily': '',
    'bridgeEpochs': null,
    'requiresEpoch': 8,
    'requiresAny': [
      'E8A2'
    ],
    'requiresAnyCount': 1,
    'requiresPurchased': [
      'E2B2'
    ],
    'requiresPurchasedPerEpoch': null,
    'requiresPurchasedInEitherEpoch': null,
    'tags': [
      'synergy'
    ],
    'effects': [
      {
        'type': 'param',
        'family': 'cataclysm',
        'key': 'fire_rate_add',
        'value': 0.1
      }
    ]
  },
  {
    'id': 'E8S2',
    'epoch': 8,
    'displayName': 'Заряд коллапса',
    'desc': 'Длительность пульсара +1,08 с; дальность джетов пульсара +28%',
    'category': 'synergy',
    'slot': 'S2',
    'cost': 4500000,
    'goldCost': 0,
    'diamondCost': 0,
    'maxRank': 1,
    'position': [
      70.5,
      1.3
    ],
    'primaryFamily': '',
    'bridgeEpochs': null,
    'requiresEpoch': 8,
    'requiresAny': [
      'E8M1'
    ],
    'requiresAnyCount': 1,
    'requiresPurchased': [],
    'requiresPurchasedPerEpoch': null,
    'requiresPurchasedInEitherEpoch': null,
    'tags': [
      'synergy'
    ],
    'effects': [
      {
        'type': 'param',
        'family': 'cataclysm',
        'key': 'duration_add',
        'value': 1.08
      },
      {
        'type': 'param',
        'family': 'cataclysm',
        'key': 'jet_reach_add',
        'value': 0.28
      }
    ]
  },
  {
    'id': 'E8K1',
    'epoch': 8,
    'displayName': 'Давление коллапса',
    'desc': 'Скорострельность пульсара +5%',
    'category': 'big_node',
    'slot': 'K1',
    'cost': 5800000,
    'goldCost': 20500,
    'diamondCost': 0,
    'maxRank': 2,
    'position': [
      71.2,
      0.0
    ],
    'primaryFamily': '',
    'bridgeEpochs': null,
    'requiresEpoch': 8,
    'requiresAny': [
      'E8S2'
    ],
    'requiresAnyCount': 1,
    'requiresPurchased': [],
    'requiresPurchasedPerEpoch': null,
    'requiresPurchasedInEitherEpoch': null,
    'tags': [
      'big_node'
    ],
    'effects': [
      {
        'type': 'param',
        'family': 'cataclysm',
        'key': 'fire_rate_add',
        'value': 0.05
      }
    ]
  },
  {
    'id': 'E8D1',
    'epoch': 8,
    'displayName': 'Сбор импульсов',
    'desc': 'Сила удара +2416',
    'category': 'numeric',
    'slot': 'D1',
    'cost': 1600000,
    'goldCost': 0,
    'diamondCost': 0,
    'maxRank': 1,
    'position': [
      65.8,
      4.4
    ],
    'primaryFamily': '',
    'bridgeEpochs': null,
    'requiresEpoch': 8,
    'requiresAny': [
      'EC8'
    ],
    'requiresAnyCount': 1,
    'requiresPurchased': [],
    'requiresPurchasedPerEpoch': null,
    'requiresPurchasedInEitherEpoch': null,
    'tags': [
      'numeric'
    ],
    'effects': [
      {
        'type': 'stat',
        'key': 'impact_power_add',
        'value': 2416.0
      }
    ]
  },
  {
    'id': 'E8D2',
    'epoch': 8,
    'displayName': 'Связь импульсов',
    'desc': 'Сила удара +2416',
    'category': 'numeric',
    'slot': 'D2',
    'cost': 4700000,
    'goldCost': 0,
    'diamondCost': 0,
    'maxRank': 1,
    'position': [
      68.8,
      4.4
    ],
    'primaryFamily': '',
    'bridgeEpochs': null,
    'requiresEpoch': 8,
    'requiresAny': [
      'E8V0'
    ],
    'requiresAnyCount': 1,
    'requiresPurchased': [],
    'requiresPurchasedPerEpoch': null,
    'requiresPurchasedInEitherEpoch': null,
    'tags': [
      'numeric'
    ],
    'effects': [
      {
        'type': 'stat',
        'key': 'impact_power_add',
        'value': 2416.0
      }
    ]
  },
  {
    'id': 'E8D3',
    'epoch': 8,
    'displayName': 'Импульсный прорыв',
    'desc': 'Сила удара +2416',
    'category': 'numeric',
    'slot': 'D3',
    'cost': 8900000,
    'goldCost': 41000,
    'diamondCost': 0,
    'maxRank': 1,
    'position': [
      71.2,
      4.4
    ],
    'primaryFamily': '',
    'bridgeEpochs': null,
    'requiresEpoch': 8,
    'requiresAny': [
      'E8V1'
    ],
    'requiresAnyCount': 1,
    'requiresPurchased': [],
    'requiresPurchasedPerEpoch': null,
    'requiresPurchasedInEitherEpoch': null,
    'tags': [
      'numeric'
    ],
    'effects': [
      {
        'type': 'stat',
        'key': 'impact_power_add',
        'value': 2416.0
      }
    ]
  },
  {
    'id': 'E8V0',
    'epoch': 8,
    'displayName': 'Расширение масштаба',
    'desc': 'Размер небесного тела врага +1; разрушение даёт больше ресурсов и массы',
    'category': 'direct_mechanic',
    'slot': 'V0',
    'cost': 2600000,
    'goldCost': 0,
    'diamondCost': 0,
    'maxRank': 1,
    'position': [
      67.6,
      0.0
    ],
    'primaryFamily': '',
    'bridgeEpochs': null,
    'requiresEpoch': 8,
    'requiresAny': [
      'E8D1'
    ],
    'requiresAnyCount': 1,
    'requiresPurchased': [],
    'requiresPurchasedPerEpoch': null,
    'requiresPurchasedInEitherEpoch': null,
    'tags': [
      'direct_mechanic'
    ],
    'effects': [
      {
        'type': 'stat',
        'key': 'size_cap_add',
        'value': 1.0
      }
    ]
  },
  {
    'id': 'E8V1',
    'epoch': 8,
    'displayName': 'Скачок масштаба',
    'desc': 'Размер небесного тела врага +1; разрушение даёт больше ресурсов и массы',
    'category': 'direct_mechanic',
    'slot': 'V1',
    'cost': 5100000,
    'goldCost': 0,
    'diamondCost': 0,
    'maxRank': 1,
    'position': [
      70.0,
      0.0
    ],
    'primaryFamily': '',
    'bridgeEpochs': null,
    'requiresEpoch': 8,
    'requiresAny': [
      'E8D2'
    ],
    'requiresAnyCount': 1,
    'requiresPurchased': [],
    'requiresPurchasedPerEpoch': null,
    'requiresPurchasedInEitherEpoch': null,
    'tags': [
      'direct_mechanic'
    ],
    'effects': [
      {
        'type': 'stat',
        'key': 'size_cap_add',
        'value': 1.0
      }
    ]
  },
  {
    'id': 'E8S3',
    'epoch': 8,
    'displayName': 'Поток кристаллической пыли',
    'desc': 'В потоках материи могут появляться алмазные тела.',
    'category': 'synergy',
    'slot': 'S1',
    'cost': 4100000,
    'goldCost': 0,
    'diamondCost': 3,
    'maxRank': 1,
    'position': [
      68.8,
      3.8
    ],
    'primaryFamily': '',
    'bridgeEpochs': null,
    'requiresEpoch': 8,
    'requiresAny': [
      'EC8'
    ],
    'requiresAnyCount': 1,
    'requiresPurchased': [
      'E7M2',
      'E0M1'
    ],
    'requiresPurchasedPerEpoch': null,
    'requiresPurchasedInEitherEpoch': null,
    'tags': [
      'synergy'
    ],
    'effects': [
      {
        'type': 'param',
        'family': 'gold_diamond',
        'key': 'stream_diamond_enabled',
        'value': 1.0
      }
    ]
  },
  {
    'id': 'E8S4',
    'epoch': 8,
    'displayName': 'Корона углеродных кристаллов',
    'desc': 'При попадании звёздного выброса по алмазному телу урон выбросов удваивается (+100%) на 20 с.',
    'category': 'synergy',
    'slot': 'S2',
    'cost': 4100000,
    'goldCost': 0,
    'diamondCost': 3,
    'maxRank': 1,
    'position': [
      70.3,
      3.8
    ],
    'primaryFamily': '',
    'bridgeEpochs': null,
    'requiresEpoch': 8,
    'requiresAny': [
      'EC8'
    ],
    'requiresAnyCount': 1,
    'requiresPurchased': [
      'E7M2',
      'E6M1'
    ],
    'requiresPurchasedPerEpoch': null,
    'requiresPurchasedInEitherEpoch': null,
    'tags': [
      'synergy'
    ],
    'effects': [
      {
        'type': 'param',
        'family': 'eruption',
        'key': 'hit_diamond_damage_add',
        'value': 1.0
      }
    ]
  },
  {
    'id': 'E9F1',
    'epoch': 9,
    'displayName': 'Обогащение массы',
    'desc': 'Набор массы +227%',
    'category': 'numeric',
    'slot': 'F1',
    'cost': 28000000,
    'goldCost': 0,
    'diamondCost': 0,
    'maxRank': 1,
    'position': [
      73.0,
      1.5
    ],
    'primaryFamily': '',
    'bridgeEpochs': null,
    'requiresEpoch': 9,
    'requiresAny': [
      'EC9'
    ],
    'requiresAnyCount': 1,
    'requiresPurchased': [],
    'requiresPurchasedPerEpoch': null,
    'requiresPurchasedInEitherEpoch': null,
    'tags': [
      'numeric'
    ],
    'effects': [
      {
        'type': 'stat',
        'key': 'mass_gain_add',
        'value': 2.27
      }
    ]
  },
  {
    'id': 'E9F2',
    'epoch': 9,
    'displayName': 'Звёздное скопление',
    'desc': 'Лимит небесных тел на поле +45,75%',
    'category': 'numeric',
    'slot': 'F2',
    'cost': 20000000,
    'goldCost': 0,
    'diamondCost': 0,
    'maxRank': 1,
    'position': [
      73.0,
      -1.5
    ],
    'primaryFamily': '',
    'bridgeEpochs': null,
    'requiresEpoch': 9,
    'requiresAny': [
      'EC9'
    ],
    'requiresAnyCount': 1,
    'requiresPurchased': [],
    'requiresPurchasedPerEpoch': null,
    'requiresPurchasedInEitherEpoch': null,
    'tags': [
      'numeric'
    ],
    'effects': [
      {
        'type': 'stat',
        'key': 'target_cap_add',
        'value': 0.4575
      }
    ]
  },
  {
    'id': 'E9F3',
    'epoch': 9,
    'displayName': 'Освобождение от инерции',
    'desc': 'Максимальная скорость +28,95%',
    'category': 'numeric',
    'slot': 'F3',
    'cost': 20000000,
    'goldCost': 0,
    'diamondCost': 0,
    'maxRank': 1,
    'position': [
      73.0,
      0.0
    ],
    'primaryFamily': '',
    'bridgeEpochs': null,
    'requiresEpoch': 9,
    'requiresAny': [
      'EC9'
    ],
    'requiresAnyCount': 1,
    'requiresPurchased': [],
    'requiresPurchasedPerEpoch': null,
    'requiresPurchasedInEitherEpoch': null,
    'tags': [
      'numeric'
    ],
    'effects': [
      {
        'type': 'stat',
        'key': 'max_speed_add',
        'value': 0.2895
      }
    ]
  },
  {
    'id': 'E9F4',
    'epoch': 9,
    'displayName': 'Обогащение звёздной пыли',
    'desc': 'Доход звёздной пыли +132%',
    'category': 'numeric',
    'slot': 'F4',
    'cost': 32000000,
    'goldCost': 0,
    'diamondCost': 0,
    'maxRank': 1,
    'position': [
      73.0,
      3.0
    ],
    'primaryFamily': '',
    'bridgeEpochs': null,
    'requiresEpoch': 9,
    'requiresAny': [
      'EC9'
    ],
    'requiresAnyCount': 1,
    'requiresPurchased': [],
    'requiresPurchasedPerEpoch': null,
    'requiresPurchasedInEitherEpoch': null,
    'tags': [
      'numeric'
    ],
    'effects': [
      {
        'type': 'stat',
        'key': 'stardust_gain_add',
        'value': 1.32
      }
    ]
  },
  {
    'id': 'E9A1',
    'epoch': 9,
    'displayName': 'Дальнее притяжение',
    'desc': 'Радиус притяжения +161,33%; Недействующий закон: Предел Чандрасекара',
    'category': 'numeric',
    'slot': 'A1',
    'cost': 25000000,
    'goldCost': 0,
    'diamondCost': 0,
    'maxRank': 1,
    'position': [
      75.0,
      -3.0
    ],
    'primaryFamily': '',
    'bridgeEpochs': null,
    'requiresEpoch': 9,
    'requiresAny': [
      'E9F5',
      'E9F3'
    ],
    'requiresAnyCount': 2,
    'requiresPurchased': [],
    'requiresPurchasedPerEpoch': null,
    'requiresPurchasedInEitherEpoch': null,
    'tags': [
      'numeric'
    ],
    'effects': [
      {
        'type': 'stat',
        'key': 'absorb_radius_add',
        'value': 1.61333333333333
      },
      {
        'type': 'param',
        'family': 'misc',
        'key': 'm9_disable_pulsar',
        'value': 1.0
      }
    ]
  },
  {
    'id': 'E9B1',
    'epoch': 9,
    'displayName': 'Уплотнение звёзд',
    'desc': 'Лимит небесных тел на поле +64,05%',
    'category': 'numeric',
    'slot': 'B1',
    'cost': 30000000,
    'goldCost': 0,
    'diamondCost': 0,
    'maxRank': 1,
    'position': [
      75.0,
      -1.5
    ],
    'primaryFamily': '',
    'bridgeEpochs': null,
    'requiresEpoch': 9,
    'requiresAny': [
      'E9F2'
    ],
    'requiresAnyCount': 1,
    'requiresPurchased': [],
    'requiresPurchasedPerEpoch': null,
    'requiresPurchasedInEitherEpoch': null,
    'tags': [
      'numeric'
    ],
    'effects': [
      {
        'type': 'stat',
        'key': 'target_cap_add',
        'value': 0.6405
      }
    ]
  },
  {
    'id': 'E9M1',
    'epoch': 9,
    'displayName': 'Гравитация дальнего космоса',
    'desc': 'Радиус притяжения +161,33%; Недействующий закон: Уравнения Максвелла',
    'category': 'numeric',
    'slot': 'M1',
    'cost': 68000000,
    'goldCost': 0,
    'diamondCost': 0,
    'maxRank': 1,
    'position': [
      77.0,
      -3.0
    ],
    'primaryFamily': '',
    'bridgeEpochs': null,
    'requiresEpoch': 9,
    'requiresAny': [
      'E9V0',
      'E9A2'
    ],
    'requiresAnyCount': 2,
    'requiresPurchased': [],
    'requiresPurchasedPerEpoch': null,
    'requiresPurchasedInEitherEpoch': null,
    'tags': [
      'numeric'
    ],
    'effects': [
      {
        'type': 'stat',
        'key': 'absorb_radius_add',
        'value': 1.61333333333333
      },
      {
        'type': 'param',
        'family': 'misc',
        'key': 'm9_disable_em',
        'value': 1.0
      }
    ]
  },
  {
    'id': 'E9A2',
    'epoch': 9,
    'displayName': 'Конденсация массы',
    'desc': 'Набор массы +227%',
    'category': 'numeric',
    'slot': 'A2',
    'cost': 66000000,
    'goldCost': 0,
    'diamondCost': 0,
    'maxRank': 1,
    'position': [
      75.0,
      1.5
    ],
    'primaryFamily': '',
    'bridgeEpochs': null,
    'requiresEpoch': 9,
    'requiresAny': [
      'E9F1'
    ],
    'requiresAnyCount': 1,
    'requiresPurchased': [],
    'requiresPurchasedPerEpoch': null,
    'requiresPurchasedInEitherEpoch': null,
    'tags': [
      'numeric'
    ],
    'effects': [
      {
        'type': 'stat',
        'key': 'mass_gain_add',
        'value': 2.27
      }
    ]
  },
  {
    'id': 'E9B2',
    'epoch': 9,
    'displayName': 'Накопление звёздной пыли',
    'desc': 'Доход звёздной пыли +132%',
    'category': 'numeric',
    'slot': 'B2',
    'cost': 72000000,
    'goldCost': 0,
    'diamondCost': 0,
    'maxRank': 1,
    'position': [
      75.0,
      3.0
    ],
    'primaryFamily': '',
    'bridgeEpochs': null,
    'requiresEpoch': 9,
    'requiresAny': [
      'E9F4'
    ],
    'requiresAnyCount': 1,
    'requiresPurchased': [],
    'requiresPurchasedPerEpoch': null,
    'requiresPurchasedInEitherEpoch': null,
    'tags': [
      'numeric'
    ],
    'effects': [
      {
        'type': 'stat',
        'key': 'stardust_gain_add',
        'value': 1.32
      }
    ]
  },
  {
    'id': 'E9A3',
    'epoch': 9,
    'displayName': 'Навигация искривления',
    'desc': 'Максимальная скорость +38,6%',
    'category': 'numeric',
    'slot': 'A3',
    'cost': 47000000,
    'goldCost': 0,
    'diamondCost': 0,
    'maxRank': 1,
    'position': [
      77.0,
      0.0
    ],
    'primaryFamily': '',
    'bridgeEpochs': null,
    'requiresEpoch': 9,
    'requiresAny': [
      'E9F3',
      'E9A1'
    ],
    'requiresAnyCount': 2,
    'requiresPurchased': [],
    'requiresPurchasedPerEpoch': null,
    'requiresPurchasedInEitherEpoch': null,
    'tags': [
      'numeric'
    ],
    'effects': [
      {
        'type': 'stat',
        'key': 'max_speed_add',
        'value': 0.386
      }
    ]
  },
  {
    'id': 'E9V0',
    'epoch': 9,
    'displayName': 'Расширение масштаба',
    'desc': 'Размер вражеских тел +1 (больше пыли и массы при разрушении); Недействующий закон: Гравитационное излучение',
    'category': 'numeric',
    'slot': 'V0',
    'cost': 33000000,
    'goldCost': 0,
    'diamondCost': 0,
    'maxRank': 1,
    'position': [
      75.0,
      0.0
    ],
    'primaryFamily': '',
    'bridgeEpochs': null,
    'requiresEpoch': 9,
    'requiresAny': [
      'E9A1',
      'E9B1'
    ],
    'requiresAnyCount': 2,
    'requiresPurchased': [],
    'requiresPurchasedPerEpoch': null,
    'requiresPurchasedInEitherEpoch': null,
    'tags': [
      'numeric'
    ],
    'effects': [
      {
        'type': 'stat',
        'key': 'size_cap_add',
        'value': 1.0
      },
      {
        'type': 'param',
        'family': 'misc',
        'key': 'm9_disable_gravity',
        'value': 1.0
      }
    ]
  },
  {
    'id': 'E9V1',
    'epoch': 9,
    'displayName': 'Скачок масштаба',
    'desc': 'Размер небесного тела врага +1; разрушение даёт больше ресурсов и массы',
    'category': 'numeric',
    'slot': 'V1',
    'cost': 80000000,
    'goldCost': 0,
    'diamondCost': 0,
    'maxRank': 1,
    'position': [
      79.0,
      0.0
    ],
    'primaryFamily': '',
    'bridgeEpochs': null,
    'requiresEpoch': 9,
    'requiresAny': [
      'E9M1',
      'E9B2'
    ],
    'requiresAnyCount': 2,
    'requiresPurchased': [],
    'requiresPurchasedPerEpoch': null,
    'requiresPurchasedInEitherEpoch': null,
    'tags': [
      'numeric'
    ],
    'effects': [
      {
        'type': 'stat',
        'key': 'size_cap_add',
        'value': 1.0
      }
    ]
  },
  {
    'id': 'U01',
    'epoch': 0,
    'displayName': 'Первая секундная стрелка',
    'desc': 'Бонус к начальному времени +1,5 с',
    'category': 'numeric',
    'slot': 'U',
    'cost': 22,
    'goldCost': 0,
    'diamondCost': 0,
    'maxRank': 1,
    'position': [
      0.0,
      8.2
    ],
    'primaryFamily': '',
    'bridgeEpochs': null,
    'requiresEpoch': 0,
    'requiresAny': [
      'E0M1'
    ],
    'requiresAnyCount': 1,
    'requiresPurchased': [],
    'requiresPurchasedPerEpoch': null,
    'requiresPurchasedInEitherEpoch': null,
    'tags': [
      'numeric',
      'trunk'
    ],
    'effects': [
      {
        'type': 'stat',
        'key': 'base_time_add',
        'value': 1.5
      }
    ]
  },
  {
    'id': 'U02',
    'epoch': 0,
    'displayName': 'Давление в ядре',
    'desc': 'Уменьшение замедления при столкновении +10%',
    'category': 'numeric',
    'slot': 'U',
    'cost': 29,
    'goldCost': 0,
    'diamondCost': 0,
    'maxRank': 1,
    'position': [
      1.7,
      8.2
    ],
    'primaryFamily': '',
    'bridgeEpochs': null,
    'requiresEpoch': 0,
    'requiresAny': [
      'U01'
    ],
    'requiresAnyCount': 1,
    'requiresPurchased': [],
    'requiresPurchasedPerEpoch': null,
    'requiresPurchasedInEitherEpoch': null,
    'tags': [
      'numeric',
      'trunk'
    ],
    'effects': [
      {
        'type': 'stat',
        'key': 'speed_retention_add',
        'value': 0.1
      }
    ]
  },
  {
    'id': 'U03',
    'epoch': 0,
    'displayName': 'Конденсация пыли',
    'desc': 'Прирост массы +23%',
    'category': 'numeric',
    'slot': 'U',
    'cost': 29,
    'goldCost': 0,
    'diamondCost': 0,
    'maxRank': 1,
    'position': [
      4.0,
      -3.3
    ],
    'primaryFamily': '',
    'bridgeEpochs': null,
    'requiresEpoch': 0,
    'requiresAny': [
      'E0A2'
    ],
    'requiresAnyCount': 1,
    'requiresPurchased': [],
    'requiresPurchasedPerEpoch': null,
    'requiresPurchasedInEitherEpoch': null,
    'tags': [
      'numeric',
      'trunk'
    ],
    'effects': [
      {
        'type': 'stat',
        'key': 'mass_gain_add',
        'value': 0.23
      }
    ]
  },
  {
    'id': 'U04',
    'epoch': 0,
    'displayName': 'Распространённость элементов',
    'desc': 'Доход звёздной пыли +38%',
    'category': 'numeric',
    'slot': 'U',
    'cost': 40,
    'goldCost': 0,
    'diamondCost': 0,
    'maxRank': 1,
    'position': [
      5.1,
      8.2
    ],
    'primaryFamily': '',
    'bridgeEpochs': null,
    'requiresEpoch': 0,
    'requiresAny': [
      'U02'
    ],
    'requiresAnyCount': 1,
    'requiresPurchased': [],
    'requiresPurchasedPerEpoch': null,
    'requiresPurchasedInEitherEpoch': null,
    'tags': [
      'numeric',
      'trunk'
    ],
    'effects': [
      {
        'type': 'stat',
        'key': 'stardust_gain_add',
        'value': 0.38
      }
    ]
  },
  {
    'id': 'U05',
    'epoch': 2,
    'displayName': 'Вторая секундная стрелка',
    'desc': 'Бонус к начальному времени +1,5 с',
    'category': 'numeric',
    'slot': 'U',
    'cost': 520,
    'goldCost': 0,
    'diamondCost': 0,
    'maxRank': 1,
    'position': [
      16.0,
      8.2
    ],
    'primaryFamily': '',
    'bridgeEpochs': null,
    'requiresEpoch': 2,
    'requiresAny': [
      'U03'
    ],
    'requiresAnyCount': 1,
    'requiresPurchased': [],
    'requiresPurchasedPerEpoch': null,
    'requiresPurchasedInEitherEpoch': null,
    'tags': [
      'numeric',
      'trunk'
    ],
    'effects': [
      {
        'type': 'stat',
        'key': 'base_time_add',
        'value': 1.5
      }
    ]
  },
  {
    'id': 'U06',
    'epoch': 2,
    'displayName': 'Смягчение столкновений',
    'desc': 'Уменьшение замедления при столкновении +8%',
    'category': 'numeric',
    'slot': 'U',
    'cost': 1000,
    'goldCost': 0,
    'diamondCost': 0,
    'maxRank': 1,
    'position': [
      17.7,
      8.2
    ],
    'primaryFamily': '',
    'bridgeEpochs': null,
    'requiresEpoch': 2,
    'requiresAny': [
      'U05'
    ],
    'requiresAnyCount': 1,
    'requiresPurchased': [],
    'requiresPurchasedPerEpoch': null,
    'requiresPurchasedInEitherEpoch': null,
    'tags': [
      'numeric',
      'trunk'
    ],
    'effects': [
      {
        'type': 'stat',
        'key': 'speed_retention_add',
        'value': 0.08
      }
    ]
  },
  {
    'id': 'U07',
    'epoch': 2,
    'displayName': 'Вторичное возбуждение',
    'desc': 'Непрямой урон +18%',
    'category': 'numeric',
    'slot': 'U',
    'cost': 1300,
    'goldCost': 0,
    'diamondCost': 0,
    'maxRank': 1,
    'position': [
      19.4,
      8.2
    ],
    'primaryFamily': '',
    'bridgeEpochs': null,
    'requiresEpoch': 2,
    'requiresAny': [
      'U05'
    ],
    'requiresAnyCount': 1,
    'requiresPurchased': [
      'E1M1'
    ],
    'requiresPurchasedPerEpoch': null,
    'requiresPurchasedInEitherEpoch': null,
    'tags': [
      'numeric',
      'trunk'
    ],
    'effects': [
      {
        'type': 'stat',
        'key': 'secondary_damage_add',
        'value': 0.18
      }
    ]
  },
  {
    'id': 'U08',
    'epoch': 2,
    'displayName': 'Плотное звездное поле',
    'desc': 'Максимум небесных тел +8%',
    'category': 'numeric',
    'slot': 'U',
    'cost': 1700,
    'goldCost': 0,
    'diamondCost': 0,
    'maxRank': 1,
    'position': [
      21.1,
      8.2
    ],
    'primaryFamily': '',
    'bridgeEpochs': null,
    'requiresEpoch': 2,
    'requiresAny': [
      'U06'
    ],
    'requiresAnyCount': 1,
    'requiresPurchased': [],
    'requiresPurchasedPerEpoch': null,
    'requiresPurchasedInEitherEpoch': null,
    'tags': [
      'numeric',
      'trunk'
    ],
    'effects': [
      {
        'type': 'stat',
        'key': 'target_cap_add',
        'value': 0.08
      }
    ]
  },
  {
    'id': 'U09',
    'epoch': 4,
    'displayName': 'Третья секундная стрелка',
    'desc': 'Бонус к начальному времени +1,5 с',
    'category': 'numeric',
    'slot': 'U',
    'cost': 11000,
    'goldCost': 0,
    'diamondCost': 0,
    'maxRank': 1,
    'position': [
      32.0,
      8.2
    ],
    'primaryFamily': '',
    'bridgeEpochs': null,
    'requiresEpoch': 4,
    'requiresAny': [
      'U07'
    ],
    'requiresAnyCount': 1,
    'requiresPurchased': [],
    'requiresPurchasedPerEpoch': null,
    'requiresPurchasedInEitherEpoch': null,
    'tags': [
      'numeric',
      'trunk'
    ],
    'effects': [
      {
        'type': 'stat',
        'key': 'base_time_add',
        'value': 1.5
      }
    ]
  },
  {
    'id': 'U10',
    'epoch': 4,
    'displayName': 'Гравитационное сжатие',
    'desc': 'Прирост массы +23%',
    'category': 'numeric',
    'slot': 'U',
    'cost': 20000,
    'goldCost': 0,
    'diamondCost': 0,
    'maxRank': 1,
    'position': [
      33.7,
      8.2
    ],
    'primaryFamily': '',
    'bridgeEpochs': null,
    'requiresEpoch': 4,
    'requiresAny': [
      'U09'
    ],
    'requiresAnyCount': 1,
    'requiresPurchased': [],
    'requiresPurchasedPerEpoch': null,
    'requiresPurchasedInEitherEpoch': null,
    'tags': [
      'numeric',
      'trunk'
    ],
    'effects': [
      {
        'type': 'stat',
        'key': 'mass_gain_add',
        'value': 0.23
      }
    ]
  },
  {
    'id': 'U11',
    'epoch': 4,
    'displayName': 'Время когерентности',
    'desc': 'Время продолжения комбо +1 с',
    'category': 'numeric',
    'slot': 'U',
    'cost': 21000,
    'goldCost': 0,
    'diamondCost': 0,
    'maxRank': 1,
    'position': [
      35.4,
      8.2
    ],
    'primaryFamily': '',
    'bridgeEpochs': null,
    'requiresEpoch': 4,
    'requiresAny': [
      'U09'
    ],
    'requiresAnyCount': 1,
    'requiresPurchased': [],
    'requiresPurchasedPerEpoch': null,
    'requiresPurchasedInEitherEpoch': null,
    'tags': [
      'numeric',
      'trunk'
    ],
    'effects': [
      {
        'type': 'stat',
        'key': 'chain_window_add',
        'value': 1.0
      }
    ]
  },
  {
    'id': 'U12',
    'epoch': 1,
    'displayName': 'Кристаллизация времени',
    'desc': 'Разрушение тела с шансом 15% добавляет 0,2 с к таймеру; не более 5 с за забег',
    'category': 'numeric',
    'slot': 'U',
    'cost': 220,
    'goldCost': 0,
    'diamondCost': 0,
    'maxRank': 1,
    'position': [
      8.0,
      8.2
    ],
    'primaryFamily': '',
    'bridgeEpochs': null,
    'requiresEpoch': 1,
    'requiresAny': [
      'E1M1'
    ],
    'requiresAnyCount': 1,
    'requiresPurchased': [],
    'requiresPurchasedPerEpoch': null,
    'requiresPurchasedInEitherEpoch': null,
    'tags': [
      'numeric',
      'trunk'
    ],
    'effects': [
      {
        'type': 'param',
        'family': 'misc',
        'key': 'time_gain_chance',
        'value': 0.15
      },
      {
        'type': 'param',
        'family': 'misc',
        'key': 'time_gain_sec',
        'value': 0.2
      }
    ]
  },
  {
    'id': 'U13',
    'epoch': 6,
    'displayName': 'Четвёртая секундная стрелка',
    'desc': 'Бонус к начальному времени +1,5 с',
    'category': 'numeric',
    'slot': 'U',
    'cost': 140000,
    'goldCost': 0,
    'diamondCost': 0,
    'maxRank': 1,
    'position': [
      48.0,
      8.2
    ],
    'primaryFamily': '',
    'bridgeEpochs': null,
    'requiresEpoch': 6,
    'requiresAny': [
      'U11'
    ],
    'requiresAnyCount': 1,
    'requiresPurchased': [],
    'requiresPurchasedPerEpoch': null,
    'requiresPurchasedInEitherEpoch': null,
    'tags': [
      'numeric',
      'trunk'
    ],
    'effects': [
      {
        'type': 'stat',
        'key': 'base_time_add',
        'value': 1.5
      }
    ]
  },
  {
    'id': 'U14',
    'epoch': 6,
    'displayName': 'Расширение звёздного поля',
    'desc': 'Максимум небесных тел +5%',
    'category': 'numeric',
    'slot': 'U',
    'cost': 300000,
    'goldCost': 0,
    'diamondCost': 0,
    'maxRank': 1,
    'position': [
      49.7,
      8.2
    ],
    'primaryFamily': '',
    'bridgeEpochs': null,
    'requiresEpoch': 6,
    'requiresAny': [
      'U13'
    ],
    'requiresAnyCount': 1,
    'requiresPurchased': [],
    'requiresPurchasedPerEpoch': null,
    'requiresPurchasedInEitherEpoch': null,
    'tags': [
      'numeric',
      'trunk'
    ],
    'effects': [
      {
        'type': 'stat',
        'key': 'target_cap_add',
        'value': 0.05
      }
    ]
  },
  {
    'id': 'U15',
    'epoch': 6,
    'displayName': 'Высокоэнергетическая обратная связь',
    'desc': 'При достижении отметки на шкале массы: прирост звёздной пыли +25%, прирост массы +25% на 10 с',
    'category': 'numeric',
    'slot': 'U',
    'cost': 460000,
    'goldCost': 0,
    'diamondCost': 0,
    'maxRank': 1,
    'position': [
      51.4,
      8.2
    ],
    'primaryFamily': '',
    'bridgeEpochs': null,
    'requiresEpoch': 6,
    'requiresAny': [
      'U14'
    ],
    'requiresAnyCount': 1,
    'requiresPurchased': [],
    'requiresPurchasedPerEpoch': null,
    'requiresPurchasedInEitherEpoch': null,
    'tags': [
      'numeric',
      'trunk'
    ],
    'effects': [
      {
        'type': 'param',
        'family': 'misc',
        'key': 'growth_gain_add',
        'value': 0.25
      },
      {
        'type': 'param',
        'family': 'misc',
        'key': 'growth_gain_sec',
        'value': 10.0
      }
    ]
  },
  {
    'id': 'U16',
    'epoch': 8,
    'displayName': 'Адаптация сингулярности',
    'desc': 'Сила удара +15%; доход звёздной пыли +15%; набор массы +15%',
    'category': 'numeric',
    'slot': 'U',
    'cost': 3800000,
    'goldCost': 0,
    'diamondCost': 0,
    'maxRank': 1,
    'position': [
      64.0,
      8.2
    ],
    'primaryFamily': '',
    'bridgeEpochs': null,
    'requiresEpoch': 8,
    'requiresAny': [
      'U15'
    ],
    'requiresAnyCount': 1,
    'requiresPurchased': [],
    'requiresPurchasedPerEpoch': null,
    'requiresPurchasedInEitherEpoch': null,
    'tags': [
      'numeric',
      'trunk'
    ],
    'effects': [
      {
        'type': 'stat',
        'key': 'impact_power_mult_add',
        'value': 0.15
      },
      {
        'type': 'stat',
        'key': 'stardust_gain_add',
        'value': 0.15
      },
      {
        'type': 'stat',
        'key': 'mass_gain_add',
        'value': 0.15
      }
    ]
  },
  {
    'id': 'U17',
    'epoch': 0,
    'displayName': 'Более плотные потоки',
    'desc': 'Скорость появления небесных тел в потоках материи +25%',
    'category': 'numeric',
    'slot': 'U',
    'cost': 35,
    'goldCost': 0,
    'diamondCost': 0,
    'maxRank': 1,
    'position': [
      6.8,
      8.2
    ],
    'primaryFamily': '',
    'bridgeEpochs': null,
    'requiresEpoch': 0,
    'requiresAny': [
      'E0A2'
    ],
    'requiresAnyCount': 1,
    'requiresPurchased': [],
    'requiresPurchasedPerEpoch': null,
    'requiresPurchasedInEitherEpoch': null,
    'tags': [
      'numeric',
      'trunk'
    ],
    'effects': [
      {
        'type': 'param',
        'family': 'matter_stream',
        'key': 'density_add',
        'value': 0.25
      }
    ]
  },
  {
    'id': 'U18',
    'epoch': 4,
    'displayName': 'Критическое штабелирование',
    'desc': 'Урон без столкновений +20%',
    'category': 'numeric',
    'slot': 'U',
    'cost': 38000,
    'goldCost': 0,
    'diamondCost': 0,
    'maxRank': 1,
    'position': [
      37.1,
      8.2
    ],
    'primaryFamily': '',
    'bridgeEpochs': null,
    'requiresEpoch': 4,
    'requiresAny': [
      'U10'
    ],
    'requiresAnyCount': 1,
    'requiresPurchased': [],
    'requiresPurchasedPerEpoch': null,
    'requiresPurchasedInEitherEpoch': null,
    'tags': [
      'numeric',
      'trunk'
    ],
    'effects': [
      {
        'type': 'stat',
        'key': 'secondary_damage_add',
        'value': 0.2
      }
    ]
  },
  {
    'id': 'U19',
    'epoch': 8,
    'displayName': 'Вечная секунда',
    'desc': 'Бонус к начальному времени +1,5 с',
    'category': 'numeric',
    'slot': 'U',
    'cost': 4100000,
    'goldCost': 0,
    'diamondCost': 0,
    'maxRank': 1,
    'position': [
      65.7,
      8.2
    ],
    'primaryFamily': '',
    'bridgeEpochs': null,
    'requiresEpoch': 8,
    'requiresAny': [
      'U18'
    ],
    'requiresAnyCount': 1,
    'requiresPurchased': [],
    'requiresPurchasedPerEpoch': null,
    'requiresPurchasedInEitherEpoch': null,
    'tags': [
      'numeric',
      'trunk'
    ],
    'effects': [
      {
        'type': 'stat',
        'key': 'base_time_add',
        'value': 1.5
      }
    ]
  },
  {
    'id': 'U21',
    'epoch': 3,
    'displayName': 'Конденсация песков времени',
    'desc': 'Предел добавленного времени за забег +2 с',
    'category': 'numeric',
    'slot': 'U',
    'cost': 7400,
    'goldCost': 0,
    'diamondCost': 0,
    'maxRank': 1,
    'position': [
      24.0,
      8.2
    ],
    'primaryFamily': '',
    'bridgeEpochs': null,
    'requiresEpoch': 3,
    'requiresAny': [
      'U12'
    ],
    'requiresAnyCount': 1,
    'requiresPurchased': [],
    'requiresPurchasedPerEpoch': null,
    'requiresPurchasedInEitherEpoch': null,
    'tags': [
      'numeric',
      'trunk'
    ],
    'effects': [
      {
        'type': 'param',
        'family': 'misc',
        'key': 'time_gain_cap_add',
        'value': 2.0
      }
    ]
  },
  {
    'id': 'U24',
    'epoch': 5,
    'displayName': 'Плотный поток песков времени',
    'desc': 'Предел добавленного времени за забег +3 с',
    'category': 'numeric',
    'slot': 'U',
    'cost': 78000,
    'goldCost': 0,
    'diamondCost': 0,
    'maxRank': 1,
    'position': [
      40.0,
      8.2
    ],
    'primaryFamily': '',
    'bridgeEpochs': null,
    'requiresEpoch': 5,
    'requiresAny': [
      'U21'
    ],
    'requiresAnyCount': 1,
    'requiresPurchased': [],
    'requiresPurchasedPerEpoch': null,
    'requiresPurchasedInEitherEpoch': null,
    'tags': [
      'numeric',
      'trunk'
    ],
    'effects': [
      {
        'type': 'param',
        'family': 'misc',
        'key': 'time_gain_cap_add',
        'value': 3.0
      }
    ]
  },
  {
    'id': 'U28',
    'epoch': 7,
    'displayName': 'Всплеск песков времени',
    'desc': 'Предел добавленного времени за забег +4 с',
    'category': 'numeric',
    'slot': 'U',
    'cost': 1100000,
    'goldCost': 0,
    'diamondCost': 0,
    'maxRank': 1,
    'position': [
      56.0,
      8.2
    ],
    'primaryFamily': '',
    'bridgeEpochs': null,
    'requiresEpoch': 7,
    'requiresAny': [
      'U24'
    ],
    'requiresAnyCount': 1,
    'requiresPurchased': [],
    'requiresPurchasedPerEpoch': null,
    'requiresPurchasedInEitherEpoch': null,
    'tags': [
      'numeric',
      'trunk'
    ],
    'effects': [
      {
        'type': 'param',
        'family': 'misc',
        'key': 'time_gain_cap_add',
        'value': 4.0
      }
    ]
  },
  {
    'id': 'U29',
    'epoch': 9,
    'displayName': 'Вечные пески времени',
    'desc': 'Снимает ограничение на суммарное продление времени за забег.',
    'category': 'big_node',
    'slot': 'K1',
    'cost': 82000000,
    'goldCost': 0,
    'diamondCost': 0,
    'maxRank': 1,
    'position': [
      83.0,
      0.0
    ],
    'primaryFamily': '',
    'bridgeEpochs': null,
    'requiresEpoch': 9,
    'requiresAny': [
      'X24',
      'E9V1',
      'E9A3',
      'E9A2',
      'E9B2',
      'U12',
      'E9D2'
    ],
    'requiresAnyCount': 7,
    'requiresPurchased': [],
    'requiresPurchasedPerEpoch': null,
    'requiresPurchasedInEitherEpoch': null,
    'tags': [
      'big_node'
    ],
    'effects': [
      {
        'type': 'param',
        'family': 'misc',
        'key': 'time_gain_unlimited',
        'value': 1.0
      }
    ]
  },
  {
    'id': 'U20',
    'epoch': 0,
    'displayName': 'Бесконечная пыльная полоса',
    'desc': 'Продолжительность потока материи +2 с',
    'category': 'numeric',
    'slot': 'U',
    'cost': 35,
    'goldCost': 0,
    'diamondCost': 0,
    'maxRank': 1,
    'position': [
      8.5,
      8.2
    ],
    'primaryFamily': '',
    'bridgeEpochs': null,
    'requiresEpoch': 0,
    'requiresAny': [
      'E0B2'
    ],
    'requiresAnyCount': 1,
    'requiresPurchased': [],
    'requiresPurchasedPerEpoch': null,
    'requiresPurchasedInEitherEpoch': null,
    'tags': [
      'numeric',
      'trunk'
    ],
    'effects': [
      {
        'type': 'param',
        'family': 'matter_stream',
        'key': 'duration_add',
        'value': 2.0
      }
    ]
  },
  {
    'id': 'U22',
    'epoch': 0,
    'displayName': 'Концентрация материи',
    'desc': 'Масса от тел потока материи +40% за ранг',
    'category': 'numeric',
    'slot': 'U',
    'cost': 56,
    'goldCost': 0,
    'diamondCost': 0,
    'maxRank': 2,
    'position': [
      10.2,
      8.2
    ],
    'primaryFamily': '',
    'bridgeEpochs': null,
    'requiresEpoch': 0,
    'requiresAny': [
      'E0B3'
    ],
    'requiresAnyCount': 1,
    'requiresPurchased': [],
    'requiresPurchasedPerEpoch': null,
    'requiresPurchasedInEitherEpoch': null,
    'tags': [
      'numeric',
      'trunk'
    ],
    'effects': [
      {
        'type': 'param',
        'family': 'matter_stream',
        'key': 'stream_mass_value_add',
        'value': 0.4
      }
    ]
  },
  {
    'id': 'U23',
    'epoch': 1,
    'displayName': 'Обогащение минералов',
    'desc': 'Прирост массы +28%',
    'category': 'numeric',
    'slot': 'U',
    'cost': 150,
    'goldCost': 0,
    'diamondCost': 0,
    'maxRank': 1,
    'position': [
      9.8,
      3.2
    ],
    'primaryFamily': '',
    'bridgeEpochs': null,
    'requiresEpoch': 1,
    'requiresAny': [
      'E1M1'
    ],
    'requiresAnyCount': 1,
    'requiresPurchased': [],
    'requiresPurchasedPerEpoch': null,
    'requiresPurchasedInEitherEpoch': null,
    'tags': [
      'numeric',
      'trunk'
    ],
    'effects': [
      {
        'type': 'stat',
        'key': 'mass_gain_add',
        'value': 0.28
      }
    ]
  },
  {
    'id': 'U25',
    'epoch': 1,
    'displayName': 'Приливное притяжение',
    'desc': 'Сила гравитации +15% за ранг',
    'category': 'numeric',
    'slot': 'U',
    'cost': 150,
    'goldCost': 0,
    'diamondCost': 0,
    'maxRank': 2,
    'position': [
      9.8,
      -3.3
    ],
    'primaryFamily': '',
    'bridgeEpochs': null,
    'requiresEpoch': 1,
    'requiresAny': [
      'E1M1'
    ],
    'requiresAnyCount': 1,
    'requiresPurchased': [],
    'requiresPurchasedPerEpoch': null,
    'requiresPurchasedInEitherEpoch': null,
    'tags': [
      'numeric',
      'trunk'
    ],
    'effects': [
      {
        'type': 'stat',
        'key': 'pull_strength_add',
        'value': 0.15
      }
    ]
  },
  {
    'id': 'U26',
    'epoch': 1,
    'displayName': 'Умножение массы',
    'desc': 'Прирост массы +38% за ранг',
    'category': 'numeric',
    'slot': 'U',
    'cost': 180,
    'goldCost': 0,
    'diamondCost': 0,
    'maxRank': 2,
    'position': [
      8.2,
      -4.0
    ],
    'primaryFamily': '',
    'bridgeEpochs': null,
    'requiresEpoch': 1,
    'requiresAny': [
      'E1M1'
    ],
    'requiresAnyCount': 1,
    'requiresPurchased': [],
    'requiresPurchasedPerEpoch': null,
    'requiresPurchasedInEitherEpoch': null,
    'tags': [
      'numeric',
      'trunk'
    ],
    'effects': [
      {
        'type': 'stat',
        'key': 'mass_gain_add',
        'value': 0.38
      }
    ]
  },
  {
    'id': 'X01',
    'epoch': 1,
    'displayName': 'Распространяющиеся осколки',
    'desc': 'Осколки за тело, разбитое столкновением: +1/ранг',
    'category': 'synergy',
    'slot': 'X',
    'cost': 250,
    'goldCost': 0,
    'diamondCost': 0,
    'maxRank': 2,
    'position': [
      13.2,
      -3.6
    ],
    'primaryFamily': '',
    'bridgeEpochs': [
      0,
      1
    ],
    'requiresEpoch': 1,
    'requiresAny': [
      'EC0',
      'EC1'
    ],
    'requiresAnyCount': 1,
    'requiresPurchased': [
      'E1M1'
    ],
    'requiresPurchasedPerEpoch': null,
    'requiresPurchasedInEitherEpoch': 3,
    'tags': [
      'synergy',
      'bridge'
    ],
    'effects': [
      {
        'type': 'param',
        'family': 'cascade',
        'key': 'extra_shards',
        'value': 1.0
      }
    ]
  },
  {
    'id': 'X02',
    'epoch': 1,
    'displayName': 'Каскадное снабжение',
    'desc': 'При попадании после второго отскока каждый осколок создаёт поглощаемые фрагменты: 1',
    'category': 'synergy',
    'slot': 'X',
    'cost': 430,
    'goldCost': 0,
    'diamondCost': 0,
    'maxRank': 1,
    'position': [
      13.2,
      3.6
    ],
    'primaryFamily': '',
    'bridgeEpochs': [
      0,
      1
    ],
    'requiresEpoch': 1,
    'requiresAny': [
      'EC0',
      'EC1'
    ],
    'requiresAnyCount': 1,
    'requiresPurchased': [
      'E1G2'
    ],
    'requiresPurchasedPerEpoch': null,
    'requiresPurchasedInEitherEpoch': 3,
    'tags': [
      'synergy',
      'bridge'
    ],
    'effects': [
      {
        'type': 'param',
        'family': 'cascade',
        'key': 'chain_food_cluster',
        'value': 1.0
      }
    ]
  },
  {
    'id': 'X04',
    'epoch': 2,
    'displayName': 'Заряженные осколки',
    'desc': 'Попадание осколка в обычное тело с шансом 20% ионизирует его на 2 с; если это попадание вызывает Проводящий каскад, оно не продлевает ионизацию',
    'category': 'synergy',
    'slot': 'X',
    'cost': 2400,
    'goldCost': 0,
    'diamondCost': 0,
    'maxRank': 1,
    'position': [
      21.2,
      3.6
    ],
    'primaryFamily': '',
    'bridgeEpochs': [
      1,
      2
    ],
    'requiresEpoch': 2,
    'requiresAny': [
      'EC1',
      'EC2'
    ],
    'requiresAnyCount': 1,
    'requiresPurchased': [
      'E1M1',
      'E2B2'
    ],
    'requiresPurchasedPerEpoch': null,
    'requiresPurchasedInEitherEpoch': 3,
    'tags': [
      'synergy',
      'bridge'
    ],
    'effects': [
      {
        'type': 'param',
        'family': 'em_anomaly',
        'key': 'cascade_hit_ionize_chance',
        'value': 0.2
      },
      {
        'type': 'param',
        'family': 'em_anomaly',
        'key': 'cascade_hit_ionize_sec',
        'value': 2.0
      }
    ]
  },
  {
    'id': 'X06',
    'epoch': 3,
    'displayName': 'Золотое прикосновение',
    'desc': 'Доход золота и масса от золотых тел +35%',
    'category': 'synergy',
    'slot': 'X',
    'cost': 8300,
    'goldCost': 0,
    'diamondCost': 0,
    'maxRank': 1,
    'position': [
      29.2,
      3.6
    ],
    'primaryFamily': '',
    'bridgeEpochs': [
      2,
      3
    ],
    'requiresEpoch': 3,
    'requiresAny': [
      'EC2',
      'EC3'
    ],
    'requiresAnyCount': 1,
    'requiresPurchased': [
      'E3M1'
    ],
    'requiresPurchasedPerEpoch': null,
    'requiresPurchasedInEitherEpoch': 3,
    'tags': [
      'synergy',
      'bridge'
    ],
    'effects': [
      {
        'type': 'param',
        'family': 'gold_diamond',
        'key': 'gold_value_add',
        'value': 0.35
      },
      {
        'type': 'param',
        'family': 'gold_diamond',
        'key': 'gold_mass_add',
        'value': 0.35
      }
    ]
  },
  {
    'id': 'X07',
    'epoch': 4,
    'displayName': 'Волновая электросвязь',
    'desc': 'Попадание гравитационной волны в ионизированное тело выпускает 1 дугу; первое попадание наносит 50% базового урона дуги; Действуют бонусы к урону дуги и урону без столкновений; дальность и число скачков дуги общие',
    'category': 'synergy',
    'slot': 'X',
    'cost': 23000,
    'goldCost': 0,
    'diamondCost': 0,
    'maxRank': 1,
    'position': [
      37.2,
      -3.6
    ],
    'primaryFamily': '',
    'bridgeEpochs': [
      3,
      4
    ],
    'requiresEpoch': 4,
    'requiresAny': [
      'EC3',
      'EC4'
    ],
    'requiresAnyCount': 1,
    'requiresPurchased': [
      'E4M1',
      'E2B2'
    ],
    'requiresPurchasedPerEpoch': null,
    'requiresPurchasedInEitherEpoch': 3,
    'tags': [
      'synergy',
      'bridge'
    ],
    'effects': [
      {
        'type': 'param',
        'family': 'gravity_anomaly',
        'key': 'wave_ionized_arc_ratio',
        'value': 0.5
      }
    ]
  },
  {
    'id': 'X08',
    'epoch': 4,
    'displayName': 'Принцип Гюйгенса',
    'desc': 'При попадании гравитационной волны по небесному телу с вероятностью 30% в точке попадания возникает ещё одна гравитационная волна. Вероятность срабатывания новой волны снижается на 10%; каждая волна может активировать эффект 1 раз',
    'category': 'synergy',
    'slot': 'X',
    'cost': 23000,
    'goldCost': 0,
    'diamondCost': 0,
    'maxRank': 1,
    'position': [
      37.2,
      3.6
    ],
    'primaryFamily': '',
    'bridgeEpochs': [
      3,
      4
    ],
    'requiresEpoch': 4,
    'requiresAny': [
      'EC3',
      'EC4'
    ],
    'requiresAnyCount': 1,
    'requiresPurchased': [
      'E4M1'
    ],
    'requiresPurchasedPerEpoch': null,
    'requiresPurchasedInEitherEpoch': 3,
    'tags': [
      'synergy',
      'bridge'
    ],
    'effects': [
      {
        'type': 'param',
        'family': 'gravity_anomaly',
        'key': 'secondary_wave_chance',
        'value': 0.3
      }
    ]
  },
  {
    'id': 'X09',
    'epoch': 5,
    'displayName': 'Приливное возбуждение',
    'desc': 'Разрушение орбитальной системы гравитационной волной повышает урон волн на 30% на 10 с; повторное срабатывание обновляет время',
    'category': 'synergy',
    'slot': 'X',
    'cost': 150000,
    'goldCost': 0,
    'diamondCost': 0,
    'maxRank': 1,
    'position': [
      45.2,
      -3.6
    ],
    'primaryFamily': '',
    'bridgeEpochs': [
      4,
      5
    ],
    'requiresEpoch': 5,
    'requiresAny': [
      'EC4',
      'EC5'
    ],
    'requiresAnyCount': 1,
    'requiresPurchased': [
      'E5M1'
    ],
    'requiresPurchasedPerEpoch': null,
    'requiresPurchasedInEitherEpoch': 3,
    'tags': [
      'synergy',
      'bridge'
    ],
    'effects': [
      {
        'type': 'param',
        'family': 'gravity_anomaly',
        'key': 'system_kill_damage_add',
        'value': 0.3
      },
      {
        'type': 'param',
        'family': 'gravity_anomaly',
        'key': 'system_kill_buff_sec',
        'value': 10.0
      }
    ]
  },
  {
    'id': 'X10',
    'epoch': 5,
    'displayName': 'Сжатие золотого ядра',
    'desc': 'Золотые тела, разрушенные гравитационными волнами, дают +100% золота',
    'category': 'synergy',
    'slot': 'X',
    'cost': 150000,
    'goldCost': 0,
    'diamondCost': 0,
    'maxRank': 1,
    'position': [
      45.2,
      3.6
    ],
    'primaryFamily': '',
    'bridgeEpochs': [
      4,
      5
    ],
    'requiresEpoch': 5,
    'requiresAny': [
      'EC4',
      'EC5'
    ],
    'requiresAnyCount': 1,
    'requiresPurchased': [
      'E5M2'
    ],
    'requiresPurchasedPerEpoch': null,
    'requiresPurchasedInEitherEpoch': 3,
    'tags': [
      'synergy',
      'bridge'
    ],
    'effects': [
      {
        'type': 'param',
        'family': 'gold_diamond',
        'key': 'gold_in_gravity_reward_add',
        'value': 1.0
      }
    ]
  },
  {
    'id': 'X11',
    'epoch': 6,
    'displayName': 'Облучение извержением',
    'desc': 'Максимум орбитальных систем +1; Радиус зоны радиации +25%',
    'category': 'synergy',
    'slot': 'X',
    'cost': 610000,
    'goldCost': 0,
    'diamondCost': 0,
    'maxRank': 1,
    'position': [
      53.2,
      -3.6
    ],
    'primaryFamily': '',
    'bridgeEpochs': [
      5,
      6
    ],
    'requiresEpoch': 6,
    'requiresAny': [
      'EC5',
      'EC6'
    ],
    'requiresAnyCount': 1,
    'requiresPurchased': [
      'E5M1',
      'E6B2'
    ],
    'requiresPurchasedPerEpoch': null,
    'requiresPurchasedInEitherEpoch': 3,
    'tags': [
      'synergy',
      'bridge'
    ],
    'effects': [
      {
        'type': 'param',
        'family': 'capture',
        'key': 'host_count_add',
        'value': 1.0
      },
      {
        'type': 'param',
        'family': 'eruption',
        'key': 'radiation_radius_add',
        'value': 0.25
      }
    ]
  },
  {
    'id': 'X12',
    'epoch': 6,
    'displayName': 'Золотая корона',
    'desc': 'Когда звездное извержение попадает в золотое небесное тело, урон от извержения +30% на 10 секунд',
    'category': 'synergy',
    'slot': 'X',
    'cost': 360000,
    'goldCost': 0,
    'diamondCost': 0,
    'maxRank': 1,
    'position': [
      53.2,
      3.6
    ],
    'primaryFamily': '',
    'bridgeEpochs': [
      5,
      6
    ],
    'requiresEpoch': 6,
    'requiresAny': [
      'EC5',
      'EC6'
    ],
    'requiresAnyCount': 1,
    'requiresPurchased': [
      'E5M2',
      'E6M1'
    ],
    'requiresPurchasedPerEpoch': null,
    'requiresPurchasedInEitherEpoch': 3,
    'tags': [
      'synergy',
      'bridge'
    ],
    'effects': [
      {
        'type': 'param',
        'family': 'eruption',
        'key': 'hit_gold_damage_add',
        'value': 0.3
      }
    ]
  },
  {
    'id': 'X13',
    'epoch': 7,
    'displayName': 'Распространение радиации',
    'desc': 'Радиус зоны радиации +23%; урон зоны радиации +19%',
    'category': 'synergy',
    'slot': 'X',
    'cost': 1100000,
    'goldCost': 0,
    'diamondCost': 0,
    'maxRank': 1,
    'position': [
      54.6,
      -3.6
    ],
    'primaryFamily': '',
    'bridgeEpochs': [
      6,
      7
    ],
    'requiresEpoch': 7,
    'requiresAny': [
      'EC6',
      'EC7'
    ],
    'requiresAnyCount': 1,
    'requiresPurchased': [
      'E6B2'
    ],
    'requiresPurchasedPerEpoch': null,
    'requiresPurchasedInEitherEpoch': 3,
    'tags': [
      'synergy',
      'bridge'
    ],
    'effects': [
      {
        'type': 'param',
        'family': 'eruption',
        'key': 'radiation_radius_add',
        'value': 0.23
      },
      {
        'type': 'param',
        'family': 'eruption',
        'key': 'radiation_damage_add',
        'value': 0.19
      }
    ]
  },
  {
    'id': 'X14',
    'epoch': 7,
    'displayName': 'Планетарное зажигание',
    'desc': 'Каждый уровень усиления захвата увеличивает урон коронального эха на +8%',
    'category': 'synergy',
    'slot': 'X',
    'cost': 1400000,
    'goldCost': 0,
    'diamondCost': 0,
    'maxRank': 1,
    'position': [
      54.6,
      3.6
    ],
    'primaryFamily': '',
    'bridgeEpochs': [
      6,
      7
    ],
    'requiresEpoch': 7,
    'requiresAny': [
      'EC6',
      'EC7'
    ],
    'requiresAnyCount': 1,
    'requiresPurchased': [
      'E5M1',
      'E7A1'
    ],
    'requiresPurchasedPerEpoch': null,
    'requiresPurchasedInEitherEpoch': 3,
    'tags': [
      'synergy',
      'bridge'
    ],
    'effects': [
      {
        'type': 'param',
        'family': 'eruption',
        'key': 'capture_stack_second_damage_add',
        'value': 0.08
      }
    ]
  },
  {
    'id': 'X15',
    'epoch': 8,
    'displayName': 'Галактический импульс',
    'desc': 'Длительность пульсара +1,08 с; дальность джетов пульсара +28%',
    'category': 'synergy',
    'slot': 'X',
    'cost': 6300000,
    'goldCost': 0,
    'diamondCost': 0,
    'maxRank': 1,
    'position': [
      69.2,
      -3.6
    ],
    'primaryFamily': '',
    'bridgeEpochs': [
      7,
      8
    ],
    'requiresEpoch': 8,
    'requiresAny': [
      'EC7',
      'EC8'
    ],
    'requiresAnyCount': 1,
    'requiresPurchased': [
      'E8S2'
    ],
    'requiresPurchasedPerEpoch': null,
    'requiresPurchasedInEitherEpoch': 3,
    'tags': [
      'synergy',
      'bridge'
    ],
    'effects': [
      {
        'type': 'param',
        'family': 'cataclysm',
        'key': 'duration_add',
        'value': 1.08
      },
      {
        'type': 'param',
        'family': 'cataclysm',
        'key': 'jet_reach_add',
        'value': 0.28
      }
    ]
  },
  {
    'id': 'X16',
    'epoch': 8,
    'displayName': 'Давление джетов',
    'desc': 'Скорострельность пульсара +5%',
    'category': 'synergy',
    'slot': 'X',
    'cost': 3800000,
    'goldCost': 0,
    'diamondCost': 0,
    'maxRank': 2,
    'position': [
      70.6,
      -3.6
    ],
    'primaryFamily': '',
    'bridgeEpochs': [
      7,
      8
    ],
    'requiresEpoch': 8,
    'requiresAny': [
      'EC7',
      'EC8'
    ],
    'requiresAnyCount': 1,
    'requiresPurchased': [
      'E8M2'
    ],
    'requiresPurchasedPerEpoch': null,
    'requiresPurchasedInEitherEpoch': 3,
    'tags': [
      'synergy',
      'bridge'
    ],
    'effects': [
      {
        'type': 'param',
        'family': 'cataclysm',
        'key': 'fire_rate_add',
        'value': 0.05
      }
    ]
  },
  {
    'id': 'X17',
    'epoch': 9,
    'displayName': 'Приток звёзд',
    'desc': 'Лимит небесных тел на поле +73,2%',
    'category': 'numeric',
    'slot': 'N',
    'cost': 88000000,
    'goldCost': 0,
    'diamondCost': 0,
    'maxRank': 1,
    'position': [
      79.0,
      -1.5
    ],
    'primaryFamily': '',
    'bridgeEpochs': null,
    'requiresEpoch': 9,
    'requiresAny': [
      'E9B1',
      'E9M1'
    ],
    'requiresAnyCount': 2,
    'requiresPurchased': [],
    'requiresPurchasedPerEpoch': null,
    'requiresPurchasedInEitherEpoch': null,
    'tags': [
      'numeric'
    ],
    'effects': [
      {
        'type': 'stat',
        'key': 'target_cap_add',
        'value': 0.732
      }
    ]
  },
  {
    'id': 'X20',
    'epoch': 5,
    'displayName': 'Каскадное накопление энергии',
    'desc': 'Попадание осколка в орбитальную систему повышает урон последующих отскоков на 13%; эффект может накапливаться',
    'category': 'big_node',
    'slot': 'X',
    'cost': 130000,
    'goldCost': 0,
    'diamondCost': 0,
    'maxRank': 2,
    'position': [
      46.6,
      -3.6
    ],
    'primaryFamily': '',
    'bridgeEpochs': [
      1,
      5
    ],
    'requiresEpoch': 5,
    'requiresAny': [
      'EC1',
      'EC5'
    ],
    'requiresAnyCount': 1,
    'requiresPurchased': [
      'E1A2',
      'E5M1'
    ],
    'requiresPurchasedPerEpoch': 3,
    'requiresPurchasedInEitherEpoch': null,
    'tags': [
      'big_node',
      'bridge'
    ],
    'effects': [
      {
        'type': 'param',
        'family': 'cascade',
        'key': 'system_hit_bounce_damage_add',
        'value': 0.13
      }
    ]
  },
  {
    'id': 'X21',
    'epoch': 6,
    'displayName': 'Корона синтеза',
    'desc': 'Попадание выброса с вероятностью 30% запускает термоядерное горение на 3 с (20% урона выброса в секунду).',
    'category': 'big_node',
    'slot': 'X',
    'cost': 380000,
    'goldCost': 0,
    'diamondCost': 0,
    'maxRank': 1,
    'position': [
      53.2,
      -4.9
    ],
    'primaryFamily': '',
    'bridgeEpochs': [
      2,
      6
    ],
    'requiresEpoch': 6,
    'requiresAny': [
      'EC2',
      'EC6'
    ],
    'requiresAnyCount': 1,
    'requiresPurchased': [
      'E2B2',
      'E6M1'
    ],
    'requiresPurchasedPerEpoch': 3,
    'requiresPurchasedInEitherEpoch': null,
    'tags': [
      'big_node',
      'bridge'
    ],
    'effects': [
      {
        'type': 'param',
        'family': 'eruption',
        'key': 'scorch_chance',
        'value': 0.3
      },
      {
        'type': 'param',
        'family': 'eruption',
        'key': 'scorch_duration',
        'value': 3.0
      },
      {
        'type': 'param',
        'family': 'eruption',
        'key': 'scorch_tick_ratio',
        'value': 0.2
      }
    ]
  },
  {
    'id': 'X22',
    'epoch': 7,
    'displayName': 'Золотая орбитальная система',
    'desc': 'Вероятность появления золотой орбитальной системы — 28%',
    'category': 'big_node',
    'slot': 'X',
    'cost': 1100000,
    'goldCost': 0,
    'diamondCost': 0,
    'maxRank': 1,
    'position': [
      46.6,
      3.6
    ],
    'primaryFamily': '',
    'bridgeEpochs': [
      3,
      7
    ],
    'requiresEpoch': 7,
    'requiresAny': [
      'EC3',
      'EC7'
    ],
    'requiresAnyCount': 1,
    'requiresPurchased': [
      'E3M1',
      'E5M1'
    ],
    'requiresPurchasedPerEpoch': 3,
    'requiresPurchasedInEitherEpoch': null,
    'tags': [
      'big_node',
      'bridge'
    ],
    'effects': [
      {
        'type': 'param',
        'family': 'capture',
        'key': 'golden_system_enabled',
        'value': 1.0
      }
    ]
  },
  {
    'id': 'X23',
    'epoch': 8,
    'displayName': 'Первичное возмущение',
    'desc': 'В первые 20 с забега радиус и урон гравитационных волн увеличены на +80%.',
    'category': 'big_node',
    'slot': 'X',
    'cost': 3800000,
    'goldCost': 0,
    'diamondCost': 0,
    'maxRank': 1,
    'position': [
      38.6,
      -3.6
    ],
    'primaryFamily': '',
    'bridgeEpochs': [
      4,
      8
    ],
    'requiresEpoch': 8,
    'requiresAny': [
      'EC4',
      'EC8'
    ],
    'requiresAnyCount': 1,
    'requiresPurchased': [
      'E4M1'
    ],
    'requiresPurchasedPerEpoch': 3,
    'requiresPurchasedInEitherEpoch': null,
    'tags': [
      'big_node',
      'bridge'
    ],
    'effects': [
      {
        'type': 'param',
        'family': 'gravity_anomaly',
        'key': 'opening_wave_add',
        'value': 0.8
      }
    ]
  },
  {
    'id': 'X24',
    'epoch': 9,
    'displayName': 'Безграничная гравитация',
    'desc': 'Радиус притяжения +161,33%; Недействующий закон: Законы Кеплера',
    'category': 'numeric',
    'slot': 'N',
    'cost': 96000000,
    'goldCost': 0,
    'diamondCost': 0,
    'maxRank': 1,
    'position': [
      81.0,
      -3.0
    ],
    'primaryFamily': '',
    'bridgeEpochs': null,
    'requiresEpoch': 9,
    'requiresAny': [
      'X17',
      'E9V1',
      'E9D2'
    ],
    'requiresAnyCount': 3,
    'requiresPurchased': [],
    'requiresPurchasedPerEpoch': null,
    'requiresPurchasedInEitherEpoch': null,
    'tags': [
      'numeric'
    ],
    'effects': [
      {
        'type': 'stat',
        'key': 'absorb_radius_add',
        'value': 1.61333333333333
      },
      {
        'type': 'param',
        'family': 'misc',
        'key': 'm9_disable_capture',
        'value': 1.0
      }
    ]
  },
  {
    'id': 'E7F5',
    'epoch': 7,
    'displayName': 'Гравитация гиганта',
    'desc': 'Сила гравитации +8%; Дальность притяжения +77%',
    'category': 'numeric',
    'slot': 'F2',
    'cost': 600000,
    'goldCost': 0,
    'diamondCost': 0,
    'maxRank': 1,
    'position': [
      55.2,
      -2.4
    ],
    'primaryFamily': '',
    'bridgeEpochs': null,
    'requiresEpoch': 7,
    'requiresAny': [
      'EC7'
    ],
    'requiresAnyCount': 1,
    'requiresPurchased': [],
    'requiresPurchasedPerEpoch': null,
    'requiresPurchasedInEitherEpoch': null,
    'tags': [
      'numeric'
    ],
    'effects': [
      {
        'type': 'stat',
        'key': 'pull_strength_add',
        'value': 0.08
      },
      {
        'type': 'stat',
        'key': 'absorb_radius_add',
        'value': 0.77
      }
    ]
  },
  {
    'id': 'E9F5',
    'epoch': 9,
    'displayName': 'Гравитация чёрной дыры',
    'desc': 'Радиус притяжения +161,33%',
    'category': 'numeric',
    'slot': 'F2',
    'cost': 4200000,
    'goldCost': 0,
    'diamondCost': 0,
    'maxRank': 1,
    'position': [
      73.0,
      -3.0
    ],
    'primaryFamily': '',
    'bridgeEpochs': null,
    'requiresEpoch': 9,
    'requiresAny': [
      'EC9'
    ],
    'requiresAnyCount': 1,
    'requiresPurchased': [],
    'requiresPurchasedPerEpoch': null,
    'requiresPurchasedInEitherEpoch': null,
    'tags': [
      'numeric'
    ],
    'effects': [
      {
        'type': 'stat',
        'key': 'absorb_radius_add',
        'value': 1.61333333333333
      }
    ]
  },
  {
    'id': 'E2K3',
    'epoch': 2,
    'displayName': 'Продлённая проводимость',
    'desc': 'Число скачков дуги +1',
    'category': 'direct_mechanic',
    'slot': 'A3',
    'cost': 4700,
    'goldCost': 0,
    'diamondCost': 0,
    'maxRank': 1,
    'position': [
      24.2,
      0.0
    ],
    'primaryFamily': 'em_anomaly',
    'bridgeEpochs': null,
    'requiresEpoch': 2,
    'requiresAny': [
      'E2K1'
    ],
    'requiresAnyCount': 1,
    'requiresPurchased': [],
    'requiresPurchasedPerEpoch': null,
    'requiresPurchasedInEitherEpoch': null,
    'tags': [
      'direct_mechanic',
      'em_anomaly'
    ],
    'effects': [
      {
        'type': 'param',
        'family': 'em_anomaly',
        'key': 'hop_add',
        'value': 1.0
      }
    ]
  },
  {
    'id': 'E2S3',
    'epoch': 2,
    'displayName': 'Продлённая ионизация',
    'desc': 'Длительность ионизации +1 с за ранг',
    'category': 'direct_mechanic',
    'slot': 'A3',
    'cost': 3400,
    'goldCost': 0,
    'diamondCost': 0,
    'maxRank': 2,
    'position': [
      23.2,
      -1.3
    ],
    'primaryFamily': 'em_anomaly',
    'bridgeEpochs': null,
    'requiresEpoch': 2,
    'requiresAny': [
      'E2S1'
    ],
    'requiresAnyCount': 1,
    'requiresPurchased': [],
    'requiresPurchasedPerEpoch': null,
    'requiresPurchasedInEitherEpoch': null,
    'tags': [
      'direct_mechanic',
      'em_anomaly'
    ],
    'effects': [
      {
        'type': 'param',
        'family': 'em_anomaly',
        'key': 'ionize_sec',
        'value': 1.0
      }
    ]
  },
  {
    'id': 'E3K4',
    'epoch': 3,
    'displayName': 'Индукционная ёмкость',
    'desc': 'Лимит индуцированного заряда на волну +1 за ранг',
    'category': 'direct_mechanic',
    'slot': 'A3',
    'cost': 11000,
    'goldCost': 7,
    'diamondCost': 0,
    'maxRank': 2,
    'position': [
      32.2,
      1.1
    ],
    'primaryFamily': 'gold_diamond',
    'bridgeEpochs': null,
    'requiresEpoch': 3,
    'requiresAny': [
      'E3K1'
    ],
    'requiresAnyCount': 1,
    'requiresPurchased': [],
    'requiresPurchasedPerEpoch': null,
    'requiresPurchasedInEitherEpoch': null,
    'tags': [
      'direct_mechanic',
      'gold_diamond'
    ],
    'effects': [
      {
        'type': 'param',
        'family': 'gold_diamond',
        'key': 'induction_charge_cap',
        'value': 1.0
      }
    ]
  },
  {
    'id': 'E3K5',
    'epoch': 3,
    'displayName': 'Механика разрушения',
    'desc': 'Урон осколков +50% за ранг',
    'category': 'direct_mechanic',
    'slot': 'A3',
    'cost': 14000,
    'goldCost': 13,
    'diamondCost': 0,
    'maxRank': 2,
    'position': [
      30.6,
      -2.5
    ],
    'primaryFamily': 'cascade',
    'bridgeEpochs': null,
    'requiresEpoch': 3,
    'requiresAny': [
      'E3A2'
    ],
    'requiresAnyCount': 1,
    'requiresPurchased': [
      'E1M1'
    ],
    'requiresPurchasedPerEpoch': null,
    'requiresPurchasedInEitherEpoch': null,
    'tags': [
      'direct_mechanic',
      'cascade'
    ],
    'effects': [
      {
        'type': 'param',
        'family': 'cascade',
        'key': 'shard_damage_add',
        'value': 0.5
      }
    ]
  },
  {
    'id': 'E3F5',
    'epoch': 3,
    'displayName': 'Долгий свет метеора',
    'desc': 'Длительность эффекта белого метеора +1 с',
    'category': 'direct_mechanic',
    'slot': 'A3',
    'cost': 6300,
    'goldCost': 0,
    'diamondCost': 0,
    'maxRank': 1,
    'position': [
      28.7,
      2.7
    ],
    'primaryFamily': 'misc',
    'bridgeEpochs': null,
    'requiresEpoch': 3,
    'requiresAny': [
      'EC3'
    ],
    'requiresAnyCount': 1,
    'requiresPurchased': [],
    'requiresPurchasedPerEpoch': null,
    'requiresPurchasedInEitherEpoch': null,
    'tags': [
      'direct_mechanic',
      'misc'
    ],
    'effects': [
      {
        'type': 'param',
        'family': 'misc',
        'key': 'comet_buff_duration_add',
        'value': 1.0
      }
    ]
  },
  {
    'id': 'E2K4',
    'epoch': 2,
    'displayName': 'Механика разрушения',
    'desc': 'Урон осколков +50% за ранг',
    'category': 'direct_mechanic',
    'slot': 'A3',
    'cost': 3300,
    'goldCost': 0,
    'diamondCost': 0,
    'maxRank': 2,
    'position': [
      24.2,
      -2.5
    ],
    'primaryFamily': 'cascade',
    'bridgeEpochs': null,
    'requiresEpoch': 2,
    'requiresAny': [
      'E2B3'
    ],
    'requiresAnyCount': 1,
    'requiresPurchased': [],
    'requiresPurchasedPerEpoch': null,
    'requiresPurchasedInEitherEpoch': null,
    'tags': [
      'direct_mechanic',
      'cascade'
    ],
    'effects': [
      {
        'type': 'param',
        'family': 'cascade',
        'key': 'shard_damage_add',
        'value': 0.5
      }
    ]
  },
  {
    'id': 'E5R2',
    'epoch': 5,
    'displayName': 'Послесвечение метеора',
    'desc': 'Длительность эффекта белого метеора +1 с',
    'category': 'direct_mechanic',
    'slot': 'A3',
    'cost': 50000,
    'goldCost': 0,
    'diamondCost': 0,
    'maxRank': 1,
    'position': [
      41.1,
      -3.6
    ],
    'primaryFamily': 'misc',
    'bridgeEpochs': null,
    'requiresEpoch': 5,
    'requiresAny': [
      'EC5'
    ],
    'requiresAnyCount': 1,
    'requiresPurchased': [],
    'requiresPurchasedPerEpoch': null,
    'requiresPurchasedInEitherEpoch': null,
    'tags': [
      'direct_mechanic',
      'misc'
    ],
    'effects': [
      {
        'type': 'param',
        'family': 'misc',
        'key': 'comet_buff_duration_add',
        'value': 1.0
      }
    ]
  },
  {
    'id': 'E5R3',
    'epoch': 5,
    'displayName': 'Метеорный щит',
    'desc': 'Потери звёздной пыли и массы от красных метеоров -10% за ур.',
    'category': 'direct_mechanic',
    'slot': 'S1',
    'cost': 78000,
    'goldCost': 180,
    'diamondCost': 0,
    'maxRank': 2,
    'position': [
      42.0,
      -3.6
    ],
    'primaryFamily': 'misc',
    'bridgeEpochs': null,
    'requiresEpoch': 5,
    'requiresAny': [
      'EC5'
    ],
    'requiresAnyCount': 1,
    'requiresPurchased': [],
    'requiresPurchasedPerEpoch': null,
    'requiresPurchasedInEitherEpoch': null,
    'tags': [
      'direct_mechanic',
      'misc'
    ],
    'effects': [
      {
        'type': 'param',
        'family': 'misc',
        'key': 'danger_comet_loss_reduction',
        'value': 0.1,
        'perRank': true
      }
    ]
  },
  {
    'id': 'E5G1',
    'epoch': 5,
    'displayName': 'Усиление резонанса',
    'desc': 'Принцип Гюйгенса: вероятность срабатывания +5% за ранг',
    'category': 'direct_mechanic',
    'slot': 'A3',
    'cost': 70000,
    'goldCost': 0,
    'diamondCost': 0,
    'maxRank': 2,
    'position': [
      44.5,
      -4.5
    ],
    'primaryFamily': 'gravity_anomaly',
    'bridgeEpochs': null,
    'requiresEpoch': 5,
    'requiresAny': [
      'EC5'
    ],
    'requiresAnyCount': 1,
    'requiresPurchased': [
      'X08'
    ],
    'requiresPurchasedPerEpoch': null,
    'requiresPurchasedInEitherEpoch': null,
    'tags': [
      'direct_mechanic',
      'gravity_anomaly'
    ],
    'effects': [
      {
        'type': 'param',
        'family': 'gravity_anomaly',
        'key': 'secondary_wave_chance',
        'value': 0.05
      }
    ]
  },
  {
    'id': 'E6G1',
    'epoch': 6,
    'displayName': 'Составной резонанс',
    'desc': 'Принцип Гюйгенса: число срабатываний каждой гравитационной волны +1',
    'category': 'direct_mechanic',
    'slot': 'A3',
    'cost': 260000,
    'goldCost': 0,
    'diamondCost': 0,
    'maxRank': 1,
    'position': [
      52.5,
      -4.5
    ],
    'primaryFamily': 'gravity_anomaly',
    'bridgeEpochs': null,
    'requiresEpoch': 6,
    'requiresAny': [
      'EC6'
    ],
    'requiresAnyCount': 1,
    'requiresPurchased': [
      'X08'
    ],
    'requiresPurchasedPerEpoch': null,
    'requiresPurchasedInEitherEpoch': null,
    'tags': [
      'direct_mechanic',
      'gravity_anomaly'
    ],
    'effects': [
      {
        'type': 'param',
        'family': 'gravity_anomaly',
        'key': 'secondary_wave_cap_add',
        'value': 1.0
      }
    ]
  },
  {
    'id': 'E7G1',
    'epoch': 7,
    'displayName': 'Фокус резонанса',
    'desc': 'Принцип Гюйгенса: вероятность срабатывания +5% за ранг',
    'category': 'direct_mechanic',
    'slot': 'A3',
    'cost': 1000000,
    'goldCost': 4410,
    'diamondCost': 0,
    'maxRank': 2,
    'position': [
      60.5,
      -4.5
    ],
    'primaryFamily': 'gravity_anomaly',
    'bridgeEpochs': null,
    'requiresEpoch': 7,
    'requiresAny': [
      'EC7'
    ],
    'requiresAnyCount': 1,
    'requiresPurchased': [
      'X08'
    ],
    'requiresPurchasedPerEpoch': null,
    'requiresPurchasedInEitherEpoch': null,
    'tags': [
      'direct_mechanic',
      'gravity_anomaly'
    ],
    'effects': [
      {
        'type': 'param',
        'family': 'gravity_anomaly',
        'key': 'secondary_wave_chance',
        'value': 0.05
      }
    ]
  },
  {
    'id': 'E8G1',
    'epoch': 8,
    'displayName': 'Множественный резонанс',
    'desc': 'Принцип Гюйгенса: число срабатываний каждой гравитационной волны +1',
    'category': 'direct_mechanic',
    'slot': 'A3',
    'cost': 2600000,
    'goldCost': 34000,
    'diamondCost': 0,
    'maxRank': 1,
    'position': [
      68.5,
      -4.5
    ],
    'primaryFamily': 'gravity_anomaly',
    'bridgeEpochs': null,
    'requiresEpoch': 8,
    'requiresAny': [
      'EC8'
    ],
    'requiresAnyCount': 1,
    'requiresPurchased': [
      'X08'
    ],
    'requiresPurchasedPerEpoch': null,
    'requiresPurchasedInEitherEpoch': null,
    'tags': [
      'direct_mechanic',
      'gravity_anomaly'
    ],
    'effects': [
      {
        'type': 'param',
        'family': 'gravity_anomaly',
        'key': 'secondary_wave_cap_add',
        'value': 1.0
      }
    ]
  },
  {
    'id': 'E5R4',
    'epoch': 5,
    'displayName': 'Утилизация системы',
    'desc': 'Доход звёздной пыли от орбитальных систем +25%',
    'category': 'direct_mechanic',
    'slot': 'A3',
    'cost': 160000,
    'goldCost': 0,
    'diamondCost': 0,
    'maxRank': 1,
    'position': [
      46.5,
      -2.5
    ],
    'primaryFamily': 'capture',
    'bridgeEpochs': null,
    'requiresEpoch': 5,
    'requiresAny': [
      'E5A2'
    ],
    'requiresAnyCount': 1,
    'requiresPurchased': [],
    'requiresPurchasedPerEpoch': null,
    'requiresPurchasedInEitherEpoch': null,
    'tags': [
      'direct_mechanic',
      'capture'
    ],
    'effects': [
      {
        'type': 'param',
        'family': 'capture',
        'key': 'center_stardust_add',
        'value': 0.25
      }
    ]
  },
  {
    'id': 'E5R5',
    'epoch': 5,
    'displayName': 'Орбитальное притяжение',
    'desc': 'Каждый уровень усиления захвата дополнительно даёт +6 к радиусу притяжения',
    'category': 'direct_mechanic',
    'slot': 'A3',
    'cost': 160000,
    'goldCost': 0,
    'diamondCost': 0,
    'maxRank': 1,
    'position': [
      46.5,
      2.5
    ],
    'primaryFamily': 'capture',
    'bridgeEpochs': null,
    'requiresEpoch': 5,
    'requiresAny': [
      'E5B3'
    ],
    'requiresAnyCount': 1,
    'requiresPurchased': [],
    'requiresPurchasedPerEpoch': null,
    'requiresPurchasedInEitherEpoch': null,
    'tags': [
      'direct_mechanic',
      'capture'
    ],
    'effects': [
      {
        'type': 'param',
        'family': 'capture',
        'key': 'gravity_per_stack_add',
        'value': 6.0
      }
    ]
  },
  {
    'id': 'E7B5',
    'epoch': 7,
    'displayName': 'Трансмутация элементов',
    'desc': 'При первом разрушении золотого тела в забеге рядом создаётся 1 алмазное тело.',
    'category': 'direct_mechanic',
    'slot': 'N',
    'cost': 1000000,
    'goldCost': 0,
    'diamondCost': 0,
    'maxRank': 1,
    'position': [
      61.3,
      5.8
    ],
    'primaryFamily': 'gold_diamond',
    'bridgeEpochs': null,
    'requiresEpoch': 7,
    'requiresAny': [
      'E7M2'
    ],
    'requiresAnyCount': 1,
    'requiresPurchased': [],
    'requiresPurchasedPerEpoch': null,
    'requiresPurchasedInEitherEpoch': null,
    'tags': [
      'direct_mechanic',
      'gold_diamond'
    ],
    'effects': [
      {
        'type': 'param',
        'family': 'gold_diamond',
        'key': 'k_gold_spawns_diamond',
        'value': 1.0
      }
    ]
  },
  {
    'id': 'E8A4',
    'epoch': 8,
    'displayName': 'Дополнительная струя',
    'desc': 'Количество джетов пульсара +1',
    'category': 'synergy',
    'slot': 'N',
    'cost': 7500000,
    'goldCost': 0,
    'diamondCost': 0,
    'maxRank': 1,
    'position': [
      70.6,
      -3.6
    ],
    'primaryFamily': '',
    'bridgeEpochs': null,
    'requiresEpoch': 8,
    'requiresAny': [
      'E8A3'
    ],
    'requiresAnyCount': 1,
    'requiresPurchased': [],
    'requiresPurchasedPerEpoch': null,
    'requiresPurchasedInEitherEpoch': null,
    'tags': [
      'synergy'
    ],
    'effects': [
      {
        'type': 'param',
        'family': 'cataclysm',
        'key': 'jet_count_add',
        'value': 1.0
      }
    ]
  },
  {
    'id': 'E9D1',
    'epoch': 9,
    'displayName': 'Усиление приливов',
    'desc': 'Сила удара +14326,5',
    'category': 'numeric',
    'slot': 'N',
    'cost': 15000000,
    'goldCost': 0,
    'diamondCost': 0,
    'maxRank': 1,
    'position': [
      73.0,
      4.5
    ],
    'primaryFamily': '',
    'bridgeEpochs': null,
    'requiresEpoch': 9,
    'requiresAny': [
      'EC9'
    ],
    'requiresAnyCount': 1,
    'requiresPurchased': [],
    'requiresPurchasedPerEpoch': null,
    'requiresPurchasedInEitherEpoch': null,
    'tags': [
      'numeric'
    ],
    'effects': [
      {
        'type': 'stat',
        'key': 'impact_power_add',
        'value': 14326.5
      }
    ]
  },
  {
    'id': 'E9D2',
    'epoch': 9,
    'displayName': 'Разрыв Роша',
    'desc': 'Сила удара +14326,5; Недействующий закон: Магнитное пересоединение',
    'category': 'numeric',
    'slot': 'N',
    'cost': 36000000,
    'goldCost': 0,
    'diamondCost': 0,
    'maxRank': 1,
    'position': [
      75.0,
      4.5
    ],
    'primaryFamily': '',
    'bridgeEpochs': null,
    'requiresEpoch': 9,
    'requiresAny': [
      'E9D1'
    ],
    'requiresAnyCount': 1,
    'requiresPurchased': [],
    'requiresPurchasedPerEpoch': null,
    'requiresPurchasedInEitherEpoch': null,
    'tags': [
      'numeric'
    ],
    'effects': [
      {
        'type': 'stat',
        'key': 'impact_power_add',
        'value': 14326.5
      },
      {
        'type': 'param',
        'family': 'misc',
        'key': 'm9_disable_eruption',
        'value': 1.0
      }
    ]
  }
];

export const EPOCH_CORE_BY_ID: Record<string, EpochCore> = Object.fromEntries(
  EPOCH_CORES.map((core) => [core.id, core]),
);

export const CONSTELLATION_NODE_BY_ID: Record<string, ConstellationNode> = Object.fromEntries(
  CONSTELLATION_NODES.map((node) => [node.id, node]),
);

export const EPOCH_TARGET_BY_EPOCH: Record<number, EpochTargetType> = Object.fromEntries(
  EPOCH_TARGETS.map((target) => [target.epoch, target]),
);
