'use client';

import { CircleExclamation } from '@gravity-ui/icons';
import { Spinner } from '@heroui/react';

import { useAppSelector } from '@/redux/hooks';

import { formatArchiveUser } from './utils';

/** Файлы, которые Paperless ещё распознаёт, и свои упавшие загрузки за сутки. */
export function ArchiveUploadsBar() {
  const uploads = useAppSelector((state) => state.archive.uploads);

  if (uploads.length === 0) return null;

  return (
    <ul className="border-border bg-default flex flex-col gap-1 rounded-xl border p-2">
      {uploads.map((upload) => (
        <li key={upload.id} className="flex items-center gap-2 px-1 py-0.5 text-sm">
          {upload.status === 'failed' ? (
            <CircleExclamation className="text-danger size-4 shrink-0" />
          ) : (
            <Spinner size="sm" color="accent" />
          )}
          <span className="min-w-0 flex-1 truncate">{upload.fileName}</span>
          <span className={upload.status === 'failed' ? 'text-danger shrink-0 text-xs' : 'text-muted shrink-0 text-xs'}>
            {upload.status === 'failed'
              ? (upload.error ?? 'Не удалось обработать файл')
              : `Распознаётся · ${formatArchiveUser(upload.uploadedBy)}`}
          </span>
        </li>
      ))}
    </ul>
  );
}
