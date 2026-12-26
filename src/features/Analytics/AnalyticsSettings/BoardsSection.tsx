'use client';

import { ArrowRotateLeft, Eye, Pencil, Plus, TrashBin } from '@gravity-ui/icons';
import { Button, Chip, Input, Label, Spinner, Table, TextField } from '@heroui/react';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useMemo, useState } from 'react';

import { ButtonIcon } from '@/components/ButtonIcon';
import { useConfirm } from '@/components/Dialog';
import { TableCommon } from '@/components/TableCommon';
import { toast } from '@/components/Toast';
import { formatDateTime } from '@/lib/utils';
import {
  deleteAnalyticsAdminBoard,
  fetchAnalyticsAdminBoards,
} from '@/redux/analyticsSettings/analyticsSettingsThunk';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import type { AnalyticsAdminBoardItem } from '@/types/features/analyticsSettings';

import { OptionSelect } from './components/OptionSelect';
import { BoardFormModal } from './modals/BoardFormModal';

const FILTER_ALL = '__all__';

export function BoardsSection() {
  const dispatch = useAppDispatch();
  const router = useRouter();
  const confirm = useConfirm();
  const { boards, boardsMeta, boardsLoading, boardsError, boardDeletingId } = useAppSelector(
    (state) => state.analyticsSettings,
  );

  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [periodFilter, setPeriodFilter] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingBoard, setEditingBoard] = useState<AnalyticsAdminBoardItem | null>(null);

  useEffect(() => {
    void dispatch(fetchAnalyticsAdminBoards());
  }, [dispatch]);

  const hasFilters = search.trim() !== '' || categoryFilter !== '' || periodFilter !== '';

  const filteredBoards = useMemo(() => {
    const q = search.trim().toLowerCase();
    return boards.filter((board) => {
      if (categoryFilter && board.category !== categoryFilter) return false;
      if (periodFilter && board.periodType !== periodFilter) return false;
      if (q) {
        const inName = board.name.toLowerCase().includes(q);
        const inDesc = (board.description ?? '').toLowerCase().includes(q);
        if (!inName && !inDesc) return false;
      }
      return true;
    });
  }, [boards, categoryFilter, periodFilter, search]);

  const handleResetFilters = useCallback(() => {
    setSearch('');
    setCategoryFilter('');
    setPeriodFilter('');
  }, []);

  const handleOpenCreate = useCallback(() => {
    setEditingBoard(null);
    setModalOpen(true);
  }, []);

  const handleOpenEdit = useCallback((board: AnalyticsAdminBoardItem) => {
    setEditingBoard(board);
    setModalOpen(true);
  }, []);

  const handleDelete = useCallback(
    async (board: AnalyticsAdminBoardItem) => {
      const ok = await confirm({
        title: 'Удалить доску?',
        message: `Доска «${board.name}» и все её версии будут удалены. Удаление невозможно, если по доске есть отчёты.`,
        confirmLabel: 'Удалить',
        danger: true,
      });
      if (!ok) return;

      try {
        await dispatch(deleteAnalyticsAdminBoard(board.id));
        toast.success('Доска удалена');
      } catch {
        // Ошибка показана в apiFetch
      }
    },
    [confirm, dispatch],
  );

  return (
    <>
      <div className="flex w-full min-w-0 flex-col gap-4">
        <div className="flex flex-wrap items-end gap-3">
          <TextField className="min-w-[220px] flex-1 sm:max-w-xs">
            <Label>Поиск</Label>
            <Input
              fullWidth
              placeholder="Название или описание"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </TextField>

          <OptionSelect
            className="w-full sm:w-48"
            emptyOption={{ value: FILTER_ALL, label: 'Все категории' }}
            label="Категория"
            options={boardsMeta.categories}
            value={categoryFilter}
            onChange={setCategoryFilter}
          />

          <OptionSelect
            className="w-full sm:w-44"
            emptyOption={{ value: FILTER_ALL, label: 'Любая частота' }}
            label="Частота"
            options={boardsMeta.periodTypes}
            value={periodFilter}
            onChange={setPeriodFilter}
          />

          {hasFilters ? (
            <Button variant="tertiary" onPress={handleResetFilters}>
              <ArrowRotateLeft className="size-4" />
              Сбросить
            </Button>
          ) : null}

          <Button className="ms-auto shrink-0" variant="primary" onPress={handleOpenCreate}>
            <Plus className="size-4" />
            Создать доску
          </Button>
        </div>

        {boardsError ? (
          <p className="text-danger text-sm" role="alert">
            {boardsError}
          </p>
        ) : null}

        {boardsLoading && boards.length === 0 ? (
          <div className="flex justify-center py-12">
            <Spinner color="accent" size="lg" />
          </div>
        ) : (
          <TableCommon ariaLabel="Доски аналитики" contentClassName="min-w-[920px]">
            <Table.Header>
              <Table.Column className="w-[64px]">ID</Table.Column>
              <Table.Column isRowHeader className="min-w-[200px]">
                Название
              </Table.Column>
              <Table.Column className="min-w-[140px]">Категория</Table.Column>
              <Table.Column className="w-[130px]">Частота</Table.Column>
              <Table.Column className="min-w-[160px]">Роль доступа</Table.Column>
              <Table.Column className="min-w-[180px]">Версии</Table.Column>
              <Table.Column className="w-[145px]">Обновлена</Table.Column>
              <Table.Column className="w-[130px] text-right">Действия</Table.Column>
            </Table.Header>
            <Table.Body
              renderEmptyState={() => (
                <div className="text-muted py-10 text-center text-sm">
                  {hasFilters ? 'По выбранным фильтрам досок нет' : 'Доски пока не созданы'}
                </div>
              )}
            >
              {filteredBoards.map((board) => {
                const isDeleting = boardDeletingId === board.id;
                return (
                  <Table.Row
                    key={board.id}
                    id={String(board.id)}
                    className="cursor-pointer"
                    onAction={() => router.push(`/analytics-settings/boards/${board.id}`)}
                  >
                    <Table.Cell className="text-muted text-sm">{board.id}</Table.Cell>
                    <Table.Cell>
                      <div className="flex flex-col gap-0.5">
                        <span className="font-medium">{board.name}</span>
                        {board.description ? (
                          <span className="text-muted line-clamp-1 text-xs">
                            {board.description}
                          </span>
                        ) : null}
                      </div>
                    </Table.Cell>
                    <Table.Cell>
                      <Chip size="sm" variant="soft">
                        <Chip.Label>{board.categoryLabel}</Chip.Label>
                      </Chip>
                    </Table.Cell>
                    <Table.Cell>
                      <Chip color="accent" size="sm" variant="soft">
                        <Chip.Label>{board.periodTypeLabel}</Chip.Label>
                      </Chip>
                    </Table.Cell>
                    <Table.Cell className="text-sm">
                      {board.belongsToRole ? (
                        board.belongsToRole.label
                      ) : (
                        <span className="text-muted">—</span>
                      )}
                    </Table.Cell>
                    <Table.Cell>
                      <div className="flex flex-wrap gap-1">
                        {board.versions.length > 0 ? (
                          board.versions.map((v) => (
                            <Chip
                              key={v.id}
                              color={v.isActive ? 'success' : 'default'}
                              size="sm"
                              variant="soft"
                            >
                              <Chip.Label>
                                v{v.versionNumber}
                                {v.isActive ? ' · активная' : ''}
                              </Chip.Label>
                            </Chip>
                          ))
                        ) : (
                          <span className="text-muted">—</span>
                        )}
                      </div>
                    </Table.Cell>
                    <Table.Cell className="text-muted text-xs">
                      {board.updatedAt ? formatDateTime(board.updatedAt) : '—'}
                    </Table.Cell>
                    <Table.Cell>
                      <div
                        className="flex justify-end gap-1"
                        onClick={(e) => e.stopPropagation()}
                        onPointerDown={(e) => e.stopPropagation()}
                      >
                        <ButtonIcon
                          label="Версии доски"
                          size="sm"
                          variant="ghost"
                          onPress={() => router.push(`/analytics-settings/boards/${board.id}`)}
                        >
                          <Eye className="size-4" />
                        </ButtonIcon>
                        <ButtonIcon
                          label="Редактировать"
                          size="sm"
                          variant="ghost"
                          onPress={() => handleOpenEdit(board)}
                        >
                          <Pencil className="size-4" />
                        </ButtonIcon>
                        <ButtonIcon
                          isDisabled={isDeleting}
                          label="Удалить"
                          size="sm"
                          variant="danger-soft"
                          onPress={() => void handleDelete(board)}
                        >
                          {isDeleting ? (
                            <Spinner color="current" size="sm" />
                          ) : (
                            <TrashBin className="size-4" />
                          )}
                        </ButtonIcon>
                      </div>
                    </Table.Cell>
                  </Table.Row>
                );
              })}
            </Table.Body>
          </TableCommon>
        )}
      </div>

      <BoardFormModal
        board={editingBoard}
        isOpen={modalOpen}
        meta={boardsMeta}
        onOpenChange={setModalOpen}
      />
    </>
  );
}
