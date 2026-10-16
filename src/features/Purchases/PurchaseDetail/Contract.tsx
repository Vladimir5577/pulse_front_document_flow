'use client';

import { ArrowDownToLine, TrashBin } from '@gravity-ui/icons';
import { Button } from '@heroui/react';
import { Widget } from '@heroui-pro/react';
import { useRouter } from 'next/navigation';
import { useState } from 'react';

import { useConfirm } from '@/components/Dialog';
import { toast } from '@/components/Toast';
import { canPreviewDocumentFile } from '@/features/DocumentsFlow/DocumentDetail/documentFilesIndex';
import { downloadAuthedFile } from '@/lib/download';
import { useAppDispatch } from '@/redux/hooks';
import { deletePurchaseFile, detachPurchaseContract } from '@/redux/purchases/purchasesThunk';
import type { PurchaseDetail, PurchaseFile, PurchaseLinkedContract } from '@/types/features/purchases';

import { FilePreview, fileKind } from './FilePreview';

interface ContractProps {
  detail: PurchaseDetail;
  purchaseId: number;
}

export function Contract({ detail, purchaseId }: ContractProps) {
  const dispatch = useAppDispatch();
  const router = useRouter();
  const confirmDialog = useConfirm();
  const [pending, setPending] = useState(false);
  const [previewFile, setPreviewFile] = useState<PurchaseFile | null>(null);

  const myTask = detail.stages
    .flatMap((stage) => stage.tasks)
    .find((task) => task.id === detail.actions.activeTaskId) ?? null;
  const canManage = detail.actions.canApproveTask && myTask?.requiresFileType === 'CONTRACT';

  const linked = (detail.contracts ?? []).filter((contract) => contract.status.value !== 'DRAFT');
  const linkedFileIds = new Set(linked.flatMap((contract) => (
    contract.file != null ? [contract.file.id] : []
  )));
  const own = detail.files.filter((file) => file.type.value === 'CONTRACT' && !linkedFileIds.has(file.id));
  const total = linked.length + own.length;

  const openFile = (file: PurchaseFile) => {
    if (canPreviewDocumentFile(fileKind(file))) {
      setPreviewFile(file);
      return;
    }
    void downloadAuthedFile(file.downloadUrl, file.originalName);
  };

  const detach = async (contract: PurchaseLinkedContract) => {
    const ok = await confirmDialog({
      title: `Открепить «${contract.name}»?`,
      confirmLabel: 'Открепить',
      danger: true,
    });
    if (!ok) {
      return;
    }
    setPending(true);
    try {
      await dispatch(detachPurchaseContract(purchaseId, contract.id));
    } catch {
      // apiFetch показывает toast
    } finally {
      setPending(false);
    }
  };

  const removeOwn = async (file: PurchaseFile) => {
    const ok = await confirmDialog({
      title: `Удалить «${file.originalName}»?`,
      confirmLabel: 'Удалить',
      danger: true,
    });
    if (!ok) {
      return;
    }
    setPending(true);
    try {
      await dispatch(deletePurchaseFile(purchaseId, file.id));
      toast.success('Файл удалён');
    } catch {
      // apiFetch показывает toast
    } finally {
      setPending(false);
    }
  };

  const fileActions = (file: PurchaseFile, onRemove?: () => void) => (
    <span className="ml-auto flex shrink-0 items-center gap-2">
      {file.extension === 'docx' && (file.purchaseId ?? purchaseId) === purchaseId ? (
        <Button
          size="sm"
          variant="secondary"
          onPress={() => router.push(`/purchases/${purchaseId}/files/${file.id}/edit`)}
        >
          {file.canEdit ? 'Редактировать' : 'Просмотр'}
        </Button>
      ) : null}
      <button
        type="button"
        title="Скачать файл"
        aria-label={`Сохранить ${file.originalName}`}
        className="text-muted hover:text-foreground cursor-pointer"
        onClick={() => void downloadAuthedFile(file.downloadUrl, file.originalName)}
      >
        <ArrowDownToLine className="size-4" />
      </button>
      {onRemove ? (
        <Button
          isIconOnly
          size="sm"
          variant="ghost"
          aria-label={`Удалить ${file.originalName}`}
          isDisabled={pending}
          onPress={onRemove}
        >
          <TrashBin className="size-3" />
        </Button>
      ) : null}
    </span>
  );

  const nameButton = (label: string, file: PurchaseFile | null) => file != null ? (
    <button
      type="button"
      className="text-foreground min-w-0 cursor-pointer truncate text-left text-sm hover:underline"
      title={label}
      onClick={() => openFile(file)}
    >
      {label}
    </button>
  ) : (
    <span className="min-w-0 truncate text-sm" title={label}>{label}</span>
  );

  return (
    <>
      <Widget className="w-full">
        <Widget.Header className="py-3">
          <Widget.Title>Договоры ({total})</Widget.Title>
        </Widget.Header>
        <Widget.Content>
          {total === 0 ? (
            <div className="text-muted text-sm">Договоров нет.</div>
          ) : (
            <ul className="space-y-3">
              {linked.map((contract) => (
                <li key={contract.id} className="flex flex-col gap-1">
                  <div className="flex items-center gap-2">
                    {nameButton(contract.name || contract.file?.originalName || '—', contract.file)}
                    <span className={contract.status.value === 'ACTIVE' ? 'text-muted shrink-0 text-xs' : 'text-danger shrink-0 text-xs'}>
                      {contract.status.label}
                    </span>
                    {contract.file != null ? fileActions(contract.file) : <span className="ml-auto" />}
                    {canManage ? (
                      <Button
                        isIconOnly
                        size="sm"
                        variant="ghost"
                        aria-label={`Открепить ${contract.name}`}
                        isDisabled={pending}
                        onPress={() => void detach(contract)}
                      >
                        <TrashBin className="size-3" />
                      </Button>
                    ) : null}
                  </div>
                  {contract.signed.map((file) => (
                    <div key={file.id} className="flex items-center gap-2 pl-4">
                      <span className="text-muted shrink-0 text-xs">Подписанный</span>
                      {nameButton(file.originalName, file)}
                      {fileActions(file)}
                    </div>
                  ))}
                </li>
              ))}
              {own.map((file) => {
                const signed = detail.files.filter((item) => (
                  item.type.value === 'SIGNED_CONTRACT' && item.contractFileId === file.id
                ));
                return (
                  <li key={file.id} className="flex flex-col gap-1">
                    <div className="flex items-center gap-2">
                      {nameButton(file.originalName, file)}
                      {fileActions(file, canManage && file.canDelete ? () => void removeOwn(file) : undefined)}
                    </div>
                    {signed.map((scan) => (
                      <div key={scan.id} className="flex items-center gap-2 pl-4">
                        <span className="text-muted shrink-0 text-xs">Подписанный</span>
                        {nameButton(scan.originalName, scan)}
                        {fileActions(scan)}
                      </div>
                    ))}
                  </li>
                );
              })}
            </ul>
          )}
        </Widget.Content>
      </Widget>
      {previewFile ? (
        <FilePreview file={previewFile} purchaseId={previewFile.purchaseId ?? purchaseId} onClose={() => setPreviewFile(null)} />
      ) : null}
    </>
  );
}
