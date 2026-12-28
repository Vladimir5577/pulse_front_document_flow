'use client';

import { CircleCheck, Copy, Pencil, TrashBin } from '@gravity-ui/icons';
import { Button, Chip, Spinner, Table } from '@heroui/react';
import { Widget } from '@heroui-pro/react';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useMemo, useState } from 'react';

import { BackLink } from '@/components/BackLink';
import { ButtonIcon } from '@/components/ButtonIcon';
import { useConfirm } from '@/components/Dialog';
import { TableCommon } from '@/components/TableCommon';
import { toast } from '@/components/Toast';
import { formatDateTime } from '@/lib/utils';
import {
  cloneAnalyticsAdminBoardVersion,
  deleteAnalyticsAdminBoardVersion,
  fetchAnalyticsAdminBoardDetail,
  publishAnalyticsAdminBoardVersion,
} from '@/redux/analyticsSettings/analyticsSettingsThunk';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import type { AnalyticsAdminBoardVersionItem } from '@/types/features/analyticsSettings';

import { OptionSelect } from './components/OptionSelect';
import { BoardFormModal } from './modals/BoardFormModal';

interface BoardDetailSectionProps {
  boardId: number;
}

export function BoardDetailSection({ boardId }: BoardDetailSectionProps) {
  const dispatch = useAppDispatch();
  const router = useRouter();
  const confirm = useConfirm();
  const { boardDetail, boardsMeta, boardDetailLoading, boardDetailError, versionAction } =
    useAppSelector((state) => state.analyticsSettings);

  const [editModalOpen, setEditModalOpen] = useState(false);
  const [sourceVersionId, setSourceVersionId] = useState<string>('');

  const isValidBoardId = Number.isInteger(boardId) && boardId > 0;
  const anyVersionAction = versionAction !== null;

  useEffect(() => {
    if (isValidBoardId) {
      void dispatch(fetchAnalyticsAdminBoardDetail(boardId));
    }
  }, [boardId, dispatch, isValidBoardId]);

  useEffect(() => {
    if (!boardDetail || boardDetail.id !== boardId) return;
    const defaultSource =
      boardDetail.versions.find((v) => v.isActive) ?? boardDetail.versions[0] ?? null;
    if (defaultSource) {
      setSourceVersionId(String(defaultSource.id));
    }
  }, [boardDetail, boardId]);

  const handlePublish = useCallback(
    async (version: AnalyticsAdminBoardVersionItem) => {
      const ok = await confirm({
        title: `Сделать версию v${version.versionNumber} активной?`,
        message: 'Новые отчёты по этой доске будут создаваться по выбранной версии.',
        confirmLabel: 'Сделать активной',
      });
      if (!ok) return;

      try {
        await dispatch(publishAnalyticsAdminBoardVersion(boardId, version.id));
        toast.success(`Версия v${version.versionNumber} сделана активной`);
      } catch {
        // Ошибка показана в apiFetch
      }
    },
    [boardId, confirm, dispatch],
  );

  const handleDeleteVersion = useCallback(
    async (version: AnalyticsAdminBoardVersionItem) => {
      const ok = await confirm({
        title: `Удалить версию v${version.versionNumber}?`,
        message: 'Неактивная версия без отчётов будет удалена безвозвратно.',
        confirmLabel: 'Удалить',
        danger: true,
      });
      if (!ok) return;

      try {
        await dispatch(deleteAnalyticsAdminBoardVersion(boardId, version.id));
        toast.success(`Версия v${version.versionNumber} удалена`);
      } catch {
        // Ошибка показана в apiFetch
      }
    },
    [boardId, confirm, dispatch],
  );

  const handleClone = useCallback(async () => {
    const idNum = Number(sourceVersionId);
    if (!idNum) return;

    try {
      const result = await dispatch(cloneAnalyticsAdminBoardVersion(boardId, idNum));
      toast.success(`Создана новая неактивная версия v${result.version.versionNumber}`);
    } catch {
      // Ошибка показана в apiFetch
    }
  }, [boardId, dispatch, sourceVersionId]);

  const board = isValidBoardId && boardDetail && boardDetail.id === boardId ? boardDetail : null;

  const versionSelectOptions = useMemo(
    () =>
      (board?.versions ?? []).map((v) => ({
        value: String(v.id),
        label: `v${v.versionNumber} (${v.isActive ? 'активная' : 'неактивная'})`,
      })),
    [board?.versions],
  );

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <BackLink href="/analytics-settings/boards" title="Назад к списку досок" />
        {board ? (
          <Button variant="secondary" onPress={() => setEditModalOpen(true)}>
            <Pencil className="size-4" />
            Редактировать доску
          </Button>
        ) : null}
      </div>

      {!isValidBoardId ? (
        <Widget className="w-full">
          <Widget.Content>
            <p className="text-danger text-sm" role="alert">
              Некорректный идентификатор доски.
            </p>
          </Widget.Content>
        </Widget>
      ) : boardDetailLoading && !board ? (
        <div className="flex justify-center py-16">
          <Spinner color="accent" size="lg" />
        </div>
      ) : boardDetailError && !board ? (
        <Widget className="w-full">
          <Widget.Content>
            <p className="text-danger text-sm" role="alert">
              {boardDetailError}
            </p>
          </Widget.Content>
        </Widget>
      ) : board ? (
        <>
          <Widget className="w-full">
            <Widget.Header className="flex h-auto flex-col items-start gap-2 py-3">
              <Widget.Title>{board.name}</Widget.Title>
              {board.description ? (
                <Widget.Description>{board.description}</Widget.Description>
              ) : null}
              <div className="flex flex-wrap gap-2 pt-1">
                <Chip color="accent" size="sm" variant="soft">
                  <Chip.Label>Частота: {board.periodTypeLabel}</Chip.Label>
                </Chip>
                <Chip size="sm" variant="soft">
                  <Chip.Label>Категория: {board.categoryLabel}</Chip.Label>
                </Chip>
                {board.belongsToRole ? (
                  <Chip size="sm" variant="soft">
                    <Chip.Label>Роль: {board.belongsToRole.label}</Chip.Label>
                  </Chip>
                ) : null}
              </div>
            </Widget.Header>

            <Widget.Content className="flex flex-col gap-3">
              <h3 className="text-foreground text-sm font-semibold">Версии доски</h3>
              <TableCommon ariaLabel="Версии доски" contentClassName="min-w-[760px]">
                <Table.Header>
                  <Table.Column isRowHeader className="w-[90px]">
                    Версия
                  </Table.Column>
                  <Table.Column className="w-[130px]">Статус</Table.Column>
                  <Table.Column className="w-[100px]">Метрик</Table.Column>
                  <Table.Column className="w-[100px]">Отчётов</Table.Column>
                  <Table.Column className="w-[150px]">Создана</Table.Column>
                  <Table.Column className="w-[150px]">Обновлена</Table.Column>
                  <Table.Column className="min-w-[260px] text-right">Действия</Table.Column>
                </Table.Header>
                <Table.Body
                  renderEmptyState={() => (
                    <div className="text-muted py-8 text-center text-sm">Версий нет</div>
                  )}
                >
                  {board.versions.map((version) => {
                    const isPublishing =
                      versionAction?.type === 'publish' &&
                      versionAction.versionId === version.id;
                    const isDeleting =
                      versionAction?.type === 'delete' &&
                      versionAction.versionId === version.id;

                    return (
                      <Table.Row key={version.id} id={String(version.id)}>
                        <Table.Cell className="font-semibold">v{version.versionNumber}</Table.Cell>
                        <Table.Cell>
                          <Chip
                            color={version.isActive ? 'success' : 'default'}
                            size="sm"
                            variant="soft"
                          >
                            <Chip.Label>
                              {version.isActive ? 'Активная' : 'Неактивная'}
                            </Chip.Label>
                          </Chip>
                        </Table.Cell>
                        <Table.Cell className="text-sm">{version.metricsCount}</Table.Cell>
                        <Table.Cell className="text-sm">{version.reportsCount}</Table.Cell>
                        <Table.Cell className="text-muted text-xs">
                          {version.createdAt ? formatDateTime(version.createdAt) : '—'}
                        </Table.Cell>
                        <Table.Cell className="text-muted text-xs">
                          {version.updatedAt ? formatDateTime(version.updatedAt) : '—'}
                        </Table.Cell>
                        <Table.Cell>
                          <div className="flex flex-wrap justify-end gap-1.5">
                            <Button
                              size="sm"
                              variant="secondary"
                              onPress={() =>
                                router.push(
                                  `/analytics-settings/boards/${board.id}/versions/${version.id}`,
                                )
                              }
                            >
                              <Pencil className="size-3.5" />
                              Состав
                            </Button>
                            {!version.isActive ? (
                              <Button
                                isDisabled={anyVersionAction}
                                size="sm"
                                variant="tertiary"
                                onPress={() => void handlePublish(version)}
                              >
                                {isPublishing ? (
                                  <Spinner color="current" size="sm" />
                                ) : (
                                  <CircleCheck className="size-3.5" />
                                )}
                                Сделать активной
                              </Button>
                            ) : null}
                            {version.canDelete ? (
                              <ButtonIcon
                                isDisabled={anyVersionAction}
                                label="Удалить версию"
                                size="sm"
                                variant="danger-soft"
                                onPress={() => void handleDeleteVersion(version)}
                              >
                                {isDeleting ? (
                                  <Spinner color="current" size="sm" />
                                ) : (
                                  <TrashBin className="size-4" />
                                )}
                              </ButtonIcon>
                            ) : null}
                          </div>
                        </Table.Cell>
                      </Table.Row>
                    );
                  })}
                </Table.Body>
              </TableCommon>
            </Widget.Content>
          </Widget>

          {board.versions.length > 0 ? (
            <Widget className="w-full">
              <Widget.Header className="py-3">
                <Widget.Title>Создать новую версию</Widget.Title>
                <Widget.Description>
                  Клонирует состав и дерево метрик из выбранной версии в новую неактивную версию.
                </Widget.Description>
              </Widget.Header>
              <Widget.Content>
                <div className="flex flex-wrap items-end gap-3">
                  <OptionSelect
                    className="min-w-[240px] flex-1 sm:max-w-sm"
                    label="Копировать состав из версии"
                    options={versionSelectOptions}
                    value={sourceVersionId}
                    onChange={setSourceVersionId}
                  />

                  <Button
                    isDisabled={!sourceVersionId || anyVersionAction}
                    variant="primary"
                    onPress={() => void handleClone()}
                  >
                    {versionAction?.type === 'clone' ? (
                      <Spinner color="current" size="sm" />
                    ) : (
                      <Copy className="size-4" />
                    )}
                    Клонировать
                  </Button>
                </div>
              </Widget.Content>
            </Widget>
          ) : null}
        </>
      ) : null}

      <BoardFormModal
        board={board}
        isOpen={editModalOpen}
        meta={boardsMeta}
        onOpenChange={setEditModalOpen}
      />
    </>
  );
}
