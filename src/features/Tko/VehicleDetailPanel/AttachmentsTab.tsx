'use client';

import { ArrowDownToLine, Eye, File, Plus, TrashBin } from '@gravity-ui/icons';
import { Button, Tabs } from '@heroui/react';
import { useCallback, useRef, useState } from 'react';

import { DialogImagePreview } from '@/components/DialogImagePreview';
import { DialogPdfPreview } from '@/components/DialogPdfPreview';
import { toast } from '@/components/Toast';
import { downloadAuthedFile, fetchAuthedBlob } from '@/lib/download';
import { useAppDispatch } from '@/redux/hooks';
import {
  deleteTkoVehicleAttachment,
  tkoVehicleAttachmentDownloadUrl,
  uploadTkoVehicleAttachment,
} from '@/redux/tkoVehicles/tkoVehiclesThunk';
import type {
  TkoVehicleAttachment,
  TkoVehicleAttachmentContext,
} from '@/types/features/tkoVehicles';

export type PendingAttachment = {
  key: string;
  file: File;
};

type AttachmentsTabProps = {
  vehicleId?: number;
  vehicleFiles?: TkoVehicleAttachment[];
  internalFiles?: TkoVehicleAttachment[];
  pendingVehicleFiles?: PendingAttachment[];
  pendingInternalFiles?: PendingAttachment[];
  onPendingChange?: (
    context: TkoVehicleAttachmentContext,
    files: PendingAttachment[],
  ) => void;
};

function isImageFile(file: TkoVehicleAttachment): boolean {
  if (file.content_type.startsWith('image/')) return true;
  const ext = file.filename.split('.').pop()?.toLowerCase() ?? '';
  return ['png', 'jpg', 'jpeg', 'webp', 'gif'].includes(ext);
}

function isPdfFile(file: TkoVehicleAttachment): boolean {
  if (file.content_type === 'application/pdf') return true;
  return file.filename.split('.').pop()?.toLowerCase() === 'pdf';
}

