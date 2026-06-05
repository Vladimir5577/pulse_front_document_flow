'use client';

import { Xmark } from '@gravity-ui/icons';
import type { Key } from '@heroui/react';
import { Sheet } from '@heroui-pro/react';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import {
  Button,
  Input,
  Label,
  ListBox,
  Select,
  DisclosureGroup,
  Spinner,
  TextArea,
  TextField,
} from '@heroui/react';

import { toast } from '@/components/Toast';
import { apiFetch } from '@/lib/api';
import { getDefaultDocumentDeadline } from '@/features/DocumentsFlow/documentsFlowApi';
import { DocumentUserPickerSection } from '@/features/DocumentsFlow/DocumentUserPicker/DocumentUserPickerSection';
import { useDocumentOrgTree } from '@/features/DocumentsFlow/DocumentUserPicker/useDocumentOrgTree';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { uploadOutgoingDocumentAttachments } from '@/redux/documentsFlow/documentsFlowThunkAttachments';
import {
  fetchDocumentsFlowContext,
  submitCreateDocument,
} from '@/redux/documentsFlow/documentsFlowThunk';
import type { DocumentTypeDto, DocumentUserBriefDto } from '@/types/features/documentsFlow';
import type { OrganizationListItem, OrganizationsListResponse } from '@/types/features/organizations';

import { DocumentCreateAttachments } from './DocumentCreateAttachments';

const SHEET_CONTENT_CLASS =
  'h-full w-screen max-w-none lg:w-[70vw] lg:max-w-[70vw]';
const ORGANIZATIONS_PAGE_SIZE = 100;

const EXECUTORS_HINT =
  'Разверните блок, чтобы выбрать исполнителей по организациям';
const RECIPIENTS_HINT =
  'Разверните блок, чтобы выбрать получателей по организациям';
