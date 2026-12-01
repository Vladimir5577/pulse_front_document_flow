export type ArchiveRole = 'reader' | 'editor';

export interface ArchiveGroup {
  id: number;
  name: string;
  /** null — админ архива, не участник группы. */
  myRole: ArchiveRole | null;
}

export interface ArchiveUserRef {
  id: number;
  lastname: string;
  firstname: string;
  patronymic: string;
  login: string | null;
}

export interface ArchiveSnippetPart {
  text: string;
  match: boolean;
}

export interface ArchiveDocument {
  id: number;
  title: string;
  /** Дата документа, ГГГГ-ММ-ДД. */
  created: string | null;
  /** Когда добавлен в архив, ISO. */
  added: string | null;
  documentTypeId: number | null;
  tagIds: number[];
  originalFileName: string | null;
  mimeType: string | null;
  pageCount: number | null;
  hasPreview: boolean;
  /** Фрагмент текста с совпадениями — только при поиске. */
  snippet: ArchiveSnippetPart[] | null;
  uploadedBy: ArchiveUserRef | null;
}

export interface ArchiveTag {
  id: number;
  name: string;
  color: string | null;
}

export interface ArchiveDocumentType {
  id: number;
  name: string;
}

export interface ArchiveUpload {
  id: number;
  fileName: string;
  status: 'pending' | 'done' | 'failed';
  documentId: number | null;
  error: string | null;
  uploadedBy: ArchiveUserRef | null;
  createdAt: string | null;
}

export interface ArchiveMember {
  id: number;
  user: ArchiveUserRef;
  role: ArchiveRole;
  roleLabel: string;
}

export type ArchiveSort = '-created' | 'created' | '-added' | 'added' | 'title' | '-title';

export interface ArchiveFilters {
  q: string;
  documentTypeId: number | null;
  tagIds: number[];
  createdFrom: string;
  createdTo: string;
  sort: ArchiveSort;
  page: number;
}

export interface ArchiveDocumentPatch {
  title?: string;
  documentTypeId?: number | null;
  tagIds?: number[];
  created?: string;
}

export interface ArchiveUploadPayload {
  file: File;
  title: string;
  documentTypeId: number | null;
  tagIds: number[];
  created: string;
}

export interface ArchiveState {
  groups: ArchiveGroup[];
  groupsLoaded: boolean;
  isAdmin: boolean;
  groupId: number | null;

  filters: ArchiveFilters;
  items: ArchiveDocument[];
  total: number;
  pageSize: number;
  loading: boolean;

  tags: ArchiveTag[];
  documentTypes: ArchiveDocumentType[];
  uploads: ArchiveUpload[];

  members: ArchiveMember[];
  membersLoading: boolean;
}
