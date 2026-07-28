/**
 * Нейтральный пикер сотрудника или подразделения.
 *
 * Извлечён из `DocumentsFlow/DocumentUserPicker`, но намеренно НЕ повторяет его устройство:
 * тот построен на дереве организаций, у которого в проекте есть дорогой fallback
 * (сборка дерева из `/spa/api/organizations` + деталь по каждой организации).
 * Здесь выбирают ОДНУ сущность, поэтому достаточно поиска — он надёжнее и дешевле.
 */

/** Кого выбираем. */
export type OrgUserPickerMode = 'user' | 'department' | 'warehouse-responsible';

/** Выбранное значение. Форма нейтральная и не зависит от источника данных. */
export interface OrgUserPickerValue {
  id: number;
  name: string;
}

/** Строка результата поиска. */
export interface OrgUserPickerOption extends OrgUserPickerValue {
  /** Вторая строка в списке: должность сотрудника или полное имя организации. */
  hint?: string | null;
}
