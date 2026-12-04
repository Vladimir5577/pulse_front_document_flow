'use client';

import { EllipsisVertical, File as FileIcon, Pencil, Plus, TrashBin } from '@gravity-ui/icons';
import { Button, Dropdown, Label, Skeleton } from '@heroui/react';
import { EmptyState, Widget } from '@heroui-pro/react';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useRef, useState } from 'react';

import { useConfirm, usePrompt } from '@/components/Dialog';
import { toast } from '@/components/Toast';
import { deleteFileGroupFile, renameFileGroupFile, uploadFileGroupFile } from '@/features/FileGroups/api';
import { fileExt, formatFileSize, MAX_FILE_BYTES, OFFICE_EXT } from '@/features/FileGroups/fileGroupUtils';
import { formatDateHumanized } from '@/lib/utils';

import { createOfficeFile, fetchOffice, type OfficeFile, type OfficeFormat } from './api';

const CREATE_LABEL: Record<OfficeFormat, string> = {
  docx: 'Документ Word',
  xlsx: 'Таблица Excel',
  pptx: 'Презентация',
};

function editorHref(groupId: number, fileId: number): string {
  return `/file-groups/${groupId}/files/${fileId}/edit?from=office`;
}

export function OfficeDesk() {
  const router = useRouter();
  const promptDialog = usePrompt();
  const confirmDialog = useConfirm();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [groupId, setGroupId] = useState<number | null>(null);
  const [files, setFiles] = useState<OfficeFile[]>([]);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const desk = await fetchOffice();
      setGroupId(desk.groupId);
      setFiles(desk.files);
      setFailed(false);
    } catch {
      setFailed(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const create = useCallback(async (format: OfficeFormat) => {
    const name = await promptDialog({
      title: CREATE_LABEL[format],
      label: 'Имя файла',
      defaultValue: 'Без названия',
      confirmLabel: 'Создать',
      required: true,
    });
    if (name == null) return;
    setBusy(true);
    try {
      const created = await createOfficeFile(name, format);
      router.push(editorHref(created.groupId, created.file.id));
    } finally {
      setBusy(false);
    }
  }, [promptDialog, router]);

  const upload = useCallback(async (list: FileList | null) => {
    const file = list?.[0];
    if (!file || groupId == null) return;
    if (!OFFICE_EXT.has(fileExt(file.name))) {
      toast.error('В офис можно загрузить docx, xlsx, pptx и pdf');
      return;
    }
    if (file.size > MAX_FILE_BYTES) {
      toast.error('Файл больше 10 МБ');
      return;
    }
    setBusy(true);
    try {
      await uploadFileGroupFile(groupId, file);
      await load();
    } finally {
      setBusy(false);
    }
  }, [groupId, load]);

  const rename = useCallback(async (file: OfficeFile) => {
    if (groupId == null) return;
    const dot = file.name.lastIndexOf('.');
    const stem = dot > 0 ? file.name.slice(0, dot) : file.name;
    const name = await promptDialog({
      title: 'Переименовать',
      label: 'Имя файла',
      defaultValue: stem,
      confirmLabel: 'Сохранить',
      required: true,
    });
    if (name == null || name.trim() === stem) return;
    setBusy(true);
    try {
      await renameFileGroupFile(groupId, file.id, name);
      await load();
    } finally {
      setBusy(false);
    }
  }, [groupId, load, promptDialog]);

  const remove = useCallback(async (file: OfficeFile) => {
    if (groupId == null) return;
    const ok = await confirmDialog({
      title: 'Удалить файл?',
      message: file.name,
      confirmLabel: 'Удалить',
      danger: true,
    });
    if (!ok) return;
    setBusy(true);
    try {
      await deleteFileGroupFile(groupId, file.id);
      await load();
    } finally {
      setBusy(false);
    }
  }, [confirmDialog, groupId, load]);

  return (
    <Widget className="w-full">
      <Widget.Header className="h-auto flex-col items-stretch gap-3 py-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="min-w-0">
          <Widget.Title className="block">Офис</Widget.Title>
          <Widget.Description className="mt-1 block max-w-2xl text-pretty">
            Личные документы. Файл появляется сразу, правки записываются кнопкой «Сохранить» в редакторе.
          </Widget.Description>
        </div>
        <div className="flex flex-wrap gap-2">
          <Dropdown>
            <Button size="sm" variant="primary" isDisabled={busy}>
              <Plus className="size-4" />
              Создать
            </Button>
            <Dropdown.Popover placement="bottom end" className="min-w-[200px]">
              <Dropdown.Menu
                aria-label="Новый файл"
                onAction={(key) => {
                  if (key === 'docx' || key === 'xlsx' || key === 'pptx') void create(key);
                }}
              >
                <Dropdown.Item id="docx" textValue="Документ Word">
                  <Label>Документ Word</Label>
                </Dropdown.Item>
                <Dropdown.Item id="xlsx" textValue="Таблица Excel">
                  <Label>Таблица Excel</Label>
                </Dropdown.Item>
                <Dropdown.Item id="pptx" textValue="Презентация">
                  <Label>Презентация</Label>
                </Dropdown.Item>
              </Dropdown.Menu>
            </Dropdown.Popover>
          </Dropdown>
          <Button size="sm" variant="secondary" isDisabled={busy || groupId == null} onPress={() => fileInputRef.current?.click()}>
            Загрузить
          </Button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".docx,.xlsx,.pptx,.pdf"
            className="hidden"
            onChange={(event) => {
              void upload(event.target.files);
              event.target.value = '';
            }}
          />
        </div>
      </Widget.Header>
      <Widget.Content className="bg-transparent p-0 shadow-none [box-shadow:none]">
        {failed ? (
          <p className="text-muted px-4 pb-4 text-sm">Не удалось загрузить файлы.</p>
        ) : loading && files.length === 0 ? (
          <div className="flex flex-col gap-2 px-4 pb-4">
            <Skeleton className="h-12 rounded-xl" />
            <Skeleton className="h-12 rounded-xl" />
          </div>
        ) : files.length === 0 ? (
          <EmptyState className="py-10">
            <EmptyState.Header>
              <EmptyState.Media variant="icon">
                <FileIcon className="size-6" />
              </EmptyState.Media>
              <EmptyState.Title>Пока нет файлов</EmptyState.Title>
              <EmptyState.Description>Создайте документ, таблицу или презентацию.</EmptyState.Description>
            </EmptyState.Header>
          </EmptyState>
        ) : (
          <ul className="flex flex-col">
            {files.map((file) => (
              <li key={file.id} className="flex items-center gap-3 border-b px-4 py-2 last:border-b-0">
                <button
                  type="button"
                  className="min-w-0 flex-1 truncate text-left text-sm"
                  onClick={() => {
                    if (groupId != null) router.push(editorHref(groupId, file.id));
                  }}
                >
                  {file.name}
                </button>
                <span className="text-muted shrink-0 text-xs">{formatFileSize(file.size)}</span>
                <span className="text-muted hidden shrink-0 text-xs sm:inline">{formatDateHumanized(file.createdAt)}</span>
                <Dropdown>
                  <Button isIconOnly size="sm" variant="ghost" aria-label={`Действия с файлом «${file.name}»`}>
                    <EllipsisVertical className="size-4" />
                  </Button>
                  <Dropdown.Popover placement="bottom end">
                    <Dropdown.Menu
                      aria-label={`Действия с файлом «${file.name}»`}
                      onAction={(key) => {
                        if (key === 'rename') void rename(file);
                        if (key === 'delete') void remove(file);
                      }}
                    >
                      <Dropdown.Item id="rename" textValue="Переименовать">
                        <Pencil className="text-muted size-4 shrink-0" />
                        <Label>Переименовать</Label>
                      </Dropdown.Item>
                      <Dropdown.Item id="delete" textValue="Удалить" variant="danger">
                        <TrashBin className="text-danger size-4 shrink-0" />
                        <Label>Удалить</Label>
                      </Dropdown.Item>
                    </Dropdown.Menu>
                  </Dropdown.Popover>
                </Dropdown>
              </li>
            ))}
          </ul>
        )}
      </Widget.Content>
    </Widget>
  );
}
