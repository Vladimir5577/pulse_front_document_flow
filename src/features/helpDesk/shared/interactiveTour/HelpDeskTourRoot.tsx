'use client';

import { usePathname } from 'next/navigation';
import { useEffect } from 'react';

import {
  helpDeskTourDomainSet,
  helpDeskTourHydrated,
} from '@/redux/helpDesk/helpDeskTourSlice';
import { useAppDispatch } from '@/redux/hooks';

import { getHelpDeskTourDomainForPath } from './tourCatalog';
import { TourHighlight } from './TourHighlight';
import { TourOverlayPortal } from './TourOverlayPortal';
import { TourStepWatcher } from './TourStepWatcher';
import { TourWidget } from './TourWidget';

/** Глобальный корень тура: hydrate, sync domain по pathname, overlay. */
export function HelpDeskTourRoot() {
  const dispatch = useAppDispatch();
  const pathname = usePathname();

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
        <TourHighlight />
        <TourWidget />
      </TourOverlayPortal>
    </>
  );
}
