'use client';

import dynamic from 'next/dynamic';
import { usePathname } from 'next/navigation';
import { useEffect } from 'react';

import {
  helpDeskTourDomainSet,
  helpDeskTourHydrated,
  persistHelpDeskTour,
} from '@/redux/helpDesk/helpDeskTourSlice';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';

import { getHelpDeskTourDomainForPath } from './tourCatalog';
import { TourHighlight } from './TourHighlight';
import { TourOverlayPortal } from './TourOverlayPortal';
import { selectHelpDeskTourIsEnabled, selectHelpDeskTourState } from './tourSelectors';
import { TourStepWatcher } from './TourStepWatcher';

// Виджет тянет motion/react; корень тура стоит в общем layout, поэтому грузим
// виджет только когда тур включён, а не на каждой странице.
const TourWidget = dynamic(() => import('./TourWidget').then((m) => m.TourWidget), {
  ssr: false,
});

/** Прогресс тура пишется в localStorage при любом изменении, даже при выключенном виджете. */
function TourStatePersist() {
  const tourState = useAppSelector(selectHelpDeskTourState);

  useEffect(() => {
    persistHelpDeskTour(tourState);
  }, [tourState]);

  return null;
}

/** Глобальный корень тура: hydrate, sync domain по pathname, overlay. */
export function HelpDeskTourRoot() {
  const dispatch = useAppDispatch();
  const pathname = usePathname();
  const isEnabled = useAppSelector(selectHelpDeskTourIsEnabled);

  useEffect(() => {
    dispatch(helpDeskTourHydrated());
  }, [dispatch]);

  useEffect(() => {
    dispatch(helpDeskTourDomainSet(getHelpDeskTourDomainForPath(pathname)));
  }, [dispatch, pathname]);

  return (
    <>
      <TourStepWatcher />
      <TourOverlayPortal>
        {/* В портале, как раньше виджет: портал монтирует детей после hydrate,
            поэтому первое сохранение не затирает прогресс пустым состоянием. */}
        <TourStatePersist />
        <TourHighlight />
        {isEnabled ? <TourWidget /> : null}
      </TourOverlayPortal>
    </>
  );
}
