'use client';

import { useAppLayout } from '@heroui-pro/react';
import { useCallback, useLayoutEffect, useRef } from 'react';

import { useLocalStorage } from '@/hooks/useLocalStorage';

import { useAppAsideContext } from './AppAsideProvider';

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

export function AppAsideSlot() {
  const { setTarget, stack } = useAppAsideContext();
  const open = stack.length > 0;
  const decorative = open && stack[stack.length - 1].decorative;
  const setAsideOpen = useAppLayout()?.setAsideOpen;
  const [, setAsideWidth] = useLocalStorage<number>(APP_ASIDE_WIDTH_KEY);
  const rootRef = useRef<HTMLDivElement>(null);

  const ref = useCallback((node: HTMLDivElement | null) => {
    rootRef.current = node;
    setTarget(node);
  }, [setTarget]);

  useLayoutEffect(() => {
    if (!open) return;
    setAsideOpen?.(true);
    return () => {
      persistAppAsideWidth(rootRef.current, setAsideWidth);
      setAsideOpen?.(false);
    };
  }, [open, setAsideOpen, setAsideWidth]);

  useLayoutEffect(() => {
    const node = rootRef.current;
    if (!node) return;
    if (decorative) node.setAttribute('data-decorative-handle', '');
    else node.removeAttribute('data-decorative-handle');
  }, [decorative]);

  useLayoutEffect(() => {
    if (!open) return;
    const onPointerUp = () => persistAppAsideWidth(rootRef.current, setAsideWidth);
    window.addEventListener('pointerup', onPointerUp, true);
    window.addEventListener('pointercancel', onPointerUp, true);
    return () => {
      window.removeEventListener('pointerup', onPointerUp, true);
      window.removeEventListener('pointercancel', onPointerUp, true);
    };
  }, [open, setAsideWidth]);

  return <div ref={ref} className="flex h-full min-h-0 flex-col" />;
}
