'use client';

import { useCallback, useEffect, useState } from 'react';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { updateBoardCard } from '@/redux/projects/thunks/cards';
import { CardColorPalette, normalizeCardBorderColor } from '@/features/Projects/ProjectView/Kanban/KanbanCard/CardColorPalette';
import { InfoFieldLabel } from './components/InfoFieldLabel';
import { InfoFieldRow } from './components/InfoFieldRow';

export function EditInfoCardColor() {
  const dispatch = useAppDispatch();
  const card = useAppSelector((state) => state.projects.cardView.data);
  const cardId = useAppSelector((state) => state.projects.cardView.cardId);
  const [borderColor, setBorderColor] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    setBorderColor(normalizeCardBorderColor(card?.borderColor));
  }, [card, cardId]);

  const revertBorderColor = useCallback(() => {
    setBorderColor(normalizeCardBorderColor(card?.borderColor));
  }, [card]);

  const handleBorderColorChange = (nextBorderColor: string) => {
    if (cardId == null || isSaving) return;
    if (normalizeCardBorderColor(card?.borderColor) === nextBorderColor) return;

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
        <CardColorPalette
          activeColor={borderColor || null}
          disabled={isSaving}
          size="field"
          onSelect={handleBorderColorChange}
        />
      </InfoFieldRow>
    </div>
  );
}
