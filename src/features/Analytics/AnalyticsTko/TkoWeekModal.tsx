'use client';

import { Modal, Spinner, Table } from '@heroui/react';
import { useEffect, useMemo } from 'react';

import type { MetricValueClickProps } from '@/components/TableAnalytics/MetricValue';
import { formatDateHumanized } from '@/lib/utils';
import { fetchTkoWeekData } from '@/redux/analyticsTko/analyticsTkoThunk';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';

import { parseTkoMetricKey } from './utils/parseTkoMetricKey';

type TkoWeekModalProps = {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  valueProps: MetricValueClickProps | null;
};

export function TkoWeekModal({ isOpen, onOpenChange, valueProps }: TkoWeekModalProps) {
  const dispatch = useAppDispatch();
  const weekData = useAppSelector((state) => state.analyticsTko.weekData);
  const weekLoading = useAppSelector((state) => state.analyticsTko.weekLoading);
  const weekError = useAppSelector((state) => state.analyticsTko.weekError);

  const { rootMetricKey, polygonId } = useMemo(
    () => parseTkoMetricKey(valueProps?.metricKey ?? ''),
    [valueProps?.metricKey],
  );

  useEffect(() => {
    if (!isOpen || !valueProps) {
      return;
    }

    void dispatch(
      fetchTkoWeekData({
        week: valueProps.periodStartDate,
        polygonId,
      }),
    );
  }, [dispatch, isOpen, polygonId, valueProps]);

  const selectedPolygonName = weekData?.polygons.find((polygon) => polygon.id === weekData.selectedPolygonId)?.name;
  const highlightedMetric = weekData?.metrics.find((metric) => metric.key === rootMetricKey);

  const columns = useMemo(() => {
    if (!weekData) {
      return [];
    }

    return [
      { id: 'metric', name: 'Метрика', className: 'min-w-[180px]' },
      ...weekData.days.map((day) => ({
        id: day.date,
        name: `${day.dow} ${day.short}`,
        className: 'min-w-[88px]',
      })),
    ];
  }, [weekData]);

  const modalTitle = valueProps
    ? [
        highlightedMetric?.label ?? rootMetricKey,
        selectedPolygonName,
        formatDateHumanized(valueProps.periodEndDate),
      ]
        .filter(Boolean)
        .join(' · ')
    : 'Аналитика ТКО';

  return (
    <Modal.Backdrop isOpen={isOpen} onOpenChange={onOpenChange}>
      <Modal.Container>
        <Modal.Dialog className="max-w-5xl">
          <Modal.CloseTrigger />
          <Modal.Header>
            <Modal.Heading>{modalTitle}</Modal.Heading>
          </Modal.Header>
          <Modal.Body>
            {weekLoading && (
              <div className="flex justify-center py-10">
                <Spinner size="lg" />
              </div>
            )}

            {!weekLoading && weekError && (
              <p className="text-danger text-sm" role="alert">
                {weekError}
              </p>
            )}

            {!weekLoading && !weekError && weekData && (
              <Table variant="primary" className="!bg-accent-soft">
                <Table.ScrollContainer>
                  <Table.Content aria-label="Суточная аналитика ТКО" className="min-w-[720px]">
                    <Table.Header columns={columns} className="!bg-transparent">
                      {(column) => (
                        <Table.Column
                          isRowHeader={column.id === 'metric'}
                          className={`!font-bold !text-foreground after:!bg-accent/30 ${column.className}`}
                        >
                          {column.name}
                        </Table.Column>
                      )}
                    </Table.Header>
                    <Table.Body>
                      {weekData.metrics.map((metric, rowIndex) => (
                        <Table.Row
                          key={metric.key}
                          id={metric.key}
                          className={[
                            rowIndex === weekData.metrics.length - 1 ? '[&_td]:border-b-0' : '',
                            metric.key === rootMetricKey ? 'bg-accent/10' : '',
                          ]
                            .filter(Boolean)
                            .join(' ')}
                        >
                          <Table.Cell className="font-medium">{metric.label}</Table.Cell>
                          {weekData.days.map((day) => (
                            <Table.Cell key={`${metric.key}-${day.date}`}>
                              {day.values[metric.key] || '—'}
                            </Table.Cell>
                          ))}
                        </Table.Row>
                      ))}
                    </Table.Body>
                  </Table.Content>
                </Table.ScrollContainer>
              </Table>
            )}
          </Modal.Body>
        </Modal.Dialog>
      </Modal.Container>
    </Modal.Backdrop>
  );
}
