'use client';

import { Resizable } from '@heroui-pro/react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useCallback, useEffect, useMemo } from 'react';

import { useLocalStorage } from '@/hooks/useLocalStorage';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { setSelectedFeedback } from '@/redux/vacanciesFeedback/vacanciesFeedbackSlice';
import '@/features/DocumentsFlow/documentsFlowResizable.css';

import { VacancyFeedbackDetailPanel } from './VacancyFeedbackDetailPanel';
import { VacancyFeedbackDetailPanelToggle } from './components/VacancyFeedbackDetailPanelToggle';
import {
  VACANCY_FEEDBACK_DETAIL_MIN_SIZE,
  VACANCY_FEEDBACK_DETAIL_PANEL_ID,
  VACANCY_FEEDBACK_LIST_PANEL_ID,
  VACANCY_FEEDBACK_RESIZABLE_AUTO_SAVE_ID,
} from './constants';
import { useVacancyFeedbackLayout } from './hooks/useVacancyFeedbackLayout';
import { VacanciesFeedbackList } from './VacanciesFeedbackList';

const PANEL_LAYOUT_STORAGE_KEY = `react-resizable-panels:${VACANCY_FEEDBACK_RESIZABLE_AUTO_SAVE_ID}`;

function parseFeedbackId(value: string | null): number | null {
  if (!value) return null;
  const id = Number.parseInt(value, 10);
  if (!Number.isFinite(id) || id <= 0) return null;
  return id;
}

export default function VacanciesFeedback() {
  const dispatch = useAppDispatch();
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const selectedFeedbackId = useAppSelector(
    (state) => state.vacanciesFeedback.selectedFeedbackId,
  );
  const userRoles = useAppSelector((state) => state.auth.user?.roles ?? []);
  const canView =
    userRoles.includes('ROLE_HR') || userRoles.includes('ROLE_ADMIN');

  const { detailDefaultSize, detailMaxSize, isLg, isReady, listDefaultSize } =
    useVacancyFeedbackLayout();
  const [getPanelLayout, setPanelLayout] = useLocalStorage<Record<string, number>>(
    PANEL_LAYOUT_STORAGE_KEY,
  );

  const panelStorage = useMemo(
    () => ({
      getItem() {
        const layout = getPanelLayout();
        return layout == null ? null : JSON.stringify(layout);
      },
      setItem(_name: string, value: string) {
        try {
          const parsed = JSON.parse(value) as Record<string, unknown>;
          if (Object.values(parsed).every((entry) => typeof entry === 'number')) {
            setPanelLayout(parsed as Record<string, number>);
          }
        } catch {
          // ignore malformed layout
        }
      },
    }),
    [getPanelLayout, setPanelLayout],
  );

  const syncUrl = useCallback(
    (feedbackId: number | null) => {
      const params = new URLSearchParams(searchParams.toString());
      if (feedbackId) {
        params.set('feedback', String(feedbackId));
      } else {
        params.delete('feedback');
      }
      const query = params.toString();
      router.push(query ? `${pathname}?${query}` : pathname, { scroll: false });
    },
    [pathname, router, searchParams],
  );

  const handleSelectFeedback = useCallback(
    (feedbackId: number) => {
      dispatch(setSelectedFeedback(feedbackId));
      syncUrl(feedbackId);
    },
    [dispatch, syncUrl],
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

  if (!isLg) {
    if (selectedFeedbackId) {
      return (
        <div className="flex h-[calc(100dvh-4rem)] min-h-0 flex-col overflow-hidden">
          <div className="documents-flow-detail-panel rounded-none flex min-h-0 flex-1 flex-col overflow-hidden">
            <VacancyFeedbackDetailPanel
              feedbackId={selectedFeedbackId}
              flushTop
              onBack={handleCloseDetail}
            />
          </div>
        </div>
      );
    }

    return (
      <VacanciesFeedbackList
        selectedFeedbackId={selectedFeedbackId}
        onSelectFeedback={handleSelectFeedback}
      />
    );
  }

  if (!selectedFeedbackId) {
    return (
      <div className="flex h-[calc(100dvh-4rem)] min-h-0 flex-col overflow-hidden">
        <VacanciesFeedbackList
          selectedFeedbackId={selectedFeedbackId}
          onSelectFeedback={handleSelectFeedback}
        />
      </div>
    );
  }

  return (
    <div className="flex h-[calc(100dvh-4rem)] min-h-0 flex-col overflow-hidden">
      <Resizable
        autoSaveId={VACANCY_FEEDBACK_RESIZABLE_AUTO_SAVE_ID}
        storage={panelStorage}
        className="documents-flow-resizable h-full min-h-0"
        orientation="horizontal"
      >
        <Resizable.Panel
          id={VACANCY_FEEDBACK_LIST_PANEL_ID}
          className="flex min-h-0 min-w-0 flex-col"
          defaultSize={listDefaultSize}
          minSize={100 - detailMaxSize}
        >
          <VacanciesFeedbackList
            selectedFeedbackId={selectedFeedbackId}
            onSelectFeedback={handleSelectFeedback}
          />
        </Resizable.Panel>

        <Resizable.Handle
          aria-label="Изменить ширину панели отклика"
          type="line"
          withIndicator
        />
        <Resizable.Panel
          id={VACANCY_FEEDBACK_DETAIL_PANEL_ID}
          className="documents-flow-detail-panel rounded-none border-separator flex min-h-0 min-w-0 flex-col overflow-hidden border-l shadow-sm"
          defaultSize={detailDefaultSize}
          maxSize={detailMaxSize}
          minSize={VACANCY_FEEDBACK_DETAIL_MIN_SIZE}
        >
          <VacancyFeedbackDetailPanel
            feedbackId={selectedFeedbackId}
            flushTop
            detailPanelToggle={
              <VacancyFeedbackDetailPanelToggle onClose={handleCloseDetail} />
            }
          />
        </Resizable.Panel>
      </Resizable>
    </div>
  );
}
