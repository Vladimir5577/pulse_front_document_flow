'use client';

import { useAppLayout } from '@heroui-pro/react';
import { useCallback, useLayoutEffect, useRef } from 'react';

import { useAppAsideContext } from './AppAsideProvider';

export const APP_ASIDE_DEFAULT_SIZE = 50;
export const APP_ASIDE_MAX_SIZE = 80;
export const APP_ASIDE_MIN_SIZE = '400px';
/** Канбан, архив, история, «Задачи» и уведомления: первое открытие и общая память ширины. */
export const APP_ASIDE_TASKS_WIDTH_KEY = 'app-layout:aside-width:tasks';
export const APP_ASIDE_TASKS_DEFAULT_SIZE = 40;
/** Входящие, исходящие и ознакомление: общая память ширины, первое открытие 50%. */
export const APP_ASIDE_DOCUMENTS_WIDTH_KEY = 'app-layout:aside-width:documents';

const APP_ASIDE_MIN_PX = Number.parseFloat(APP_ASIDE_MIN_SIZE);
/** Патч app-layout.js читает только этот ключ и событие `app-aside-width`. */
const APP_ASIDE_WIDTH_KEY = 'app-layout:aside-width';
const APP_ASIDE_WIDTH_EVENT = 'app-aside-width';

function readStoredAsideWidth(key: string): number | undefined {
  try {
    const raw = localStorage.getItem(key);
    if (raw == null || raw === '') return;
    const width = Number(JSON.parse(raw));
    if (Number.isFinite(width) && width > 0) return width;
  } catch {
    /* битое значение — откроем дефолтом этого экрана */
  }
  return;
}

function applyAsideWidth(key: string, defaultSize: number) {
  const width = readStoredAsideWidth(key) ?? defaultSize;
  try {
    localStorage.setItem(APP_ASIDE_WIDTH_KEY, JSON.stringify(width));
  } catch {
    /* localStorage недоступен — панель останется на asideDefaultSize патча */
  }
  window.dispatchEvent(new Event(APP_ASIDE_WIDTH_EVENT));
}

function persistAppAsideWidth(target: HTMLElement | null, key: string) {
  const panel = target?.closest('[data-slot="resizable-panel"]');
  if (!(panel instanceof HTMLElement)) return;
  const width = Math.round(panel.getBoundingClientRect().width);
  if (width < APP_ASIDE_MIN_PX) return;
  try {
    localStorage.setItem(key, JSON.stringify(width));
  } catch {
    /* ширину не запомним до следующего открытия */
  }
}

export function AppAsideSlot() {
  const { setTarget, stack } = useAppAsideContext();
  const open = stack.length > 0;
  const top = open ? stack[stack.length - 1] : null;
  const widthKey = top?.widthKey ?? APP_ASIDE_WIDTH_KEY;
  const defaultSize = top?.defaultSize ?? APP_ASIDE_DEFAULT_SIZE;
  const decorative = top?.decorative ?? false;
  const setAsideOpen = useAppLayout()?.setAsideOpen;
  const rootRef = useRef<HTMLDivElement>(null);
  const widthKeyRef = useRef(widthKey);
  const defaultSizeRef = useRef(defaultSize);
  // Ключ пишем в ref только пока панель открыта и только в эффекте: cleanup закрытия
  // идёт раньше нового эффекта, поэтому пустой стек не подменяет ключ до записи ширины.
  useLayoutEffect(() => {
    if (!open) return;
    widthKeyRef.current = widthKey;
    defaultSizeRef.current = defaultSize;
  }, [defaultSize, open, widthKey]);

  const ref = useCallback((node: HTMLDivElement | null) => {
    rootRef.current = node;
    setTarget(node);
  }, [setTarget]);

  useLayoutEffect(() => {
    if (!open) return;
    applyAsideWidth(widthKeyRef.current, defaultSizeRef.current);
    setAsideOpen?.(true);
    return () => {
      persistAppAsideWidth(rootRef.current, widthKeyRef.current);
      setAsideOpen?.(false);
    };
  }, [open, setAsideOpen]);

  useLayoutEffect(() => {
    if (!open) return;
    applyAsideWidth(widthKey, defaultSize);
    return () => {
      persistAppAsideWidth(rootRef.current, widthKey);
    };
  }, [defaultSize, open, widthKey]);

  useLayoutEffect(() => {
    const node = rootRef.current;
    if (!node) return;
    if (decorative) node.setAttribute('data-decorative-handle', '');
    else node.removeAttribute('data-decorative-handle');
  }, [decorative]);

  useLayoutEffect(() => {
    if (!open) return;
    const onPointerUp = () => persistAppAsideWidth(rootRef.current, widthKey);
    window.addEventListener('pointerup', onPointerUp, true);
    window.addEventListener('pointercancel', onPointerUp, true);
    return () => {
      window.removeEventListener('pointerup', onPointerUp, true);
      window.removeEventListener('pointercancel', onPointerUp, true);
    };
  }, [open, widthKey]);

  return <div ref={ref} className="flex h-full min-h-0 flex-col" />;
}
