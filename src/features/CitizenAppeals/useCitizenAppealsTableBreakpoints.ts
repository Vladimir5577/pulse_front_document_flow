'use client';

import { useEffect, useRef, useState } from 'react';

/**
 * Брейкпоинты по фактической ширине контейнера таблицы (а не viewport).
 * Важно, когда рядом открыта панель деталей: таблица сужается,
 * и колонки должны скрываться, даже если окно широкое.
 *
 * Пороги подобраны под суммарную ширину колонок таблицы обращений:
 * база (№ 56 + Заявитель 220) + Статус 148 + Тип 180 + Город 110 + Подано 120
 * с учётом внутренних отступов ячеек.
 */
const SM_WIDTH = 500;
const MD_WIDTH = 700;
const LG_WIDTH = 860;
const XL_WIDTH = 1000;

export function useCitizenAppealsTableBreakpoints<T extends HTMLElement>() {
  const ref = useRef<T | null>(null);
  const [width, setWidth] = useState(0);

  useEffect(() => {
    const element = ref.current;
    if (!element) return;

    const observer = new ResizeObserver((entries) => {
      for (const entry of entries) {
        setWidth(entry.contentRect.width);
      }
    });
    observer.observe(element);
    setWidth(element.getBoundingClientRect().width);

    return () => observer.disconnect();
  }, []);

  return {
    ref,
    isSm: width >= SM_WIDTH,
    isMd: width >= MD_WIDTH,
    isLg: width >= LG_WIDTH,
    isXl: width >= XL_WIDTH,
  };
}
