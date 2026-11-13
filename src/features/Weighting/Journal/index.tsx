'use client';

import {
  ArrowDownToLine,
  ArrowRotateRight,
  Eye,
  Funnel,
  FunnelXmark,
  ListCheck,
  Magnifier,
  Pencil,
  Printer,
  TrashBin,
} from '@gravity-ui/icons';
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
import { Segment } from '@heroui-pro/react';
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
  WeighingFilterPreset,
  WeighingSession,
  WeighingSessionStatus,
} from '@/types/features/weighing';

import { formatTonnes } from '../Agent/AgentLivePanel';
import { useDictionaryOptions } from '../Operator/useDictionaryOptions';
import { DocumentDialog, type DocumentPreviewRequest } from '../Reports/DocumentDialog';
import { ReportPreview } from '../Reports/ReportPreview';
import { buildReportUrl, sessionLabel } from '../Reports/reportsApi';
import { WeightingPage } from '../WeightingPage';
import { WeightingSubNav } from '../WeightingSubNav';
import { WEIGHING_JOURNAL_TABS } from '../constants';
import { AUDIT_ACTION_LABEL, describeAudit } from '../auditFormat';
import { fetchWeighingPermissions } from '../permissionsApi';
import { EditSessionDialog } from './EditSessionDialog';
import {
  bulkSessionAction,
  fetchJournalPreferences,
  fetchWeighingSessionAudit,
  restoreWeighingSession,
  saveJournalPreferences,
} from './sessionApi';
import { SessionPhoto } from './SessionPhoto';

const PAGE_SIZE = 25;
const FILTERS_STORAGE_KEY = 'weighing-journal-filters';
const COLUMNS_STORAGE_KEY = 'weighing-journal-columns-v2';

const QUICK_RANGES = [
  { id: 'today', label: 'Сегодня' },
  { id: 'yesterday', label: 'Вчера' },
  { id: 'week', label: 'Неделя' },
  { id: 'month', label: 'Месяц' },
] as const;

function localDate(value: Date): string {
  const month = String(value.getMonth() + 1).padStart(2, '0');
  const day = String(value.getDate()).padStart(2, '0');
  return `${value.getFullYear()}-${month}-${day}`;
}

