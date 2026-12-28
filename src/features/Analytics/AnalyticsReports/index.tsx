'use client';

import { ArrowRotateLeft, CircleCheck, Pencil, Plus, TrashBin } from '@gravity-ui/icons';
import type { Key } from '@heroui/react';
import { Button, Label, ListBox, Select, Spinner, Table } from '@heroui/react';
import { Widget } from '@heroui-pro/react';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';

import { ButtonIcon } from '@/components/ButtonIcon';
import { useConfirm } from '@/components/Dialog';
import { Pagination } from '@/components/Pagination';
import { TableCommon } from '@/components/TableCommon';
import { toast } from '@/components/Toast';
import { DEFAULT_PAGE } from '@/config';
import { formatDateTime } from '@/lib/utils';
import {
  setReportsFilters,
  setReportsPage,
} from '@/redux/analyticsReports/analyticsReportsSlice';
import {
  confirmAnalyticsReport,
  deleteAnalyticsReport,
  fetchAnalyticsReportsList,
} from '@/redux/analyticsReports/analyticsReportsThunk';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import type {
  AnalyticsReportListFilters,
  AnalyticsReportListItem,
  AnalyticsReportStatus,
} from '@/types/features/analyticsReports';

import { ReportStatusChip } from './components/ReportStatusChip';
import {
  EMPTY_ANALYTICS_REPORT_FILTERS,
  useAnalyticsReportsPageUrl,
} from './hooks/useAnalyticsReportsPageUrl';
import { BuhReportModal } from './modals/BuhReportModal';
import { CitizenAppealsReportModal } from './modals/CitizenAppealsReportModal';
import { ClientsDepartmentReportModal } from './modals/ClientsDepartmentReportModal';
import { HrReportModal } from './modals/HrReportModal';
import { MechanicsReportModal } from './modals/MechanicsReportModal';
import { SelectBoardModal } from './modals/SelectBoardModal';

const FILTER_ALL_VALUE = '__all__';

const STATUS_OPTIONS = [
  { id: 'draft', name: 'Черновик' },
  { id: 'confirmed', name: 'Подтверждён' },
] as const;

interface FilterSelectProps {
  label: string;
  allLabel: string;
  value: string;
  options: readonly { id: string | number; name: string }[];
  className: string;
  onChange: (raw: string | null) => void;
}

function FilterSelect({
  label,
  allLabel,
  value,
  options,
  className,
  onChange,
}: FilterSelectProps) {
  return (
    <Select
      className={className}
      value={value}
      onChange={(next: Key | null) => {
        const str = next !== null ? String(next) : FILTER_ALL_VALUE;
        onChange(str === FILTER_ALL_VALUE ? null : str);
      }}
      aria-label={label}
    >
      <Label>{label}</Label>
      <Select.Trigger>
        <Select.Value />
        <Select.Indicator />
      </Select.Trigger>
      <Select.Popover>
        <ListBox>
          <ListBox.Item id={FILTER_ALL_VALUE} textValue={allLabel}>
            {allLabel}
            <ListBox.ItemIndicator />
          </ListBox.Item>
          {options.map((option) => (
            <ListBox.Item key={option.id} id={String(option.id)} textValue={option.name}>
              {option.name}
              <ListBox.ItemIndicator />
            </ListBox.Item>
          ))}
        </ListBox>
      </Select.Popover>
    </Select>
  );
}

