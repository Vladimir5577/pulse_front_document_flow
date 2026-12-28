'use client';

import { Xmark } from '@gravity-ui/icons';
import { Spinner, Tabs } from '@heroui/react';
import Link from 'next/link';
import { useRef } from 'react';
import { ButtonIcon } from '@/components/ButtonIcon';
import { isActionAllowed, showRightsDeniedModal } from '@/features/Projects/utils/rightsUtils';
import {
  projectBoardArchivePath,
  projectTaskPath,
} from '@/features/Projects/utils/projectViewPaths';
import { i18n } from '@/localization';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { setTaskViewActiveTab } from '@/redux/taskView/slices';
import { closeTask } from '@/redux/taskView/thunks/cards';
import type { TaskViewActiveTab } from '@/types/features/taskView';
import { EditAttachments } from './EditAttachments';
import { EditChat } from './Comments';
import { EditCompletion } from './EditCompletion';
import { EditDescription } from './EditDescription';
import { EditInfo } from './EditInfo';
import { EditTime } from './Time';
import { EditStatus } from './EditStatus';
import { EditTitle } from './EditTitle';
import { EditSubtasks } from './Subtasks';
import { useTaskCommentRoom } from './hooks/useTaskCommentRoom';

const TABS = ['comments', 'description', 'subtasks', 'time', 'info'] as const satisfies readonly TaskViewActiveTab[];

function isTaskViewTab(value: unknown): value is TaskViewActiveTab {
  return typeof value === 'string' && (TABS as readonly string[]).includes(value);
}

export function TaskView({ onClose }: { onClose?: () => void }) {
  const dispatch = useAppDispatch();
  const cardId = useAppSelector((state) => state.taskView.card.cardId);
  const card = useAppSelector((state) => state.taskView.card.data);
  const loading = useAppSelector((state) => state.taskView.card.loading);
  const error = useAppSelector((state) => state.taskView.card.error);
  const projectId = useAppSelector((state) => state.taskView.context.projectId);
  const memberRole = useAppSelector((state) => state.taskView.context.memberRole);
  const selectedTab = useAppSelector((state) => state.taskView.card.activeTab);
  const viewedProjectId = useAppSelector((state) => state.projects.view.data?.id);
  const canEditCard = isActionAllowed('card_edit', memberRole);
  const isArchived = card?.isArchived === true;
  const commentsPanelRef = useRef<HTMLDivElement>(null);
  const showProjectLink = projectId != null && card != null && viewedProjectId !== projectId;

  useTaskCommentRoom(cardId);

  const handleTabChange = (key: string) => {
    if (!isTaskViewTab(key)) return;
    dispatch(setTaskViewActiveTab(key));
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
      id="kanban-card-edit"
      aria-labelledby="card-dialog-title"
      className="projects-detail-panel bg-background flex h-full min-h-0 flex-1 flex-col overflow-hidden overscroll-none"
    >
      <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
        <div className="flex min-h-0 flex-1 flex-col gap-4 px-4 py-4">
          <div className="relative flex items-center gap-2">
            <ButtonIcon
              id="tour-kanban-edit-close"
              label="Закрыть редактор задачи"
              size="sm"
              variant="primary"
              onPress={handleClose}
            >
              <Xmark className="size-4" />
            </ButtonIcon>
            {isArchived && projectId != null && card != null ? (
              <p className="text-danger pointer-events-none absolute inset-x-10 text-center text-sm font-medium">
                Задача находится в{' '}
                <Link
                  href={projectBoardArchivePath(projectId, card.boardId)}
                  className="pointer-events-auto underline underline-offset-2 hover:opacity-80"
                >
                  архиве
                </Link>
              </p>
            ) : null}
          </div>

          {error ? (
            <p className="text-danger text-sm">{i18n(error)}</p>
          ) : loading || cardId == null ? (
            <div className="flex flex-1 items-center justify-center">
              <Spinner color="accent" size="lg" />
            </div>
          ) : (
            <>
              <div className="flex min-w-0 items-start gap-2" id="tour-kanban-edit-title">
                <div className="flex min-w-0 flex-1 flex-col gap-1">
                  <EditTitle card={card} cardId={cardId} />
                  {showProjectLink ? (
                    <Link
                      href={projectTaskPath(projectId, card.boardId, card.id)}
                      className="text-accent mb-2 w-fit px-1 text-sm hover:underline"
                    >
                      Открыть в проекте
                    </Link>
                  ) : null}
                  <div className="flex min-w-0 items-center justify-between gap-2">
                    <EditCompletion card={card} cardId={cardId} />
                    <EditStatus card={card} cardId={cardId} />
                  </div>
                </div>
              </div>

              {card ? (
                <Tabs
                  id="tour-kanban-edit-tabs"
                  className="flex min-h-0 w-full flex-1 flex-col overflow-hidden"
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
                      <Tabs.Tab id="time" className="text-xs sm:text-sm px-3 sm:px-5">
                        Время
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
                    className="app-scrollbar min-h-0 flex-1 overflow-y-auto overscroll-none p-1"
                  >
                    {selectedTab === 'comments' ? (
                      <EditChat
                        card={card}
                        cardId={cardId}
                        scrollContainerRef={commentsPanelRef}
                      />
                    ) : null}
                  </Tabs.Panel>
                  <Tabs.Panel id="description" className="relative min-h-0 flex-1 overflow-y-auto overscroll-none p-1">
                    {selectedTab === 'description' ? (
                      <div className="flex flex-col gap-4">
                        <EditDescription card={card} cardId={cardId} />
                        <EditAttachments card={card} cardId={cardId} />
                      </div>
                    ) : null}
                    {!isArchived && !canEditCard && selectedTab === 'description' ? (
                      <div
                        aria-hidden
                        className="absolute inset-0 z-10 cursor-not-allowed"
                        onClick={() => showRightsDeniedModal(true)}
                      />
                    ) : null}
                  </Tabs.Panel>
                  <Tabs.Panel id="subtasks" className="relative min-h-0 flex-1 overflow-y-auto overscroll-none p-1">
                    {selectedTab === 'subtasks' ? (
                      <EditSubtasks card={card} cardId={cardId} />
                    ) : null}
                    {!isArchived && !canEditCard && selectedTab === 'subtasks' ? (
                      <div
                        aria-hidden
                        className="absolute inset-0 z-10 cursor-not-allowed"
                        onClick={() => showRightsDeniedModal(true)}
                      />
                    ) : null}
                  </Tabs.Panel>
                  <Tabs.Panel id="time" className="app-scrollbar min-h-0 flex-1 overflow-y-auto overscroll-none p-1">
                    {selectedTab === 'time' ? <EditTime /> : null}
                  </Tabs.Panel>
                  <Tabs.Panel id="info" className="relative min-h-0 flex-1 overflow-y-auto overscroll-none p-1">
                    {selectedTab === 'info' ? <EditInfo /> : null}
                    {!isArchived && !canEditCard && selectedTab === 'info' ? (
                      <div
                        aria-hidden
                        className="absolute inset-0 z-10 cursor-not-allowed"
                        onClick={() => showRightsDeniedModal(true)}
                      />
                    ) : null}
                  </Tabs.Panel>
                </Tabs>
              ) : null}
            </>
          )}
        </div>
      </div>
    </aside>
  );
}
