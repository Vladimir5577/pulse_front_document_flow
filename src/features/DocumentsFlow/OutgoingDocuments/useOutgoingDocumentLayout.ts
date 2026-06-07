'use client';

import { useEffect, useState } from 'react';

import {
  OUTGOING_DETAIL_DEFAULT_SIZE_LG,
  OUTGOING_DETAIL_DEFAULT_SIZE_XL,
  OUTGOING_DETAIL_MAX_SIZE_LG,
  OUTGOING_DETAIL_MAX_SIZE_XL,
} from './outgoingDocumentLayout';

const LG_MEDIA = '(min-width: 1024px)';
const XL_MEDIA = '(min-width: 1280px)';

export function useOutgoingDocumentLayout() {
  const [isLg, setIsLg] = useState(false);
  const [isXl, setIsXl] = useState(false);

  useEffect(() => {
    const lgQuery = window.matchMedia(LG_MEDIA);
    const xlQuery = window.matchMedia(XL_MEDIA);

    const sync = () => {
      setIsLg(lgQuery.matches);
      setIsXl(xlQuery.matches);
    };

    sync();
    lgQuery.addEventListener('change', sync);
    xlQuery.addEventListener('change', sync);

    return () => {
      lgQuery.removeEventListener('change', sync);
      xlQuery.removeEventListener('change', sync);
    };
  }, []);

  const isMobile = !isLg;

  const detailDefaultSize = isXl ? OUTGOING_DETAIL_DEFAULT_SIZE_XL : OUTGOING_DETAIL_DEFAULT_SIZE_LG;
  const detailMaxSize = isXl ? OUTGOING_DETAIL_MAX_SIZE_XL : OUTGOING_DETAIL_MAX_SIZE_LG;
  const listDefaultSize = 100 - detailDefaultSize;

  return {
    isLg,
    isXl,
    isMobile,
    detailDefaultSize,
    detailMaxSize,
    listDefaultSize,
  };
}
