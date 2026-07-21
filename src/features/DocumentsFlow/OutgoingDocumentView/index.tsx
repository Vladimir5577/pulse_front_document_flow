'use client';

import type { Key } from '@heroui/react';
import {
  Button,
  Input,
  Label,
  Spinner,
  TextArea,
  TextField,
} from '@heroui/react';
import { Widget } from '@heroui-pro/react';
import { useEffect, useRef, useState } from 'react';

import { toast } from '@/components/Toast';
import { DocumentCommentsSection } from '@/features/DocumentsFlow/DocumentDetail/DocumentCommentsSection';
import { DocumentDescriptionSection } from '@/features/DocumentsFlow/DocumentDetail/DocumentDescriptionSection';
import { DocumentDetailTabs } from '@/features/DocumentsFlow/DocumentDetail/DocumentDetailTabs';
import { DocumentFilesSection } from '@/features/DocumentsFlow/DocumentDetail/DocumentFilesSection';
import { DocumentInfoSection } from '@/features/DocumentsFlow/DocumentDetail/DocumentInfoSection';
import { DocumentParticipantsSection } from '@/features/DocumentsFlow/DocumentDetail/DocumentParticipantsSection';
import { DocumentStatusActionsBar } from '@/features/DocumentsFlow/DocumentDetail/DocumentStatusActionsBar';
import { buildParticipantStatusMap } from '@/features/DocumentsFlow/DocumentDetail/ParticipantUserChip';
import { DocumentSenderOrganizationField } from '@/features/DocumentsFlow/DocumentCreate/DocumentSenderOrganizationField';
import { DocumentUserPickerField } from '@/features/DocumentsFlow/DocumentUserPicker/DocumentUserPickerField';
import { DocumentUserPickerModal } from '@/features/DocumentsFlow/DocumentUserPicker/DocumentUserPickerModal';
import { useDocumentOrgTree } from '@/features/DocumentsFlow/DocumentUserPicker/useDocumentOrgTree';
import { DocumentViewHeader } from '@/features/DocumentsFlow/DocumentView/DocumentViewHeader';
import { DocumentViewNotFound } from '@/features/DocumentsFlow/DocumentView/DocumentViewNotFound';
import { apiFetch } from '@/lib/api';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { resetOutgoingDetail } from '@/redux/documentsFlow/documentsFlowSlice';
import {
  fetchOutgoingDocument,
  publishOutgoingDocument,
  updateOutgoingDocument,
  updateOutgoingRecipients,
} from '@/redux/documentsFlow/documentsFlowThunk';
import type { DocumentUserBriefDto } from '@/types/features/documentsFlow';
import type { OrganizationListItem, OrganizationsListResponse } from '@/types/features/organizations';

const ORGANIZATIONS_PAGE_SIZE = 100;

type PickerRole = 'executors' | 'recipients';

type OutgoingDocumentViewProps = {
  id: number;
  /** 'panel' — рендер во всплывающей правой панели (вкладки вместо страницы). */
  variant?: 'page' | 'panel';
};

function recipientsToUsers(
  rows: { user: DocumentUserBriefDto | null }[],
): DocumentUserBriefDto[] {
  return rows
    .map((row) => row.user)
    .filter((user): user is DocumentUserBriefDto => user !== null);
}

