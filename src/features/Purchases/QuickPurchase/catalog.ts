export type CatalogCategoryId =
  | 'paper'
  | 'writing'
  | 'fastening'
  | 'folders'
  | 'glue'
  | 'notes'
  | 'tools';

export interface CatalogCategory {
  id: CatalogCategoryId;
  name: string;
}

export interface CatalogProduct {
  id: string;
  categoryId: CatalogCategoryId;
  name: string;
  unit: string;
  estimatedPrice: number;
  /** Код товара на tis-kanc.ru, если известен. */
  tisCode?: string;
}

export const CATALOG_CATEGORIES: CatalogCategory[] = [
  { id: 'paper', name: 'Бумага' },
  { id: 'writing', name: 'Письмо' },
  { id: 'fastening', name: 'Скрепление' },
  { id: 'folders', name: 'Папки и файлы' },
  { id: 'glue', name: 'Клей и лента' },
  { id: 'notes', name: 'Для записей' },
  { id: 'tools', name: 'Инструменты' },
];

/**
 * Популярные позиции из разбора заявок отделов.
 * Цены — ориентир до GET /spa/api/purchases/catalog: бэк подставит закупочные.
 */
export const CATALOG_PRODUCTS: CatalogProduct[] = [
  { id: 'paper-a4', categoryId: 'paper', name: 'Бумага офисная А4, 500 л.', unit: 'пачка', estimatedPrice: 420 },
  { id: 'pens-blue', categoryId: 'writing', name: 'Ручка шариковая синяя', unit: 'шт', estimatedPrice: 28, tisCode: '144385' },
  { id: 'clips', categoryId: 'fastening', name: 'Скрепки канцелярские 28 мм', unit: 'уп.', estimatedPrice: 55 },
  { id: 'staples-246', categoryId: 'fastening', name: 'Скобы для степлера №24/6', unit: 'уп.', estimatedPrice: 42 },
  { id: 'files-a4', categoryId: 'folders', name: 'Файлы-вкладыши А4', unit: 'уп.', estimatedPrice: 95 },
  { id: 'registrator', categoryId: 'folders', name: 'Папка-регистратор А4 75 мм', unit: 'шт', estimatedPrice: 195 },
  { id: 'pencil', categoryId: 'writing', name: 'Карандаш простой HB', unit: 'шт', estimatedPrice: 18 },
  { id: 'skoroshiv', categoryId: 'folders', name: 'Скоросшиватель пластиковый А4', unit: 'шт', estimatedPrice: 22 },
  { id: 'bookmarks', categoryId: 'notes', name: 'Закладки самоклеящиеся', unit: 'уп.', estimatedPrice: 68 },
  { id: 'note-block', categoryId: 'notes', name: 'Блок для записей 9×9 см', unit: 'шт', estimatedPrice: 85 },
  { id: 'scissors', categoryId: 'tools', name: 'Ножницы канцелярские', unit: 'шт', estimatedPrice: 145 },
  { id: 'glue-stick', categoryId: 'glue', name: 'Клей-карандаш', unit: 'шт', estimatedPrice: 48 },
  { id: 'tape', categoryId: 'glue', name: 'Скотч прозрачный', unit: 'шт', estimatedPrice: 72 },
  { id: 'stapler', categoryId: 'fastening', name: 'Степлер №24/6', unit: 'шт', estimatedPrice: 280 },
  { id: 'calculator', categoryId: 'tools', name: 'Калькулятор', unit: 'шт', estimatedPrice: 490 },
  { id: 'binder-clips', categoryId: 'fastening', name: 'Зажимы для бумаги 25 мм', unit: 'уп.', estimatedPrice: 95 },
  { id: 'tray', categoryId: 'tools', name: 'Лоток для бумаг горизонтальный', unit: 'шт', estimatedPrice: 240 },
  { id: 'corner-folder', categoryId: 'folders', name: 'Папка-уголок А4', unit: 'шт', estimatedPrice: 15 },
  { id: 'highlighter', categoryId: 'writing', name: 'Текстовыделитель', unit: 'шт', estimatedPrice: 45 },
  { id: 'eraser', categoryId: 'writing', name: 'Ластик', unit: 'шт', estimatedPrice: 22 },
  { id: 'corrector', categoryId: 'writing', name: 'Корректор ленточный', unit: 'шт', estimatedPrice: 62 },
  { id: 'ruler', categoryId: 'tools', name: 'Линейка 15 см', unit: 'шт', estimatedPrice: 28 },
  { id: 'organizer', categoryId: 'tools', name: 'Органайзер настольный', unit: 'шт', estimatedPrice: 380 },
  { id: 'staples-10', categoryId: 'fastening', name: 'Скобы для степлера №10', unit: 'уп.', estimatedPrice: 35 },
  { id: 'glue-pva', categoryId: 'glue', name: 'Клей ПВА', unit: 'шт', estimatedPrice: 78 },
  { id: 'sticky-notes', categoryId: 'notes', name: 'Стикеры 75×75 мм', unit: 'уп.', estimatedPrice: 72 },
];

export const productById = Object.fromEntries(CATALOG_PRODUCTS.map((p) => [p.id, p]));
