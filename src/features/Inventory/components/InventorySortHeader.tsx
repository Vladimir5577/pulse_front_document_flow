'use client';

import { ArrowDown, ArrowUp } from '@gravity-ui/icons';

type InventorySortHeaderProps = {
  label: string;
  sortDirection?: 'ascending' | 'descending';
};

/**
 * Заголовок сортируемой колонки: подпись и стрелка направления.
 *
 * Свой, а не общий с разделом пользователей: модуль вынесут в микросервис, и импорт
 * из соседней фичи пришлось бы распутывать при переезде. Двадцать строк разметки
 * дешевле такой связи.
 */
export function InventorySortHeader({ label, sortDirection }: InventorySortHeaderProps) {
  return (
    <span className="text-accent inline-flex items-center gap-1">
      <span>{label}</span>
      {sortDirection === 'ascending' ? (
        <ArrowUp className="size-3.5 shrink-0" aria-hidden />
      ) : null}
      {sortDirection === 'descending' ? (
        <ArrowDown className="size-3.5 shrink-0" aria-hidden />
      ) : null}
    </span>
  );
}
