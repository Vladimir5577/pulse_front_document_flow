'use client';

import { Xmark } from '@gravity-ui/icons';
import { Button, Spinner, Tabs } from '@heroui/react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import {
  closeBoardCardView,
  updateBoardCard,
  type UpdateBoardCardPayload,
} from '@/redux/projects/projectsThunk';
import { columnColorMix, resolveColor } from '../../utils/columnColor';
import { EditDescription, type EditDescriptionHandle } from './EditDescription';
import { EditInfo, type EditInfoHandle } from './EditInfo';
import { EditTitle, type EditTitleHandle } from './EditTitle';

export function EditDialog() {
  const dispatch = useAppDispatch();
  const cardId = useAppSelector((state) => state.projects.cardView.cardId);
  const card = useAppSelector((state) => state.projects.cardView.data);
  const loading = useAppSelector((state) => state.projects.cardView.loading);
  const error = useAppSelector((state) => state.projects.cardView.error);
  const columnHeaderColor = useAppSelector((state) => {
    if (!card) return null;
    return (
      state.projects.boardView.data?.columns.find((column) => column.id === card.columnId)
        ?.headerColor ?? null
    );
  });

  const [isSaving, setIsSaving] = useState(false);
  const [isMounted, setIsMounted] = useState(false);
  const [formRevision, setFormRevision] = useState(0);

  const titleRef = useRef<EditTitleHandle>(null);
  const descriptionRef = useRef<EditDescriptionHandle>(null);
  const infoRef = useRef<EditInfoHandle>(null);

  const bumpFormRevision = useCallback(() => {
    setFormRevision((r) => r + 1);
  }, []);

  const isOpen = cardId != null;

  useEffect(() => {
    setIsMounted(true);
  }, []);

  const isDirty = formRevision >= 0 &&
    ((titleRef.current?.hasChanges() ?? false) || // eslint-disable-line react-hooks/refs
      (descriptionRef.current?.hasChanges() ?? false) || // eslint-disable-line react-hooks/refs
      (infoRef.current?.hasChanges() ?? false)); // eslint-disable-line react-hooks/refs

  const handleSave = useCallback(async () => {
    if (cardId == null || !card || isSaving) return;

    const title = titleRef.current;
    const description = descriptionRef.current;
    const info = infoRef.current;
    if (!title?.hasChanges() && !description?.hasChanges() && !info?.hasChanges()) return;

    setIsSaving(true);
    try {
      const patch: UpdateBoardCardPayload = {};
      if (title?.hasChanges()) patch.title = title.getValue();
      if (description?.hasChanges()) patch.description = description.getValue();
      Object.assign(patch, info?.getPatch() ?? {});

      await dispatch(updateBoardCard(cardId, patch));
      title?.markClean();
      description?.markClean();
      info?.markClean();
      setFormRevision((r) => r + 1);
    } finally {
      setIsSaving(false);
    }
  }, [card, cardId, dispatch, isSaving]);

  const handleClose = () => {
    dispatch(closeBoardCardView());
  };

  if (!isOpen || !isMounted) {
    return null;
  }

  return createPortal(
    <aside
      aria-labelledby="card-dialog-title"
      className="border-separator bg-background fixed inset-y-0 right-0 z-40 flex min-h-0 w-[420px] max-w-[40vw] flex-col overflow-hidden border-l shadow-sm"
    >
      <div className="min-h-0 flex-1 overflow-y-auto">
        <div className="flex flex-col gap-4 px-4 py-4">
          <div className="flex items-center gap-2">
            <Button
              isIconOnly
              aria-label="Закрыть"
              size="sm"
              variant="primary"
              onPress={handleClose}
            >
              <Xmark className="size-4" />
            </Button>
          </div>

          {loading ? (
            <div className="flex justify-center py-8">
              <Spinner color="accent" size="lg" />
            </div>
          ) : error ? (
            <p className="text-danger text-sm">{error}</p>
          ) : (
            <>
              <div className="flex flex-col gap-1">
                <EditTitle
                  ref={titleRef}
                  card={card}
                  cardId={cardId}
                  disabled={isSaving}
                  onHasChangesChange={bumpFormRevision}
                />
                {card?.columnTitle && columnHeaderColor && (
                  <span
                    className="inline-flex w-fit items-center gap-2 rounded-[calc(var(--radius)*infinity)] px-3 py-1 text-sm"
                    style={{
                      backgroundColor: columnColorMix(resolveColor(columnHeaderColor), 35),
                    }}
                  >
                    <span
                      className="size-2 shrink-0 rounded-full"
                      style={{ backgroundColor: resolveColor(columnHeaderColor) }}
                    />
                    {card.columnTitle}
                  </span>
                )}
              </div>

              {card && (
                <>
                  <Tabs className="w-full" defaultSelectedKey="description" variant="secondary">
                    <Tabs.ListContainer>
                      <Tabs.List aria-label="Разделы задачи">
                        <Tabs.Tab id="description">
                          Описание
                          <Tabs.Indicator />
                        </Tabs.Tab>
                        <Tabs.Tab id="info">
                          Инфо
                          <Tabs.Indicator />
                        </Tabs.Tab>
                      </Tabs.List>
                    </Tabs.ListContainer>
                    <Tabs.Panel id="description">
                      <EditDescription
                        ref={descriptionRef}
                        card={card}
                        cardId={cardId}
                        onHasChangesChange={bumpFormRevision}
                      />
                    </Tabs.Panel>
                    <Tabs.Panel id="info">
                      <EditInfo
                        ref={infoRef}
                        card={card}
                        cardId={cardId}
                        disabled={isSaving}
                        onHasChangesChange={bumpFormRevision}
                      />
                    </Tabs.Panel>
                  </Tabs>

                  <Button
                    className="w-full"
                    isDisabled={!isDirty || isSaving}
                    variant="primary"
                    onPress={() => void handleSave()}
                  >
                    {isSaving ? <Spinner color="current" size="sm"/> : 'Сохранить'}
                  </Button>
                </>
              )}
            </>
          )}
        </div>
      </div>
    </aside>,
    document.body,
  );
}
