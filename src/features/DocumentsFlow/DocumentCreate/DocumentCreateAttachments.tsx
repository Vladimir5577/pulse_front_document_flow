'use client';

import { Pencil, Plus, Xmark } from '@gravity-ui/icons';
import { Button, Dropdown, Label } from '@heroui/react';
import { useCallback, useState } from 'react';

import { AttachmentAddZone } from '@/components/Attachments/AttachmentAddZone';
import { getOversizedAttachmentFiles } from '@/components/Attachments/utils';
import { DialogDocxPreview } from '@/components/DialogDocxPreview';
import { toast } from '@/components/Toast';
import { documentsFlowUrl } from '@/features/DocumentsFlow/documentsFlowApi';
import type { DocumentOfficeTemplate } from '@/types/features/documentsFlow';

type OfficeFileFormat = 'docx' | 'xlsx' | 'pptx' | 'pdf';

type DocumentCreateAttachmentsProps = {
  files: File[];
  onChange: (files: File[]) => void;
  onCreateInEditor: (format: OfficeFileFormat, template?: DocumentOfficeTemplate) => Promise<boolean> | void;
  /** Для документов с готовым бланком рядом с «Создать» есть кнопка «Создать файл из шаблона». */
  template?: DocumentOfficeTemplate;
  documentTypeName?: string;
  disabled?: boolean;
};

export function DocumentCreateAttachments({
  files,
  onChange,
  onCreateInEditor,
  template,
  documentTypeName,
  disabled,
}: DocumentCreateAttachmentsProps) {
  const [templatePreviewOpen, setTemplatePreviewOpen] = useState(false);
  const handleAttachmentAdd = useCallback(
    async (newFiles: File[]) => {
      if (newFiles.length === 0) return;

      const oversizedFiles = getOversizedAttachmentFiles(newFiles);
      if (oversizedFiles.length > 0) {
        const names = oversizedFiles.map((file) => `«${file.name}»`).join(', ');
        toast.error('Файл слишком большой', {
          description:
            oversizedFiles.length === 1
              ? `${names} больше 10 МБ. Загрузка отменена.`
              : `${names} больше 10 МБ. Загрузка всех файлов отменена.`,
        });
        return;
      }

      onChange([...files, ...newFiles]);
    },
    [files, onChange],
  );

  const handleRemove = (index: number) => {
    onChange(files.filter((_, fileIndex) => fileIndex !== index));
  };

  return (
    <div className="flex w-full flex-col gap-3">
      <div className="grid w-full grid-cols-1 gap-2 sm:grid-cols-2">
        {template ? (
          <Button
            fullWidth
            isDisabled={disabled}
            size="lg"
            type="button"
            variant="primary"
            onPress={() => setTemplatePreviewOpen(true)}
          >
            <Plus className="size-4" />
            Создать файл из шаблона
          </Button>
        ) : null}
        <div className={template ? 'w-full' : 'sm:col-span-2'}>
          <Dropdown>
            <Button
              fullWidth
              isDisabled={disabled}
              size="lg"
              type="button"
              variant="primary"
            >
              <Plus className="size-4" />
              Создать пустой файл
            </Button>
            <Dropdown.Popover className="min-w-[240px]">
              <Dropdown.Menu
                aria-label="Формат файла"
                onAction={(key) => {
                  if (key === 'docx' || key === 'xlsx' || key === 'pptx' || key === 'pdf') onCreateInEditor(key);
                }}
              >
                <Dropdown.Item id="docx" textValue="Документ Word">
                  <Label>Документ Word (.docx)</Label>
                </Dropdown.Item>
                <Dropdown.Item id="xlsx" textValue="Таблица Excel">
                  <Label>Таблица Excel (.xlsx)</Label>
                </Dropdown.Item>
                <Dropdown.Item id="pptx" textValue="Презентация PowerPoint">
                  <Label>Презентация PowerPoint (.pptx)</Label>
                </Dropdown.Item>
                <Dropdown.Item id="pdf" textValue="Документ PDF">
                  <Label>Документ PDF (.pdf)</Label>
                </Dropdown.Item>
              </Dropdown.Menu>
            </Dropdown.Popover>
          </Dropdown>
        </div>
      </div>

      {files.length > 0 ? (
        <ul className="border-border flex flex-col gap-1 rounded-xl border p-2">
          {files.map((file, index) => (
            <li
              key={`${file.name}-${file.size}-${file.lastModified}`}
              className="flex items-center justify-between gap-2 rounded-lg px-2 py-1"
            >
              <span className="text-foreground min-w-0 truncate text-sm">{file.name}</span>
              <Button
                isIconOnly
                aria-label={`Удалить файл ${file.name}`}
                isDisabled={disabled}
                size="sm"
                variant="ghost"
                onPress={() => handleRemove(index)}
              >
                <Xmark className="size-3" />
              </Button>
            </li>
          ))}
        </ul>
      ) : null}

      <AttachmentAddZone
        disabled={disabled}
        onAttachmentAdd={handleAttachmentAdd}
      />

      <p className="text-muted text-xs">
        Если получатели указаны, документ отправится, когда вы сохраните файл в редакторе.
        При ошибке валидации файлы нужно будет выбрать заново.
      </p>

      {template ? (
        <DialogDocxPreview
          actions={(
            <Button
              isDisabled={disabled}
              size="sm"
              type="button"
              variant="primary"
              onPress={() => {
                void Promise.resolve(onCreateInEditor('docx', template)).then((ok) => {
                  if (ok === false) {
                    setTemplatePreviewOpen(false);
                  }
                });
              }}
            >
              <Pencil className="size-4" />
              Редактировать
            </Button>
          )}
          filename={`${documentTypeName?.trim() || 'Шаблон'}.docx`}
          isOpen={templatePreviewOpen}
          url={documentsFlowUrl(`/office-templates/${template}`)}
          onOpenChange={setTemplatePreviewOpen}
        />
      ) : null}
    </div>
  );
}
