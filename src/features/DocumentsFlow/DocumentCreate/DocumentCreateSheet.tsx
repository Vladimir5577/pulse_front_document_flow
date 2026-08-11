'use client';

import { Xmark } from '@gravity-ui/icons';
import type { Key } from '@heroui/react';
import { Sheet } from '@heroui-pro/react';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Button,
  DisclosureGroup,
  Input,
  Label,
  Spinner,
  TextArea,
  TextField,
} from '@heroui/react';

import { toast } from '@/components/Toast';
import { apiFetch } from '@/lib/api';
import { formatDateTimeHumanized } from '@/lib/utils';
import { getDefaultDocumentDeadline } from '@/features/DocumentsFlow/documentsFlowApi';
import { DocumentSenderOrganizationField } from '@/features/DocumentsFlow/DocumentCreate/DocumentSenderOrganizationField';
import { DocumentUserPickerSection } from '@/features/DocumentsFlow/DocumentUserPicker/DocumentUserPickerSection';
import { useDocumentOrgTree } from '@/features/DocumentsFlow/DocumentUserPicker/useDocumentOrgTree';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { uploadOutgoingDocumentAttachments } from '@/redux/documentsFlow/documentsFlowThunkAttachments';
import { submitCreateDocument } from '@/redux/documentsFlow/documentsFlowThunk';
import type { DocumentTypeDto, DocumentUserBriefDto } from '@/types/features/documentsFlow';
import type { OrganizationListItem, OrganizationsListResponse } from '@/types/features/organizations';

import { DocumentCreateAttachments } from './DocumentCreateAttachments';
import {
  clearDocumentCreateDraft,
  isDocumentCreateDraftEmpty,
  loadDocumentCreateDraft,
  saveDocumentCreateDraft,
  type DocumentCreateDraft,
} from './documentCreateDraft';

const SHEET_CONTENT_CLASS =
  'h-full w-screen max-w-none lg:w-[70vw] lg:max-w-[70vw]';
const ORGANIZATIONS_PAGE_SIZE = 100;

const EXECUTORS_HINT =
  'Разверните блок, чтобы выбрать исполнителей по организациям';
const RECIPIENTS_HINT =
  'Разверните блок, чтобы выбрать получателей по организациям';
const PICKER_INSTRUCTION =
  'Выберите подразделение в дереве и отметьте сотрудников. Поиск по фамилии работает по всем пользователям (от 2 символов).';
const EXECUTORS_EXCLUDED_HINT =
  'Сотрудники, уже выбранные получателями, недоступны: один пользователь не может быть и исполнителем, и получателем.';
const RECIPIENTS_EXCLUDED_HINT =
  'Сотрудники, уже выбранные исполнителями, недоступны: один пользователь не может быть и исполнителем, и получателем.';

export type DocumentCreateSheetProps = {
  documentType: DocumentTypeDto | null;
  isOpen: boolean;
  onDraftChange?: () => void;
  onOpenChange: (open: boolean) => void;
};

