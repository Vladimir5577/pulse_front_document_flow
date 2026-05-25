'use client';

import { useCallback, useEffect, useState } from 'react';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { updateBoardCard } from '@/redux/projects/projectsThunkCards';
import { InfoFieldLabel } from './components/InfoFieldLabel';
import { InfoFieldRow } from './components/InfoFieldRow';

const BORDER_COLORS = [
  { id: '', label: 'Без цвета' },
  { id: 'primary', label: 'Синий' },
  { id: 'success', label: 'Зелёный' },
  { id: 'warning', label: 'Жёлтый' },
  { id: 'danger', label: 'Красный' },
  { id: 'info', label: 'Голубой' },
  { id: 'dark', label: 'Контрастный' },
] as const;

const BORDER_COLOR_SWATCH: Record<string, string> = {
  primary: 'var(--color-accent)',
  success: 'var(--color-success)',
  warning: 'var(--color-warning)',
  danger: 'var(--color-danger)',
  info: 'var(--chart-4)',
  dark: 'var(--surface-foreground)',
};

function normalizeBorderColor(value: string | null | undefined): string {
  return value ?? '';
}

export function EditInfoCardColor() {
  const dispatch = useAppDispatch();
  const card = useAppSelector((state) => state.projects.cardView.data);
  const cardId = useAppSelector((state) => state.projects.cardView.cardId);
  const [borderColor, setBorderColor] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    setBorderColor(normalizeBorderColor(card?.borderColor));
  }, [card, cardId]);

  const revertBorderColor = useCallback(() => {
    setBorderColor(normalizeBorderColor(card?.borderColor));
  }, [card]);

  const handleBorderColorChange = (nextBorderColor: string) => {
    if (cardId == null || isSaving) return;
    if (normalizeBorderColor(card?.borderColor) === nextBorderColor) return;

    setBorderColor(nextBorderColor);
    setIsSaving(true);
    void (async () => {
      try {
        await dispatch(updateBoardCard(cardId, { borderColor: nextBorderColor || null }));
      } catch {
        revertBorderColor();
      } finally {
        setIsSaving(false);
      }
    })();
  };

  return (
    <div>
      <InfoFieldLabel>Цвет карточки</InfoFieldLabel>
      <InfoFieldRow isSaving={isSaving}>
        <div className="flex flex-wrap items-center gap-2">
          {BORDER_COLORS.map((option) => {
            const isSelected = borderColor === option.id;
            const swatchColor = option.id ? BORDER_COLOR_SWATCH[option.id] : undefined;
            return (
              <button
                key={option.id || 'none'}
                type="button"
                aria-label={option.label}
                aria-pressed={isSelected}
                disabled={isSaving}
                title={option.label}
                className={`flex size-8 items-center justify-center rounded-full border-2 transition-colors ${
                  isSelected ? 'border-accent' : 'border-separator hover:border-default'
                } ${isSaving ? 'cursor-not-allowed opacity-50' : 'cursor-pointer'}`}
                onClick={() => handleBorderColorChange(option.id)}
              >
                {option.id ? (
                  <span
                    className="size-5 rounded-full"
                    style={{ backgroundColor: swatchColor }}
                  />
                ) : (
                  <span className="text-muted text-xs">✕</span>
                )}
              </button>
            );
          })}
        </div>
      </InfoFieldRow>
    </div>
  );
}