function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} Б`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} КБ`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} МБ`;
}

function nextPendingKey(): string {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

async function openFileInNewTab(url: string): Promise<void> {
  const blob = await fetchAuthedBlob(url);
  const objectUrl = URL.createObjectURL(blob);
  window.open(objectUrl, '_blank', 'noopener,noreferrer');
  window.setTimeout(() => URL.revokeObjectURL(objectUrl), 60_000);
}

function AttachmentList({
  vehicleId,
  files,
  context,
  busyId,
  onBusy,
  onPreview,
}: {
  vehicleId: number;
  files: TkoVehicleAttachment[];
  context: TkoVehicleAttachmentContext;
  busyId: number | null;
  onBusy: (id: number | null) => void;
  onPreview: (file: TkoVehicleAttachment) => void;
}) {
  const dispatch = useAppDispatch();

  const handleOpen = useCallback(
    async (file: TkoVehicleAttachment) => {
      if (isImageFile(file) || isPdfFile(file)) {
        onPreview(file);
        return;
      }
      const url = tkoVehicleAttachmentDownloadUrl(vehicleId, file.id);
      onBusy(file.id);
      try {
        await openFileInNewTab(url);
      } catch {
        toast.error('Не удалось открыть файл');
      } finally {
        onBusy(null);
      }
    },
    [onBusy, onPreview, vehicleId],
  );

  const handleDownload = useCallback(
    async (file: TkoVehicleAttachment) => {
      const url = tkoVehicleAttachmentDownloadUrl(vehicleId, file.id);
      onBusy(file.id);
      try {
        await downloadAuthedFile(url, file.filename);
      } catch {
        toast.error('Не удалось скачать файл');
      } finally {
        onBusy(null);
      }
    },
    [onBusy, vehicleId],
  );

  const handleDelete = useCallback(
    async (file: TkoVehicleAttachment) => {
      if (!window.confirm(`Удалить файл «${file.filename}»?`)) return;
      onBusy(file.id);
      try {
        await dispatch(deleteTkoVehicleAttachment(vehicleId, file.id, context));
        toast.success('Файл удалён');
      } catch {
        // apiFetch toast
      } finally {
        onBusy(null);
      }
    },
    [context, dispatch, onBusy, vehicleId],
  );

  if (files.length === 0) {
    return <p className="text-muted text-sm">Файлов пока нет.</p>;
  }

  return (
    <div className="flex flex-col gap-2">
      {files.map((file) => (
        <div
          key={file.id}
          className="border-border bg-default/30 flex flex-wrap items-center gap-3 rounded-xl border p-3"
        >
          <div className="bg-muted flex size-10 shrink-0 items-center justify-center rounded-lg">
            <File className="text-muted size-5" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium">{file.filename}</p>
            <p className="text-muted text-xs">{formatSize(file.size_bytes)}</p>
          </div>
          <div className="flex shrink-0 flex-wrap gap-2">
            <Button
              size="sm"
              variant="tertiary"
              isPending={busyId === file.id}
              onPress={() => void handleOpen(file)}
            >
              <Eye className="size-4" />
              Просмотр
            </Button>
            <Button
              size="sm"
              variant="primary"
              isPending={busyId === file.id}
              onPress={() => void handleDownload(file)}
            >
              <ArrowDownToLine className="size-4" />
              Скачать
            </Button>
            <Button
              size="sm"
              variant="danger"
              isPending={busyId === file.id}
              onPress={() => void handleDelete(file)}
            >
              <TrashBin className="size-4" />
            </Button>
          </div>
        </div>
      ))}
    </div>
  );
}

function PendingAttachmentList({
  files,
  onRemove,
}: {
  files: PendingAttachment[];
  onRemove: (key: string) => void;
}) {
  if (files.length === 0) {
    return (
      <p className="text-muted text-sm">
        Файлы загрузятся после сохранения ТС.
      </p>
    );
  }

  return (
    <div className="flex flex-col gap-2">
      {files.map((item) => (
        <div
          key={item.key}
          className="border-border bg-default/30 flex flex-wrap items-center gap-3 rounded-xl border p-3"
        >
          <div className="bg-muted flex size-10 shrink-0 items-center justify-center rounded-lg">
            <File className="text-muted size-5" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium">{item.file.name}</p>
            <p className="text-muted text-xs">{formatSize(item.file.size)}</p>
          </div>
          <Button
            size="sm"
            variant="danger"
            onPress={() => onRemove(item.key)}
          >
            <TrashBin className="size-4" />
          </Button>
        </div>
      ))}
    </div>
  );
}

function FilePickerButton({
  label,
  isPending,
  onPick,
}: {
  label: string;
  isPending?: boolean;
  onPick: (files: File[]) => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);

  return (
    <>
      <input
        ref={inputRef}
        type="file"
        className="hidden"
        multiple
        onChange={(event) => {
          const list = event.target.files;
          if (list && list.length > 0) onPick(Array.from(list));
          if (inputRef.current) inputRef.current.value = '';
        }}
      />
      <Button
        size="sm"
        variant="secondary"
        isPending={isPending}
        onPress={() => inputRef.current?.click()}
      >
        <Plus className="size-4" />
        {label}
      </Button>
    </>
  );
}

function UploadButton({
  vehicleId,
  context,
  label,
}: {
  vehicleId: number;
  context: TkoVehicleAttachmentContext;
  label: string;
}) {
  const dispatch = useAppDispatch();
  const [uploading, setUploading] = useState(false);

  return (
    <FilePickerButton
      label={label}
      isPending={uploading}
      onPick={async (files) => {
        setUploading(true);
        try {
          for (const file of files) {
            await dispatch(uploadTkoVehicleAttachment(vehicleId, file, context));
          }
          toast.success('Файлы загружены');
        } catch {
          // apiFetch toast
        } finally {
          setUploading(false);
        }
      }}
    />
  );
}

export function AttachmentsTab({
  vehicleId,
  vehicleFiles = [],
  internalFiles = [],
  pendingVehicleFiles = [],
  pendingInternalFiles = [],
  onPendingChange,
}: AttachmentsTabProps) {
  const [busyId, setBusyId] = useState<number | null>(null);
  const [previewFile, setPreviewFile] = useState<TkoVehicleAttachment | null>(null);
  const isPendingMode = vehicleId == null;

  const previewUrl =
    previewFile && vehicleId != null
      ? tkoVehicleAttachmentDownloadUrl(vehicleId, previewFile.id)
      : '';

  const addPending = useCallback(
    (context: TkoVehicleAttachmentContext, files: File[]) => {
      if (!onPendingChange) return;
      const current =
        context === 'vehicle' ? pendingVehicleFiles : pendingInternalFiles;
      onPendingChange(context, [
        ...current,
        ...files.map((file) => ({ key: nextPendingKey(), file })),
      ]);
    },
    [onPendingChange, pendingInternalFiles, pendingVehicleFiles],
  );

  const removePending = useCallback(
    (context: TkoVehicleAttachmentContext, key: string) => {
      if (!onPendingChange) return;
      const current =
        context === 'vehicle' ? pendingVehicleFiles : pendingInternalFiles;
      onPendingChange(
        context,
        current.filter((item) => item.key !== key),
      );
    },
    [onPendingChange, pendingInternalFiles, pendingVehicleFiles],
  );

  return (
    <Tabs.Panel
      id="attachments"
      className="flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto px-4 pt-3 pb-4"
    >
      <section className="flex flex-col gap-3">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-sm font-medium">Документы ТС</h3>
          {isPendingMode ? (
            <FilePickerButton
              label="Добавить"
              onPick={(files) => addPending('vehicle', files)}
            />
          ) : (
            <UploadButton
              vehicleId={vehicleId}
              context="vehicle"
              label="Добавить"
            />
          )}
        </div>
        {isPendingMode ? (
          <PendingAttachmentList
            files={pendingVehicleFiles}
            onRemove={(key) => removePending('vehicle', key)}
          />
        ) : (
          <AttachmentList
            vehicleId={vehicleId}
            files={vehicleFiles}
            context="vehicle"
            busyId={busyId}
            onBusy={setBusyId}
            onPreview={setPreviewFile}
          />
        )}
      </section>

      <section className="flex flex-col gap-3">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-sm font-medium">Документы внутренние</h3>
          {isPendingMode ? (
            <FilePickerButton
              label="Добавить"
              onPick={(files) => addPending('internal', files)}
            />
          ) : (
            <UploadButton
              vehicleId={vehicleId}
              context="internal"
              label="Добавить"
            />
          )}
        </div>
        {isPendingMode ? (
          <PendingAttachmentList
            files={pendingInternalFiles}
            onRemove={(key) => removePending('internal', key)}
          />
        ) : (
          <AttachmentList
            vehicleId={vehicleId}
            files={internalFiles}
            context="internal"
            busyId={busyId}
            onBusy={setBusyId}
            onPreview={setPreviewFile}
          />
        )}
      </section>

      {previewFile && isImageFile(previewFile) ? (
        <DialogImagePreview
          downloadUrl={previewUrl}
          filename={previewFile.filename}
          isOpen
          url={previewUrl}
          onOpenChange={(open) => {
            if (!open) setPreviewFile(null);
          }}
        />
      ) : null}

      {previewFile && isPdfFile(previewFile) ? (
        <DialogPdfPreview
          downloadUrl={previewUrl}
          filename={previewFile.filename}
          isOpen
          url={previewUrl}
          onOpenChange={(open) => {
            if (!open) setPreviewFile(null);
          }}
        />
      ) : null}
    </Tabs.Panel>
  );
}
