import { apiFetch } from '@/lib/api';
import type { BoardCardAttachment } from '@/types/features/projects';
import type { AppDispatch, RootState } from '../store';
import { boardCardPatched } from './projectsSlice';

function cardAttachmentsPath(cardId: number): string {
  return `/spa/api/cards/${cardId}/attachments`;
}

function authHeaders(accessToken: string | null): HeadersInit {
  return { Authorization: `Bearer ${accessToken}` };
}

function mergeAttachment(
  state: RootState['projects'],
  cardId: number,
  attachment: BoardCardAttachment,
): BoardCardAttachment[] {
  const current =
    state.cardView.data?.id === cardId ? (state.cardView.data.attachments ?? []) : [];

  return [...current, attachment];
}

function removeAttachment(
  state: RootState['projects'],
  cardId: number,
  attachmentId: number,
): BoardCardAttachment[] {
  const current =
    state.cardView.data?.id === cardId ? (state.cardView.data.attachments ?? []) : [];

  return current.filter((attachment) => attachment.id !== attachmentId);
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

    dispatch(
      boardCardPatched({
        card: {
          id: cardId,
          attachments: mergeAttachment(getState().projects, cardId, attachment),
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

    dispatch(
      boardCardPatched({
        card: {
          id: cardId,
          attachments: removeAttachment(getState().projects, cardId, attachmentId),
        },
      }),
    );
  };
