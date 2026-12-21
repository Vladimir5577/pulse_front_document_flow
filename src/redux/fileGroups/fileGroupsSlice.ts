import { createSlice, type PayloadAction } from '@reduxjs/toolkit';

import type {
  FileGroupDetail,
  FileGroupFolderItem,
  FileGroupSummary,
  FileGroupsState,
} from '@/types/features/fileGroups';

const initialState: FileGroupsState = {
  groups: [],
  groupsLoaded: false,
  groupsLoading: false,
  groupsError: null,

  detailsById: {},
  foldersByGroup: {},
  foldersLoadingByGroup: {},
  foldersErrorByGroup: {},

  expandedGroupIds: [],
  expandedFolderIds: [],
};

function toggleId(list: number[], id: number): number[] {
  return list.includes(id) ? list.filter((item) => item !== id) : [...list, id];
}

function purgeGroupEntries(state: FileGroupsState, groupIds: Iterable<number>): void {
  const staleFolderIds = new Set<number>();
  for (const id of groupIds) {
    const folders = state.foldersByGroup[id] ?? state.detailsById[id]?.folders;
    if (folders) {
      for (const folder of folders) staleFolderIds.add(folder.id);
    }
    delete state.detailsById[id];
    delete state.foldersByGroup[id];
    delete state.foldersLoadingByGroup[id];
    delete state.foldersErrorByGroup[id];
  }
  if (staleFolderIds.size > 0) {
    state.expandedFolderIds = state.expandedFolderIds.filter((id) => !staleFolderIds.has(id));
  }
}

const fileGroupsSlice = createSlice({
  name: 'fileGroups',
  initialState,
  reducers: {
    fileGroupsFetch: (state) => {
      state.groupsLoading = true;
      state.groupsError = null;
    },
    fileGroupsFetched: (state, action: PayloadAction<FileGroupSummary[]>) => {
      state.groupsLoading = false;
      state.groupsLoaded = true;
      state.groupsError = null;
      state.groups = action.payload;

      const validIds = new Set(action.payload.map((group) => group.id));
      state.expandedGroupIds = state.expandedGroupIds.filter((id) => validIds.has(id));

      const staleIds = new Set<number>();
      for (const map of [
        state.detailsById,
        state.foldersByGroup,
        state.foldersLoadingByGroup,
        state.foldersErrorByGroup,
      ]) {
        for (const key of Object.keys(map)) {
          const id = Number(key);
          if (!validIds.has(id)) staleIds.add(id);
        }
      }
      if (staleIds.size > 0) purgeGroupEntries(state, staleIds);
    },
    fileGroupsFetchError: (state, action: PayloadAction<string>) => {
      state.groupsLoading = false;
      state.groupsError = action.payload;
    },

    fileGroupCreated: (state, action: PayloadAction<FileGroupSummary>) => {
      if (!state.groups.some((group) => group.id === action.payload.id)) {
        state.groups.push(action.payload);
      }
    },
    fileGroupRenamed: (state, action: PayloadAction<{ groupId: number; name: string }>) => {
      const { groupId, name } = action.payload;
      const summary = state.groups.find((group) => group.id === groupId);
      if (summary) summary.name = name;
      const detail = state.detailsById[groupId];
      if (detail) detail.group.name = name;
    },
    fileGroupDetailUpdated: (state, action: PayloadAction<FileGroupDetail>) => {
      const detail = action.payload;
      const groupId = detail.group.id;
      state.detailsById[groupId] = detail;
      state.foldersByGroup[groupId] = detail.folders;
      delete state.foldersLoadingByGroup[groupId];
      delete state.foldersErrorByGroup[groupId];

      const summary = state.groups.find((group) => group.id === groupId);
      if (summary) {
        summary.name = detail.group.name;
        summary.canUpload = detail.group.canUpload;
        summary.memberCount = detail.members.length;
        summary.folderCount = detail.folders.length;
      }
    },
    fileGroupRemoved: (state, action: PayloadAction<number>) => {
      const groupId = action.payload;
      state.groups = state.groups.filter((group) => group.id !== groupId);
      state.expandedGroupIds = state.expandedGroupIds.filter((id) => id !== groupId);
      purgeGroupEntries(state, [groupId]);
    },

    fileGroupFoldersFetch: (state, action: PayloadAction<number>) => {
      state.foldersLoadingByGroup[action.payload] = true;
      delete state.foldersErrorByGroup[action.payload];
    },
    fileGroupFoldersFetched: (
      state,
      action: PayloadAction<{ groupId: number; folders: FileGroupFolderItem[] }>,
    ) => {
      const { groupId, folders } = action.payload;
      delete state.foldersLoadingByGroup[groupId];
      delete state.foldersErrorByGroup[groupId];
      state.foldersByGroup[groupId] = folders;

      const summary = state.groups.find((group) => group.id === groupId);
      if (summary) summary.folderCount = folders.length;
    },
    fileGroupFoldersFetchError: (state, action: PayloadAction<number>) => {
      delete state.foldersLoadingByGroup[action.payload];
      state.foldersErrorByGroup[action.payload] = true;
    },

    fileGroupDetailInvalidated: (
      state,
      action: PayloadAction<{ groupId: number; bumpFolderCount?: boolean }>,
    ) => {
      const { groupId, bumpFolderCount } = action.payload;
      delete state.detailsById[groupId];
      delete state.foldersByGroup[groupId];
      delete state.foldersErrorByGroup[groupId];

      if (bumpFolderCount) {
        const summary = state.groups.find((group) => group.id === groupId);
        if (summary && (summary.folderCount ?? 0) === 0) summary.folderCount = 1;
      }
    },

    toggleExpandedGroup: (state, action: PayloadAction<number>) => {
      state.expandedGroupIds = toggleId(state.expandedGroupIds, action.payload);
    },
    expandGroup: (state, action: PayloadAction<number>) => {
      if (!state.expandedGroupIds.includes(action.payload)) {
        state.expandedGroupIds.push(action.payload);
      }
    },
    toggleExpandedFolder: (state, action: PayloadAction<number>) => {
      state.expandedFolderIds = toggleId(state.expandedFolderIds, action.payload);
    },
    expandFolders: (state, action: PayloadAction<number[]>) => {
      for (const id of action.payload) {
        if (!state.expandedFolderIds.includes(id)) state.expandedFolderIds.push(id);
      }
    },
  },
});

export const {
  fileGroupsFetch,
  fileGroupsFetched,
  fileGroupsFetchError,
  fileGroupCreated,
  fileGroupRenamed,
  fileGroupDetailUpdated,
  fileGroupRemoved,
  fileGroupFoldersFetch,
  fileGroupFoldersFetched,
  fileGroupFoldersFetchError,
  fileGroupDetailInvalidated,
  toggleExpandedGroup,
  expandGroup,
  toggleExpandedFolder,
  expandFolders,
} = fileGroupsSlice.actions;

export default fileGroupsSlice.reducer;
