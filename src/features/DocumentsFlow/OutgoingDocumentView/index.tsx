'use client';

import type { Key } from '@heroui/react';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import {
  Button,
  Input,
  Label,
  Radio,
  DisclosureGroup,
  RadioGroup,
  Spinner,
  TextArea,
  TextField,
} from '@heroui/react';
import { Widget } from '@heroui-pro/react';

import { BackLink } from '@/components/BackLink';
import { toast } from '@/components/Toast';
import { apiFetch } from '@/lib/api';
import { DocumentSenderOrganizationField } from '@/features/DocumentsFlow/DocumentCreate/DocumentSenderOrganizationField';
import { DocumentUserPickerSection } from '@/features/DocumentsFlow/DocumentUserPicker/DocumentUserPickerSection';
import { useDocumentOrgTree } from '@/features/DocumentsFlow/DocumentUserPicker/useDocumentOrgTree';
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

type OutgoingDocumentViewProps = {
  id: number;
};

function recipientsToUsers(
  rows: { user: DocumentUserBriefDto | null }[],
): DocumentUserBriefDto[] {
  return rows
    .map((row) => row.user)
    .filter((user): user is DocumentUserBriefDto => user !== null);
}

export default function OutgoingDocumentView({ id }: OutgoingDocumentViewProps) {
  const dispatch = useAppDispatch();
  const router = useRouter();
  const accessToken = useAppSelector((state) => state.auth.accessToken);
  const { data, loading, error } = useAppSelector((state) => state.documentsFlow.outgoingDetail);

  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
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
  const [expandedPickerKeys, setExpandedPickerKeys] = useState<Set<string | number>>(new Set());
  const canEdit = data?.permissions?.canEdit ?? false;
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
  }, [data]);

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

  const permissions = data?.permissions;
  const canPublish = permissions?.canPublish ?? false;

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
        updateOutgoingDocument(id, {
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
    setSaving(true);
    try {
      await dispatch(
        updateOutgoingRecipients(id, {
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
      await dispatch(publishOutgoingDocument(id));
      toast.success('Документ опубликован');
    } catch {
      // apiFetch toast
    } finally {
      setPublishing(false);
    }
  };

  const handleBack = useCallback(() => {
    router.push('/document-out');
  }, [router]);

  if (loading && !data) {
    return (
      <div className="flex min-h-64 items-center justify-center p-6">
        <Spinner size="lg" color="accent" />
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="flex flex-col gap-4 p-4">
        <BackLink href="/document-out" title="К списку исходящих" />
        <p className="text-danger text-sm">{error ?? 'Документ не найден'}</p>
      </div>
    );
  }

  const doc = data.document;

  return (
    <div className="flex flex-col gap-4 p-4">
      <BackLink href="/document-out" title="К списку исходящих" />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-xl font-semibold">{doc.name}</h1>
        <div className="flex flex-wrap gap-2">
          {canPublish ? (
            <Button isDisabled={publishing} variant="primary" onPress={() => void handlePublish()}>
              {publishing ? <Spinner size="sm" color="accent" /> : null}
              Опубликовать
            </Button>
          ) : null}
          <Button variant="outline" onPress={handleBack}>
            Закрыть
          </Button>
        </div>
      </div>

      <Widget className="flex flex-col gap-4 p-4">
        <p className="text-muted text-sm">
          Статус: {doc.statusLabel ?? doc.status ?? '—'} · Опубликован:{' '}
          {doc.isPublished ? 'Да' : 'Нет'}
          {doc.organization?.path ? ` · ${doc.organization.path}` : ''}
        </p>

        {canEdit ? (
          <>
            <TextField className="w-full" name="edit-name">
              <Label>Название</Label>
              <Input value={name} variant="secondary" onChange={(e) => setName(e.target.value)} />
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
            <RadioGroup
              aria-label="Статус документа"
              value={status}
              onChange={(value) => setStatus(value as 'DRAFT' | 'NEW')}
            >
              <Label>Статус документа</Label>
              {Object.entries(data.statusChoices).map(([value, label]) => (
                <Radio key={value} value={value}>
                  <Radio.Control>
                    <Radio.Indicator />
                  </Radio.Control>
                  <Radio.Content>
                    <Label className="font-normal">{label}</Label>
                  </Radio.Content>
                </Radio>
              ))}
            </RadioGroup>
            <TextField className="w-full" name="edit-deadline">
              <Label>Срок выполнения</Label>
              <Input
                type="date"
                value={deadline}
                variant="secondary"
                onChange={(e) => setDeadline(e.target.value)}
              />
            </TextField>
            <Button isDisabled={saving} variant="primary" onPress={() => void handleSaveMeta()}>
              Сохранить изменения
            </Button>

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
                hint="Разверните блок, чтобы изменить исполнителей"
                id="executors"
                isExpanded={expandedPickerKeys.has('executors')}
                label="Исполнители"
                loadingOrgTree={loadingOrgTree}
                orgTreeError={orgTreeError}
                orgTreeItems={orgTreeItems}
                users={executors}
                onChange={setExecutors}
              />
              <DocumentUserPickerSection
                defaultOrgId={contextOrgId}
                hint="Для публикации нужен хотя бы один исполнитель или получатель"
                id="recipients"
                isExpanded={expandedPickerKeys.has('recipients')}
                label="Получатели"
                loadingOrgTree={loadingOrgTree}
                orgTreeError={orgTreeError}
                orgTreeItems={orgTreeItems}
                users={recipients}
                onChange={setRecipients}
              />
            </DisclosureGroup>
            <Button isDisabled={saving} variant="outline" onPress={() => void handleSaveRecipients()}>
              Сохранить участников
            </Button>
          </>
        ) : (
          <p className="text-muted text-sm">Редактирование недоступно</p>
        )}
      </Widget>
    </div>
  );
}
