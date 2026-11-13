'use client';

import { Plus } from '@gravity-ui/icons';
import type { Key } from '@heroui/react';
import {
  Button,
  Chip,
  Input,
  Label,
  ListBox,
  Select,
  Spinner,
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
    <section className="border-separator/60 bg-surface flex min-w-0 flex-col overflow-hidden rounded-xl border">
      <div className="border-separator/50 flex flex-wrap items-start justify-between gap-2 border-b px-4 py-3">
        <div>
          <h2 className="flex items-center gap-2 text-sm font-semibold">
            Пропуска
            <Chip size="sm" variant="secondary">
              {total}
            </Chip>
          </h2>
          <p className="text-muted mt-0.5 text-xs">
            Выберите активный пропуск — реквизиты рейса заполнятся сами.
          </p>
        </div>
        {selectedPassId ? (
          <Button size="sm" variant="tertiary" onPress={onClear}>
            Сбросить
          </Button>
        ) : null}
      </div>

      <div className="border-separator/40 grid gap-2 border-b p-3 sm:grid-cols-[1fr_1fr_140px_auto] sm:items-end">
        <TextField className="w-full">
          <Label className="text-[11px]">Номер пропуска</Label>
          <Input
            fullWidth
            placeholder="П-001"
            value={form.number}
            onChange={(event) => setForm((prev) => ({ ...prev, number: event.target.value }))}
          />
        </TextField>
        <TextField className="w-full">
          <Label className="text-[11px]">Номер ТС</Label>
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
          <Label className="text-[11px]">Тип</Label>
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
        <Button isDisabled={saving} size="sm" variant="secondary" onPress={() => void handleCreate()}>
          {saving ? <Spinner color="current" size="sm" /> : <Plus className="size-4" />}
          Создать
        </Button>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto p-1.5">
        {error ? <p className="text-danger px-2 py-1 text-xs">{error}</p> : null}

        {loading && items.length === 0 ? (
          <div className="flex justify-center py-6">
            <Spinner color="accent" />
          </div>
        ) : items.length === 0 ? (
          <div className="flex flex-col items-center gap-1 px-3 py-8 text-center">
            <p className="text-sm font-medium">Активных пропусков нет</p>
            <p className="text-muted text-xs">Создайте пропуск — он появится в списке.</p>
          </div>
        ) : (
          <ul className="space-y-0.5">
            {items.map((pass) => {
              const selected = selectedPassId === pass.id;
              return (
                <li key={pass.id}>
                  <button
                    className={`group flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left transition-colors ${
                      selected ? 'bg-accent/10 ring-accent/20 ring-1' : 'hover:bg-default/50'
                    }`}
                    type="button"
                    onClick={() => onSelect(pass)}
                  >
                    <span className="bg-default/60 grid size-8 shrink-0 place-items-center rounded-lg font-mono text-[11px] font-semibold">
                      {pass.passTypeName?.slice(0, 1) || 'П'}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium">{pass.number}</span>
                      <span className="text-muted block truncate text-[11px]">
                        {pass.transportNumber}
                        {pass.driverName ? ` · ${pass.driverName}` : ''}
                      </span>
                    </span>
                    <Chip
                      color={selected ? 'accent' : 'default'}
                      size="sm"
                      variant={selected ? 'soft' : 'secondary'}
                    >
                      {selected ? 'Выбран' : pass.passTypeName || 'Пропуск'}
                    </Chip>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </section>
  );
}
