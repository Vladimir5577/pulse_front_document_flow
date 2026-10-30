'use client';

import { useCallback } from 'react';

import { useAppSelector } from '@/redux/hooks';
import type { InventoryCategoryRef } from '@/types/features/inventory';

/**
 * Путь категории («Оргтехника / ПК / Мини ПК») по ссылке из позиции или вида.
 * Позиции приносят только id и имя; путь берётся из справочника, а пока он
 * не загружен — показываем имя.
 */
export function useCategoryPath() {
  const categories = useAppSelector((state) => state.inventory.categories);

  return useCallback(
    (category: InventoryCategoryRef | null | undefined): string | null =>
      category
        ? (categories.find((candidate) => candidate.id === category.id)?.path ?? category.name)
        : null,
    [categories],
  );
}
