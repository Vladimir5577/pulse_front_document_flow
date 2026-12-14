'use client';

import { Plus, TrashBin } from '@gravity-ui/icons';
import { Button, Input, Modal } from '@heroui/react';
import { useCallback, useEffect, useRef, useState } from 'react';

import { ButtonIcon } from '@/components/ButtonIcon';

import { maskTimeInput, parseTimedEvents, serializeTimedEvents } from './utils';

type EditableTimedRow = {
  id: number;
  text: string;
  from: string;
  to: string;
};

type TimedEventModalProps = {
  isOpen: boolean;
  title: string;
  placeholder: string;
  subtitle?: string;
  initialValue: string;
  onClose: () => void;
  onApply: (value: string) => void;
};

export function TimedEventModal({
  isOpen,
  title,
  placeholder,
  subtitle,
  initialValue,
  onClose,
  onApply,
}: TimedEventModalProps) {
  const nextIdRef = useRef(1);
  const [rows, setRows] = useState<EditableTimedRow[]>([]);

  const makeRow = useCallback((text = '', from = '', to = ''): EditableTimedRow => {
    const id = nextIdRef.current++;
    return { id, text, from, to };
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    const parsed = parseTimedEvents(initialValue);
    if (parsed.length === 0) {
      setRows([makeRow()]);
      return;
    }
    setRows(parsed.map((item) => makeRow(item.text, item.from, item.to)));
  }, [initialValue, isOpen, makeRow]);

  const handleUpdate = useCallback(
    (id: number, field: 'text' | 'from' | 'to', rawValue: string) => {
      const value = field === 'text' ? rawValue : maskTimeInput(rawValue);
      setRows((prev) => prev.map((row) => (row.id === id ? { ...row, [field]: value } : row)));
    },
    [],
  );

  const handleRemove = useCallback(
    (id: number) => {
      setRows((prev) => {
        const next = prev.filter((row) => row.id !== id);
        return next.length > 0 ? next : [makeRow()];
      });
    },
    [makeRow],
  );

  const handleAdd = useCallback(() => {
    setRows((prev) => [...prev, makeRow()]);
  }, [makeRow]);

  const handleApply = useCallback(() => {
    onApply(serializeTimedEvents(rows));
    onClose();
  }, [onApply, onClose, rows]);

  return (
    <Modal.Backdrop
      isOpen={isOpen}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <Modal.Container placement="center" size="lg">
        <Modal.Dialog className="max-w-2xl">
          <Modal.CloseTrigger />
          <Modal.Header>
            <Modal.Heading>
              {title}
              {subtitle ? ` · ${subtitle}` : ''}
            </Modal.Heading>
          </Modal.Header>

          <Modal.Body className="space-y-3">
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left">
                <thead>
                  <tr className="border-separator text-muted border-b text-xs font-medium">
                    <th className="py-2 pe-2">Описание</th>
                    <th className="w-32 px-2 py-2">С</th>
                    <th className="w-32 px-2 py-2">По</th>
                    <th className="w-10 py-2 ps-2" />
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row) => (
                    <tr key={row.id} className="border-separator/60 border-b last:border-b-0">
                      <td className="py-2 pe-2">
                        <Input
                          aria-label="Описание"
                          fullWidth
                          placeholder={placeholder}
                          value={row.text}
                          onChange={(e) => handleUpdate(row.id, 'text', e.target.value)}
                        />
                      </td>
                      <td className="px-2 py-2">
                        <Input
                          aria-label="С (ЧЧ:ММ)"
                          fullWidth
                          inputMode="numeric"
                          maxLength={5}
                          placeholder="00:00"
                          value={row.from}
                          onChange={(e) => handleUpdate(row.id, 'from', e.target.value)}
                        />
                      </td>
                      <td className="px-2 py-2">
                        <Input
                          aria-label="По (ЧЧ:ММ)"
                          fullWidth
                          inputMode="numeric"
                          maxLength={5}
                          placeholder="00:00"
                          value={row.to}
                          onChange={(e) => handleUpdate(row.id, 'to', e.target.value)}
                        />
                      </td>
                      <td className="py-2 ps-2 text-center">
                        <ButtonIcon
                          label="Удалить интервал"
                          size="sm"
                          variant="ghost"
                          onPress={() => handleRemove(row.id)}
                        >
                          <TrashBin className="text-danger size-4" />
                        </ButtonIcon>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div>
              <Button size="sm" type="button" variant="secondary" onPress={handleAdd}>
                <Plus className="size-4" />
                Добавить интервал
              </Button>
            </div>
          </Modal.Body>

          <Modal.Footer className="flex justify-end gap-2">
            <Button type="button" variant="tertiary" onPress={onClose}>
              Отмена
            </Button>
            <Button type="button" variant="primary" onPress={handleApply}>
              Применить
            </Button>
          </Modal.Footer>
        </Modal.Dialog>
      </Modal.Container>
    </Modal.Backdrop>
  );
}