function quickRange(id: (typeof QUICK_RANGES)[number]['id']): { from: string; to: string } {
  const today = new Date();
  const end = new Date(today.getFullYear(), today.getMonth(), today.getDate());

  switch (id) {
    case 'yesterday': {
      const start = new Date(end);
      start.setDate(start.getDate() - 1);
      return { from: localDate(start), to: localDate(start) };
    }
    case 'week': {
      const start = new Date(end);
      const weekday = (start.getDay() + 6) % 7;
      start.setDate(start.getDate() - weekday);
      return { from: localDate(start), to: localDate(end) };
    }
    case 'month': {
      const start = new Date(end.getFullYear(), end.getMonth(), 1);
      return { from: localDate(start), to: localDate(end) };
    }
    default:
      return { from: localDate(end), to: localDate(end) };
  }
}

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
  const [sortBy, setSortBy] = useState('created');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');
  const [operationTypeId, setOperationTypeId] = useState('0');
  const [cargoId, setCargoId] = useState('0');
  const [driverId, setDriverId] = useState('0');
  const [counterpartyId, setCounterpartyId] = useState('0');
  const [carrierId, setCarrierId] = useState('0');
  const [presets, setPresets] = useState<WeighingFilterPreset[]>([]);
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [bulkPending, setBulkPending] = useState(false);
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
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [columnsOpen, setColumnsOpen] = useState(false);
  const [visibleColumns, setVisibleColumns] = useState<string[]>(() => [
    'status',
    'transport',
    'cargo',
    'counterparty',
    'netto',
    'date',
    'actions',
  ]);
  const [getSavedFilters, setSavedFilters, removeSavedFilters] =
    useLocalStorage<SavedFilters>(FILTERS_STORAGE_KEY);

  const cargo = useDictionaryOptions('cargo');
  const operationType = useDictionaryOptions('operationType');
  const driver = useDictionaryOptions('driver');
  const counterparty = useDictionaryOptions('counterparty');
  const carrier = useDictionaryOptions('carrier');

  const reload = useCallback(() => {
    void dispatch(
      fetchWeighingSessions({
        status,
        search,
        dateFrom,
        dateTo,
        sort: sortBy,
        dir: sortDir,
        operationTypeId: operationTypeId === '0' ? undefined : operationTypeId,
        cargoId: cargoId === '0' ? undefined : cargoId,
        driverId: driverId === '0' ? undefined : driverId,
        counterpartyId: counterpartyId === '0' ? undefined : counterpartyId,
        carrierId: carrierId === '0' ? undefined : carrierId,
        page,
        pageSize: PAGE_SIZE,
      }),
    );
  }, [
    cargoId,
    carrierId,
    counterpartyId,
    dateFrom,
    dateTo,
    dispatch,
    driverId,
    operationTypeId,
    page,
    search,
    sortBy,
    sortDir,
    status,
  ]);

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

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(COLUMNS_STORAGE_KEY);
      if (!raw) {
        return;
      }
      const parsed = JSON.parse(raw) as unknown;
      if (Array.isArray(parsed) && parsed.every((item) => typeof item === 'string')) {
        setVisibleColumns(parsed.filter((item) => COLUMNS.some((column) => column.id === item)));
      }
    } catch {
      // Повреждённые настройки колонок игнорируем.
    }
  }, []);

  useEffect(() => {
    window.localStorage.setItem(COLUMNS_STORAGE_KEY, JSON.stringify(visibleColumns));
  }, [visibleColumns]);

  useEffect(() => {
    let cancelled = false;

    fetchJournalPreferences()
      .then((preferences) => {
        if (cancelled) {
          return;
        }
        const filters = preferences.filters;
        if (typeof filters.status === 'string') {
          setStatus(filters.status);
        }
        if (typeof filters.operationTypeId === 'string') {
          setOperationTypeId(filters.operationTypeId);
        }
        if (typeof filters.cargoId === 'string') {
          setCargoId(filters.cargoId);
        }
        if (typeof filters.driverId === 'string') {
          setDriverId(filters.driverId);
        }
        if (typeof filters.counterpartyId === 'string') {
          setCounterpartyId(filters.counterpartyId);
        }
        if (typeof filters.carrierId === 'string') {
          setCarrierId(filters.carrierId);
        }
        if (typeof filters.search === 'string') {
          setSearch(filters.search);
          setSearchInput(filters.search);
        }
        if (typeof filters.dateFrom === 'string') {
          setDateFrom(filters.dateFrom);
        }
        if (typeof filters.dateTo === 'string') {
          setDateTo(filters.dateTo);
        }
        if (Array.isArray(preferences.columns) && preferences.columns.length > 0) {
          const valid = preferences.columns.filter((id) =>
            COLUMNS.some((column) => column.id === id),
          );
          if (valid.length > 0) {
            setVisibleColumns(valid);
          }
        }
        if (Array.isArray(preferences.presets)) {
          setPresets(preferences.presets);
        }
      })
      .catch(() => {
        // Без серверных настроек работают локальные фильтры и колонки.
      });

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!filtersReady) {
      return;
    }
    const timer = window.setTimeout(() => {
      void saveJournalPreferences({
        filters: {
          status,
          search: searchInput,
          dateFrom,
          dateTo,
          operationTypeId,
          cargoId,
          driverId,
          counterpartyId,
          carrierId,
        },
        columns: visibleColumns,
        presets,
      }).catch(() => {
        // Настройки сохранятся при следующем изменении.
      });
    }, 600);

    return () => window.clearTimeout(timer);
  }, [
    cargoId,
    carrierId,
    counterpartyId,
    dateFrom,
    dateTo,
    driverId,
    filtersReady,
    operationTypeId,
    presets,
    searchInput,
    status,
    visibleColumns,
  ]);

  useEffect(() => {
    setSelectedIds((previous) => previous.filter((id) => items.some((item) => item.id === id)));
  }, [items]);

  const isColumnVisible = (id: string) => id === 'actions' || visibleColumns.includes(id);
  const activeColumns = COLUMNS.filter((column) => isColumnVisible(column.id));
  const tableColumns = [{ id: 'select', name: '', className: 'w-[40px]' }, ...activeColumns];
  const allSelected =
    items.length > 0 && items.every((item) => selectedIds.includes(item.id));

  const toggleSelect = (id: number) => {
    setSelectedIds((previous) =>
      previous.includes(id) ? previous.filter((item) => item !== id) : [...previous, id],
    );
  };

  const toggleSelectAll = () => {
    setSelectedIds(allSelected ? [] : items.map((item) => item.id));
  };

  const handleBulk = async (action: 'cancel' | 'restore') => {
    if (selectedIds.length === 0) {
      return;
    }
    const label = action === 'cancel' ? 'отменить' : 'восстановить';
    if (!window.confirm(`Вы уверены, что хотите ${label} выбранные рейсы (${selectedIds.length})?`)) {
      return;
    }

    setBulkPending(true);
    try {
      const result = await bulkSessionAction(action, selectedIds);
      if (result.updated > 0) {
        toast.success(`Обновлено рейсов: ${result.updated}`);
      }
      if (result.failed.length > 0) {
        toast.error(`Не удалось обработать: ${result.failed.length}. ${result.failed[0].message}`);
      }
      setSelectedIds([]);
      reload();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Массовая операция не выполнена');
    } finally {
      setBulkPending(false);
    }
  };

  const toggleColumn = (id: string) => {
    if (id === 'actions') {
      return;
    }
    setVisibleColumns((previous) =>
      previous.includes(id)
        ? previous.filter((item) => item !== id)
        : [...previous, id],
    );
  };

  const applyQuickRange = (id: (typeof QUICK_RANGES)[number]['id']) => {
    const range = quickRange(id);
    setDateFrom(range.from);
    setDateTo(range.to);
    setPage(1);
  };

  const savePreset = () => {
    const name = window.prompt('Название фильтра');
    if (!name?.trim()) {
      return;
    }
    const preset: WeighingFilterPreset = {
      name: name.trim(),
      filters: {
        status,
        search: searchInput,
        dateFrom,
        dateTo,
        operationTypeId,
        cargoId,
        driverId,
        counterpartyId,
        carrierId,
        sortBy,
        sortDir,
      },
    };
    setPresets((previous) => [...previous.filter((item) => item.name !== preset.name), preset]);
    toast.success('Фильтр сохранён');
  };

  const applyPreset = (name: string) => {
    const preset = presets.find((item) => item.name === name);
    if (!preset) {
      return;
    }
    const filters = preset.filters;
    for (const [key, value] of Object.entries(filters)) {
      if (typeof value !== 'string') {
        continue;
      }
      switch (key) {
        case 'status':
          setStatus(value);
          break;
        case 'search':
          setSearchInput(value);
          setSearch(value);
          break;
        case 'dateFrom':
          setDateFrom(value);
          break;
        case 'dateTo':
          setDateTo(value);
          break;
        case 'operationTypeId':
          setOperationTypeId(value);
          break;
        case 'cargoId':
          setCargoId(value);
          break;
        case 'driverId':
          setDriverId(value);
          break;
        case 'counterpartyId':
          setCounterpartyId(value);
          break;
        case 'carrierId':
          setCarrierId(value);
          break;
        case 'sortBy':
          setSortBy(value);
          break;
        case 'sortDir':
          setSortDir(value === 'asc' ? 'asc' : 'desc');
          break;
        default:
          break;
      }
    }
    setPage(1);
  };

  const deletePreset = () => {
    const name = window.prompt('Название фильтра для удаления');
    if (!name) {
      return;
    }
    setPresets((previous) => previous.filter((item) => item.name !== name.trim()));
    toast.success('Фильтр удалён');
  };

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const advancedFilterCount = [
    dateFrom,
    dateTo,
    cargoId !== '0' ? cargoId : '',
    operationTypeId !== '0' ? operationTypeId : '',
    driverId !== '0' ? driverId : '',
    counterpartyId !== '0' ? counterpartyId : '',
    carrierId !== '0' ? carrierId : '',
  ].filter(Boolean).length;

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
    setOperationTypeId('0');
    setCargoId('0');
    setDriverId('0');
    setCounterpartyId('0');
    setCarrierId('0');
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

  const handleRestore = async (session: WeighingSession) => {
    if (!window.confirm(`Восстановить отменённый рейс №${session.id}?`)) {
      return;
    }

    try {
      await restoreWeighingSession(session.id);
      toast.success('Рейс восстановлен');
      closeDetail();
      reload();
    } catch (restoreError) {
      toast.error(
        restoreError instanceof Error ? restoreError.message : 'Не удалось восстановить рейс',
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
      if (operationTypeId !== '0') {
        query.set('operationTypeId', operationTypeId);
      }
      if (cargoId !== '0') {
        query.set('cargoId', cargoId);
      }
      if (driverId !== '0') {
        query.set('driverId', driverId);
      }
      if (counterpartyId !== '0') {
        query.set('counterpartyId', counterpartyId);
      }
      if (carrierId !== '0') {
        query.set('carrierId', carrierId);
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
      if (operationTypeId !== '0') {
        query.set('operationTypeId', operationTypeId);
      }
      if (cargoId !== '0') {
        query.set('cargoId', cargoId);
      }
      if (driverId !== '0') {
        query.set('driverId', driverId);
      }
      if (counterpartyId !== '0') {
        query.set('counterpartyId', counterpartyId);
      }
      if (carrierId !== '0') {
        query.set('carrierId', carrierId);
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

  const openPack = () => {
    if (!detail) {
      return;
    }
    const session = detail;
    setPreview({
      open: true,
      title: `Комплект документов · ${sessionLabel(session)}`,
      url: buildReportUrl('session-pack', { sessionId: session.id }),
      filename: `session-pack-${session.id}.html`,
    });
    closeDetail();
  };

  return (
    <WeightingPage
      description="Рейсы поста: реквизиты, измерения, фото и документы."
      eyebrow="Журнал"
      icon={<ListCheck className="size-5" />}
      subnav={<WeightingSubNav ariaLabel="Журналы весовой" items={WEIGHING_JOURNAL_TABS} />}
      title="Журнал рейсов"
      actions={
        <>
          <Button
            isDisabled={exporting}
            size="sm"
            variant="secondary"
            onPress={() => void handleExport()}
          >
            {exporting ? <Spinner color="current" size="sm" /> : <ArrowDownToLine className="size-4" />}
            CSV
          </Button>
          <Button
            isDisabled={exportingXlsx}
            size="sm"
            variant="secondary"
            onPress={() => void handleExportXlsx()}
          >
            {exportingXlsx ? (
              <Spinner color="current" size="sm" />
            ) : (
              <ArrowDownToLine className="size-4" />
            )}
            XLSX
          </Button>
          <Button size="sm" variant="secondary" onPress={() => setColumnsOpen(true)}>
            Колонки
          </Button>
          <Button size="sm" variant="ghost" onPress={reload}>
            <ArrowRotateRight className="size-4" />
            Обновить
          </Button>
        </>
      }
    >
      <section className="border-separator/60 bg-surface rounded-xl border">
        <div className="flex flex-wrap items-center gap-2 p-3">
          <Segment
            aria-label="Статус рейса"
            selectedKey={status}
            size="sm"
            onSelectionChange={(next: Key) => {
              setStatus(String(next));
              setPage(1);
            }}
          >
            {STATUS_OPTIONS.map((option) => (
              <Segment.Item key={option.value} className="min-w-fit" id={option.value}>
                {option.label}
              </Segment.Item>
            ))}
          </Segment>

          <div className="ml-auto flex w-full flex-wrap items-center gap-2 sm:w-auto">
            <TextField className="min-w-0 flex-1 sm:w-64 sm:flex-none">
              <Label className="sr-only">Поиск по журналу</Label>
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
            <Button size="sm" variant="secondary" onPress={applyFilters}>
              <Magnifier className="size-4" />
              Найти
            </Button>
            <Button size="sm" variant="tertiary" onPress={resetFilters}>
              <FunnelXmark className="size-4" />
              Сбросить
            </Button>
            <Button
              size="sm"
              variant={filtersOpen ? 'secondary' : 'tertiary'}
              onPress={() => setFiltersOpen((previous) => !previous)}
            >
              <Funnel className="size-4" />
              Фильтры
              {advancedFilterCount > 0 ? (
                <Chip size="sm" variant="secondary">
                  {advancedFilterCount}
                </Chip>
              ) : null}
            </Button>
          </div>
        </div>

        {selectedIds.length > 0 ? (
          <div className="border-separator/50 bg-accent/5 flex flex-wrap items-center gap-2 border-t px-3 py-2">
            <Chip color="accent" size="sm" variant="soft">
              Выбрано: {selectedIds.length}
            </Chip>
            {status !== 'closed' ? (
              <Button
                isDisabled={bulkPending}
                size="sm"
                variant="secondary"
                onPress={() => void handleBulk('cancel')}
              >
                Отменить выбранные
              </Button>
            ) : null}
            {status !== 'open' ? (
              <Button
                isDisabled={bulkPending}
                size="sm"
                variant="secondary"
                onPress={() => void handleBulk('restore')}
              >
                Восстановить выбранные
              </Button>
            ) : null}
            <Button
              className="ml-auto"
              size="sm"
              variant="ghost"
              onPress={() => setSelectedIds([])}
            >
              Снять выбор
            </Button>
          </div>
        ) : null}
      </section>

      {filtersOpen ? (
        <Card className="border-separator/60 bg-surface rounded-xl border">
          <Card.Content className="grid gap-3 p-3 sm:grid-cols-2 lg:grid-cols-[160px_160px_1fr] lg:items-end">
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

            <p className="text-muted text-xs">
            Быстрый период подставит даты, фильтры по справочникам применяются сразу.
            </p>
          </Card.Content>
          <Card.Footer className="flex flex-wrap items-center gap-2">
            <span className="text-muted text-xs">Быстрый период:</span>
            {QUICK_RANGES.map((range) => (
              <Button
                key={range.id}
                size="sm"
                variant="tertiary"
                onPress={() => applyQuickRange(range.id)}
              >
                {range.label}
              </Button>
            ))}
            <label className="text-muted ml-4 flex items-center gap-1 text-xs">
            Груз:
              <select
                className="border-separator bg-background h-8 rounded-lg border px-2 text-xs"
                value={cargoId}
                onChange={(event) => {
                  setCargoId(event.target.value);
                  setPage(1);
                }}
              >
                <option value="0">Все</option>
                {cargo.options.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="text-muted flex items-center gap-1 text-xs">
            Операция:
              <select
                className="border-separator bg-background h-8 rounded-lg border px-2 text-xs"
                value={operationTypeId}
                onChange={(event) => {
                  setOperationTypeId(event.target.value);
                  setPage(1);
                }}
              >
                <option value="0">Все</option>
                {operationType.options.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="text-muted flex items-center gap-1 text-xs">
            Водитель:
              <select
                className="border-separator bg-background h-8 rounded-lg border px-2 text-xs"
                value={driverId}
                onChange={(event) => {
                  setDriverId(event.target.value);
                  setPage(1);
                }}
              >
                <option value="0">Все</option>
                {driver.options.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="text-muted flex items-center gap-1 text-xs">
            Контрагент:
              <select
                className="border-separator bg-background h-8 rounded-lg border px-2 text-xs"
                value={counterpartyId}
                onChange={(event) => {
                  setCounterpartyId(event.target.value);
                  setPage(1);
                }}
              >
                <option value="0">Все</option>
                {counterparty.options.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="text-muted flex items-center gap-1 text-xs">
            Перевозчик:
              <select
                className="border-separator bg-background h-8 rounded-lg border px-2 text-xs"
                value={carrierId}
                onChange={(event) => {
                  setCarrierId(event.target.value);
                  setPage(1);
                }}
              >
                <option value="0">Все</option>
                {carrier.options.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </label>
            {presets.length > 0 ? (
              <Select
                aria-label="Сохранённые фильтры"
                className="w-[200px]"
                value=""
                onChange={(next: Key | null) => {
                  if (next) {
                    applyPreset(String(next));
                  }
                }}
              >
                <Select.Trigger>
                  <Select.Value />
                  <Select.Indicator />
                </Select.Trigger>
                <Select.Popover>
                  <ListBox>
                    {presets.map((preset) => (
                      <ListBox.Item key={preset.name} id={preset.name} textValue={preset.name}>
                        {preset.name}
                        <ListBox.ItemIndicator />
                      </ListBox.Item>
                    ))}
                  </ListBox>
                </Select.Popover>
              </Select>
            ) : null}
            <Button size="sm" variant="tertiary" onPress={savePreset}>
            Сохранить фильтр
            </Button>
            {presets.length > 0 ? (
              <Button size="sm" variant="tertiary" onPress={deletePreset}>
              Удалить фильтр
              </Button>
            ) : null}
            <span className="text-muted ml-4 text-xs">Сортировка:</span>          <Select
              aria-label="Сортировка"
              className="w-[190px]"
              value={sortBy}
              onChange={(next: Key | null) => {
                setSortBy(next ? String(next) : 'created');
                setPage(1);
              }}
            >
              <Select.Trigger>
                <Select.Value />
                <Select.Indicator />
              </Select.Trigger>
              <Select.Popover>
                <ListBox>
                  {[
                    { value: 'created', label: 'По созданию' },
                    { value: 'date', label: 'По дате взвешивания' },
                    { value: 'transport', label: 'По транспорту' },
                    { value: 'firstWeight', label: 'По весу 1-го' },
                    { value: 'netto', label: 'По нетто' },
                  ].map((option) => (
                    <ListBox.Item key={option.value} id={option.value} textValue={option.label}>
                      {option.label}
                      <ListBox.ItemIndicator />
                    </ListBox.Item>
                  ))}
                </ListBox>
              </Select.Popover>
            </Select>
            <Button
              size="sm"
              variant="tertiary"
              onPress={() => setSortDir((previous) => (previous === 'desc' ? 'asc' : 'desc'))}
            >
              {sortDir === 'desc' ? '↓ убыв.' : '↑ возр.'}
            </Button>
          </Card.Footer>
        </Card>
      ) : null}

      {error ? <p className="text-danger text-sm">{error}</p> : null}

      <section className="border-separator/60 bg-surface overflow-hidden rounded-xl border">
        <div className="border-separator/50 flex flex-wrap items-center justify-between gap-2 border-b px-4 py-3">
          <div>
            <h2 className="text-sm font-semibold">Рейсы</h2>
            <p className="text-muted mt-0.5 text-xs">
              {total.toLocaleString('ru-RU')} записей · страница {page} из {totalPages}
            </p>
          </div>
          <Chip size="sm" variant="secondary">
            {status === 'all' ? 'все статусы' : STATUS_META[status as WeighingSessionStatus]?.label}
          </Chip>
        </div>
        <div>
          {loading && items.length === 0 ? (
            <div className="flex justify-center py-16">
              <Spinner color="accent" size="lg" />
            </div>
          ) : items.length === 0 ? (
            <div className="flex flex-col items-center gap-2 px-4 py-12 text-center">
              <span className="bg-default/60 text-muted grid size-10 place-items-center rounded-xl">
                <ListCheck className="size-5" />
              </span>
              <p className="text-sm font-medium">Рейсов не найдено</p>
              <p className="text-muted max-w-sm text-xs">
                Измените период, статус или сбросьте фильтры.
              </p>
              <Button size="sm" variant="secondary" onPress={resetFilters}>
                <FunnelXmark className="size-4" />
                Сбросить фильтры
              </Button>
            </div>
          ) : (
            <Table variant="primary">
              <Table.ScrollContainer>
                <Table.Content aria-label="Журнал взвешиваний" className="min-w-[1100px]">
                  <Table.Header columns={[...tableColumns]}>
                    {(column) => (
                      <Table.Column
                        isRowHeader={column.id === 'id'}
                        className={column.className}
                      >
                        {column.id === 'select' ? (
                          <input
                            aria-label="Выбрать все рейсы"
                            checked={allSelected}
                            className="accent-accent size-4"
                            type="checkbox"
                            onChange={toggleSelectAll}
                          />
                        ) : (
                          column.name
                        )}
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
                            <input
                              aria-label={`Выбрать рейс ${session.id}`}
                              checked={selectedIds.includes(session.id)}
                              className="accent-accent size-4"
                              type="checkbox"
                              onChange={() => toggleSelect(session.id)}
                            />
                          </Table.Cell>
                          {isColumnVisible('id') ? (
                            <Table.Cell>
                              <span className="text-muted font-mono text-xs">{session.id}</span>
                            </Table.Cell>
                          ) : null}
                          {isColumnVisible('status') ? (
                            <Table.Cell>
                              <Chip color={meta.color} size="sm" variant="soft">
                                {meta.label}
                              </Chip>
                            </Table.Cell>
                          ) : null}
                          {isColumnVisible('transport') ? (
                            <Table.Cell>
                              <span className="font-medium whitespace-nowrap">
                                {session.transportNumber}
                              </span>
                            </Table.Cell>
                          ) : null}
                          {isColumnVisible('trailer') ? (
                            <Table.Cell>{session.trailerNumber || '—'}</Table.Cell>
                          ) : null}
                          {isColumnVisible('cargo') ? (
                            <Table.Cell>{session.cargoName || '—'}</Table.Cell>
                          ) : null}
                          {isColumnVisible('counterparty') ? (
                            <Table.Cell>{session.counterpartyName || '—'}</Table.Cell>
                          ) : null}
                          {isColumnVisible('brutto') ? (
                            <Table.Cell>
                              <span className="font-mono tabular-nums">
                                {formatWeight(session.firstWeightKg)}
                              </span>
                            </Table.Cell>
                          ) : null}
                          {isColumnVisible('tara') ? (
                            <Table.Cell>
                              <span className="font-mono tabular-nums">
                                {formatWeight(session.secondWeightKg)}
                              </span>
                            </Table.Cell>
                          ) : null}
                          {isColumnVisible('netto') ? (
                            <Table.Cell>
                              <span className="font-mono font-semibold tabular-nums">
                                {formatWeight(session.netWeightKg)}
                              </span>
                            </Table.Cell>
                          ) : null}
                          {isColumnVisible('date') ? (
                            <Table.Cell>
                              <span className="text-muted text-xs">
                                {formatDateTime(session.firstMeasuredAt)}
                              </span>
                            </Table.Cell>
                          ) : null}
                          {isColumnVisible('actions') ? (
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
                          ) : null}
                        </Table.Row>
                      );
                    })}
                  </Table.Body>
                </Table.Content>
              </Table.ScrollContainer>
            </Table>
          )}
        </div>
      </section>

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
                        <Button size="sm" variant="secondary" onPress={openPack}>
                          <Printer className="size-4" />
                          Комплект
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
                {detail?.status === 'cancelled' && canEdit ? (
                  <Button variant="secondary" onPress={() => void handleRestore(detail)}>
                    Восстановить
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

      <Modal
        isOpen={columnsOpen}
        onOpenChange={(next) => {
          if (!next) {
            setColumnsOpen(false);
          }
        }}
      >
        <Modal.Backdrop>
          <Modal.Container>
            <Modal.Dialog className="sm:max-w-md">
              <Modal.CloseTrigger />
              <Modal.Header>
                <Modal.Heading>Колонки журнала</Modal.Heading>
              </Modal.Header>
              <Modal.Body>
                <div className="space-y-2">
                  {COLUMNS.filter((column) => column.name).map((column) => (
                    <label
                      key={column.id}
                      className="hover:bg-default flex cursor-pointer items-center gap-2 rounded-lg px-2 py-1.5 text-sm"
                    >
                      <input
                        checked={isColumnVisible(column.id)}
                        className="accent-accent size-4"
                        disabled={column.id === 'actions'}
                        type="checkbox"
                        onChange={() => toggleColumn(column.id)}
                      />
                      <span>{column.name || 'Действия'}</span>
                    </label>
                  ))}
                </div>
              </Modal.Body>
              <Modal.Footer>
                <Button
                  variant="tertiary"
                  onPress={() => setVisibleColumns(COLUMNS.map((column) => column.id))}
                >
                  Сбросить
                </Button>
                <Button onPress={() => setColumnsOpen(false)}>Готово</Button>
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
    </WeightingPage>
  );
}

function Info({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border border-separator px-3 py-2">
      <p className="text-muted text-xs">{label}</p>
      <p className="text-sm font-medium break-words">{value}</p>
    </div>
  );
}
