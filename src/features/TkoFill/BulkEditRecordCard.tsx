'use client';

import { ArrowDownToLine, ChevronDown, TrashBin, TriangleExclamation } from '@gravity-ui/icons';
import { Button } from '@heroui/react';
import { type ClipboardEvent } from 'react';

import { ButtonIcon } from '@/components/ButtonIcon';
import { cn } from '@/lib/utils';
import type { TkoFillDay } from '@/types/features/tkoFill';

import type { BulkEditInputKind } from './tkoFillRows';
import { isBulkValueValid } from './tkoFillRows';
import { pluralize } from './utils';

type BulkEditRecordCardProps = {
  rowKey: string;
  title: string;
  inputKind: BulkEditInputKind;
  days: TkoFillDay[];
  values: Record<string, string>;
  baselineValues: Record<string, string>;
  changeCount: number;
  errorCount: number;
  isExpanded: boolean;
  panelId: string;
  fieldIdPrefix: string;
  onChange: (date: string, value: string) => void;
  onPaste: (date: string, event: ClipboardEvent<HTMLInputElement | HTMLTextAreaElement>) => void;
  onToggle: () => void;
  onFillAllDays: (date: string) => void;
  onClearRow: () => void;
};

export function BulkEditRecordCard({
  rowKey,
  title,
  inputKind,
  days,
  values,
  baselineValues,
  changeCount,
  errorCount,
  isExpanded,
  panelId,
  fieldIdPrefix,
  onChange,
  onPaste,
  onToggle,
  onFillAllDays,
  onClearRow,
}: BulkEditRecordCardProps) {
  const allEmpty = days.every((day) => (values[day.date] ?? '') === '');

  return (
    <div className="border-border bg-surface overflow-hidden rounded-xl border transition-colors">
      <button
        aria-controls={panelId}
        aria-expanded={isExpanded}
        className="hover:bg-default/30 flex w-full cursor-pointer items-center gap-2 px-3.5 py-2.5 text-left transition-colors"
        type="button"
        onClick={onToggle}
      >
        <span className="text-foreground min-w-0 flex-1 truncate text-sm font-semibold">
          {title}
        </span>

        <span className="flex shrink-0 flex-wrap items-center justify-end gap-1.5">
          {changeCount > 0 ? (
            <span className="text-accent text-xs font-medium">
              {pluralize(changeCount, ['изменение', 'изменения', 'изменений'])}
            </span>
          ) : null}
          {errorCount > 0 ? (
            <span className="text-danger text-xs font-medium">
              {pluralize(errorCount, ['ошибка', 'ошибки', 'ошибок'])}
            </span>
          ) : null}
          {changeCount === 0 && errorCount === 0 ? (
            <span className="text-muted text-xs">Без изменений</span>
          ) : null}
        </span>

        <span className="border-border bg-surface text-muted inline-flex size-6 shrink-0 items-center justify-center rounded-full border">
          <ChevronDown
            aria-hidden="true"
            className={cn('size-3.5 transition-transform', isExpanded && 'rotate-180')}
          />
        </span>
      </button>

      {isExpanded ? (
        <div
          id={panelId}
          className="border-separator border-t px-3.5 py-3"
          data-row-key={rowKey}
        >
          <div className="mb-2.5 flex justify-end">
            <Button
              isDisabled={allEmpty}
              size="sm"
              type="button"
              variant="ghost"
              className="text-danger hover:bg-danger/10"
              onPress={onClearRow}
            >
              <TrashBin className="size-4" />
              Очистить строку
            </Button>
          </div>

          <div className="grid grid-cols-1 gap-x-3 gap-y-2.5 sm:grid-cols-2">
            {days.map((day) => {
              const value = values[day.date] ?? '';
              const baseline = baselineValues[day.date] ?? '';
              const isChanged = value !== baseline;
              const isInvalid = !isBulkValueValid(inputKind, value);
              const fieldId = `${fieldIdPrefix}-${day.date}`;
              const errorId = `${fieldId}-error`;
              const label = `${day.dow} ${day.short}`;
              const stateClass = isInvalid
                ? 'border-danger bg-danger/5 ring-1 ring-danger/40'
                : isChanged
                  ? 'border-accent bg-accent/5'
                  : 'border-border';

              return (
                <div
                  key={day.date}
                  className={cn('space-y-1', inputKind === 'text' && 'sm:col-span-2')}
                >
                  <div className="flex items-center justify-between gap-1.5">
                    <label
                      className="text-muted text-xs font-medium"
                      htmlFor={fieldId}
                    >
                      {label}
                    </label>
                    <div className="flex items-center gap-0.5">
                      {isChanged ? (
                        <span className="text-accent text-[11px] font-medium">Изменено</span>
                      ) : null}
                      <ButtonIcon
                        className="size-6 min-w-6"
                        isDisabled={value === ''}
                        label={`Применить значение «${label}» ко всем дням строки «${title}»`}
                        size="sm"
                        tooltip="Применить ко всем дням"
                        type="button"
                        variant="ghost"
                        onPress={() => onFillAllDays(day.date)}
                      >
                        <ArrowDownToLine className="size-3.5" />
                      </ButtonIcon>
                    </div>
                  </div>

                  {inputKind === 'number' ? (
                    <input
                      aria-describedby={isInvalid ? errorId : undefined}
                      aria-invalid={isInvalid}
                      aria-label={`${title} — ${label} (массовое редактирование)`}
                      className={cn(
                        'bg-background text-foreground placeholder:text-muted/60 h-8 w-full rounded-lg border px-2 text-right font-mono text-sm tabular-nums transition-colors outline-none focus:border-accent focus:ring-2 focus:ring-accent/25',
                        stateClass,
                      )}
                      id={fieldId}
                      inputMode="decimal"
                      type="text"
                      value={value}
                      onChange={(event) => onChange(day.date, event.target.value)}
                      onPaste={(event) => onPaste(day.date, event)}
                    />
                  ) : (
                    <textarea
                      aria-describedby={isInvalid ? errorId : undefined}
                      aria-invalid={isInvalid}
                      aria-label={`${title} — ${label} (массовое редактирование)`}
                      className={cn(
                        'bg-background text-foreground placeholder:text-muted/60 min-h-14 w-full resize-y rounded-lg border px-2.5 py-1.5 text-sm transition-colors outline-none focus:border-accent focus:ring-2 focus:ring-accent/25',
                        stateClass,
                      )}
                      id={fieldId}
                      rows={2}
                      value={value}
                      onChange={(event) => onChange(day.date, event.target.value)}
                      onPaste={(event) => onPaste(day.date, event)}
                    />
                  )}

                  {isInvalid ? (
                    <p className="text-danger flex items-start gap-1 text-xs" id={errorId}>
                      <TriangleExclamation
                        aria-hidden="true"
                        className="mt-0.5 size-3.5 shrink-0"
                      />
                      <span>Некорректное число</span>
                    </p>
                  ) : null}
                </div>
              );
            })}
          </div>
        </div>
      ) : null}
    </div>
  );
}
