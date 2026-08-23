'use client';

import { Resizable } from '@heroui-pro/react/resizable';
import { usePathname, useSearchParams } from 'next/navigation';
import { useCallback, useEffect, useMemo } from 'react';

import { useLocalStorage } from '@/hooks/useLocalStorage';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { setSelectedApplication } from '@/redux/contractApplications/contractApplicationsSlice';
import '@/features/DocumentsFlow/documentsFlowResizable.css';

import { ContractApplicationDetailPanel } from './ContractApplicationDetailPanel';
import { ContractApplicationDetailPanelToggle } from './components/ContractApplicationDetailPanelToggle';
import {
  CONTRACT_APPLICATION_DETAIL_DEFAULT_SIZE,
  CONTRACT_APPLICATION_DETAIL_MAX_SIZE,
  CONTRACT_APPLICATION_DETAIL_MIN_SIZE,
  CONTRACT_APPLICATION_DETAIL_PANEL_ID,
  CONTRACT_APPLICATION_LIST_PANEL_ID,
  CONTRACT_APPLICATION_RESIZABLE_AUTO_SAVE_ID,
} from './constants';
import { useContractApplicationLayout } from './hooks/useContractApplicationLayout';
import { ContractApplicationsList } from './ContractApplicationsList';

const PANEL_LAYOUT_STORAGE_KEY = `react-resizable-panels:${CONTRACT_APPLICATION_RESIZABLE_AUTO_SAVE_ID}`;
const LIST_DEFAULT_SIZE = 100 - CONTRACT_APPLICATION_DETAIL_DEFAULT_SIZE;

function parseApplicationId(value: string | null): number | null {
  if (!value) return null;
  const id = Number.parseInt(value, 10);
  if (!Number.isFinite(id) || id <= 0) return null;
  return id;
}

export default function ContractApplications() {
  const dispatch = useAppDispatch();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const selectedApplicationId = useAppSelector(
    (state) => state.contractApplications.selectedApplicationId,
  );
  const userRoles = useAppSelector((state) => state.auth.user?.roles ?? []);
  const canView =
    userRoles.includes('ROLE_CONTRACT_APPLICATION')
    || userRoles.includes('ROLE_ADMIN');

  const { isLg, isReady } = useContractApplicationLayout();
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
    (applicationId: number | null) => {
      const params = new URLSearchParams(searchParams.toString());
      if (applicationId) {
        params.set('application', String(applicationId));
      } else {
        params.delete('application');
      }
      const query = params.toString();
      if (query === searchParams.toString()) return;
      window.history.pushState(null, '', query ? `${pathname}?${query}` : pathname);
    },
    [pathname, searchParams],
  );

  const handleSelectApplication = useCallback(
    (applicationId: number) => {
      syncUrl(applicationId);
    },
    [syncUrl],
  );

  const handleCloseDetail = useCallback(() => {
    syncUrl(null);
  }, [syncUrl]);

  useEffect(() => {
    const applicationFromUrl = parseApplicationId(
      searchParams.get('application'),
    );
    if (applicationFromUrl === selectedApplicationId) return;

    if (applicationFromUrl) {
      dispatch(setSelectedApplication(applicationFromUrl));
      return;
    }

    if (selectedApplicationId != null) {
      dispatch(setSelectedApplication(null));
    }
  }, [dispatch, searchParams, selectedApplicationId]);

  if (!canView) {
    return (
      <div className="p-4 text-sm text-danger">
        Недостаточно прав для просмотра заявок на договор.
      </div>
    );
  }

  if (!isReady) {
    return null;
  }

  if (!isLg) {
    if (selectedApplicationId) {
      return (
        <div className="flex h-[calc(100dvh-4rem)] min-h-0 flex-col overflow-hidden">
          <div className="documents-flow-detail-panel rounded-none flex min-h-0 flex-1 flex-col overflow-hidden">
            <ContractApplicationDetailPanel
              applicationId={selectedApplicationId}
              flushTop
              onBack={handleCloseDetail}
            />
          </div>
        </div>
      );
    }

    return (
      <ContractApplicationsList
        selectedApplicationId={selectedApplicationId}
        onSelectApplication={handleSelectApplication}
      />
    );
  }

  if (!selectedApplicationId) {
    return (
      <div className="flex h-[calc(100dvh-4rem)] min-h-0 flex-col overflow-hidden">
        <ContractApplicationsList
          selectedApplicationId={selectedApplicationId}
          onSelectApplication={handleSelectApplication}
        />
      </div>
    );
  }

  return (
    <div className="flex h-[calc(100dvh-4rem)] min-h-0 flex-col overflow-hidden">
      <Resizable
        autoSaveId={CONTRACT_APPLICATION_RESIZABLE_AUTO_SAVE_ID}
        storage={panelStorage}
        className="documents-flow-resizable h-full min-h-0"
        orientation="horizontal"
      >
        <Resizable.Panel
          id={CONTRACT_APPLICATION_LIST_PANEL_ID}
          className="flex min-h-0 min-w-0 flex-col"
          defaultSize={LIST_DEFAULT_SIZE}
          minSize={100 - CONTRACT_APPLICATION_DETAIL_MAX_SIZE}
        >
          <ContractApplicationsList
            selectedApplicationId={selectedApplicationId}
            onSelectApplication={handleSelectApplication}
          />
        </Resizable.Panel>

        <Resizable.Handle
          aria-label="Изменить ширину панели заявки"
          type="line"
          withIndicator
        />
        <Resizable.Panel
          id={CONTRACT_APPLICATION_DETAIL_PANEL_ID}
          className="documents-flow-detail-panel rounded-none border-separator flex min-h-0 min-w-0 flex-col overflow-hidden border-l shadow-sm"
          defaultSize={CONTRACT_APPLICATION_DETAIL_DEFAULT_SIZE}
          maxSize={CONTRACT_APPLICATION_DETAIL_MAX_SIZE}
          minSize={CONTRACT_APPLICATION_DETAIL_MIN_SIZE}
        >
          <ContractApplicationDetailPanel
            applicationId={selectedApplicationId}
            flushTop
            detailPanelToggle={
              <ContractApplicationDetailPanelToggle onClose={handleCloseDetail} />
            }
          />
        </Resizable.Panel>
      </Resizable>
    </div>
  );
}
