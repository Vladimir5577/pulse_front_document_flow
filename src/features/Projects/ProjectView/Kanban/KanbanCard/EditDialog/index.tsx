'use client';

import { Xmark } from '@gravity-ui/icons';
import { Spinner, Tabs } from '@heroui/react';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import type { OpenStickerPriority } from '../../KanbanSticker/KanbanStickerMenuPriority';
import type { OpenStickerUserAssignee } from '../../KanbanSticker/KanbanStickerMenuUserAssign';
import { closeBoardCardView } from '@/redux/projects/projectsThunkCards';
import { setEditDialogActiveTab } from '@/redux/projects/projectsSlice';
import { ButtonIcon } from '@/components/ButtonIcon';
import { isActionAllowed, showRightsDeniedModal } from '@/features/Projects/utils/rightsUtils';
import { getFirstBoardId } from '@/features/Projects/utils/boardReorder';
import { projectBoardPath } from '@/features/Projects/utils/projectViewPaths';
import { EditAttachments } from './EditAttachments';
import { EditChat } from './Comments';
import { EditCompletion } from './EditCompletion';
import { EditDescription } from './EditDescription';
import { EditInfo } from './EditInfo';
import { EditStatus } from './EditStatus';
import { EditTitle } from './EditTitle';
import { EditSubtasks } from './Subtasks';
import { EditDialogResizableContainer } from './EditDialogResizableContainer';
import type { EditDialogActiveTab } from '@/types/features/projects';

const EDIT_DIALOG_TABS = ['comments', 'description', 'subtasks', 'info'] as const satisfies readonly EditDialogActiveTab[];

function isEditDialogTab(value: unknown): value is EditDialogActiveTab {
  return typeof value === 'string' && (EDIT_DIALOG_TABS as readonly string[]).includes(value);
}

export function EditDialog({
  onOpenStickerPriority,
  onOpenStickerUserAssignee,
}: {
  onOpenStickerPriority?: OpenStickerPriority;
  onOpenStickerUserAssignee?: OpenStickerUserAssignee;
}) {
  const dispatch = useAppDispatch();
  const router = useRouter();
  const pathname = usePathname();
  const cardId = useAppSelector((state) => state.projects.cardView.cardId);
  const card = useAppSelector((state) => state.projects.cardView.data);
  const loading = useAppSelector((state) => state.projects.cardView.loading);
  const error = useAppSelector((state) => state.projects.cardView.error);
  const projectId = useAppSelector((state) => state.projects.view.data?.id);
  const boardId = useAppSelector((state) => state.projects.view.currentBoardId);
  const firstBoardId = useAppSelector((state) =>
    getFirstBoardId(state.projects.view.data?.boards ?? []),
  );
  const memberRole = useAppSelector((state) => state.projects.view.data?.memberRole);
  const selectedTab = useAppSelector((state) => state.projects.editDialogActiveTab);
  const canEditCard = isActionAllowed('card_edit', memberRole);

  const [isMounted, setIsMounted] = useState(false);
  const commentsPanelRef = useRef<HTMLDivElement>(null);

  const isOpen = cardId != null;

  useEffect(() => {
    setIsMounted(true);
  }, []);

  const handleTabChange = (key: string) => {
    if (!isEditDialogTab(key)) return;
    dispatch(setEditDialogActiveTab(key));
  };

  const handleClose = () => {
    dispatch(closeBoardCardView());
    // С path task-* уходим на доску; из архива и прочих экранов URL не трогаем.
    if (projectId != null && boardId != null && /\/task-\d+\/?$/.test(pathname)) {
      router.push(projectBoardPath(projectId, boardId, firstBoardId), { scroll: false });
    }
  };

  if (!isMounted) {
    return null;
  }

  return createPortal(
    <>
      {isOpen && cardId != null && (
        <EditDialogResizableContainer isOpen={isOpen}>
          <aside
            key={cardId}
            aria-labelledby="card-dialog-title"
            className="flex min-h-0 flex-1 flex-col overflow-hidden"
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

                {loading ? (
                  <div className="flex justify-center py-8">
                    <Spinner color="accent" size="lg" />
                  </div>
                ) : error ? (
                  <p className="text-danger text-sm">{error}</p>
                ) : (
                  <>
                    <div className="flex min-w-0 items-start gap-2" id="tour-kanban-edit-title">
                      <div className="flex min-w-0 flex-1 flex-col gap-1">
                        <EditTitle card={card} cardId={cardId} />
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
                                Комментарии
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
                              <EditSubtasks
                                card={card}
                                cardId={cardId}
                                onOpenStickerUserAssignee={onOpenStickerUserAssignee}
                              />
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
                              <EditInfo
                                onOpenStickerPriority={onOpenStickerPriority}
                                onOpenStickerUserAssignee={onOpenStickerUserAssignee}
                              />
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
        </EditDialogResizableContainer>
      )}
    </>,
    document.body,
  );
}
