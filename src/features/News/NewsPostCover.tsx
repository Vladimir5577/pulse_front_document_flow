'use client';

import { useCallback, useEffect, useState } from 'react';

interface NewsPostCoverProps {
  src: string;
  fallbackSrc?: string | null;
  alt: string;
  variant?: 'feed' | 'detail';
  showDivider?: boolean;
}

const VARIANT_CLASS: Record<NonNullable<NewsPostCoverProps['variant']>, string> = {
  feed: 'aspect-video max-h-[220px] sm:max-h-[280px]',
  detail: 'aspect-[21/9] max-h-[280px] sm:max-h-[360px]',
};

export function NewsPostCover({
  src,
  fallbackSrc = null,
  alt,
  variant = 'feed',
  showDivider = true,
}: NewsPostCoverProps) {
  const [currentSrc, setCurrentSrc] = useState(src);

  useEffect(() => {
    setCurrentSrc(src);
  }, [src]);

  const handleError = useCallback(() => {
    if (fallbackSrc && currentSrc !== fallbackSrc) {
      setCurrentSrc(fallbackSrc);
    }
  }, [currentSrc, fallbackSrc]);

  return (
    <figure
      className={`bg-default-100 w-full overflow-hidden${showDivider ? ' border-default-200 border-b' : ''}`}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={currentSrc}
        alt={alt}
        className={`w-full object-cover object-center ${VARIANT_CLASS[variant]}`}
        loading="lazy"
        decoding="async"
        onError={handleError}
      />
    </figure>
  );
}
