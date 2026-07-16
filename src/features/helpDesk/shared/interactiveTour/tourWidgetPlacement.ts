export type TourWidgetPlacement = {
  top?: number;
  right?: number;
  bottom?: number;
  left?: number;
};

const MARGIN = 24;

function overlapArea(a: DOMRect, b: DOMRect): number {
  const xOverlap = Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left));
  const yOverlap = Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top));
  return xOverlap * yOverlap;
}

function placementToCoordinates(
  placement: TourWidgetPlacement,
  width: number,
  height: number,
): { top: number; left: number } {
  const vw = window.innerWidth;
  const vh = window.innerHeight;

  let left = placement.left ?? vw - width - (placement.right ?? 0);
  let top = placement.top ?? vh - height - (placement.bottom ?? 0);

  const maxLeft = Math.max(MARGIN, vw - width - MARGIN);
  const maxTop = Math.max(MARGIN, vh - height - MARGIN);

  left = Math.max(MARGIN, Math.min(left, maxLeft));
  top = Math.max(MARGIN, Math.min(top, maxTop));

  return { left, top };
}

function placementToRect(placement: TourWidgetPlacement, width: number, height: number): DOMRect {
  const { left, top } = placementToCoordinates(placement, width, height);
  return new DOMRect(left, top, width, height);
}

export { placementToCoordinates };

export function placementToMotionInsets(placement: TourWidgetPlacement): {
  top: number | null;
  right: number | null;
  bottom: number | null;
  left: number | null;
} {
  return {
    top: placement.top ?? null,
    right: placement.right ?? null,
    bottom: placement.bottom ?? null,
    left: placement.left ?? null,
  };
}

export function computeTourWidgetPlacement(
  targetRect: DOMRect | null,
  widgetWidth: number,
  widgetHeight: number,
): TourWidgetPlacement {
  const vw = window.innerWidth;

  const candidates: TourWidgetPlacement[] = [
    { bottom: MARGIN, left: MARGIN },
    { bottom: MARGIN, right: MARGIN },
    { top: MARGIN, left: MARGIN },
    { top: MARGIN, right: MARGIN },
  ];

  if (!targetRect) {
    return { bottom: MARGIN, right: MARGIN };
  }

  const targetCenterX = targetRect.left + targetRect.width / 2;
  const isTargetOnRight = targetCenterX > vw / 2;

  let bestPlacement = candidates[0];
  let bestScore = Infinity;

  for (const placement of candidates) {
    const widgetRect = placementToRect(placement, widgetWidth, widgetHeight);
    let score = overlapArea(widgetRect, targetRect);

    if (placement.top !== undefined) {
      score += 10_000;
    }

    if (isTargetOnRight && placement.left !== undefined) {
      score -= 5_000;
    }

    if (!isTargetOnRight && placement.right !== undefined) {
      score -= 5_000;
    }

    if (score < bestScore) {
      bestScore = score;
      bestPlacement = placement;
    }
  }

  return bestPlacement;
}
