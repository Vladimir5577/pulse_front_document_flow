'use client';

import { createPortal } from 'react-dom';
import { useEffect, useState, type ReactNode } from 'react';

type TourOverlayPortalProps = {
  children: ReactNode;
};

export function TourOverlayPortal({ children }: TourOverlayPortalProps) {
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  if (!mounted) {
    return null;
  }

  return createPortal(
    <div data-react-aria-top-layer className="contents">
      {children}
    </div>,
    document.body,
  );
}
