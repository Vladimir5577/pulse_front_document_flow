import type { ContractApplicationDetail } from '@/types/features/contractApplications';
import { formatDateTimeHumanized } from '@/lib/utils';

import {
  CONTRACT_APPLICATION_CONSUMER_TYPE_CHOICES,
  CONTRACT_APPLICATION_STATUS_CHOICES,
} from './constants';

export function getContractApplicationStatusLabel(status: string): string {
  return (
    CONTRACT_APPLICATION_STATUS_CHOICES.find((choice) => choice.value === status)
      ?.label ?? status
  );
}

export function getContractApplicationConsumerTypeLabel(type: string): string {
  return (
    CONTRACT_APPLICATION_CONSUMER_TYPE_CHOICES.find(
      (choice) => choice.value === type,
    )?.label ?? type
  );
}

export function getContractApplicationStatusColor(
  status: string,
): 'accent' | 'warning' | 'success' | 'danger' | 'default' {
  switch (status) {
    case 'in_review':
      return 'warning';
    case 'contract_sent':
      return 'default';
    case 'signed':
      return 'success';
    case 'rejected':
      return 'danger';
    case 'other':
      return 'default';
    default:
      return 'accent';
  }
}

/** Активная кнопка смены статуса — цвет/насыщенность как у Chip. */
export function getContractApplicationStatusButtonClass(status: string): string {
  switch (status) {
    case 'in_review':
      return 'bg-warning text-white hover:bg-warning';
    case 'contract_sent':
      // #AD71DD = Kanban `bg-lilac` (в HeroUI нет purple)
      return 'bg-[#AD71DD] text-white hover:bg-[#AD71DD]';
    case 'signed':
      return 'bg-success text-white hover:bg-success';
    case 'rejected':
      return 'bg-danger text-white hover:bg-danger';
    case 'other':
      return 'bg-[#777] text-white hover:bg-[#999]';
    default:
      return 'bg-accent text-white hover:bg-accent';
  }
}

type Block = Record<string, unknown> | null | undefined;

function str(block: Block, key: string): string {
  if (!block) return '';
  const value = block[key];
  if (value == null) return '';
  const text = String(value).trim();
  return text;
}

function mapLabel(
  value: string,
  map: Record<string, string>,
): string {
  return map[value] ?? value;
}

export type DetailRow = { label: string; value: string };

function pushRow(rows: DetailRow[], label: string, value: string) {
  if (!value) return;
  rows.push({ label, value });
}

export function buildRequisitesRows(block: Block): DetailRow[] {
  const rows: DetailRow[] = [];
  pushRow(rows, 'Полное наименование', str(block, 'organizationName'));
  pushRow(rows, 'Юридический адрес', str(block, 'legalAddress'));
  pushRow(rows, 'Фактический адрес', str(block, 'actualAddress'));
  pushRow(rows, 'ИНН', str(block, 'inn'));
  pushRow(rows, 'КПП', str(block, 'kpp'));
  pushRow(rows, 'ОГРН', str(block, 'ogrn'));

  const director = str(block, 'director');
  const directorPosition = str(block, 'directorPosition');
  if (director) {
    pushRow(
      rows,
      'Руководитель',
      directorPosition ? `${director}, ${directorPosition}` : director,
    );
  }

  pushRow(rows, 'Представитель', str(block, 'representativeName'));
  pushRow(rows, 'Телефон организации', str(block, 'orgPhone'));
  pushRow(rows, 'Email организации', str(block, 'orgEmail'));
  pushRow(rows, 'Расчётный счёт', str(block, 'bankAccount'));
  pushRow(rows, 'Банк', str(block, 'bankName'));
  pushRow(rows, 'БИК', str(block, 'bankBik'));
  pushRow(rows, 'Корр. счёт', str(block, 'bankCorr'));
  pushRow(rows, 'ФИО', str(block, 'personName'));
  pushRow(rows, 'Адрес', str(block, 'personAddress'));
  pushRow(rows, 'Паспорт серия', str(block, 'passportSeries'));

  const passportIssuedBy = str(block, 'passportIssuedBy');
  const passportIssuedDate = str(block, 'passportIssuedDate');
  if (passportIssuedBy) {
    pushRow(
      rows,
      'Паспорт выдан',
      passportIssuedDate
        ? `${passportIssuedBy} ${passportIssuedDate}`
        : passportIssuedBy,
    );
  }

  return rows;
}

