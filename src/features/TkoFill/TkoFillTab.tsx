'use client';

import {
  ArrowRotateLeft,
  Car,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock,
  FileArrowDown,
  FloppyDisk,
  GeoPolygons,
} from '@gravity-ui/icons';
import { Button, buttonVariants, Checkbox, Chip, Skeleton, Tooltip } from '@heroui/react';
import { EmptyState } from '@heroui-pro/react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import {
  type ClipboardEvent,
  Fragment,
  type KeyboardEvent,
  type ReactNode,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { Link as AriaLink } from 'react-aria-components/Link';

import { ButtonIcon } from '@/components/ButtonIcon';
import { useConfirm } from '@/components/Dialog';
import { toast } from '@/components/Toast';
import { usePageLeaveUnsaved } from '@/hooks/usePageLeaveUnsaved';
import { isApiError } from '@/lib/api';
import { cn } from '@/lib/utils';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import {
  fetchTkoFillWeek,
  fetchTkoMachineryVehicles,
  saveTkoFillWeek,
} from '@/redux/tkoFill/tkoFillThunk';
import type {
  TkoDayReportResponse,
  TkoFillDay,
  TkoFillMetric,
  TkoWeekMachineryRow,
} from '@/types/features/tkoFill';

import { BulkEditModal } from './BulkEditModal';
import { MACHINERY_AFTER_METRIC_KEY, TIMED_EVENT_METRIC_KEYS } from './constants';
import { ExpandedTimedRow } from './ExpandedTimedRow';
import { MachineryBlockHeader, MachineryInlinePanel } from './MachineryInlinePanel';
import { TkoExportModal } from './TkoExportModal';
import { TkoFillSelectionBar } from './TkoFillSelectionBar';
import { TkoPolygonSidebar } from './TkoPolygonSidebar';
import {
  applyGridUpdates,
  type BulkEditFieldChange,
  type BulkEditRowDescriptor,
  cellKey,
  cloneGrid,
  type DraftGrid,
  type ErrorCell,
  fillRowKey,
  fillRowTitle,
  type FillTableRow,
  type GridUpdate,
  isTkoMetricValueValid,
  MACHINERY_PANEL_KEY,
  machineryMetricId,
  type TimedEditorRequest,
} from './tkoFillRows';
import { parseClipboardGrid, parseTkoNumber } from './utils';

const SELECTED_ROW_CLASS =
  'bg-[color-mix(in_srgb,var(--accent)_10%,var(--surface))] hover:bg-[color-mix(in_srgb,var(--accent)_14%,var(--surface))]';
const SELECTED_STICKY_CELL_CLASS =
  'bg-[color-mix(in_srgb,var(--accent)_10%,var(--surface))] group-hover:bg-[color-mix(in_srgb,var(--accent)_14%,var(--surface))]';
const MACHINERY_ROW_CLASS =
  'bg-[color-mix(in_srgb,var(--accent)_6%,var(--surface))] hover:bg-[color-mix(in_srgb,var(--accent)_11%,var(--surface))]';
const MACHINERY_STICKY_CELL_CLASS =
  'bg-[color-mix(in_srgb,var(--accent)_6%,var(--surface))] group-hover:bg-[color-mix(in_srgb,var(--accent)_11%,var(--surface))]';
const SHEET_INPUT_BASE_CLASS =
  'text-foreground placeholder:text-muted/60 h-9 w-full rounded-md border px-1.5 text-sm transition-colors outline-none focus:border-accent focus:bg-background focus:ring-2 focus:ring-accent/25 sm:h-8';
const SHEET_INPUT_NORMAL_CLASS = 'border-transparent bg-transparent hover:border-border';
const SHEET_INPUT_INVALID_CLASS = 'border-danger bg-danger/5 ring-1 ring-danger/40';

function buildSnapshot(data: TkoDayReportResponse): DraftGrid {
  const result: DraftGrid = {};
  for (const day of data.days) {
    const row: Record<string, string> = {};
    for (const metric of data.metrics) {
      row[metric.key] = day.values?.[metric.key] ?? '';
    }
    result[day.date] = row;
  }
  return result;
}

function buildMachinerySnapshot(data: TkoDayReportResponse): DraftGrid {
  const result: DraftGrid = {};
  const rows = data.machineryRows ?? [];
  for (const day of data.days) {
    const row: Record<string, string> = {};
    for (const vehicle of rows) {
      const key = String(vehicle.id);
      row[key] = day.machineryValues?.[key] ?? '';
    }
    result[day.date] = row;
  }
  return result;
}

function parsePolygonId(raw: string | null): number | null {
  if (!raw || !/^\d+$/.test(raw)) return null;
  const num = Number(raw);
  return Number.isSafeInteger(num) && num > 0 ? num : null;
}

type SelectionCheckboxProps = {
  ariaLabel: string;
  isSelected: boolean;
  isIndeterminate?: boolean;
  onChange: (isSelected: boolean) => void;
};

type TableBodyItem =
  | {
      kind: 'metric-row';
      row: Extract<FillTableRow, { kind: 'metric' }>;
      rowIndex: number;
    }
  | {
      kind: 'machinery-row';
      row: Extract<FillTableRow, { kind: 'machinery' }>;
      rowIndex: number;
    }
  | { kind: 'machinery-block' }
  | { kind: 'timed-panel'; metric: TkoFillMetric };

function SelectionCheckbox({
  ariaLabel,
  isSelected,
  isIndeterminate,
  onChange,
}: SelectionCheckboxProps) {
  return (
    <Checkbox
      aria-label={ariaLabel}
      className="shrink-0"
      isIndeterminate={isIndeterminate}
      isSelected={isSelected}
      onChange={onChange}
    >
      <Checkbox.Content>
        <Checkbox.Control>
          <Checkbox.Indicator />
        </Checkbox.Control>
      </Checkbox.Content>
    </Checkbox>
  );
}

function WeekNavLink({
  href,
  isDisabled,
  label,
  onNavigate,
  children,
}: {
  href: string | null;
  isDisabled: boolean;
  label: string;
  onNavigate: (href: string) => void;
  children: ReactNode;
}) {
  if (!href || isDisabled) {
    return (
      <ButtonIcon isDisabled label={label} size="sm" variant="secondary">
        {children}
      </ButtonIcon>
    );
  }

  return (
    <Tooltip delay={300}>
      <AriaLink
        aria-label={label}
        className={buttonVariants({ isIconOnly: true, size: 'sm', variant: 'secondary' })}
        href={href}
        onClick={(event) => {
          if (
            event.button === 0 &&
            !event.metaKey &&
            !event.ctrlKey &&
            !event.shiftKey &&
            !event.altKey
          ) {
            event.preventDefault();
            onNavigate(href);
          }
        }}
      >
        {children}
      </AriaLink>
      <Tooltip.Content>{label}</Tooltip.Content>
    </Tooltip>
  );
}

