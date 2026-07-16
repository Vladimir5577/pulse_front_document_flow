'use client';

import { useEffect, useState } from 'react';

import { computeTourWidgetPlacement, type TourWidgetPlacement } from './tourWidgetPlacement';

const DEFAULT_PLACEMENT: TourWidgetPlacement = { bottom: 24, right: 24 };

export function useTourWidgetPlacement(
  enabled: boolean,
  targetId: string | undefined,
  widgetWidth: number,
  widgetHeight: number,
): TourWidgetPlacement {
  const [placement, setPlacement] = useState<TourWidgetPlacement>(DEFAULT_PLACEMENT);

  useEffect(() => {
    if (!enabled) {
      setPlacement(DEFAULT_PLACEMENT);
      return;
    }

    let animationId: number | null = null;

    const updatePlacement = () => {
      const targetElement = targetId ? document.getElementById(targetId) : null;
      const targetRect = targetElement?.getBoundingClientRect() ?? null;
      const nextPlacement = computeTourWidgetPlacement(targetRect, widgetWidth, widgetHeight);

      setPlacement((prev) => {
        if (
          prev.top === nextPlacement.top &&
          prev.right === nextPlacement.right &&
          prev.bottom === nextPlacement.bottom &&
          prev.left === nextPlacement.left
        ) {
          return prev;
        }
        return nextPlacement;
      });
    };

    const loop = () => {
      updatePlacement();
      animationId = requestAnimationFrame(loop);
    };

    updatePlacement();
    animationId = requestAnimationFrame(loop);
    window.addEventListener('resize', updatePlacement);

    return () => {
      if (animationId !== null) {
        cancelAnimationFrame(animationId);
      }
      window.removeEventListener('resize', updatePlacement);
    };
  }, [enabled, targetId, widgetWidth, widgetHeight]);

  return placement;
}
