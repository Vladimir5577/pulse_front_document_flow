'use client';

import { useLayoutEffect, useRef, type JSX } from 'react';

import type { TabShape } from './dynamicTabGeometry';

interface WingRefs {
  path: SVGPathElement | null;
  svg: SVGSVGElement | null;
}

/** Общее для обоих «крыльев»: позиция у нижнего угла блоба, размер — по вырезу. */
const WING_CLASS = 'pointer-events-none absolute bottom-0 block overflow-visible';

const updateWing = ({ path, svg }: WingRefs, radius: number, d: string): void => {
  svg?.setAttribute('width', String(radius));
  svg?.setAttribute('height', String(radius));
  path?.setAttribute('d', d);
};

/**
 * Фон активной вкладки: прямоугольник цвета холста со скруглённым верхом
 * («блоб») и два SVG-«крыла» — вогнутые вырезы, которыми вкладка сливается
 * с холстом. Позицию, ширину и радиусы задаёт useDynamicTabShape через
 * --dyn-* переменные на полосе вкладок; сюда приходит только форма дуг.
 */
export function TabShapeBlob(): JSX.Element {
  const blobRef = useRef<HTMLDivElement>(null);
  const leftSvgRef = useRef<SVGSVGElement>(null);
  const rightSvgRef = useRef<SVGSVGElement>(null);
  const leftPathRef = useRef<SVGPathElement>(null);
  const rightPathRef = useRef<SVGPathElement>(null);

  useLayoutEffect(() => {
    const blob = blobRef.current;
    if (!blob) return;

    // Интеграция помечает позиционированную полосу через data-dyn-strip.
    // Падение на прямого родителя поддерживает и блоб, вложенный прямо в неё.
    const eventTarget =
      blob.parentElement?.closest<HTMLElement>('[data-dyn-strip]') ?? blob.parentElement;
    if (!eventTarget) return;

    const handleShape = (event: Event): void => {
      const shape = (event as CustomEvent<TabShape>).detail;
      if (!shape) return;

      updateWing(
        { svg: leftSvgRef.current, path: leftPathRef.current },
        shape.rCutoutL,
        shape.wingPathL,
      );
      updateWing(
        { svg: rightSvgRef.current, path: rightPathRef.current },
        shape.rCutoutR,
        shape.wingPathR,
      );
    };

    eventTarget.addEventListener('dyn-tab-shape', handleShape);
    return () => eventTarget.removeEventListener('dyn-tab-shape', handleShape);
  }, []);

  return (
    <div
      ref={blobRef}
      aria-hidden='true'
      className={[
        // В glass-темах фича выключена — блоба нет вовсе.
        'hidden dyn-tabs:block',
        'pointer-events-none absolute inset-y-0 left-0 z-0',
        'w-[var(--dyn-blob-w,0px)] translate-x-[var(--dyn-blob-x,0px)]',
        'rounded-t-[var(--dyn-r-top,10px)] bg-[var(--dyn-tabs-surface,#fff)]',
        // Хук меняет каждый кадр именно эти два свойства. Важно, что здесь
        // translate, а не transform: Tailwind v4 компилирует translate-x-* в
        // отдельное свойство translate, и hint обязан указывать на него же.
        'will-change-[translate,width]',
        // Первый кадр — до замера: показываем блоб, только когда хук
        // проставил геометрию, иначе он мигнёт нулевой шириной у левого края.
        'opacity-0 group-data-[dyn-ready=true]/dyn-strip:opacity-100',
      ].join(' ')}
    >
      <svg
        ref={leftSvgRef}
        className={`${WING_CLASS} left-[calc(-1*var(--dyn-cut-l,0px))] size-[var(--dyn-cut-l,0px)]`}
        width='0'
        height='0'
        focusable='false'
      >
        <path ref={leftPathRef} fill='var(--dyn-tabs-surface,#fff)' />
      </svg>
      <svg
        ref={rightSvgRef}
        className={`${WING_CLASS} right-[calc(-1*var(--dyn-cut-r,0px))] size-[var(--dyn-cut-r,0px)]`}
        width='0'
        height='0'
        focusable='false'
      >
        <path ref={rightPathRef} fill='var(--dyn-tabs-surface,#fff)' />
      </svg>
    </div>
  );
}
