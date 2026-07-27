'use client';

import { ArrowDownToLine, Eye, File as FileIcon, Printer, Xmark } from '@gravity-ui/icons';
import { Button, Modal, Spinner, Tooltip } from '@heroui/react';
import Image from 'next/image';
import { useCallback, useEffect, useState } from 'react';

import { ButtonIcon } from '@/components/ButtonIcon';
import type { CitizenAppealFile } from '@/types/features/citizenAppeals';

import { CITIZEN_APPEAL_IMAGE_EXTENSIONS } from './constants';
import {
  downloadCitizenAppealFile,
  loadCitizenAppealImageBlobUrl,
} from './citizenAppealFileUtils';
import { getFileExtension } from './utils';

interface CitizenAppealFilesProps {
  files: CitizenAppealFile[];
}

function isImageFile(file: CitizenAppealFile): boolean {
  return CITIZEN_APPEAL_IMAGE_EXTENSIONS.has(getFileExtension(file.originalName));
}

export function CitizenAppealFiles({ files }: CitizenAppealFilesProps) {
  const [previewFile, setPreviewFile] = useState<CitizenAppealFile | null>(null);
  const [previewBlobUrl, setPreviewBlobUrl] = useState<string | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [previewFailed, setPreviewFailed] = useState(false);
  const [busy, setBusy] = useState<{ id: number; action: 'preview' | 'download' } | null>(
    null,
  );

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
          setBusy(null);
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
    setBusy({ id: file.id, action: 'download' });
    try {
      await downloadCitizenAppealFile(file);
    } catch {
      // apiFetch toast
    } finally {
      setBusy(null);
    }
  }, []);

  const handlePreview = useCallback((file: CitizenAppealFile) => {
    setBusy({ id: file.id, action: 'preview' });
    setPreviewFile(file);
  }, []);

  const handlePrint = useCallback(() => {
    if (!previewBlobUrl || !previewFile) return;

    const win = window.open('', '_blank');
    if (!win) return;

    win.document.title = previewFile.originalName;
    win.document.body.style.margin = '0';

    const img = win.document.createElement('img');
    img.src = previewBlobUrl;
    img.alt = previewFile.originalName;
    img.style.cssText =
      'display:block;max-width:100%;max-height:100vh;margin:auto;object-fit:contain';
    img.onload = () => {
      win.focus();
      win.print();
    };
    win.document.body.appendChild(img);
  }, [previewBlobUrl, previewFile]);

  if (files.length === 0) {
    return null;
  }

  return (
    <>
      <ul className="border-border flex flex-col gap-1 rounded-xl border p-2 bg-default">
        {files.map((file) => {
          const canPreview = isImageFile(file);
          const rowBusy = busy?.id === file.id;

          return (
            <li
              key={file.id}
              className="flex items-center justify-between gap-2 rounded-lg px-2 py-1"
            >
              <div className="flex min-w-0 items-center gap-2">
                <FileIcon className="text-muted size-4 shrink-0" />
                <div className="min-w-0">
                  <p className="text-foreground truncate text-sm">{file.originalName}</p>
                  <p className="text-muted text-xs">{file.sizeLabel}</p>
                </div>
              </div>
              <div className="flex shrink-0 items-center gap-1">
                {canPreview ? (
                  <Tooltip delay={300}>
                    <Button
                      isIconOnly
                      aria-label={`Открыть ${file.originalName}`}
                      isDisabled={rowBusy}
                      size="sm"
                      variant="ghost"
                      onPress={() => handlePreview(file)}
                    >
                      {busy?.id === file.id && busy.action === 'preview' ? (
                        <Spinner color="accent" size="sm" />
                      ) : (
                        <Eye className="size-3" />
                      )}
                    </Button>
                    <Tooltip.Content>
                      <p>Просмотр</p>
                    </Tooltip.Content>
                  </Tooltip>
                ) : null}
                <Tooltip delay={300}>
                  <Button
                    isIconOnly
                    aria-label={`Скачать ${file.originalName}`}
                    isDisabled={rowBusy}
                    size="sm"
                    variant="ghost"
                    onPress={() => void handleDownload(file)}
                  >
                    {busy?.id === file.id && busy.action === 'download' ? (
                      <Spinner color="accent" size="sm" />
                    ) : (
                      <ArrowDownToLine className="size-3" />
                    )}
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

      <Modal.Backdrop
        isOpen={previewFile !== null}
        onOpenChange={(open) => {
          if (!open) {
            setPreviewFile(null);
            setBusy(null);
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
            <Modal.Header className="gap-2 pe-10">
              <Modal.Heading className="min-w-0 truncate">{previewFile?.originalName}</Modal.Heading>
              {previewFile ? (
                <div className="flex items-center gap-1">
                  <Button
                    size="sm"
                    variant="outline"
                    onPress={() => void handleDownload(previewFile)}
                  >
                    <ArrowDownToLine className="size-4" />
                    Скачать
                  </Button>
                  <Button
                    className="ml-2"
                    isDisabled={!previewBlobUrl}
                    size="sm"
                    variant="outline"
                    onPress={handlePrint}
                  >
                    <Printer className="size-4" />
                    Распечатать
                  </Button>
                </div>
              ) : null}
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
