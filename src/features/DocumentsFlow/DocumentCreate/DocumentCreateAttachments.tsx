'use client';

import { FileLetterP, FileLetterW, FileLetterX, FileText, FolderPlus, Pencil, Plus, Xmark } from '@gravity-ui/icons';
import { Button, Checkbox, Dropdown, Label, Spinner } from '@heroui/react';
import { useCallback, useState } from 'react';

import { AttachmentAddZone } from '@/components/Attachments/AttachmentAddZone';
import {
  getAttachmentSourcePath,
  getOversizedAttachmentFiles,
  setAttachmentSourcePath,
} from '@/components/Attachments/utils';
import { DialogDocxPreview } from '@/components/DialogDocxPreview';
import { toast } from '@/components/Toast';
import { documentsFlowUrl } from '@/features/DocumentsFlow/documentsFlowApi';
import { saveUrlToPersonalFileGroup } from '@/features/FileGroups/api';
import { fetchAuthedBlob } from '@/lib/download';
import type { DocumentOfficeTemplate } from '@/types/features/documentsFlow';

const TEMPLATE_AUTOFILL_STORAGE_KEY = 'documents-flow:template-autofill';

function readAutofillPreference(): boolean {
  if (typeof window === 'undefined') return true;
  try {
    return window.localStorage.getItem(TEMPLATE_AUTOFILL_STORAGE_KEY) !== '0';
  } catch {
    return true;
  }
}

type OfficeFileFormat = 'docx' | 'xlsx' | 'pptx' | 'pdf';

type DocumentCreateAttachmentsProps = {
  files: File[];
  onChange: (files: File[]) => void;
  onCreateInEditor: (
    format: OfficeFileFormat,
    template?: DocumentOfficeTemplate,
    autofill?: boolean,
  ) => Promise<boolean> | void;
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
  const [autofill, setAutofill] = useState<boolean>(readAutofillPreference);
  const [templateBusy, setTemplateBusy] = useState<'attach' | 'personal' | null>(null);

  const handleAutofillChange = useCallback((next: boolean) => {
    setAutofill(next);
    try {
      window.localStorage.setItem(TEMPLATE_AUTOFILL_STORAGE_KEY, next ? '1' : '0');
    } catch {
      // ignore storage errors
    }
  }, []);

  const templateFilename = `${documentTypeName?.trim() || 'Шаблон'}.docx`;
  const templatePreviewUrl = template
    ? documentsFlowUrl(`/office-templates/${template}?autofill=${autofill ? '1' : '0'}`)
    : '';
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

  const handleAttachTemplate = useCallback(async () => {
    if (!templatePreviewUrl || disabled || templateBusy) return;
    setTemplateBusy('attach');
    try {
      const blob = await fetchAuthedBlob(templatePreviewUrl);
      const file = setAttachmentSourcePath(
        new File([blob], templateFilename, {
          type:
            blob.type ||
            'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        }),
        'Из шаблона',
      );
      await handleAttachmentAdd([file]);
      setTemplatePreviewOpen(false);
    } catch {
      // apiFetch показывает причину
    } finally {
      setTemplateBusy(null);
    }
  }, [disabled, handleAttachmentAdd, templateBusy, templateFilename, templatePreviewUrl]);

  const handleSaveTemplateToPersonal = useCallback(async () => {
    if (!templatePreviewUrl || disabled || templateBusy) return;
    setTemplateBusy('personal');
    try {
      await saveUrlToPersonalFileGroup(templatePreviewUrl, templateFilename);
    } finally {
      setTemplateBusy(null);
    }
  }, [disabled, templateBusy, templateFilename, templatePreviewUrl]);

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
                  <FileLetterW className="size-4 shrink-0 text-blue-600" />
                  <Label>Документ Word (.docx)</Label>
                </Dropdown.Item>
                <Dropdown.Item id="xlsx" textValue="Таблица Excel">
                  <FileLetterX className="size-4 shrink-0 text-emerald-600" />
                  <Label>Таблица Excel (.xlsx)</Label>
                </Dropdown.Item>
                <Dropdown.Item id="pptx" textValue="Презентация PowerPoint">
                  <FileLetterP className="size-4 shrink-0 text-orange-500" />
                  <Label>Презентация PowerPoint (.pptx)</Label>
                </Dropdown.Item>
                <Dropdown.Item id="pdf" textValue="Документ PDF">
                  <FileText className="text-danger size-4 shrink-0" />
                  <Label>Документ PDF (.pdf)</Label>
                </Dropdown.Item>
              </Dropdown.Menu>
            </Dropdown.Popover>
          </Dropdown>
        </div>
      </div>

      {files.length > 0 ? (
        <ul className="border-border flex flex-col gap-1 rounded-xl border p-2">
          {files.map((file, index) => {
            const sourcePath = getAttachmentSourcePath(file);
            return (
              <li
                key={`${file.name}-${file.size}-${file.lastModified}-${index}`}
                className="flex items-center justify-between gap-2 rounded-lg px-2 py-1"
              >
                <div className="min-w-0 flex-1">
                  <span className="text-foreground block truncate text-sm">{file.name}</span>
                  <span className="text-muted block truncate text-xs" title={sourcePath}>
                    {sourcePath}
                  </span>
                </div>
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
            );
          })}
        </ul>
      ) : null}

      <AttachmentAddZone
        allowPortalFiles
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
            <div className="flex flex-wrap items-center gap-2">
              <label className="mr-1 flex cursor-pointer items-center gap-2 text-sm select-none">
                <Checkbox
                  aria-label="Заполнить личными данными"
                  isDisabled={disabled || templateBusy !== null}
                  isSelected={autofill}
                  onChange={handleAutofillChange}
                >
                  <Checkbox.Content>
                    <Checkbox.Control>
                      <Checkbox.Indicator />
                    </Checkbox.Control>
                  </Checkbox.Content>
                </Checkbox>
                <span>Заполнить личными данными</span>
              </label>
              <Button
                isDisabled={disabled || templateBusy !== null}
                size="sm"
                type="button"
                variant="primary"
                onPress={() => {
                  void Promise.resolve(onCreateInEditor('docx', template, autofill)).then((ok) => {
                    if (ok === false) {
                      setTemplatePreviewOpen(false);
                    }
                  });
                }}
              >
                <Pencil className="size-4" />
                Редактировать
              </Button>
              <Button
                isDisabled={disabled || templateBusy !== null}
                size="sm"
                type="button"
                variant="outline"
                onPress={() => void handleAttachTemplate()}
              >
                {templateBusy === 'attach' ? (
                  <Spinner color="current" size="sm" />
                ) : (
                  <Plus className="size-4" />
                )}
                Прикрепить
              </Button>
              <Button
                isDisabled={disabled || templateBusy !== null}
                size="sm"
                type="button"
                variant="outline"
                onPress={() => void handleSaveTemplateToPersonal()}
              >
                {templateBusy === 'personal' ? (
                  <Spinner color="current" size="sm" />
                ) : (
                  <FolderPlus className="size-4" />
                )}
                В «Мои файлы»
              </Button>
            </div>
          )}
          filename={templateFilename}
          isOpen={templatePreviewOpen}
          url={templatePreviewUrl}
          onOpenChange={setTemplatePreviewOpen}
        />
      ) : null}
    </div>
  );
}
