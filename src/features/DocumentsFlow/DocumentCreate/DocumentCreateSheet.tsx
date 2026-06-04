'use client';

import { Xmark } from '@gravity-ui/icons';
import { Sheet } from '@heroui-pro/react';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import {
  Button,
  Input,
  Label,
  Spinner,
  TextArea,
  TextField,
} from '@heroui/react';

import { toast } from '@/components/Toast';
import { getDefaultDocumentDeadline } from '@/features/DocumentsFlow/documentsFlowApi';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { submitCreateDocument } from '@/redux/documentsFlow/documentsFlowThunk';
import type { DocumentTypeDto } from '@/types/features/documentsFlow';

const SHEET_CONTENT_CLASS =
  'h-full w-screen max-w-none lg:w-[70vw] lg:max-w-[70vw]';

export type DocumentCreateSheetProps = {
  documentType: DocumentTypeDto | null;
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
};

export function DocumentCreateSheet({
  documentType,
  isOpen,
  onOpenChange,
}: DocumentCreateSheetProps) {
  const dispatch = useAppDispatch();
  const router = useRouter();
  const submitting = useAppSelector((state) => state.documentsFlow.create.submitting);
  const userRoles = useAppSelector((state) => state.auth.user?.roles ?? []);
  const isAdmin = userRoles.includes('ROLE_ADMIN');

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [organizationId, setOrganizationId] = useState('');
  const [dueDate, setDueDate] = useState(getDefaultDocumentDeadline);
  const [titleError, setTitleError] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) return;
    setTitle('');
    setDescription('');
    setOrganizationId('');
    setDueDate(getDefaultDocumentDeadline());
    setTitleError(null);
  }, [isOpen]);

  const sheetTitle = documentType?.name ? `Форма: ${documentType.name}` : 'Форма';

  const handleSubmit = async (mode: 'draft' | 'send') => {
    const trimmedTitle = title.trim();
    if (!trimmedTitle) {
      setTitleError('Название документа обязательно для заполнения');
      return;
    }
    if (!documentType?.id) {
      toast.error('Не выбран тип документа');
      return;
    }

    setTitleError(null);

    try {
      const document = await dispatch(
        submitCreateDocument(
          {
            documentTypeId: documentType.id,
            name: trimmedTitle,
            description: description.trim() || undefined,
            organizationId: isAdmin && organizationId ? Number(organizationId) : undefined,
            deadline: dueDate || undefined,
            executorUserIds: [],
            recipientUserIds: [],
          },
          mode,
        ),
      );

      toast.success(
        mode === 'draft'
          ? `Документ «${trimmedTitle}» сохранён как черновик`
          : `Документ «${trimmedTitle}» создан и отправлен`,
      );
      onOpenChange(false);
      if (document?.id) {
        router.push(`/document-out/${document.id}`);
      }
    } catch {
      // apiFetch shows toast
    }
  };

  return (
    <Sheet isOpen={isOpen} placement="right" onOpenChange={onOpenChange}>
      <Sheet.Backdrop variant="blur">
        <Sheet.Content className={SHEET_CONTENT_CLASS}>
          <Sheet.Dialog className="flex h-full min-h-0 flex-col">
            <Sheet.Header className="shrink-0 border-b border-separator px-4 py-4 sm:px-6">
              <div className="flex w-full flex-nowrap items-center gap-2">
                <Button
                  isIconOnly
                  aria-label="Закрыть"
                  className="shrink-0"
                  variant="ghost"
                  onPress={() => onOpenChange(false)}
                >
                  <Xmark className="size-4" />
                </Button>
                <Sheet.Heading className="m-0 min-w-0 w-auto flex-1 truncate text-left text-base leading-snug font-semibold">
                  {sheetTitle}
                </Sheet.Heading>
              </div>
            </Sheet.Header>

            <Sheet.Body className="min-h-0 flex-1 overflow-y-auto px-4 py-4 sm:px-6">
              <form className="flex w-full flex-col gap-4" id="document-create-form">
                <TextField isRequired className="w-full" name="document-title">
                  <Label>Название документа</Label>
                  <Input
                    placeholder="Введите название документа"
                    value={title}
                    variant="secondary"
                    onChange={(event) => {
                      setTitle(event.target.value);
                      if (titleError) setTitleError(null);
                    }}
                  />
                  {titleError ? (
                    <p className="text-danger mt-1 text-xs" role="alert">
                      {titleError}
                    </p>
                  ) : null}
                </TextField>

                <TextField className="w-full" name="document-description">
                  <Label>Описание</Label>
                  <TextArea
                    placeholder="Введите описание документа"
                    rows={4}
                    value={description}
                    variant="secondary"
                    onChange={(event) => setDescription(event.target.value)}
                  />
                </TextField>

                {isAdmin ? (
                  <TextField className="w-full" name="organization-id">
                    <Label>ID организации отправителя</Label>
                    <Input
                      placeholder="ID организации"
                      type="number"
                      value={organizationId}
                      variant="secondary"
                      onChange={(event) => setOrganizationId(event.target.value)}
                    />
                  </TextField>
                ) : null}

                <TextField className="w-full" name="document-due-date">
                  <Label>Срок выполнения</Label>
                  <Input
                    className="w-full"
                    min={new Date().toISOString().slice(0, 10)}
                    type="date"
                    value={dueDate}
                    variant="secondary"
                    onChange={(event) => setDueDate(event.target.value)}
                  />
                </TextField>
              </form>
            </Sheet.Body>

            <Sheet.Footer className="flex shrink-0 flex-col gap-4 border-t border-separator px-4 py-4 sm:px-6">
              <p className="text-muted text-left text-xs">
                Черновик не отправляется и виден только вам. «Создать и отправить» — документ сразу
                пойдёт по маршруту обработки.
              </p>
              <div className="flex w-full flex-col gap-2 sm:flex-row sm:flex-wrap sm:justify-end">
                <Button
                  className="w-full sm:w-auto"
                  isDisabled={submitting}
                  type="button"
                  variant="outline"
                  onPress={() => void handleSubmit('draft')}
                >
                  {submitting ? <Spinner size="sm" color="accent" /> : null}
                  Сохранить как черновик
                </Button>
                <Button
                  className="w-full sm:w-auto"
                  isDisabled={submitting}
                  type="button"
                  variant="primary"
                  onPress={() => void handleSubmit('send')}
                >
                  Создать и отправить
                </Button>
                <Button
                  className="w-full sm:w-auto"
                  type="button"
                  variant="tertiary"
                  onPress={() => onOpenChange(false)}
                >
                  Отмена
                </Button>
              </div>
            </Sheet.Footer>
          </Sheet.Dialog>
        </Sheet.Content>
      </Sheet.Backdrop>
    </Sheet>
  );
}
