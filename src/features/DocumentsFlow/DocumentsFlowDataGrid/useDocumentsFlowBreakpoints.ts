'use client';

import { useEffect, useState } from 'react';

const SM_MEDIA = '(min-width: 640px)';
const MD_MEDIA = '(min-width: 768px)';
const LG_MEDIA = '(min-width: 1024px)';
const XL_MEDIA = '(min-width: 1280px)';

export function useDocumentsFlowBreakpoints() {
  const [isSm, setIsSm] = useState(false);
  const [isMd, setIsMd] = useState(false);
  const [isLg, setIsLg] = useState(false);
  const [isXl, setIsXl] = useState(false);

  useEffect(() => {
    const smQuery = window.matchMedia(SM_MEDIA);
    const mdQuery = window.matchMedia(MD_MEDIA);
    const lgQuery = window.matchMedia(LG_MEDIA);
    const xlQuery = window.matchMedia(XL_MEDIA);

    const sync = () => {
      setIsSm(smQuery.matches);
      setIsMd(mdQuery.matches);
      setIsLg(lgQuery.matches);
      setIsXl(xlQuery.matches);
    };

    sync();
    smQuery.addEventListener('change', sync);
    mdQuery.addEventListener('change', sync);
    lgQuery.addEventListener('change', sync);
    xlQuery.addEventListener('change', sync);

    return () => {
      smQuery.removeEventListener('change', sync);
      mdQuery.removeEventListener('change', sync);
      lgQuery.removeEventListener('change', sync);
      xlQuery.removeEventListener('change', sync);
    };
  }, []);

  return { isSm, isMd, isLg, isXl };
}
