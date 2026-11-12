import { getWeighingDictionary } from './dictionarySchema';
import type {
  WeighingDictionaryDefinition,
  WeighingDictionaryListParams,
  WeighingDictionaryListResponse,
  WeighingDictionaryPayload,
  WeighingDictionaryRecord,
  WeighingDictionaryValue,
} from '@/types/features/weighing';

/**
 * Временный локальный репозиторий для демонстрации каркаса без бэкенда.
 *
 * Включается только явно: NEXT_PUBLIC_WEIGHING_DEMO=1.
 * После появления go_weighing_service этот модуль удаляется целиком.
 */

const DEMO_SAMPLES: Record<string, readonly string[]> = {
  transport: ['А123ВС77', 'В456ЕК50', 'М789ОР99', 'Т321НА77', 'К654РУ50'],
  trailer: ['ЕА1234-77', 'ЕН5678-50', 'АК9012-99', 'ВМ3456-77', 'СК7890-50'],
  driver: ['Иванов Иван Иванович', 'Петров Пётр Сергеевич', 'Сидоров Алексей Николаевич', 'Кузнецов Дмитрий Андреевич', 'Смирнов Олег Викторович'],
  cargo: ['Пшеница 3 класса', 'Кукуруза', 'Ячмень', 'Свёкла сахарная', 'Подсолнечник'],
  typeOfCargo: ['Зерновые', 'Масличные', 'Корнеплоды', 'Фураж', 'Семена'],
  storage: ['Склад №1 (зерно)', 'Склад №2 (фураж)', 'Склад №3 (свёкла)', 'Склад №4 (масличные)', 'Склад №5 (семена)'],
  placement: ['Секция А', 'Секция Б', 'Секция В', 'Площадка 1', 'Площадка 2'],
  fund: ['Собственные средства', 'Кредитная линия', 'Госсубсидия', 'Инвестиционный фонд', 'Резерв'],
  carrier: ['ООО «АгроТранс»', 'ООО «Зерновоз»', 'ИП Ковалёв А.С.', 'ООО «Логистик Плюс»', 'АО «ТрансАгро»'],
  counterparty: ['ООО «Русское поле»', 'АО «Агрокомплекс»', 'ООО «Зернотрейд»', 'АО «Хлебопродукт»', 'ООО «Урожай»'],
  provider: ['ООО «Семена Юга»', 'АО «Агрохим»', 'ООО «Поле»', 'ИП Сергеев В.В.', 'ООО «Удобрения Плюс»'],
  operationType: ['Приход', 'Расход', 'Перемещение'],
  plantation: ['Поле №1 (Северное)', 'Поле №2 (Южное)', 'Поле №3 (Заречье)', 'Поле №4 (Луговое)', 'Поле №5 (Дальнее)'],
  combine: ['John Deere S780', 'Claas Lexion 770', 'Ростсельмаш RSM 161', 'New Holland CX 8.80', 'Case IH Axial-Flow'],
  combiner: ['Орлов Сергей Петрович', 'Морозов Андрей Ильич', 'Волков Николай Иванович', 'Зайцев Илья Олегович', 'Егоров Павел Андреевич'],
  weightRoom: ['Весовая №1', 'Весовая №2', 'Весовая №3'],
  userGroup: ['Администраторы', 'Операторы', 'Кладовщики', 'Лаборанты', 'Наблюдатели'],
  passType: ['Постоянный', 'Временный', 'Разовый'],
  identifierState: ['Действителен', 'Просрочен', 'Выдан', 'Не выдан', 'Деактивирован'],
  typeOfTransport: ['Тягач', 'Самосвал', 'Фургон', 'Зерновоз', 'Бортовой'],
  typeOfTrailer: ['Полуприцеп', 'Прицеп', 'Зерновоз', 'Самосвал', 'Цистерна'],
};

const demoStore = new Map<string, WeighingDictionaryRecord[]>();

