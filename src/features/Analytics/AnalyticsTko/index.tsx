'use client';

import { ChevronLeft, ChevronRight } from '@gravity-ui/icons';
import { Button, Label, ListBox, Select, Spinner, Table } from '@heroui/react';
import { Widget } from '@heroui-pro/react';
import { useCallback, useEffect } from 'react';

import { TableCommon } from '@/components/TableCommon';
import { fetchTkoWeekData } from '@/redux/analyticsTko/analyticsTkoThunk';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';

function formatCellValue(value: string): string {
  return value === '' ? '—' : value;
}

export default function AnalyticsTko() {
  const dispatch = useAppDispatch();
  const { weekData, loading, error } = useAppSelector((state) => state.analyticsTko);

  const loadWeek = useCallback(
    (params?: { polygonId?: number; week?: string }) => {
      void dispatch(fetchTkoWeekData(params));
    },
    [dispatch],
  );

  useEffect(() => {
    loadWeek();
  }, [loadWeek]);

  const handlePolygonChange = (key: string | number | null) => {
    const id = key === null || key === '' ? undefined : Number(key);
    if (id === undefined || Number.isNaN(id)) {
      return;
    }
    loadWeek({ polygonId: id, week: weekData?.week });
  };

  const selectedPolygonKey =
    weekData?.selectedPolygonId != null ? String(weekData.selectedPolygonId) : null;

  const renderTable = () => {
    if (loading && !weekData) {
      return (
        <div className="flex justify-center py-16">
          <Spinner size="lg" />
        </div>
      );
    }

    if (!weekData?.metrics.length) {
      return (
        <p className="text-muted px-4 py-8 text-sm">
          Нет данных за выбранную неделю. Заполнение отчётности — на серверной странице аналитики ТКО.
        </p>
      );
    }

    return (
      <TableCommon ariaLabel="Суточная аналитика ТКО по полигону">
        <Table.Header>
          <Table.Column isRowHeader className="min-w-[200px]">
            Показатель
          </Table.Column>
          {weekData.days.map((day) => (
            <Table.Column key={day.date} className="min-w-[88px] text-center">
              <span className="block text-xs font-normal opacity-70">{day.dow}</span>
              <span>{day.short}</span>
            </Table.Column>
          ))}
        </Table.Header>
        <Table.Body>
          {weekData.metrics.map((metric) => (
            <Table.Row key={metric.key} id={metric.key}>
              <Table.Cell className="font-medium">{metric.label}</Table.Cell>
              {weekData.days.map((day) => (
                <Table.Cell key={`${metric.key}-${day.date}`} className="text-center tabular-nums">
                  {formatCellValue(day.values[metric.key] ?? '')}
                </Table.Cell>
              ))}
            </Table.Row>
          ))}
        </Table.Body>
      </TableCommon>
    );
  };

  return (
    <Widget className="w-full bg-transparent">
      <Widget.Header className="flex h-auto flex-col gap-4 py-3 sm:flex-row sm:items-end sm:justify-between">
        <Widget.Title className="text-lg font-semibold">Аналитика ТКО</Widget.Title>

        <div className="flex w-full flex-col gap-3 sm:w-auto sm:flex-row sm:items-end">
          {weekData?.polygons.length ? (
            <Select
              className="w-full sm:w-72"
              value={selectedPolygonKey}
              onChange={handlePolygonChange}
              aria-label="Полигон"
              isDisabled={loading}
            >
              <Label>Полигон</Label>
              <Select.Trigger>
                <Select.Value />
                <Select.Indicator />
              </Select.Trigger>
              <Select.Popover>
                <ListBox>
                  {weekData.polygons.map((polygon) => (
                    <ListBox.Item
                      key={polygon.id}
                      id={String(polygon.id)}
                      textValue={polygon.name}
                    >
                      {polygon.name}
                      <ListBox.ItemIndicator />
                    </ListBox.Item>
                  ))}
                </ListBox>
              </Select.Popover>
            </Select>
          ) : null}

          <div className="flex items-center gap-2">
            <Button
              variant="secondary"
              isDisabled={loading || !weekData?.prevWeek}
              onPress={() =>
                loadWeek({
                  polygonId: weekData?.selectedPolygonId ?? undefined,
                  week: weekData?.prevWeek,
                })
              }
              aria-label="Предыдущая неделя"
            >
              <ChevronLeft className="size-4" />
            </Button>
            <span className="text-foreground min-w-[120px] text-center text-sm font-medium">
              {weekData?.weekLabel ?? '—'}
            </span>
            <Button
              variant="secondary"
              isDisabled={loading || !weekData?.nextWeek}
              onPress={() =>
                loadWeek({
                  polygonId: weekData?.selectedPolygonId ?? undefined,
                  week: weekData?.nextWeek,
                })
              }
              aria-label="Следующая неделя"
            >
              <ChevronRight className="size-4" />
            </Button>
          </div>
        </div>
      </Widget.Header>

      {error ? (
        <div className="text-danger px-4 pb-2 text-sm" role="alert">
          Не удалось загрузить аналитику ТКО: {error}
        </div>
      ) : null}

      <Widget.Content className="bg-transparent p-0 shadow-none [box-shadow:none]">
        {renderTable()}
      </Widget.Content>

      {weekData ? (
        <Widget.Footer>
          <p className="text-muted text-xs">
            Неделя с {weekData.week}. Данные по одному полигону за сутки; пустые ячейки — нет записи за день.
          </p>
        </Widget.Footer>
      ) : null}
    </Widget>
  );
}
