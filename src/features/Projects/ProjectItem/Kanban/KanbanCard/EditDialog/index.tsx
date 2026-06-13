'use client';

import { Xmark } from '@gravity-ui/icons';
import { Button, Spinner, Tabs } from '@heroui/react';
import { Resizable } from '@heroui-pro/react';
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { closeBoardCardView } from '@/redux/projects/projectsThunkCards';
import { columnColorMix, resolveColor } from '../../utils/columnColor';
import { ButtonIcon } from '@/components/ButtonIcon';
import { EditAttachments } from './EditAttachments';
import { EditChat } from './Comments';
import { EditDescription } from './EditDescription';
import { EditInfo } from './EditInfo';
import { EditTitle } from './EditTitle';
import { EditSubtasks } from './Subtasks';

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

  const [isMounted, setIsMounted] = useState(false);
  const [selectedTab, setSelectedTab] = useState<string>('comments');
  const commentsPanelRef = useRef<HTMLDivElement>(null);

  const isOpen = cardId != null;

  useEffect(() => {
    setIsMounted(true);
  }, []);

  useEffect(() => {
    setSelectedTab('comments');
  }, [cardId]);

  const handleClose = () => {
    dispatch(closeBoardCardView());
  };

  if (!isMounted) {
    return null;
  }

  return createPortal(
    <>
      {isOpen && cardId != null && (
        <Resizable
          autoSaveId="projects:kanban-card-edit"
          className={`pointer-events-none fixed inset-0 z-40 h-full w-full${isOpen ? '' : ' invisible'}`}
          orientation="horizontal"
        >
          <Resizable.Panel id="kanban-card-edit-spacer" className="pointer-events-none min-h-0">
            <div aria-hidden className="h-full w-full" />
          </Resizable.Panel>
          <Resizable.Handle
            aria-label="Изменить ширину панели"
            className={isOpen ? 'pointer-events-auto' : undefined}
            type="line"
            withIndicator
          />
          <Resizable.Panel
            id="kanban-card-edit"
            className={`glass-panel border-separator bg-background flex min-h-0 flex-col overflow-hidden! border-l shadow-sm${isOpen ? ' pointer-events-auto' : ''}`}
            defaultSize="420px"
            maxSize="50vw"
            minSize="320px"
          >
            <aside
              key={cardId}
              aria-labelledby="card-dialog-title"
              className="flex min-h-0 flex-1 flex-col overflow-hidden"
            >
              <div className="min-h-0 flex-1 overflow-y-auto">
                <div className="flex flex-col gap-4 px-4 py-4 max-h-full">
                  <div className="flex items-center gap-2">
                    <ButtonIcon
                      label="Закрыть редактор задачи"
                      size="sm"
                      variant="primary"
                      onPress={handleClose}
                    >
                      <Xmark className="size-4" />
                    </ButtonIcon>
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
                        <EditTitle card={card} cardId={cardId} />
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
                          <Tabs
                            className="w-full overflow-y-auto"
                            selectedKey={selectedTab}
                            variant="secondary"
                            onSelectionChange={(key) => {
                              if (key == null) return;
                              setSelectedTab(String(key));
                            }}
                          >
                            <Tabs.ListContainer>
                              <Tabs.List aria-label="Разделы задачи" className="bg-transparent">
                                <Tabs.Tab id="comments">
                                  Комментарии
                                  <Tabs.Indicator />
                                </Tabs.Tab>
                                <Tabs.Tab id="description">
                                  Описание
                                  <Tabs.Indicator />
                                </Tabs.Tab>
                                <Tabs.Tab id="subtasks">
                                  Подзадачи
                                  <Tabs.Indicator />
                                </Tabs.Tab>
                                <Tabs.Tab id="info">
                                  Параметры
                                  <Tabs.Indicator />
                                </Tabs.Tab>
                              </Tabs.List>
                            </Tabs.ListContainer>
                            <Tabs.Panel
                              ref={commentsPanelRef}
                              id="comments"
                              className="p-1 overflow-y-auto"
                            >
                              {selectedTab === 'comments' ? (
                                <EditChat
                                  card={card}
                                  cardId={cardId}
                                  scrollContainerRef={commentsPanelRef}
                                />
                              ) : null}
                            </Tabs.Panel>
                            <Tabs.Panel id="description" className="p-1 overflow-y-auto">
                              {selectedTab === 'description' ? (
                                <div className="flex flex-col gap-4">
                                  <EditDescription card={card} cardId={cardId} />
                                  <EditAttachments card={card} cardId={cardId} />
                                </div>
                              ) : null}
                            </Tabs.Panel>
                            <Tabs.Panel id="subtasks" className="p-1 overflow-y-auto">
                              {selectedTab === 'subtasks' ? (
                                <EditSubtasks card={card} cardId={cardId} />
                              ) : null}
                            </Tabs.Panel>
                            <Tabs.Panel id="info" className="p-1 overflow-y-auto">
                              {selectedTab === 'info' ? <EditInfo /> : null}
                            </Tabs.Panel>
                          </Tabs>
                        </>
                      )}
                    </>
                  )}
                </div>
              </div>
            </aside>
          </Resizable.Panel>
        </Resizable>
      )}
    </>,
    document.body,
  );
}
