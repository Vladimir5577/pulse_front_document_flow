'use client';

import { usePathname } from 'next/navigation';
import { useEffect } from 'react';

import {
  helpDeskTourDomainSet,
  helpDeskTourHydrated,
  helpDeskTourStopLesson,
} from '@/redux/helpDesk/helpDeskTourSlice';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';

import { getHelpDeskTourDomainForPath, getTourCatalogForPath } from './tourCatalog';
import { selectHelpDeskTourActiveLessonId } from './tourSelectors';
import { TourHighlight } from './TourHighlight';
import { TourOverlayPortal } from './TourOverlayPortal';
import { TourStepWatcher } from './TourStepWatcher';
import { TourWidget } from './TourWidget';

/** Глобальный корень тура: hydrate, sync domain по pathname, overlay. */
export function HelpDeskTourRoot() {
  const dispatch = useAppDispatch();
  const pathname = usePathname();
  const activeLessonId = useAppSelector(selectHelpDeskTourActiveLessonId);

  useEffect(() => {
    dispatch(helpDeskTourHydrated());
  }, [dispatch]);

  useEffect(() => {
    dispatch(helpDeskTourDomainSet(getHelpDeskTourDomainForPath(pathname)));
  }, [dispatch, pathname]);

  // Смена страницы внутри домена не сбрасывает урок, а его якорей на новой странице нет.
  useEffect(() => {
    if (!activeLessonId) return;
    const catalog = getTourCatalogForPath(pathname);
    if (!catalog?.lessons[activeLessonId]) {
      dispatch(helpDeskTourStopLesson());
    }
  }, [activeLessonId, dispatch, pathname]);

  return (
    <>
      <TourStepWatcher />
      <TourOverlayPortal>
        <TourHighlight />
        <TourWidget />
      </TourOverlayPortal>
    </>
  );
}
