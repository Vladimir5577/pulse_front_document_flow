'use client';

import { IconChevronRight } from '@heroui/react';
import { Resizable } from '@heroui-pro/react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useCallback, useEffect, useMemo } from 'react';

import { ButtonIcon } from '@/components/ButtonIcon';
import { useLocalStorage } from '@/hooks/useLocalStorage';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { setSelectedTkoVehicle } from '@/redux/tkoVehicles/tkoVehiclesSlice';
import type { TkoVehicleSelection } from '@/types/features/tkoVehicles';
import '@/features/DocumentsFlow/documentsFlowResizable.css';

import {
  TKO_VEHICLE_DETAIL_DEFAULT_SIZE,
  TKO_VEHICLE_DETAIL_MAX_SIZE,
  TKO_VEHICLE_DETAIL_MIN_SIZE,
  TKO_VEHICLE_DETAIL_PANEL_ID,
  TKO_VEHICLE_LIST_PANEL_ID,
  TKO_VEHICLE_RESIZABLE_AUTO_SAVE_ID,
} from './constants';
import { useTkoVehicleLayout } from './hooks/useTkoVehicleLayout';
import { VehicleDetailPanel } from './VehicleDetailPanel';
import { VehiclesList } from './VehiclesList';

const PANEL_LAYOUT_STORAGE_KEY = `react-resizable-panels:${TKO_VEHICLE_RESIZABLE_AUTO_SAVE_ID}`;
const LIST_DEFAULT_SIZE = 100 - TKO_VEHICLE_DETAIL_DEFAULT_SIZE;

function parseVehicleSelection(value: string | null): TkoVehicleSelection {
  if (!value) return null;
  if (value === 'new') return 'new';
  const id = Number.parseInt(value, 10);
  if (!Number.isFinite(id) || id <= 0) return null;
  return id;
}

function DetailPanelToggle({ onClose }: { onClose: () => void }) {
  return (
    <ButtonIcon
      label="Скрыть панель ТС"
      size="sm"
      variant="tertiary"
      onPress={onClose}
    >
      <IconChevronRight className="size-4" />
    </ButtonIcon>
  );
}

export default function TkoVehicles() {
  const dispatch = useAppDispatch();
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const selectedVehicleId = useAppSelector(
    (state) => state.tkoVehicles.selectedVehicleId,
  );
  const userRoles = useAppSelector((state) => state.auth.user?.roles ?? []);
  const canView =
    userRoles.includes('ROLE_TKO') || userRoles.includes('ROLE_ADMIN');

  const { isLg, isReady } = useTkoVehicleLayout();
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
    (selection: TkoVehicleSelection) => {
      const params = new URLSearchParams(searchParams.toString());
      if (selection === 'new') {
        params.set('vehicle', 'new');
      } else if (selection) {
        params.set('vehicle', String(selection));
      } else {
        params.delete('vehicle');
      }
      const query = params.toString();
      router.push(query ? `${pathname}?${query}` : pathname, { scroll: false });
    },
    [pathname, router, searchParams],
  );

  const handleSelectVehicle = useCallback(
    (vehicleId: number) => {
      syncUrl(vehicleId);
    },
    [syncUrl],
  );

  const handleCreate = useCallback(() => {
    syncUrl('new');
  }, [syncUrl]);

  const handleCloseDetail = useCallback(() => {
    syncUrl(null);
  }, [syncUrl]);

  const handleCreated = useCallback(
    (vehicleId: number) => {
      syncUrl(vehicleId);
    },
    [syncUrl],
  );

  useEffect(() => {
    const fromUrl = parseVehicleSelection(searchParams.get('vehicle'));
    if (fromUrl === selectedVehicleId) return;
    dispatch(setSelectedTkoVehicle(fromUrl));
  }, [dispatch, searchParams, selectedVehicleId]);

  if (!canView) {
    return (
      <div className="p-4 text-sm text-danger">
        Недостаточно прав для просмотра справочника ТС.
      </div>
    );
  }

  if (!isReady) {
    return null;
  }

  if (!isLg) {
    if (selectedVehicleId != null) {
      return (
        <div className="flex h-[calc(100dvh-4rem)] min-h-0 flex-col overflow-hidden">
          <div className="documents-flow-detail-panel rounded-none flex min-h-0 flex-1 flex-col overflow-hidden">
            <VehicleDetailPanel
              selection={selectedVehicleId}
              flushTop
              onBack={handleCloseDetail}
              onCreated={handleCreated}
              onDeleted={handleCloseDetail}
            />
          </div>
        </div>
      );
    }

    return (
      <VehiclesList
        selectedVehicleId={selectedVehicleId}
        onSelectVehicle={handleSelectVehicle}
        onCreate={handleCreate}
      />
    );
  }

  if (selectedVehicleId == null) {
    return (
      <div className="flex h-[calc(100dvh-4rem)] min-h-0 flex-col overflow-hidden">
        <VehiclesList
          selectedVehicleId={selectedVehicleId}
          onSelectVehicle={handleSelectVehicle}
          onCreate={handleCreate}
        />
      </div>
    );
  }

  return (
    <div className="flex h-[calc(100dvh-4rem)] min-h-0 flex-col overflow-hidden">
      <Resizable
        autoSaveId={TKO_VEHICLE_RESIZABLE_AUTO_SAVE_ID}
        storage={panelStorage}
        className="documents-flow-resizable h-full min-h-0"
        orientation="horizontal"
      >
        <Resizable.Panel
          id={TKO_VEHICLE_LIST_PANEL_ID}
          className="flex min-h-0 min-w-0 flex-col"
          defaultSize={LIST_DEFAULT_SIZE}
          minSize={100 - TKO_VEHICLE_DETAIL_MAX_SIZE}
        >
          <VehiclesList
            selectedVehicleId={selectedVehicleId}
            onSelectVehicle={handleSelectVehicle}
            onCreate={handleCreate}
          />
        </Resizable.Panel>

        <Resizable.Handle
          aria-label="Изменить ширину панели ТС"
          type="line"
          withIndicator
        />
        <Resizable.Panel
          id={TKO_VEHICLE_DETAIL_PANEL_ID}
          className="documents-flow-detail-panel rounded-none border-separator flex min-h-0 min-w-0 flex-col overflow-hidden border-l shadow-sm"
          defaultSize={TKO_VEHICLE_DETAIL_DEFAULT_SIZE}
          maxSize={TKO_VEHICLE_DETAIL_MAX_SIZE}
          minSize={TKO_VEHICLE_DETAIL_MIN_SIZE}
        >
          <VehicleDetailPanel
            selection={selectedVehicleId}
            flushTop
            detailPanelToggle={<DetailPanelToggle onClose={handleCloseDetail} />}
            onCreated={handleCreated}
            onDeleted={handleCloseDetail}
          />
        </Resizable.Panel>
      </Resizable>
    </div>
  );
}