const PICKER_INSTRUCTION =
  'Выберите подразделение в дереве и отметьте сотрудников. Поиск по фамилии работает по всем пользователям (от 2 символов).';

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
  const accessToken = useAppSelector((state) => state.auth.accessToken);
  const submitting = useAppSelector((state) => state.documentsFlow.create.submitting);
  const userRoles = useAppSelector((state) => state.auth.user?.roles ?? []);
  const isAdmin = userRoles.includes('ROLE_ADMIN');

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [organizationId, setOrganizationId] = useState('');
  const [senderOrganizationLabel, setSenderOrganizationLabel] = useState('');
  const [organizations, setOrganizations] = useState<OrganizationListItem[]>([]);
  const [selectedOrgKey, setSelectedOrgKey] = useState<Key | null>(null);
  const [loadingContext, setLoadingContext] = useState(false);
  const [dueDate, setDueDate] = useState(getDefaultDocumentDeadline);
  const [executors, setExecutors] = useState<DocumentUserBriefDto[]>([]);
  const [recipients, setRecipients] = useState<DocumentUserBriefDto[]>([]);
  const [attachmentFiles, setAttachmentFiles] = useState<File[]>([]);
  const [titleError, setTitleError] = useState<string | null>(null);
  const [recipientsError, setRecipientsError] = useState<string | null>(null);
  const [expandedPickerKeys, setExpandedPickerKeys] = useState<Set<string | number>>(new Set());
  const { contextOrgId, loadingOrgTree, orgTreeError, orgTreeItems } = useDocumentOrgTree(isOpen);

  const resetForm = useCallback(() => {
    setTitle('');
    setDescription('');
    setOrganizationId('');
    setSenderOrganizationLabel('');
    setOrganizations([]);
    setSelectedOrgKey(null);
    setDueDate(getDefaultDocumentDeadline());
    setExecutors([]);
    setRecipients([]);
    setAttachmentFiles([]);
    setTitleError(null);
    setRecipientsError(null);
    setExpandedPickerKeys(new Set());
  }, []);

  useEffect(() => {
    if (isOpen) return;
    resetForm();
  }, [isOpen, resetForm]);

  const loadOrganizations = useCallback(async () => {
    const data = await apiFetch<OrganizationsListResponse>(
      `/spa/api/organizations?page=1&page_size=${ORGANIZATIONS_PAGE_SIZE}`,
      {
        method: 'GET',
        credentials: 'include',
        headers: { Authorization: `Bearer ${accessToken}` },
      },
    );
    setOrganizations(data.organizations);
    if (data.organizations.length > 0) {
      const firstOrg = data.organizations[0];
      setSelectedOrgKey(String(firstOrg.id));
      setOrganizationId(String(firstOrg.id));
      setSenderOrganizationLabel(firstOrg.name);
    }
  }, [accessToken]);

  useEffect(() => {
    if (!isOpen) return;

    let cancelled = false;

    const loadContext = async () => {
      setLoadingContext(true);
      try {
        const context = await dispatch(fetchDocumentsFlowContext());
        if (cancelled) return;

        const org = context.organization;
        if (org) {
          setOrganizationId(String(org.id));
          setSenderOrganizationLabel(org.name);
          setSelectedOrgKey(String(org.id));
        } else {
          setSenderOrganizationLabel('Сторонняя');
        }

        if (context.isAdmin) {
          await loadOrganizations();
        }
      } catch {
        if (!cancelled) {
          setSenderOrganizationLabel('Сторонняя');
        }
      } finally {
        if (!cancelled) {
          setLoadingContext(false);
        }
      }
    };

    void loadContext();

    return () => {
      cancelled = true;
    };
  }, [dispatch, isOpen, loadOrganizations]);

  const handleOrganizationChange = (key: Key | null) => {
    setSelectedOrgKey(key);
    if (key === null) {
      setOrganizationId('');
      setSenderOrganizationLabel('');
      return;
    }

    const parsedId = Number(key);
    setOrganizationId(Number.isFinite(parsedId) ? String(parsedId) : '');
    const org = organizations.find((item) => item.id === parsedId);
    setSenderOrganizationLabel(org?.name ?? '');
  };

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

    if (mode === 'send' && recipients.length === 0) {
      setRecipientsError('Укажите хотя бы одного получателя');
      setExpandedPickerKeys((prev) => new Set([...prev, 'recipients']));
      return;
    }
    setRecipientsError(null);

    const parsedOrgId = organizationId ? Number(organizationId) : undefined;
    const organizationIdPayload =
      parsedOrgId !== undefined && Number.isFinite(parsedOrgId) && parsedOrgId > 0
        ? parsedOrgId
        : undefined;

    try {
      const document = await dispatch(
        submitCreateDocument(
          {
            documentTypeId: documentType.id,
            name: trimmedTitle,
            description: description.trim() || undefined,
            organizationId: organizationIdPayload,
            deadline: dueDate || undefined,
            executorUserIds: executors.map((user) => user.id),
            recipientUserIds: recipients.map((user) => user.id),
          },
          mode,
        ),
      );

      if (document?.id && attachmentFiles.length > 0) {
        try {
          await dispatch(uploadOutgoingDocumentAttachments(document.id, attachmentFiles));
        } catch {
          toast.warning('Документ создан, но не все файлы удалось загрузить');
        }
      }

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
      // apiFetch shows toast; файлы остаются в форме для повторной отправки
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
                  <Select
                    aria-label="Организация отправитель"
                    className="w-full"
                    isDisabled={loadingContext || submitting}
                    placeholder="Организация отправитель"
                    value={selectedOrgKey}
                    onChange={handleOrganizationChange}
                  >
                    <Label>Организация отправитель</Label>
                    <Select.Trigger>
                      <Select.Value />
                      <Select.Indicator />
                    </Select.Trigger>
                    <Select.Popover>
                      <ListBox>
                        {organizations.map((org) => (
                          <ListBox.Item key={org.id} id={String(org.id)} textValue={org.name}>
                            {org.name}
                            <ListBox.ItemIndicator />
                          </ListBox.Item>
                        ))}
                      </ListBox>
                    </Select.Popover>
                  </Select>
                ) : (
                  <TextField className="w-full" name="sender-organization">
                    <Label>Организация отправитель</Label>
                    <Input
                      readOnly
                      value={loadingContext ? 'Загрузка…' : senderOrganizationLabel || 'Сторонняя'}
                      variant="secondary"
                    />
                  </TextField>
                )}

                {orgTreeError ? (
                  <p className="text-danger text-sm" role="alert">
                    {orgTreeError}
                  </p>
                ) : null}

                <DisclosureGroup
                  allowsMultipleExpanded
                  expandedKeys={expandedPickerKeys}
                  onExpandedChange={setExpandedPickerKeys}
                >
                  <DocumentUserPickerSection
                    defaultOrgId={contextOrgId}
                    hint={EXECUTORS_HINT}
                    id="executors"
                    instruction={PICKER_INSTRUCTION}
                    isExpanded={expandedPickerKeys.has('executors')}
                    label="Пользователи исполнители"
                    loadingOrgTree={loadingOrgTree}
                    orgTreeItems={orgTreeItems}
                    users={executors}
                    onChange={setExecutors}
                  />
                  <DocumentUserPickerSection
                    defaultOrgId={contextOrgId}
                    error={recipientsError}
                    hint={RECIPIENTS_HINT}
                    id="recipients"
                    instruction={PICKER_INSTRUCTION}
                    isExpanded={expandedPickerKeys.has('recipients')}
                    label="Пользователи получатели"
                    loadingOrgTree={loadingOrgTree}
                    orgTreeItems={orgTreeItems}
                    users={recipients}
                    onChange={(users) => {
                      setRecipients(users);
                      if (recipientsError && users.length > 0) {
                        setRecipientsError(null);
                      }
                    }}
                  />
                </DisclosureGroup>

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

                <DocumentCreateAttachments
                  disabled={submitting}
                  files={attachmentFiles}
                  onChange={setAttachmentFiles}
                />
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
