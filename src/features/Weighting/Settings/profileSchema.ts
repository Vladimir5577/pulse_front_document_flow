import type { WeighingSettingsValues } from '@/types/features/weighing';

export type ProfileFieldType = 'text' | 'number' | 'bool' | 'select' | 'password' | 'textarea';

export interface ProfileField {
  key: string;
  label: string;
  type: ProfileFieldType;
  hint?: string;
  options?: { value: string; label: string }[];
}

export interface ProfileSection {
  scope: string;
  title: string;
  description: string;
  agent: boolean;
  fields: ProfileField[];
}

export const PROFILE_SECTIONS: ProfileSection[] = [
  {
    scope: 'scoreboard',
    title: 'Табло',
    description: 'Модель, интерфейс и интервал обновления табло весовой.',
    agent: true,
    fields: [
      { key: 'enable', label: 'Включено', type: 'bool' },
      {
        key: 'model',
        label: 'Модель',
        type: 'select',
        options: [
          { value: 'CD-3000', label: 'CAS CD-3000' },
          { value: 'YHL-50', label: 'YHL-50' },
          { value: 'MEGAPROM', label: 'Мегапром' },
        ],
      },
      {
        key: 'interfaceType',
        label: 'Интерфейс',
        type: 'select',
        options: [
          { value: 'socket', label: 'TCP/IP' },
          { value: 'com', label: 'COM-порт' },
        ],
      },
      { key: 'socketIp', label: 'IP табло', type: 'text' },
      { key: 'socketPort', label: 'Порт', type: 'number' },
      { key: 'comName', label: 'COM-порт', type: 'text' },
      { key: 'baudrate', label: 'Скорость', type: 'text' },
      { key: 'intervalSec', label: 'Интервал, с', type: 'number' },
      { key: 'platformNumber', label: 'Платформа', type: 'number' },
      {
        key: 'units',
        label: 'Единицы',
        type: 'select',
        options: [
          { value: 'kg', label: 'кг' },
          { value: 't', label: 'тонны' },
        ],
      },
      { key: 'rts', label: 'RTS', type: 'bool' },
      { key: 'dtr', label: 'DTR', type: 'bool' },
    ],
  },
  {
    scope: 'speech',
    title: 'Звук и речь',
    description: 'Голосовые подсказки оператору и водителю.',
    agent: true,
    fields: [
      { key: 'enable', label: 'Включено', type: 'bool' },
      {
        key: 'speechType',
        label: 'Тип синтезатора',
        type: 'select',
        options: [
          { value: '1', label: 'Системный' },
          { value: '2', label: 'Внешний' },
        ],
      },
      { key: 'volume', label: 'Громкость, %', type: 'number', hint: '0–100' },
      { key: 'rate', label: 'Скорость', type: 'number' },
      { key: 'platformNumber', label: 'Платформа', type: 'number' },
      { key: 'messageText', label: 'Фраза 1', type: 'text' },
      { key: 'messageTextTwo', label: 'Фраза 2', type: 'text' },
      { key: 'messageTextThree', label: 'Фраза 3', type: 'text' },
    ],
  },
  {
    scope: 'skud',
    title: 'СКУД',
    description: 'Шлагбаум, светофор, ИК-датчики и считыватель.',
    agent: true,
    fields: [
      { key: 'enableSkud', label: 'СКУД включён', type: 'bool' },
      {
        key: 'barrierWorkMode',
        label: 'Режим шлагбаума',
        type: 'select',
        options: [
          { value: '1', label: 'Автоматический' },
          { value: '2', label: 'Ручной' },
          { value: '3', label: 'Отключён' },
        ],
      },
      { key: 'barrierInOpen', label: 'Въезд: открыть', type: 'text' },
      { key: 'barrierInClose', label: 'Въезд: закрыть', type: 'text' },
      { key: 'barrierOutOpen', label: 'Выезд: открыть', type: 'text' },
      { key: 'barrierOutClose', label: 'Выезд: закрыть', type: 'text' },
      { key: 'enableTrafficLight', label: 'Светофор', type: 'bool' },
      {
        key: 'trafficLightWorkMode',
        label: 'Режим светофора',
        type: 'select',
        options: [
          { value: '1', label: 'Автоматический' },
          { value: '2', label: 'Ручной' },
        ],
      },
      { key: 'useTrafficLightDelay', label: 'Задержка светофора', type: 'bool' },
      { key: 'trafficLightDelayValue', label: 'Задержка, с', type: 'number' },
      { key: 'enableIrSensors', label: 'ИК-датчики', type: 'bool' },
      { key: 'invertS1', label: 'Инверсия S1', type: 'bool' },
      { key: 'invertS2', label: 'Инверсия S2', type: 'bool' },
      { key: 'enableReader', label: 'Считыватель', type: 'bool' },
      {
        key: 'readerWorkMode',
        label: 'Режим считывателя',
        type: 'select',
        options: [
          { value: '1', label: 'Touch Memory' },
          { value: '2', label: 'Wiegand' },
        ],
      },
      {
        key: 'interfaceType',
        label: 'Интерфейс',
        type: 'select',
        options: [
          { value: 'com', label: 'COM-порт' },
          { value: 'socket', label: 'TCP/IP' },
        ],
      },
      { key: 'comName', label: 'COM-порт', type: 'text' },
      { key: 'socketIp', label: 'IP контроллера', type: 'text' },
      { key: 'socketPort', label: 'Порт', type: 'number' },
    ],
  },
  {
    scope: 'email',
    title: 'E-mail',
    description: 'SMTP-профиль и периодические отчёты. Пароль не отдаётся в портал.',
    agent: false,
    fields: [
      { key: 'enable', label: 'Включено', type: 'bool' },
      { key: 'smtpHost', label: 'SMTP-сервер', type: 'text' },
      { key: 'smtpPort', label: 'Порт', type: 'number' },
      { key: 'useSsl', label: 'SSL/TLS', type: 'bool' },
      { key: 'userMail', label: 'Почта отправителя', type: 'text' },
      { key: 'userPassword', label: 'Пароль', type: 'password', hint: 'Оставьте ***, чтобы не менять' },
      { key: 'adresantName', label: 'Имя получателя', type: 'text' },
      { key: 'adresantMail', label: 'Почта получателя', type: 'text' },
      { key: 'message', label: 'Тема письма', type: 'text' },
      { key: 'messageBody', label: 'Текст письма', type: 'text' },
      { key: 'periodFlag', label: 'Периодическая отправка', type: 'bool' },
      { key: 'timePeriod', label: 'Период, мин', type: 'number' },
      { key: 'sendFlag', label: 'После взвешивания', type: 'bool' },
      { key: 'excelFlag', label: 'Вложением XLSX', type: 'bool' },
    ],
  },
  {
    scope: 'integration',
    title: 'Интеграция',
    description: 'Файловый обмен справочниками и взвешиваниями.',
    agent: false,
    fields: [
      { key: 'enable', label: 'Включено', type: 'bool' },
      { key: 'integrationMode', label: 'Режим', type: 'number' },
      { key: 'uploadFilePath', label: 'Каталог выгрузки', type: 'text' },
      { key: 'downloadFilePath', label: 'Каталог загрузки', type: 'text' },
      { key: 'timePeriod', label: 'Интервал, мин', type: 'number' },
      { key: 'downloadPeriodTime', label: 'Загрузка, мин', type: 'number' },
      { key: 'withCargo', label: 'Грузы', type: 'bool' },
      { key: 'withCounterparty', label: 'Контрагенты', type: 'bool' },
      { key: 'withStorage', label: 'Склады', type: 'bool' },
      { key: 'withUsers', label: 'Пользователи', type: 'bool' },
      { key: 'withWeighing', label: 'Взвешивания', type: 'bool' },
    ],
  },
  {
    scope: 'c1',
    title: '1С',
    description: 'HTTP-интегратор 1С. Пароль хранится на сервере и не отдаётся в портал.',
    agent: false,
    fields: [
      { key: 'enable', label: 'Включено', type: 'bool' },
      { key: 'ip', label: 'IP', type: 'text' },
      { key: 'port', label: 'Порт', type: 'number' },
      { key: 'server', label: 'Сервер', type: 'text' },
      { key: 'refr', label: 'База', type: 'text' },
      { key: 'userName', label: 'Пользователь', type: 'text' },
      { key: 'password', label: 'Пароль', type: 'password', hint: 'Оставьте ***, чтобы не менять' },
      { key: 'pathToDb', label: 'Путь к базе', type: 'text' },
      { key: 'pathToImage', label: 'Каталог изображений', type: 'text' },
    ],
  },
  {
    scope: 'axle',
    title: 'Оси',
    description: 'Динамическое поосное взвешивание: пороги и окно усреднения.',
    agent: true,
    fields: [
      { key: 'enable', label: 'Включено', type: 'bool' },
      { key: 'platformNumber', label: 'Платформа', type: 'number' },
      { key: 'interval', label: 'Интервал, мс', type: 'number' },
      {
        key: 'axleMode',
        label: 'Режим',
        type: 'select',
        options: [
          { value: '1', label: 'Режим 1' },
          { value: '2', label: 'Режим 2' },
        ],
      },
      { key: 'axleNotification', label: 'Уведомление', type: 'number' },
      { key: 'limitOfStart', label: 'Порог старта, кг', type: 'number' },
      { key: 'interAxle', label: 'Межосевое, мм', type: 'number' },
      { key: 'minAxle', label: 'Мин. ось, кг', type: 'number' },
      { key: 'windowSize', label: 'Окно', type: 'number' },
      { key: 'periodDelay', label: 'Задержка, мс', type: 'number' },
      { key: 'storeData', label: 'Сохранять точки', type: 'bool' },
      { key: 'type', label: 'Тип', type: 'number' },
    ],
  },
  {
    scope: 'kfkh',
    title: 'КФХ',
    description: 'Учёт крестьянско-фермерских хозяйств.',
    agent: true,
    fields: [{ key: 'enable', label: 'Включено', type: 'bool' }],
  },
];

export function sectionByScope(scope: string): ProfileSection | undefined {
  return PROFILE_SECTIONS.find((section) => section.scope === scope);
}

export function readValue(
  values: WeighingSettingsValues,
  key: string,
): string | number | boolean {
  const value = values[key];
  if (typeof value === 'number' || typeof value === 'boolean' || typeof value === 'string') {
    return value;
  }
  return '';
}
