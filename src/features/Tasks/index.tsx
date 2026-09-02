'use client';

import { Xmark } from '@gravity-ui/icons';
import { Spinner, Tabs } from '@heroui/react';
import Link from 'next/link';
import { useEffect, useRef } from 'react';
import { emitTaskChanged } from '@/features/Tasks/taskChanged';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { closeTask } from '@/redux/tasks/tasksThunk';
import { setEditDialogActiveTab } from '@/redux/projects/slices';
import { ButtonIcon } from '@/components/ButtonIcon';
import { isActionAllowed, showRightsDeniedModal } from '@/features/Projects/utils/rightsUtils';
import { projectTaskPath } from '@/features/Projects/utils/projectViewPaths';
import { EditAttachments } from './EditAttachments';
import { EditChat } from './Comments';
import { EditCompletion } from './EditCompletion';
import { EditDescription } from './EditDescription';
import { EditInfo } from './EditInfo';
import { EditStatus } from './EditStatus';
import { EditTitle } from './EditTitle';
import { EditSubtasks } from './Subtasks';
import type { EditDialogActiveTab } from '@/types/features/projects';

const EDIT_DIALOG_TABS = ['comments', 'description', 'subtasks', 'info'] as const satisfies readonly EditDialogActiveTab[];

function isEditDialogTab(value: unknown): value is EditDialogActiveTab {
  return typeof value === 'string' && (EDIT_DIALOG_TABS as readonly string[]).includes(value);
}

