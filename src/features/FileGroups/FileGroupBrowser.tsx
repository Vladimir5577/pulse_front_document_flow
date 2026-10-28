'use client';

import { Button, Checkbox, Input, Label, Spinner, TextField } from '@heroui/react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';

import { toast } from '@/components/Toast';
import { downloadAuthedFile, fetchAuthedBlob } from '@/lib/download';
import {
  addFileGroupMember,
  createFileGroupFolder,
  deleteFileGroup,
  deleteFileGroupFile,
  deleteFileGroupFolder,
  fetchFileGroup,
  removeFileGroupMember,
  renameFileGroup,
  saveFileGroupWriters,
  searchFileGroupUsers,
  uploadFileGroupFile,
  type FileGroupDetail,
  type FileGroupFileItem,
  type FileGroupUser,
} from '@/features/FileGroups/api';

const OFFICE_EXT = new Set(['docx', 'xlsx', 'pptx', 'pdf']);
const IMAGE_EXT = new Set(['jpg', 'jpeg', 'png', 'gif', 'webp']);

function fileExt(name: string): string {
  const dot = name.lastIndexOf('.');
  return dot === -1 ? '' : name.slice(dot + 1).toLowerCase();
}

function fileHint(file: FileGroupFileItem): string {
  const ext = fileExt(file.name);
  if (IMAGE_EXT.has(ext)) return 'Просмотр';
  if (!OFFICE_EXT.has(ext)) return 'Скачивание';
  return file.canWrite ? 'Можно править' : 'Просмотр';
}

function formatSize(size: number): string {
  if (size < 1024) return `${size} Б`;
  if (size < 1024 * 1024) return `${Math.round(size / 1024)} КБ`;
  return `${(size / (1024 * 1024)).toFixed(1)} МБ`;
}

