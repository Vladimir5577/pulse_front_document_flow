'use client';

import type { Key } from '@heroui/react';
import { Calendar, ChevronDown, EllipsisVertical, Pencil, TrashBin, Xmark } from '@gravity-ui/icons';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import {
  Badge,
  Button,
  Dropdown,
  Input,
  Label,
  DisclosureGroup,
  Spinner,
  Tabs,
  TextArea,
  TextField,
} from '@heroui/react';

import { useConfirm, usePrompt } from '@/components/Dialog';

import { toast } from '@/components/Toast';
import { DocumentChatSection } from '@/features/DocumentsFlow/DocumentDetail/DocumentChatSection';
import { DocumentFilesSection } from '@/features/DocumentsFlow/DocumentDetail/DocumentFilesSection';
import { DocumentInfoSection } from '@/features/DocumentsFlow/DocumentDetail/DocumentInfoSection';
import { DocumentParticipantsSection } from '@/features/DocumentsFlow/DocumentDetail/DocumentParticipantsSection';
import { buildParticipantStatusMap } from '@/features/DocumentsFlow/DocumentDetail/ParticipantUserChip';
import { DocumentStatusChip } from '@/features/DocumentsFlow/DocumentDetail/DocumentStatusChip';
import { buildDocumentFilesIndex } from '@/features/DocumentsFlow/DocumentDetail/documentFilesIndex';
import { formatDocumentDeadline } from '@/features/DocumentsFlow/DocumentDetail/documentDetailUtils';
import { DocumentSenderOrganizationField } from '@/features/DocumentsFlow/DocumentCreate/DocumentSenderOrganizationField';
import {
  DocumentDetailClose,
  DocumentDetailPending,
} from '@/features/DocumentsFlow/DocumentDetailBackButton';
import { DocumentUserPickerSection } from '@/features/DocumentsFlow/DocumentUserPicker/DocumentUserPickerSection';
import { useDocumentOrgTree } from '@/features/DocumentsFlow/DocumentUserPicker/useDocumentOrgTree';
import { resolveDocumentOfficeTemplate } from '@/features/DocumentsFlow/documentOfficeTemplate';
import { apiFetch } from '@/lib/api';
import { cn } from '@/lib/utils';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { resetOutgoingDetail } from '@/redux/documentsFlow/documentsFlowSlice';
import {
  deleteOutgoingDocument,
  fetchOutgoingDocument,
  publishOutgoingDocument,
  updateOutgoingDocument,
  updateOutgoingRecipients,
} from '@/redux/documentsFlow/documentsFlowThunk';
import type { DocumentUserBriefDto } from '@/types/features/documentsFlow';
import type {
  OrganizationListItem,
  OrganizationsListResponse,
} from '@/types/features/organizations';

const ORGANIZATIONS_PAGE_SIZE = 100;

type OutgoingDocumentDetailPanelProps = {
  documentId: number;
  onBack?: () => void;
  detailPanelToggle?: ReactNode;
  onClosed?: () => void;
};

type OutgoingDetailTab = 'main' | 'participants' | 'files';

function recipientsToUsers(
  rows: { user: DocumentUserBriefDto | null }[],
): DocumentUserBriefDto[] {
  return rows
    .map((row) => row.user)
    .filter((user): user is DocumentUserBriefDto => user !== null);
}

function sameUserIdSet(users: DocumentUserBriefDto[], savedIds: number[]): boolean {
  if (users.length !== savedIds.length) return false;
  const savedSet = new Set(savedIds);
  return users.every((user) => savedSet.has(user.id));
}

