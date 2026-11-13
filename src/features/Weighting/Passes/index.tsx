'use client';

import { Magnifier, Plus } from '@gravity-ui/icons';
import type { Key } from '@heroui/react';
import {
  Button,
  Card,
  Chip,
  Input,
  Label,
  ListBox,
  Pagination,
  Select,
  Spinner,
  Table,
  TextField,
} from '@heroui/react';
import { useCallback, useEffect, useState } from 'react';

import { toast } from '@/components/Toast';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import {
  createWeighingPass,
  fetchWeighingPasses,
  setWeighingPassEnabled,
} from '@/redux/weighing/weighingThunk';
import type { WeighingPass } from '@/types/features/weighing';

import { WeightingSectionNav } from '../WeightingSectionNav';
import { useDictionaryOptions } from '../Operator/useDictionaryOptions';

const PAGE_SIZE = 25;

const STATUS_OPTIONS = [
  { value: 'active', label: 'Активные' },
  { value: 'all', label: 'Все' },
] as const;

const EMPTY_FORM = {
  number: '',
  transportNumber: '',
  trailerNumber: '',
  driverName: '',
  cargoId: 'none',
  counterpartyId: 'none',
  carrierId: 'none',
  passTypeId: '1',
  validUntil: '',
};

const COLUMNS = [
  { id: 'number', name: 'Пропуск', className: 'min-w-[130px]' },
  { id: 'transport', name: 'Транспорт', className: 'min-w-[140px]' },
  { id: 'trailer', name: 'Прицеп', className: 'min-w-[120px]' },
  { id: 'driver', name: 'Водитель', className: 'min-w-[170px]' },
  { id: 'cargo', name: 'Груз', className: 'min-w-[150px]' },
  { id: 'counterparty', name: 'Контрагент', className: 'min-w-[160px]' },
  { id: 'type', name: 'Тип', className: 'w-[140px]' },
  { id: 'state', name: 'Статус', className: 'w-[150px]' },
  { id: 'valid', name: 'Действует до', className: 'w-[130px]' },
  { id: 'actions', name: '', className: 'w-[120px]' },
] as const;

function optionalId(value: string): number | null {
  const id = Number(value);
  return Number.isFinite(id) && id > 0 ? id : null;
}

function formatDate(value: string | null): string {
  return value ? new Date(value).toLocaleDateString('ru-RU') : '—';
}

function DictionarySelect({
  label,
  value,
  options,
  loading,
  onChange,
}: {
  label: string;
  value: string;
  options: { value: string; label: string }[];
  loading: boolean;
  onChange: (value: string) => void;
}) {
  return (
    <Select
      aria-label={label}
      className="w-full"
      value={value}
      onChange={(next: Key | null) => onChange(next ? String(next) : 'none')}
    >
      <Label>{label}</Label>
      <Select.Trigger>
        <Select.Value />
        <Select.Indicator />
      </Select.Trigger>
      <Select.Popover>
        <ListBox>
          <ListBox.Item id="none" textValue="Не выбрано">
            Не выбрано
            <ListBox.ItemIndicator />
          </ListBox.Item>
          {options.map((option) => (
            <ListBox.Item key={option.value} id={option.value} textValue={option.label}>
              {option.label}
              <ListBox.ItemIndicator />
            </ListBox.Item>
          ))}
        </ListBox>
      </Select.Popover>
      {loading ? <p className="text-muted mt-1 text-xs">Загрузка…</p> : null}
    </Select>
  );
}

