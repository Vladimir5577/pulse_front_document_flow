'use client';

import { ArrowDownToLine, Eye, File, Xmark } from '@gravity-ui/icons';
import { Button, Modal, Skeleton, Spinner, Tooltip } from '@heroui/react';
import Image from 'next/image';
import { useCallback, useEffect, useState } from 'react';

import { ButtonIcon } from '@/components/ButtonIcon';
import type { CitizenAppealFile } from '@/types/features/citizenAppeals';

import { CITIZEN_APPEAL_IMAGE_EXTENSIONS } from './constants';
import {
  downloadCitizenAppealFile,
  loadCitizenAppealImageBlobUrl,
  openCitizenAppealFileInNewTab,
} from './citizenAppealFileUtils';
import { getFileExtension } from './utils';

interface CitizenAppealFilesProps {
  files: CitizenAppealFile[];
}

interface CitizenAppealImageThumbProps {
  file: CitizenAppealFile;
  onPreview: (file: CitizenAppealFile) => void;
}

function CitizenAppealImageThumb({ file, onPreview }: CitizenAppealImageThumbProps) {
  const [blobUrl, setBlobUrl] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    let objectUrl: string | null = null;

    void loadCitizenAppealImageBlobUrl(file)
      .then((url) => {
        if (cancelled) {
          URL.revokeObjectURL(url);
          return;
        }
        objectUrl = url;
        setBlobUrl(url);
      })
      .catch(() => {
        if (!cancelled) {
          setFailed(true);
        }
      });

    return () => {
      cancelled = true;
      if (objectUrl) {
        URL.revokeObjectURL(objectUrl);
      }
    };
  }, [file]);

  if (failed) {
    return (
      <div className="border-border bg-muted flex aspect-square flex-col items-center justify-center gap-1 rounded-lg border p-2">
        <File className="text-muted size-5" />
        <span className="text-muted w-full truncate text-center text-[11px]">{file.originalName}</span>
      </div>
    );
  }

  if (!blobUrl) {
    return <Skeleton className="aspect-square rounded-lg" />;
  }

  return (
    <button
      type="button"
      className="group border-border focus-visible:ring-accent relative aspect-square overflow-hidden rounded-lg border outline-none focus-visible:ring-2"
      onClick={() => onPreview(file)}
      aria-label={`Открыть ${file.originalName}`}
    >
      <Image
        fill
        unoptimized
        alt={file.originalName}
        className="object-cover transition-transform group-hover:scale-105"
        sizes="(max-width: 640px) 33vw, 160px"
        src={blobUrl}
      />
      <span className="absolute inset-0 flex items-center justify-center bg-black/0 transition-colors group-hover:bg-black/30">
        <Eye className="size-5 text-white opacity-0 transition-opacity group-hover:opacity-100" />
      </span>
    </button>
  );
}

