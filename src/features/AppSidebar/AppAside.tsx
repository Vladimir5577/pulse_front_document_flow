'use client';

import { useAppLayout } from '@heroui-pro/react';
import {
  createContext,
  useCallback,
  useContext,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { createPortal } from 'react-dom';

import { useLocalStorage } from '@/hooks/useLocalStorage';

export const APP_ASIDE_DEFAULT_SIZE = 50;
export const APP_ASIDE_MAX_SIZE = 80;
export const APP_ASIDE_MIN_SIZE = '400px';

const APP_ASIDE_MIN_PX = Number.parseFloat(APP_ASIDE_MIN_SIZE);
const APP_ASIDE_WIDTH_KEY = 'app-layout:aside-width';

function persistAppAsideWidth(
  target: HTMLElement | null,
  setWidth: (width: number) => void,
) {
  const panel = target?.closest('[data-slot="resizable-panel"]');
  if (!(panel instanceof HTMLElement)) return;
  const width = Math.round(panel.getBoundingClientRect().width);
  if (width < APP_ASIDE_MIN_PX) return;
  setWidth(width);
}

type AppAsideContextValue = {
  setTarget: (node: HTMLElement | null) => void;
  target: HTMLElement | null;
};

const AppAsideContext = createContext<AppAsideContextValue | null>(null);

function useAppAsideContext() {
  const ctx = useContext(AppAsideContext);
  if (!ctx) {
    throw new Error('AppAside must be used inside AppAsideProvider');
  }
  return ctx;
}

export function AppAsideProvider({ children }: { children: ReactNode }) {
  const [target, setTarget] = useState<HTMLElement | null>(null);

  return (
    <AppAsideContext.Provider value={{ target, setTarget }}>
      {children}
    </AppAsideContext.Provider>
  );
}

export function AppAsideSlot() {
  const { setTarget } = useAppAsideContext();
  const ref = useCallback(
    (node: HTMLDivElement | null) => {
      setTarget(node);
    },
    [setTarget],
  );

  return <div ref={ref} className="flex h-full min-h-0 flex-col" />;
}

export function AppAside({
  children,
  decorativeResizeHandle = false,
}: {
  children: ReactNode;
  /** Матовая полоса ресайза (::before ручки). Нужна канбану, лишняя над списком. */
  decorativeResizeHandle?: boolean;
}) {
  const { target } = useAppAsideContext();
  const setAsideOpen = useAppLayout()?.setAsideOpen;
  const [, setAsideWidth] = useLocalStorage<number>(APP_ASIDE_WIDTH_KEY);
  const targetRef = useRef(target);

  useLayoutEffect(() => {
    targetRef.current = target;
  }, [target]);

  useLayoutEffect(() => {
    setAsideOpen?.(true);
    return () => {
      persistAppAsideWidth(targetRef.current, setAsideWidth);
      setAsideOpen?.(false);
    };
  }, [setAsideOpen, setAsideWidth]);

  useLayoutEffect(() => {
    if (!target || !decorativeResizeHandle) return;
    target.setAttribute('data-decorative-handle', '');
    return () => {
      target.removeAttribute('data-decorative-handle');
    };
  }, [decorativeResizeHandle, target]);

  useLayoutEffect(() => {
    if (!target) return;

    const onPointerUp = () => persistAppAsideWidth(targetRef.current, setAsideWidth);
    window.addEventListener('pointerup', onPointerUp, true);
    window.addEventListener('pointercancel', onPointerUp, true);
    return () => {
      window.removeEventListener('pointerup', onPointerUp, true);
      window.removeEventListener('pointercancel', onPointerUp, true);
    };
  }, [setAsideWidth, target]);

  if (!target) return null;
  return createPortal(children, target);
}
