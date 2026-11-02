'use client';

import { useId, useLayoutEffect, type ReactNode } from 'react';
import { createPortal } from 'react-dom';

import { AppAsideProvider, useAppAsideContext } from './AppAsideProvider';
import {
  APP_ASIDE_DEFAULT_SIZE,
  APP_ASIDE_MAX_SIZE,
  APP_ASIDE_MIN_SIZE,
  AppAsideSlot,
} from './AppAsideSlot';

export {
  APP_ASIDE_DEFAULT_SIZE,
  APP_ASIDE_MAX_SIZE,
  APP_ASIDE_MIN_SIZE,
  AppAsideProvider,
  AppAsideSlot,
};

export function AppAside({
  children,
  decorativeResizeHandle = false,
}: {
  children: ReactNode;
  /** Матовая полоса ресайза (::before ручки). Нужна канбану, лишняя над списком. */
  decorativeResizeHandle?: boolean;
}) {
  const id = useId();
  const { target, stack, register, unregister } = useAppAsideContext();
  const topId = stack.length > 0 ? stack[stack.length - 1].id : null;

  useLayoutEffect(() => {
    register(id, decorativeResizeHandle);
    return () => unregister(id);
  }, [decorativeResizeHandle, id, register, unregister]);

  if (topId !== id || target == null) return null;
  return createPortal(children, target);
}