export function CitizenAppealFiles({ files }: CitizenAppealFilesProps) {
  const [previewFile, setPreviewFile] = useState<CitizenAppealFile | null>(null);
  const [previewBlobUrl, setPreviewBlobUrl] = useState<string | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [previewFailed, setPreviewFailed] = useState(false);

  useEffect(() => {
    if (!previewFile) {
      setPreviewBlobUrl(null);
      setPreviewFailed(false);
      setPreviewLoading(false);
      return;
    }

    let cancelled = false;
    let objectUrl: string | null = null;

    setPreviewLoading(true);
    setPreviewFailed(false);
    setPreviewBlobUrl(null);

    void loadCitizenAppealImageBlobUrl(previewFile)
      .then((url) => {
        if (cancelled) {
          URL.revokeObjectURL(url);
          return;
        }
        objectUrl = url;
        setPreviewBlobUrl(url);
      })
      .catch(() => {
        if (!cancelled) {
          setPreviewFailed(true);
        }
      })
      .finally(() => {
        if (!cancelled) {
          setPreviewLoading(false);
        }
      });

    return () => {
      cancelled = true;
      if (objectUrl) {
        URL.revokeObjectURL(objectUrl);
      }
    };
  }, [previewFile]);

  const handleDownload = useCallback(async (file: CitizenAppealFile) => {
    try {
      await downloadCitizenAppealFile(file);
    } catch {
      // apiFetch показывает toast
    }
  }, []);

  const handleView = useCallback(async (file: CitizenAppealFile) => {
    const ext = getFileExtension(file.originalName);
    if (CITIZEN_APPEAL_IMAGE_EXTENSIONS.has(ext)) {
      setPreviewFile(file);
      return;
    }

    try {
      await openCitizenAppealFileInNewTab(file);
    } catch {
      // apiFetch показывает toast
    }
  }, []);

  if (files.length === 0) {
    return null;
  }

  const isImage = (file: CitizenAppealFile) =>
    CITIZEN_APPEAL_IMAGE_EXTENSIONS.has(getFileExtension(file.originalName));

  const imageFiles = files.filter(isImage);
  const otherFiles = files.filter((file) => !isImage(file));

  return (
    <div className="space-y-4">
      {imageFiles.length > 0 ? (
        <div className="grid grid-cols-3 gap-2 sm:grid-cols-4 lg:grid-cols-5">
          {imageFiles.map((file) => (
            <CitizenAppealImageThumb key={file.id} file={file} onPreview={setPreviewFile} />
          ))}
        </div>
      ) : null}

      {otherFiles.length > 0 ? (
        <ul className="divide-border divide-y rounded-lg border">
          {otherFiles.map((file) => {
            const ext = getFileExtension(file.originalName);
            const canPreview = ext === 'pdf';

            return (
              <li key={file.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
                <div className="bg-muted flex size-10 shrink-0 items-center justify-center rounded-md">
                  <File className="text-muted size-5" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">{file.originalName}</p>
                  <p className="text-muted text-xs">{file.sizeLabel}</p>
                </div>
                <div className="flex flex-wrap gap-1">
                  {canPreview ? (
                    <Tooltip delay={300}>
                      <Button
                        isIconOnly
                        size="sm"
                        variant="tertiary"
                        aria-label={`Открыть ${file.originalName}`}
                        onPress={() => void handleView(file)}
                      >
                        <Eye className="size-4" />
                      </Button>
                      <Tooltip.Content>
                        <p>Просмотр</p>
                      </Tooltip.Content>
                    </Tooltip>
                  ) : null}
                  <Tooltip delay={300}>
                    <Button
                      isIconOnly
                      size="sm"
                      variant="tertiary"
                      aria-label={`Скачать ${file.originalName}`}
                      onPress={() => void handleDownload(file)}
                    >
                      <ArrowDownToLine className="size-4" />
                    </Button>
                    <Tooltip.Content>
                      <p>Скачать</p>
                    </Tooltip.Content>
                  </Tooltip>
                </div>
              </li>
            );
          })}
        </ul>
      ) : null}

      <Modal.Backdrop
        isOpen={previewFile !== null}
        onOpenChange={(open) => {
          if (!open) {
            setPreviewFile(null);
          }
        }}
      >
        <Modal.Container>
          <Modal.Dialog className="max-w-[min(96vw,1200px)]">
            <div className="modal__close-trigger">
              <ButtonIcon label="Закрыть" size="sm" slot="close" variant="primary">
                <Xmark className="size-4" />
              </ButtonIcon>
            </div>
            <Modal.Header>
              <Modal.Heading className="truncate">{previewFile?.originalName}</Modal.Heading>
            </Modal.Header>
            <Modal.Body className="flex min-h-[240px] items-center justify-center">
              {previewLoading ? (
                <Spinner color="accent" size="lg" />
              ) : previewFailed ? (
                <p className="text-muted text-sm">Не удалось загрузить изображение</p>
              ) : previewBlobUrl ? (
                <div className="relative h-[80vh] w-full max-w-full">
                  <Image
                    fill
                    unoptimized
                    alt={previewFile?.originalName ?? 'Просмотр'}
                    className="object-contain"
                    sizes="(max-width: 1200px) 96vw, 1200px"
                    src={previewBlobUrl}
                  />
                </div>
              ) : null}
            </Modal.Body>
          </Modal.Dialog>
        </Modal.Container>
      </Modal.Backdrop>
    </div>
  );
}
