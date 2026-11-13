'use client';

import { ArrowDownToLine, ArrowRotateRight, ListCheck, Magnifier } from '@gravity-ui/icons';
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

import type {
  WeighingAuditJournalItem,
  WeighingDictionaryAuditItem,
  WeighingLoginAuditItem,
  WeighingSettingsAuditItem,
} from '@/types/features/weighing';

import { downloadAuthedFile } from '@/lib/download';
import { WeightingPage } from '../WeightingPage';
import { WeightingSubNav } from '../WeightingSubNav';
import { WEIGHING_JOURNAL_TABS } from '../constants';
import { AUDIT_ACTION_LABEL, describeAudit } from '../auditFormat';
import {
  fetchAuditJournal,
  fetchDictionaryAudit,
  fetchLoginAudit,
  fetchSettingsAudit,
} from './api';

const PAGE_SIZE = 25;

const DICT_ACTION_LABEL: Record<string, string> = {
  created: 'Создан',
  updated: 'Изменён',
  deleted: 'Удалён',
  restored: 'Восстановлен',
  imported: 'Импорт',
};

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

const SETTINGS_SCOPE_LABEL: Record<string, string> = {
  app: 'Поля рейса',
  camera: 'Камера',
  license: 'Лицензия',
  station: 'Станция',
  'profile:scoreboard': 'Табло',
  'profile:speech': 'Звук и речь',
  'profile:skud': 'СКУД',
  'profile:email': 'E-mail',
  'profile:integration': 'Интеграция',
  'profile:c1': '1С',
  'profile:axle': 'Оси',
  'profile:kfkh': 'КФХ',
};

const SETTINGS_ACTION_LABEL: Record<string, string> = {
  created: 'Создано',
  updated: 'Изменено',
  deleted: 'Удалено',
  draft_saved: 'Черновик',
  applied: 'Применено',
};

