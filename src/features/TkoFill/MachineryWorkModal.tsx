'use client';

import { Plus, TrashBin } from '@gravity-ui/icons';
import { Button, Input, Modal } from '@heroui/react';
import { useCallback, useEffect, useRef, useState } from 'react';

import { ButtonIcon } from '@/components/ButtonIcon';

import { parseMachineryWork, serializeMachineryWork } from './utils';

type EditableMachineryRow = {
  id: number;
  name: string;
  hours: string;
};

type MachineryWorkModalProps = {
  isOpen: boolean;
  initialValue: string;
  subtitle?: string;
  onClose: () => void;
  onApply: (value: string) => void;
};

export function MachineryWorkModal({
  isOpen,
  initialValue,
  subtitle,
  onClose,
  onApply,
}: MachineryWorkModalProps) {
  const nextIdRef = useRef(1);
  const [rows, setRows] = useState<EditableMachineryRow[]>([]);

  const makeRow = useCallback((name = '', hours = ''): EditableMachineryRow => {
    const id = nextIdRef.current++;
    return { id, name, hours };
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    const parsed = parseMachineryWork(initialValue);
    if (parsed.length === 0) {
      setRows([makeRow()]);
      return;
    }
    setRows(parsed.map((item) => makeRow(item.name, item.hours)));
  }, [initialValue, isOpen, makeRow]);

  const handleUpdate = useCallback((id: number, field: 'name' | 'hours', value: string) => {
    setRows((prev) => prev.map((row) => (row.id === id ? { ...row, [field]: value } : row)));
  }, []);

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
    onApply(serializeMachineryWork(rows));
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
              Работа техники{subtitle ? ` · ${subtitle}` : ''}
            </Modal.Heading>
          </Modal.Header>

          <Modal.Body className="space-y-3">
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left">
                <thead>
                  <tr className="border-separator text-muted border-b text-xs font-medium">
                    <th className="py-2 pe-2">Техника</th>
                    <th className="w-40 px-2 py-2">Моточасы</th>
                    <th className="w-10 py-2 ps-2" />
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row) => (
                    <tr key={row.id} className="border-separator/60 border-b last:border-b-0">
                      <td className="py-2 pe-2">
                        <Input
                          aria-label="Техника"
                          fullWidth
                          placeholder="Например, трактор"
                          value={row.name}
                          onChange={(e) => handleUpdate(row.id, 'name', e.target.value)}
                        />
                      </td>
                      <td className="px-2 py-2">
                        <Input
                          aria-label="Моточасы"
                          fullWidth
                          inputMode="decimal"
                          placeholder="0"
                          value={row.hours}
                          onChange={(e) => handleUpdate(row.id, 'hours', e.target.value)}
                        />
                      </td>
                      <td className="py-2 ps-2 text-center">
                        <ButtonIcon
                          label="Удалить строку"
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
                Добавить технику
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
