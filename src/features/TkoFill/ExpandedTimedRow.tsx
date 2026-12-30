'use client';

import { ChevronUp, Plus, TrashBin } from '@gravity-ui/icons';
import { Button } from '@heroui/react';
import {
  type KeyboardEvent,
  useCallback,
  useEffect,
  useRef,
  useState,
} from 'react';

import { ButtonIcon } from '@/components/ButtonIcon';
import { cn } from '@/lib/utils';
import type { TkoFillDay, TkoFillMetric } from '@/types/features/tkoFill';

import type { DraftGrid, ErrorCell, TimedEditorRequest } from './tkoFillRows';
import { maskTimeInput, parseTimedEvents, serializeTimedEvents } from './utils';

type EditableTimedRow = {
  id: number;
  text: string;
  from: string;
  to: string;
};

type TimedEditorState = {
  date: string;
  rows: EditableTimedRow[];
  initialValue: string;
  edited: boolean;
};

type ExpandedTimedRowProps = {
  metric: TkoFillMetric;
  days: TkoFillDay[];
  draft: DraftGrid;
  errorCell: ErrorCell | null;
  editorRequest: TimedEditorRequest | null;
  onChange: (date: string, value: string) => void;
  onCollapse: () => void;
};

function pickDefaultTimedDay(
  days: TkoFillDay[],
  draft: DraftGrid,
  metricKey: string,
): string | null {
  const withValue = days.find((day) => (draft[day.date]?.[metricKey] ?? '').trim() !== '');
  return withValue?.date ?? days[0]?.date ?? null;
}

