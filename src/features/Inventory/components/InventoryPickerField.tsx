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
}: InventoryPickerFieldProps) {
  return (
    <div
      className={cn('border-border rounded-xl border', error && 'border-danger', className)}
      id={id}
    >
      <button
        className="hover:bg-default/20 focus-visible:outline-accent w-full cursor-pointer rounded-xl px-3 py-3 text-left outline-none focus-visible:outline-2 disabled:cursor-not-allowed disabled:opacity-60"
        disabled={disabled}
        title="Нажмите, чтобы изменить"
        type="button"
        onClick={onOpen}
      >
        <div className="flex items-center justify-between gap-2">
          <span className="text-foreground text-sm font-medium">{label}</span>
          <span className="text-accent inline-flex shrink-0 items-center gap-1 text-xs">
            <Pencil className="size-3.5" />
            {actionLabel}
          </span>
        </div>

        <div className="mt-1.5 min-w-0">
          {value ? (
            <span className="text-foreground block truncate text-sm" title={value}>
              {value}
            </span>
          ) : (
            <span className="text-muted text-sm">{placeholder}</span>
          )}
        </div>

        {hint ? <p className="text-muted mt-1 text-xs">{hint}</p> : null}
      </button>

      {error ? (
        <p className="text-danger px-3 pb-2 text-xs" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}