const LOGIN_RESULT_LABEL: Record<string, string> = {
  success: 'Успешно',
  failed: 'Отказ',
};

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

  const [dictItems, setDictItems] = useState<WeighingDictionaryAuditItem[]>([]);
  const [dictLoading, setDictLoading] = useState(true);
  const [dictCode, setDictCode] = useState('');
  const [dictAction, setDictAction] = useState('all');

  const [settingsItems, setSettingsItems] = useState<WeighingSettingsAuditItem[]>([]);
  const [settingsLoading, setSettingsLoading] = useState(true);

  const [loginItems, setLoginItems] = useState<WeighingLoginAuditItem[]>([]);
  const [loginLoading, setLoginLoading] = useState(true);
  const [loginResult, setLoginResult] = useState('all');
  const [loginSearch, setLoginSearch] = useState('');
  const [loginSearchApplied, setLoginSearchApplied] = useState('');
  const [loginDateFrom, setLoginDateFrom] = useState('');
  const [loginDateTo, setLoginDateTo] = useState('');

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

  const loadDictionaryAudit = useCallback(() => {
    setDictLoading(true);
    fetchDictionaryAudit({ code: dictCode, action: dictAction, pageSize: 25 })
      .then((response) => setDictItems(response.items))
      .catch(() => setDictItems([]))
      .finally(() => setDictLoading(false));
  }, [dictAction, dictCode]);

  useEffect(() => {
    loadDictionaryAudit();
  }, [loadDictionaryAudit]);

  useEffect(() => {
    let cancelled = false;
    fetchSettingsAudit({ pageSize: 10 })
      .then((response) => {
        if (!cancelled) {
          setSettingsItems(response.items);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setSettingsItems([]);
        }
      })
      .finally(() => {
        if (!cancelled) {
          setSettingsLoading(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const loadLoginAudit = useCallback(() => {
    setLoginLoading(true);
    fetchLoginAudit({
      result: loginResult,
      search: loginSearchApplied,
      dateFrom: loginDateFrom,
      dateTo: loginDateTo,
      pageSize: 10,
    })
      .then((response) => setLoginItems(response.items))
      .catch(() => setLoginItems([]))
      .finally(() => setLoginLoading(false));
  }, [loginDateFrom, loginDateTo, loginResult, loginSearchApplied]);

  useEffect(() => {
    loadLoginAudit();
  }, [loadLoginAudit]);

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
    <WeightingPage
      description="История действий: рейсы, справочники, настройки и входы. Для правок и реквизитов документов показывается diff «было → стало»."
      eyebrow="Журнал"
      icon={<ListCheck className="size-5" />}
      subnav={<WeightingSubNav ariaLabel="Журналы весовой" items={WEIGHING_JOURNAL_TABS} />}
      title="Аудит"
      actions={
        <>
          <Chip size="sm" variant="secondary">
            {total.toLocaleString('ru-RU')} записей
          </Chip>
          <Button size="sm" variant="secondary" onPress={load}>
            <ArrowRotateRight className="size-4" />
            Обновить
          </Button>
          <Button
            size="sm"
            variant="secondary"
            onPress={() => {
              const query = new URLSearchParams();
              if (action !== 'all') {
                query.set('action', action);
              }
              if (search) {
                query.set('search', search);
              }
              if (dateFrom) {
                query.set('dateFrom', dateFrom);
              }
              if (dateTo) {
                query.set('dateTo', dateTo);
              }
              void downloadAuthedFile(
                `/spa/api/weighing/audit/export.csv?${query.toString()}`,
                `audit-${new Date().toISOString().slice(0, 10)}.csv`,
              );
            }}
          >
            <ArrowDownToLine className="size-4" />
            CSV
          </Button>
        </>
      }
    >

      <Card className="border-separator/60 bg-surface rounded-xl border">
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

      <Card className="border-separator/60 bg-surface rounded-xl border">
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
                <Table.Content aria-label="Журнал аудита" className="min-w-[820px]">
                  <Table.Header
                    columns={[
                      { id: 'date', name: 'Дата', className: 'w-[130px]' },
                      { id: 'session', name: 'Рейс', className: 'w-[60px]' },
                      { id: 'transport', name: 'Транспорт', className: 'min-w-[130px]' },
                      { id: 'user', name: 'Пользователь', className: 'w-[110px]' },
                      { id: 'action', name: 'Действие', className: 'w-[100px]' },
                      { id: 'changes', name: 'Изменения', className: 'min-w-[240px]' },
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
                        <Table.Cell>
                          <span className="whitespace-nowrap">
                            {item.transportNumber || '—'}
                          </span>
                        </Table.Cell>                        <Table.Cell>{item.userName || '—'}</Table.Cell>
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

      <Card className="border-separator/60 bg-surface rounded-xl border">
        <Card.Header className="flex flex-row flex-wrap items-center justify-between gap-3">
          <div>
            <Card.Title className="text-base">Изменения справочников</Card.Title>
            <Card.Description className="text-xs">
              Создание, правка, удаление и импорт записей справочников.
            </Card.Description>
          </div>
          <div className="flex flex-wrap gap-2">
            <TextField className="w-[180px]">
              <Label>Справочник</Label>
              <Input
                fullWidth
                placeholder="cargo, transport…"
                value={dictCode}
                onChange={(event) => setDictCode(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter') {
                    loadDictionaryAudit();
                  }
                }}
              />
            </TextField>
            <Select
              aria-label="Действие справочника"
              className="w-[170px]"
              value={dictAction}
              onChange={(next: Key | null) => setDictAction(next ? String(next) : 'all')}
            >
              <Label>Действие</Label>
              <Select.Trigger>
                <Select.Value />
                <Select.Indicator />
              </Select.Trigger>
              <Select.Popover>
                <ListBox>
                  {[
                    { value: 'all', label: 'Все' },
                    { value: 'created', label: 'Создан' },
                    { value: 'updated', label: 'Изменён' },
                    { value: 'deleted', label: 'Удалён' },
                    { value: 'restored', label: 'Восстановлен' },
                    { value: 'imported', label: 'Импорт' },
                  ].map((option) => (
                    <ListBox.Item key={option.value} id={option.value} textValue={option.label}>
                      {option.label}
                      <ListBox.ItemIndicator />
                    </ListBox.Item>
                  ))}
                </ListBox>
              </Select.Popover>
            </Select>
            <Button variant="secondary" onPress={loadDictionaryAudit}>
              <Magnifier className="size-4" />
              Найти
            </Button>
            <Button
              variant="tertiary"
              onPress={() => {
                const query = new URLSearchParams();
                if (dictCode) {
                  query.set('code', dictCode);
                }
                if (dictAction !== 'all') {
                  query.set('action', dictAction);
                }
                void downloadAuthedFile(
                  `/spa/api/weighing/dictionary-audit/export.csv?${query.toString()}`,
                  `dictionary-audit-${new Date().toISOString().slice(0, 10)}.csv`,
                );
              }}
            >
              <ArrowDownToLine className="size-4" />
              CSV
            </Button>
          </div>
        </Card.Header>
        <Card.Content>
          {dictLoading && dictItems.length === 0 ? (
            <div className="flex justify-center py-8">
              <Spinner color="accent" />
            </div>
          ) : dictItems.length === 0 ? (
            <p className="text-muted py-4 text-sm">Записей нет.</p>
          ) : (
            <Table variant="primary">
              <Table.ScrollContainer>
                <Table.Content aria-label="Аудит справочников" className="min-w-[720px]">
                  <Table.Header
                    columns={[
                      { id: 'date', name: 'Дата', className: 'w-[170px]' },
                      { id: 'code', name: 'Справочник', className: 'w-[160px]' },
                      { id: 'record', name: 'Запись', className: 'w-[90px]' },
                      { id: 'action', name: 'Действие', className: 'w-[140px]' },
                      { id: 'user', name: 'Пользователь', className: 'min-w-[160px]' },
                    ]}
                  >
                    {(column) => (
                      <Table.Column isRowHeader={column.id === 'date'}>
                        {column.name}
                      </Table.Column>
                    )}
                  </Table.Header>
                  <Table.Body>
                    {dictItems.map((item) => (
                      <Table.Row key={item.id} id={String(item.id)}>
                        <Table.Cell>
                          <span className="text-muted text-xs">{formatDateTime(item.createdAt)}</span>
                        </Table.Cell>
                        <Table.Cell>
                          <code className="text-xs">{item.code}</code>
                        </Table.Cell>
                        <Table.Cell>{item.recordId || '—'}</Table.Cell>
                        <Table.Cell>{DICT_ACTION_LABEL[item.action] ?? item.action}</Table.Cell>
                        <Table.Cell>{item.userName || '—'}</Table.Cell>
                      </Table.Row>
                    ))}
                  </Table.Body>
                </Table.Content>
              </Table.ScrollContainer>
            </Table>
          )}
        </Card.Content>
      </Card>

      <Card className="border-separator/60 bg-surface rounded-xl border">
        <Card.Header>
          <Card.Title className="text-base">Изменения настроек</Card.Title>
          <Card.Description className="text-xs">
            Поля рейса, профили оборудования, станции, камеры и лицензии: кто, когда и какая
            версия.
          </Card.Description>
        </Card.Header>
        <Card.Content>
          {settingsLoading && settingsItems.length === 0 ? (
            <div className="flex justify-center py-8">
              <Spinner color="accent" />
            </div>
          ) : settingsItems.length === 0 ? (
            <p className="text-muted py-4 text-sm">Изменений настроек нет.</p>
          ) : (
            <Table variant="primary">
              <Table.ScrollContainer>
                <Table.Content aria-label="Аудит настроек" className="min-w-[900px]">
                  <Table.Header
                    columns={[
                      { id: 'date', name: 'Дата', className: 'w-[170px]' },
                      { id: 'scope', name: 'Раздел', className: 'w-[140px]' },
                      { id: 'entity', name: 'Объект', className: 'w-[90px]' },
                      { id: 'action', name: 'Действие', className: 'w-[120px]' },
                      { id: 'user', name: 'Пользователь', className: 'w-[160px]' },
                      { id: 'payload', name: 'Данные', className: 'min-w-[260px]' },
                    ]}
                  >
                    {(column) => (
                      <Table.Column isRowHeader={column.id === 'date'}>
                        {column.name}
                      </Table.Column>
                    )}
                  </Table.Header>
                  <Table.Body>
                    {settingsItems.map((item) => (
                      <Table.Row key={item.id} id={String(item.id)}>
                        <Table.Cell>
                          <span className="text-muted text-xs">{formatDateTime(item.createdAt)}</span>
                        </Table.Cell>
                        <Table.Cell>
                          {SETTINGS_SCOPE_LABEL[item.scope] ?? item.scope}
                        </Table.Cell>
                        <Table.Cell>{item.entityId || '—'}</Table.Cell>
                        <Table.Cell>
                          {SETTINGS_ACTION_LABEL[item.action] ?? item.action}
                          {item.version ? (
                            <span className="text-muted ml-1 text-[11px]">v{item.version}</span>
                          ) : null}
                        </Table.Cell>
                        <Table.Cell>{item.userName || '—'}</Table.Cell>
                        <Table.Cell>
                          <code className="text-muted line-clamp-2 block text-[11px]">
                            {JSON.stringify(item.payload)}
                          </code>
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

      <Card className="border-separator/60 bg-surface rounded-xl border">
        <Card.Header className="flex flex-row flex-wrap items-center justify-between gap-3">
          <div>
            <Card.Title className="text-base">Входы в систему</Card.Title>
            <Card.Description className="text-xs">
              Успешные и неуспешные попытки авторизации: пользователь, IP и причина. Пароли и
              токены не записываются.
            </Card.Description>
          </div>
          <div className="flex flex-wrap gap-2">
            <Select
              aria-label="Результат входа"
              className="w-[150px]"
              value={loginResult}
              onChange={(next: Key | null) => setLoginResult(next ? String(next) : 'all')}
            >
              <Label>Результат</Label>
              <Select.Trigger>
                <Select.Value />
                <Select.Indicator />
              </Select.Trigger>
              <Select.Popover>
                <ListBox>
                  {[
                    { value: 'all', label: 'Все' },
                    { value: 'success', label: 'Успешно' },
                    { value: 'failed', label: 'Отказ' },
                  ].map((option) => (
                    <ListBox.Item key={option.value} id={option.value} textValue={option.label}>
                      {option.label}
                      <ListBox.ItemIndicator />
                    </ListBox.Item>
                  ))}
                </ListBox>
              </Select.Popover>
            </Select>
            <TextField className="w-[200px]">
              <Label>Поиск</Label>
              <Input
                fullWidth
                placeholder="Пользователь или IP"
                value={loginSearch}
                onChange={(event) => setLoginSearch(event.target.value)}
              />
            </TextField>
            <TextField className="w-[150px]">
              <Label>С даты</Label>
              <Input
                fullWidth
                type="date"
                value={loginDateFrom}
                onChange={(event) => setLoginDateFrom(event.target.value)}
              />
            </TextField>
            <TextField className="w-[150px]">
              <Label>По дату</Label>
              <Input
                fullWidth
                type="date"
                value={loginDateTo}
                onChange={(event) => setLoginDateTo(event.target.value)}
              />
            </TextField>
            <Button
              variant="secondary"
              onPress={() => setLoginSearchApplied(loginSearch.trim())}
            >
              <Magnifier className="size-4" />
              Найти
            </Button>
          </div>
        </Card.Header>
        <Card.Content>
          {loginLoading && loginItems.length === 0 ? (
            <div className="flex justify-center py-8">
              <Spinner color="accent" />
            </div>
          ) : loginItems.length === 0 ? (
            <p className="text-muted py-4 text-sm">Записей о входах нет.</p>
          ) : (
            <Table variant="primary">
              <Table.ScrollContainer>
                <Table.Content aria-label="Аудит входов" className="min-w-[860px]">
                  <Table.Header
                    columns={[
                      { id: 'date', name: 'Дата', className: 'w-[170px]' },
                      { id: 'user', name: 'Пользователь', className: 'min-w-[150px]' },
                      { id: 'ip', name: 'IP', className: 'w-[140px]' },
                      { id: 'result', name: 'Результат', className: 'w-[120px]' },
                      { id: 'reason', name: 'Причина', className: 'min-w-[150px]' },
                      { id: 'agent', name: 'Клиент', className: 'min-w-[200px]' },
                    ]}
                  >
                    {(column) => (
                      <Table.Column isRowHeader={column.id === 'date'}>
                        {column.name}
                      </Table.Column>
                    )}
                  </Table.Header>
                  <Table.Body>
                    {loginItems.map((item) => (
                      <Table.Row key={item.id} id={String(item.id)}>
                        <Table.Cell>
                          <span className="text-muted text-xs">{formatDateTime(item.createdAt)}</span>
                        </Table.Cell>
                        <Table.Cell>{item.username || '—'}</Table.Cell>
                        <Table.Cell>{item.ip || '—'}</Table.Cell>
                        <Table.Cell>
                          <Chip
                            color={item.result === 'success' ? 'success' : 'danger'}
                            size="sm"
                            variant="soft"
                          >
                            {LOGIN_RESULT_LABEL[item.result] ?? item.result}
                          </Chip>
                        </Table.Cell>
                        <Table.Cell>{item.reason || '—'}</Table.Cell>
                        <Table.Cell>
                          <span className="text-muted text-[11px]">{item.userAgent || '—'}</span>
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
    </WeightingPage>
  );
}
