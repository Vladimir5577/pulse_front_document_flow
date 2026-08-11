'use client';

import { useLayoutEffect, useRef, type RefObject } from 'react';

import {
  DYN_TAB,
  computeTabShape,
  easeOutCubic,
  lerpMetrics,
  type BlobMetrics,
  type TabShape,
} from './dynamicTabGeometry';

export interface DynamicTabShapeRefs {
  /** The positioned ancestor the blob is absolutely positioned in (the tab strip content, scrolls with tabs). */
  stripRef: RefObject<HTMLElement | null>;
  /** Scrollable wrapper of the strip (horizontal). May equal strip's parent. */
  scrollerRef: RefObject<HTMLElement | null>;
  /** The canvas panel below the bar. */
  canvasRef: RefObject<HTMLElement | null>;
}

interface MeasuredBlob {
  activeTab: HTMLElement;
  canvasOffsetX: number;
  metrics: BlobMetrics;
}

type SyncMode = 'animate' | 'snap';

const px = (value: number): string => `${value}px`;

export function useDynamicTabShape(
  refs: DynamicTabShapeRefs,
  /** CSS selector of the currently active tab element inside strip, e.g. `[data-selected=true]`. */
  activeSelector: string,
  /** Re-measure trigger — change of this value re-syncs (e.g. selected id + tabs count). */
  syncKey: unknown,
): void {
  const { stripRef, scrollerRef, canvasRef } = refs;
  const currentMetricsRef = useRef<BlobMetrics | null>(null);
  const currentActiveTabRef = useRef<HTMLElement | null>(null);
  const targetRef = useRef<MeasuredBlob | null>(null);
  const animationFrameRef = useRef<number | null>(null);
  /** Наблюдатель сработал во время анимации — досинхронизироваться после неё. */
  const pendingResyncRef = useRef(false);

  useLayoutEffect(() => {
    const strip = stripRef.current;
    const scroller = scrollerRef.current;
    const canvas = canvasRef.current;

    // Проект грузится асинхронно: до появления полосы и холста мерить нечего,
    // эффект перезапустится по syncKey, когда они смонтируются.
    if (!strip || !scroller || !canvas) {
      return;
    }

    const reducedMotionQuery =
      typeof window.matchMedia === 'function'
        ? window.matchMedia('(prefers-reduced-motion: reduce)')
        : null;

    const cancelAnimation = (): void => {
      if (animationFrameRef.current !== null) {
        cancelAnimationFrame(animationFrameRef.current);
        animationFrameRef.current = null;
      }
      pendingResyncRef.current = false;
    };

    const measure = (): MeasuredBlob | null => {
      const activeTab = strip.querySelector<HTMLElement>(activeSelector);
      if (!activeTab) return null;

      const stripRect = strip.getBoundingClientRect();
      const canvasRect = canvas.getBoundingClientRect();

      return {
        activeTab,
        canvasOffsetX: stripRect.left - canvasRect.left,
        metrics: {
          x: activeTab.offsetLeft,
          width: activeTab.offsetWidth,
          canvasWidth: canvasRect.width,
        },
      };
    };

    const writeFrame = (metrics: BlobMetrics, canvasOffsetX: number): void => {
      const shape = computeTabShape({
        ...metrics,
        x: metrics.x + canvasOffsetX,
      });

      strip.style.setProperty('--dyn-blob-x', px(metrics.x));
      strip.style.setProperty('--dyn-blob-w', px(metrics.width));
      strip.style.setProperty('--dyn-r-top', px(shape.rTop));
      strip.style.setProperty('--dyn-cut-l', px(shape.rCutoutL));
      strip.style.setProperty('--dyn-cut-r', px(shape.rCutoutR));
      canvas.style.setProperty('--dyn-can-r-l', px(shape.rCanvasL));
      canvas.style.setProperty('--dyn-can-r-r', px(shape.rCanvasR));
      strip.dataset.dynReady = 'true';
      strip.dispatchEvent(new CustomEvent<TabShape>('dyn-tab-shape', { detail: shape }));

      currentMetricsRef.current = metrics;
    };

    const snapTo = (measurement: MeasuredBlob): void => {
      cancelAnimation();
      targetRef.current = measurement;
      currentActiveTabRef.current = measurement.activeTab;
      writeFrame(measurement.metrics, measurement.canvasOffsetX);
    };

    const sync = (mode: SyncMode): void => {
      const measurement = measure();
      if (!measurement) return;

      const from = currentMetricsRef.current;
      const activeTabChanged = currentActiveTabRef.current !== measurement.activeTab;

      // Анимация к этой же вкладке уже в полёте — не перезапускать (и не схлопывать).
      if (mode === 'animate' && !activeTabChanged && animationFrameRef.current !== null) {
        return;
      }

      targetRef.current = measurement;
      currentActiveTabRef.current = measurement.activeTab;

      if (
        mode === 'snap' ||
        reducedMotionQuery?.matches ||
        !from ||
        !activeTabChanged ||
        typeof requestAnimationFrame !== 'function'
      ) {
        snapTo(measurement);
        return;
      }

      cancelAnimation();
      let startedAt: number | null = null;

      const animate = (timestamp: number): void => {
        if (startedAt === null) startedAt = timestamp;

        const elapsed = timestamp - startedAt;
        const progress = Math.min(1, elapsed / DYN_TAB.DURATION_MS);
        const metrics = lerpMetrics(from, measurement.metrics, easeOutCubic(progress));
        writeFrame(metrics, measurement.canvasOffsetX);

        if (progress < 1) {
          animationFrameRef.current = requestAnimationFrame(animate);
          return;
        }

        animationFrameRef.current = null;
        // Пока летела анимация, DOM мог поехать (перестановка вкладок, скролл,
        // ресайз) — досинхронизируемся один раз по факту её завершения.
        if (pendingResyncRef.current) {
          pendingResyncRef.current = false;
          sync('snap');
        }
      };

      animationFrameRef.current = requestAnimationFrame(animate);
    };

    // Наблюдатели не должны обрывать перетекание: HeroUI при выборе вкладки
    // перестраивает DOM (индикатор, data-атрибуты), MutationObserver срабатывает
    // сразу после старта анимации, и snap схлопывал бы её в мгновенный прыжок.
    const resync = (): void => {
      if (animationFrameRef.current !== null) {
        pendingResyncRef.current = true;
        return;
      }
      sync('snap');
    };
    // Повторная инициализация (strip/canvas смонтировались позже или сменилась вкладка):
    // если прошлые метрики есть — ехать анимацией, иначе первый кадр без неё.
    sync(currentMetricsRef.current ? 'animate' : 'snap');

    // Скролл полосы: во время живого скролла анимации нет, форма следует кадр
    // в кадр; но HeroUI при выборе вкладки доскроллнёт её в видимую область —
    // этот скролл не должен обрывать перетекание.
    scroller.addEventListener('scroll', resync, { passive: true });

    const resizeObserver =
      typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(resync);
    resizeObserver?.observe(strip);
    resizeObserver?.observe(canvas);
    if (scroller !== strip && scroller !== canvas) resizeObserver?.observe(scroller);

    const mutationObserver =
      typeof MutationObserver === 'undefined' ? null : new MutationObserver(resync);
    mutationObserver?.observe(strip, { childList: true, subtree: true });

    const handleReducedMotionChange = (event: MediaQueryListEvent): void => {
      if (event.matches && targetRef.current) snapTo(targetRef.current);
    };
    reducedMotionQuery?.addEventListener('change', handleReducedMotionChange);

    return () => {
      cancelAnimation();
      resizeObserver?.disconnect();
      mutationObserver?.disconnect();
      scroller.removeEventListener('scroll', resync);
      reducedMotionQuery?.removeEventListener('change', handleReducedMotionChange);
      strip.removeAttribute('data-dyn-ready');
      strip.style.removeProperty('--dyn-blob-x');
      strip.style.removeProperty('--dyn-blob-w');
      strip.style.removeProperty('--dyn-r-top');
      strip.style.removeProperty('--dyn-cut-l');
      strip.style.removeProperty('--dyn-cut-r');
      canvas.style.removeProperty('--dyn-can-r-l');
      canvas.style.removeProperty('--dyn-can-r-r');
    };
    // syncKey в deps: strip/canvas могут смонтироваться позже первого рендера
    // (проект грузится асинхронно) — ref-ы сами по себе эффект не перезапустят.
    // Он же перезапускает эффект при смене вкладки — второй эффект не нужен.
  }, [activeSelector, canvasRef, scrollerRef, stripRef, syncKey]);
}
