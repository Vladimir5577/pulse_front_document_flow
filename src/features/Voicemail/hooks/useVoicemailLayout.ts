'use client';

import { useEffect, useState } from 'react';

import {
  VOICEMAIL_DETAIL_DEFAULT_SIZE_LG,
  VOICEMAIL_DETAIL_DEFAULT_SIZE_XL,
  VOICEMAIL_DETAIL_MAX_SIZE_LG,
  VOICEMAIL_DETAIL_MAX_SIZE_XL,
} from '../utils';

const LG_MEDIA = '(min-width: 1024px)';
const XL_MEDIA = '(min-width: 1280px)';

export function useVoicemailLayout() {
  const [isLg, setIsLg] = useState(false);
  const [isXl, setIsXl] = useState(false);
  const [isReady, setReady] = useState(false);

  useEffect(() => {
    const lgQuery = window.matchMedia(LG_MEDIA);
    const xlQuery = window.matchMedia(XL_MEDIA);

    const sync = () => {
      setIsLg(lgQuery.matches);
      setIsXl(xlQuery.matches);
    };

    sync();
    setReady(true);
    lgQuery.addEventListener('change', sync);
    xlQuery.addEventListener('change', sync);

    return () => {
      lgQuery.removeEventListener('change', sync);
      xlQuery.removeEventListener('change', sync);
    };
  }, []);

  const detailDefaultSize = isXl
    ? VOICEMAIL_DETAIL_DEFAULT_SIZE_XL
    : VOICEMAIL_DETAIL_DEFAULT_SIZE_LG;
  const detailMaxSize = isXl
    ? VOICEMAIL_DETAIL_MAX_SIZE_XL
    : VOICEMAIL_DETAIL_MAX_SIZE_LG;

  return {
    isReady,
    isLg,
    isXl,
    detailDefaultSize,
    detailMaxSize,
    listDefaultSize: 100 - detailDefaultSize,
  };
}
