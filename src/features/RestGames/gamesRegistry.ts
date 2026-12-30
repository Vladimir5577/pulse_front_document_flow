export type PortalGameId =
  | 'hate'
  | 'bastion'
  | 'kopatel'
  | 'singularity'
  | 'block-blast'
  | 'tetris'
  | 'backgammon'
  | 'frog';

export type PortalGameCategory = 'strategy' | 'clicker' | 'puzzle' | 'arcade';

export type PortalGameEntry = {
  id: PortalGameId;
  href: string;
  title: string;
  genre: string;
  category: PortalGameCategory;
  categoryLabel: string;
  description: string;
  previewImage: string;
  accentColor: string;
  fullBleed: boolean;
  badge?: string;
  isFeatured?: boolean;
  tags: readonly string[];
};

export type PortalGameCategoryFilter = {
  id: 'all' | PortalGameCategory;
  label: string;
};

export const PORTAL_GAME_CATEGORIES: readonly PortalGameCategoryFilter[] = [
  { id: 'all', label: 'Все игры' },
  { id: 'strategy', label: 'Стратегии' },
  { id: 'clicker', label: 'Кликеры' },
  { id: 'puzzle', label: 'Головоломки' },
  { id: 'arcade', label: 'Аркады и настольные' },
];

export const PORTAL_GAMES: readonly PortalGameEntry[] = [
  {
    id: 'kopatel',
    href: '/rest/kopatel',
    title: 'ГУП ДНР КОПАТЕЛЬ',
    genre: 'Кликер / Добыча',
    category: 'clicker',
    categoryLabel: 'Кликеры',
    badge: 'Полная версия',
    description:
      'Добывайте руду на время, плавьте слитки, куйте кирки и прокачивайте древо навыков до Большого Камня.',
    previewImage: '/games/previews/kopatel.webp',
    accentColor: '#f59e0b',
    fullBleed: true,
    isFeatured: true,
    tags: ['Автосохранение', 'Таблица рекордов', 'Русский язык'],
  },
  {
    id: 'hate',
    href: '/rest/hate',
    title: 'ГУП ДНР ХЕЙТ',
    genre: 'Артиллерия / Мультиплеер',
    category: 'strategy',
    categoryLabel: 'Стратегии',
    badge: 'Комнаты 2–4',
    description:
      'Пошаговая 2D-артиллерия на 6 локациях ДНР: IT-команда ДСК, 22 вида оружия и комнаты 2–4 игрока.',
    previewImage: '/games/previews/hate.webp',
    accentColor: '#facc15',
    fullBleed: true,
    tags: ['6 карт ДНР', 'Комнаты 2–4', '22 оружия'],
  },
  {
    id: 'bastion',
    href: '/rest/bastion',
    title: 'Бастион',
    genre: 'Тактика / Артиллерия',
    category: 'strategy',
    categoryLabel: 'Стратегии',
    badge: 'Реальное время',
    description:
      'Артиллерийские дуэли крепостей с активной паузой, экипажем, энергетикой, ПВО, щитами и 12 миссиями.',
    previewImage: '/games/previews/bastion.webp',
    accentColor: '#dc2626',
    fullBleed: true,
    tags: ['Активная пауза', '16 орудий', 'Абордаж и ПВО'],
  },
  {
    id: 'singularity',
    href: '/rest/singularity',
    title: 'Сингулярность',
    genre: 'Космический кликер',
    category: 'clicker',
    categoryLabel: 'Кликеры',
    description:
      'Развивайте космическую инфраструктуру от орбитальных станций до технологической сингулярности.',
    previewImage: '/games/previews/singularity.webp',
    accentColor: '#8b5cf6',
    fullBleed: false,
    tags: ['Эпохи', 'Улучшения', 'Рейтинг'],
  },
  {
    id: 'block-blast',
    href: '/rest/block-blast',
    title: 'Block Blast',
    genre: 'Головоломка / Кампания',
    category: 'puzzle',
    categoryLabel: 'Головоломки',
    description:
      'Размещайте фигуры на поле 8×8, очищайте линии сериями и проходите уровни кампании.',
    previewImage: '/games/previews/block-blast.webp',
    accentColor: '#0ea5e9',
    fullBleed: false,
    tags: ['Кампания', 'Комбо', 'Рейтинг'],
  },
  {
    id: 'tetris',
    href: '/rest/tetris',
    title: 'Тетрис',
    genre: 'Классическая головоломка',
    category: 'puzzle',
    categoryLabel: 'Головоломки',
    description:
      'Классические фигуры с растущей скоростью, предпросмотром хода и общей таблицей рекордов.',
    previewImage: '/games/previews/tetris.webp',
    accentColor: '#22c55e',
    fullBleed: false,
    tags: ['Клавиатура и сенсор', 'Рейтинг'],
  },
  {
    id: 'backgammon',
    href: '/rest/backgammon',
    title: 'Длинные нарды',
    genre: 'Настольная / PvP и бот',
    category: 'arcade',
    categoryLabel: 'Аркады и настольные',
    description:
      'Сетевые партии с коллегами, приватные комнаты по коду, игра против бота и рейтинг Elo.',
    previewImage: '/games/previews/backgammon.webp',
    accentColor: '#d97706',
    fullBleed: false,
    tags: ['Онлайн PvP', 'Бот', 'Рейтинг Elo'],
  },
  {
    id: 'frog',
    href: '/rest/frog',
    title: 'Лягуш',
    genre: 'Аркада / Zuma',
    category: 'arcade',
    categoryLabel: 'Аркады и настольные',
    description:
      'Стреляйте цветными шарами по движущейся цепочке и собирайте серии из трёх одинаковых.',
    previewImage: '/games/previews/frog.webp',
    accentColor: '#10b981',
    fullBleed: true,
    tags: ['Аркада', 'Быстрые раунды'],
  },
];

export function findPortalGameByPath(pathname: string | null): PortalGameEntry | undefined {
  if (!pathname) {
    return undefined;
  }
  return PORTAL_GAMES.find(
    (game) => pathname === game.href || pathname.startsWith(`${game.href}/`),
  );
}

export function findPortalGameById(id: PortalGameId): PortalGameEntry | undefined {
  return PORTAL_GAMES.find((game) => game.id === id);
}
