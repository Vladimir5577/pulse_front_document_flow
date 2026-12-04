'use client';

import { useId, useLayoutEffect, type ReactNode } from 'react';
import { createPortal } from 'react-dom';

import { AppAsideProvider, useAppAsideContext } from './AppAsideProvider';
import {
  APP_ASIDE_DEFAULT_SIZE,
  APP_ASIDE_DOCUMENTS_WIDTH_KEY,
  APP_ASIDE_MAX_SIZE,
  APP_ASIDE_MIN_SIZE,
  APP_ASIDE_TASKS_DEFAULT_SIZE,
  APP_ASIDE_TASKS_WIDTH_KEY,
  AppAsideSlot,
} from './AppAsideSlot';

export {
  APP_ASIDE_DEFAULT_SIZE,
  APP_ASIDE_DOCUMENTS_WIDTH_KEY,
  APP_ASIDE_MAX_SIZE,
  APP_ASIDE_MIN_SIZE,
  APP_ASIDE_TASKS_DEFAULT_SIZE,
  APP_ASIDE_TASKS_WIDTH_KEY,
  AppAsideProvider,
  AppAsideSlot,
};

export function AppAside({
  children,
  decorativeResizeHandle = false,
  widthKey = 'app-layout:aside-width:default',
  defaultSize = APP_ASIDE_DEFAULT_SIZE,
}: {
  children: ReactNode;
  /** Матовая полоса ресайза (::before ручки). Нужна канбану, лишняя над списком. */
  decorativeResizeHandle?: boolean;
  /** Свой ключ localStorage. Канбан, архив, история, задачи и уведомления делят APP_ASIDE_TASKS_WIDTH_KEY, документооборот — APP_ASIDE_DOCUMENTS_WIDTH_KEY. */
  widthKey?: string;
  /** Проценты при пустом ключе. Больше 80 патч прочитает как пиксели. */
  defaultSize?: number;
}) {
  const id = useId();
  const { target, stack, register, unregister } = useAppAsideContext();
  const topId = stack.length > 0 ? stack[stack.length - 1].id : null;

  useLayoutEffect(() => {
    register(id, decorativeResizeHandle, widthKey, defaultSize);
    return () => unregister(id);
  }, [decorativeResizeHandle, defaultSize, id, register, unregister, widthKey]);

  if (topId !== id || target == null) return null;
  return createPortal(children, target);
}