function sampleValue(
  definition: WeighingDictionaryDefinition,
  field: WeighingDictionaryDefinition['fields'][number],
  index: number,
): WeighingDictionaryValue {
  if (field.type === 'boolean') {
    return field.key === 'systemRecord' ? index === 0 : index % 4 === 0;
  }

  if (field.type === 'number') {
    return field.key === 'direction' ? 1 : (index + 1) * 100;
  }

  if (field.type === 'select') {
    return field.options?.[index % (field.options.length || 1)]?.value ?? '';
  }

  if (field.key === 'name') {
    return DEMO_SAMPLES[definition.code]?.[index % 5] ?? `${definition.singular} ${index + 1}`;
  }

  if (field.key === 'inn') {
    return `7701${String(100000 + index * 137).slice(0, 6)}`;
  }

  if (field.key === 'kpp') {
    return `77010${String(index + 1).padStart(3, '0')}`;
  }

  if (field.key === 'phone') {
    return `+7 (900) ${String(100 + index)}-${String(20 + index)}-${String(10 + index)}`;
  }

  if (field.key === 'address') {
    return `г. Москва, ул. Промышленная, д. ${index + 1}`;
  }

  if (field.key === 'company') {
    return `ООО «Предприятие ${index + 1}»`;
  }

  if (field.key === 'director') {
    return DEMO_SAMPLES.driver[index % 5];
  }

  if (field.key === 'description' || field.key === 'make') {
    return `${definition.title}, запись ${index + 1}`;
  }

  return `${definition.singular} ${index + 1}`;
}

function seed(definition: WeighingDictionaryDefinition): WeighingDictionaryRecord[] {
  const count = definition.code === 'operationType' ? 3 : definition.code === 'weightRoom' ? 3 : 5;

  return Array.from({ length: count }, (_, index) => {
    const record: WeighingDictionaryRecord = { id: index + 1, deleted: false };

    for (const field of definition.fields) {
      record[field.key] = sampleValue(definition, field, index);
    }

    return record;
  });
}

function getRecords(definition: WeighingDictionaryDefinition): WeighingDictionaryRecord[] {
  let records = demoStore.get(definition.code);
  if (!records) {
    records = seed(definition);
    demoStore.set(definition.code, records);
  }
  return records;
}

export async function demoListDictionary({
  code,
  page,
  pageSize,
  search,
}: WeighingDictionaryListParams): Promise<WeighingDictionaryListResponse> {
  const definition = getWeighingDictionary(code);
  if (!definition) {
    throw new Error('Справочник не найден');
  }

  const query = search.trim().toLowerCase();
  const all = getRecords(definition).filter((record) => !record.deleted);
  const filtered = query
    ? all.filter((record) =>
      definition.searchKeys.some((key) => String(record[key] ?? '').toLowerCase().includes(query)),
    )
    : all;

  const start = (page - 1) * pageSize;
  return {
    items: filtered.slice(start, start + pageSize).map((record) => ({ ...record })),
    page,
    pageSize,
    total: filtered.length,
  };
}

export async function demoSaveDictionary(
  code: string,
  payload: WeighingDictionaryPayload,
  id?: number,
): Promise<WeighingDictionaryRecord> {
  const definition = getWeighingDictionary(code);
  if (!definition) {
    throw new Error('Справочник не найден');
  }

  const records = getRecords(definition);

  if (id) {
    const index = records.findIndex((record) => record.id === id);
    if (index < 0) {
      throw new Error('Запись не найдена');
    }
    records[index] = { ...records[index], ...payload, id };
    return { ...records[index] };
  }

  const nextId = records.reduce((max, record) => Math.max(max, record.id), 0) + 1;
  const created: WeighingDictionaryRecord = { id: nextId, deleted: false, ...payload };
  records.push(created);
  return { ...created };
}

export async function demoDeleteDictionary(code: string, id: number): Promise<void> {
  const definition = getWeighingDictionary(code);
  if (!definition) {
    throw new Error('Справочник не найден');
  }

  const record = getRecords(definition).find((item) => item.id === id);
  if (record) {
    record.deleted = true;
  }
}

export async function demoRestoreDictionary(code: string, id: number): Promise<void> {
  const definition = getWeighingDictionary(code);
  if (!definition) {
    throw new Error('Справочник не найден');
  }

  const record = getRecords(definition).find((item) => item.id === id);
  if (record) {
    record.deleted = false;
  }
}
