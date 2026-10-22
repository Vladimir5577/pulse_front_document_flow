import { DEFAULT_LOCALE, i18n } from '@/localization';

/** Фраза жеста из `action`; `entityTitle` — имя сущности; `extra` — второе имя (задача у метки). */
export function historyActionTitle(action: string, title = '', extra = '', isChild = false): string {
  if (
    action === 'card.updated.estimate' ||
    action === 'time_entry.created' ||
    action === 'time_entry.deleted'
  ) {
    const template = i18n(action);
    return template === action ? action : template;
  }
  const subject = title.trim();
  const other = extra.trim();
  const key = historyKey(action, other, isChild);
  if (action === 'label.added' || action === 'label.removed') {
    return i18n(key, DEFAULT_LOCALE, [subject, other]);
  }
  const template = i18n(key);
  if (template === action) return subject || action;
  if (!subject) return template;
  if (subject.startsWith(template)) return subject;
  return `${template} «${subject}»`;
}

function historyKey(action: string, extra: string, isChild: boolean): string {
  if (isChild) return `${action}.child`;
  if (extra && (action === 'label.added' || action === 'label.removed')) return `${action}.task`;
  return action;
}
