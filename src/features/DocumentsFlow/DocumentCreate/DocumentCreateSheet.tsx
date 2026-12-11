'use client';

import { Calendar, Xmark } from '@gravity-ui/icons';
import type { Key } from '@heroui/react';
import { Sheet } from '@heroui-pro/react';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Button,
  Chip,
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
import { resolveDocumentOfficeTemplate } from '@/features/DocumentsFlow/documentOfficeTemplate';
import { documentsFlowUrl } from '@/features/DocumentsFlow/documentsFlowApi';
import { DocumentUserPickerSection } from '@/features/DocumentsFlow/DocumentUserPicker/DocumentUserPickerSection';
import { useDocumentOrgTree } from '@/features/DocumentsFlow/DocumentUserPicker/useDocumentOrgTree';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { store } from '@/redux/store';
import {
  createOutgoingOfficeFile,
  uploadOutgoingDocumentAttachments,
} from '@/redux/documentsFlow/documentsFlowThunkAttachments';
import { submitCreateDocument } from '@/redux/documentsFlow/documentsFlowThunk';
import type {
  DocumentOfficeTemplate,
  DocumentTypeDto,
  DocumentUserBriefDto,
} from '@/types/features/documentsFlow';
import type { OrganizationsListResponse } from '@/types/features/organizations';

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

const PICKER_INSTRUCTION =
  'Выберите подразделение в дереве и отметьте сотрудников. Поиск по фамилии работает по всем пользователям (от 2 символов).';
const EXECUTORS_EXCLUDED_HINT =
  'Сотрудники, уже выбранные получателями, недоступны: один пользователь не может быть и исполнителем, и получателем.';
const RECIPIENTS_EXCLUDED_HINT =
  'Сотрудники, уже выбранные исполнителями, недоступны: один пользователь не может быть и исполнителем, и получателем.';

