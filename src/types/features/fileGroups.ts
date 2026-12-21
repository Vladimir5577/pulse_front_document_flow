import type { DocumentOfficeTemplate } from './documentsFlow';

export type FileGroupUser = {
  id: number;
  fullName: string;
};

export type FileGroupMember = FileGroupUser & {
  canUpload: boolean;
};

export type FileGroupSummary = {
  id: number;
  name: string;
  isOwner: boolean;
  canUpload?: boolean;
  personal?: boolean;
  memberCount: number;
  folderCount?: number;
  createdAt: string;
  owner: FileGroupUser;
};

export type FileGroupFolderItem = {
  id: number;
  name: string;
  /** null — папка лежит в корне каталога. */
  parentId: number | null;
};

export type FileGroupFileItem = {
  id: number;
  name: string;
  size: number;
  canWrite: boolean;
  canRename?: boolean;
  /** null — файл лежит в корне каталога. */
  folderId: number | null;
  /** Кто загрузил. У файлов создателя каталога — null. */
  authorId: number | null;
  writers: FileGroupUser[];
  /** imgproxy для картинок; иначе null. */
  previewUrl: string | null;
};

export type FileGroupDetail = {
  group: {
    id: number;
    name: string;
    isOwner: boolean;
    canUpload: boolean;
    owner: FileGroupUser;
    createdAt: string;
    /** Личный каталог «Мои файлы»: без участников, переименования и удаления. */
    personal?: boolean;
  };
  folderId: number | null;
  breadcrumbs: FileGroupFolderItem[];
  folders: FileGroupFolderItem[];
  files: FileGroupFileItem[];
  members: FileGroupMember[];
};

export type FileGroupCreatableFormat = 'excalidraw' | 'docx' | 'xlsx' | 'pptx' | 'pdf';

export type FileGroupCreateFileResponse = FileGroupDetail & {
  createdFileId: number;
  createdFileName?: string;
};

export type FileGroupUploadFileResponse = FileGroupDetail & {
  uploadedFileName?: string;
};

export type FileGroupRenameFileResponse = FileGroupDetail & {
  renamedFileName?: string;
};

export type FileGroupTransferMode = 'copy' | 'move';

export type FileGroupTransferPayload = {
  mode: FileGroupTransferMode;
  fileIds?: number[];
  folderIds?: number[];
  targetGroupId: number;
  targetFolderId: number | null;
  sourceFolderId?: number;
};

export type FileGroupTransferResponse = FileGroupDetail & {
  mode: FileGroupTransferMode;
  targetGroupId: number;
  targetFolderId: number | null;
  transferredCount: number;
  renamed?: string[];
};

export type FileGroupExcalidrawScene = {
  elements: unknown[];
  appState?: Record<string, unknown>;
  files: Record<string, unknown>;
};

export type FileGroupExcalidrawFile = {
  id: number;
  groupId: number;
  name: string;
  folderId: number | null;
  canWrite: boolean;
  canManage: boolean;
  me: FileGroupUser;
  scene: FileGroupExcalidrawScene;
};

export type FileGroupEditorOpen = {
  mode: 'edit' | 'view';
  token: string;
  config: {
    document: { key: string; title: string };
  } & Record<string, unknown>;
};

export type FileGroupCreateFileOptions = {
  template?: DocumentOfficeTemplate;
  autofill?: boolean;
};

export type FileGroupsState = {
  groups: FileGroupSummary[];
  groupsLoaded: boolean;
  groupsLoading: boolean;
  groupsError: string | null;

  detailsById: Record<number, FileGroupDetail>;
  foldersByGroup: Record<number, FileGroupFolderItem[]>;
  foldersLoadingByGroup: Record<number, boolean>;
  foldersErrorByGroup: Record<number, boolean>;

  expandedGroupIds: number[];
  expandedFolderIds: number[];
};
