'use client';

import { GraduationCap } from '@gravity-ui/icons';
import { usePathname } from 'next/navigation';
import { useMemo } from 'react';

import { ButtonIcon } from '@/components/ButtonIcon';
import { helpDeskTourOpen } from '@/redux/helpDesk/helpDeskTourSlice';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';

import { getTourCatalogForPath } from './tourCatalog';

/** Кнопка запуска тура в шапке (рядом с уведомлениями). Скрыта, если на странице нет уроков. */
export function GlobalTourChromeButton() {
  const dispatch = useAppDispatch();
  const pathname = usePathname();
  const completedByDomain = useAppSelector((state) => state.helpDeskTour.completedByDomain);
  const completedLessons = useAppSelector((state) => state.helpDeskTour.completedLessons);
  const activeDomain = useAppSelector((state) => state.helpDeskTour.domain);

  const catalog = useMemo(() => getTourCatalogForPath(pathname), [pathname]);
  const lessonIds = useMemo(
    () => (catalog ? Object.keys(catalog.lessons) : []),
    [catalog],
  );

  /** Точка — пока есть непройденные уроки на текущей странице. */
  const hasIncompleteLessons = useMemo(() => {
    if (!catalog || lessonIds.length === 0) {
      return false;
    }
    const progress =
      activeDomain === catalog.domain
        ? completedLessons
        : (completedByDomain[catalog.domain] ?? {});

    return lessonIds.some((id) => !progress[id]);
  }, [activeDomain, catalog, completedByDomain, completedLessons, lessonIds]);

  if (!catalog || lessonIds.length === 0) {
    return null;
  }

  return (
    <ButtonIcon
      label="Интерактивное обучение"
      size="sm"
      variant="tertiary"
      className="relative hidden md:inline-flex"
      onPress={() => dispatch(helpDeskTourOpen(catalog.domain))}
    >
      <GraduationCap className="size-4" />
      {hasIncompleteLessons ? (
        <span
          aria-hidden
          className="bg-accent absolute -right-0.5 -top-0.5 size-2 rounded-full"
        />
      ) : null}
    </ButtonIcon>
  );
}