/** Страница исходящего документа: /document-out/[id]. */
export default function OutgoingDocumentView({ id, variant = 'page' }: OutgoingDocumentViewProps) {
  const dispatch = useAppDispatch();
  const accessToken = useAppSelector((state) => state.auth.accessToken);
  const { data, error } = useAppSelector((state) => state.documentsFlow.outgoingDetail);

  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const descriptionRef = useRef<HTMLTextAreaElement | null>(null);
  const [organizationId, setOrganizationId] = useState('');
  const [senderOrganizationLabel, setSenderOrganizationLabel] = useState('');
  const [organizations, setOrganizations] = useState<OrganizationListItem[]>([]);
  const [selectedOrgKey, setSelectedOrgKey] = useState<Key | null>(null);
  const [status, setStatus] = useState<'DRAFT' | 'NEW'>('NEW');
  const [deadline, setDeadline] = useState('');
  const [executors, setExecutors] = useState<DocumentUserBriefDto[]>([]);
  const [recipients, setRecipients] = useState<DocumentUserBriefDto[]>([]);
  const [saving, setSaving] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [pickerRole, setPickerRole] = useState<PickerRole | null>(null);

  const canEdit = data?.permissions?.canEdit ?? false;
  const canPublish = data?.permissions?.canPublish ?? false;
  const {
    contextOrgId,
    isAdmin,
    loadingOrgTree,
    orgTreeError,
    orgTreeItems,
  } = useDocumentOrgTree(canEdit);

  useEffect(() => {
    void dispatch(fetchOutgoingDocument(id));
    return () => {
      dispatch(resetOutgoingDetail());
    };
  }, [dispatch, id]);

  useEffect(() => {
    if (!data) return;
    const doc = data.document;
    setName(doc.name);
    setDescription(doc.description ?? '');
    setOrganizationId(doc.organization?.id ? String(doc.organization.id) : '');
    setSenderOrganizationLabel(doc.organization?.name ?? 'Сторонняя');
    setSelectedOrgKey(doc.organization?.id ? String(doc.organization.id) : null);
    setStatus((doc.status === 'DRAFT' ? 'DRAFT' : 'NEW') as 'DRAFT' | 'NEW');
    setDeadline(doc.deadline ?? '');
    setExecutors(recipientsToUsers(data.executors));
    setRecipients(recipientsToUsers(data.recipients));
  }, [data, id]);

  useEffect(() => {
    const el = descriptionRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${el.scrollHeight}px`;
  }, [description]);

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
    setSenderOrganizationLabel(org?.name ?? data?.document.organization?.name ?? '');
  };

  const validateMeta = (): number | null => {
    const orgId = Number(organizationId);
    if (!Number.isFinite(orgId) || orgId <= 0) {
      toast.error('Укажите организацию отправителя');
      return null;
    }
    if (!name.trim()) {
      toast.error('Название документа обязательно для заполнения');
      return null;
    }
    return orgId;
  };

  const saveMeta = async (orgId: number, nextStatus: 'DRAFT' | 'NEW') => {
    await dispatch(
      updateOutgoingDocument(id, {
        name: name.trim(),
        description: description.trim() || undefined,
        organizationId: orgId,
        status: nextStatus,
        deadline: deadline || null,
      }),
    );
  };

  const handleSaveAll = async () => {
    if (!canEdit) return;
    const orgId = validateMeta();
    if (orgId == null) return;

    setSaving(true);
    try {
      await saveMeta(orgId, status);
      await dispatch(
        updateOutgoingRecipients(id, {
          executorUserIds: executors.map((u) => u.id),
          recipientUserIds: recipients.map((u) => u.id),
        }),
      );
      toast.success('Изменения сохранены');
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
      // Публикация возможна только из статуса «Новый» — черновик переводим автоматически.
      if (canEdit && data?.document.status === 'DRAFT') {
        const orgId = validateMeta();
        if (orgId == null) return;
        await saveMeta(orgId, 'NEW');
        setStatus('NEW');
      }
      await dispatch(publishOutgoingDocument(id));
      // Обновляем permissions/isPublished — ответ publish их не содержит.
      await dispatch(fetchOutgoingDocument(id));
      toast.success('Документ опубликован');
    } catch {
      // apiFetch toast
    } finally {
      setPublishing(false);
    }
  };

  if (error && !data) {
    return (
      <DocumentViewNotFound
        backHref="/document-out"
        backLabel="К исходящим документам"
        error={error}
      />
    );
  }

  // Загрузка или первый рендер до запуска fetch-эффекта.
  if (!data) {
    return (
      <div className="flex min-h-[50dvh] items-center justify-center p-6">
        <Spinner color="accent" size="lg" />
      </div>
    );
  }

  const doc = data.document;
  const isPanel = variant === 'panel';

  return (
    <div
      className={
        isPanel
          ? 'flex w-full flex-col gap-4'
          : 'mx-auto flex w-full max-w-6xl flex-col gap-4 p-4 sm:p-6'
      }
      id="tour-outgoing-detail"
    >
      <DocumentViewHeader
        backHref="/document-out"
        backLabel="Исходящие документы"
        document={doc}
        hideBack={isPanel}
        titleId="outgoing-document-title"
      />

      {doc.isPublished ? (
        <Widget className="border-success/50 w-full border-2 p-4">
          <p className="text-success text-sm font-semibold">
            Документ отправлен — получатели видят его во входящих
          </p>
        </Widget>
      ) : (
        <Widget className="border-danger/50 flex w-full flex-row flex-wrap items-center justify-between gap-3 border-2 p-4">
          <p className="text-danger text-sm font-semibold">
            Документ не опубликован — получатели его не видят
          </p>
          {canPublish ? (
            <Button
              id="tour-outgoing-publish-btn"
              isDisabled={publishing}
              variant="primary"
              onPress={() => void handlePublish()}
            >
              {publishing ? <Spinner color="current" size="sm" /> : null}
              Опубликовать документ
            </Button>
          ) : null}
        </Widget>
      )}

      {canEdit ? (
        <div className="flex min-w-0 flex-col gap-4">
          <Widget className="w-full">
            <Widget.Header>
              <Widget.Title>Основное</Widget.Title>
            </Widget.Header>
            <Widget.Content className="flex flex-col gap-4 !overflow-visible">
              <TextField className="w-full" name="edit-name">
                <Label>Название</Label>
                <Input value={name} variant="secondary" onChange={(e) => setName(e.target.value)} />
              </TextField>
              <TextField className="w-full" name="edit-description">
                <Label>Описание</Label>
                <TextArea
                  ref={descriptionRef}
                  className="resize-none overflow-hidden"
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
                  compact
                  currentStatus={status}
                  disabled={saving}
                  label="Статус документа"
                  mutedUnselected
                  saving={saving}
                  onSelectStatus={(nextStatus) => setStatus(nextStatus as 'DRAFT' | 'NEW')}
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
            </Widget.Content>
          </Widget>

          <Widget className="w-full">
            <Widget.Header>
              <Widget.Title>Участники</Widget.Title>
            </Widget.Header>
            <Widget.Content className="flex flex-col gap-3 !overflow-visible">
              {orgTreeError ? (
                <p className="text-danger text-sm" role="alert">
                  {orgTreeError}
                </p>
              ) : null}
              <DocumentUserPickerField
                label="Исполнители"
                userStatuses={buildParticipantStatusMap(data.executors)}
                users={executors}
                onOpen={() => setPickerRole('executors')}
              />
              <DocumentUserPickerField
                label="Получатели"
                userStatuses={buildParticipantStatusMap(data.recipients)}
                users={recipients}
                onOpen={() => setPickerRole('recipients')}
              />
              <p className="text-muted text-xs">
                Для публикации нужен хотя бы один исполнитель или получатель.
              </p>
            </Widget.Content>
          </Widget>

          <DocumentUserPickerModal
            defaultOrgId={contextOrgId}
            isOpen={pickerRole !== null}
            loadingOrgTree={loadingOrgTree}
            orgTreeError={orgTreeError}
            orgTreeItems={orgTreeItems}
            title={pickerRole === 'executors' ? 'Исполнители документа' : 'Получатели документа'}
            users={pickerRole === 'executors' ? executors : recipients}
            onApply={(nextUsers) => {
              if (pickerRole === 'executors') {
                setExecutors(nextUsers);
              } else {
                setRecipients(nextUsers);
              }
            }}
            onOpenChange={(open) => {
              if (!open) setPickerRole(null);
            }}
          />

          <div className="flex justify-end">
            <Button isDisabled={saving} variant="primary" onPress={() => void handleSaveAll()}>
              {saving ? <Spinner color="current" size="sm" /> : null}
              Сохранить изменения
            </Button>
          </div>

          <DocumentFilesSection
            canEdit={canEdit}
            direction="outgoing"
            documentId={id}
            files={data?.files ?? []}
          />

          <DocumentCommentsSection
            canComment={data.permissions.canComment ?? data.permissions.canView}
            comments={data.comments ?? []}
            direction="outgoing"
            documentId={id}
          />
        </div>
      ) : isPanel ? (
        <DocumentDetailTabs
          canComment={data.permissions.canComment ?? data.permissions.canView}
          canViewHistory={data.permissions.canViewRecipientHistory ?? data.permissions.canEdit}
          comments={data.comments ?? []}
          direction="outgoing"
          doc={doc}
          documentId={id}
          executors={data.executors}
          files={data?.files ?? []}
          recipients={data.recipients}
        />
      ) : (
        <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
          <div className="flex min-w-0 flex-col gap-4">
            <DocumentDescriptionSection description={doc.description} />

            <DocumentFilesSection
              canEdit={false}
              direction="outgoing"
              documentId={id}
              files={data?.files ?? []}
            />

            <DocumentCommentsSection
              canComment={data.permissions.canComment ?? data.permissions.canView}
              comments={data.comments ?? []}
              direction="outgoing"
              documentId={id}
            />
          </div>

          <div className="flex min-w-0 flex-col gap-4">
            <DocumentInfoSection document={doc} />
            <DocumentParticipantsSection
              canViewHistory={data.permissions.canViewRecipientHistory ?? data.permissions.canEdit}
              direction="outgoing"
              documentId={id}
              executors={data.executors}
              recipients={data.recipients}
            />
          </div>
        </div>
      )}
    </div>
  );
}
