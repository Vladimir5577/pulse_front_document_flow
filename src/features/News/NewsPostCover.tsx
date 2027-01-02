'use client';

interface NewsPostCoverProps {
  src: string;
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
  alt,
  variant = 'feed',
  showDivider = true,
}: NewsPostCoverProps) {
  return (
    <figure
      className={`bg-surface-secondary w-full overflow-hidden${showDivider ? ' border-border border-b' : ''}`}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={src}
        alt={alt}
        className={`w-full object-cover object-center ${VARIANT_CLASS[variant]}`}
        loading="lazy"
        decoding="async"
      />
    </figure>
  );
}
