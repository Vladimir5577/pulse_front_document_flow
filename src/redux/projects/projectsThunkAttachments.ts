import { countChatTimelineItems } from '@/features/Projects/ProjectItem/Kanban/KanbanCard/EditDialog/Comments/chatUtils';
import { apiFetch } from '@/lib/api';
import type { BoardCardAttachment, BoardCardComment } from '@/types/features/projects';
import type { AppDispatch, RootState } from '../store';
import { boardCardPatched } from './projectsSlice';

function cardAttachmentsPath(cardId: number): string {
  return `/spa/api/cards/${cardId}/attachments`;
}

function authHeaders(accessToken: string | null): HeadersInit {
  return { Authorization: `Bearer ${accessToken}` };
}

function currentComments(state: RootState['projects'], cardId: number): BoardCardComment[] {
  if (state.cardView.data?.id !== cardId) {
    return [];
  }

  return state.cardView.data.comments ?? [];
}

function currentAttachments(state: RootState['projects'], cardId: number): BoardCardAttachment[] {
  if (state.cardView.data?.id !== cardId) {
    return [];
  }

  return state.cardView.data.attachments ?? [];
}

function mergeAttachment(
  state: RootState['projects'],
  cardId: number,
  attachment: BoardCardAttachment,
): BoardCardAttachment[] {
  return [...currentAttachments(state, cardId), attachment];
}

function removeAttachment(
  state: RootState['projects'],
  cardId: number,
  attachmentId: number,
): BoardCardAttachment[] {
  return currentAttachments(state, cardId).filter((attachment) => attachment.id !== attachmentId);
}

function patchAttachmentsWithChatCount(
  state: RootState['projects'],
  cardId: number,
  attachments: BoardCardAttachment[],
): { attachments: BoardCardAttachment[]; commentsCount: number } {
  const comments = currentComments(state, cardId);

  return {
    attachments,
    commentsCount: countChatTimelineItems(comments, attachments),
  };
}

/** Загружает одно вложение — `POST /spa/api/cards/{cardId}/attachments`. */
export const uploadBoardCardAttachment = (
  cardId: number,
  file: File,
  context = 'info',
) =>
  async (dispatch: AppDispatch, getState: () => RootState): Promise<BoardCardAttachment> => {
    const formData = new FormData();
    formData.append('file', file);
    formData.append('context', context);

    const accessToken = getState().auth.accessToken;

    const attachment = await apiFetch<BoardCardAttachment>(cardAttachmentsPath(cardId), {
      method: 'POST',
      credentials: 'include',
      headers: authHeaders(accessToken),
      body: formData,
    });

    const state = getState().projects;
    const attachments = mergeAttachment(state, cardId, attachment);

    dispatch(
      boardCardPatched({
        card: {
          id: cardId,
          ...patchAttachmentsWithChatCount(state, cardId, attachments),
        },
      }),
    );

    return attachment;
  };

/** Загружает несколько вложений последовательно. */
export const uploadBoardCardAttachments = (
  cardId: number,
  files: File[],
  context = 'info',
) =>
  async (dispatch: AppDispatch): Promise<BoardCardAttachment[]> => {
    const uploaded: BoardCardAttachment[] = [];

    for (const file of files) {
      uploaded.push(await dispatch(uploadBoardCardAttachment(cardId, file, context)));
    }

    return uploaded;
  };

/** Удаляет вложение — `DELETE /spa/api/cards/{cardId}/attachments/{id}`. */
export const deleteBoardCardAttachment = (cardId: number, attachmentId: number) =>
  async (dispatch: AppDispatch, getState: () => RootState): Promise<void> => {
    const accessToken = getState().auth.accessToken;

    await apiFetch(`${cardAttachmentsPath(cardId)}/${attachmentId}`, {
      method: 'DELETE',
      credentials: 'include',
      headers: authHeaders(accessToken),
    });

    const state = getState().projects;
    const attachments = removeAttachment(state, cardId, attachmentId);

    dispatch(
      boardCardPatched({
        card: {
          id: cardId,
          ...patchAttachmentsWithChatCount(state, cardId, attachments),
        },
      }),
    );
  };
