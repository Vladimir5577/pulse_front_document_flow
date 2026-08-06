'use client';

import { useEffect, useState } from 'react';

const LG_MEDIA = '(min-width: 1024px)';

export function useContractApplicationLayout() {
  const [isLg, setIsLg] = useState(false);
  const [isReady, setReady] = useState(false);

  useEffect(() => {
    const lgQuery = window.matchMedia(LG_MEDIA);

    const sync = () => {
      setIsLg(lgQuery.matches);
    };

    sync();
    setReady(true);
    lgQuery.addEventListener('change', sync);

    return () => {
      lgQuery.removeEventListener('change', sync);
    };
  }, []);

  return { isReady, isLg };
}
