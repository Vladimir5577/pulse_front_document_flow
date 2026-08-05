'use client';

import type { Key } from '@heroui/react';
import { Button, Label, Modal, SearchField, Spinner } from '@heroui/react';
import { useEffect, useMemo, useState } from 'react';

import { cn } from '@/lib/utils';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { fetchInventoryAssignableUsers } from '@/redux/inventory/inventoryThunk';
import type { InventoryAssignableUser } from '@/types/features/inventory';

import { buildOrgTree } from '../organizationTree';
import { formatUserFull } from '../utils';
import { InventoryOrgTree } from './InventoryOrgTree';

type InventoryUserPickerModalProps = {
  title?: string;
  isOpen: boolean;
  /** Текущий выбранный сотрудник, строкой с id; '' — не выбран. */
  value: string;
  /** С какой организации открывать дерево и грузить список. */
  defaultOrganizationId?: number | null;
  onApply: (userId: string, user: InventoryAssignableUser | null) => void;
  onOpenChange: (open: boolean) => void;
};

/**
 * Выбор одного сотрудника: слева дерево организаций целиком, справа работники
 * выбранного узла — ровно его, без дочерних. По клику на головную организацию
 * список из всех филиалов был бы кашей, в которой не видно, кто где числится.
 */
export function InventoryUserPickerModal({
  title = 'Выбор сотрудника',
  isOpen,
  value,
  defaultOrganizationId = null,
  onApply,
  onOpenChange,
}: InventoryUserPickerModalProps) {
  const dispatch = useAppDispatch();
  const { organizations, organizationsLoading, assignableUsers, assignableUsersLoading } =
    useAppSelector((state) => state.inventory);

  const [selectedOrgKey, setSelectedOrgKey] = useState<Key | null>(
    defaultOrganizationId != null ? String(defaultOrganizationId) : null,
  );
  const [draftUserId, setDraftUserId] = useState<string>(value);
  const [search, setSearch] = useState('');

  // Сброс черновика при каждом открытии (паттерн prevState вместо эффекта).
  const [prevIsOpen, setPrevIsOpen] = useState(isOpen);
  if (isOpen !== prevIsOpen) {
    setPrevIsOpen(isOpen);
    if (isOpen) {
      setDraftUserId(value);
      setSearch('');
      setSelectedOrgKey(defaultOrganizationId != null ? String(defaultOrganizationId) : null);
    }
  }

  useEffect(() => {
    if (!isOpen || selectedOrgKey === null) return;
    void dispatch(fetchInventoryAssignableUsers(Number(selectedOrgKey)));
  }, [dispatch, isOpen, selectedOrgKey]);

  const items = useMemo(() => buildOrgTree(organizations), [organizations]);

  const displayedUsers = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return assignableUsers;

    return assignableUsers.filter((user) =>
      `${formatUserFull(user)} ${user.login ?? ''}`.toLowerCase().includes(query),
    );
  }, [assignableUsers, search]);

  const draftUser = assignableUsers.find((user) => String(user.id) === draftUserId) ?? null;

  return (
    <Modal.Backdrop isOpen={isOpen} onOpenChange={onOpenChange}>
      <Modal.Container placement="center" className="max-sm:items-stretch max-sm:p-0">
        <Modal.Dialog className="flex h-[88dvh] w-[96vw] max-w-3xl flex-col max-sm:h-dvh max-sm:min-h-dvh max-sm:w-screen max-sm:rounded-none">
          <Modal.CloseTrigger />
          <Modal.Header className="shrink-0">
            <Modal.Heading className="pe-8 text-base">{title}</Modal.Heading>
          </Modal.Header>

          <Modal.Body className="flex min-h-0 flex-1 flex-col gap-3 overflow-hidden">
            <SearchField
              aria-label="Поиск сотрудника"
              className="shrink-0"
              value={search}
              onChange={setSearch}
            >
              <SearchField.Group className="w-full">
                <SearchField.SearchIcon />
                <SearchField.Input placeholder="Поиск по ФИО или логину в выбранной организации" />
                <SearchField.ClearButton />
              </SearchField.Group>
            </SearchField>

            <div className="grid min-h-0 flex-1 grid-cols-1 grid-rows-[minmax(0,2fr)_minmax(0,3fr)] gap-3 overflow-hidden sm:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)] sm:grid-rows-1">
              <div className="flex min-h-0 flex-col overflow-hidden">
                <InventoryOrgTree
                  items={items}
                  listClassName="min-h-0 flex-1"
                  loading={organizationsLoading}
                  selectedOrgKey={selectedOrgKey}
                  onSelectedOrgKeyChange={setSelectedOrgKey}
                />
              </div>

              <div className="flex min-h-0 flex-col gap-2 overflow-hidden">
                <Label>Сотрудники</Label>
                <div className="border-border min-h-0 flex-1 overflow-y-auto rounded-xl border p-1">
                  {assignableUsersLoading ? (
                    <div className="flex justify-center py-8">
                      <Spinner size="lg" color="accent" />
                    </div>
                  ) : selectedOrgKey === null ? (
                    <p className="text-muted px-2 py-4 text-sm">
                      Выберите организацию в дереве слева.
                    </p>
                  ) : displayedUsers.length === 0 ? (
                    <p className="text-muted px-2 py-4 text-sm">
                      {search.trim()
                        ? 'Сотрудники не найдены'
                        : 'В этой организации нет сотрудников'}
                    </p>
                  ) : (
                    <ul className="flex flex-col gap-0.5">
                      {displayedUsers.map((user) => {
                        const isSelected = String(user.id) === draftUserId;
                        return (
                          <li key={user.id}>
                            <button
                              type="button"
                              className={cn(
                                'flex w-full cursor-pointer flex-col items-start rounded-lg px-2 py-1.5 text-left',
                                isSelected ? 'bg-accent/15' : 'hover:bg-default/20',
                              )}
                              onClick={() => setDraftUserId(String(user.id))}
                            >
                              <span
                                className={cn(
                                  'text-sm',
                                  isSelected ? 'text-accent font-medium' : 'text-foreground',
                                )}
                              >
                                {formatUserFull(user)}
                              </span>
                              {user.login ? (
                                <span className="text-muted text-xs">{user.login}</span>
                              ) : null}
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </div>
              </div>
            </div>
          </Modal.Body>

          <Modal.Footer className="flex shrink-0 flex-col items-stretch gap-3">
            <p className="text-muted truncate text-xs">
              Выбран:{' '}
              <span className="text-foreground">
                {draftUser ? formatUserFull(draftUser) : 'никто'}
              </span>
            </p>
            <div className="flex justify-end gap-2">
              <Button variant="tertiary" onPress={() => onOpenChange(false)}>
                Отмена
              </Button>
              <Button
                variant="primary"
                isDisabled={!draftUserId}
                onPress={() => {
                  onApply(draftUserId, draftUser);
                  onOpenChange(false);
                }}
              >
                Готово
              </Button>
            </div>
          </Modal.Footer>
        </Modal.Dialog>
      </Modal.Container>
    </Modal.Backdrop>
  );
}