export function Tasks({ onClose }: { onClose?: () => void }) {
  const dispatch = useAppDispatch();
  const cardId = useAppSelector((state) => state.projects.cardView.cardId);
  const card = useAppSelector((state) => state.projects.cardView.data);
  const loading = useAppSelector((state) => state.projects.cardView.loading);
  const error = useAppSelector((state) => state.projects.cardView.error);
  const projectId = useAppSelector((state) => state.tasks.projectId);
  const memberRole = useAppSelector((state) => state.tasks.memberRole);
  const selectedTab = useAppSelector((state) => state.projects.editDialogActiveTab);
  const canEditCard = isActionAllowed('card_edit', memberRole);

  const commentsPanelRef = useRef<HTMLDivElement>(null);
  const lastEmittedKeyRef = useRef<string>('');

  useEffect(() => {
    if (!card) return;
    const key = `${card.id}\0${card.title}\0${card.priority}\0${card.dueDate}\0${card.columnId}\0${card.columnTitle}\0${card.completedAt}`;
    if (lastEmittedKeyRef.current === key) return;
    const prev = lastEmittedKeyRef.current;
    lastEmittedKeyRef.current = key;
    if (!prev.startsWith(`${card.id}\0`)) return;
    emitTaskChanged({
      cardId: card.id,
      title: card.title,
      priority: card.priority,
      dueDate: card.dueDate,
      columnId: card.columnId,
      columnTitle: card.columnTitle,
      completedAt: card.completedAt,
    });
  }, [card]);

  const handleTabChange = (key: string) => {
    if (!isEditDialogTab(key)) return;
    dispatch(setEditDialogActiveTab(key));
  };

  const handleClose = () => {
    if (onClose) {
      onClose();
      return;
    }
    dispatch(closeTask());
  };

  return (
    <aside
      key={cardId ?? 'task'}
      aria-labelledby="card-dialog-title"
      className="projects-detail-panel bg-background flex h-full min-h-0 flex-1 flex-col overflow-hidden"
    >
      <div className="min-h-0 flex-1 overflow-y-auto">
        <div className="flex flex-col gap-4 px-4 py-4 max-h-full">
          <div className="flex items-center gap-2">
            <ButtonIcon
              id="tour-kanban-edit-close"
              label="Закрыть редактор задачи"
              size="sm"
              variant="primary"
              onPress={handleClose}
            >
              <Xmark className="size-4" />
            </ButtonIcon>
          </div>

          {error ? (
            <p className="text-danger text-sm">{error}</p>
          ) : loading || cardId == null ? (
            <div className="flex justify-center py-8">
              <Spinner color="accent" size="lg" />
            </div>
          ) : (
            <>
              <div className="flex min-w-0 items-start gap-2" id="tour-kanban-edit-title">
                <div className="flex min-w-0 flex-1 flex-col gap-1">
                  <EditTitle card={card} cardId={cardId} />
                  {projectId != null && card ? (
                    <Link
                      href={projectTaskPath(projectId, card.boardId, card.id)}
                      className="text-accent w-fit px-1 mb-2 text-sm hover:underline"
                    >
                      Открыть в проекте
                    </Link>
                  ) : null}
                  <EditStatus card={card} cardId={cardId} />
                </div>
                <EditCompletion card={card} cardId={cardId} />
              </div>

              {card && (
                <>
                  <Tabs
                    id="tour-kanban-edit-tabs"
                    className="w-full overflow-y-auto"
                    selectedKey={selectedTab}
                    variant="secondary"
                    onSelectionChange={(key) => {
                      if (key == null) return;
                      handleTabChange(String(key));
                    }}
                  >
                    <Tabs.ListContainer>
                      <Tabs.List aria-label="Разделы задачи" className="bg-transparent">
                        <Tabs.Tab id="comments" className="text-xs sm:text-sm px-3 sm:px-5">
                          <span className="sm:hidden">Коммент.</span>
                          <span className="hidden sm:inline">Комментарии</span>
                          <Tabs.Indicator />
                        </Tabs.Tab>
                        <Tabs.Tab id="description" className="text-xs sm:text-sm px-3 sm:px-5">
                                Описание
                          <Tabs.Indicator />
                        </Tabs.Tab>
                        <Tabs.Tab id="subtasks" className="text-xs sm:text-sm px-3 sm:px-5">
                                Подзадачи
                          <Tabs.Indicator />
                        </Tabs.Tab>
                        <Tabs.Tab id="info" className="text-xs sm:text-sm px-3 sm:px-5">
                                Параметры
                          <Tabs.Indicator />
                        </Tabs.Tab>
                      </Tabs.List>
                    </Tabs.ListContainer>
                    <Tabs.Panel
                      ref={commentsPanelRef}
                      id="comments"
                      className="app-scrollbar p-1 overflow-y-auto"
                    >
                      {selectedTab === 'comments' ? (
                        <EditChat
                          card={card}
                          cardId={cardId}
                          scrollContainerRef={commentsPanelRef}
                        />
                      ) : null}
                    </Tabs.Panel>
                    <Tabs.Panel id="description" className="relative p-1 overflow-y-auto">
                      {selectedTab === 'description' ? (
                        <div className="flex flex-col gap-4">
                          <EditDescription card={card} cardId={cardId} />
                          <EditAttachments card={card} cardId={cardId} />
                        </div>
                      ) : null}
                      {!canEditCard && selectedTab === 'description' ? (
                        <div
                          aria-hidden
                          className="absolute inset-0 z-10 cursor-not-allowed"
                          onClick={() => showRightsDeniedModal(true)}
                        />
                      ) : null}
                    </Tabs.Panel>
                    <Tabs.Panel id="subtasks" className="relative p-1 overflow-y-auto">
                      {selectedTab === 'subtasks' ? (
                        <EditSubtasks card={card} cardId={cardId} />
                      ) : null}
                      {!canEditCard && selectedTab === 'subtasks' ? (
                        <div
                          aria-hidden
                          className="absolute inset-0 z-10 cursor-not-allowed"
                          onClick={() => showRightsDeniedModal(true)}
                        />
                      ) : null}
                    </Tabs.Panel>
                    <Tabs.Panel id="info" className="relative p-1 overflow-y-auto">
                      {selectedTab === 'info' ? (
                        <EditInfo />
                      ) : null}
                      {!canEditCard && selectedTab === 'info' ? (
                        <div
                          aria-hidden
                          className="absolute inset-0 z-10 cursor-not-allowed"
                          onClick={() => showRightsDeniedModal(true)}
                        />
                      ) : null}
                    </Tabs.Panel>
                  </Tabs>
                </>
              )}
            </>
          )}
        </div>
      </div>
    </aside>
  );
}
