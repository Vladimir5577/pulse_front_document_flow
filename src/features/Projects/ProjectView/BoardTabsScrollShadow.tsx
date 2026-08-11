'use client';

import type { MutableRefObject, ReactNode, WheelEvent } from 'react';
import type { ScrollShadowVisibility } from '@heroui/react';

import { ScrollShadow } from '@heroui/react';
import { ChevronLeft, ChevronRight } from '@gravity-ui/icons';
import { useCallback, useLayoutEffect, useRef, useState } from 'react';

import { ButtonIcon } from '@/components/ButtonIcon';
import { cn } from '@/lib/utils';

const SCROLL_STEP = 190;

function canScrollLeft(visibility: ScrollShadowVisibility) {
  return visibility === 'left' || visibility === 'both';
}

function canScrollRight(visibility: ScrollShadowVisibility) {
  return visibility === 'right' || visibility === 'both';
}

interface Props {
  children: ReactNode;
  /** Пересчитать тени и стрелки при изменении содержимого. */
  contentKey?: string | number;
  className?: string;
  /** Наружу: элемент горизонтального скролла (для DynamicTabs). */
  scrollElRef?: MutableRefObject<HTMLElement | null>;
}

export function BoardTabsScrollShadow({ children, contentKey, className, scrollElRef }: Props) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const [visibility, setVisibility] = useState<ScrollShadowVisibility>('none');

  const scroll = useCallback((direction: 'left' | 'right') => {
    scrollRef.current?.scrollBy({
      left: direction === 'left' ? -SCROLL_STEP : SCROLL_STEP,
      behavior: 'smooth',
    });
  }, []);

  const handleWheel = useCallback((event: WheelEvent<HTMLDivElement>) => {
    const container = scrollRef.current;
    if (!container || event.deltaY === 0) return;

    const canScroll =
      container.scrollWidth > container.clientWidth &&
      ((event.deltaY > 0 && container.scrollLeft < container.scrollWidth - container.clientWidth) ||
        (event.deltaY < 0 && container.scrollLeft > 0));

    if (!canScroll) return;

    event.preventDefault();
    container.scrollBy({ left: event.deltaY, behavior: 'auto' });
  }, []);

  useLayoutEffect(() => {
    scrollRef.current?.dispatchEvent(new Event('scroll'));
  }, [contentKey]);

  useLayoutEffect(() => {
    if (!scrollElRef) return;
    scrollElRef.current = scrollRef.current;
    return () => {
      scrollElRef.current = null;
    };
  }, [scrollElRef]);

  const showLeft = canScrollLeft(visibility);
  const showRight = canScrollRight(visibility);

  return (
    <div className={cn('relative flex min-w-0 items-stretch', className)}>
      <ScrollShadow
        ref={scrollRef}
        hideScrollBar
        orientation="horizontal"
        size={32}
        style={{ maskImage: 'none', WebkitMaskImage: 'none' }}
        className={cn(
          'min-w-0 flex-1 bg-transparent',
          showLeft && 'pl-7',
          showRight && 'pr-7',
        )}
        onVisibilityChange={setVisibility}
        onWheel={handleWheel}
      >
        {children}
      </ScrollShadow>

      {showLeft && (
        <ButtonIcon
          label="Прокрутить доски влево"
          size="sm"
          variant="ghost"
          className="absolute top-1/2 left-0 z-20 h-7 w-7 min-w-7 -translate-y-1/2 bg-background/90 shadow-sm"
          onPointerDown={(event) => event.stopPropagation()}
          onPress={() => scroll('left')}
        >
          <ChevronLeft className="size-4 stroke-[1.25]" />
        </ButtonIcon>
      )}

      {showRight && (
        <ButtonIcon
          label="Прокрутить доски вправо"
          size="sm"
          variant="ghost"
          className="absolute top-1/2 right-0 z-20 h-7 w-7 min-w-7 -translate-y-1/2 bg-background/90 shadow-sm"
          onPointerDown={(event) => event.stopPropagation()}
          onPress={() => scroll('right')}
        >
          <ChevronRight className="size-4 stroke-[1.25]" />
        </ButtonIcon>
      )}
    </div>
  );
}