export default function AnalyticsReports() {
  const dispatch = useAppDispatch();
  const router = useRouter();
  const confirm = useConfirm();
  const [boardModalOpen, setBoardModalOpen] = useState(false);
  const [buhModalOpen, setBuhModalOpen] = useState(false);
  const [mechanicsModalOpen, setMechanicsModalOpen] = useState(false);
  const [clientsDeptModalOpen, setClientsDeptModalOpen] = useState(false);
  const [citizenAppealsModalOpen, setCitizenAppealsModalOpen] = useState(false);
  const [hrModalOpen, setHrModalOpen] = useState(false);
  const user = useAppSelector((state) => state.auth.user);
  const isAdmin = Boolean(user?.roles?.includes('ROLE_ADMIN'));

  const {
    items,
    pagination,
    filterOptions,
    pageSize,
    loading,
    error,
    actionBusyIds,
  } = useAppSelector((state) => state.analyticsReports);

  const { pageFromUrl, filtersFromUrl, setPageInUrl, setListUrl } = useAnalyticsReportsPageUrl();
  const { boardId: boardIdFromUrl, status: statusFromUrl } = filtersFromUrl;

  const handleFilterChange = useCallback(
    (patch: Partial<AnalyticsReportListFilters>) => {
      const nextFilters: AnalyticsReportListFilters = { ...filtersFromUrl, ...patch };
      if (
        nextFilters.boardId === filtersFromUrl.boardId
        && nextFilters.status === filtersFromUrl.status
      ) {
        return;
      }
      setListUrl(nextFilters, DEFAULT_PAGE);
    },
    [filtersFromUrl, setListUrl],
  );

  const handleReplacePage = useCallback(
    (nextPage: number) => setPageInUrl(nextPage, true),
    [setPageInUrl],
  );

  useEffect(() => {
    const nextFilters: AnalyticsReportListFilters = {
      boardId: boardIdFromUrl,
      status: statusFromUrl,
    };
    dispatch(setReportsFilters(nextFilters));
    dispatch(setReportsPage(pageFromUrl));
    void dispatch(
      fetchAnalyticsReportsList({ page: pageFromUrl, pageSize, filters: nextFilters }),
    );
  }, [dispatch, pageFromUrl, pageSize, boardIdFromUrl, statusFromUrl]);

  const reloadReportsList = useCallback(() => {
    void dispatch(
      fetchAnalyticsReportsList({
        page: pageFromUrl,
        pageSize,
        filters: { boardId: boardIdFromUrl, status: statusFromUrl },
      }),
    );
  }, [dispatch, pageFromUrl, pageSize, boardIdFromUrl, statusFromUrl]);

  const hasActiveFilters = filtersFromUrl.boardId !== null || filtersFromUrl.status !== '';

  const handleConfirmReport = useCallback(
    async (report: AnalyticsReportListItem) => {
      const accepted = await confirm({
        title: `Подтвердить отчёт #${report.id}?`,
        message: 'После подтверждения данные отчёта попадут в аналитику.',
        confirmLabel: 'Подтвердить',
      });
      if (!accepted) return;

      try {
        await dispatch(confirmAnalyticsReport(report.id, handleReplacePage));
        toast.success('Отчёт подтверждён.');
      } catch {
        // Ошибка показана в apiFetch
      }
    },
    [confirm, dispatch, handleReplacePage],
  );

  const handleDeleteReport = useCallback(
    async (report: AnalyticsReportListItem) => {
      const isConfirmed = report.status === 'confirmed';
      const accepted = await confirm({
        title: isConfirmed
          ? `Удалить подтверждённый отчёт #${report.id}?`
          : `Удалить черновик отчёта #${report.id}?`,
        message: isConfirmed
          ? 'Подтверждённый отчёт будет удалён без возможности восстановления.'
          : 'Черновик отчёта будет удалён без возможности восстановления.',
        confirmLabel: 'Удалить',
        danger: true,
      });
      if (!accepted) return;

      try {
        await dispatch(deleteAnalyticsReport(report.id, handleReplacePage));
        toast.success('Отчёт удалён.');
      } catch {
        // Ошибка показана в apiFetch
      }
    },
    [confirm, dispatch, handleReplacePage],
  );

  const renderTableBody = () => {
    if (loading && items.length === 0) {
      return (
        <div className="flex justify-center py-16">
          <Spinner aria-label="Загрузка отчётов" color="accent" size="lg" />
        </div>
      );
    }

    if (!loading && !error && items.length === 0) {
      return (
        <p className="text-muted px-4 py-10 text-center text-sm">
          {hasActiveFilters ? 'По выбранным фильтрам отчёты не найдены.' : 'Отчётов пока нет.'}
        </p>
      );
    }

    if (items.length === 0) return null;

    return (
      <TableCommon ariaLabel="Список отчётов" contentClassName="min-w-[1040px]">
        <Table.Header>
          <Table.Column isRowHeader className="w-16">
            ID
          </Table.Column>
          <Table.Column>Доска</Table.Column>
          <Table.Column>Период</Table.Column>
          <Table.Column className="w-20">Версия</Table.Column>
          <Table.Column>Статус</Table.Column>
          <Table.Column>Кем создан</Table.Column>
          <Table.Column>Кем утверждён</Table.Column>
          <Table.Column>Утверждён</Table.Column>
          <Table.Column>Создан</Table.Column>
          <Table.Column className="w-36">Действия</Table.Column>
        </Table.Header>
        <Table.Body>
          {items.map((report) => {
            const isBusy = Boolean(actionBusyIds[report.id]);
            const hasActions = report.canEdit || report.canConfirm || report.canDelete;

            return (
              <Table.Row
                key={report.id}
                id={String(report.id)}
                className="cursor-pointer"
                onAction={() => router.push(`/analytics-reports/${report.id}`)}
              >
                <Table.Cell>
                  <span className="text-sm tabular-nums">{report.id}</span>
                </Table.Cell>
                <Table.Cell>
                  <span className="text-sm font-medium">{report.board?.name ?? '—'}</span>
                </Table.Cell>
                <Table.Cell>
                  <span className="text-sm whitespace-nowrap">
                    {report.period?.humanLabel ?? '—'}
                  </span>
                </Table.Cell>
                <Table.Cell>
                  <span className="text-muted text-sm tabular-nums">
                    {report.versionNumber !== null ? `v${report.versionNumber}` : '—'}
                  </span>
                </Table.Cell>
                <Table.Cell>
                  <ReportStatusChip status={report.status} />
                </Table.Cell>
                <Table.Cell>
                  <span className="text-sm">{report.createdBy?.fullName ?? '—'}</span>
                </Table.Cell>
                <Table.Cell>
                  <span className="text-sm">{report.approvedBy?.fullName ?? '—'}</span>
                </Table.Cell>
                <Table.Cell>
                  <span className="text-sm whitespace-nowrap tabular-nums">
                    {formatDateTime(report.approvedAt)}
                  </span>
                </Table.Cell>
                <Table.Cell>
                  <span className="text-sm whitespace-nowrap tabular-nums">
                    {formatDateTime(report.createdAt)}
                  </span>
                </Table.Cell>
                <Table.Cell>
                  <div
                    className="flex items-center gap-1"
                    onClick={(event) => event.stopPropagation()}
                  >
                    {hasActions ? (
                      <>
                        {report.canEdit ? (
                          <ButtonIcon
                            label="Редактировать"
                            size="sm"
                            variant="tertiary"
                            isDisabled={isBusy}
                            onPress={() => router.push(`/analytics-reports/${report.id}/fill`)}
                          >
                            <Pencil className="size-4" />
                          </ButtonIcon>
                        ) : null}
                        {report.canConfirm ? (
                          <ButtonIcon
                            label="Подтвердить"
                            size="sm"
                            variant="tertiary"
                            className="text-success"
                            isDisabled={isBusy}
                            onPress={() => void handleConfirmReport(report)}
                          >
                            <CircleCheck className="size-4" />
                          </ButtonIcon>
                        ) : null}
                        {report.canDelete ? (
                          <ButtonIcon
                            label="Удалить"
                            size="sm"
                            variant="tertiary"
                            className="text-danger"
                            isDisabled={isBusy}
                            onPress={() => void handleDeleteReport(report)}
                          >
                            <TrashBin className="size-4" />
                          </ButtonIcon>
                        ) : null}
                      </>
                    ) : (
                      <span className="text-muted text-xs">—</span>
                    )}
                  </div>
                </Table.Cell>
              </Table.Row>
            );
          })}
        </Table.Body>
      </TableCommon>
    );
  };

  return (
    <div className="p-2 md:p-6">
      <Widget className="w-full bg-transparent">
        <Widget.Header className="flex h-auto flex-col gap-4 py-3 px-0 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-col gap-1">
            <Widget.Title>Отчёты</Widget.Title>
            <Widget.Description>Всего отчётов: {pagination.total_items}</Widget.Description>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {isAdmin ? (
              <>
                <Button
                  type="button"
                  variant="secondary"
                  onPress={() => setCitizenAppealsModalOpen(true)}
                  className="shrink-0"
                >
                  <Plus className="size-4" />
                  BULK Обращений
                </Button>
                <Button
                  type="button"
                  variant="secondary"
                  onPress={() => setClientsDeptModalOpen(true)}
                  className="shrink-0"
                >
                  <Plus className="size-4" />
                  BULK Абонотдела
                </Button>
                <Button
                  type="button"
                  variant="secondary"
                  onPress={() => setBuhModalOpen(true)}
                  className="shrink-0"
                >
                  <Plus className="size-4" />
                  BULK Бухгалтерии
                </Button>
                <Button
                  type="button"
                  variant="secondary"
                  onPress={() => setMechanicsModalOpen(true)}
                  className="shrink-0"
                >
                  <Plus className="size-4" />
                  BULK Транспорта
                </Button>
                <Button
                  type="button"
                  variant="secondary"
                  onPress={() => setHrModalOpen(true)}
                  className="shrink-0"
                >
                  <Plus className="size-4" />
                  BULK Кадров
                </Button>
              </>
            ) : null}
            <Button
              type="button"
              variant="primary"
              onPress={() => setBoardModalOpen(true)}
              className="shrink-0"
            >
              <Plus className="size-4" />
              Новый отчёт
            </Button>
          </div>
        </Widget.Header>

        <div className="mb-4 flex flex-wrap items-end gap-3 px-1">
          {filterOptions.boards.length > 0 ? (
            <FilterSelect
              label="Доска"
              allLabel="Все доски"
              className="w-full sm:w-60"
              value={filtersFromUrl.boardId !== null ? String(filtersFromUrl.boardId) : FILTER_ALL_VALUE}
              options={filterOptions.boards}
              onChange={(raw) =>
                handleFilterChange({ boardId: raw ? Number(raw) : null })
              }
            />
          ) : null}

          <FilterSelect
            label="Статус"
            allLabel="Все статусы"
            className="w-full sm:w-48"
            value={filtersFromUrl.status || FILTER_ALL_VALUE}
            options={STATUS_OPTIONS}
            onChange={(raw) =>
              handleFilterChange({ status: (raw ?? '') as AnalyticsReportStatus | '' })
            }
          />

          {hasActiveFilters ? (
            <Button
              type="button"
              variant="secondary"
              onPress={() => setListUrl(EMPTY_ANALYTICS_REPORT_FILTERS, DEFAULT_PAGE)}
            >
              <ArrowRotateLeft className="size-4" />
              Сбросить
            </Button>
          ) : null}
        </div>

        {error ? (
          <div className="text-danger px-4 pb-2 text-sm" role="alert">
            Не удалось загрузить список отчётов: {error}
          </div>
        ) : null}

        <Widget.Content className="bg-transparent p-0 shadow-none [box-shadow:none]">
          {renderTableBody()}
        </Widget.Content>

        {pagination.total_pages > 1 ? (
          <Widget.Footer>
            <Pagination
              currentPage={pagination.current_page}
              totalPages={pagination.total_pages}
              totalItems={pagination.total_items}
              itemsPerPage={pagination.items_per_page}
              isLoading={loading}
              onPageChange={(nextPage) => setPageInUrl(nextPage)}
            />
          </Widget.Footer>
        ) : null}
      </Widget>

      <SelectBoardModal isOpen={boardModalOpen} onOpenChange={setBoardModalOpen} />
      {isAdmin ? (
        <>
          <CitizenAppealsReportModal
            isOpen={citizenAppealsModalOpen}
            onOpenChange={setCitizenAppealsModalOpen}
            onGenerated={reloadReportsList}
          />
          <ClientsDepartmentReportModal
            isOpen={clientsDeptModalOpen}
            onOpenChange={setClientsDeptModalOpen}
            onGenerated={reloadReportsList}
          />
          <BuhReportModal
            isOpen={buhModalOpen}
            onOpenChange={setBuhModalOpen}
            onGenerated={reloadReportsList}
          />
          <MechanicsReportModal
            isOpen={mechanicsModalOpen}
            onOpenChange={setMechanicsModalOpen}
            onGenerated={reloadReportsList}
          />
          <HrReportModal
            isOpen={hrModalOpen}
            onOpenChange={setHrModalOpen}
            onGenerated={reloadReportsList}
          />
        </>
      ) : null}
    </div>
  );
}
