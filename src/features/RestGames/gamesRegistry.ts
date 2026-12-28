export type PortalGameId =
  | 'kopatel'
  | 'bastion'
  | 'singularity'
  | 'block-blast'
  | 'tetris'
  | 'backgammon'
  | 'frog';

export type PortalGameEntry = {
  id: PortalGameId;
  href: string;
  title: string;
  genre: string;
  badge?: string;
  description: string;
  accentColor: string;
  fullBleed: boolean;
  isFeatured?: boolean;
  tags: readonly string[];
};

export const PORTAL_GAMES: readonly PortalGameEntry[] = [
  {
    id: 'kopatel',
    href: '/rest/kopatel',
    title: 'ГУП ДНР КОПАТЕЛЬ',
    genre: 'Кликер / Добыча',
    badge: 'Полная версия',
    description:
      'Добывайте 8 видов руды на время, плавьте слитки, открывайте 154 узла древа навыков, куйте 14 кирок со скинами, собирайте артефакты и разбейте Большой Камень.',
    accentColor: '#f59e0b',
    fullBleed: true,
    isFeatured: true,
    tags: ['Автосохранение', 'Таблица рекордов', 'Русский язык'],
  },
  {
    id: 'bastion',
    href: '/rest/bastion',
    title: 'ГУП ДНР Бастион',
    genre: 'Осада / Артиллерия',
    badge: 'Кампания и 2×2',
    description:
      'Пошаговая осада разрушаемых замков: 100 уровней кампании, 36 видов оружия, 20 укреплений, бои с ботом, 1×1 и кооператив 2×2.',
    accentColor: '#eab308',
    fullBleed: false,
    tags: ['Кампания 100 уровней', 'Онлайн 1×1 и 2×2', 'Рейтинг Elo'],
  },
  {
    id: 'singularity',
    href: '/rest/singularity',
    title: 'Сингулярность',
    genre: 'Космический кликер',
    description:
      'Развивайте космическую инфраструктуру от орбитальных станций до технологической сингулярности.',
    accentColor: '#8b5cf6',
    fullBleed: false,
    tags: ['Эпохи', 'Улучшения', 'Рейтинг'],
  },
  {
    id: 'block-blast',
    href: '/rest/block-blast',
    title: 'Block Blast',
    genre: 'Головоломка / Кампания',
    description:
      'Размещайте блоки на поле 8×8, очищайте ряды сериями и проходите уровни кампании.',
    accentColor: '#0ea5e9',
    fullBleed: false,
    tags: ['Кампания', 'Комбо', 'Рейтинг'],
  },
  {
    id: 'tetris',
    href: '/rest/tetris',
    title: 'Тетрис',
    genre: 'Классическая аркада',
    description:
      'Классические фигуры с ускоряющимся темпом, предпросмотром и корпоративной таблицей рекордов.',
    accentColor: '#22c55e',
    fullBleed: false,
    tags: ['Клавиатура и сенсор', 'Рейтинг'],
  },
  {
    id: 'backgammon',
    href: '/rest/backgammon',
    title: 'Длинные нарды',
    genre: 'Настольная / PvP и бот',
    description:
      'Сетевые партии с коллегами, приватные комнаты по коду, игра против бота и рейтинг Elo.',
    accentColor: '#d97706',
    fullBleed: false,
    tags: ['Онлайн PvP', 'Бот', 'Рейтинг Elo'],
  },
  {
    id: 'frog',
    href: '/rest/frog',
    title: 'Лягуш',
    genre: 'Аркада / Zuma',
    description:
      'Стреляйте разноцветными шарами по движущейся цепочке и собирайте серии из трёх одинаковых цветов.',
    accentColor: '#10b981',
    fullBleed: true,
    tags: ['Аркада', 'Быстрые раунды'],
  },
];

export function findPortalGameByPath(pathname: string | null): PortalGameEntry | undefined {
  if (!pathname) {
    return undefined;
  }
  return PORTAL_GAMES.find((game) => pathname === game.href || pathname.startsWith(`${game.href}/`));
}