export function FileGroupBrowser({ groupId }: { groupId: number }) {
  const router = useRouter();
  const folderParam = useSearchParams().get('folder');
  const folderId = folderParam ? Number.parseInt(folderParam, 10) : undefined;
  const currentFolderId = folderId && folderId > 0 ? folderId : undefined;
  const [detail, setDetail] = useState<FileGroupDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [groupName, setGroupName] = useState('');
  const [folderName, setFolderName] = useState('');
  const [query, setQuery] = useState('');
  const [found, setFound] = useState<FileGroupUser[]>([]);
  const [writersOf, setWritersOf] = useState<number | null>(null);
  const [picked, setPicked] = useState<number[]>([]);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const next = await fetchFileGroup(groupId, currentFolderId);
      setDetail(next);
      setGroupName(next.group.name);
    } catch {
      setDetail(null);
    } finally {
      setLoading(false);
    }
  }, [currentFolderId, groupId]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    const text = query.trim();
    if (text.length < 2) {
      setFound([]);
      return;
    }
    let cancelled = false;
    void searchFileGroupUsers(text)
      .then((users) => {
        if (!cancelled) setFound(users);
      })
      .catch(() => {
        if (!cancelled) setFound([]);
      });
    return () => {
      cancelled = true;
    };
  }, [query]);

  const apply = (next: FileGroupDetail) => {
    setDetail(next);
    setGroupName(next.group.name);
  };

  const openFile = (file: FileGroupFileItem) => {
    const ext = fileExt(file.name);
    const url = `/spa/api/file-groups/${groupId}/files/${file.id}/content`;
    if (IMAGE_EXT.has(ext)) {
      const popup = window.open('about:blank', '_blank');
      void fetchAuthedBlob(url)
        .then((blob) => {
          const objectUrl = URL.createObjectURL(blob);
          if (popup) popup.location.href = objectUrl;
        })
        .catch(() => popup?.close());
      return;
    }
    if (!OFFICE_EXT.has(ext)) {
      void downloadAuthedFile(url, file.name).catch(() => undefined);
      return;
    }
    const folderQuery = currentFolderId ? `?folder=${currentFolderId}` : '';
    router.push(`/file-groups/${groupId}/files/${file.id}/edit${folderQuery}`);
  };

  const toggleWriters = (file: FileGroupFileItem) => {
    if (writersOf === file.id) {
      setWritersOf(null);
      return;
    }
    setWritersOf(file.id);
    setPicked(file.writers.map((writer) => writer.id));
  };

  if (loading && !detail) {
    return (
      <div className="flex justify-center py-16">
        <Spinner color="accent" />
      </div>
    );
  }

  if (!detail) {
    return <p className="p-4 text-sm">Группа не найдена или нет доступа.</p>;
  }

  const owner = detail.group.isOwner;
  const taken = new Set([detail.group.owner.id, ...detail.members.map((member) => member.id)]);

  const openFolder = (id?: number) => {
    router.push(id ? `/file-groups/${groupId}?folder=${id}` : `/file-groups/${groupId}`);
  };

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-4 p-4">
      <div className="flex flex-wrap items-end gap-2">
        <Button size="sm" variant="ghost" onPress={() => router.push('/file-groups')}>
          К группам
        </Button>
        {owner ? (
          <TextField className="min-w-0 flex-1" name="file-group-rename">
            <Label className="sr-only">Название группы</Label>
            <Input value={groupName} variant="secondary" onChange={(event) => setGroupName(event.target.value)} />
          </TextField>
        ) : (
          <h1 className="min-w-0 flex-1 truncate text-lg font-semibold">{detail.group.name}</h1>
        )}
        {owner ? (
          <>
            <Button
              size="sm"
              variant="secondary"
              onPress={() => {
                const name = groupName.trim();
                if (!name || name === detail.group.name) return;
                void renameFileGroup(groupId, name).then(() => load());
              }}
            >
              Переименовать
            </Button>
            <Button
              size="sm"
              variant="danger"
              onPress={() => {
                if (!window.confirm(`Удалить группу «${detail.group.name}» вместе с файлами?`)) return;
                void deleteFileGroup(groupId).then(() => router.push('/file-groups'));
              }}
            >
              Удалить группу
            </Button>
          </>
        ) : null}
      </div>

      <div className="flex flex-wrap items-center gap-1 text-sm">
        <button className="text-accent" type="button" onClick={() => openFolder()}>
          {detail.group.name}
        </button>
        {detail.breadcrumbs.map((crumb) => (
          <span key={crumb.id} className="flex items-center gap-1">
            <span className="text-muted">/</span>
            <button className="text-accent" type="button" onClick={() => openFolder(crumb.id)}>
              {crumb.name}
            </button>
          </span>
        ))}
      </div>

      {owner ? (
        <div className="border-border flex flex-col gap-3 rounded-xl border p-3">
          <div className="flex flex-wrap items-end gap-2">
            <TextField className="min-w-[12rem] flex-1" name="file-group-folder">
              <Label>Новая папка</Label>
              <Input
                value={folderName}
                variant="secondary"
                onChange={(event) => setFolderName(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key !== 'Enter') return;
                  const name = folderName.trim();
                  if (!name) return;
                  void createFileGroupFolder(groupId, name, currentFolderId).then((next) => {
                    setFolderName('');
                    apply(next);
                  });
                }}
              />
            </TextField>
            <Button
              variant="secondary"
              isDisabled={folderName.trim() === ''}
              onPress={() => {
                const name = folderName.trim();
                if (!name) return;
                void createFileGroupFolder(groupId, name, currentFolderId).then((next) => {
                  setFolderName('');
                  apply(next);
                });
              }}
            >
              Создать папку
            </Button>
            <Button
              variant="secondary"
              onPress={() => document.getElementById('file-group-upload')?.click()}
            >
              Загрузить файл
            </Button>
            <input
              id="file-group-upload"
              className="sr-only"
              type="file"
              onChange={(event) => {
                const file = event.target.files?.[0];
                event.target.value = '';
                if (!file) return;
                void uploadFileGroupFile(groupId, file, currentFolderId)
                  .then((next) => {
                    apply(next);
                    toast.success('Файл загружен');
                  })
                  .catch(() => undefined);
              }}
            />
          </div>
          <div className="flex flex-col gap-2">
            <span className="text-sm font-medium">Участники</span>
            <p className="text-muted text-xs">Видят все файлы. Снятие с группы забирает и запись, и просмотр.</p>
            <div className="flex flex-wrap gap-1">
              {detail.members.map((member) => (
                <Button
                  key={member.id}
                  size="sm"
                  variant="secondary"
                  onPress={() => {
                    void removeFileGroupMember(groupId, member.id, currentFolderId).then((next) => {
                      apply(next);
                      toast.success(`${member.fullName} удалён из группы`);
                    });
                  }}
                >
                  {member.fullName} ×
                </Button>
              ))}
              {detail.members.length === 0 ? <span className="text-muted text-xs">Пока только вы</span> : null}
            </div>
            <TextField className="max-w-sm" name="file-group-member-search">
              <Label className="sr-only">Найти сотрудника</Label>
              <Input
                placeholder="Найти сотрудника"
                value={query}
                variant="secondary"
                onChange={(event) => setQuery(event.target.value)}
              />
            </TextField>
            {found
              .filter((user) => !taken.has(user.id))
              .map((user) => (
                <button
                  key={user.id}
                  className="text-left text-sm"
                  type="button"
                  onClick={() => {
                    setQuery('');
                    setFound([]);
                    void addFileGroupMember(groupId, user.id, currentFolderId).then(apply);
                  }}
                >
                  {user.fullName}
                </button>
              ))}
          </div>
        </div>
      ) : (
        <p className="text-muted text-sm">
          Создатель: {detail.group.owner.fullName}. Участников: {detail.members.length}.
        </p>
      )}

      {detail.folders.length === 0 && detail.files.length === 0 ? (
        <p className="text-muted text-sm">Папка пустая.</p>
      ) : (
        <ul className="border-border bg-default flex flex-col rounded-xl border">
          {detail.folders.map((folder) => (
            <li key={folder.id} className="border-border flex items-center gap-2 border-b px-3 py-2 last:border-b-0">
              <button className="min-w-0 flex-1 text-left text-sm" type="button" onClick={() => openFolder(folder.id)}>
                {folder.name}
              </button>
              {owner ? (
                <Button
                  size="sm"
                  variant="ghost"
                  onPress={() => {
                    if (!window.confirm(`Удалить папку «${folder.name}» и всё, что внутри?`)) return;
                    void deleteFileGroupFolder(groupId, folder.id).then(apply);
                  }}
                >
                  Удалить
                </Button>
              ) : null}
            </li>
          ))}
          {detail.files.map((file) => (
            <li key={file.id} className="border-border flex flex-col gap-2 border-b px-3 py-2 last:border-b-0">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  className="min-w-0 flex-1 text-left"
                  type="button"
                  onClick={() => openFile(file)}
                >
                  <span className="block truncate text-sm">{file.name}</span>
                  <span className="text-muted block text-xs">
                    {formatSize(file.size)}
                    {' · '}
                    {fileHint(file)}
                    {file.writers.length > 0 ? ` · пишут: ${file.writers.map((writer) => writer.fullName).join(', ')}` : ''}
                  </span>
                </button>
                <Button
                  size="sm"
                  variant="secondary"
                  onPress={() => openFile(file)}
                >
                  {OFFICE_EXT.has(fileExt(file.name)) && file.canWrite ? 'Редактировать' : 'Открыть'}
                </Button>
                {owner && OFFICE_EXT.has(fileExt(file.name)) ? (
                  <Button size="sm" variant="ghost" onPress={() => toggleWriters(file)}>
                    Запись
                  </Button>
                ) : null}
                {owner ? (
                  <Button
                    size="sm"
                    variant="ghost"
                    onPress={() => {
                      if (!window.confirm(`Удалить файл «${file.name}»?`)) return;
                      void deleteFileGroupFile(groupId, file.id, currentFolderId).then(apply);
                    }}
                  >
                    Удалить
                  </Button>
                ) : null}
              </div>
              {owner && writersOf === file.id ? (
                <div className="flex flex-col gap-2 ps-1">
                  {detail.members.length === 0 ? (
                    <span className="text-muted text-xs">Сначала пригласите участников.</span>
                  ) : (
                    detail.members.map((member) => (
                      <Checkbox
                        key={member.id}
                        isSelected={picked.includes(member.id)}
                        onChange={(selected) => {
                          setPicked((current) =>
                            selected ? [...current, member.id] : current.filter((id) => id !== member.id),
                          );
                        }}
                      >
                        <Checkbox.Content>
                          <Checkbox.Control>
                            <Checkbox.Indicator />
                          </Checkbox.Control>
                          <span className="text-sm">{member.fullName}</span>
                        </Checkbox.Content>
                      </Checkbox>
                    ))
                  )}
                  <div className="flex gap-2">
                    <Button
                      size="sm"
                      variant="primary"
                      onPress={() => {
                        void saveFileGroupWriters(groupId, file.id, picked, currentFolderId).then((next) => {
                          apply(next);
                          setWritersOf(null);
                          toast.success('Права записи обновлены');
                        });
                      }}
                    >
                      Сохранить запись
                    </Button>
                    <Button size="sm" variant="ghost" onPress={() => setWritersOf(null)}>
                      Отмена
                    </Button>
                  </div>
                </div>
              ) : null}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
