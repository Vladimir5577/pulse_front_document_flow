import { TrashBin } from '@gravity-ui/icons';
import { Button } from '@heroui/react';

import { AttachmentAddZone } from '@/components/Attachments/AttachmentAddZone';
import { getAttachmentSourcePath } from '@/components/Attachments/utils';
import { canPreviewDocumentFile } from '@/features/DocumentsFlow/DocumentDetail/documentFilesIndex';
import { PURCHASE_CONTRACT_FILE_ACCEPT } from '@/features/Purchases/constants';
import { fileKind } from '@/features/Purchases/PurchaseDetail/FilePreview';
import { downloadAuthedFile } from '@/lib/download';
import type { PurchaseFile, PurchaseLinkedContract } from '@/types/features/purchases';

/** Шаг, который не закрыть без документа. Для договора — выбор из справочника или новый файл. */
export function ContractFileStep({
  isContractStep,
  requiredFileLabel,
  requiredFileType,
  savedContracts,
  linkedContracts,
  pendingFiles,
  isSaving,
  hasRequiredFile,
  onPreview,
  onDetach,
  onRemoveSaved,
  onRemovePending,
  onPickExisting,
  onAddFiles,
}: {
  isContractStep: boolean;
  requiredFileLabel: string | undefined;
  requiredFileType: string;
  savedContracts: PurchaseFile[];
  linkedContracts: PurchaseLinkedContract[];
  pendingFiles: File[];
  isSaving: boolean;
  hasRequiredFile: boolean;
  onPreview: (file: PurchaseFile) => void;
  onDetach: (contractId: number, name: string) => void;
  onRemoveSaved: (file: PurchaseFile) => void;
  onRemovePending: (file: File) => void;
  onPickExisting: () => void;
  onAddFiles: (files: File[]) => void;
}) {
  const openFile = (file: PurchaseFile) => {
    if (canPreviewDocumentFile(fileKind(file))) {
      onPreview(file);
      return;
    }
    void downloadAuthedFile(file.downloadUrl, file.originalName);
  };

  return (
    <div className="flex flex-col gap-2">
      <span className="text-muted text-xs">
        {isContractStep ? 'Договоры' : `Документ: ${requiredFileLabel ?? requiredFileType}`}
      </span>
      {savedContracts.length > 0 || linkedContracts.length > 0 || pendingFiles.length > 0 ? (
        <ul className="flex flex-col gap-1">
          {linkedContracts.map((contract) => (
            <li key={contract.id} className="flex items-center gap-2">
              <button
                type="button"
                className="text-foreground min-w-0 flex-1 cursor-pointer truncate text-left text-sm hover:underline"
                onClick={() => {
                  if (contract.file != null) {
                    openFile(contract.file);
                  }
                }}
              >
                {contract.name}
              </button>
              <Button
                isIconOnly
                size="sm"
                variant="ghost"
                aria-label={`Открепить ${contract.name}`}
                isDisabled={isSaving}
                onPress={() => onDetach(contract.id, contract.name)}
              >
                <TrashBin className="size-3" />
              </Button>
            </li>
          ))}
          {savedContracts.map((file) => (
            <li key={file.id} className="flex items-center gap-2">
              <button
                type="button"
                className="text-foreground min-w-0 flex-1 cursor-pointer truncate text-left text-sm hover:underline"
                onClick={() => openFile(file)}
              >
                {file.originalName}
              </button>
              {isContractStep && file.canDelete ? (
                <Button
                  isIconOnly
                  size="sm"
                  variant="ghost"
                  aria-label={`Удалить ${file.originalName}`}
                  isDisabled={isSaving}
                  onPress={() => onRemoveSaved(file)}
                >
                  <TrashBin className="size-3" />
                </Button>
              ) : null}
            </li>
          ))}
          {pendingFiles.map((file, index) => {
            const sourcePath = getAttachmentSourcePath(file);
            return (
              <li
                key={`${file.name}-${file.size}-${file.lastModified}-${index}`}
                className="flex items-center justify-between gap-2"
              >
                <div className="min-w-0 flex-1">
                  <span className="text-foreground block truncate text-sm">{file.name}</span>
                  <span className="text-muted block truncate text-xs" title={sourcePath}>
                    {sourcePath}
                  </span>
                </div>
                <Button
                  isIconOnly
                  size="sm"
                  variant="ghost"
                  aria-label={`Убрать файл ${file.name}`}
                  isDisabled={isSaving}
                  onPress={() => onRemovePending(file)}
                >
                  <TrashBin className="size-3" />
                </Button>
              </li>
            );
          })}
        </ul>
      ) : null}
      {isContractStep ? (
        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant="secondary" isDisabled={isSaving} onPress={onPickExisting}>
            Выбор из подтвержденных договоров
          </Button>
          <AttachmentAddZone
            accept={PURCHASE_CONTRACT_FILE_ACCEPT}
            disabled={isSaving}
            variant="trigger"
            onAttachmentAdd={onAddFiles}
          >
            <Button size="sm" variant="secondary" isDisabled={isSaving}>
              Загрузить новый договор
            </Button>
          </AttachmentAddZone>
        </div>
      ) : (
        <AttachmentAddZone disabled={isSaving} variant="trigger" onAttachmentAdd={onAddFiles}>
          <Button size="sm" variant="secondary" isDisabled={isSaving}>
            Прикрепить файл
          </Button>
        </AttachmentAddZone>
      )}
      {!hasRequiredFile ? (
        <p className="text-danger text-xs">
          {isContractStep
            ? 'Чтобы согласовать, нужен хотя бы один договор.'
            : 'Без этого документа шаг не закрыть.'}
        </p>
      ) : null}
    </div>
  );
}
