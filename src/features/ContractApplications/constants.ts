export const CONTRACT_APPLICATION_STATUS_CHOICES = [
  { value: 'new', label: 'Новая' },
  { value: 'in_review', label: 'На проверке' },
  { value: 'contract_sent', label: 'Договор отправлен' },
  { value: 'signed', label: 'Подписан' },
  { value: 'other', label: 'Другие вопросы' },
  { value: 'rejected', label: 'Отклонена' },
] as const;

export const CONTRACT_APPLICATION_CONSUMER_TYPE_CHOICES = [
  { value: 'legal', label: 'Юридическое лицо' },
  { value: 'ip', label: 'ИП' },
  { value: 'person', label: 'Физическое лицо' },
] as const;

export const DEFAULT_CONTRACT_APPLICATION_PAGE_SIZE = 20;
