'use client';

import { ArrowDownToLine, Eye, Magnifier, Pencil, Printer, TrashBin } from '@gravity-ui/icons';
import type { Key } from '@heroui/react';
import {
  Button,
  Card,
  Chip,
  Input,
  Label,
  ListBox,
  Modal,
  Pagination,
  Select,
  Spinner,
  Table,
  TextField,
} from '@heroui/react';
import { useCallback, useEffect, useState } from 'react';

import { toast } from '@/components/Toast';
import { useLocalStorage } from '@/hooks/useLocalStorage';
import { downloadAuthedFile } from '@/lib/download';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import {
  cancelWeighingSession,
  fetchWeighingSessionDetail,
  fetchWeighingSessions,
} from '@/redux/weighing/weighingThunk';
import type {
  WeighingAuditRecord,
  WeighingDocumentKind,
  WeighingSession,
  WeighingSessionStatus,
} from '@/types/features/weighing';

import { formatTonnes } from '../Agent/AgentLivePanel';
import { DocumentDialog, type DocumentPreviewRequest } from '../Reports/DocumentDialog';
import { ReportPreview } from '../Reports/ReportPreview';
import { buildReportUrl, sessionLabel } from '../Reports/reportsApi';
import { WeightingSectionNav } from '../WeightingSectionNav';
import { fetchWeighingPermissions } from '../permissionsApi';
import { EditSessionDialog } from './EditSessionDialog';
import { fetchWeighingSessionAudit } from './sessionApi';
import { SessionPhoto } from './SessionPhoto';

const PAGE_SIZE = 25;
const FILTERS_STORAGE_KEY = 'weighing-journal-filters';

interface SavedFilters {
  status: string;
  search: string;
  searchInput: string;
  dateFrom: string;
  dateTo: string;
}

type SessionPreview = ({ open: true } & DocumentPreviewRequest) | { open: false };

const STATUS_OPTIONS = [
  { value: 'all', label: 'Все' },
  { value: 'open', label: 'Открытые' },
  { value: 'closed', label: 'Закрытые' },
  { value: 'cancelled', label: 'Отменённые' },
] as const;

const COLUMNS = [
  { id: 'id', name: '№', className: 'w-[70px]' },
  { id: 'status', name: 'Статус', className: 'w-[120px]' },
  { id: 'transport', name: 'Транспорт', className: 'min-w-[140px]' },
  { id: 'trailer', name: 'Прицеп', className: 'min-w-[120px]' },
  { id: 'cargo', name: 'Груз', className: 'min-w-[150px]' },
  { id: 'counterparty', name: 'Контрагент', className: 'min-w-[160px]' },
  { id: 'brutto', name: 'Брутто, т', className: 'w-[120px]' },
  { id: 'tara', name: 'Тара, т', className: 'w-[110px]' },
  { id: 'netto', name: 'Нетто, т', className: 'w-[110px]' },
  { id: 'date', name: 'Дата', className: 'w-[170px]' },
  { id: 'actions', name: '', className: 'w-[90px]' },
] as const;

const STATUS_META: Record<WeighingSessionStatus, { label: string; color: 'success' | 'warning' | 'danger' }> = {
  open: { label: 'Открыт', color: 'warning' },
  closed: { label: 'Закрыт', color: 'success' },
  cancelled: { label: 'Отменён', color: 'danger' },
};

function formatDateTime(value: string | null): string {
  return value ? new Date(value).toLocaleString('ru-RU') : '—';
}

function formatWeight(value: number | null): string {
  return value === null ? '—' : formatTonnes(value);
}

