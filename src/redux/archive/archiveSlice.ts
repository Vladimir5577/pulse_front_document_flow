import { createSlice, type PayloadAction } from '@reduxjs/toolkit';

import type {
  ArchiveDocument,
  ArchiveDocumentType,
  ArchiveFilters,
  ArchiveGroup,
  ArchiveMember,
  ArchiveState,
  ArchiveTag,
  ArchiveUpload,
} from '@/types/features/archive';

export const ARCHIVE_DEFAULT_FILTERS: ArchiveFilters = {
  q: '',
  documentTypeId: null,
  tagIds: [],
  createdFrom: '',
  createdTo: '',
  sort: '-created',
  page: 1,
};

const initialState: ArchiveState = {
  groups: [],
  groupsLoaded: false,
  isAdmin: false,
  groupId: null,

  filters: ARCHIVE_DEFAULT_FILTERS,
  items: [],
  total: 0,
  pageSize: 25,
  loading: false,

  tags: [],
  documentTypes: [],
  uploads: [],

  members: [],
  membersLoading: false,
};

const archiveSlice = createSlice({
  name: 'archive',
  initialState,
  reducers: {
    archiveGroupsFetched(state, action: PayloadAction<{ items: ArchiveGroup[]; isAdmin: boolean }>) {
      state.groups = action.payload.items;
      state.isAdmin = action.payload.isAdmin;
      state.groupsLoaded = true;
      if (state.groupId === null || !state.groups.some((g) => g.id === state.groupId)) {
        state.groupId = state.groups[0]?.id ?? null;
      }
    },
    archiveGroupUpserted(state, action: PayloadAction<ArchiveGroup>) {
      const exists = state.groups.some((g) => g.id === action.payload.id);
      state.groups = exists
        ? state.groups.map((g) => (g.id === action.payload.id ? action.payload : g))
        : [...state.groups, action.payload].sort((a, b) => a.name.localeCompare(b.name, 'ru'));
      state.groupId ??= action.payload.id;
    },
    archiveGroupSelected(state, action: PayloadAction<number>) {
      if (state.groupId === action.payload) return;
      state.groupId = action.payload;
      state.filters = ARCHIVE_DEFAULT_FILTERS;
      state.items = [];
      state.total = 0;
      state.tags = [];
      state.uploads = [];
      state.members = [];
    },
    archiveFiltersChanged(state, action: PayloadAction<Partial<ArchiveFilters>>) {
      // Любой фильтр, кроме самой страницы, возвращает на первую.
      state.filters = { ...state.filters, page: 1, ...action.payload };
    },
    archiveDocumentsFetch(state) {
      state.loading = true;
    },
    archiveDocumentsFetched(
      state,
      action: PayloadAction<{ items: ArchiveDocument[]; total: number; pageSize: number }>,
    ) {
      state.items = action.payload.items;
      state.total = action.payload.total;
      state.pageSize = action.payload.pageSize;
      state.loading = false;
    },
    archiveDocumentsFetchError(state) {
      state.loading = false;
    },
    archiveDocumentReplaced(state, action: PayloadAction<ArchiveDocument>) {
      state.items = state.items.map((doc) =>
        doc.id === action.payload.id ? { ...action.payload, snippet: doc.snippet } : doc,
      );
    },
    archiveDocumentRemoved(state, action: PayloadAction<number>) {
      state.items = state.items.filter((doc) => doc.id !== action.payload);
      state.total = Math.max(0, state.total - 1);
    },
    archiveTagsFetched(state, action: PayloadAction<ArchiveTag[]>) {
      state.tags = action.payload;
    },
    archiveTagAdded(state, action: PayloadAction<ArchiveTag>) {
      state.tags = [...state.tags, action.payload].sort((a, b) => a.name.localeCompare(b.name, 'ru'));
    },
    archiveDocumentTypesFetched(state, action: PayloadAction<ArchiveDocumentType[]>) {
      state.documentTypes = action.payload;
    },
    archiveUploadsFetched(state, action: PayloadAction<ArchiveUpload[]>) {
      state.uploads = action.payload;
    },
    archiveUploadAdded(state, action: PayloadAction<ArchiveUpload>) {
      state.uploads = [...state.uploads, action.payload];
    },
    archiveMembersFetch(state) {
      state.membersLoading = true;
    },
    archiveMembersFetched(state, action: PayloadAction<ArchiveMember[]>) {
      state.members = action.payload;
      state.membersLoading = false;
    },
    archiveMembersFetchError(state) {
      state.membersLoading = false;
    },
    archiveMemberUpserted(state, action: PayloadAction<ArchiveMember>) {
      const exists = state.members.some((m) => m.id === action.payload.id);
      state.members = exists
        ? state.members.map((m) => (m.id === action.payload.id ? action.payload : m))
        : [...state.members, action.payload];
    },
    archiveMemberRemoved(state, action: PayloadAction<number>) {
      state.members = state.members.filter((m) => m.id !== action.payload);
    },
  },
});

export const {
  archiveGroupsFetched,
  archiveGroupUpserted,
  archiveGroupSelected,
  archiveFiltersChanged,
  archiveDocumentsFetch,
  archiveDocumentsFetched,
  archiveDocumentsFetchError,
  archiveDocumentReplaced,
  archiveDocumentRemoved,
  archiveTagsFetched,
  archiveTagAdded,
  archiveDocumentTypesFetched,
  archiveUploadsFetched,
  archiveUploadAdded,
  archiveMembersFetch,
  archiveMembersFetched,
  archiveMembersFetchError,
  archiveMemberUpserted,
  archiveMemberRemoved,
} = archiveSlice.actions;

export default archiveSlice.reducer;
