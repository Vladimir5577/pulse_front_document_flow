'use client';

import {
  ChevronRight,
  FileLetterP,
  FileLetterW,
  FileLetterX,
  FileText,
  FileZipper,
  Folder,
  Lock,
  Picture,
} from '@gravity-ui/icons';
import type { Key } from '@heroui/react';
import {
  Button,
  Checkbox,
  Label,
  ListBox,
  Modal,
  SearchField,
  Select,
  Spinner,
} from '@heroui/react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { setAttachmentSourcePath } from '@/components/Attachments/utils';
import { DiagramIcon } from '@/components/Icons/DiagramIcon';
import { cn } from '@/lib/utils';
import {
  fetchFileGroupDetail,
  fetchFileGroupsList,
} from '@/redux/fileGroups/fileGroupsThunk';
import { useAppDispatch } from '@/redux/hooks';
import type {
  FileGroupDetail,
  FileGroupFileItem,
  FileGroupFolderItem,
  FileGroupSummary,
} from '@/types/features/fileGroups';

import { fetchFileGroupItemAsFile } from './api';
import { fileKind, filesLabel, formatFileSize } from './fileGroupUtils';

const FILE_ICONS = {
  diagram: { Icon: DiagramIcon, className: 'text-violet-600' },
  word: { Icon: FileLetterW, className: 'text-blue-600' },
  excel: { Icon: FileLetterX, className: 'text-emerald-600' },
  slides: { Icon: FileLetterP, className: 'text-orange-500' },
  pdf: { Icon: FileText, className: 'text-danger' },
  image: { Icon: Picture, className: 'text-accent' },
  archive: { Icon: FileZipper, className: 'text-warning' },
  other: { Icon: FileText, className: 'text-muted' },
} as const;

type PickedEntry = {
  groupId: number;
  file: FileGroupFileItem;
  sourcePath: string;
};

type FileGroupPickerDialogProps = {
  isOpen: boolean;
  accept?: string;
  onOpenChange: (open: boolean) => void;
  onPick: (files: File[]) => void | Promise<void>;
};

function parseExtensions(accept?: string): string[] {
  if (!accept || accept === '*/*') return [];
  return accept
    .split(',')
    .map((part) => part.trim().toLowerCase())
    .filter((part) => part.startsWith('.'));
}

function compareNames(a: string, b: string): number {
  return a.localeCompare(b, 'ru', { sensitivity: 'base', numeric: true });
}

function groupOptionTitle(group: FileGroupSummary): string {
  if (group.personal) return `${group.name} (личный)`;
  if (group.isOwner) return group.name;
  const owner = group.owner?.fullName?.trim();
  return owner ? `${group.name} · ${owner}` : group.name;
}