export default function Journal() {
  const dispatch = useAppDispatch();
  const { items, total, loading, saving, error, detail, measurements, photos, detailLoading, detailError } =
    useAppSelector((state) => state.weighing.sessions);

  const [status, setStatus] = useState('all');
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [page, setPage] = useState(1);
  const [detailId, setDetailId] = useState<number | null>(null);
  const [exporting, setExporting] = useState(false);
  const [exportingXlsx, setExportingXlsx] = useState(false);
  const [docDialog, setDocDialog] = useState<{
    sessionId: number;
    kind: WeighingDocumentKind;
  } | null>(null);
  const [preview, setPreview] = useState<SessionPreview>({ open: false });
  const [canEdit, setCanEdit] = useState(false);
  const [editSession, setEditSession] = useState<WeighingSession | null>(null);
  const [audit, setAudit] = useState<WeighingAuditRecord[]>([]);
  const [auditLoading, setAuditLoading] = useState(false);
  const [filtersReady, setFiltersReady] = useState(false);
  const [getSavedFilters, setSavedFilters, removeSavedFilters] =
    useLocalStorage<SavedFilters>(FILTERS_STORAGE_KEY);

  const reload = useCallback(() => {
    void dispatch(
      fetchWeighingSessions({
        status,
        search,
        dateFrom,
        dateTo,
        page,
        pageSize: PAGE_SIZE,
      }),
    );
  }, [dateFrom, dateTo, dispatch, page, search, status]);

  useEffect(() => {
    reload();
  }, [reload]);

  useEffect(() => {
    let cancelled = false;
    fetchWeighingPermissions()
      .then((permissions) => {
        if (!cancelled) {
          setCanEdit(permissions.isRoot || permissions.permissions.includes('W008'));
        }
      })
      .catch(() => {
        // Без прав информация не критична: кнопка редактирования просто скрыта.
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const loadAudit = useCallback((id: number) => {
    setAuditLoading(true);
    setAudit([]);
    fetchWeighingSessionAudit(id)
      .then((items) => setAudit(items))
      .catch(() => setAudit([]))
      .finally(() => setAuditLoading(false));
  }, []);

  useEffect(() => {
    const saved = getSavedFilters();
    if (saved) {
      setStatus(saved.status);
      setSearch(saved.search);
      setSearchInput(saved.searchInput);
      setDateFrom(saved.dateFrom);
      setDateTo(saved.dateTo);
      setPage(1);
    }
    setFiltersReady(true);
  }, [getSavedFilters]);

  useEffect(() => {
    if (!filtersReady) {
      return;
    }
    setSavedFilters({ status, search, searchInput, dateFrom, dateTo });
  }, [dateFrom, dateTo, filtersReady, search, searchInput, setSavedFilters, status]);

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  const applyFilters = () => {
    setPage(1);
    setSearch(searchInput.trim());
  };

  const resetFilters = () => {
    setStatus('all');
    setSearch('');
    setSearchInput('');
    setDateFrom('');
    setDateTo('');
    setPage(1);
    removeSavedFilters();
  };

  const openDetail = (session: WeighingSession) => {
    setDetailId(session.id);
    void dispatch(fetchWeighingSessionDetail(session.id));
    loadAudit(session.id);
  };

  const handleSaved = (saved: WeighingSession) => {
    setEditSession(null);
    reload();
    setDetailId(saved.id);
    void dispatch(fetchWeighingSessionDetail(saved.id));
    loadAudit(saved.id);
  };

  const closeDetail = () => {
    setDetailId(null);
  };

  const handleCancel = async (session: WeighingSession) => {
    if (!window.confirm(`Отменить рейс №${session.id} (${session.transportNumber})?`)) {
      return;
    }

    try {
      await dispatch(cancelWeighingSession(session.id)).unwrap();
      toast.success('Рейс отменён');
      closeDetail();
      reload();
    } catch (cancelError) {
      toast.error(
        typeof cancelError === 'string' ? cancelError : 'Не удалось отменить рейс',
      );
    }
  };

  const handleExport = async () => {
    setExporting(true);
    try {
      const query = new URLSearchParams({ status });
      if (search) {
        query.set('search', search);
      }
      if (dateFrom) {
        query.set('dateFrom', dateFrom);
      }
      if (dateTo) {
        query.set('dateTo', dateTo);
      }

      await downloadAuthedFile(
        `/spa/api/weighing/sessions/export?${query.toString()}`,
        `weighing-journal-${new Date().toISOString().slice(0, 10)}.csv`,
      );
      toast.success('CSV сформирован');
    } catch (exportError) {
      toast.error(
        exportError instanceof Error ? exportError.message : 'Не удалось выгрузить журнал',
      );
    } finally {
      setExporting(false);
    }
  };

  const handleExportXlsx = async () => {
    setExportingXlsx(true);
    try {
      const query = new URLSearchParams({ status });
      if (search) {
        query.set('search', search);
      }
      if (dateFrom) {
        query.set('dateFrom', dateFrom);
      }
      if (dateTo) {
        query.set('dateTo', dateTo);
      }

      await downloadAuthedFile(
        `/spa/api/weighing/sessions/export.xlsx?${query.toString()}`,
        `weighing-journal-${new Date().toISOString().slice(0, 10)}.xlsx`,
      );
      toast.success('XLSX сформирован');
    } catch (exportError) {
      toast.error(
        exportError instanceof Error ? exportError.message : 'Не удалось выгрузить журнал',
      );
    } finally {
      setExportingXlsx(false);
    }
  };

  const openTsCard = () => {
    if (!detail) {
      return;
    }
    const session = detail;
    setPreview({
      open: true,
      title: `Карточка ТС · ${sessionLabel(session)}`,
      url: buildReportUrl('ts-card', { sessionId: session.id }),
      filename: `ts-card-${session.id}.html`,
    });
    closeDetail();
  };

  const openSessionDocument = (kind: WeighingDocumentKind) => {
    if (!detail) {
      return;
    }
    const sessionId = detail.id;
    closeDetail();
    setDocDialog({ sessionId, kind });
  };

  const openTalon = () => {
    if (!detail) {
      return;
    }
    const session = detail;
    setPreview({
      open: true,
      title: `Талон взвешивания · ${sessionLabel(session)}`,
      url: buildReportUrl('talon', { sessionId: session.id }),
      filename: `talon-${session.id}.html`,
    });
    closeDetail();
  };

  return (
    <main className="mx-auto flex w-full max-w-7xl flex-col gap-6 px-4 py-6 sm:px-6 sm:py-8">
      <header className="flex flex-col gap-3">
        <WeightingSectionNav />
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="text-2xl font-semibold tracking-tight">Журнал взвешиваний</h1>
          <Chip size="sm" variant="secondary">
            {total.toLocaleString('ru-RU')} рейсов
          </Chip>
          <Button
            isDisabled={exporting}
            size="sm"
            variant="secondary"
            onPress={() => void handleExport()}
          >
            {exporting ? <Spinner color="current" size="sm" /> : <ArrowDownToLine className="size-4" />}
            Экспорт CSV
          </Button>
          <Button
            isDisabled={exportingXlsx}
            size="sm"
            variant="secondary"
            onPress={() => void handleExportXlsx()}
          >
            {exportingXlsx ? <Spinner color="current" size="sm" /> : <ArrowDownToLine className="size-4" />}
            Экспорт XLSX
          </Button>
        </div>
        <p className="text-muted max-w-3xl text-sm">
          Все рейсы поста: открытые, закрытые и отменённые. Карточка показывает реквизиты и
          подписанные измерения.
        </p>
      </header>

      <Card className="border border-separator">
        <Card.Content className="grid gap-3 lg:grid-cols-[180px_1fr_150px_150px_auto] lg:items-end">
          <Select
            aria-label="Статус"
            className="w-full"
            value={status}
            onChange={(next: Key | null) => {
              setStatus(next ? String(next) : 'all');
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

          <TextField className="w-full">
            <Label>Поиск</Label>
            <Input
              fullWidth
              placeholder="Номер ТС или пропуска"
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
              <p className="text-sm font-medium">Рейсов не найдено</p>
              <p className="text-muted text-xs">Измените фильтры или период.</p>
            </div>
          ) : (
            <Table variant="primary">
              <Table.ScrollContainer>
                <Table.Content aria-label="Журнал взвешиваний" className="min-w-[1100px]">
                  <Table.Header columns={[...COLUMNS]}>
                    {(column) => (
                      <Table.Column
                        isRowHeader={column.id === 'id'}
                        className={column.className}
                      >
                        {column.name}
                      </Table.Column>
                    )}
                  </Table.Header>
                  <Table.Body>
                    {items.map((session, index) => {
                      const meta = STATUS_META[session.status];
                      return (
                        <Table.Row
                          key={session.id}
                          id={String(session.id)}
                          className={index === items.length - 1 ? '[&_td]:border-b-0' : ''}
                        >
                          <Table.Cell>
                            <span className="text-muted font-mono text-xs">{session.id}</span>
                          </Table.Cell>
                          <Table.Cell>
                            <Chip color={meta.color} size="sm" variant="soft">
                              {meta.label}
                            </Chip>
                          </Table.Cell>
                          <Table.Cell>
                            <span className="font-medium">{session.transportNumber}</span>
                          </Table.Cell>
                          <Table.Cell>{session.trailerNumber || '—'}</Table.Cell>
                          <Table.Cell>{session.cargoName || '—'}</Table.Cell>
                          <Table.Cell>{session.counterpartyName || '—'}</Table.Cell>
                          <Table.Cell>
                            <span className="font-mono tabular-nums">
                              {formatWeight(session.firstWeightKg)}
                            </span>
                          </Table.Cell>
                          <Table.Cell>
                            <span className="font-mono tabular-nums">
                              {formatWeight(session.secondWeightKg)}
                            </span>
                          </Table.Cell>
                          <Table.Cell>
                            <span className="font-mono font-semibold tabular-nums">
                              {formatWeight(session.netWeightKg)}
                            </span>
                          </Table.Cell>
                          <Table.Cell>
                            <span className="text-muted text-xs">
                              {formatDateTime(session.firstMeasuredAt)}
                            </span>
                          </Table.Cell>
                          <Table.Cell>
                            <div className="flex justify-end">
                              <Button
                                isIconOnly
                                aria-label="Открыть карточку"
                                size="sm"
                                variant="ghost"
                                onPress={() => openDetail(session)}
                              >
                                <Eye className="size-4" />
                              </Button>
                            </div>
                          </Table.Cell>
                        </Table.Row>
                      );
                    })}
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

      <Modal
        isOpen={detailId !== null}
        onOpenChange={(open) => {
          if (!open) {
            closeDetail();
          }
        }}
      >
        <Modal.Backdrop>
          <Modal.Container>
            <Modal.Dialog className="sm:max-w-[760px]">
              <Modal.CloseTrigger />
              <Modal.Header>
                <Modal.Heading>
                  {detail ? `Рейс №${detail.id}` : 'Карточка рейса'}
                  {detail ? (
                    <Chip
                      color={STATUS_META[detail.status].color}
                      size="sm"
                      variant="soft"
                      className="ml-2"
                    >
                      {STATUS_META[detail.status].label}
                    </Chip>
                  ) : null}
                </Modal.Heading>
              </Modal.Header>

              <Modal.Body>
                {detailLoading ? (
                  <div className="flex justify-center py-10">
                    <Spinner color="accent" />
                  </div>
                ) : detailError ? (
                  <p className="text-danger text-sm">{detailError}</p>
                ) : detail ? (
                  <div className="space-y-4">
                    <div className="grid gap-3 sm:grid-cols-2">
                      <Info label="Транспорт" value={detail.transportNumber} />
                      <Info label="Прицеп" value={detail.trailerNumber || '—'} />
                      <Info label="Водитель" value={detail.driverName || '—'} />
                      <Info label="Пропуск" value={detail.passNumber || '—'} />
                      <Info label="Груз" value={detail.cargoName || '—'} />
                      <Info label="Контрагент" value={detail.counterpartyName || '—'} />
                      <Info label="Перевозчик" value={detail.carrierName || '—'} />
                      <Info label="Склад" value={detail.storageName || '—'} />
                      <Info label="Тип операции" value={detail.operationTypeName || '—'} />
                      <Info label="Создан" value={formatDateTime(detail.createdAt)} />
                    </div>

                    <div className="grid gap-3 sm:grid-cols-3">
                      <Info label="Брутто, т" value={formatWeight(detail.firstWeightKg)} />
                      <Info label="Тара, т" value={formatWeight(detail.secondWeightKg)} />
                      <Info label="Нетто, т" value={formatWeight(detail.netWeightKg)} />
                    </div>

                    <div>
                      <p className="mb-2 text-sm font-medium">Измерения</p>
                      {measurements.length === 0 ? (
                        <p className="text-muted text-sm">
                          Подписанных измерений нет (например, тара введена вручную в поточном
                          режиме).
                        </p>
                      ) : (
                        <Table variant="primary">
                          <Table.ScrollContainer>
                            <Table.Content aria-label="Измерения рейса" className="min-w-[560px]">
                              <Table.Header
                                columns={[
                                  { id: 'kind', name: 'Вид', className: 'w-[80px]' },
                                  { id: 'weight', name: 'Вес, т', className: 'w-[110px]' },
                                  { id: 'terminal', name: 'Терминал', className: 'min-w-[160px]' },
                                  { id: 'time', name: 'Время', className: 'w-[170px]' },
                                  { id: 'checksum', name: 'Подпись', className: 'min-w-[120px]' },
                                ]}
                              >
                                {(column) => (
                                  <Table.Column isRowHeader={column.id === 'kind'}>
                                    {column.name}
                                  </Table.Column>
                                )}
                              </Table.Header>
                              <Table.Body>
                                {measurements.map((measurement) => (
                                  <Table.Row key={measurement.operationId} id={measurement.operationId}>
                                    <Table.Cell>{measurement.kind === 1 ? 'Первое' : 'Второе'}</Table.Cell>
                                    <Table.Cell>{formatTonnes(measurement.weightKg)}</Table.Cell>
                                    <Table.Cell>{measurement.terminal}</Table.Cell>
                                    <Table.Cell>{formatDateTime(measurement.measuredAt)}</Table.Cell>
                                    <Table.Cell>
                                      <code className="text-muted text-[11px]">
                                        {measurement.checksum.slice(0, 12)}…
                                      </code>
                                    </Table.Cell>
                                  </Table.Row>
                                ))}
                              </Table.Body>
                            </Table.Content>
                          </Table.ScrollContainer>
                        </Table>
                      )}
                    </div>
                    <div>
                      <p className="mb-2 text-sm font-medium">Фотографии</p>
                      {photos.length === 0 ? (
                        <p className="text-muted text-sm">Фото к рейсу не прикреплены.</p>
                      ) : (
                        <div className="grid gap-3 sm:grid-cols-2">
                          {photos.map((photo) => (
                            <SessionPhoto key={photo.id} photo={photo} />
                          ))}
                        </div>
                      )}
                    </div>

                    <div>
                      <p className="mb-2 text-sm font-medium">История изменений</p>
                      {auditLoading ? (
                        <div className="flex justify-center py-4">
                          <Spinner color="accent" size="sm" />
                        </div>
                      ) : audit.length === 0 ? (
                        <p className="text-muted text-sm">Записей истории пока нет.</p>
                      ) : (
                        <Table variant="primary">
                          <Table.ScrollContainer>
                            <Table.Content aria-label="История изменений рейса" className="min-w-[620px]">
                              <Table.Header
                                columns={[
                                  { id: 'date', name: 'Дата', className: 'w-[150px]' },
                                  { id: 'user', name: 'Пользователь', className: 'w-[140px]' },
                                  { id: 'action', name: 'Действие', className: 'w-[120px]' },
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
                                {audit.map((record) => (
                                  <Table.Row key={record.id} id={String(record.id)}>
                                    <Table.Cell>
                                      <span className="text-muted text-xs">
                                        {formatDateTime(record.createdAt)}
                                      </span>
                                    </Table.Cell>
                                    <Table.Cell>
                                      <span className="text-xs">{record.userName || '—'}</span>
                                    </Table.Cell>
                                    <Table.Cell>
                                      <span className="text-xs">
                                        {AUDIT_ACTION_LABEL[record.action] ?? record.action}
                                      </span>
                                    </Table.Cell>
                                    <Table.Cell>
                                      <span className="text-xs">{describeAudit(record)}</span>
                                    </Table.Cell>
                                  </Table.Row>
                                ))}
                              </Table.Body>
                            </Table.Content>
                          </Table.ScrollContainer>
                        </Table>
                      )}
                    </div>

                    <div>
                      <p className="mb-2 text-sm font-medium">Печатные документы</p>
                      <div className="flex flex-wrap gap-2">
                        <Button size="sm" variant="secondary" onPress={openTsCard}>
                          <Printer className="size-4" />
                          Карточка ТС
                        </Button>
                        <Button
                          size="sm"
                          variant="secondary"
                          onPress={() => openSessionDocument('ttn')}
                        >
                          <Printer className="size-4" />
                          ТТН
                        </Button>
                        <Button
                          size="sm"
                          variant="secondary"
                          onPress={() => openSessionDocument('torg12')}
                        >
                          <Printer className="size-4" />
                          ТОРГ-12
                        </Button>
                        <Button size="sm" variant="secondary" onPress={openTalon}>
                          <Printer className="size-4" />
                          Талон
                        </Button>
                        <Button
                          size="sm"
                          variant="secondary"
                          onPress={() => openSessionDocument('invoice')}
                        >
                          <Printer className="size-4" />
                          Счёт-фактура
                        </Button>
                      </div>
                    </div>
                  </div>
                ) : null}
              </Modal.Body>

              <Modal.Footer>
                {detail?.status === 'closed' && canEdit ? (
                  <Button
                    variant="secondary"
                    onPress={() => {
                      setEditSession(detail);
                      closeDetail();
                    }}
                  >
                    <Pencil className="size-4" />
                    Редактировать
                  </Button>
                ) : null}
                {detail?.status === 'open' ? (
                  <Button
                    isDisabled={saving}
                    variant="danger"
                    onPress={() => void handleCancel(detail)}
                  >
                    <TrashBin className="size-4" />
                    Отменить рейс
                  </Button>
                ) : null}
                <Button variant="secondary" onPress={closeDetail}>
                  Закрыть
                </Button>
              </Modal.Footer>
            </Modal.Dialog>
          </Modal.Container>
        </Modal.Backdrop>
      </Modal>

      <ReportPreview
        filename={preview.open ? preview.filename : ''}
        open={preview.open}
        title={preview.open ? preview.title : ''}
        url={preview.open ? preview.url : null}
        onClose={() => setPreview({ open: false })}
      />

      <DocumentDialog
        kind={docDialog?.kind ?? null}
        sessionId={docDialog?.sessionId ?? null}
        onClose={() => setDocDialog(null)}
        onPreview={(request) => setPreview({ open: true, ...request })}
      />

      <EditSessionDialog
        session={editSession}
        onClose={() => setEditSession(null)}
        onSaved={handleSaved}
      />
    </main>
  );
}

const AUDIT_ACTION_LABEL: Record<string, string> = {
  created: 'Создан',
  closed: 'Закрыт',
  flow_closed: 'Поточный режим',
  cancelled: 'Отменён',
  edited: 'Изменён',
};

const AUDIT_FIELD_LABEL: Record<string, string> = {
  transport: 'Транспорт',
  trailer: 'Прицеп',
  driver: 'Водитель',
  cargo: 'Груз',
  counterparty: 'Контрагент',
  carrier: 'Перевозчик',
  storage: 'Склад',
  operationType: 'Тип операции',
  firstWeightKg: 'Вес 1, кг',
  secondWeightKg: 'Вес 2, кг',
  firstMeasuredAt: 'Дата 1-го',
  secondMeasuredAt: 'Дата 2-го',
};

function formatAuditValue(field: string, value: unknown): string {
  if (value === null || value === undefined || value === '') {
    return '—';
  }
  if (field.endsWith('Kg') && typeof value === 'number') {
    return value.toLocaleString('ru-RU', { maximumFractionDigits: 3 });
  }
  if (field.endsWith('At') && typeof value === 'string') {
    return value.replace('T', ' ');
  }
  return String(value);
}

function describeAudit(record: WeighingAuditRecord): string {
  const changes = record.payload.changes;
  if (changes) {
    return Object.entries(changes)
      .map(([field, change]) => {
        const label = AUDIT_FIELD_LABEL[field] ?? field;
        return `${label}: ${formatAuditValue(field, change.old)} → ${formatAuditValue(
          field,
          change.new,
        )}`;
      })
      .join('; ');
  }

  const weight =
    record.payload.firstWeightKg ?? record.payload.secondWeightKg ?? record.payload.tareKg;
  if (typeof weight === 'number') {
    return `Вес: ${formatTonnes(weight)}`;
  }

  return '—';
}

function Info({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border border-separator px-3 py-2">
      <p className="text-muted text-xs">{label}</p>
      <p className="text-sm font-medium break-words">{value}</p>
    </div>
  );
}