export function ExpandedTimedRow({
  metric,
  days,
  draft,
  errorCell,
  editorRequest,
  onChange,
  onCollapse,
}: ExpandedTimedRowProps) {
  const nextIdRef = useRef(1);
  const lastRequestTokenRef = useRef<number | null>(editorRequest?.token ?? null);
  const lastEmittedRef = useRef<{ date: string; value: string } | null>(null);
  const firstEditorFieldRef = useRef<HTMLInputElement | null>(null);
  const dayTabRefs = useRef<Map<string, HTMLButtonElement>>(new Map());

  const makeRow = useCallback((text = '', from = '', to = ''): EditableTimedRow => {
    const id = nextIdRef.current++;
    return { id, text, from, to };
  }, []);

  const createEditor = useCallback(
    (date: string, rawValue: string): TimedEditorState => {
      const parsed = parseTimedEvents(rawValue);
      const rows =
        parsed.length > 0
          ? parsed.map((item) => makeRow(item.text, item.from, item.to))
          : [makeRow()];
      return { date, rows, initialValue: rawValue, edited: false };
    },
    [makeRow],
  );

  const [editor, setEditor] = useState<TimedEditorState | null>(() => {
    const initialDate = editorRequest?.date ?? pickDefaultTimedDay(days, draft, metric.key);
    if (!initialDate) return null;
    const raw = draft[initialDate]?.[metric.key] ?? '';
    const parsed = parseTimedEvents(raw);
    const rows: EditableTimedRow[] =
      parsed.length > 0
        ? parsed.map((item, index) => ({
          id: -(index + 1),
          text: item.text,
          from: item.from,
          to: item.to,
        }))
        : [{ id: -1, text: '', from: '', to: '' }];
    return { date: initialDate, rows, initialValue: raw, edited: false };
  });

  const [focusNonce, setFocusNonce] = useState(0);

  const startEditor = useCallback(
    (date: string, rawValue: string) => {
      lastEmittedRef.current = { date, value: rawValue };
      setEditor((prev) => (prev?.date === date ? prev : createEditor(date, rawValue)));
    },
    [createEditor],
  );

  const activeDate = editor?.date ?? null;
  const activeDraftValue = activeDate ? (draft[activeDate]?.[metric.key] ?? '') : '';

  useEffect(() => {
    if (!activeDate) return;
    if (!lastEmittedRef.current) {
      lastEmittedRef.current = { date: activeDate, value: activeDraftValue };
      return;
    }
    if (
      lastEmittedRef.current.date === activeDate &&
      lastEmittedRef.current.value === activeDraftValue
    ) {
      return;
    }
    lastEmittedRef.current = { date: activeDate, value: activeDraftValue };
    setEditor((prev) => {
      if (!prev || prev.date !== activeDate) return prev;
      if (serializeTimedEvents(prev.rows) === activeDraftValue) return prev;
      return createEditor(activeDate, activeDraftValue);
    });
  }, [activeDate, activeDraftValue, createEditor]);

  useEffect(() => {
    if (!editorRequest) return;
    if (lastRequestTokenRef.current === editorRequest.token) return;
    lastRequestTokenRef.current = editorRequest.token;
    startEditor(editorRequest.date, draft[editorRequest.date]?.[metric.key] ?? '');
    setFocusNonce((prev) => prev + 1);
  }, [draft, editorRequest, metric.key, startEditor]);

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => {
      firstEditorFieldRef.current?.focus();
      firstEditorFieldRef.current?.select();
    });
    return () => window.cancelAnimationFrame(frame);
  }, [focusNonce]);

  const commitRows = useCallback(
    (nextRows: EditableTimedRow[]) => {
      if (!editor) return;
      const serialized = serializeTimedEvents(nextRows);
      lastEmittedRef.current = { date: editor.date, value: serialized };
      setEditor({ ...editor, rows: nextRows, edited: true });
      onChange(editor.date, serialized);
    },
    [editor, onChange],
  );

  const handleFieldChange = useCallback(
    (id: number, field: 'text' | 'from' | 'to', rawValue: string) => {
      if (!editor) return;
      const value = field === 'text' ? rawValue : maskTimeInput(rawValue);
      commitRows(
        editor.rows.map((row) => (row.id === id ? { ...row, [field]: value } : row)),
      );
    },
    [commitRows, editor],
  );

  const handleAdd = useCallback(() => {
    if (!editor) return;
    commitRows([...editor.rows, makeRow()]);
  }, [commitRows, editor, makeRow]);

  const handleRemove = useCallback(
    (id: number) => {
      if (!editor) return;
      const nextRows = editor.rows.filter((row) => row.id !== id);
      commitRows(nextRows.length > 0 ? nextRows : [makeRow()]);
    },
    [commitRows, editor, makeRow],
  );

  const handleApply = useCallback(() => {
    if (!editor) return;
    onCollapse();
  }, [editor, onCollapse]);

  const handleCancel = useCallback(() => {
    if (!editor) return;
    const currentValue = draft[editor.date]?.[metric.key] ?? '';
    lastEmittedRef.current = { date: editor.date, value: editor.initialValue };
    if (currentValue !== editor.initialValue) {
      onChange(editor.date, editor.initialValue);
    }
    setEditor(createEditor(editor.date, editor.initialValue));
  }, [createEditor, draft, editor, metric.key, onChange]);

  const handleDaySelect = useCallback(
    (date: string) => {
      if (editor?.date === date) return;
      startEditor(date, draft[date]?.[metric.key] ?? '');
    },
    [draft, editor?.date, metric.key, startEditor],
  );

  const handleDayTabKeyDown = useCallback(
    (event: KeyboardEvent<HTMLButtonElement>, currentIndex: number) => {
      if (days.length === 0) return;
      let nextIndex: number | null = null;
      if (event.key === 'ArrowRight') {
        nextIndex = (currentIndex + 1) % days.length;
      } else if (event.key === 'ArrowLeft') {
        nextIndex = (currentIndex - 1 + days.length) % days.length;
      } else if (event.key === 'Home') {
        nextIndex = 0;
      } else if (event.key === 'End') {
        nextIndex = days.length - 1;
      }
      if (nextIndex === null) return;
      const nextDay = days[nextIndex];
      if (!nextDay) return;
      event.preventDefault();
      handleDaySelect(nextDay.date);
      window.requestAnimationFrame(() => dayTabRefs.current.get(nextDay.date)?.focus());
    },
    [days, handleDaySelect],
  );

  const activeDay = editor ? days.find((day) => day.date === editor.date) : null;
  const activeDayError =
    editor && errorCell?.date === editor.date && errorCell.metric === metric.key
      ? errorCell
      : null;
  const hasLocalChanges = editor?.edited ?? false;
  const panelId = `timed-panel-${metric.key}`;
  const editorPanelId = `timed-editor-panel-${metric.key}`;
  const activeTabId = activeDay ? `timed-day-tab-${metric.key}-${activeDay.date}` : undefined;

  return (
    <tr id={panelId} className="border-separator border-b last:border-b-0">
      <td className="p-0 align-top" colSpan={days.length + 1}>
        <div className="sticky left-0 w-[100cqw] max-w-full">
          <div className="bg-surface border-separator max-h-[55vh] space-y-2.5 overflow-y-auto border-b p-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex min-w-0 items-center gap-2">
                <span className="text-foreground text-xs font-semibold">
                  Конструктор интервалов
                </span>
                <span className="text-muted truncate text-xs">{metric.label}</span>
              </div>

              <div className="flex min-w-0 flex-wrap items-center justify-end gap-1.5">
                <div
                  aria-label="День недели"
                  className="bg-default/40 flex max-w-full items-center gap-0.5 overflow-x-auto rounded-lg p-0.5"
                  role="tablist"
                >
                  {days.map((day, index) => {
                    const isActive = editor?.date === day.date;
                    const raw = draft[day.date]?.[metric.key] ?? '';
                    const hasValue = raw.trim() !== '';
                    const hasError =
                      errorCell?.date === day.date && errorCell.metric === metric.key;

                    return (
                      <button
                        key={day.date}
                        ref={(node) => {
                          if (node) {
                            dayTabRefs.current.set(day.date, node);
                          } else {
                            dayTabRefs.current.delete(day.date);
                          }
                        }}
                        aria-controls={isActive ? editorPanelId : undefined}
                        aria-selected={isActive}
                        className={cn(
                          'inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-md px-2 py-1 text-xs whitespace-nowrap transition-colors outline-none focus-visible:ring-2 focus-visible:ring-accent/40',
                          isActive
                            ? 'bg-surface text-foreground font-semibold shadow-xs'
                            : 'text-muted hover:bg-surface/60 hover:text-foreground',
                        )}
                        id={`timed-day-tab-${metric.key}-${day.date}`}
                        role="tab"
                        tabIndex={isActive ? 0 : -1}
                        type="button"
                        onClick={() => handleDaySelect(day.date)}
                        onKeyDown={(event) => handleDayTabKeyDown(event, index)}
                      >
                        <span
                          aria-hidden="true"
                          className={cn(
                            'size-1.5 shrink-0 rounded-full',
                            hasError ? 'bg-danger' : hasValue ? 'bg-success' : 'bg-transparent',
                          )}
                        />
                        <span>{day.dow}</span>
                        <span className="hidden md:inline">{day.short}</span>
                      </button>
                    );
                  })}
                </div>

                <ButtonIcon
                  label={`Свернуть панель интервалов «${metric.label}»`}
                  size="sm"
                  tooltip="Свернуть"
                  type="button"
                  variant="ghost"
                  onPress={onCollapse}
                >
                  <ChevronUp className="size-4" />
                </ButtonIcon>
              </div>
            </div>

            {activeDayError?.message ? (
              <p className="text-danger text-xs" role="alert">
                {activeDayError.message}
              </p>
            ) : null}

            {editor ? (
              <div
                aria-labelledby={activeTabId}
                className="space-y-2"
                id={editorPanelId}
                role="tabpanel"
              >
                <div className="border-border overflow-x-auto rounded-lg border">
                  <table className="w-full min-w-[460px] border-collapse text-left text-sm">
                    <thead>
                      <tr className="bg-surface-secondary border-separator text-muted border-b text-xs font-medium">
                        <th className="px-2 py-1.5 font-medium">Описание</th>
                        <th className="w-24 px-2 py-1.5 font-medium">С</th>
                        <th className="w-24 px-2 py-1.5 font-medium">По</th>
                        <th className="w-9 px-1 py-1.5" />
                      </tr>
                    </thead>
                    <tbody>
                      {editor.rows.map((row) => (
                        <tr
                          key={row.id}
                          className="border-separator/60 border-b last:border-b-0"
                        >
                          <td className="px-1.5 py-1">
                            <input
                              ref={
                                editor.rows[0]?.id === row.id ? firstEditorFieldRef : undefined
                              }
                              aria-label="Описание"
                              className="bg-background text-foreground placeholder:text-muted/60 h-8 w-full rounded-md border border-transparent px-2 text-sm transition-colors outline-none hover:border-border focus:border-accent focus:ring-2 focus:ring-accent/25"
                              placeholder={`Например, ${metric.label.toLowerCase()}`}
                              type="text"
                              value={row.text}
                              onChange={(event) =>
                                handleFieldChange(row.id, 'text', event.target.value)
                              }
                              onKeyDown={(event) => {
                                if (event.key === 'Enter') event.preventDefault();
                              }}
                            />
                          </td>
                          <td className="px-1.5 py-1">
                            <input
                              aria-label="С (ЧЧ:ММ)"
                              className="bg-background text-foreground placeholder:text-muted/60 h-8 w-full rounded-md border border-transparent px-2 text-center font-mono text-sm tabular-nums transition-colors outline-none hover:border-border focus:border-accent focus:ring-2 focus:ring-accent/25"
                              inputMode="numeric"
                              maxLength={5}
                              placeholder="00:00"
                              type="text"
                              value={row.from}
                              onChange={(event) =>
                                handleFieldChange(row.id, 'from', event.target.value)
                              }
                              onKeyDown={(event) => {
                                if (event.key === 'Enter') event.preventDefault();
                              }}
                            />
                          </td>
                          <td className="px-1.5 py-1">
                            <input
                              aria-label="По (ЧЧ:ММ)"
                              className="bg-background text-foreground placeholder:text-muted/60 h-8 w-full rounded-md border border-transparent px-2 text-center font-mono text-sm tabular-nums transition-colors outline-none hover:border-border focus:border-accent focus:ring-2 focus:ring-accent/25"
                              inputMode="numeric"
                              maxLength={5}
                              placeholder="00:00"
                              type="text"
                              value={row.to}
                              onChange={(event) =>
                                handleFieldChange(row.id, 'to', event.target.value)
                              }
                              onKeyDown={(event) => {
                                if (event.key === 'Enter') event.preventDefault();
                              }}
                            />
                          </td>
                          <td className="px-1 py-1 text-center">
                            <ButtonIcon
                              label="Удалить интервал"
                              size="sm"
                              type="button"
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

                <div className="flex flex-wrap items-center justify-between gap-2">
                  <Button size="sm" type="button" variant="secondary" onPress={handleAdd}>
                    <Plus className="size-4" />
                    Добавить интервал
                  </Button>
                  <div className="flex items-center gap-1.5">
                    <Button
                      isDisabled={!hasLocalChanges}
                      size="sm"
                      type="button"
                      variant="tertiary"
                      onPress={handleCancel}
                    >
                      Отмена
                    </Button>
                    <Button
                      size="sm"
                      type="button"
                      variant="primary"
                      onPress={handleApply}
                    >
                      Применить
                    </Button>
                  </div>
                </div>
              </div>
            ) : (
              <p className="text-muted text-xs">Нет дней для заполнения.</p>
            )}
          </div>
        </div>
      </td>
    </tr>
  );
}
