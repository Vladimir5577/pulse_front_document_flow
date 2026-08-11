'use client';

import { useLayoutEffect, useRef, type JSX } from 'react';

import type { TabShape } from './dynamicTabGeometry';
import './dynamic-tabs.css';

interface WingRefs {
  path: SVGPathElement | null;
  svg: SVGSVGElement | null;
}

const updateWing = ({ path, svg }: WingRefs, radius: number, d: string): void => {
  svg?.setAttribute('width', String(radius));
  svg?.setAttribute('height', String(radius));
  path?.setAttribute('d', d);
};

export function TabShapeBlob(): JSX.Element {
  const blobRef = useRef<HTMLDivElement>(null);
  const leftSvgRef = useRef<SVGSVGElement>(null);
  const rightSvgRef = useRef<SVGSVGElement>(null);
  const leftPathRef = useRef<SVGPathElement>(null);
  const rightPathRef = useRef<SVGPathElement>(null);

  useLayoutEffect(() => {
    const blob = blobRef.current;
    if (!blob) return;

    // The integration marks the positioned strip with data-dyn-strip. Falling
    // back to the direct parent also supports a blob mounted directly in it.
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
    <div ref={blobRef} className='dyn-tab-blob' aria-hidden='true'>
      <svg
        ref={leftSvgRef}
        className='dyn-tab-wing dyn-tab-wing--l'
        width='0'
        height='0'
        focusable='false'
      >
        <path ref={leftPathRef} fill='var(--dyn-surface)' />
      </svg>
      <svg
        ref={rightSvgRef}
        className='dyn-tab-wing dyn-tab-wing--r'
        width='0'
        height='0'
        focusable='false'
      >
        <path ref={rightPathRef} fill='var(--dyn-surface)' />
      </svg>
    </div>
  );
}