export function buildSignerRows(block: Block): DetailRow[] {
  const rows: DetailRow[] = [];
  const signerType = str(block, 'signerType');
  if (signerType) {
    pushRow(
      rows,
      'Подписант',
      mapLabel(signerType, {
        director: 'Руководитель',
        representative: 'Представитель по доверенности',
      }),
    );
  }
  pushRow(rows, 'ФИО подписанта', str(block, 'signerName'));
  pushRow(rows, 'Должность', str(block, 'signerPosition'));
  pushRow(rows, 'Телефон подписанта', str(block, 'signerPhone'));
  pushRow(rows, 'Email подписанта', str(block, 'signerEmail'));
  pushRow(rows, 'Документ', str(block, 'signerDocument'));

  const deliveryMethod = str(block, 'deliveryMethod');
  if (deliveryMethod) {
    pushRow(
      rows,
      'Способ доставки',
      mapLabel(deliveryMethod, {
        edo: 'ЭДО',
        mail: 'Почта',
        courier: 'Курьер',
        pickup: 'Самовывоз',
      }),
    );
  }

  if (str(block, 'edo') === 'yes') {
    pushRow(rows, 'ЭДО оператор', str(block, 'edoOperator') || '—');
    pushRow(rows, 'ЭДО ID', str(block, 'edoId') || '—');
  }

  return rows;
}

export function buildWasteRows(block: Block): DetailRow[] {
  const rows: DetailRow[] = [];
  const objectCategory = str(block, 'objectCategory');
  if (objectCategory) {
    pushRow(
      rows,
      'Категория объекта',
      mapLabel(objectCategory, {
        residential: 'Жилая',
        office: 'Офисная',
        trade: 'Торговая',
        social: 'Социальная',
        construction: 'Строительная',
        other: 'Прочее',
        commercial: 'Коммерческая',
        industrial: 'Промышленная',
      }),
    );
  }
  pushRow(rows, 'Вид отходов', str(block, 'wasteName'));
  pushRow(rows, 'Код ФККО', str(block, 'wasteCode'));

  const calcAmount = str(block, 'calcAmount');
  if (calcAmount) {
    const calcUnit = str(block, 'calcUnit');
    const unitLabel = calcUnit === 'm3' ? 'м³' : calcUnit;
    pushRow(
      rows,
      'Объём',
      unitLabel ? `${calcAmount} ${unitLabel}` : calcAmount,
    );
  }

  const wastePassport = str(block, 'wastePassport');
  if (wastePassport) {
    pushRow(rows, 'Паспорт отходов', wastePassport === 'yes' ? 'Есть' : 'Нет');
  }

  return rows;
}

export function buildSiteRows(block: Block): DetailRow[] {
  const rows: DetailRow[] = [];
  pushRow(rows, 'Название', str(block, 'siteName'));
  pushRow(rows, 'Адрес', str(block, 'siteAddress'));
  pushRow(rows, 'Вид деятельности', str(block, 'siteActivity'));

  const siteArea = str(block, 'siteArea');
  if (siteArea) pushRow(rows, 'Площадь', `${siteArea} м²`);

  pushRow(rows, 'Численность сотрудников', str(block, 'siteStaffCount'));

  const sitePurpose = str(block, 'sitePurpose');
  if (sitePurpose) {
    pushRow(
      rows,
      'Назначение',
      mapLabel(sitePurpose, {
        residential: 'Жилое',
        non_residential: 'Нежилое',
        land: 'Земельный участок',
      }),
    );
  }

  const ownership = str(block, 'ownership');
  if (ownership) {
    pushRow(
      rows,
      'Право пользования',
      mapLabel(ownership, {
        owned: 'Собственность',
        own: 'Собственность',
        rent: 'Аренда',
      }),
    );
  }

  pushRow(rows, 'Документ на собственность', str(block, 'ownershipDocDetails'));
  pushRow(rows, 'Документ на аренду', str(block, 'rentDocDetails'));
  return rows;
}

