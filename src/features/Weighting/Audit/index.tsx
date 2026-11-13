'use client';

import { Magnifier } from '@gravity-ui/icons';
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

import type { WeighingAuditJournalItem } from '@/types/features/weighing';

import { WeightingSectionNav } from '../WeightingSectionNav';
import { AUDIT_ACTION_LABEL, describeAudit } from '../auditFormat';
import { fetchAuditJournal } from './api';

const PAGE_SIZE = 25;

const ACTION_OPTIONS = [
  { value: 'all', label: 'Все действия' },
  { value: 'created', label: 'Создан' },
  { value: 'closed', label: 'Закрыт' },
  { value: 'flow_closed', label: 'Поточный режим' },
  { value: 'cancelled', label: 'Отменён' },
  { value: 'restored', label: 'Восстановлен' },
  { value: 'edited', label: 'Изменён' },
  { value: 'document_saved', label: 'Документ' },
] as const;

function formatDateTime(value: string): string {
  return new Date(value).toLocaleString('ru-RU');
}

export default function AuditJournal() {
  const [items, setItems] = useState<WeighingAuditJournalItem[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [page, setPage] = useState(1);

  const [action, setAction] = useState('all');
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');

  const load = useCallback(() => {
    setLoading(true);
    setError(null);
    fetchAuditJournal({
      action,
      search,
      dateFrom,
      dateTo,
      page,
      pageSize: PAGE_SIZE,
    })
      .then((response) => {
        setItems(response.items);
        setTotal(response.total);
      })
      .catch((loadError: unknown) => {
        setError(loadError instanceof Error ? loadError.message : 'Не удалось загрузить журнал аудита');
      })
      .finally(() => setLoading(false));
  }, [action, dateFrom, dateTo, page, search]);

  useEffect(() => {
    load();
  }, [load]);

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const applyFilters = () => {
    setPage(1);
    setSearch(searchInput.trim());
  };
  const resetFilters = () => {
    setAction('all');
    setSearch('');
    setSearchInput('');
    setDateFrom('');
    setDateTo('');
    setPage(1);
  };

  return (
    <main className="mx-auto flex w-full max-w-7xl flex-col gap-6 px-4 py-6 sm:px-6 sm:py-8">
      <header className="flex flex-col gap-3">
        <WeightingSectionNav />
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="text-2xl font-semibold tracking-tight">Журнал аудита</h1>
          <Chip size="sm" variant="secondary">
            {total.toLocaleString('ru-RU')} записей
          </Chip>
        </div>
        <p className="text-muted max-w-3xl text-sm">
          История действий по рейсам: создание, закрытие, отмена, правка и поточный режим.
          Для правок показывается diff «было → стало».
        </p>
      </header>

      <Card className="border border-separator">
        <Card.Content className="grid gap-3 lg:grid-cols-[190px_1fr_150px_150px_auto] lg:items-end">
          <Select
            aria-label="Действие"
            className="w-full"
            value={action}
            onChange={(next: Key | null) => {
              setAction(next ? String(next) : 'all');
              setPage(1);
            }}
          >
            <Label>Действие</Label>
            <Select.Trigger>
              <Select.Value />
              <Select.Indicator />
            </Select.Trigger>
            <Select.Popover>
              <ListBox>
                {ACTION_OPTIONS.map((option) => (
                  <ListBox.Item key={option.value} id={option.value} textValue={option.label}>
                    {option.label}
                    <ListBox.ItemIndicator />
                  </ListBox.Item>
                ))}
              </ListBox>
            </Select.Popover>
          </Select>

          <TextField className="w-full">
            <Label>Поиск</Label>
            <Input
              fullWidth
              placeholder="Номер ТС или пользователь"
              value={searchInput}
              onChange={(event) => setSearchInput(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Enter') {
                  applyFilters();
                }
              }}
            />
          </TextField>

          <TextField className="w-full">
            <Label>С даты</Label>
            <Input
              fullWidth
              type="date"
              value={dateFrom}
              onChange={(event) => {
                setDateFrom(event.target.value);
                setPage(1);
              }}
            />
          </TextField>

          <TextField className="w-full">
            <Label>По дату</Label>
            <Input
              fullWidth
              type="date"
              value={dateTo}
              onChange={(event) => {
                setDateTo(event.target.value);
                setPage(1);
              }}
            />
          </TextField>

          <div className="flex gap-2">
            <Button variant="secondary" onPress={applyFilters}>
              <Magnifier className="size-4" />
              Найти
            </Button>
            <Button variant="tertiary" onPress={resetFilters}>
              Сбросить
            </Button>
          </div>
        </Card.Content>
      </Card>

      {error ? <p className="text-danger text-sm">{error}</p> : null}

      <Card className="border border-separator">
        <Card.Content>
          {loading && items.length === 0 ? (
            <div className="flex justify-center py-16">
              <Spinner color="accent" size="lg" />
            </div>
          ) : items.length === 0 ? (
            <div className="flex flex-col items-center gap-2 py-12 text-center">
              <p className="text-sm font-medium">Записей не найдено</p>
              <p className="text-muted text-xs">Измените фильтры или период.</p>
            </div>
          ) : (
            <Table variant="primary">
              <Table.ScrollContainer>
                <Table.Content aria-label="Журнал аудита" className="min-w-[900px]">
                  <Table.Header
                    columns={[
                      { id: 'date', name: 'Дата', className: 'w-[170px]' },
                      { id: 'session', name: 'Рейс', className: 'w-[110px]' },
                      { id: 'transport', name: 'Транспорт', className: 'min-w-[150px]' },
                      { id: 'user', name: 'Пользователь', className: 'w-[150px]' },
                      { id: 'action', name: 'Действие', className: 'w-[130px]' },
                      { id: 'changes', name: 'Изменения', className: 'min-w-[260px]' },
                    ]}
                  >
                    {(column) => (
                      <Table.Column isRowHeader={column.id === 'date'}>
                        {column.name}
                      </Table.Column>
                    )}
                  </Table.Header>
                  <Table.Body>
                    {items.map((item) => (
                      <Table.Row key={item.id} id={String(item.id)}>
                        <Table.Cell>
                          <span className="text-muted text-xs">{formatDateTime(item.createdAt)}</span>
                        </Table.Cell>
                        <Table.Cell>
                          <span className="font-mono text-xs">{item.sessionId}</span>
                        </Table.Cell>
                        <Table.Cell>{item.transportNumber || '—'}</Table.Cell>
                        <Table.Cell>{item.userName || '—'}</Table.Cell>
                        <Table.Cell>{AUDIT_ACTION_LABEL[item.action] ?? item.action}</Table.Cell>
                        <Table.Cell>
                          <span className="text-xs">{describeAudit(item)}</span>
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
