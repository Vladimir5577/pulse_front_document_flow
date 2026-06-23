'use client';

import { Tooltip } from '@heroui/react';
import { useCallback, useEffect, useRef, useState, type SyntheticEvent } from 'react';

import { cn } from '@/lib/utils';

function stopRowActivation(event: SyntheticEvent) {
  event.stopPropagation();
}

type TruncatedTextTooltipProps = {
  text?: string | null;
  className?: string;
  emptyFallback?: string;
  tooltipClassName?: string;
};

export function TruncatedTextTooltip({
  text,
  className,
  emptyFallback = '—',
  tooltipClassName,
}: TruncatedTextTooltipProps) {
  const raw = text?.trim() ?? '';
  const labelRef = useRef<HTMLSpanElement>(null);
  const [isTruncated, setIsTruncated] = useState(false);

  const checkTruncation = useCallback(() => {
    const element = labelRef.current;
    if (!element) return;
    setIsTruncated(element.scrollWidth > element.clientWidth + 1);
  }, []);

  useEffect(() => {
    const element = labelRef.current;
    if (!element) return;

    checkTruncation();

    const observer = new ResizeObserver(checkTruncation);
    observer.observe(element);

    return () => observer.disconnect();
  }, [checkTruncation, raw]);

  if (!raw) {
    return <span className={className}>{emptyFallback}</span>;
  }

  return (
    <Tooltip delay={300} isDisabled={!isTruncated}>
      <Tooltip.Trigger
        aria-label={raw}
        className="block min-w-0 max-w-full cursor-default text-left"
        onClick={stopRowActivation}
        onPointerDown={stopRowActivation}
      >
        <span ref={labelRef} className={cn('block min-w-0 truncate', className)}>
          {raw}
        </span>
      </Tooltip.Trigger>
      <Tooltip.Content className={cn('max-w-xs sm:max-w-sm', tooltipClassName)} placement="top">
        <p className="break-words whitespace-normal">{raw}</p>
      </Tooltip.Content>
    </Tooltip>
  );
}