function getDefaultDueDate(): string {
  const date = new Date();
  date.setDate(date.getDate() + 3);
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function formatDueDateBadge(value: string): string {
  if (!value) return 'Срок выполнения';
  const [year, month, day] = value.split('-');
  if (!year || !month || !day) return value;
  return `${day}.${month}.${year}`;
}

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
  const [working, setWorking] = useState(false);
  const busy = submitting || working;
  const restoredFromDraftRef = useRef(false);
  const defaultTitleRef = useRef('');
  const titleEditedRef = useRef(false);
  const dueDateInputRef = useRef<HTMLInputElement>(null);

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [organizationId, setOrganizationId] = useState('');
  const [senderOrganizationLabel, setSenderOrganizationLabel] = useState('');
  const [selectedOrgKey, setSelectedOrgKey] = useState<Key | null>(null);
  const [dueDate, setDueDate] = useState(getDefaultDueDate);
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
    setSelectedOrgKey(null);
    setDueDate(getDefaultDueDate());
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
    setDueDate(draft.dueDate || getDefaultDueDate());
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
    const effectiveDraft =
      draft && !titleEditedRef.current && draft.title.trim() === defaultTitleRef.current.trim()
        ? { ...draft, title: '' }
        : draft;
    if (!effectiveDraft || isDocumentCreateDraftEmpty(effectiveDraft)) {
      clearDocumentCreateDraft(userId, documentTypeId);
    } else if (draft) {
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
    defaultTitleRef.current = '';
    titleEditedRef.current = false;
    onOpenChange(false);
  }, [documentType?.id, onDraftChange, onOpenChange, resetForm, userId]);

  useEffect(() => {
    if (!isOpen || !documentType?.id) return;

    restoredFromDraftRef.current = false;
    defaultTitleRef.current = '';
    titleEditedRef.current = false;

    if (userId != null) {
      const draft = loadDocumentCreateDraft(userId, documentType.id);
      if (draft && !isDocumentCreateDraftEmpty(draft)) {
        applyDraft(draft);
        restoredFromDraftRef.current = true;
        toast.info('Восстановлен черновик', {
          description: `Сохранён ${formatDateTimeHumanized(draft.savedAt)}. Вложения нужно добавить заново.`,
        });
        return;
      }
    }

    resetForm();

    let cancelled = false;
    const typeId = documentType.id;

    const token = store.getState().auth.accessToken;

    void apiFetch<{ name: string; nextNumber: number }>(
      documentsFlowUrl(`/types/${typeId}/default-name`),
      {
        method: 'GET',
        cache: 'no-store',
        credentials: 'include',
        headers: token ? { Authorization: `Bearer ${token}` } : undefined,
        isCustomErrorHandler: true,
      },
    )
      .then((response) => {
        if (cancelled || restoredFromDraftRef.current || titleEditedRef.current) return;
        const suggested = response.name?.trim();
        if (!suggested) return;
        defaultTitleRef.current = suggested;
        setTitle(suggested);
        setTitleError(null);
      })
      .catch(() => {
        // Не блокируем создание документа, если подсказка имени не загрузилась.
      });

    return () => {
      cancelled = true;
    };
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
        // список организаций нужен только для автоподстановки у админа
      }
    };

    void load();

    return () => {
      cancelled = true;
    };
  }, [accessToken, context?.organization, isAdmin, isOpen]);

  const sheetTitle = documentType?.name ? `Форма: ${documentType.name}` : 'Форма';

  const handleSubmit = async (
    mode: 'draft' | 'send' | 'office',
    officeFormat: 'docx' | 'xlsx' | 'pptx' | 'pdf' = 'docx',
    officeTemplate?: DocumentOfficeTemplate,
    officeAutofill?: boolean,
  ): Promise<boolean> => {
    const trimmedTitle = title.trim();
    if (!trimmedTitle) {
      setTitleError('Название документа обязательно для заполнения');
      toast.error('Укажите название документа');
      requestAnimationFrame(() => document.getElementById('tour-create-title')?.focus());
      return false;
    }
    if (!documentType?.id) {
      toast.error('Не выбран тип документа');
      return false;
    }

    setTitleError(null);

    const duplicate = recipients.find((user) => executors.some((item) => item.id === user.id));
    if (duplicate) {
      toast.error(
        `${duplicate.fullName || `Пользователь #${duplicate.id}`} указан и исполнителем, и получателем — оставьте только одну роль`,
      );
      setExpandedPickerKeys(new Set(['executors', 'recipients']));
      return false;
    }

    if (mode === 'send' && recipients.length === 0) {
      setRecipientsError('Укажите хотя бы одного получателя');
      setExpandedPickerKeys(new Set(['recipients']));
      return false;
    }
    setRecipientsError(null);

    const parsedOrgId = organizationId ? Number(organizationId) : undefined;
    const organizationIdPayload =
      parsedOrgId !== undefined && Number.isFinite(parsedOrgId) && parsedOrgId > 0
        ? parsedOrgId
        : undefined;

    setWorking(true);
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
          mode === 'office' ? 'draft' : mode,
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

      const leaveForm = () => {
        if (userId != null) {
          clearDocumentCreateDraft(userId, documentType.id);
          onDraftChange?.();
        }
        restoredFromDraftRef.current = false;
        onOpenChange(false);
      };

      if (mode === 'office' && document?.id) {
        try {
          const created = await dispatch(
            createOutgoingOfficeFile(document.id, officeFormat, officeTemplate, officeAutofill),
          );
          leaveForm();
          // Файл создаётся только у черновика. Отправка — по «Сохранить» в редакторе, если получатели уже есть.
          const send = recipients.length > 0 ? '?send=1' : '';
          router.push(`/document-out/${document.id}/files/${created.id}/edit${send}`);
        } catch {
          leaveForm();
          router.push(`/document-out/${document.id}`);
        }
        return true;
      }

      if (attachmentsUploaded) {
        toast.success(
          mode === 'draft'
            ? `Документ «${trimmedTitle}» сохранён как черновик`
            : `Документ «${trimmedTitle}» создан и отправлен`,
        );
      }
      leaveForm();
      if (document?.id) {
        router.push(`/document-out/${document.id}`);
      }
      return true;
    } catch {
      // apiFetch shows toast; файлы остаются в форме для повторной отправки
      return false;
    } finally {
      setWorking(false);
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
                <DocumentCreateAttachments
                  disabled={busy}
                  documentTypeName={documentType?.name}
                  files={attachmentFiles}
                  template={resolveDocumentOfficeTemplate(documentType?.name)}
                  onChange={setAttachmentFiles}
                  onCreateInEditor={(format, template, autofill) =>
                    handleSubmit('office', format, template, autofill)}
                />

                <div className="flex w-full flex-col gap-1">
                  <div className="flex w-full items-end gap-2">
                    <TextField isRequired className="min-w-0 flex-1" name="document-title">
                      <Label>Название документа</Label>
                      <Input
                        id="tour-create-title"
                        placeholder="Введите название документа"
                        value={title}
                        variant="secondary"
                        onChange={(event) => {
                          titleEditedRef.current = true;
                          setTitle(event.target.value);
                          if (titleError) setTitleError(null);
                        }}
                      />
                    </TextField>

                    <div className="relative mb-0.5 inline-flex shrink-0">
                      <button
                        aria-label="Срок выполнения"
                        className="inline-flex cursor-pointer"
                        type="button"
                        onClick={() => {
                          const input = dueDateInputRef.current;
                          if (!input) return;
                          try {
                            input.showPicker();
                          } catch {
                            input.focus();
                            input.click();
                          }
                        }}
                      >
                        <Chip
                          className="pointer-events-none h-9 px-3"
                          color={dueDate ? 'accent' : 'default'}
                          size="md"
                          variant="soft"
                        >
                          <Calendar className="size-3.5 shrink-0" />
                          <Chip.Label className="inline-grid tabular-nums">
                            <span
                              aria-hidden
                              className="invisible col-start-1 row-start-1 whitespace-nowrap"
                            >
                              Срок выполнения
                            </span>
                            <span className="col-start-1 row-start-1 flex items-center justify-center">
                              {formatDueDateBadge(dueDate)}
                            </span>
                          </Chip.Label>
                        </Chip>
                      </button>
                      {/* ponytail: opacity>0 — иначе Chrome отклоняет showPicker */}
                      <input
                        ref={dueDateInputRef}
                        aria-hidden
                        className="pointer-events-none absolute top-0 left-0 h-px w-px border-0 p-0 opacity-[0.01]"
                        min={new Date().toISOString().slice(0, 10)}
                        tabIndex={-1}
                        type="date"
                        value={dueDate}
                        onChange={(event) => setDueDate(event.target.value)}
                      />
                    </div>
                  </div>
                  {titleError ? (
                    <p className="text-danger text-xs" role="alert">
                      {titleError}
                    </p>
                  ) : null}
                </div>

                <DisclosureGroup
                  id="tour-create-participants"
                  expandedKeys={expandedPickerKeys}
                  onExpandedChange={setExpandedPickerKeys}
                >
                  <DocumentUserPickerSection
                    defaultOrgId={contextOrgId}
                    error={recipientsError}
                    excludedHint={RECIPIENTS_EXCLUDED_HINT}
                    excludedUsers={executors}
                    id="recipients"
                    instruction={PICKER_INSTRUCTION}
                    isExpanded={expandedPickerKeys.has('recipients')}
                    label="Пользователи получатели"
                    required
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
                  <DocumentUserPickerSection
                    defaultOrgId={contextOrgId}
                    excludedHint={EXECUTORS_EXCLUDED_HINT}
                    excludedUsers={recipients}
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
                </DisclosureGroup>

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
                  isDisabled={busy}
                  type="button"
                  variant="outline"
                  onPress={() => void handleSubmit('draft')}
                >
                  {busy ? <Spinner size="sm" color="accent" /> : null}
                  Сохранить как черновик
                </Button>
                <Button
                  className="w-full sm:w-auto"
                  isDisabled={busy}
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