export default function PassesJournal() {
  const dispatch = useAppDispatch();
  const { items, total, loading, saving, error } = useAppSelector(
    (state) => state.weighing.passes,
  );

  const cargo = useDictionaryOptions('cargo');
  const counterparty = useDictionaryOptions('counterparty');
  const carrier = useDictionaryOptions('carrier');
  const passType = useDictionaryOptions('passType');

  const [status, setStatus] = useState('active');
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [form, setForm] = useState(EMPTY_FORM);

  const reload = useCallback(() => {
    void dispatch(
      fetchWeighingPasses({
        status,
        search,
        page,
        pageSize: PAGE_SIZE,
      }),
    );
  }, [dispatch, page, search, status]);

  useEffect(() => {
    reload();
  }, [reload]);

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  const applySearch = () => {
    setPage(1);
    setSearch(searchInput.trim());
  };

  const resetSearch = () => {
    setSearchInput('');
    setSearch('');
    setPage(1);
  };

  const handleCreate = async () => {
    if (!form.number.trim() || !form.transportNumber.trim()) {
      toast.error('Укажите номер пропуска и номер ТС');
      return;
    }

    try {
      const pass = await dispatch(
        createWeighingPass({
          number: form.number.trim(),
          transportNumber: form.transportNumber.trim(),
          trailerNumber: form.trailerNumber.trim(),
          driverName: form.driverName.trim(),
          cargoId: optionalId(form.cargoId),
          counterpartyId: optionalId(form.counterpartyId),
          carrierId: optionalId(form.carrierId),
          passTypeId: Number(form.passTypeId),
          validUntil: form.validUntil ? new Date(form.validUntil).toISOString() : null,
        }),
      ).unwrap();

      toast.success(`Пропуск ${pass.number} создан`);
      setForm(EMPTY_FORM);
      reload();
    } catch (createError) {
      toast.error(
        typeof createError === 'string' ? createError : 'Не удалось создать пропуск',
      );
    }
  };

  const togglePass = async (pass: WeighingPass) => {
    try {
      await dispatch(
        setWeighingPassEnabled({ id: pass.id, enabled: !pass.passEnabled }),
      ).unwrap();
      toast.success(pass.passEnabled ? 'Пропуск отключён' : 'Пропуск включён');
      reload();
    } catch (toggleError) {
      toast.error(
        typeof toggleError === 'string' ? toggleError : 'Не удалось изменить пропуск',
      );
    }
  };

  return (
    <main className="mx-auto flex w-full max-w-7xl flex-col gap-6 px-4 py-6 sm:px-6 sm:py-8">
      <header className="flex flex-col gap-3">
        <WeightingSectionNav />
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="text-2xl font-semibold tracking-tight">Пропуска</h1>
          <Chip size="sm" variant="secondary">
            {total.toLocaleString('ru-RU')} записей
          </Chip>
        </div>
        <p className="text-muted max-w-3xl text-sm">
          Реестр пропусков поста: постоянные, временные и разовые. Разовый пропуск закрывается
          автоматически после завершения рейса.
        </p>
      </header>

      <Card className="border border-separator">
        <Card.Header>
          <Card.Title className="text-base">Новый пропуск</Card.Title>
        </Card.Header>
        <Card.Content className="grid gap-3 lg:grid-cols-3">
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
          <TextField className="w-full">
            <Label>Прицеп</Label>
            <Input
              fullWidth
              placeholder="ЕА1234-77"
              value={form.trailerNumber}
              onChange={(event) =>
                setForm((prev) => ({ ...prev, trailerNumber: event.target.value }))
              }
            />
          </TextField>
          <TextField className="w-full">
            <Label>Водитель</Label>
            <Input
              fullWidth
              placeholder="Иванов Иван Иванович"
              value={form.driverName}
              onChange={(event) =>
                setForm((prev) => ({ ...prev, driverName: event.target.value }))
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
            <Label>Тип пропуска</Label>
            <Select.Trigger>
              <Select.Value />
              <Select.Indicator />
            </Select.Trigger>
            <Select.Popover>
              <ListBox>
                {(passType.options.length > 0
                  ? passType.options
                  : [
                    { value: '1', label: 'Постоянный' },
                    { value: '2', label: 'Временный' },
                    { value: '3', label: 'Разовый' },
                  ]
                ).map((option) => (
                  <ListBox.Item key={option.value} id={option.value} textValue={option.label}>
                    {option.label}
                    <ListBox.ItemIndicator />
                  </ListBox.Item>
                ))}
              </ListBox>
            </Select.Popover>
          </Select>
          <TextField className="w-full">
            <Label>Действует до</Label>
            <Input
              fullWidth
              type="date"
              value={form.validUntil}
              onChange={(event) =>
                setForm((prev) => ({ ...prev, validUntil: event.target.value }))
              }
            />
          </TextField>
          <DictionarySelect
            label="Груз"
            loading={cargo.loading}
            options={cargo.options}
            value={form.cargoId}
            onChange={(value) => setForm((prev) => ({ ...prev, cargoId: value }))}
          />
          <DictionarySelect
            label="Контрагент"
            loading={counterparty.loading}
            options={counterparty.options}
            value={form.counterpartyId}
            onChange={(value) => setForm((prev) => ({ ...prev, counterpartyId: value }))}
          />
          <DictionarySelect
            label="Перевозчик"
            loading={carrier.loading}
            options={carrier.options}
            value={form.carrierId}
            onChange={(value) => setForm((prev) => ({ ...prev, carrierId: value }))}
          />
        </Card.Content>
        <Card.Footer className="flex justify-end">
          <Button isDisabled={saving} variant="primary" onPress={() => void handleCreate()}>
            {saving ? <Spinner color="current" size="sm" /> : <Plus className="size-4" />}
            Создать пропуск
          </Button>
        </Card.Footer>
      </Card>

      <Card className="border border-separator">
        <Card.Content className="space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
              <Select
                aria-label="Статус"
                className="w-full sm:w-[180px]"
                value={status}
                onChange={(next: Key | null) => {
                  setStatus(next ? String(next) : 'active');
                  setPage(1);
                }}
              >
                <Label>Статус</Label>
                <Select.Trigger>
                  <Select.Value />
                  <Select.Indicator />
                </Select.Trigger>
                <Select.Popover>
                  <ListBox>
                    {STATUS_OPTIONS.map((option) => (
                      <ListBox.Item key={option.value} id={option.value} textValue={option.label}>
                        {option.label}
                        <ListBox.ItemIndicator />
                      </ListBox.Item>
                    ))}
                  </ListBox>
                </Select.Popover>
              </Select>
              <TextField className="w-full sm:w-[280px]">
                <Label>Поиск</Label>
                <Input
                  fullWidth
                  placeholder="Номер пропуска или ТС"
                  value={searchInput}
                  onChange={(event) => setSearchInput(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter') {
                      applySearch();
                    }
                  }}
                />
              </TextField>
              <div className="flex gap-2">
                <Button variant="secondary" onPress={applySearch}>
                  <Magnifier className="size-4" />
                  Найти
                </Button>
                <Button variant="tertiary" onPress={resetSearch}>
                  Сбросить
                </Button>
              </div>
            </div>
            <Button variant="secondary" onPress={reload}>
              Обновить
            </Button>
          </div>

          {error ? <p className="text-danger text-sm">{error}</p> : null}

          {loading && items.length === 0 ? (
            <div className="flex justify-center py-12">
              <Spinner color="accent" size="lg" />
            </div>
          ) : items.length === 0 ? (
            <p className="text-muted py-8 text-center text-sm">Пропусков не найдено.</p>
          ) : (
            <Table variant="primary">
              <Table.ScrollContainer>
                <Table.Content aria-label="Пропуска" className="min-w-[1200px]">
                  <Table.Header columns={[...COLUMNS]}>
                    {(column) => (
                      <Table.Column
                        isRowHeader={column.id === 'number'}
                        className={column.className}
                      >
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
                        <Table.Cell>{pass.trailerNumber || '—'}</Table.Cell>
                        <Table.Cell>{pass.driverName || '—'}</Table.Cell>
                        <Table.Cell>{pass.cargoName || '—'}</Table.Cell>
                        <Table.Cell>{pass.counterpartyName || '—'}</Table.Cell>
                        <Table.Cell>{pass.passTypeName}</Table.Cell>
                        <Table.Cell>
                          <div className="flex flex-col gap-1">
                            <Chip
                              color={pass.passEnabled ? 'success' : 'default'}
                              size="sm"
                              variant="soft"
                            >
                              {pass.passEnabled ? 'Активен' : 'Отключён'}
                            </Chip>
                            <span className="text-muted text-[11px]">{pass.stateName}</span>
                          </div>
                        </Table.Cell>
                        <Table.Cell>{formatDate(pass.validUntil)}</Table.Cell>
                        <Table.Cell>
                          <div className="flex justify-end">
                            <Button
                              isDisabled={saving}
                              size="sm"
                              variant={pass.passEnabled ? 'tertiary' : 'secondary'}
                              onPress={() => void togglePass(pass)}
                            >
                              {pass.passEnabled ? 'Отключить' : 'Включить'}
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

      {totalPages > 1 ? (
        <Pagination className="w-full">
          <Pagination.Summary>
            Страница {page} из {totalPages}
          </Pagination.Summary>
          <Pagination.Content>
            <Pagination.Item>
              <Pagination.Previous
                isDisabled={page === 1 || loading}
                onPress={() => setPage((prev) => Math.max(1, prev - 1))}
              >
                <Pagination.PreviousIcon />
                <span>Назад</span>
              </Pagination.Previous>
            </Pagination.Item>
            <Pagination.Item>
              <Pagination.Next
                isDisabled={page === totalPages || loading}
                onPress={() => setPage((prev) => Math.min(totalPages, prev + 1))}
              >
                <span>Вперёд</span>
                <Pagination.NextIcon />
              </Pagination.Next>
            </Pagination.Item>
          </Pagination.Content>
        </Pagination>
      ) : null}
    </main>
  );
}