export function buildContainersRows(block: Block): DetailRow[] {
  const rows: DetailRow[] = [];
  const containerOwnership = str(block, 'containerOwnership');
  if (containerOwnership) {
    pushRow(
      rows,
      'Контейнеры',
      mapLabel(containerOwnership, {
        operator: 'Оператора',
        own: 'Собственные',
        shared: 'Общие',
      }),
    );
  }

  const containerMaterial = str(block, 'containerMaterial');
  if (containerMaterial) {
    pushRow(
      rows,
      'Материал',
      mapLabel(containerMaterial, { metal: 'Металл', plastic: 'Пластик' }),
    );
  }

  pushRow(rows, 'Тип контейнера', str(block, 'containerKind'));

  const containerVolume = str(block, 'containerVolume');
  if (containerVolume) {
    const other = str(block, 'containerVolumeOther');
    pushRow(
      rows,
      'Объём контейнера',
      other
        ? `${containerVolume} м³ (${other})`
        : `${containerVolume} м³`,
    );
  }

  const containerCount = str(block, 'containerCount');
  if (containerCount) pushRow(rows, 'Количество', `${containerCount} шт.`);

  const containerSchedule = str(block, 'containerSchedule');
  if (containerSchedule) {
    pushRow(
      rows,
      'График вывоза',
      mapLabel(containerSchedule, {
        daily: 'Ежедневно',
        twice_week: '2 раза в неделю',
        once_week: '1 раз в неделю',
      }),
    );
  }

  pushRow(rows, 'Место накопления', str(block, 'accumulationAddress'));
  return rows;
}

export function buildExtraRows(block: Block): DetailRow[] {
  const rows: DetailRow[] = [];
  pushRow(rows, 'Контактное лицо на объекте', str(block, 'siteContactName'));
  pushRow(rows, 'Телефон контактного лица', str(block, 'siteContactPhone'));
  pushRow(rows, 'Условия доступа', str(block, 'accessConditions'));
  pushRow(rows, 'Сообщение', str(block, 'message'));
  return rows;
}

function appendSection(lines: string[], title: string, rows: DetailRow[]) {
  if (rows.length === 0) return;
  lines.push('', title, '----------------');
  for (const row of rows) {
    lines.push(`${row.label}: ${row.value}`);
  }
}

/** Текст заявки для буфера (как в PHP «Скопировать содержимое заявки»). */
export function buildContractApplicationCopyText(
  detail: ContractApplicationDetail,
): string {
  const lines: string[] = [
    `Заявка ${detail.publicId}`,
    '----------------',
    `Номер: ${detail.publicId}`,
    `Статус: ${detail.statusLabel}`,
    `Дата подачи: ${formatDateTimeHumanized(detail.createdAt)}`,
    '',
    'Данные потребителя',
    '----------------',
    `Тип: ${detail.consumerTypeLabel}`,
    `Наименование: ${detail.consumerName}`,
    `Организация: ${detail.organization || '—'}`,
    `Телефон: ${detail.primaryPhone || '—'}`,
    `Email: ${detail.primaryEmail || '—'}`,
  ];

  if (detail.adminComment) {
    lines.push(
      '',
      'Комментарий администратора',
      '----------------',
      detail.adminComment,
    );
  }

  appendSection(lines, 'Реквизиты', buildRequisitesRows(detail.requisites));
  appendSection(lines, 'Подписант и доставка', buildSignerRows(detail.signer));
  appendSection(lines, 'Сведения об отходах', buildWasteRows(detail.waste));
  appendSection(lines, 'Объект', buildSiteRows(detail.site));
  appendSection(lines, 'Контейнеры и вывоз', buildContainersRows(detail.containers));
  appendSection(lines, 'Дополнительная информация', buildExtraRows(detail.extra));

  return lines.join('\n');
}
