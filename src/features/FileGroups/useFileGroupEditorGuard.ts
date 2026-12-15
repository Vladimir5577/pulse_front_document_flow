'use client';

import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useRef, type MutableRefObject } from 'react';

import { useAlert } from '@/components/Dialog';
import {
  buildFileGroupAccessNotice,
  isFileGroupAccessError,
  type FileGroupAccessEvent,
} from '@/features/FileGroups/fileGroupAccessNotice';
import { subscribeMercure } from '@/lib/mercure';
import { fileGroupRemoved } from '@/redux/fileGroups/fileGroupsSlice';
import { fetchFileGroupDetail } from '@/redux/fileGroups/fileGroupsThunk';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import type { FileGroupDetail } from '@/types/features/fileGroups';

type FileGroupRealtimeEvent = {
  type?: string;
  event?: string;
  senderId?: number;
};

/** Только события, которые могут отобрать права или удалить файл; upload/folder/rename не трогаем. */
const ACCESS_EVENTS = new Set([
  'member_removed',
  'member_upload',
  'writers_changed',
  'file_deleted',
  'folder_deleted',
  'items_moved',
]);

export function loadExternalScript(
  src: string,
  isReady: () => boolean,
  errorMessage: string,
): Promise<void> {
  if (isReady()) {
    return Promise.resolve();
  }
  return new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = src;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error(errorMessage));
    document.body.appendChild(script);
  });
}

type UseFileGroupEditorGuardOptions = {
  groupId: number;
  fileId: number;
  backHref: string;
  initialGroupMeta: { name: string; ownerName: string } | null;
  getFileTitle: () => string | undefined;
  isEditing: () => boolean;
  isDirty: () => boolean;
  allowLeaveRef: MutableRefObject<boolean>;
  destroyEditor: () => void;
  destroyBeforeAlert?: boolean;
};

export function useFileGroupEditorGuard(options: UseFileGroupEditorGuardOptions) {
  const { groupId, fileId, backHref, initialGroupMeta, allowLeaveRef } = options;
  const dispatch = useAppDispatch();
  const router = useRouter();
  const alertDialog = useAlert();
  const currentUserId = useAppSelector((state) => state.auth.user?.id ?? null);

  /** Каталог уже проверен: второй диалог об отзыве прав не открываем. */
  const accessLostRef = useRef(false);
  /** Название каталога и создатель — для текста диалога, когда detail уже не отдаётся. */
  const groupMetaRef = useRef<{ name: string; ownerName: string } | null>(initialGroupMeta);
  const optionsRef = useRef(options);

  useEffect(() => {
    optionsRef.current = options;
  });

  useEffect(() => {
    accessLostRef.current = false;
  }, [fileId, groupId]);

  const leaveWithAccessNotice = useCallback(
    async (events: FileGroupAccessEvent[], href: string) => {
      if (accessLostRef.current) return;
      accessLostRef.current = true;
      if (optionsRef.current.destroyBeforeAlert) {
        allowLeaveRef.current = true;
        optionsRef.current.destroyEditor();
      }
      const meta = groupMetaRef.current;
      await alertDialog(
        buildFileGroupAccessNotice(events, {
          groupName: meta?.name,
          ownerName: meta?.ownerName,
        }),
      );
      if (!optionsRef.current.destroyBeforeAlert) {
        allowLeaveRef.current = true;
        optionsRef.current.destroyEditor();
      }
      if (events.some((event) => event.kind === 'deleted' || event.kind === 'catalog')) {
        dispatch(fileGroupRemoved(groupId));
      }
      router.push(href);
    },
    [alertDialog, allowLeaveRef, dispatch, groupId, router],
  );

  /** Пинг каталога: права могли снять прямо во время работы в редакторе. Возвращает true, если доступ потерян. */
  const checkAccess = useCallback(
    async (deleted: boolean): Promise<boolean> => {
      if (accessLostRef.current) return true;
      if (deleted) {
        await leaveWithAccessNotice([{ kind: 'deleted' }], '/file-groups');
        return true;
      }
      try {
        const detail: FileGroupDetail = await dispatch(
          fetchFileGroupDetail(groupId, undefined, { silent: true }),
        );
        groupMetaRef.current = {
          name: detail.group.name,
          ownerName: detail.group.owner.fullName,
        };
        const file = detail.files.find((item) => item.id === fileId);
        if (!file) {
          await leaveWithAccessNotice(
            [{ kind: 'file_deleted', fileName: optionsRef.current.getFileTitle() }],
            backHref,
          );
          return true;
        }
        if (!optionsRef.current.isEditing()) return false;
        if (!file.canWrite) {
          await leaveWithAccessNotice([{ kind: 'edit', fileNames: [file.name] }], backHref);
          return true;
        }
        return false;
      } catch (error) {
        if (isFileGroupAccessError(error)) {
          await leaveWithAccessNotice([{ kind: 'catalog' }], '/file-groups');
          return true;
        }
        return false;
      }
    },
    [backHref, dispatch, fileId, groupId, leaveWithAccessNotice],
  );

  useEffect(() => {
    return subscribeMercure(`/file-groups/${groupId}`, {
      onMessage: (raw) => {
        let data: FileGroupRealtimeEvent;
        try {
          data = JSON.parse(raw) as FileGroupRealtimeEvent;
        } catch {
          return;
        }
        if (data.type !== 'catalog_changed' && data.type !== 'group_deleted') return;
        if (currentUserId != null && data.senderId === currentUserId) return;
        if (
          data.type === 'catalog_changed' &&
          data.event != null &&
          !ACCESS_EVENTS.has(data.event)
        ) {
          return;
        }
        void checkAccess(data.type === 'group_deleted');
      },
    });
  }, [checkAccess, currentUserId, groupId]);

  useEffect(() => {
    const unsaved = () =>
      optionsRef.current.isEditing() &&
      optionsRef.current.isDirty() &&
      !allowLeaveRef.current;
    const onBeforeUnload = (event: BeforeUnloadEvent) => {
      if (!unsaved()) return;
      event.preventDefault();
      event.returnValue = '';
    };
    const onClick = (event: MouseEvent) => {
      if (
        !unsaved() ||
        event.button !== 0 ||
        event.metaKey ||
        event.ctrlKey ||
        event.shiftKey ||
        event.altKey
      ) {
        return;
      }
      const anchor = (event.target as Element | null)?.closest?.('a');
      if (!anchor || anchor.target === '_blank' || anchor.hasAttribute('download')) return;
      const href = anchor.getAttribute('href');
      if (!href || href.startsWith('#')) return;
      if (window.confirm('Файл не сохранён. Уйти без сохранения?')) {
        allowLeaveRef.current = true;
        return;
      }
      event.preventDefault();
      event.stopPropagation();
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    document.addEventListener('click', onClick, true);
    return () => {
      window.removeEventListener('beforeunload', onBeforeUnload);
      document.removeEventListener('click', onClick, true);
    };
  }, [allowLeaveRef]);

  return { checkAccess, leaveWithAccessNotice };
}
