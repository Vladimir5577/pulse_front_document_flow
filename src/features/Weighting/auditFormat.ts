import type { WeighingAuditRecord } from '@/types/features/weighing';

export const AUDIT_ACTION_LABEL: Record<string, string> = {
  created: 'Создан',
  closed: 'Закрыт',
  flow_closed: 'Поточный режим',
  cancelled: 'Отменён',
  restored: 'Восстановлен',
  edited: 'Изменён',
  document_saved: 'Документ',
};

const DOCUMENT_KIND_LABEL: Record<string, string> = {
  ttn: 'ТТН',
  torg12: 'ТОРГ-12',
  invoice: 'Счёт-фактура',
};

const AUDIT_FIELD_LABEL: Record<string, string> = {
  transport: 'Транспорт',
  trailer: 'Прицеп',
  driver: 'Водитель',
  cargo: 'Груз',
  counterparty: 'Контрагент',
  carrier: 'Перевозчик',
  storage: 'Склад',
  operationType: 'Тип операции',
  firstWeightKg: 'Вес 1, кг',
  secondWeightKg: 'Вес 2, кг',
  firstMeasuredAt: 'Дата 1-го',
  secondMeasuredAt: 'Дата 2-го',
  ttnNumber: 'Номер ТТН',
  dogovor: 'Договор',
  putevka: 'Путевка',
  prilozhenie: 'Приложение',
  customerOrganization: 'Заказчик',
  shipperOrganization: 'Отправитель',
  consigneeOrganization: 'Получатель',
  payerOrganization: 'Плательщик',
  carrierOrganization: 'Перевозчик',
  trailerNumber: 'Прицеп',
  typeOfTrailer: 'Тип прицепа',
  loadPoint: 'Пункт погрузки',
  uploadPoint: 'Пункт разгрузки',
  distance: 'Расстояние',
  routeDistance: 'Маршрут, км',
  cargoCapacity: 'Грузоподъёмность',
  cargoReleaseName: 'Отпуск разрешил',
  cargoReleaseWorkAs: 'Должность отпустившего',
  accountantName: 'Главный бухгалтер',
  cargoPickUpName: 'Груз принял',
  cargoPickUpWorkAs: 'Должность принявшего',
  consigneeName: 'Получатель (подпись)',
  consigneeWorkAs: 'Должность получателя',
  additionalInfo: 'Дополнительно',
  priceCargo: 'Цена груза',
  priceTransportation: 'Стоимость перевозки',
  forwarder: 'Экспедитор',
  name: 'Номер/название',
  date: 'Дата',
  consigneeOrgName: 'Получатель',
  providerOrgName: 'Поставщик',
  structName: 'Структурное подразделение',
  foundation: 'Основание',
  nds: 'НДС, %',
  shipperName: 'Отгрузил',
  shipperWorkAs: 'Должность отгрузившего',
  proxyName: 'Доверенность',
  proxyDate: 'Дата доверенности',
  proxyGivenBy: 'Кем выдана',
  documentName: 'Документ',
  chiefName: 'Руководитель',
  businessmanName: 'Индивидуальный предприниматель',
  regIpCertificate: 'Свидетельство ИП',
};

function formatAuditValue(field: string, value: unknown): string {
  if (value === null || value === undefined || value === '') {
    return '—';
  }
  if (field.endsWith('Kg') && typeof value === 'number') {
    return value.toLocaleString('ru-RU', { maximumFractionDigits: 3 });
  }
  if (field.endsWith('At') && typeof value === 'string') {
    return value.replace('T', ' ');
  }
  if (typeof value === 'number') {
    return value.toLocaleString('ru-RU', { maximumFractionDigits: 3 });
  }
  return String(value);
}

interface AuditChange {
  old: unknown;
  new: unknown;
}

function readChanges(value: unknown): Record<string, AuditChange> | null {
  if (!value || typeof value !== 'object') {
    return null;
  }
  const entries = Object.entries(value as Record<string, unknown>).filter(
    (entry): entry is [string, AuditChange] =>
      Boolean(entry[1]) && typeof entry[1] === 'object' && 'old' in (entry[1] as object),
  );
  return entries.length > 0 ? Object.fromEntries(entries) : null;
}

function describeChanges(changes: Record<string, AuditChange>): string {
  return Object.entries(changes)
    .map(([field, change]) => {
      const label = AUDIT_FIELD_LABEL[field] ?? field;
      return `${label}: ${formatAuditValue(field, change.old)} → ${formatAuditValue(
        field,
        change.new,
      )}`;
    })
    .join('; ');
}

/** Человекочитаемое описание записи аудита. */
export function describeAudit(record: WeighingAuditRecord): string {
  const changes = readChanges(record.payload.changes);
  if (record.action === 'document_saved') {
    const kind = record.payload.kind;
    const label =
      typeof kind === 'string' ? (DOCUMENT_KIND_LABEL[kind] ?? kind) : 'Документ';
    return changes ? `${label}: ${describeChanges(changes)}` : `${label} сохранён`;
  }

  if (changes) {
    return describeChanges(changes);
  }

  const weight =
    record.payload.firstWeightKg ?? record.payload.secondWeightKg ?? record.payload.tareKg;
  if (typeof weight === 'number') {
    return `Вес: ${weight.toLocaleString('ru-RU', { maximumFractionDigits: 3 })} кг`;
  }

  return '—';
}
