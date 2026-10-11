'use client';

import { useEffect, useRef, useState } from 'react';

import { useAppSelector } from '@/redux/hooks';

import { TOUR_Z_HIGHLIGHT_BORDER, TOUR_Z_HIGHLIGHT_DIM } from './tourLayer';
import { selectHelpDeskActiveStep, selectHelpDeskTourIsEnabled } from './tourSelectors';

export function TourHighlight() {
  const isEnabled = useAppSelector(selectHelpDeskTourIsEnabled);
  const activeStep = useAppSelector(selectHelpDeskActiveStep);
  const [rect, setRect] = useState<DOMRect | null>(null);
  const animationRef = useRef<number | null>(null);

  useEffect(() => {
    if (!isEnabled || !activeStep?.targetId) {
      setRect(null);
      return;
    }

    const element = document.getElementById(activeStep.targetId);
    element?.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'smooth' });

    const updateRect = () => {
      const el = document.getElementById(activeStep.targetId);
      if (el) {
        const currentRect = el.getBoundingClientRect();
        setRect((prev) => {
          if (
            prev &&
            prev.top === currentRect.top &&
            prev.left === currentRect.left &&
            prev.width === currentRect.width &&
            prev.height === currentRect.height
          ) {
            return prev;
          }
          return currentRect;
        });
      } else {
        setRect(null);
      }
    };

    const loop = () => {
      updateRect();
      animationRef.current = requestAnimationFrame(loop);
    };

    animationRef.current = requestAnimationFrame(loop);
    window.addEventListener('resize', updateRect);
    window.addEventListener('scroll', updateRect, { passive: true });

    return () => {
      if (animationRef.current) {
        cancelAnimationFrame(animationRef.current);
      }
      window.removeEventListener('resize', updateRect);
      window.removeEventListener('scroll', updateRect);
    };
  }, [isEnabled, activeStep]);

  if (!isEnabled || !activeStep || !rect) return null;

  const holeTop = rect.top - 4;
  const holeLeft = rect.left - 4;
  const holeWidth = rect.width + 8;
  const holeHeight = rect.height + 8;

  const borderTop = rect.top - 6;
  const borderLeft = rect.left - 6;
  const borderWidth = rect.width + 12;
  const borderHeight = rect.height + 12;

  return (
    <>
      <div
        className="pointer-events-none fixed rounded-xl"
        style={{
          zIndex: TOUR_Z_HIGHLIGHT_DIM,
          top: `${holeTop}px`,
          left: `${holeLeft}px`,
          width: `${holeWidth}px`,
          height: `${holeHeight}px`,
          boxShadow: '0 0 0 9999px rgba(0, 0, 0, 0.35)',
        }}
      />

      <div
        className="border-accent pointer-events-none fixed motion-safe:animate-pulse rounded-xl border-2 shadow-[0_0_15px_rgba(var(--accent-rgb,99,102,241),0.6)] motion-safe:transition-[top,left,width,height] duration-200"
        style={{
          zIndex: TOUR_Z_HIGHLIGHT_BORDER,
          top: `${borderTop}px`,
          left: `${borderLeft}px`,
          width: `${borderWidth}px`,
          height: `${borderHeight}px`,
        }}
      />

      <div
        className="pointer-events-none fixed flex h-4 w-4"
        style={{
          zIndex: TOUR_Z_HIGHLIGHT_BORDER,
          top: `${borderTop - 4}px`,
          left: `${borderLeft - 4}px`,
        }}
      >
        <span className="bg-accent absolute inline-flex h-full w-full motion-safe:animate-ping rounded-full opacity-75" />
        <span className="bg-accent relative inline-flex h-4 w-4 rounded-full" />
      </div>
    </>
  );
};
