import type { DocumentUserBriefDto } from '@/types/features/documentsFlow';

export const DOCUMENT_CREATE_DRAFT_KEY_PREFIX = 'document-create-draft';

export type DocumentCreateDraft = {
  documentTypeId: number;
  savedAt: string;
  title: string;
  description: string;
  organizationId: string;
  senderOrganizationLabel: string;
  selectedOrgKey: string | null;
  dueDate: string;
  executors: DocumentUserBriefDto[];
  recipients: DocumentUserBriefDto[];
  /** Legacy: раскрытые блоки старого пикера; сохраняем для совместимости черновиков. */
  expandedPickerKeys?: string[];
};

export function getDocumentCreateDraftKey(userId: number, documentTypeId: number): string {
  return `${DOCUMENT_CREATE_DRAFT_KEY_PREFIX}:${userId}:${documentTypeId}`;
}

export function isDocumentCreateDraftEmpty(draft: DocumentCreateDraft): boolean {
  return (
    !draft.title.trim() &&
    !draft.description.trim() &&
    draft.executors.length === 0 &&
    draft.recipients.length === 0
  );
}

export function loadDocumentCreateDraft(
  userId: number,
  documentTypeId: number,
): DocumentCreateDraft | undefined {
  if (typeof window === 'undefined') return undefined;

  try {
    const raw = window.localStorage.getItem(getDocumentCreateDraftKey(userId, documentTypeId));
    if (!raw) return undefined;

    const parsed = JSON.parse(raw) as DocumentCreateDraft;
    if (parsed.documentTypeId !== documentTypeId) return undefined;

    return parsed;
  } catch {
    return undefined;
  }
}

export function saveDocumentCreateDraft(userId: number, draft: DocumentCreateDraft): void {
  if (typeof window === 'undefined') return;

  try {
    window.localStorage.setItem(
      getDocumentCreateDraftKey(userId, draft.documentTypeId),
      JSON.stringify(draft),
    );
  } catch {
    // quota exceeded or private mode
  }
}

export function clearDocumentCreateDraft(userId: number, documentTypeId: number): void {
  if (typeof window === 'undefined') return;

  try {
    window.localStorage.removeItem(getDocumentCreateDraftKey(userId, documentTypeId));
  } catch {
    // ignore
  }
}

export function listDocumentCreateDraftTypeIds(userId: number): number[] {
  if (typeof window === 'undefined') return [];

  const prefix = `${DOCUMENT_CREATE_DRAFT_KEY_PREFIX}:${userId}:`;
  const ids: number[] = [];

  try {
    for (let index = 0; index < window.localStorage.length; index += 1) {
      const key = window.localStorage.key(index);
      if (!key?.startsWith(prefix)) continue;

      const documentTypeId = Number(key.slice(prefix.length));
      if (!Number.isFinite(documentTypeId)) continue;

      const draft = loadDocumentCreateDraft(userId, documentTypeId);
      if (draft && !isDocumentCreateDraftEmpty(draft)) {
        ids.push(documentTypeId);
      }
    }
  } catch {
    return [];
  }

  return ids;
}