export function FileGroupPickerDialog({
  isOpen,
  accept,
  onOpenChange,
  onPick,
}: FileGroupPickerDialogProps) {
  const dispatch = useAppDispatch();
  const [groups, setGroups] = useState<FileGroupSummary[]>([]);
  const [groupsLoading, setGroupsLoading] = useState(false);
  const [activeGroupId, setActiveGroupId] = useState<number | null>(null);
  const [detail, setDetail] = useState<FileGroupDetail | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [folderId, setFolderId] = useState<number | null>(null);
  const [query, setQuery] = useState('');
  const [picked, setPicked] = useState<Map<string, PickedEntry>>(() => new Map());
  const [submitting, setSubmitting] = useState(false);
  const detailCacheRef = useRef<Map<number, FileGroupDetail>>(new Map());

  const allowedExtensions = useMemo(() => parseExtensions(accept), [accept]);

  const loadGroupDetail = useCallback(
    async (groupId: number) => {
      const cached = detailCacheRef.current.get(groupId);
      if (cached) {
        setDetail(cached);
        return;
      }
      setDetailLoading(true);
      try {
        const loaded = await dispatch(fetchFileGroupDetail(groupId));
        detailCacheRef.current.set(groupId, loaded);
        setDetail(loaded);
      } catch {
        setDetail(null);
      } finally {
        setDetailLoading(false);
      }
    },
    [dispatch],
  );

  useEffect(() => {
    if (!isOpen) {
      setQuery('');
      setFolderId(null);
      setPicked(new Map());
      setDetail(null);
      setActiveGroupId(null);
      setSubmitting(false);
      detailCacheRef.current.clear();
      return;
    }

    let cancelled = false;
    setGroupsLoading(true);
    void dispatch(fetchFileGroupsList())
      .then((list) => {
        if (cancelled) return;
        setGroups(list);
        const initial = list.find((group) => group.personal) ?? list[0] ?? null;
        if (initial) {
          setActiveGroupId(initial.id);
          void loadGroupDetail(initial.id);
        }
      })
      .catch(() => {
        if (!cancelled) setGroups([]);
      })
      .finally(() => {
        if (!cancelled) setGroupsLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [dispatch, isOpen, loadGroupDetail]);

  const handleSelectGroup = useCallback(
    (nextGroupId: number) => {
      if (nextGroupId === activeGroupId) return;
      setActiveGroupId(nextGroupId);
      setFolderId(null);
      setQuery('');
      void loadGroupDetail(nextGroupId);
    },
    [activeGroupId, loadGroupDetail],
  );

  const foldersById = useMemo(() => {
    const map = new Map<number, FileGroupFolderItem>();
    for (const folder of detail?.folders ?? []) {
      map.set(folder.id, folder);
    }
    return map;
  }, [detail]);

  const breadcrumbs = useMemo(() => {
    const trail: FileGroupFolderItem[] = [];
    const seen = new Set<number>();
    let current = folderId;
    while (current != null && !seen.has(current)) {
      seen.add(current);
      const node = foldersById.get(current);
      if (!node) break;
      trail.unshift(node);
      current = node.parentId;
    }
    return trail;
  }, [folderId, foldersById]);

  const buildFolderPath = useCallback(
    (targetId: number | null): string => {
      if (targetId == null) return '';
      const parts: string[] = [];
      const seen = new Set<number>();
      let current: number | null = targetId;
      while (current != null && !seen.has(current)) {
        seen.add(current);
        const node = foldersById.get(current);
        if (!node) break;
        parts.unshift(node.name);
        current = node.parentId;
      }
      return parts.join(' / ');
    },
    [foldersById],
  );

  const searchText = query.trim().toLowerCase();
  const isSearching = searchText.length > 0;

  const visibleFolders = useMemo(() => {
    if (!detail || isSearching) return [];
    return detail.folders
      .filter((folder) => folder.parentId === folderId)
      .sort((a, b) => compareNames(a.name, b.name));
  }, [detail, folderId, isSearching]);

  const visibleFiles = useMemo(() => {
    if (!detail) return [];
    const filtered = isSearching
      ? detail.files.filter((file) => file.name.toLowerCase().includes(searchText))
      : detail.files.filter((file) => file.folderId === folderId);
    return [...filtered].sort((a, b) => compareNames(a.name, b.name));
  }, [detail, folderId, isSearching, searchText]);

  const isFileAllowed = useCallback(
    (filename: string) =>
      allowedExtensions.length === 0 ||
      allowedExtensions.some((ext) => filename.toLowerCase().endsWith(ext)),
    [allowedExtensions],
  );

  const activeGroup = useMemo(
    () => groups.find((group) => group.id === activeGroupId) ?? null,
    [activeGroupId, groups],
  );

  const togglePick = useCallback(
    (file: FileGroupFileItem) => {
      if (activeGroupId == null || submitting || !isFileAllowed(file.name)) return;
      const key = `${activeGroupId}:${file.id}`;
      const groupName = detail?.group.name ?? activeGroup?.name ?? '';
      const folderPath = buildFolderPath(file.folderId);
      const sourcePath = ['Файлы', groupName, folderPath].filter(Boolean).join(' / ');
      setPicked((prev) => {
        const next = new Map(prev);
        if (next.has(key)) next.delete(key);
        else next.set(key, { groupId: activeGroupId, file, sourcePath });
        return next;
      });
    },
    [activeGroup, activeGroupId, buildFolderPath, detail, isFileAllowed, submitting],
  );

  const handleConfirm = async () => {
    if (picked.size === 0 || submitting) return;
    setSubmitting(true);
    try {
      const entries = Array.from(picked.values());
      const files = await Promise.all(
        entries.map(async (entry) => {
          const file = await fetchFileGroupItemAsFile(entry.groupId, entry.file);
          return setAttachmentSourcePath(file, entry.sourcePath);
        }),
      );
      await onPick(files);
      onOpenChange(false);
    } catch {
      // apiFetch уже показал причину ошибки
    } finally {
      setSubmitting(false);
    }
  };

  const loading = groupsLoading || detailLoading;

  return (
    <Modal.Backdrop isOpen={isOpen} onOpenChange={(open) => !submitting && onOpenChange(open)}>
      <Modal.Container placement="center">
        <Modal.Dialog className="max-w-xl">
          <Modal.CloseTrigger isDisabled={submitting} />
          <Modal.Header>
            <Modal.Heading>Выбрать из Файлов</Modal.Heading>
          </Modal.Header>

          <Modal.Body className="flex flex-col gap-3">
            {groups.length > 1 ? (
              <Select
                aria-label="Каталог"
                className="w-full"
                isDisabled={submitting}
                value={activeGroupId != null ? String(activeGroupId) : null}
                onChange={(next: Key | null) => {
                  if (next != null) handleSelectGroup(Number(next));
                }}
              >
                <Label>Каталог</Label>
                <Select.Trigger>
                  <Select.Value />
                  <Select.Indicator />
                </Select.Trigger>
                <Select.Popover>
                  <ListBox>
                    {groups.map((group) => (
                      <ListBox.Item
                        key={group.id}
                        id={String(group.id)}
                        textValue={groupOptionTitle(group)}
                      >
                        <span className="inline-flex min-w-0 items-center gap-2">
                          {group.personal ? (
                            <Lock className="text-accent size-3.5 shrink-0" />
                          ) : (
                            <Folder className="text-muted size-3.5 shrink-0" />
                          )}
                          <span className="truncate">{groupOptionTitle(group)}</span>
                        </span>
                        <ListBox.ItemIndicator />
                      </ListBox.Item>
                    ))}
                  </ListBox>
                </Select.Popover>
              </Select>
            ) : activeGroup ? (
              <div className="text-muted inline-flex items-center gap-1.5 text-xs font-medium">
                <Lock className="text-accent size-3.5 shrink-0" />
                <span>{activeGroup.name}</span>
              </div>
            ) : null}

            <SearchField
              aria-label="Поиск файла по названию"
              isDisabled={submitting || !detail}
              value={query}
              variant="primary"
              onChange={setQuery}
            >
              <SearchField.Group className="w-full">
                <SearchField.SearchIcon />
                <SearchField.Input placeholder="Поиск по имени файла…" />
                <SearchField.ClearButton />
              </SearchField.Group>
            </SearchField>

            {!isSearching && detail ? (
              <nav aria-label="Путь в каталоге" className="flex flex-wrap items-center gap-1 text-xs">
                <button
                  className={cn(
                    'rounded px-1.5 py-0.5 transition-colors',
                    folderId === null
                      ? 'text-foreground font-medium'
                      : 'text-muted hover:text-foreground hover:bg-default/60',
                  )}
                  disabled={folderId === null || submitting}
                  type="button"
                  onClick={() => setFolderId(null)}
                >
                  {detail.group.name}
                </button>
                {breadcrumbs.map((crumb) => {
                  const isCurrent = crumb.id === folderId;
                  return (
                    <span key={crumb.id} className="inline-flex items-center gap-1">
                      <ChevronRight className="text-muted size-3 shrink-0" />
                      <button
                        className={cn(
                          'max-w-40 truncate rounded px-1.5 py-0.5 transition-colors',
                          isCurrent
                            ? 'text-foreground font-medium'
                            : 'text-muted hover:text-foreground hover:bg-default/60',
                        )}
                        disabled={isCurrent || submitting}
                        type="button"
                        onClick={() => setFolderId(crumb.id)}
                      >
                        {crumb.name}
                      </button>
                    </span>
                  );
                })}
              </nav>
            ) : null}

            <div className="border-border max-h-80 min-h-48 overflow-y-auto rounded-xl border">
              {loading ? (
                <div className="flex h-48 items-center justify-center">
                  <Spinner color="accent" size="md" />
                </div>
              ) : visibleFolders.length === 0 && visibleFiles.length === 0 ? (
                <div className="text-muted flex h-48 flex-col items-center justify-center gap-1 px-4 text-center text-sm">
                  <span>
                    {isSearching ? 'Файлы не найдены' : 'В этой папке пока нет файлов'}
                  </span>
                </div>
              ) : (
                <ul className="divide-border flex flex-col divide-y">
                  {visibleFolders.map((folder) => (
                    <li key={`folder-${folder.id}`}>
                      <button
                        className="hover:bg-default/60 flex w-full items-center gap-3 px-3 py-2.5 text-left transition-colors disabled:opacity-60"
                        disabled={submitting}
                        type="button"
                        onClick={() => setFolderId(folder.id)}
                      >
                        <Folder className="text-accent size-4 shrink-0" />
                        <span className="text-foreground min-w-0 flex-1 truncate text-sm font-medium">
                          {folder.name}
                        </span>
                        <ChevronRight className="text-muted size-3.5 shrink-0" />
                      </button>
                    </li>
                  ))}

                  {visibleFiles.map((file) => {
                    const key = `${activeGroupId}:${file.id}`;
                    const isSelected = picked.has(key);
                    const allowed = isFileAllowed(file.name);
                    const { Icon, className: iconClass } = FILE_ICONS[fileKind(file.name)];
                    const location = isSearching ? buildFolderPath(file.folderId) : '';

                    return (
                      <li key={`file-${file.id}`}>
                        <div
                          role="button"
                          tabIndex={!allowed || submitting ? -1 : 0}
                          aria-disabled={!allowed || submitting}
                          className={cn(
                            'flex w-full items-center gap-3 px-3 py-2 text-left transition-colors select-none',
                            allowed && !submitting
                              ? 'hover:bg-default/60 cursor-pointer'
                              : 'cursor-not-allowed opacity-50',
                            isSelected ? 'bg-accent/10' : '',
                          )}
                          onClick={() => togglePick(file)}
                          onKeyDown={(event) => {
                            if (event.key === 'Enter' || event.key === ' ') {
                              event.preventDefault();
                              togglePick(file);
                            }
                          }}
                        >
                          <span onClick={(event) => event.stopPropagation()}>
                            <Checkbox
                              aria-label={file.name}
                              isDisabled={!allowed || submitting}
                              isSelected={isSelected}
                              onChange={() => togglePick(file)}
                            >
                              <Checkbox.Content>
                                <Checkbox.Control>
                                  <Checkbox.Indicator />
                                </Checkbox.Control>
                              </Checkbox.Content>
                            </Checkbox>
                          </span>
                          <Icon className={cn('size-4 shrink-0', iconClass)} />
                          <span className="min-w-0 flex-1">
                            <span className="text-foreground block truncate text-sm">
                              {file.name}
                            </span>
                            <span className="text-muted block truncate text-xs">
                              {formatFileSize(file.size)}
                              {location ? ` · ${location}` : ''}
                              {!allowed ? ' · неподходящий формат' : ''}
                            </span>
                          </span>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          </Modal.Body>

          <Modal.Footer className="flex items-center justify-between gap-2">
            <span className="text-muted text-xs">
              {picked.size > 0 ? `Выбрано: ${filesLabel(picked.size)}` : ''}
            </span>
            <div className="flex items-center gap-2">
              <Button
                isDisabled={submitting}
                variant="secondary"
                onPress={() => onOpenChange(false)}
              >
                Отмена
              </Button>
              <Button
                isDisabled={picked.size === 0 || submitting}
                variant="primary"
                onPress={() => void handleConfirm()}
              >
                {submitting ? <Spinner color="current" size="sm" /> : null}
                {picked.size > 0 ? `Прикрепить (${picked.size})` : 'Прикрепить'}
              </Button>
            </div>
          </Modal.Footer>
        </Modal.Dialog>
      </Modal.Container>
    </Modal.Backdrop>
  );
}