export function OutgoingDocumentDetailPanel({
  documentId,
  onBack,
  detailPanelToggle,
  onClosed,
}: OutgoingDocumentDetailPanelProps) {
  const dispatch = useAppDispatch();
  const confirmDialog = useConfirm();
  const promptDialog = usePrompt();
  const accessToken = useAppSelector((state) => state.auth.accessToken);
  const { data, loading, error } = useAppSelector(
    (state) => state.documentsFlow.outgoingDetail,
  );

  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [organizationId, setOrganizationId] = useState('');
  const [senderOrganizationLabel, setSenderOrganizationLabel] = useState('');
  const [organizations, setOrganizations] = useState<OrganizationListItem[]>(
    [],
  );
  const [selectedOrgKey, setSelectedOrgKey] = useState<Key | null>(null);
  const [deadline, setDeadline] = useState('');
  const [executors, setExecutors] = useState<DocumentUserBriefDto[]>([]);
  const [recipients, setRecipients] = useState<DocumentUserBriefDto[]>([]);
  const [activeTab, setActiveTab] = useState<OutgoingDetailTab>('main');
  const [participantsError, setParticipantsError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [expandedPickerKeys, setExpandedPickerKeys] = useState<
    Set<string | number>
  >(new Set());
  const [metaExpanded, setMetaExpanded] = useState(true);
  const [requisitesExpanded, setRequisitesExpanded] = useState(true);
  const [chatExpanded, setChatExpanded] = useState(false);
  const lastMetaSnapshotRef = useRef<string | null>(null);
  const lastRecipientsSnapshotRef = useRef<string | null>(null);
  const deadlineInputRef = useRef<HTMLInputElement>(null);

  const openDeadlinePicker = () => {
    const input = deadlineInputRef.current;
    if (!input) return;
    try {
      input.showPicker();
    } catch {
      input.focus();
      input.click();
    }
  };

  const canEdit = data?.permissions?.canEdit ?? false;
  const canPublish = data?.permissions?.canPublish ?? false;
  const busy = saving || publishing;
  const { contextOrgId, isAdmin, loadingOrgTree, orgTreeError, orgTreeItems } =
    useDocumentOrgTree(canEdit);

  useEffect(() => {
    setActiveTab('main');
    setParticipantsError(null);
    lastMetaSnapshotRef.current = null;
    lastRecipientsSnapshotRef.current = null;
    const controller = new AbortController();
    void dispatch(fetchOutgoingDocument(documentId, controller.signal));
    return () => {
      controller.abort();
    };
  }, [dispatch, documentId]);

  // Reset only on unmount — resetting on every documentId change caused spinner → stale → new flash.
  useEffect(() => {
    return () => {
      dispatch(resetOutgoingDetail());
    };
  }, [dispatch]);

  useEffect(() => {
    if (!data || data.document.id !== documentId) return;
    const doc = data.document;
    const nextMetaSnapshot = `${doc.id}|${doc.name}|${doc.description ?? ''}|${doc.organization?.id ?? ''}|${doc.deadline ?? ''}`;
    if (lastMetaSnapshotRef.current !== nextMetaSnapshot) {
      lastMetaSnapshotRef.current = nextMetaSnapshot;
      setName(doc.name);
      setDescription(doc.description ?? '');
      setOrganizationId(doc.organization?.id ? String(doc.organization.id) : '');
      setSenderOrganizationLabel(doc.organization?.name ?? 'Сторонняя');
      setSelectedOrgKey(
        doc.organization?.id ? String(doc.organization.id) : null,
      );
      setDeadline(doc.deadline ?? '');
    }

    const nextExecutors = recipientsToUsers(data.executors);
    const nextRecipients = recipientsToUsers(data.recipients);
    const nextRecipientsSnapshot = `${doc.id}|${nextExecutors.map((u) => u.id).join(',')}|${nextRecipients.map((u) => u.id).join(',')}`;
    if (lastRecipientsSnapshotRef.current !== nextRecipientsSnapshot) {
      lastRecipientsSnapshotRef.current = nextRecipientsSnapshot;
      setExecutors(nextExecutors);
      setRecipients(nextRecipients);
    }
  }, [data, documentId]);

  useEffect(() => {
    if (!canEdit || !isAdmin) return;

    let cancelled = false;

    const load = async () => {
      try {
        const response = await apiFetch<OrganizationsListResponse>(
          `/spa/api/organizations?page=1&page_size=${ORGANIZATIONS_PAGE_SIZE}`,
          {
            method: 'GET',
            credentials: 'include',
            headers: { Authorization: `Bearer ${accessToken}` },
          },
        );

        if (!cancelled) {
          setOrganizations(response.organizations);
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
  }, [accessToken, canEdit, isAdmin]);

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
    setSenderOrganizationLabel(
      org?.name ?? data?.document.organization?.name ?? '',
    );
  };

  const savedExecutorIds = useMemo(
    () => (data ? recipientsToUsers(data.executors).map((u) => u.id) : []),
    [data],
  );
  const savedRecipientIds = useMemo(
    () => (data ? recipientsToUsers(data.recipients).map((u) => u.id) : []),
    [data],
  );

  const hasMetaChanges = useMemo(() => {
    if (!data || data.document.id !== documentId) return false;
    const currentDoc = data.document;
    const savedOrgId = currentDoc.organization?.id ? String(currentDoc.organization.id) : '';
    return (
      name.trim() !== currentDoc.name.trim() ||
      description.trim() !== (currentDoc.description ?? '').trim() ||
      organizationId !== savedOrgId ||
      deadline !== (currentDoc.deadline ?? '')
    );
  }, [data, deadline, description, documentId, name, organizationId]);

  const hasRecipientsChanges = useMemo(() => {
    if (!data || data.document.id !== documentId) return false;
    return (
      !sameUserIdSet(executors, savedExecutorIds) ||
      !sameUserIdSet(recipients, savedRecipientIds)
    );
  }, [data, documentId, executors, recipients, savedExecutorIds, savedRecipientIds]);

  const hasUnsavedChanges = hasMetaChanges || hasRecipientsChanges;

  const validateMeta = (): number | null => {
    if (!name.trim()) {
      setActiveTab('main');
      setMetaExpanded(true);
      toast.error('Укажите название документа');
      return null;
    }
    const orgId = Number(organizationId);
    if (!Number.isFinite(orgId) || orgId <= 0) {
      setActiveTab('main');
      setMetaExpanded(true);
      toast.error('Укажите организацию отправителя');
      return null;
    }
    return orgId;
  };

  const validateNoDuplicateParticipant = (): boolean => {
    const duplicate = recipients.find((user) => executors.some((item) => item.id === user.id));
    if (duplicate) {
      setActiveTab('participants');
      toast.error(
        `${duplicate.fullName || `Пользователь #${duplicate.id}`} указан и исполнителем, и получателем — оставьте только одну роль`,
      );
      return false;
    }
    return true;
  };

  const handleSaveAll = async () => {
    if (!canEdit || !hasUnsavedChanges || busy) return;
    if (hasRecipientsChanges && !validateNoDuplicateParticipant()) return;
    const orgId = hasMetaChanges ? validateMeta() : null;
    if (hasMetaChanges && orgId === null) return;

    setSaving(true);
    try {
      if (hasRecipientsChanges) {
        await dispatch(
          updateOutgoingRecipients(documentId, {
            executorUserIds: executors.map((u) => u.id),
            recipientUserIds: recipients.map((u) => u.id),
          }),
        );
      }
      if (hasMetaChanges && orgId !== null) {
        await dispatch(
          updateOutgoingDocument(documentId, {
            name: name.trim(),
            description: description.trim(),
            organizationId: orgId,
            deadline: deadline || null,
          }),
        );
      }
      toast.success('Изменения сохранены');
    } catch {
      // apiFetch toast
    } finally {
      setSaving(false);
    }
  };

  const handleSend = async () => {
    const currentDoc = data?.document;
    if (!currentDoc || currentDoc.isPublished || (!canPublish && !canEdit) || busy) return;

    if (executors.length + recipients.length === 0) {
      setActiveTab('participants');
      setExpandedPickerKeys((prev) => {
        const next = new Set(prev);
        next.add('recipients');
        return next;
      });
      setParticipantsError('Добавьте хотя бы одного получателя или исполнителя для отправки');
      toast.error('Укажите получателей документа');
      return;
    }

    if (!validateNoDuplicateParticipant()) return;
    const orgId = validateMeta();
    if (orgId === null) return;

    setPublishing(true);
    try {
      if (hasRecipientsChanges) {
        await dispatch(
          updateOutgoingRecipients(documentId, {
            executorUserIds: executors.map((u) => u.id),
            recipientUserIds: recipients.map((u) => u.id),
          }),
        );
      }
      if (currentDoc.status === 'DRAFT' || hasMetaChanges) {
        await dispatch(
          updateOutgoingDocument(documentId, {
            name: name.trim(),
            description: description.trim(),
            organizationId: orgId,
            status: 'NEW',
            deadline: deadline || null,
            isPublished: true,
          }),
        );
      } else {
        await dispatch(publishOutgoingDocument(documentId));
      }
      void dispatch(fetchOutgoingDocument(documentId));
      toast.success('Документ отправлен');
    } catch {
      // apiFetch toast
    } finally {
      setPublishing(false);
    }
  };

  const handleRename = async () => {
    if (!canEdit) return;
    const next = await promptDialog({
      title: 'Переименовать документ',
      label: 'Название',
      defaultValue: data?.document.name ?? name,
      required: true,
      confirmLabel: 'Сохранить',
    });
    const nextName = next?.trim();
    if (!nextName || nextName === (data?.document.name ?? '')) return;
    setSaving(true);
    try {
      await dispatch(updateOutgoingDocument(documentId, { name: nextName }));
      toast.success('Документ переименован');
    } catch {
      // apiFetch toast
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!canEdit) return;
    const title = data?.document.name ?? 'документ';
    const ok = await confirmDialog({
      title: `Удалить документ «${title}»?`,
      message:
        'Документ пропадёт из списков у вас и у участников. Восстановить его в интерфейсе нельзя.',
      confirmLabel: 'Удалить документ',
      danger: true,
    });
    if (!ok) return;
    setSaving(true);
    try {
      await dispatch(deleteOutgoingDocument(documentId));
      toast.success('Документ удалён');
      onClosed?.();
    } catch {
      setSaving(false);
    }
  };

  const doc = data?.document;
  const detailMatches = doc?.id === documentId;

  if (!detailMatches && (loading || !error)) {
    return (
      <DocumentDetailPending onBack={onBack} detailPanelToggle={detailPanelToggle}>
        <Spinner color="accent" size="lg" />
      </DocumentDetailPending>
    );
  }

  if (!detailMatches && error) {
    return (
      <DocumentDetailPending onBack={onBack} detailPanelToggle={detailPanelToggle}>
        <p className="text-danger text-sm">{error}</p>
      </DocumentDetailPending>
    );
  }

  if (!data || !doc) {
    return <DocumentDetailPending onBack={onBack} detailPanelToggle={detailPanelToggle} />;
  }

  const filesCount = buildDocumentFilesIndex(
    data.files ?? [],
    data.comments ?? [],
  ).length;
  const participantsCount = canEdit
    ? executors.length + recipients.length
    : data.executors.length + data.recipients.length;
  const canSend = !doc.isPublished && (canPublish || canEdit);
  const showFooter = canSend || (canEdit && (hasUnsavedChanges || saving));
  const headerStatusValue = !doc.isPublished ? 'DRAFT' : doc.status;
  const headerStatusLabel = !doc.isPublished
    ? doc.status === 'DRAFT'
      ? (doc.statusLabel ?? 'Черновик')
      : 'Не отправлен'
    : (doc.statusLabel ?? doc.status ?? '—');

  return (
    <Tabs
      id="tour-outgoing-detail"
      className="documents-flow-detail-tabs documents-flow-detail-tabs--flush documents-flow-detail-tabs--clip flex h-full min-h-0 w-full flex-col"
      selectedKey={activeTab}
      onSelectionChange={(key) => setActiveTab(String(key) as OutgoingDetailTab)}
    >
      <div className="min-w-0 shrink-0 px-4 pt-4">
        <div className="border-border bg-default/90 rounded-xl border p-3">
          <div className="flex items-start justify-between gap-2 pb-3">
            <div className="flex min-w-0 flex-1 items-start gap-1">
              <DocumentDetailClose onBack={onBack} detailPanelToggle={detailPanelToggle} />
              <div className="flex min-w-0 flex-1 flex-col gap-1">
                <h1
                  className="text-foreground truncate text-base font-semibold leading-tight sm:text-lg"
                  id="outgoing-document-title"
                >
                  {doc.name}
                </h1>
                <div className="text-muted flex flex-wrap items-center gap-x-2 gap-y-1 text-xs leading-snug sm:text-sm">
                  <DocumentStatusChip status={headerStatusValue} statusLabel={headerStatusLabel} />
                  {doc.organization?.name ? (
                    <span className="hidden truncate sm:inline">{doc.organization.name}</span>
                  ) : null}
                </div>
              </div>
            </div>
            {canEdit ? (
              <div className="flex shrink-0 items-center gap-1">
                <Dropdown>
                  <Button
                    isIconOnly
                    aria-label="Действия с документом"
                    isDisabled={busy}
                    size="sm"
                    variant="ghost"
                  >
                    <EllipsisVertical className="size-4" />
                  </Button>
                  <Dropdown.Popover className="min-w-[200px]" placement="bottom end">
                    <Dropdown.Menu
                      aria-label="Действия с документом"
                      onAction={(key) => {
                        if (key === 'rename') void handleRename();
                        if (key === 'delete') void handleDelete();
                      }}
                    >
                      <Dropdown.Item id="rename" textValue="Переименовать">
                        <Pencil className="text-muted size-4 shrink-0" />
                        <Label>Переименовать</Label>
                      </Dropdown.Item>
                      <Dropdown.Item id="delete" textValue="Удалить документ" variant="danger">
                        <TrashBin className="text-danger size-4 shrink-0" />
                        <Label>Удалить документ</Label>
                      </Dropdown.Item>
                    </Dropdown.Menu>
                  </Dropdown.Popover>
                </Dropdown>
              </div>
            ) : null}
          </div>

          <Tabs.ListContainer className="min-w-0 px-0">
            <Tabs.List
              aria-label="Разделы документа"
              className="w-full overflow-x-auto overflow-y-clip [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
            >
              <Tabs.Tab
                id="main"
                className="min-w-0 flex-1 px-2 text-xs sm:px-3 sm:text-sm"
              >
                <span className="inline-flex items-center gap-1.5">
                  Основное
                  {hasMetaChanges ? (
                    <span
                      aria-label="Есть несохранённые изменения"
                      className="bg-warning size-1.5 shrink-0 rounded-full"
                    />
                  ) : null}
                </span>
                <Tabs.Indicator />
              </Tabs.Tab>
              <Tabs.Tab
                id="participants"
                className="min-w-0 flex-1 px-2 text-xs sm:px-3 sm:text-sm"
              >
                <span className="inline-flex items-center gap-1.5">
                  Участники
                  {participantsCount > 0 || !doc.isPublished ? (
                    <Badge
                      className="static aspect-square min-h-7 min-w-7 rounded-full transform-none font-semibold tabular-nums"
                      color={participantsCount === 0 && !doc.isPublished ? 'warning' : 'accent'}
                      size="md"
                      variant="soft"
                    >
                      {participantsCount}
                    </Badge>
                  ) : null}
                  {hasRecipientsChanges ? (
                    <span
                      aria-label="Есть несохранённые изменения"
                      className="bg-warning size-1.5 shrink-0 rounded-full"
                    />
                  ) : null}
                </span>
                <Tabs.Indicator />
              </Tabs.Tab>
              <Tabs.Tab
                id="files"
                className="min-w-0 flex-1 px-2 text-xs sm:px-3 sm:text-sm"
              >
                <span className="inline-flex items-center gap-1.5">
                  Файлы
                  <Badge
                    className="static aspect-square min-h-7 min-w-7 rounded-full transform-none font-semibold tabular-nums"
                    color={filesCount > 0 ? 'accent' : 'default'}
                    size="md"
                    variant="soft"
                  >
                    {filesCount}
                  </Badge>
                </span>
                <Tabs.Indicator />
              </Tabs.Tab>
            </Tabs.List>
          </Tabs.ListContainer>
        </div>
      </div>

      <Tabs.Panel id="main" className="flex flex-col gap-3 px-4 py-3">
        {canEdit ? (
          <div className="border-border bg-default/50 flex w-full flex-col overflow-hidden rounded-xl border">
            <Button
              className="flex h-auto w-full items-center justify-between gap-2 rounded-none px-3 py-2.5"
              variant="ghost"
              onPress={() => setMetaExpanded((value) => !value)}
            >
              <span className="text-foreground text-sm font-medium">
                Реквизиты
              </span>
              <ChevronDown
                className={cn(
                  'text-muted size-4 shrink-0 transition-transform',
                  metaExpanded ? 'rotate-180' : '',
                )}
              />
            </Button>
            {metaExpanded ? (
              <div className="border-border flex flex-col gap-4 border-t p-3">
                <TextField className="w-full" name="edit-name">
                  <Label>Название</Label>
                  <Input
                    value={name}
                    variant="secondary"
                    onChange={(e) => setName(e.target.value)}
                  />
                </TextField>
                <TextField className="w-full" name="edit-description">
                  <Label>Описание</Label>
                  <TextArea
                    rows={3}
                    value={description}
                    variant="secondary"
                    onChange={(e) => setDescription(e.target.value)}
                  />
                </TextField>
                <DocumentSenderOrganizationField
                  disabled={busy}
                  isAdmin={isAdmin}
                  loading={loadingOrgTree}
                  organizationLabel={senderOrganizationLabel}
                  organizations={organizations}
                  selectedOrgKey={selectedOrgKey}
                  onOrganizationChange={handleOrganizationChange}
                />
                <TextField className="w-full" name="edit-deadline">
                  <Label>Срок выполнения</Label>
                  <div className="relative flex w-full items-center">
                    <Input
                      readOnly
                      className="w-full cursor-pointer pe-16 tabular-nums"
                      placeholder="Не указан"
                      value={deadline ? formatDocumentDeadline(deadline) : ''}
                      variant="secondary"
                      onClick={openDeadlinePicker}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          openDeadlinePicker();
                        } else if ((e.key === 'Backspace' || e.key === 'Delete') && deadline) {
                          setDeadline('');
                        }
                      }}
                    />
                    <div className="pointer-events-none absolute right-2 flex items-center gap-0.5">
                      {deadline ? (
                        <Button
                          isIconOnly
                          aria-label="Очистить срок выполнения"
                          className="pointer-events-auto size-7 min-w-7"
                          size="sm"
                          variant="ghost"
                          onPress={() => setDeadline('')}
                        >
                          <Xmark className="size-3.5" />
                        </Button>
                      ) : null}
                      <Calendar className="text-muted me-1 size-4 shrink-0" />
                    </div>
                    {/* ponytail: opacity>0 — иначе Chrome отклоняет showPicker */}
                    <input
                      ref={deadlineInputRef}
                      aria-hidden="true"
                      className="pointer-events-none absolute bottom-0 left-0 h-px w-px border-0 p-0 opacity-[0.01]"
                      tabIndex={-1}
                      type="date"
                      value={deadline}
                      onChange={(e) => setDeadline(e.target.value)}
                    />
                  </div>
                </TextField>
              </div>
            ) : null}
          </div>
        ) : (
          <DocumentInfoSection
            collapsible
            document={doc}
            expanded={requisitesExpanded}
            onExpandedChange={setRequisitesExpanded}
          />
        )}
        <DocumentChatSection
          canComment={data.permissions.canComment ?? data.permissions.canView}
          comments={data.comments ?? []}
          direction="outgoing"
          documentId={documentId}
          expanded={chatExpanded}
          onExpandedChange={(open) => {
            setChatExpanded(open);
            if (open) {
              setRequisitesExpanded(false);
              setMetaExpanded(false);
            }
          }}
        />
      </Tabs.Panel>

      <Tabs.Panel id="participants" className="flex flex-col gap-3 px-4 py-3">
        {canEdit ? (
          <>
            {orgTreeError ? (
              <p className="text-danger text-sm" role="alert">
                {orgTreeError}
              </p>
            ) : null}
            <DisclosureGroup
              expandedKeys={expandedPickerKeys}
              onExpandedChange={setExpandedPickerKeys}
            >
              <DocumentUserPickerSection
                defaultOrgId={contextOrgId}
                error={participantsError}
                excludedHint="Сотрудники, уже выбранные исполнителями, недоступны: один пользователь не может быть и исполнителем, и получателем."
                excludedUsers={executors}
                hint="Для отправки нужен хотя бы один исполнитель или получатель"
                id="recipients"
                isExpanded={expandedPickerKeys.has('recipients')}
                label="Получатели"
                loadingOrgTree={loadingOrgTree}
                orgTreeError={orgTreeError}
                orgTreeItems={orgTreeItems}
                userStatuses={buildParticipantStatusMap(data.recipients)}
                users={recipients}
                onChange={(next) => {
                  setRecipients(next);
                  if (executors.length + next.length > 0) setParticipantsError(null);
                }}
              />
              <DocumentUserPickerSection
                defaultOrgId={contextOrgId}
                excludedHint="Сотрудники, уже выбранные получателями, недоступны: один пользователь не может быть и исполнителем, и получателем."
                excludedUsers={recipients}
                hint="Разверните блок, чтобы изменить исполнителей"
                id="executors"
                isExpanded={expandedPickerKeys.has('executors')}
                label="Исполнители"
                loadingOrgTree={loadingOrgTree}
                orgTreeError={orgTreeError}
                orgTreeItems={orgTreeItems}
                userStatuses={buildParticipantStatusMap(data.executors)}
                users={executors}
                onChange={(next) => {
                  setExecutors(next);
                  if (next.length + recipients.length > 0) setParticipantsError(null);
                }}
              />
            </DisclosureGroup>
          </>
        ) : (
          <DocumentParticipantsSection
            canEdit={canEdit}
            canLeave={data.permissions.canLeave}
            canViewHistory={data.permissions.canEdit}
            createdById={data.document.createdBy?.id ?? null}
            direction="outgoing"
            documentId={documentId}
            executors={data.executors}
            recipients={data.recipients}
            onClosed={onClosed}
          />
        )}
      </Tabs.Panel>

      <Tabs.Panel id="files" className="flex flex-col gap-3 px-4 pt-3 pb-4">
        <DocumentFilesSection
          canEdit={canEdit}
          canEditOffice={canEdit}
          comments={data.comments ?? []}
          direction="outgoing"
          documentId={documentId}
          files={data?.files ?? []}
          officeTemplate={resolveDocumentOfficeTemplate(data.document.documentType?.name)}
        />
      </Tabs.Panel>

      {showFooter ? (
        <div className="border-border bg-default/90 flex shrink-0 flex-wrap items-center justify-between gap-2 border-t px-4 py-3">
          <div className="text-muted flex min-w-0 flex-1 flex-wrap items-center gap-x-2 gap-y-1 text-xs">
            {!doc.isPublished && participantsCount === 0 ? (
              <>
                <span>
                  Черновик виден только вам. Добавьте получателя, чтобы отправить документ.
                </span>
                {activeTab !== 'participants' ? (
                  <button
                    className="text-accent cursor-pointer font-medium hover:underline"
                    type="button"
                    onClick={() => {
                      setActiveTab('participants');
                      setExpandedPickerKeys((prev) => {
                        const next = new Set(prev);
                        next.add('recipients');
                        return next;
                      });
                    }}
                  >
                    Выбрать получателя
                  </button>
                ) : null}
              </>
            ) : hasUnsavedChanges ? (
              <span className="text-warning-soft-foreground font-medium">
                Есть несохранённые изменения
              </span>
            ) : !doc.isPublished ? (
              <span>Черновик виден только вам до отправки</span>
            ) : null}
          </div>
          <div className="flex shrink-0 flex-wrap items-center gap-2">
            {canEdit ? (
              <Button
                isDisabled={busy || !hasUnsavedChanges}
                size="sm"
                variant="outline"
                onPress={() => void handleSaveAll()}
              >
                {saving ? <Spinner color="current" size="sm" /> : null}
                Сохранить
              </Button>
            ) : null}
            {canSend ? (
              <Button
                id="tour-outgoing-publish-btn"
                isDisabled={busy}
                size="sm"
                variant="primary"
                onPress={() => void handleSend()}
              >
                {publishing ? <Spinner color="current" size="sm" /> : null}
                Отправить
              </Button>
            ) : null}
          </div>
        </div>
      ) : null}
    </Tabs>
  );
}
