'use client';

import { File, Xmark } from '@gravity-ui/icons';
import { Button, Modal, Spinner } from '@heroui/react';
import Image from 'next/image';
import { useCallback, useEffect, useState } from 'react';

import { ButtonIcon } from '@/components/ButtonIcon';
import type { CitizenAppealFile } from '@/types/features/citizenAppeals';

import {
  CITIZEN_APPEAL_IMAGE_EXTENSIONS,
} from './constants';
import {
  downloadCitizenAppealFile,
  loadCitizenAppealImageBlobUrl,
  openCitizenAppealFileInNewTab,
} from './citizenAppealFileUtils';
import { getFileExtension } from './utils';

interface CitizenAppealFilesProps {
  files: CitizenAppealFile[];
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

  return (
    <>
      <ul className="divide-y divide-border rounded-lg border">
        {files.map((file) => {
          const ext = getFileExtension(file.originalName);
          const canPreview = ext === 'pdf' || CITIZEN_APPEAL_IMAGE_EXTENSIONS.has(ext);

          return (
            <li key={file.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
              <div className="bg-muted flex size-10 shrink-0 items-center justify-center rounded-md text-muted">
                <File className="size-5" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium">{file.originalName}</p>
                <p className="text-muted text-xs">{file.fileSizeFormatted}</p>
              </div>
              <div className="flex flex-wrap gap-2">
                {canPreview ? (
                  <Button size="sm" variant="secondary" onPress={() => void handleView(file)}>
                    Просмотр
                  </Button>
                ) : null}
                <Button size="sm" variant="primary" onPress={() => void handleDownload(file)}>
                  Скачать
                </Button>
              </div>
            </li>
          );
        })}
      </ul>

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
    </>
  );
}
