'use client';

import { useCallback, useEffect } from 'react';
import type { Key } from '@heroui/react';
import { Label, ListBox, Select, Spinner, Table } from '@heroui/react';
import { Widget } from '@heroui-pro/react';
import { Pagination } from '@/components/Pagination';
import { TableCommon } from '@/components/TableCommon';
import { formatDateTimeHumanized, formatDateHumanized } from '@/lib/utils';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { fetchAnalyticsReportsListData } from '@/redux/analyticsReports/analyticsReportsThunk';
import {
  reportsListTypeChanged,
  setReportsQuery,
} from '@/redux/analyticsReports/analyticsReportsSlice';
import {
  AnalyticsReportType,
  type AnalyticsReportTypeValue,
  type AnalyticsReportsListItem,
} from '@/types/features/analyticsReports';

const REPORT_TYPE_OPTIONS: { id: AnalyticsReportTypeValue; label: string }[] = [
  { id: AnalyticsReportType.Hr, label: 'Кадры' },
  { id: AnalyticsReportType.Finance, label: 'Финансы' },
  { id: AnalyticsReportType.CitizenAppeals, label: 'Обращения' },
  { id: AnalyticsReportType.Transport, label: 'Транспорт' },
  { id: AnalyticsReportType.ClientsDepartment, label: 'Абонотдел' },
];

function formatPeriod(item: AnalyticsReportsListItem): string {
  return `${formatDateHumanized(item.period.startDate)} – ${formatDateHumanized(item.period.endDate)}`;
}

function formatStatus(status: string): string {
  if (status === 'confirmed') {
    return 'Подтверждён';
  }
  if (status === 'draft') {
    return 'Черновик';
  }
  return status;
}

export default function AnalyticsReports() {
  const dispatch = useAppDispatch();
  const { reportType, reportsList, page, pageSize, loading, error } = useAppSelector(
    (state) => state.analyticsReports,
  );
  const rows = reportsList?.items ?? [];

  const totalItems = reportsList?.total ?? 0;
  const itemsPerPage = reportsList?.perPage ?? pageSize;
  const currentPage = reportsList?.page ?? page;
  const totalPages = itemsPerPage > 0 ? Math.max(1, Math.ceil(totalItems / itemsPerPage)) : 1;

  useEffect(() => {
    void dispatch(fetchAnalyticsReportsListData({ type: reportType }));
  }, [dispatch, reportType]);

  const handleTypeChange = useCallback(
    (value: Key | null) => {
      if (value === null) {
        return;
      }
      const nextType = String(value) as AnalyticsReportTypeValue;
      if (nextType === reportType) {
        return;
      }
      dispatch(reportsListTypeChanged(nextType));
    },
    [dispatch, reportType],
  );

  const handlePageChange = useCallback(
    (nextPage: number) => {
      dispatch(setReportsQuery({ page: nextPage }));
      void dispatch(fetchAnalyticsReportsListData({ page: nextPage }));
    },
    [dispatch],
  );

  const renderTableBody = () => {
    if (loading && rows.length === 0) {
      return (
        <div className="flex justify-center py-16">
          <Spinner aria-label="Загрузка отчетов" color="accent" size="lg" />
        </div>
      );
    }

    if (!loading && !error && rows.length === 0) {
      return <p className="px-4 py-8 text-sm text-muted">Список отчетов пуст.</p>;
    }

    if (rows.length === 0) {
      return null;
    }

    return (
      <TableCommon ariaLabel="Список отчетов">
        <Table.Header>
          <Table.Column isRowHeader>ID</Table.Column>
          <Table.Column>Организация</Table.Column>
          <Table.Column>Период</Table.Column>
          <Table.Column>Статус</Table.Column>
          <Table.Column>Создан</Table.Column>
          <Table.Column>Обновлён</Table.Column>
        </Table.Header>
        <Table.Body>
          {rows.map((report) => (
            <Table.Row key={report.id} id={String(report.id)}>
              <Table.Cell>
                <span className="text-sm tabular-nums">{report.id}</span>
              </Table.Cell>
              <Table.Cell>
                <span className="text-sm">{report.organization.name}</span>
              </Table.Cell>
              <Table.Cell>
                <span className="text-sm tabular-nums">{formatPeriod(report)}</span>
              </Table.Cell>
              <Table.Cell>
                <span className="text-sm">{formatStatus(report.status)}</span>
              </Table.Cell>
              <Table.Cell>
                <span className="text-sm tabular-nums">{formatDateTimeHumanized(report.createdAt)}</span>
              </Table.Cell>
              <Table.Cell>
                <span className="text-sm tabular-nums">{formatDateTimeHumanized(report.updatedAt)}</span>
              </Table.Cell>
            </Table.Row>
          ))}
        </Table.Body>
      </TableCommon>
    );
  };

  return (
    <>
      <div className="p-2 md:p-6">
        <Widget className="w-full bg-transparent">
          <Widget.Header className="flex h-auto flex-col gap-4 py-3 sm:flex-row sm:items-end sm:justify-between">
            <Widget.Description className="shrink-0 pb-1 sm:pb-0">
              Всего отчетов: {totalItems}
            </Widget.Description>

            <Select
              className="w-full sm:w-64"
              value={reportType}
              onChange={handleTypeChange}
              aria-label="Тип аналитики"
            >
              <Label>Тип аналитики</Label>
              <Select.Trigger>
                <Select.Value />
                <Select.Indicator />
              </Select.Trigger>
              <Select.Popover>
                <ListBox>
                  {REPORT_TYPE_OPTIONS.map((option) => (
                    <ListBox.Item key={option.id} id={option.id} textValue={option.label}>
                      {option.label}
                      <ListBox.ItemIndicator />
                    </ListBox.Item>
                  ))}
                </ListBox>
              </Select.Popover>
            </Select>
          </Widget.Header>

          {error ? (
            <div className="text-danger px-4 pb-2 text-sm" role="alert">
              Не удалось загрузить список отчетов: {error}
            </div>
          ) : null}

          <Widget.Content className="bg-transparent p-0 shadow-none [box-shadow:none]">
            {renderTableBody()}
          </Widget.Content>

          {totalPages > 1 ? (
            <Widget.Footer>
              <Pagination
                currentPage={currentPage}
                totalPages={totalPages}
                totalItems={totalItems}
                itemsPerPage={itemsPerPage}
                isLoading={loading}
                onPageChange={handlePageChange}
              />
            </Widget.Footer>
          ) : null}
        </Widget>
      </div>
    </>
  );
}