function splitMetricLabel(label: string): { name: string; unit: string | null } {
  const match = /^(.*?)\s*\(([^()]*)\)\s*$/.exec(label);
  if (!match || !match[1] || match[2] === undefined) {
    return { name: label, unit: null };
  }
  return { name: match[1], unit: match[2] };
}

const dayCreatorDateFormatter = new Intl.DateTimeFormat('ru-RU', {
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
});

function formatDayCreatorTitle(day: TkoFillDay): string | undefined {
  const author = day.createdBy;
  if (!author) return undefined;
  const fullName = [author.lastname, author.firstname, author.patronymic]
    .filter(Boolean)
    .join(' ')
    .trim();
  const displayName = fullName || `#${author.id}`;
  if (day.createdAt) {
    const parsed = new Date(day.createdAt);
    if (!Number.isNaN(parsed.getTime())) {
      return `Создал день: ${displayName} (${dayCreatorDateFormatter.format(parsed)})`;
    }
  }
  return `Создал день: ${displayName}`;
}

type TkoFillTabProps = {
  onOpenMachineryCatalog?: () => void;
};

export function TkoFillTab({ onOpenMachineryCatalog }: TkoFillTabProps) {
  const dispatch = useAppDispatch();
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const confirm = useConfirm();
  const {
    fillData,
    fillLoading,
    fillError,
    fillSaving,
    machineryVehicles,
    machineryVehiclesLoading,
  } = useAppSelector((state) => state.tkoFill);

  const weekFromUrl = searchParams.get('week') ?? '';
  const rawPolygonIdFromUrl = searchParams.get('polygon_id');
  const polygonIdFromUrl = parsePolygonId(rawPolygonIdFromUrl);

  const [draft, setDraft] = useState<DraftGrid>({});
  const [initialSnapshot, setInitialSnapshot] = useState<DraftGrid>({});
  const [machineryRows, setMachineryRows] = useState<TkoWeekMachineryRow[]>([]);
  const [initialMachineryRows, setInitialMachineryRows] = useState<TkoWeekMachineryRow[]>([]);
  const [machineryDraft, setMachineryDraft] = useState<DraftGrid>({});
  const [initialMachinerySnapshot, setInitialMachinerySnapshot] = useState<DraftGrid>({});
  const [errorCell, setErrorCell] = useState<ErrorCell | null>(null);
  const [exportModalOpen, setExportModalOpen] = useState(false);

  const [selectedRowKeys, setSelectedRowKeys] = useState<Set<string>>(new Set());
  const [expandedKey, setExpandedKey] = useState<string | null>(null);
  const [timedEditorRequest, setTimedEditorRequest] = useState<TimedEditorRequest | null>(null);
  const [bulkEditOpen, setBulkEditOpen] = useState(false);
  const editTriggerRef = useRef<HTMLButtonElement | null>(null);
  const wasBulkEditOpenRef = useRef(false);

  const inputRefs = useRef<Map<string, HTMLInputElement>>(new Map());
  const skipFetchRef = useRef<{ polygonId: number | null; week: string } | null>(null);

  const syncUrlParams = useCallback(
    (nextWeek: string, nextPolygonId: number | null): boolean => {
      const params = new URLSearchParams(window.location.search);
      const expectedPolygonId =
        nextPolygonId !== null && nextPolygonId > 0 ? String(nextPolygonId) : null;
      const weekChanged = Boolean(nextWeek) && params.get('week') !== nextWeek;
      const polygonChanged = params.get('polygon_id') !== expectedPolygonId;
      if (!weekChanged && !polygonChanged) return false;

      if (nextWeek) {
        params.set('week', nextWeek);
      }
      if (expectedPolygonId) {
        params.set('polygon_id', expectedPolygonId);
      } else {
        params.delete('polygon_id');
      }
      const qs = params.toString();
      router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
      return true;
    },
    [pathname, router],
  );

  const buildFillHref = useCallback(
    (next: { week?: string; polygonId?: number | null }): string => {
      const params = new URLSearchParams(searchParams.toString());
      if (next.week !== undefined) {
        if (next.week) {
          params.set('week', next.week);
        } else {
          params.delete('week');
        }
      } else if (!params.get('week') && fillData?.week) {
        params.set('week', fillData.week);
      }

      if (next.polygonId !== undefined) {
        if (next.polygonId !== null && next.polygonId > 0) {
          params.set('polygon_id', String(next.polygonId));
        } else {
          params.delete('polygon_id');
        }
      } else if (!params.get('polygon_id') && fillData?.selectedPolygonId) {
        params.set('polygon_id', String(fillData.selectedPolygonId));
      }

      const qs = params.toString();
      return qs ? `${pathname}?${qs}` : pathname;
    },
    [fillData, pathname, searchParams],
  );

  useEffect(() => {
    const skip = skipFetchRef.current;
    if (skip && skip.polygonId === polygonIdFromUrl && skip.week === weekFromUrl) {
      skipFetchRef.current = null;
      return;
    }
    skipFetchRef.current = null;

    let cancelled = false;
    void dispatch(
      fetchTkoFillWeek({
        polygonId: polygonIdFromUrl,
        week: weekFromUrl || undefined,
      }),
    ).then((data) => {
      if (cancelled || !data) return;
      const expectedPolygonId =
        data.selectedPolygonId !== null ? String(data.selectedPolygonId) : null;
      if (data.week === weekFromUrl && expectedPolygonId === rawPolygonIdFromUrl) return;
      skipFetchRef.current = { polygonId: data.selectedPolygonId, week: data.week };
      if (!syncUrlParams(data.week, data.selectedPolygonId)) {
        skipFetchRef.current = null;
      }
    });

    return () => {
      cancelled = true;
    };
  }, [dispatch, polygonIdFromUrl, rawPolygonIdFromUrl, syncUrlParams, weekFromUrl]);

  useEffect(() => {
    if (!fillData) return;
    const snap = buildSnapshot(fillData);
    const machSnap = buildMachinerySnapshot(fillData);
    const rows = fillData.machineryRows ?? [];
    setInitialSnapshot(snap);
    setDraft(snap);
    setInitialMachineryRows(rows);
    setMachineryRows(rows);
    setInitialMachinerySnapshot(machSnap);
    setMachineryDraft(machSnap);
    setErrorCell(null);
    setSelectedRowKeys(new Set());
    setExpandedKey(null);
    setTimedEditorRequest(null);
    setBulkEditOpen(false);
  }, [fillData]);

  const tableRows = useMemo<FillTableRow[]>(() => {
    const metricsList = fillData?.metrics ?? [];
    const result: FillTableRow[] = [];
    let insertedMachinery = false;

    for (const metric of metricsList) {
      result.push({ kind: 'metric', metric });
      if (metric.key === MACHINERY_AFTER_METRIC_KEY) {
        for (const vehicle of machineryRows) {
          result.push({ kind: 'machinery', vehicle });
        }
        insertedMachinery = true;
      }
    }

    if (!insertedMachinery) {
      for (const vehicle of machineryRows) {
        result.push({ kind: 'machinery', vehicle });
      }
    }

    return result;
  }, [fillData?.metrics, machineryRows]);

  const hasTerminalVolumeMetric = useMemo(
    () => (fillData?.metrics ?? []).some((metric) => metric.key === MACHINERY_AFTER_METRIC_KEY),
    [fillData?.metrics],
  );

  const tableBodyItems = useMemo<TableBodyItem[]>(() => {
    const items: TableBodyItem[] = [];
    let machineryBlockInserted = false;

    const insertMachineryBlock = () => {
      if (machineryBlockInserted) return;
      machineryBlockInserted = true;
      items.push({ kind: 'machinery-block' });
    };

    for (let rowIndex = 0; rowIndex < tableRows.length; rowIndex++) {
      const row = tableRows[rowIndex];
      if (!row) continue;

      if (row.kind === 'metric') {
        items.push({ kind: 'metric-row', row, rowIndex });
        if (expandedKey === row.metric.key && TIMED_EVENT_METRIC_KEYS.has(row.metric.key)) {
          items.push({ kind: 'timed-panel', metric: row.metric });
        }
        if (row.metric.key === MACHINERY_AFTER_METRIC_KEY) {
          insertMachineryBlock();
        }
      } else {
        if (!hasTerminalVolumeMetric) {
          insertMachineryBlock();
        }
        items.push({ kind: 'machinery-row', row, rowIndex });
      }
    }

    if (!machineryBlockInserted) {
      insertMachineryBlock();
    }

    return items;
  }, [expandedKey, hasTerminalVolumeMetric, tableRows]);

  const selectableRowKeys = useMemo(() => tableRows.map(fillRowKey), [tableRows]);

  const selectedRows = useMemo(
    () => tableRows.filter((row) => selectedRowKeys.has(fillRowKey(row))),
    [selectedRowKeys, tableRows],
  );

  useEffect(() => {
    setSelectedRowKeys((prev) => {
      if (prev.size === 0) return prev;
      const validKeys = new Set(selectableRowKeys);
      let changed = false;
      const next = new Set<string>();
      for (const key of prev) {
        if (validKeys.has(key)) {
          next.add(key);
        } else {
          changed = true;
        }
      }
      return changed ? next : prev;
    });
  }, [selectableRowKeys]);

  const allRowsSelected = tableRows.length > 0 && selectedRows.length === tableRows.length;
  const someRowsSelected = selectedRows.length > 0 && !allRowsSelected;

  const vehicleIdsWithData = useMemo(() => {
    const ids = new Set<number>();
    for (const row of machineryRows) {
      const key = String(row.id);
      for (const date of Object.keys(machineryDraft)) {
        if ((machineryDraft[date]?.[key] ?? '').trim() !== '') {
          ids.add(row.id);
          break;
        }
      }
    }
    return ids;
  }, [machineryDraft, machineryRows]);

  const isDirty = useMemo(() => {
    const dates = Object.keys(initialSnapshot);
    for (const date of dates) {
      const initDay = initialSnapshot[date];
      const draftDay = draft[date];
      if (!initDay || !draftDay) return true;
      for (const key of Object.keys(initDay)) {
        if ((draftDay[key] ?? '') !== (initDay[key] ?? '')) {
          return true;
        }
      }
    }

    const activeVehicleIds = new Set(machineryRows.map((v) => v.id));
    const allVehicleIds = new Set<number>([
      ...initialMachineryRows.map((v) => v.id),
      ...machineryRows.map((v) => v.id),
    ]);

    for (const date of dates) {
      const initMachDay = initialMachinerySnapshot[date] ?? {};
      const draftMachDay = machineryDraft[date] ?? {};
      for (const vid of allVehicleIds) {
        const key = String(vid);
        const initVal = initMachDay[key] ?? '';
        const effectiveVal = activeVehicleIds.has(vid) ? (draftMachDay[key] ?? '') : '';
        if (effectiveVal !== initVal) {
          return true;
        }
      }
    }

    // Проверяем изменение порядка среди видов техники с заполненными значениями
    const initialFilledOrder = initialMachineryRows
      .filter((v) => {
        const key = String(v.id);
        return dates.some((date) => (initialMachinerySnapshot[date]?.[key] ?? '').trim() !== '');
      })
      .map((v) => v.id);

    const currentFilledOrder = machineryRows
      .filter((v) => {
        const key = String(v.id);
        return dates.some((date) => (machineryDraft[date]?.[key] ?? '').trim() !== '');
      })
      .map((v) => v.id);

    if (initialFilledOrder.length !== currentFilledOrder.length) {
      return true;
    }
    for (let i = 0; i < initialFilledOrder.length; i++) {
      if (initialFilledOrder[i] !== currentFilledOrder[i]) {
        return true;
      }
    }

    return false;
  }, [
    draft,
    initialMachineryRows,
    initialMachinerySnapshot,
    initialSnapshot,
    machineryDraft,
    machineryRows,
  ]);

  const confirmDiscardIfDirty = useCallback(async (): Promise<boolean> => {
    if (!isDirty) return true;
    return confirm({
      title: 'Есть несохранённые изменения',
      message: 'Внесённые правки за эту неделю не сохранены. Продолжить без сохранения?',
      confirmLabel: 'Продолжить без сохранения',
      cancelLabel: 'Остаться',
      danger: true,
    });
  }, [confirm, isDirty]);

  usePageLeaveUnsaved({
    isDirty,
    onConfirmLeave: confirmDiscardIfDirty,
  });

  const handleNavigate = useCallback(
    (href: string) => {
      router.push(href, { scroll: false });
    },
    [router],
  );

  const handleDiscardDraft = useCallback(async () => {
    if (!isDirty) return;
    const confirmed = await confirm({
      title: 'Сбросить несохранённые правки?',
      message: 'Все несохранённые изменения в таблице за эту неделю будут отменены.',
      confirmLabel: 'Сбросить',
      cancelLabel: 'Отмена',
      danger: true,
    });
    if (!confirmed) return;

    setDraft(cloneGrid(initialSnapshot));
    setMachineryDraft(cloneGrid(initialMachinerySnapshot));
    setMachineryRows(initialMachineryRows);
    setErrorCell(null);
    setSelectedRowKeys(new Set());
    setExpandedKey(null);
    setTimedEditorRequest(null);
  }, [
    confirm,
    initialMachineryRows,
    initialMachinerySnapshot,
    initialSnapshot,
    isDirty,
  ]);

  const handleCellChange = useCallback((date: string, metricKey: string, value: string) => {
    setDraft((prev) => ({
      ...prev,
      [date]: {
        ...(prev[date] ?? {}),
        [metricKey]: value,
      },
    }));
    setErrorCell((prev) =>
      prev && prev.date === date && prev.metric === metricKey ? null : prev,
    );
  }, []);

  const handleMachineryCellChange = useCallback(
    (date: string, vehicleId: number, value: string) => {
      const vidKey = String(vehicleId);
      const errId = machineryMetricId(vehicleId);
      setMachineryDraft((prev) => ({
        ...prev,
        [date]: {
          ...(prev[date] ?? {}),
          [vidKey]: value,
        },
      }));
      setErrorCell((prev) =>
        prev && prev.date === date && prev.metric === errId ? null : prev,
      );
    },
    [],
  );

  const handleApplyWeekMachinery = useCallback((nextRows: TkoWeekMachineryRow[]) => {
    const keepIds = new Set(nextRows.map((v) => v.id));
    setMachineryRows(nextRows);
    setMachineryDraft((prev) => {
      const next: DraftGrid = {};
      for (const date of Object.keys(prev)) {
        const dayObj: Record<string, string> = {};
        for (const v of nextRows) {
          const key = String(v.id);
          dayObj[key] = prev[date]?.[key] ?? '';
        }
        next[date] = dayObj;
      }
      return next;
    });
    setErrorCell((prev) => {
      if (!prev || !prev.metric.startsWith('machinery_')) return prev;
      const vid = Number(prev.metric.slice('machinery_'.length));
      return keepIds.has(vid) ? prev : null;
    });
  }, []);

  const handleToggleRowSelection = useCallback((rowKey: string, isSelected: boolean) => {
    setSelectedRowKeys((prev) => {
      const next = new Set(prev);
      if (isSelected) {
        next.add(rowKey);
      } else {
        next.delete(rowKey);
      }
      return next;
    });
  }, []);

  const handleSelectAllRows = useCallback(
    (isSelected: boolean) => {
      setSelectedRowKeys(isSelected ? new Set(selectableRowKeys) : new Set());
    },
    [selectableRowKeys],
  );

  const handleClearSelection = useCallback(() => {
    setSelectedRowKeys(new Set());
  }, []);

  const handleOpenBulkEdit = useCallback(() => {
    setBulkEditOpen(true);
  }, []);

  const handleCloseBulkEdit = useCallback(() => {
    setBulkEditOpen(false);
  }, []);

  useEffect(() => {
    const wasOpen = wasBulkEditOpenRef.current;
    wasBulkEditOpenRef.current = bulkEditOpen;
    if (wasOpen && !bulkEditOpen) {
      const frame = window.requestAnimationFrame(() => editTriggerRef.current?.focus());
      return () => window.cancelAnimationFrame(frame);
    }
    return undefined;
  }, [bulkEditOpen]);

  const handleBulkApply = useCallback((changes: BulkEditFieldChange[]) => {
    if (changes.length === 0) return;
    const metricUpdates: GridUpdate[] = [];
    const machineryUpdates: GridUpdate[] = [];

    for (const change of changes) {
      if (change.kind === 'metric' && change.metricKey) {
        metricUpdates.push({
          date: change.date,
          key: change.metricKey,
          value: change.value,
        });
      } else if (change.kind === 'machinery' && change.vehicleId !== undefined) {
        machineryUpdates.push({
          date: change.date,
          key: String(change.vehicleId),
          value: change.value,
        });
      }
    }

    if (metricUpdates.length > 0) {
      setDraft((prev) => applyGridUpdates(prev, metricUpdates));
    }
    if (machineryUpdates.length > 0) {
      setMachineryDraft((prev) => applyGridUpdates(prev, machineryUpdates));
    }

    setErrorCell((prev) => {
      if (!prev) return prev;
      const matched = changes.some(
        (change) =>
          change.date === prev.date &&
          (change.kind === 'metric'
            ? change.metricKey === prev.metric
            : change.vehicleId !== undefined &&
              machineryMetricId(change.vehicleId) === prev.metric),
      );
      return matched ? null : prev;
    });
  }, []);

  const handleToggleTimedPanel = useCallback((metricKey: string) => {
    setExpandedKey((prev) => (prev === metricKey ? null : metricKey));
    setTimedEditorRequest(null);
  }, []);

  const handleCollapseExpandedPanel = useCallback(() => {
    setExpandedKey(null);
    setTimedEditorRequest(null);
  }, []);

  const handleToggleMachineryPanel = useCallback(() => {
    const willOpen = expandedKey !== MACHINERY_PANEL_KEY;
    setExpandedKey(willOpen ? MACHINERY_PANEL_KEY : null);
    setTimedEditorRequest(null);
    if (willOpen) {
      void dispatch(fetchTkoMachineryVehicles());
    }
  }, [dispatch, expandedKey]);

  const handleOpenTimedEditor = useCallback((metricKey: string, date: string) => {
    setExpandedKey(metricKey);
    setTimedEditorRequest((prev) => ({ date, token: (prev?.token ?? 0) + 1 }));
  }, []);

  const handleCellPaste = useCallback(
    (
      event: ClipboardEvent<HTMLInputElement>,
      startRowIndex: number,
      startDayIndex: number,
    ) => {
      if (!fillData) return;
      const text = event.clipboardData.getData('text/plain');
      const grid = parseClipboardGrid(text);
      if (!grid) return;

      event.preventDefault();

      const metricUpdates: Array<{ date: string; metricKey: string; value: string }> = [];
      const machineryUpdates: Array<{ date: string; vehicleId: number; value: string }> = [];
      let skippedCount = 0;

      for (let r = 0; r < grid.length; r++) {
        const targetRow = tableRows[startRowIndex + r];
        const rowValues = grid[r];

        for (let c = 0; c < rowValues.length; c++) {
          const targetDay = fillData.days[startDayIndex + c];
          if (!targetRow || !targetDay) {
            skippedCount++;
            continue;
          }
          if (targetRow.kind === 'metric') {
            metricUpdates.push({
              date: targetDay.date,
              metricKey: targetRow.metric.key,
              value: rowValues[c],
            });
          } else {
            machineryUpdates.push({
              date: targetDay.date,
              vehicleId: targetRow.vehicle.id,
              value: rowValues[c],
            });
          }
        }
      }

      const totalUpdated = metricUpdates.length + machineryUpdates.length;
      if (totalUpdated === 0) return;

      const updatedKeys = new Set<string>([
        ...metricUpdates.map((u) => cellKey(u.date, u.metricKey)),
        ...machineryUpdates.map((u) => cellKey(u.date, machineryMetricId(u.vehicleId))),
      ]);

      if (metricUpdates.length > 0) {
        setDraft((prev) => {
          const next: DraftGrid = { ...prev };
          for (const { date, metricKey, value } of metricUpdates) {
            if (next[date] === prev[date]) {
              next[date] = { ...(prev[date] ?? {}) };
            }
            next[date][metricKey] = value;
          }
          return next;
        });
      }

      if (machineryUpdates.length > 0) {
        setMachineryDraft((prev) => {
          const next: DraftGrid = { ...prev };
          for (const { date, vehicleId, value } of machineryUpdates) {
            if (next[date] === prev[date]) {
              next[date] = { ...(prev[date] ?? {}) };
            }
            next[date][String(vehicleId)] = value;
          }
          return next;
        });
      }

      setErrorCell((prev) =>
        prev && updatedKeys.has(cellKey(prev.date, prev.metric)) ? null : prev,
      );

      toast.success(`Вставлено ячеек: ${totalUpdated}`, {
        description:
          skippedCount > 0
            ? `Не поместилось в границы таблицы: ${skippedCount}`
            : undefined,
      });
    },
    [fillData, tableRows],
  );

  const focusCell = useCallback((date: string, metricKey: string) => {
    const el = inputRefs.current.get(cellKey(date, metricKey));
    if (el) {
      el.focus();
      el.select();
    }
  }, []);

  const handleCellKeyDown = useCallback(
    (event: KeyboardEvent<HTMLInputElement>, rowIndex: number, dayIndex: number) => {
      if (
        event.altKey ||
        event.ctrlKey ||
        event.metaKey ||
        event.shiftKey ||
        event.nativeEvent.isComposing
      ) {
        return;
      }

      const rowCount = tableRows.length;
      const dayCount = fillData?.days.length ?? 0;
      if (rowCount === 0 || dayCount === 0) return;

      let nextRowIndex = rowIndex;
      let nextDayIndex = dayIndex;

      switch (event.key) {
        case 'ArrowUp':
          nextRowIndex = (rowIndex - 1 + rowCount) % rowCount;
          break;
        case 'ArrowDown':
          nextRowIndex = (rowIndex + 1) % rowCount;
          break;
        case 'ArrowLeft':
          nextDayIndex = (dayIndex - 1 + dayCount) % dayCount;
          break;
        case 'ArrowRight':
          nextDayIndex = (dayIndex + 1) % dayCount;
          break;
        default:
          return;
      }

      const targetRow = tableRows[nextRowIndex];
      const targetDay = fillData?.days[nextDayIndex];
      if (!targetRow || !targetDay) return;

      event.preventDefault();
      const targetMetricKey =
        targetRow.kind === 'metric'
          ? targetRow.metric.key
          : machineryMetricId(targetRow.vehicle.id);
      focusCell(targetDay.date, targetMetricKey);
    },
    [fillData?.days, focusCell, tableRows],
  );

  const handleSave = useCallback(async () => {
    if (!fillData || fillData.selectedPolygonId === null || fillLoading || fillSaving) return;

    // Клиентская валидация всех числовых ячеек (основных метрик и техники) в порядке обхода по дням
    for (const day of fillData.days) {
      for (const row of tableRows) {
        if (row.kind === 'metric') {
          if (row.metric.type !== 'num') continue;
          const raw = draft[day.date]?.[row.metric.key] ?? '';
          const parsed = parseTkoNumber(raw);
          if (!parsed.valid) {
            const msg = `Некорректное число: «${row.metric.label}» (${day.dow} ${day.short})`;
            setErrorCell({ date: day.date, metric: row.metric.key, message: msg });
            focusCell(day.date, row.metric.key);
            toast.error('Проверьте введённые данные', { description: msg });
            return;
          }
        } else {
          const raw = machineryDraft[day.date]?.[String(row.vehicle.id)] ?? '';
          const parsed = parseTkoNumber(raw);
          if (!parsed.valid) {
            const errId = machineryMetricId(row.vehicle.id);
            const msg = `Некорректное число: «${row.vehicle.name} (ч)» (${day.dow} ${day.short})`;
            setErrorCell({ date: day.date, metric: errId, message: msg });
            focusCell(day.date, errId);
            toast.error('Проверьте введённые данные', { description: msg });
            return;
          }
        }
      }
    }

    const machineryWorksPayload: Record<string, Record<string, string>> = {};
    for (const day of fillData.days) {
      const dayWorks: Record<string, string> = {};
      for (const vehicle of machineryRows) {
        const key = String(vehicle.id);
        const val = machineryDraft[day.date]?.[key] ?? '';
        if (val.trim() !== '') {
          dayWorks[key] = val;
        }
      }
      machineryWorksPayload[day.date] = dayWorks;
    }

    try {
      await dispatch(
        saveTkoFillWeek({
          polygon_id: fillData.selectedPolygonId,
          days: draft,
          machinery_works: machineryWorksPayload,
          machinery_order: machineryRows.map((v) => v.id),
        }),
      );
      setErrorCell(null);
      toast.success('Данные сохранены');
      await dispatch(
        fetchTkoFillWeek({
          polygonId: fillData.selectedPolygonId,
          week: fillData.week,
        }),
      );
    } catch (err: unknown) {
      if (isApiError(err) && err.data) {
        const errDate = typeof err.data.date === 'string' ? err.data.date : null;
        const errMetric = typeof err.data.metric === 'string' ? err.data.metric : null;
        if (errDate && errMetric) {
          let metricLabel = errMetric;
          if (errMetric.startsWith('machinery_')) {
            const vid = Number(errMetric.slice('machinery_'.length));
            const found = machineryRows.find((v) => v.id === vid);
            metricLabel = found ? `${found.name} (ч)` : 'Работа техники';
          } else {
            metricLabel =
              fillData.metrics.find((m) => m.key === errMetric)?.label ?? errMetric;
          }
          const dayInfo = fillData.days.find((d) => d.date === errDate);
          const dayLabel = dayInfo ? `${dayInfo.dow} ${dayInfo.short}` : errDate;
          setErrorCell({
            date: errDate,
            metric: errMetric,
            message: `Некорректное число: «${metricLabel}» (${dayLabel})`,
          });
          focusCell(errDate, errMetric);
        }
      }
    }
  }, [
    dispatch,
    draft,
    fillData,
    fillLoading,
    fillSaving,
    focusCell,
    machineryDraft,
    machineryRows,
    tableRows,
  ]);

  const polygons = fillData?.polygons ?? [];
  const selectedPolygonId = fillData?.selectedPolygonId ?? null;
  const days = useMemo(() => fillData?.days ?? [], [fillData?.days]);
  const defaultExportStartDate = days[0]?.date ?? fillData?.week ?? '';
  const defaultExportEndDate = days[days.length - 1]?.date ?? '';
  const prevWeekHref = fillData?.prevWeek ? buildFillHref({ week: fillData.prevWeek }) : null;
  const nextWeekHref = fillData?.nextWeek ? buildFillHref({ week: fillData.nextWeek }) : null;

  const bulkEditRows = useMemo<BulkEditRowDescriptor[]>(() => {
    return selectedRows.map((row): BulkEditRowDescriptor => {
      if (row.kind === 'metric') {
        return {
          key: row.metric.key,
          title: fillRowTitle(row),
          kind: 'metric',
          metricKey: row.metric.key,
          inputKind: row.metric.type === 'num' ? 'number' : 'text',
          values: Object.fromEntries(
            days.map((day) => [day.date, draft[day.date]?.[row.metric.key] ?? '']),
          ),
        };
      }
      const vehicleKey = String(row.vehicle.id);
      return {
        key: machineryMetricId(row.vehicle.id),
        title: fillRowTitle(row),
        kind: 'machinery',
        vehicleId: row.vehicle.id,
        inputKind: 'number',
        values: Object.fromEntries(
          days.map((day) => [day.date, machineryDraft[day.date]?.[vehicleKey] ?? '']),
        ),
      };
    });
  }, [days, draft, machineryDraft, selectedRows]);

  const renderMachineryBlock = () => (
    <>
      <MachineryBlockHeader
        colSpan={days.length + 1}
        isExpanded={expandedKey === MACHINERY_PANEL_KEY}
        vehicleCount={machineryRows.length}
        onToggle={handleToggleMachineryPanel}
      />
      {expandedKey === MACHINERY_PANEL_KEY ? (
        <MachineryInlinePanel
          allVehicles={machineryVehicles}
          colSpan={days.length + 1}
          loading={machineryVehiclesLoading}
          machineryRows={machineryRows}
          vehicleIdsWithData={vehicleIdsWithData}
          onChangeRows={handleApplyWeekMachinery}
          onClose={handleCollapseExpandedPanel}
          onOpenCatalog={onOpenMachineryCatalog}
        />
      ) : null}
    </>
  );

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3 xl:flex-row">
      <TkoPolygonSidebar
        getPolygonHref={(id) => buildFillHref({ polygonId: id })}
        loading={fillLoading}
        polygons={polygons}
        selectedPolygonId={selectedPolygonId}
      />

      <div className="flex min-h-0 min-w-0 flex-1 flex-col gap-2.5">
        <div className="border-border bg-default/20 flex shrink-0 flex-wrap items-center justify-between gap-2 rounded-xl border px-3 py-2">
          <div className="flex flex-wrap items-center gap-2">
            <WeekNavLink
              href={prevWeekHref}
              isDisabled={fillLoading}
              label="Предыдущая неделя"
              onNavigate={handleNavigate}
            >
              <ChevronLeft className="size-4" />
            </WeekNavLink>
            <span className="text-foreground text-sm font-semibold whitespace-nowrap">
              {fillData?.weekLabel ? `Период ${fillData.weekLabel}` : 'Загрузка периода…'}
            </span>
            <WeekNavLink
              href={nextWeekHref}
              isDisabled={fillLoading}
              label="Следующая неделя"
              onNavigate={handleNavigate}
            >
              <ChevronRight className="size-4" />
            </WeekNavLink>
            {isDirty ? (
              <>
                <Chip color="warning" size="sm" variant="soft">
                  <Chip.Label>Есть несохранённые правки</Chip.Label>
                </Chip>
                <Button
                  size="sm"
                  type="button"
                  variant="ghost"
                  onPress={() => void handleDiscardDraft()}
                >
                  <ArrowRotateLeft className="size-4" />
                  Сбросить правки
                </Button>
              </>
            ) : null}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              aria-controls={
                expandedKey === MACHINERY_PANEL_KEY ? 'machinery-inline-panel' : undefined
              }
              aria-expanded={expandedKey === MACHINERY_PANEL_KEY}
              isDisabled={selectedPolygonId === null || fillLoading}
              size="sm"
              type="button"
              variant="secondary"
              onPress={handleToggleMachineryPanel}
            >
              <Car className="size-4" />
              Работа техники
            </Button>
            <Button
              isDisabled={fillLoading}
              size="sm"
              type="button"
              variant="secondary"
              onPress={() => setExportModalOpen(true)}
            >
              <FileArrowDown className="size-4" />
              Выгрузить в Excel
            </Button>
            <Button
              isDisabled={selectedPolygonId === null || fillLoading || fillSaving}
              isPending={fillSaving}
              size="sm"
              type="button"
              variant="primary"
              onPress={() => void handleSave()}
            >
              <FloppyDisk className="size-4" />
              Сохранить
            </Button>
          </div>
        </div>

        {fillError ? (
          <p className="text-danger text-sm" role="alert">
            {fillError}
          </p>
        ) : null}

        {errorCell?.message ? (
          <div
            className="border-danger/40 bg-danger/10 text-danger rounded-xl border px-3.5 py-2 text-sm"
            role="alert"
          >
            {errorCell.message}
          </div>
        ) : null}

        {selectedRows.length > 0 ? (
          <TkoFillSelectionBar
            editButtonRef={editTriggerRef}
            selectedCount={selectedRows.length}
            onClear={handleClearSelection}
            onEdit={handleOpenBulkEdit}
          />
        ) : null}

        <div className="flex min-h-0 flex-1 flex-col">
          {fillLoading && !fillData ? (
            <div className="space-y-2 p-2" aria-hidden>
              {Array.from({ length: 10 }).map((_, idx) => (
                <Skeleton key={idx} className="h-9 w-full rounded-lg" />
              ))}
            </div>
          ) : selectedPolygonId === null ? (
            <div className="flex min-h-0 flex-1 items-center justify-center overflow-auto">
              <EmptyState>
                <EmptyState.Header>
                  <EmptyState.Media variant="icon">
                    <GeoPolygons className="size-6" />
                  </EmptyState.Media>
                  <EmptyState.Title>Выберите полигон</EmptyState.Title>
                  <EmptyState.Description>
                    {polygons.length === 0
                      ? 'В системе нет активных полигонов.'
                      : 'Выберите полигон в списке слева для заполнения суточной отчётности.'}
                  </EmptyState.Description>
                </EmptyState.Header>
              </EmptyState>
            </div>
          ) : (
            <form
              className={cn(
                'border-border bg-surface app-scrollbar min-h-0 flex-1 overflow-auto rounded-xl border transition-opacity',
                fillLoading && 'pointer-events-none opacity-60',
              )}
              onSubmit={(event) => {
                event.preventDefault();
                void handleSave();
              }}
            >
              <table className="w-full min-w-[880px] table-fixed border-collapse text-sm">
                <colgroup>
                  <col className="w-[248px]" />
                  {days.map((day) => (
                    <col key={day.date} />
                  ))}
                </colgroup>
                <thead>
                  <tr className="bg-surface-secondary border-separator border-b text-xs font-medium">
                    <th className="bg-surface-secondary border-separator text-foreground sticky top-0 left-0 z-30 border-r px-2.5 py-2 text-left">
                      <div className="flex items-center gap-1.5">
                        <SelectionCheckbox
                          ariaLabel="Выбрать все строки"
                          isIndeterminate={someRowsSelected}
                          isSelected={allRowsSelected}
                          onChange={handleSelectAllRows}
                        />
                        <span>Метрики</span>
                      </div>
                    </th>
                    {days.map((day) => (
                      <th
                        key={day.date}
                        className="bg-surface-secondary border-separator/50 text-foreground sticky top-0 z-20 border-r px-1 py-1.5 text-center last:border-r-0"
                      >
                        <div className="font-semibold">{day.dow}</div>
                        <div className="text-muted font-mono text-[11px] font-normal">
                          {day.short}
                        </div>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {tableBodyItems.map((item) => {
                    if (item.kind === 'machinery-block') {
                      return (
                        <Fragment key="machinery-block">{renderMachineryBlock()}</Fragment>
                      );
                    }

                    if (item.kind === 'timed-panel') {
                      const { metric } = item;
                      return (
                        <ExpandedTimedRow
                          key={`timed-panel-${metric.key}`}
                          days={days}
                          draft={draft}
                          editorRequest={timedEditorRequest}
                          errorCell={errorCell}
                          metric={metric}
                          onChange={(date, value) => handleCellChange(date, metric.key, value)}
                          onCollapse={handleCollapseExpandedPanel}
                        />
                      );
                    }

                    const { row, rowIndex } = item;

                    if (row.kind === 'machinery') {
                      const { vehicle } = row;
                      const rowKey = fillRowKey(row);
                      const fullLabel = `${vehicle.name} (ч)`;
                      const isSelected = selectedRowKeys.has(rowKey);
                      const errId = machineryMetricId(vehicle.id);

                      const machineryRowNode = (
                        <tr
                          key={rowKey}
                          className={cn(
                            'group border-separator border-b transition-colors last:border-b-0',
                            isSelected ? SELECTED_ROW_CLASS : MACHINERY_ROW_CLASS,
                          )}
                        >
                          <td
                            className={cn(
                              'border-separator sticky left-0 z-10 border-r px-2 py-[5px] align-middle font-medium whitespace-nowrap transition-colors',
                              isSelected ? SELECTED_STICKY_CELL_CLASS : MACHINERY_STICKY_CELL_CLASS,
                            )}
                          >
                            {isSelected ? (
                              <span
                                aria-hidden="true"
                                className="bg-accent pointer-events-none absolute inset-y-0 left-0 w-[3px]"
                              />
                            ) : null}
                            <div className="flex min-w-0 items-center gap-1.5">
                              <SelectionCheckbox
                                ariaLabel={`Выделить строку: ${fullLabel}`}
                                isSelected={isSelected}
                                onChange={(checked) => handleToggleRowSelection(rowKey, checked)}
                              />
                              <span
                                className="text-foreground min-w-0 flex-1 truncate"
                                title={fullLabel}
                              >
                                {vehicle.name}
                              </span>
                              {!vehicle.is_active ? (
                                <Chip color="default" size="sm" variant="soft">
                                  <Chip.Label>Неактивна</Chip.Label>
                                </Chip>
                              ) : null}
                            </div>
                          </td>

                          {days.map((day, dayIndex) => {
                            const tabIndex = dayIndex * tableRows.length + rowIndex + 1;
                            const value = machineryDraft[day.date]?.[String(vehicle.id)] ?? '';
                            const isClientInvalid = !parseTkoNumber(value).valid;
                            const isServerInvalid =
                              errorCell?.date === day.date && errorCell?.metric === errId;
                            const isInvalid = isClientInvalid || isServerInvalid;
                            const isUnsaved =
                              value !==
                              (initialMachinerySnapshot[day.date]?.[String(vehicle.id)] ?? '');
                            const refKey = cellKey(day.date, errId);

                            const setRef = (node: HTMLInputElement | null) => {
                              if (node) {
                                inputRefs.current.set(refKey, node);
                              } else {
                                inputRefs.current.delete(refKey);
                              }
                            };

                            return (
                              <td
                                key={day.date}
                                className="border-separator/50 border-r px-1 py-[3px] align-middle last:border-r-0"
                              >
                                <div className="relative" data-unsaved={isUnsaved || undefined}>
                                  <input
                                    ref={setRef}
                                    aria-invalid={isInvalid}
                                    aria-label={`${fullLabel} — ${day.dow} ${day.short}`}
                                    className={cn(
                                      SHEET_INPUT_BASE_CLASS,
                                      'text-right font-mono tabular-nums',
                                      isInvalid
                                        ? SHEET_INPUT_INVALID_CLASS
                                        : SHEET_INPUT_NORMAL_CLASS,
                                    )}
                                    inputMode="decimal"
                                    tabIndex={tabIndex}
                                    title={formatDayCreatorTitle(day)}
                                    type="text"
                                    value={value}
                                    onChange={(e) =>
                                      handleMachineryCellChange(day.date, vehicle.id, e.target.value)
                                    }
                                    onKeyDown={(e) => handleCellKeyDown(e, rowIndex, dayIndex)}
                                    onPaste={(e) => handleCellPaste(e, rowIndex, dayIndex)}
                                  />
                                  {isUnsaved ? (
                                    <span
                                      aria-hidden="true"
                                      className="bg-accent pointer-events-none absolute top-0.5 right-0.5 size-1.5 rounded-full"
                                    />
                                  ) : null}
                                </div>
                              </td>
                            );
                          })}
                        </tr>
                      );

                      return machineryRowNode;
                    }

                    const { metric } = row;
                    const rowKey = metric.key;
                    const isSelected = selectedRowKeys.has(rowKey);
                    const isTimed = TIMED_EVENT_METRIC_KEYS.has(metric.key);
                    const isExpanded = expandedKey === metric.key;
                    const { name: metricName, unit: metricUnit } = splitMetricLabel(metric.label);

                    const metricRowNode = (
                      <tr
                        key={metric.key}
                        className={cn(
                          'group border-separator border-b transition-colors last:border-b-0',
                          isSelected ? SELECTED_ROW_CLASS : 'hover:bg-default/15',
                        )}
                      >
                        <td
                          className={cn(
                            'border-separator sticky left-0 z-10 border-r px-2 py-[5px] align-middle font-medium whitespace-nowrap transition-colors',
                            isSelected ? SELECTED_STICKY_CELL_CLASS : 'bg-surface',
                          )}
                        >
                          {isSelected ? (
                            <span
                              aria-hidden="true"
                              className="bg-accent pointer-events-none absolute inset-y-0 left-0 w-[3px]"
                            />
                          ) : null}
                          <div className="flex min-w-0 items-center gap-1.5">
                            <SelectionCheckbox
                              ariaLabel={`Выделить строку: ${metric.label}`}
                              isSelected={isSelected}
                              onChange={(checked) => handleToggleRowSelection(rowKey, checked)}
                            />
                            {isTimed ? (
                              <button
                                aria-controls={isExpanded ? `timed-panel-${metric.key}` : undefined}
                                aria-expanded={isExpanded}
                                aria-label={`${isExpanded ? 'Свернуть' : 'Развернуть'} «${metric.label}»`}
                                className={cn(
                                  'text-muted hover:bg-default/60 hover:text-foreground inline-flex size-5 shrink-0 cursor-pointer items-center justify-center rounded-md transition-colors',
                                  isExpanded && 'text-accent',
                                )}
                                type="button"
                                onClick={() => handleToggleTimedPanel(metric.key)}
                              >
                                <ChevronDown
                                  aria-hidden="true"
                                  className={cn(
                                    'size-3.5 transition-transform',
                                    !isExpanded && '-rotate-90',
                                  )}
                                />
                              </button>
                            ) : null}
                            <span
                              className="text-foreground min-w-0 flex-1 truncate"
                              title={metric.label}
                            >
                              {metricName}
                              {metricUnit ? (
                                <>
                                  {' '}
                                  <span className="text-muted text-xs font-normal">
                                    ({metricUnit})
                                  </span>
                                </>
                              ) : null}
                            </span>
                          </div>
                        </td>

                        {days.map((day, dayIndex) => {
                          const tabIndex = dayIndex * tableRows.length + rowIndex + 1;
                          const value = draft[day.date]?.[metric.key] ?? '';
                          const isClientInvalid = !isTkoMetricValueValid(metric, value);
                          const isServerInvalid =
                            errorCell?.date === day.date && errorCell?.metric === metric.key;
                          const isInvalid = isClientInvalid || isServerInvalid;
                          const isUnsaved =
                            value !== (initialSnapshot[day.date]?.[metric.key] ?? '');
                          const refKey = cellKey(day.date, metric.key);

                          const setRef = (node: HTMLInputElement | null) => {
                            if (node) {
                              inputRefs.current.set(refKey, node);
                            } else {
                              inputRefs.current.delete(refKey);
                            }
                          };

                          const stateClass = isInvalid
                            ? SHEET_INPUT_INVALID_CLASS
                            : SHEET_INPUT_NORMAL_CLASS;

                          return (
                            <td
                              key={day.date}
                              className="border-separator/50 border-r px-1 py-[3px] align-middle last:border-r-0"
                            >
                              {metric.type === 'num' ? (
                                <div className="relative" data-unsaved={isUnsaved || undefined}>
                                  <input
                                    ref={setRef}
                                    aria-invalid={isInvalid}
                                    aria-label={`${metric.label} — ${day.dow} ${day.short}`}
                                    className={cn(
                                      SHEET_INPUT_BASE_CLASS,
                                      'text-right font-mono tabular-nums',
                                      stateClass,
                                    )}
                                    inputMode="decimal"
                                    tabIndex={tabIndex}
                                    title={formatDayCreatorTitle(day)}
                                    type="text"
                                    value={value}
                                    onChange={(e) =>
                                      handleCellChange(day.date, metric.key, e.target.value)
                                    }
                                    onKeyDown={(e) => handleCellKeyDown(e, rowIndex, dayIndex)}
                                    onPaste={(e) => handleCellPaste(e, rowIndex, dayIndex)}
                                  />
                                  {isUnsaved ? (
                                    <span
                                      aria-hidden="true"
                                      className="bg-accent pointer-events-none absolute top-0.5 right-0.5 size-1.5 rounded-full"
                                    />
                                  ) : null}
                                </div>
                              ) : isTimed ? (
                                <div
                                  className="relative min-w-0"
                                  data-unsaved={isUnsaved || undefined}
                                >
                                  <input
                                    ref={setRef}
                                    aria-label={`${metric.label} — ${day.dow} ${day.short}`}
                                    className={cn(
                                      SHEET_INPUT_BASE_CLASS,
                                      'pe-8',
                                      stateClass,
                                    )}
                                    tabIndex={tabIndex}
                                    title={formatDayCreatorTitle(day)}
                                    type="text"
                                    value={value}
                                    onChange={(e) =>
                                      handleCellChange(day.date, metric.key, e.target.value)
                                    }
                                    onKeyDown={(e) => handleCellKeyDown(e, rowIndex, dayIndex)}
                                    onPaste={(e) => handleCellPaste(e, rowIndex, dayIndex)}
                                  />
                                  <button
                                    aria-label={`Конструктор интервалов «${metric.label}» (${day.dow} ${day.short})`}
                                    className="text-muted hover:bg-default/60 hover:text-foreground absolute top-1/2 right-0.5 inline-flex size-7 -translate-y-1/2 cursor-pointer items-center justify-center rounded-md transition-colors"
                                    tabIndex={-1}
                                    title="Заполнить интервалы времени"
                                    type="button"
                                    onClick={() => handleOpenTimedEditor(metric.key, day.date)}
                                  >
                                    <Clock className="size-3.5" />
                                  </button>
                                  {isUnsaved ? (
                                    <span
                                      aria-hidden="true"
                                      className="bg-accent pointer-events-none absolute top-1 left-0.5 size-1.5 rounded-full"
                                    />
                                  ) : null}
                                </div>
                              ) : (
                                <div className="relative" data-unsaved={isUnsaved || undefined}>
                                  <input
                                    ref={setRef}
                                    aria-label={`${metric.label} — ${day.dow} ${day.short}`}
                                    className={cn(SHEET_INPUT_BASE_CLASS, stateClass)}
                                    tabIndex={tabIndex}
                                    title={formatDayCreatorTitle(day)}
                                    type="text"
                                    value={value}
                                    onChange={(e) =>
                                      handleCellChange(day.date, metric.key, e.target.value)
                                    }
                                    onKeyDown={(e) => handleCellKeyDown(e, rowIndex, dayIndex)}
                                    onPaste={(e) => handleCellPaste(e, rowIndex, dayIndex)}
                                  />
                                  {isUnsaved ? (
                                    <span
                                      aria-hidden="true"
                                      className="bg-accent pointer-events-none absolute top-0.5 right-0.5 size-1.5 rounded-full"
                                    />
                                  ) : null}
                                </div>
                              )}
                            </td>
                          );
                        })}
                      </tr>
                    );

                    return metricRowNode;
                  })}
                </tbody>
              </table>
            </form>
          )}
        </div>
      </div>

      <TkoExportModal
        defaultEndDate={defaultExportEndDate}
        defaultStartDate={defaultExportStartDate}
        hasUnsavedChanges={isDirty}
        isOpen={exportModalOpen}
        onClose={() => setExportModalOpen(false)}
      />

      {bulkEditOpen ? (
        <BulkEditModal
          days={days}
          hasExistingDraftChanges={isDirty}
          rows={bulkEditRows}
          onApply={handleBulkApply}
          onClose={handleCloseBulkEdit}
        />
      ) : null}
    </div>
  );
}
