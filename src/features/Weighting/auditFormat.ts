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
  return String(value);
}

/** Человекочитаемое описание записи аудита. */
export function describeAudit(record: WeighingAuditRecord): string {
  if (record.action === 'document_saved') {
    const kind = record.payload.kind;
    const labels: Record<string, string> = {
      ttn: 'ТТН',
      torg12: 'ТОРГ-12',
      invoice: 'Счёт-фактура',
    };
    return typeof kind === 'string' ? labels[kind] ?? kind : 'Документ сохранён';
  }

  const changes = record.payload.changes;
  if (changes) {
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

  const weight =
    record.payload.firstWeightKg ?? record.payload.secondWeightKg ?? record.payload.tareKg;
  if (typeof weight === 'number') {
    return `Вес: ${weight.toLocaleString('ru-RU', { maximumFractionDigits: 3 })} кг`;
  }

  return '—';
}
