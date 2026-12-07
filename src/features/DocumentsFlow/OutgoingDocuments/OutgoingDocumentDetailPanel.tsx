'use client';

import type { Key } from '@heroui/react';
import { ChevronDown, EllipsisVertical, Pencil, TrashBin } from '@gravity-ui/icons';
import { useEffect, useState, type ReactNode } from 'react';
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
import { DocumentStatusActionsBar } from '@/features/DocumentsFlow/DocumentDetail/DocumentStatusActionsBar';
import { buildDocumentFilesIndex } from '@/features/DocumentsFlow/DocumentDetail/documentFilesIndex';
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

function recipientsToUsers(
  rows: { user: DocumentUserBriefDto | null }[],
): DocumentUserBriefDto[] {
  return rows
    .map((row) => row.user)
    .filter((user): user is DocumentUserBriefDto => user !== null);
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
  const [status, setStatus] = useState<'DRAFT' | 'NEW'>('NEW');
  const [deadline, setDeadline] = useState('');
  const [executors, setExecutors] = useState<DocumentUserBriefDto[]>([]);
  const [recipients, setRecipients] = useState<DocumentUserBriefDto[]>([]);
  const [saving, setSaving] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [expandedPickerKeys, setExpandedPickerKeys] = useState<
    Set<string | number>
  >(new Set());
  const [metaExpanded, setMetaExpanded] = useState(true);
  const [requisitesExpanded, setRequisitesExpanded] = useState(true);
  const [chatExpanded, setChatExpanded] = useState(false);

  const canEdit = data?.permissions?.canEdit ?? false;
  const canPublish = data?.permissions?.canPublish ?? false;
  const { contextOrgId, isAdmin, loadingOrgTree, orgTreeError, orgTreeItems } =
    useDocumentOrgTree(canEdit);

  useEffect(() => {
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
    setName(doc.name);
    setDescription(doc.description ?? '');
    setOrganizationId(doc.organization?.id ? String(doc.organization.id) : '');
    setSenderOrganizationLabel(doc.organization?.name ?? 'Сторонняя');
    setSelectedOrgKey(
      doc.organization?.id ? String(doc.organization.id) : null,
    );
    setStatus((doc.status === 'DRAFT' ? 'DRAFT' : 'NEW') as 'DRAFT' | 'NEW');
    setDeadline(doc.deadline ?? '');
    setExecutors(recipientsToUsers(data.executors));
    setRecipients(recipientsToUsers(data.recipients));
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

  const handleSaveMeta = async () => {
    if (!canEdit) return;
    const orgId = Number(organizationId);
    if (!Number.isFinite(orgId) || orgId <= 0) {
      toast.error('Укажите организацию отправителя');
      return;
    }

    setSaving(true);
    try {
      await dispatch(
        updateOutgoingDocument(documentId, {
          name: name.trim(),
          description: description.trim() || undefined,
          organizationId: orgId,
          status,
          deadline: deadline || null,
        }),
      );
      toast.success('Документ обновлён');
    } catch {
      // apiFetch toast
    } finally {
      setSaving(false);
    }
  };

  const handleSaveRecipients = async () => {
    if (!canEdit) return;

    const duplicate = recipients.find((user) => executors.some((item) => item.id === user.id));
    if (duplicate) {
      toast.error(
        `${duplicate.fullName || `Пользователь #${duplicate.id}`} указан и исполнителем, и получателем — оставьте только одну роль`,
      );
      return;
    }

    setSaving(true);
    try {
      await dispatch(
        updateOutgoingRecipients(documentId, {
          executorUserIds: executors.map((u) => u.id),
          recipientUserIds: recipients.map((u) => u.id),
        }),
      );
      toast.success('Участники обновлены');
    } catch {
      // apiFetch toast
    } finally {
      setSaving(false);
    }
  };

  const handlePublish = async () => {
    if (!canPublish) return;
    setPublishing(true);
    try {
      await dispatch(publishOutgoingDocument(documentId));
      toast.success('Документ опубликован');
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

  return (
    <Tabs
      id="tour-outgoing-detail"
      className="documents-flow-detail-tabs documents-flow-detail-tabs--flush documents-flow-detail-tabs--clip flex h-full min-h-0 w-full flex-col"
      defaultSelectedKey="main"
    >
      <div className="min-w-0 shrink-0 px-4 pt-4">
        <div className="border-border bg-default/90 rounded-xl border p-3">
          <div className="flex items-start justify-between gap-2 pb-3">
            <div className="flex min-w-0 flex-1 items-start gap-1">
              <DocumentDetailClose onBack={onBack} detailPanelToggle={detailPanelToggle} />
              <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                <h1
                  className="text-foreground truncate text-base font-semibold leading-tight sm:text-lg"
                  id="outgoing-document-title"
                >
                  {doc.name}
                </h1>
                <p className="text-muted text-xs leading-snug break-words sm:text-sm">
                  Статус: {doc.statusLabel ?? doc.status ?? '—'} · Опубликован:{' '}
                  {doc.isPublished ? 'Да' : 'Нет'}
                  {doc.organization?.name ? (
                    <span className="hidden sm:inline">{` · ${doc.organization.name}`}</span>
                  ) : null}
                </p>
              </div>
            </div>
            {canPublish || canEdit ? (
              <div className="flex shrink-0 items-center gap-1">
                {canPublish ? (
                  <Button
                    id="tour-outgoing-publish-btn"
                    className="shrink-0"
                    isDisabled={publishing}
                    size="sm"
                    variant="primary"
                    onPress={() => void handlePublish()}
                  >
                    {publishing ? <Spinner color="accent" size="sm" /> : null}
                    Опубликовать
                  </Button>
                ) : null}
                {canEdit ? (
                  <Dropdown>
                    <Button
                      isIconOnly
                      aria-label="Действия с документом"
                      isDisabled={saving}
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
                ) : null}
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
                Основное
                <Tabs.Indicator />
              </Tabs.Tab>
              <Tabs.Tab
                id="participants"
                className="min-w-0 flex-1 px-2 text-xs sm:px-3 sm:text-sm"
              >
                Участники
                <Tabs.Indicator />
              </Tabs.Tab>
              <Tabs.Tab
                id="files"
                className="min-w-0 flex-1 px-2 text-xs sm:px-3 sm:text-sm"
              >
                <span className="inline-flex items-center gap-1.5">
                  Файлы
                  {filesCount > 0 ? (
                    <Badge
                      className="static aspect-square min-h-7 min-w-7 rounded-full transform-none font-semibold tabular-nums"
                      color="accent"
                      size="md"
                      variant="soft"
                    >
                      {filesCount}
                    </Badge>
                  ) : null}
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
                  disabled={saving}
                  isAdmin={isAdmin}
                  loading={loadingOrgTree}
                  organizationLabel={senderOrganizationLabel}
                  organizations={organizations}
                  selectedOrgKey={selectedOrgKey}
                  onOrganizationChange={handleOrganizationChange}
                />
                {data.allowedDocumentStatuses.length > 0 ? (
                  <DocumentStatusActionsBar
                    allowedStatuses={data.allowedDocumentStatuses}
                    ariaLabel="Статус документа"
                    currentStatus={status}
                    disabled={saving}
                    label="Статус документа"
                    saving={saving}
                    onSelectStatus={(nextStatus) =>
                      setStatus(nextStatus as 'DRAFT' | 'NEW')
                    }
                  />
                ) : null}
                <TextField className="w-full" name="edit-deadline">
                  <Label>Срок выполнения</Label>
                  <Input
                    type="date"
                    value={deadline}
                    variant="secondary"
                    onChange={(e) => setDeadline(e.target.value)}
                  />
                </TextField>
                <div className="flex justify-end">
                  <Button
                    isDisabled={saving}
                    variant="primary"
                    onPress={() => void handleSaveMeta()}
                  >
                    Сохранить
                  </Button>
                </div>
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
                onChange={setExecutors}
              />
              <DocumentUserPickerSection
                defaultOrgId={contextOrgId}
                excludedHint="Сотрудники, уже выбранные исполнителями, недоступны: один пользователь не может быть и исполнителем, и получателем."
                excludedUsers={executors}
                hint="Для публикации нужен хотя бы один исполнитель или получатель"
                id="recipients"
                isExpanded={expandedPickerKeys.has('recipients')}
                label="Получатели"
                loadingOrgTree={loadingOrgTree}
                orgTreeError={orgTreeError}
                orgTreeItems={orgTreeItems}
                userStatuses={buildParticipantStatusMap(data.recipients)}
                users={recipients}
                onChange={setRecipients}
              />
            </DisclosureGroup>
            <div className="flex justify-end">
              <Button
                isDisabled={saving}
                variant="primary"
                onPress={() => void handleSaveRecipients()}
              >
                Сохранить
              </Button>
            </div>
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
    </Tabs>
  );
}
