'use client';

import { usePathname, useSearchParams } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';

import { AppAside } from '@/features/AppSidebar/AppAside';
import '@/features/DocumentsFlow/documentsFlowResizable.css';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { setSelectedApplication } from '@/redux/contractApplications/contractApplicationsSlice';

import { ContractApplicationDetailPanel } from './ContractApplicationDetailPanel';
import { ContractApplicationDetailPanelToggle } from './components/ContractApplicationDetailPanelToggle';
import { ContractApplicationsList } from './ContractApplicationsList';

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

  if (!isLg && selectedApplicationId) {
    return (
      <div className="flex h-[calc(100dvh-4rem)] min-h-0 flex-col overflow-hidden">
        <div className="documents-flow-detail-panel rounded-none flex min-h-0 flex-1 flex-col overflow-hidden">
          <ContractApplicationDetailPanel
            applicationId={selectedApplicationId}
            onBack={handleCloseDetail}
          />
        </div>
      </div>
    );
  }

  return (
    <>
      <ContractApplicationsList
        selectedApplicationId={selectedApplicationId}
        onSelectApplication={handleSelectApplication}
      />
      {isLg && selectedApplicationId ? (
        <AppAside widthKey="app-layout:aside-width:contract-applications">
          <div className="documents-flow-detail-panel flex h-full min-h-0 flex-col">
            <ContractApplicationDetailPanel
              applicationId={selectedApplicationId}
              detailPanelToggle={
                <ContractApplicationDetailPanelToggle onClose={handleCloseDetail} />
              }
            />
          </div>
        </AppAside>
      ) : null}
    </>
  );
}
