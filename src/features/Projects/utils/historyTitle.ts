import { i18n } from '@/localization';

/** Фраза жеста из `action`; `entityTitle` — имя сущности; `extra` — второе имя (задача у метки). */
export function historyActionTitle(action: string, title = '', extra = ''): string {
  const template = i18n(action);
  const subject = title.trim();
  const other = extra.trim();
  if (template.includes('{label}')) {
    return template
      .replaceAll('{label}', subject)
      .replaceAll('{task}', other)
      .replace(' к задаче «»', '')
      .replace(' to task “”', '')
      .replace(' с задачи «»', '')
      .replace(' from task “”', '');
  }
  if (template === action) return subject || action;
  if (!subject) return template;
  if (subject.startsWith(template)) return subject;
  return `${template} «${subject}»`;
}
