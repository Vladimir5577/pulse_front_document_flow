import { apiFetch } from '@/lib/api';
import type { BoardCardAttachment, BoardCardDetail } from '@/types/features/projects';
import { notifyCardChanged } from '@/redux/taskView/events';
import type { AppDispatch, RootState } from '../../store';

/** Коллекция файлов: у комментария — своя, иначе файлы карточки. */
export function kanbanAttachmentsPath(cardId: number, commentId?: number): string {
  const base = `/spa/api/kanban/cards/${cardId}`;
  return commentId == null ? `${base}/attachments` : `${base}/comments/${commentId}/attachments`;
}

function authHeaders(accessToken: string | null): HeadersInit {
  return { Authorization: `Bearer ${accessToken}` };
}

/** Патч карточки: файл комментария лежит в `comments[].attachments`, файл карточки — в `attachments`. */
function patchFiles(
  state: RootState['taskView'],
  cardId: number,
  commentId: number | undefined,
  update: (files: BoardCardAttachment[]) => BoardCardAttachment[],
): Partial<BoardCardDetail> {
  const card = state.card.data?.id === cardId ? state.card.data : null;
  if (commentId == null) {
    return { attachments: update(card?.attachments ?? []) };
  }
  return {
    comments: (card?.comments ?? []).map((comment) =>
      comment.id === commentId
        ? { ...comment, attachments: update(comment.attachments ?? []) }
        : comment,
    ),
  };
}

export interface UploadAttachmentOptions {
  /** Файл комментария (автор, до 8). Без него — файл карточки (editor, до 16). */
  commentId?: number;
  /** Файл улетает вместе с новым комментарием — без своей записи в истории. */
  initial?: boolean;
}

/**
 * Загружает одно вложение — `POST …/cards/{cardId}/attachments`,
 * для комментария `POST …/cards/{cardId}/comments/{commentId}/attachments`.
 */
export const uploadBoardCardAttachment = (
  cardId: number,
  file: File,
  { commentId, initial }: UploadAttachmentOptions = {},
) =>
  async (dispatch: AppDispatch, getState: () => RootState): Promise<BoardCardAttachment> => {
    const formData = new FormData();
    formData.append('file', file);
    if (initial) formData.append('initial', '1');

    const accessToken = getState().auth.accessToken;

    const attachment = await apiFetch<BoardCardAttachment>(kanbanAttachmentsPath(cardId, commentId), {
      method: 'POST',
      credentials: 'include',
      headers: authHeaders(accessToken),
      body: formData,
    });

    notifyCardChanged(dispatch, {
      id: cardId,
      // Комната задачи могла принести файл комментария раньше ответа POST.
      ...patchFiles(getState().taskView, cardId, attachment.commentId, (files) => [
        ...files.filter((item) => item.id !== attachment.id),
        attachment,
      ]),
    });

    return attachment;
  };

/** Загружает несколько вложений последовательно. */
export const uploadBoardCardAttachments = (
  cardId: number,
  files: File[],
  options: UploadAttachmentOptions = {},
) =>
  async (dispatch: AppDispatch): Promise<BoardCardAttachment[]> => {
    const uploaded: BoardCardAttachment[] = [];

    for (const file of files) {
      uploaded.push(await dispatch(uploadBoardCardAttachment(cardId, file, options)));
    }

    return uploaded;
  };

/** Удаляет вложение — `DELETE …/attachments/{id}` в коллекции карточки или комментария. */
export const deleteBoardCardAttachment = (cardId: number, attachment: BoardCardAttachment) =>
  async (dispatch: AppDispatch, getState: () => RootState): Promise<void> => {
    const accessToken = getState().auth.accessToken;

    await apiFetch(`${kanbanAttachmentsPath(cardId, attachment.commentId)}/${attachment.id}`, {
      method: 'DELETE',
      credentials: 'include',
      headers: authHeaders(accessToken),
    });

    notifyCardChanged(dispatch, {
      id: cardId,
      ...patchFiles(getState().taskView, cardId, attachment.commentId, (files) =>
        files.filter((item) => item.id !== attachment.id),
      ),
    });
  };
