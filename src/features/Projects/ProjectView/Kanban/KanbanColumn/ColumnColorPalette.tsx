'use client';

import { Check } from '@gravity-ui/icons';
import { KANBAN_COLOR_OPTIONS, resolveColor } from '../../../utils/columnColor';

interface ColumnColorPaletteProps {
  activeColor: string;
  disabled?: boolean;
  onSelect: (colorId: string) => void;
}

export function ColumnColorPalette({ activeColor, disabled = false, onSelect }: ColumnColorPaletteProps) {
  return (
    <div
      className="grid w-fit grid-cols-8 gap-1.5 p-[5px] ml-[-5px]"
      onPointerDown={(event) => event.stopPropagation()}
    >
      {KANBAN_COLOR_OPTIONS.map((option) => {
        const optionColor = resolveColor(option.id);
        const isActive = option.id === activeColor;
        return (
          <button
            key={option.id}
            type="button"
            aria-label={option.label}
            title={option.label}
            className={`flex size-6 shrink-0 items-center justify-center rounded-full transition-[transform,box-shadow,opacity] ${
              isActive ? 'ring-accent ring-2 ring-offset-1' : ''
            } ${
              disabled
                ? 'cursor-not-allowed opacity-50'
                : 'cursor-pointer hover:scale-110 hover:opacity-90 hover:shadow-surface'
            }`}
            style={{ backgroundColor: optionColor }}
            disabled={disabled}
            onClick={(event) => {
              event.preventDefault();
              event.stopPropagation();
              onSelect(option.id);
            }}
          >
            {isActive ? <Check className="size-4 rounded-full bg-background p-0.5 text-foreground" /> : null}
          </button>
        );
      })}
    </div>
  );
}