export function DocumentCreateSheet({
  documentType,
  isOpen,
  onDraftChange,
  onOpenChange,
}: DocumentCreateSheetProps) {
  const dispatch = useAppDispatch();
  const router = useRouter();
  const accessToken = useAppSelector((state) => state.auth.accessToken);
  const userId = useAppSelector((state) => state.auth.user?.id);
  const submitting = useAppSelector((state) => state.documentsFlow.create.submitting);
  const restoredFromDraftRef = useRef(false);

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [organizationId, setOrganizationId] = useState('');
  const [senderOrganizationLabel, setSenderOrganizationLabel] = useState('');
  const [organizations, setOrganizations] = useState<OrganizationListItem[]>([]);
  const [selectedOrgKey, setSelectedOrgKey] = useState<Key | null>(null);
  const [dueDate, setDueDate] = useState(getDefaultDocumentDeadline);
  const [executors, setExecutors] = useState<DocumentUserBriefDto[]>([]);
  const [recipients, setRecipients] = useState<DocumentUserBriefDto[]>([]);
  const [attachmentFiles, setAttachmentFiles] = useState<File[]>([]);
  const [titleError, setTitleError] = useState<string | null>(null);
  const [recipientsError, setRecipientsError] = useState<string | null>(null);
  const [expandedPickerKeys, setExpandedPickerKeys] = useState<Set<string | number>>(new Set());
  const {
    context,
    contextOrgId,
    isAdmin,
    loadingOrgTree,
    orgTreeError,
    orgTreeItems,
  } = useDocumentOrgTree(isOpen);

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

  const applyDraft = useCallback((draft: DocumentCreateDraft) => {
    setTitle(draft.title);
    setDescription(draft.description);
    setOrganizationId(draft.organizationId);
    setSenderOrganizationLabel(draft.senderOrganizationLabel);
    setSelectedOrgKey(draft.selectedOrgKey);
    setDueDate(draft.dueDate);
    setExecutors(draft.executors);
    setRecipients(draft.recipients);
    setAttachmentFiles([]);
    setTitleError(null);
    setRecipientsError(null);
    setExpandedPickerKeys(new Set(draft.expandedPickerKeys));
  }, []);

  const buildDraftSnapshot = useCallback((): DocumentCreateDraft | null => {
    const documentTypeId = documentType?.id;
    if (!documentTypeId) return null;

    return {
      documentTypeId,
      savedAt: new Date().toISOString(),
      title,
      description,
      organizationId,
      senderOrganizationLabel,
      selectedOrgKey: selectedOrgKey == null ? null : String(selectedOrgKey),
      dueDate,
      executors,
      recipients,
      expandedPickerKeys: [...expandedPickerKeys].map(String),
    };
  }, [
    description,
    documentType,
    dueDate,
    executors,
    expandedPickerKeys,
    organizationId,
    recipients,
    selectedOrgKey,
    senderOrganizationLabel,
    title,
  ]);

  const persistDraftOnClose = useCallback(() => {
    const documentTypeId = documentType?.id;
    if (userId == null || !documentTypeId) return;

    const draft = buildDraftSnapshot();
    if (!draft || isDocumentCreateDraftEmpty(draft)) {
      clearDocumentCreateDraft(userId, documentTypeId);
    } else {
      saveDocumentCreateDraft(userId, draft);
    }

    onDraftChange?.();
  }, [buildDraftSnapshot, documentType, onDraftChange, userId]);

  const handleClose = useCallback(() => {
    persistDraftOnClose();
    restoredFromDraftRef.current = false;
    onOpenChange(false);
  }, [onOpenChange, persistDraftOnClose]);

  const handleCancel = useCallback(() => {
    const documentTypeId = documentType?.id;
    if (userId != null && documentTypeId != null) {
      clearDocumentCreateDraft(userId, documentTypeId);
      onDraftChange?.();
    }
    resetForm();
    restoredFromDraftRef.current = false;
    onOpenChange(false);
  }, [documentType?.id, onDraftChange, onOpenChange, resetForm, userId]);

  useEffect(() => {
    if (!isOpen || !documentType?.id) return;

    restoredFromDraftRef.current = false;

    if (userId == null) {
      resetForm();
      return;
    }

    const draft = loadDocumentCreateDraft(userId, documentType.id);
    if (draft && !isDocumentCreateDraftEmpty(draft)) {
      applyDraft(draft);
      restoredFromDraftRef.current = true;
      toast.info('Восстановлен черновик', {
        description: `Сохранён ${formatDateTimeHumanized(draft.savedAt)}. Вложения нужно добавить заново.`,
      });
      return;
    }

    resetForm();
  }, [applyDraft, documentType?.id, isOpen, resetForm, userId]);

  useEffect(() => {
    if (!isOpen || !context || restoredFromDraftRef.current) return;

    const org = context.organization;
    if (org) {
      setOrganizationId(String(org.id));
      setSenderOrganizationLabel(org.name);
      setSelectedOrgKey(String(org.id));
      return;
    }

    setOrganizationId('');
    setSenderOrganizationLabel('Сторонняя');
    setSelectedOrgKey(null);
  }, [context, isOpen]);

  useEffect(() => {
    if (!isOpen || !isAdmin) return;

    let cancelled = false;

    const load = async () => {
      try {
        const data = await apiFetch<OrganizationsListResponse>(
          `/spa/api/organizations?page=1&page_size=${ORGANIZATIONS_PAGE_SIZE}`,
          {
            method: 'GET',
            credentials: 'include',
            headers: { Authorization: `Bearer ${accessToken}` },
          },
        );

        if (cancelled) return;

        setOrganizations(data.organizations);
        if (
          !restoredFromDraftRef.current &&
          !context?.organization &&
          data.organizations.length > 0
        ) {
          const firstOrg = data.organizations[0];
          setSelectedOrgKey(String(firstOrg.id));
          setOrganizationId(String(firstOrg.id));
          setSenderOrganizationLabel(firstOrg.name);
        }
      } catch {
        if (!cancelled) {
          setOrganizations([]);
        }
      }
    };

    void load();

    return () => {
      cancelled = true;
    };
  }, [accessToken, context?.organization, isAdmin, isOpen]);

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

    const duplicate = recipients.find((user) => executors.some((item) => item.id === user.id));
    if (duplicate) {
      toast.error(
        `${duplicate.fullName || `Пользователь #${duplicate.id}`} указан и исполнителем, и получателем — оставьте только одну роль`,
      );
      setExpandedPickerKeys(new Set(['executors', 'recipients']));
      return;
    }

    if (mode === 'send' && recipients.length === 0) {
      setRecipientsError('Укажите хотя бы одного получателя');
      setExpandedPickerKeys(new Set(['recipients']));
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

      let attachmentsUploaded = attachmentFiles.length === 0;

      if (document?.id && attachmentFiles.length > 0) {
        try {
          await dispatch(
            uploadOutgoingDocumentAttachments(document.id, attachmentFiles, {
              isCustomErrorHandler: true,
            }),
          );
          attachmentsUploaded = true;
        } catch {
          toast.warning('Документ создан, но не все файлы удалось загрузить');
        }
      }

      if (attachmentsUploaded) {
        toast.success(
          mode === 'draft'
            ? `Документ «${trimmedTitle}» сохранён как черновик`
            : `Документ «${trimmedTitle}» создан и отправлен`,
        );
      }
      if (userId != null) {
        clearDocumentCreateDraft(userId, documentType.id);
        onDraftChange?.();
      }
      restoredFromDraftRef.current = false;
      onOpenChange(false);
      if (document?.id) {
        router.push(`/document-out/${document.id}`);
      }
    } catch {
      // apiFetch shows toast; файлы остаются в форме для повторной отправки
    }
  };

  return (
    <Sheet
      isDismissable={false}
      isOpen={isOpen}
      placement="right"
      onOpenChange={(open) => {
        if (open) onOpenChange(true);
        else handleClose();
      }}
    >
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
                  onPress={handleClose}
                >
                  <Xmark className="size-4" />
                </Button>
                <Sheet.Heading className="m-0 min-w-0 w-auto flex-1 truncate text-left text-base leading-snug font-semibold">
                  {sheetTitle}
                </Sheet.Heading>
              </div>
            </Sheet.Header>

            <Sheet.Body className="min-h-0 flex-1 overflow-y-auto px-4 py-4 sm:px-6">
              <form
                className="flex w-full flex-col gap-4"
                id="tour-create-form-main"
              >
                <TextField isRequired className="w-full" name="document-title">
                  <Label>Название документа</Label>
                  <Input
                    id="tour-create-title"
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

                <DocumentSenderOrganizationField
                  disabled={submitting}
                  isAdmin={isAdmin}
                  loading={loadingOrgTree}
                  organizationLabel={senderOrganizationLabel}
                  organizations={organizations}
                  selectedOrgKey={selectedOrgKey}
                  onOrganizationChange={handleOrganizationChange}
                />

                <DisclosureGroup
                  id="tour-create-participants"
                  expandedKeys={expandedPickerKeys}
                  onExpandedChange={setExpandedPickerKeys}
                >
                  <DocumentUserPickerSection
                    defaultOrgId={contextOrgId}
                    excludedHint={EXECUTORS_EXCLUDED_HINT}
                    excludedUsers={recipients}
                    hint={EXECUTORS_HINT}
                    id="executors"
                    instruction={PICKER_INSTRUCTION}
                    isExpanded={expandedPickerKeys.has('executors')}
                    label="Пользователи исполнители"
                    loadingOrgTree={loadingOrgTree}
                    orgTreeError={orgTreeError}
                    orgTreeItems={orgTreeItems}
                    users={executors}
                    onChange={setExecutors}
                  />
                  <DocumentUserPickerSection
                    defaultOrgId={contextOrgId}
                    error={recipientsError}
                    excludedHint={RECIPIENTS_EXCLUDED_HINT}
                    excludedUsers={executors}
                    hint={RECIPIENTS_HINT}
                    id="recipients"
                    instruction={PICKER_INSTRUCTION}
                    isExpanded={expandedPickerKeys.has('recipients')}
                    label="Пользователи получатели"
                    loadingOrgTree={loadingOrgTree}
                    orgTreeError={orgTreeError}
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
              <div
                id="tour-create-actions"
                className="flex w-full flex-col gap-2 sm:flex-row sm:flex-wrap sm:justify-end"
              >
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
                  onPress={handleCancel}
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
