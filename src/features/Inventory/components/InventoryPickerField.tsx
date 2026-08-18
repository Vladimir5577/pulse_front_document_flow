'use client';

import { Pencil } from '@gravity-ui/icons';

import { cn } from '@/lib/utils';

type InventoryPickerFieldProps = {
  id?: string;
  label: string;
  /** Текст выбранного значения; null — ничего не выбрано. */
  value: string | null;
  placeholder?: string;
  hint?: string;
  actionLabel?: string;
  error?: string | null;
  disabled?: boolean;
  /** Для раскладки в сетке формы — например, поле на всю ширину в двух колонках. */
  className?: string;
  onOpen: () => void;
  /** Если задано и есть значение — кнопка «Сбросить» рядом с «Выбрать». */
  onClear?: () => void;
};

/** Поле формы, открывающее модалку выбора: показывает выбранное и кнопку «Изменить». */
export function InventoryPickerField({
  id,
  label,
  value,
  placeholder = 'Не выбрано',
  hint,
  actionLabel = 'Выбрать',
  error,
  disabled = false,
  className,
  onOpen,
  onClear,
}: InventoryPickerFieldProps) {
  return (
    <div
      className={cn(
        'border-border rounded-xl border',
        error && 'border-danger',
        !disabled && 'hover:bg-default/20 cursor-pointer',
        className,
      )}
      id={id}
      onClick={disabled ? undefined : onOpen}
    >
      <div className="rounded-xl px-3 py-3">
        <div className="flex items-center justify-between gap-2">
          <span className="text-foreground text-sm font-medium">{label}</span>
          <div className="flex shrink-0 items-center gap-2">
            {value && onClear ? (
              <button
                className="text-muted hover:text-foreground cursor-pointer text-xs outline-none focus-visible:outline-accent focus-visible:outline-2 disabled:cursor-not-allowed disabled:opacity-60"
                disabled={disabled}
                type="button"
                onClick={(event) => {
                  event.stopPropagation();
                  onClear();
                }}
              >
                Сбросить
              </button>
            ) : null}
            <span className="text-accent inline-flex items-center gap-1 text-xs">
              <Pencil className="size-3.5" />
              {actionLabel}
            </span>
          </div>
        </div>

        {value ? (
          <span className="text-foreground mt-1.5 block truncate text-sm" title={value}>
            {value}
          </span>
        ) : (
          <span className="text-muted mt-1.5 block text-sm">{placeholder}</span>
        )}

        {hint ? <p className="text-muted mt-1 text-xs">{hint}</p> : null}
      </div>

      {error ? (
        <p className="text-danger px-3 pb-2 text-xs" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}
