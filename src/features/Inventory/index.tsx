'use client';

import { usePathname, useSearchParams } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';

import { AppAside } from '@/features/AppSidebar/AppAside';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { setSelectedInventoryItem } from '@/redux/inventory/inventorySlice';
import { ensureInventoryReferences } from '@/redux/inventory/inventoryThunk';
import type { InventoryItem } from '@/types/features/inventory';
import '@/features/DocumentsFlow/documentsFlowResizable.css';

import { InventoryDetailPanel } from './InventoryDetailPanel';
import { InventoryList } from './InventoryList';
import { InventoryDetailPanelToggle } from './components/InventoryDetailPanelToggle';
import { InventoryItemFormDialog } from './modals/InventoryItemFormDialog';
import { INVENTORY_ROLES } from './constants';
import { useInventoryLayout } from './hooks/useInventoryLayout';

function parseItemId(value: string | null): number | null {
  if (!value) return null;
  const id = Number.parseInt(value, 10);
  if (!Number.isFinite(id) || id <= 0) return null;
  return id;
}

export default function Inventory() {
  const dispatch = useAppDispatch();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const selectedItemId = useAppSelector((state) => state.inventory.selectedItemId);
  const userRoles = useAppSelector((state) => state.auth.user?.roles ?? []);
  const canView = INVENTORY_ROLES.some((role) => userRoles.includes(role));

  const { isLg, isReady } = useInventoryLayout();

  const [isFormOpen, setFormOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<InventoryItem | null>(null);

  const syncUrl = useCallback(
    (itemId: number | null) => {
      const params = new URLSearchParams(searchParams.toString());
      if (itemId) {
        params.set('item', String(itemId));
      } else {
        params.delete('item');
      }
      const query = params.toString();
      // Не router.push: он считает это навигацией и идёт на сервер за RSC-пейлоадом
      // маршрута, хотя мы всего лишь записываем выбранную позицию в адрес. pushState
      // в App Router синхронизирован с роутером — useSearchParams обновится, «назад»
      // продолжит работать, а запроса не будет.
      window.history.pushState(null, '', query ? `${pathname}?${query}` : pathname);
    },
    [pathname, searchParams],
  );

  const handleSelectItem = useCallback((itemId: number) => syncUrl(itemId), [syncUrl]);
  const handleCloseDetail = useCallback(() => syncUrl(null), [syncUrl]);

  const handleCreate = useCallback(() => {
    setEditingItem(null);
    setFormOpen(true);
  }, []);

  const handleEdit = useCallback((item: InventoryItem) => {
    setEditingItem(item);
    setFormOpen(true);
  }, []);

  useEffect(() => {
    const itemFromUrl = parseItemId(searchParams.get('item'));
    if (itemFromUrl === selectedItemId) return;

    if (itemFromUrl) {
      dispatch(setSelectedInventoryItem(itemFromUrl));
      return;
    }

    if (selectedItemId != null) {
      dispatch(setSelectedInventoryItem(null));
    }
  }, [dispatch, searchParams, selectedItemId]);

  // Справочники нужны фильтрам, форме и вкладке «Операции», поэтому грузятся здесь,
  // а не в списке: на узком экране с открытой позицией список не монтируется вовсе,
  // и выбор категории с деревом организаций оставался бы пустым.
  useEffect(() => {
    if (!canView) return;
    void dispatch(ensureInventoryReferences());
  }, [canView, dispatch]);

  const formDialog = (
    <InventoryItemFormDialog
      isOpen={isFormOpen}
      item={editingItem}
      onOpenChange={(open) => {
        setFormOpen(open);
        if (!open) setEditingItem(null);
      }}
    />
  );

  if (!canView) {
    return (
      <div className="p-4 text-sm text-danger">
        Недостаточно прав для просмотра инвентаризации.
      </div>
    );
  }

  if (!isReady) {
    return null;
  }

  if (!isLg && selectedItemId) {
    return (
      <div className="flex h-[calc(100dvh-4rem)] min-h-0 flex-col overflow-hidden">
        <div className="documents-flow-detail-panel flex min-h-0 flex-1 flex-col overflow-hidden rounded-none">
          <InventoryDetailPanel
            itemId={selectedItemId}
            flushTop
            onBack={handleCloseDetail}
            onEdit={handleEdit}
            onDeleted={handleCloseDetail}
          />
        </div>
        {formDialog}
      </div>
    );
  }

  return (
    <>
      <InventoryList
        selectedItemId={selectedItemId}
        onSelectItem={handleSelectItem}
        onCreate={handleCreate}
      />
      {isLg && selectedItemId ? (
        <AppAside widthKey="app-layout:aside-width:inventory">
          <div className="documents-flow-detail-panel flex h-full min-h-0 flex-col">
            <InventoryDetailPanel
              itemId={selectedItemId}
              flushTop
              detailPanelToggle={<InventoryDetailPanelToggle onClose={handleCloseDetail} />}
              onEdit={handleEdit}
              onDeleted={handleCloseDetail}
            />
          </div>
        </AppAside>
      ) : null}
      {formDialog}
    </>
  );
}
