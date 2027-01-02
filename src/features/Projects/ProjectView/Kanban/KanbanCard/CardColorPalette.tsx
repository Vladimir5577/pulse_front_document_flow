'use client';

import { Check } from '@gravity-ui/icons';

export const CARD_BORDER_COLOR_SWATCH: Record<string, string> = {
  primary: 'var(--analytics-series-blue)',
  success: 'var(--success)',
  warning: 'var(--warning)',
  danger: 'var(--danger)',
  info: 'var(--analytics-series-cyan)',
  dark: 'var(--surface-foreground)',
};

export const CARD_BORDER_COLOR_OPTIONS = [
  { id: '', label: 'Без цвета' },
  { id: 'primary', label: 'Синий' },
  { id: 'info', label: 'Голубой' },
  { id: 'success', label: 'Зелёный' },
  { id: 'warning', label: 'Жёлтый' },
  { id: 'danger', label: 'Красный' },
  { id: 'dark', label: 'Контрастный' },
] as const;

export function resolveCardBorderSwatch(colorId: string): string | undefined {
  return colorId ? CARD_BORDER_COLOR_SWATCH[colorId] : undefined;
}

export function normalizeCardBorderColor(value: string | null | undefined): string {
  return value ?? '';
}

interface CardColorPaletteProps {
  activeColor: string | null;
  disabled?: boolean;
  /** `menu` — компактная палитра в dropdown; `field` — крупные кнопки в сайдбаре. */
  size?: 'menu' | 'field';
  onSelect: (colorId: string) => void;
}

export function CardColorPalette({
  activeColor,
  disabled = false,
  size = 'menu',
  onSelect,
}: CardColorPaletteProps) {
  const normalizedActive = normalizeCardBorderColor(activeColor);
  const isField = size === 'field';

  return (
    <div
      className={
        isField
          ? 'flex flex-wrap items-center gap-2'
          : 'ml-[-5px] flex items-center gap-2 overflow-x-auto p-[5px]'
      }
      onPointerDown={(event) => event.stopPropagation()}
      onClick={(event) => event.stopPropagation()}
    >
      {CARD_BORDER_COLOR_OPTIONS.map((option) => {
        const isActive = option.id === normalizedActive;
        const swatchColor = resolveCardBorderSwatch(option.id);

        if (isField) {
          return (
            <button
              key={option.id || 'none'}
              type="button"
              aria-label={option.label}
              aria-pressed={isActive}
              disabled={disabled}
              title={option.label}
              className={`flex size-8 items-center justify-center rounded-full border-2 transition-colors ${
                isActive ? 'border-accent' : 'border-separator hover:border-default'
              } ${disabled ? 'cursor-not-allowed opacity-50' : 'cursor-pointer'}`}
              onClick={() => onSelect(option.id)}
            >
              {option.id ? (
                <span className="size-5 rounded-full" style={{ backgroundColor: swatchColor }} />
              ) : (
                <span className="text-muted text-xs">✕</span>
              )}
            </button>
          );
        }

        return (
          <button
            key={option.id || 'none'}
            type="button"
            aria-label={option.label}
            title={option.label}
            className={`flex size-6 shrink-0 items-center justify-center rounded-full transition-[transform,box-shadow,opacity] ${
              isActive ? 'ring-accent ring-2 ring-offset-1' : ''
            } ${
              option.id
                ? ''
                : 'border-separator text-muted border border-dashed bg-transparent'
            } ${
              disabled
                ? 'cursor-not-allowed opacity-50'
                : 'cursor-pointer hover:scale-110 hover:opacity-90 hover:shadow-surface'
            }`}
            style={swatchColor ? { backgroundColor: swatchColor } : undefined}
            disabled={disabled}
            onClick={(event) => {
              event.preventDefault();
              event.stopPropagation();
              onSelect(option.id);
            }}
          >
            {isActive ? (
              option.id ? (
                <Check className="size-4 rounded-full bg-background p-0.5 text-foreground" />
              ) : (
                <span className="text-xs">✕</span>
              )
            ) : !option.id ? (
              <span className="text-xs">✕</span>
            ) : null}
          </button>
        );
      })}
    </div>
  );
}
