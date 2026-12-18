'use client';

import { FileArrowDown } from '@gravity-ui/icons';
import { Button, Input, Label, Modal, TextField } from '@heroui/react';
import { useCallback, useEffect, useMemo, useState } from 'react';

import { downloadAuthedFile } from '@/lib/download';

import {
  buildTkoExportFilename,
  buildTkoExportUrl,
  countCalendarDaysInclusive,
  TKO_EXPORT_MAX_DAYS,
} from './utils';

type TkoExportModalProps = {
  isOpen: boolean;
  defaultStartDate: string;
  defaultEndDate: string;
  hasUnsavedChanges?: boolean;
  onClose: () => void;
};

function currentWeekBounds(): { start: string; end: string } {
  const now = new Date();
  const dow = (now.getDay() + 2) % 7; // Пт = 0 .. Чт = 6
  const friday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - dow);
  const thursday = new Date(friday.getFullYear(), friday.getMonth(), friday.getDate() + 6);
  const fmt = (d: Date) =>
    `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  return { start: fmt(friday), end: fmt(thursday) };
}

export function TkoExportModal({
  isOpen,
  defaultStartDate,
  defaultEndDate,
  hasUnsavedChanges = false,
  onClose,
}: TkoExportModalProps) {
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [exporting, setExporting] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    if (defaultStartDate && defaultEndDate) {
      setStartDate(defaultStartDate);
      setEndDate(defaultEndDate);
    } else {
      const bounds = currentWeekBounds();
      setStartDate(bounds.start);
      setEndDate(bounds.end);
    }
  }, [defaultEndDate, defaultStartDate, isOpen]);

  const validation = useMemo(() => {
    if (!startDate || !endDate) {
      return { valid: false, days: null as number | null, error: 'Укажите начальную и конечную дату' };
    }
    const days = countCalendarDaysInclusive(startDate, endDate);
    if (days === null) {
      return { valid: false, days: null, error: 'Некорректный формат даты' };
    }
    if (days < 1) {
      return { valid: false, days, error: 'Начальная дата не может быть позже конечной' };
    }
    if (days > TKO_EXPORT_MAX_DAYS) {
      return {
        valid: false,
        days,
        error: `Максимальный период выгрузки — ${TKO_EXPORT_MAX_DAYS} день (выбрано: ${days})`,
      };
    }
    return { valid: true, days, error: null as string | null };
  }, [endDate, startDate]);

  const handleExport = useCallback(async () => {
    if (!validation.valid || exporting) return;
    setExporting(true);
    try {
      await downloadAuthedFile(
        buildTkoExportUrl(startDate, endDate),
        buildTkoExportFilename(startDate, endDate),
      );
      onClose();
    } catch {
      // apiFetch уже показал переведённый тост (в т.ч. «За выбранный период нет заполненных данных»)
    } finally {
      setExporting(false);
    }
  }, [endDate, exporting, onClose, startDate, validation.valid]);

  return (
    <Modal.Backdrop
      isOpen={isOpen}
      onOpenChange={(open) => {
        if (!open && !exporting) onClose();
      }}
    >
      <Modal.Container placement="center" size="md">
        <Modal.Dialog className="max-w-md">
          <Modal.CloseTrigger />
          <Modal.Header>
            <Modal.Heading>Выгрузить отчёт в Excel</Modal.Heading>
          </Modal.Header>

          <Modal.Body className="space-y-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <TextField className="w-full">
                <Label>Начальная дата</Label>
                <Input
                  fullWidth
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                />
              </TextField>

              <TextField className="w-full">
                <Label>Конечная дата</Label>
                <Input
                  fullWidth
                  type="date"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                />
              </TextField>
            </div>

            {validation.error ? (
              <p className="text-danger text-xs font-medium">{validation.error}</p>
            ) : (
              <p className="text-muted text-xs">
                Период: {validation.days} дн. (не более {TKO_EXPORT_MAX_DAYS}). В файл попадут
                только заполненные полигоны.
              </p>
            )}

            {hasUnsavedChanges ? (
              <p className="bg-warning/10 text-warning rounded-lg px-3 py-2 text-xs">
                На странице есть несохранённые правки — в отчёт попадут только сохранённые данные.
              </p>
            ) : null}
          </Modal.Body>

          <Modal.Footer className="flex justify-end gap-2">
            <Button isDisabled={exporting} type="button" variant="tertiary" onPress={onClose}>
              Отмена
            </Button>
            <Button
              isDisabled={!validation.valid || exporting}
              isPending={exporting}
              type="button"
              variant="primary"
              onPress={() => void handleExport()}
            >
              <FileArrowDown className="size-4" />
              Выгрузить
            </Button>
          </Modal.Footer>
        </Modal.Dialog>
      </Modal.Container>
    </Modal.Backdrop>
  );
}
