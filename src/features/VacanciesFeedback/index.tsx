'use client';

import { usePathname, useSearchParams } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';

import { AppAside } from '@/features/AppSidebar/AppAside';
import '@/features/DocumentsFlow/documentsFlowResizable.css';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { setSelectedFeedback } from '@/redux/vacanciesFeedback/vacanciesFeedbackSlice';

import { VacancyFeedbackDetailPanel } from './VacancyFeedbackDetailPanel';
import { VacancyFeedbackDetailPanelToggle } from './components/VacancyFeedbackDetailPanelToggle';
import { VacanciesFeedbackList } from './VacanciesFeedbackList';

function parseFeedbackId(value: string | null): number | null {
  if (!value) return null;
  const id = Number.parseInt(value, 10);
  if (!Number.isFinite(id) || id <= 0) return null;
  return id;
}

export default function VacanciesFeedback() {
  const dispatch = useAppDispatch();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const selectedFeedbackId = useAppSelector(
    (state) => state.vacanciesFeedback.selectedFeedbackId,
  );
  const userRoles = useAppSelector((state) => state.auth.user?.roles ?? []);
  const canView =
    userRoles.includes('ROLE_HR') || userRoles.includes('ROLE_ADMIN');

  const [isLg, setIsLg] = useState(false);
  const [isReady, setReady] = useState(false);

  useEffect(() => {
    const query = window.matchMedia('(min-width: 1024px)');
    const sync = () => setIsLg(query.matches);
    sync();
    setReady(true);
    query.addEventListener('change', sync);
    return () => query.removeEventListener('change', sync);
  }, []);

  const syncUrl = useCallback(
    (feedbackId: number | null) => {
      const params = new URLSearchParams(searchParams.toString());
      if (feedbackId) {
        params.set('feedback', String(feedbackId));
      } else {
        params.delete('feedback');
      }
      const query = params.toString();
      if (query === searchParams.toString()) return;
      window.history.pushState(null, '', query ? `${pathname}?${query}` : pathname);
    },
    [pathname, searchParams],
  );

  const handleSelectFeedback = useCallback(
    (feedbackId: number) => {
      syncUrl(feedbackId);
    },
    [syncUrl],
  );

  const handleCloseDetail = useCallback(() => {
    syncUrl(null);
  }, [syncUrl]);

  useEffect(() => {
    const feedbackFromUrl = parseFeedbackId(searchParams.get('feedback'));
    if (feedbackFromUrl === selectedFeedbackId) return;

    if (feedbackFromUrl) {
      dispatch(setSelectedFeedback(feedbackFromUrl));
      return;
    }

    if (selectedFeedbackId != null) {
      dispatch(setSelectedFeedback(null));
    }
  }, [dispatch, searchParams, selectedFeedbackId]);

  if (!canView) {
    return (
      <div className="p-4 text-sm text-danger">
        Недостаточно прав для просмотра откликов.
      </div>
    );
  }

  if (!isReady) {
    return null;
  }

  if (!isLg && selectedFeedbackId) {
    return (
      <div className="flex h-[calc(100dvh-4rem)] min-h-0 flex-col overflow-hidden">
        <div className="documents-flow-detail-panel rounded-none flex min-h-0 flex-1 flex-col overflow-hidden">
          <VacancyFeedbackDetailPanel
            feedbackId={selectedFeedbackId}
            onBack={handleCloseDetail}
          />
        </div>
      </div>
    );
  }

  return (
    <>
      <VacanciesFeedbackList
        selectedFeedbackId={selectedFeedbackId}
        onSelectFeedback={handleSelectFeedback}
      />
      {isLg && selectedFeedbackId ? (
        <AppAside widthKey="app-layout:aside-width:vacancies-feedback">
          <div className="documents-flow-detail-panel flex h-full min-h-0 flex-col">
            <VacancyFeedbackDetailPanel
              feedbackId={selectedFeedbackId}
              detailPanelToggle={
                <VacancyFeedbackDetailPanelToggle onClose={handleCloseDetail} />
              }
            />
          </div>
        </AppAside>
      ) : null}
    </>
  );
}
