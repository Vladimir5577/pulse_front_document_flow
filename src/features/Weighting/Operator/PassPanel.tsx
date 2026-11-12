'use client';

import { Plus } from '@gravity-ui/icons';
import type { Key } from '@heroui/react';
import {
  Button,
  Card,
  Chip,
  Input,
  Label,
  ListBox,
  Select,
  Spinner,
  Table,
  TextField,
} from '@heroui/react';
import { useEffect, useState } from 'react';

import { toast } from '@/components/Toast';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { createWeighingPass, fetchWeighingPasses } from '@/redux/weighing/weighingThunk';
import type { WeighingPass } from '@/types/features/weighing';

const PASS_TYPES = [
  { value: '1', label: 'Постоянный' },
  { value: '2', label: 'Временный' },
  { value: '3', label: 'Разовый' },
] as const;

const EMPTY_PASS = {
  number: '',
  transportNumber: '',
  passTypeId: '1',
};

interface PassPanelProps {
  selectedPassId: number | null;
  refreshKey: number;
  onSelect: (pass: WeighingPass) => void;
  onClear: () => void;
}

export function PassPanel({ selectedPassId, refreshKey, onSelect, onClear }: PassPanelProps) {
  const dispatch = useAppDispatch();
  const { items, loading, saving, error, total } = useAppSelector((state) => state.weighing.passes);
  const [form, setForm] = useState(EMPTY_PASS);

  useEffect(() => {
    void dispatch(fetchWeighingPasses({ status: 'active', page: 1, pageSize: 50 }));
  }, [dispatch, refreshKey]);

  const handleCreate = async () => {
    if (!form.number.trim()) {
      toast.error('Укажите номер пропуска');
      return;
    }
    if (!form.transportNumber.trim()) {
      toast.error('Укажите номер транспортного средства');
      return;
    }

    try {
      const pass = await dispatch(
        createWeighingPass({
          number: form.number.trim(),
          transportNumber: form.transportNumber.trim(),
          trailerNumber: '',
          driverName: '',
          cargoId: null,
          counterpartyId: null,
          carrierId: null,
          passTypeId: Number(form.passTypeId),
        }),
      ).unwrap();

      toast.success(`Пропуск ${pass.number} создан`);
      setForm(EMPTY_PASS);
    } catch (createError) {
      toast.error(
        typeof createError === 'string' ? createError : 'Не удалось создать пропуск',
      );
    }
  };

  return (
    <Card className="border border-separator">
      <Card.Header className="flex flex-row flex-wrap items-start justify-between gap-3">
        <div>
          <Card.Title className="text-base">Пропуска</Card.Title>
          <Card.Description className="text-xs">
            Активные пропуска поста. Выберите пропуск, чтобы заполнить рейс.
          </Card.Description>
        </div>
        <div className="flex items-center gap-2">
          <Chip size="sm" variant="secondary">
            {total}
          </Chip>
          {selectedPassId ? (
            <Button size="sm" variant="tertiary" onPress={onClear}>
              Сбросить выбор
            </Button>
          ) : null}
        </div>
      </Card.Header>

      <Card.Content className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-[1fr_1fr_180px_auto] sm:items-end">
          <TextField className="w-full">
            <Label>Номер пропуска</Label>
            <Input
              fullWidth
              placeholder="П-001"
              value={form.number}
              onChange={(event) => setForm((prev) => ({ ...prev, number: event.target.value }))}
            />
          </TextField>
          <TextField className="w-full">
            <Label>Номер ТС</Label>
            <Input
              fullWidth
              placeholder="А123ВС77"
              value={form.transportNumber}
              onChange={(event) =>
                setForm((prev) => ({ ...prev, transportNumber: event.target.value }))
              }
            />
          </TextField>
          <Select
            aria-label="Тип пропуска"
            className="w-full"
            value={form.passTypeId}
            onChange={(next: Key | null) =>
              setForm((prev) => ({ ...prev, passTypeId: next ? String(next) : '1' }))
            }
          >
            <Label>Тип</Label>
            <Select.Trigger>
              <Select.Value />
              <Select.Indicator />
            </Select.Trigger>
            <Select.Popover>
              <ListBox>
                {PASS_TYPES.map((type) => (
                  <ListBox.Item key={type.value} id={type.value} textValue={type.label}>
                    {type.label}
                    <ListBox.ItemIndicator />
                  </ListBox.Item>
                ))}
              </ListBox>
            </Select.Popover>
          </Select>
          <Button isDisabled={saving} variant="secondary" onPress={() => void handleCreate()}>
            {saving ? <Spinner color="current" size="sm" /> : <Plus className="size-4" />}
            Создать
          </Button>
        </div>

        {error ? <p className="text-danger text-sm">{error}</p> : null}

        {loading && items.length === 0 ? (
          <div className="flex justify-center py-6">
            <Spinner color="accent" />
          </div>
        ) : items.length === 0 ? (
          <p className="text-muted text-sm">Активных пропусков нет.</p>
        ) : (
          <Table variant="primary">
            <Table.ScrollContainer>
              <Table.Content aria-label="Активные пропуска" className="min-w-[640px]">
                <Table.Header
                  columns={[
                    { id: 'number', name: 'Пропуск', className: 'min-w-[140px]' },
                    { id: 'transport', name: 'Транспорт', className: 'min-w-[160px]' },
                    { id: 'type', name: 'Тип', className: 'w-[160px]' },
                    { id: 'action', name: '', className: 'w-[130px]' },
                  ]}
                >
                  {(column) => (
                    <Table.Column isRowHeader={column.id === 'number'} className={column.className}>
                      {column.name}
                    </Table.Column>
                  )}
                </Table.Header>
                <Table.Body>
                  {items.map((pass, index) => (
                    <Table.Row
                      key={pass.id}
                      id={String(pass.id)}
                      className={index === items.length - 1 ? '[&_td]:border-b-0' : ''}
                    >
                      <Table.Cell>
                        <span className="font-medium">{pass.number}</span>
                      </Table.Cell>
                      <Table.Cell>{pass.transportNumber}</Table.Cell>
                      <Table.Cell>{pass.passTypeName}</Table.Cell>
                      <Table.Cell>
                        <div className="flex justify-end">
                          <Button
                            isDisabled={selectedPassId === pass.id}
                            size="sm"
                            variant={selectedPassId === pass.id ? 'tertiary' : 'secondary'}
                            onPress={() => onSelect(pass)}
                          >
                            {selectedPassId === pass.id ? 'Выбран' : 'Выбрать'}
                          </Button>
                        </div>
                      </Table.Cell>
                    </Table.Row>
                  ))}
                </Table.Body>
              </Table.Content>
            </Table.ScrollContainer>
          </Table>
        )}
      </Card.Content>
    </Card>
  );
}
