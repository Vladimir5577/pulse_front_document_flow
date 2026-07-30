'use client';

import { ArrowLeft, TrashBin } from '@gravity-ui/icons';
import type { Key } from '@heroui/react';
import {
  Button,
  Input,
  Label,
  ListBox,
  Select,
  Spinner,
  Tabs,
  TextField,
} from '@heroui/react';
import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';

import { ButtonIcon } from '@/components/ButtonIcon';
import { toast } from '@/components/Toast';
import { apiFetch } from '@/lib/api';
import { cn, formatDateTimeHumanized } from '@/lib/utils';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { resetTkoVehicleDetail } from '@/redux/tkoVehicles/tkoVehiclesSlice';
import {
  createTkoVehicle,
  deleteTkoVehicle,
  fetchTkoVehicleDetail,
  updateTkoVehicle,
  uploadTkoVehicleAttachment,
} from '@/redux/tkoVehicles/tkoVehiclesThunk';
import type {
  OrganizationListItem,
  OrganizationsListResponse,
} from '@/types/features/organizations';
import type {
  TkoVehicleAttachmentContext,
  TkoVehicleDetail,
  TkoVehicleSelection,
  TkoVehicleWritePayload,
} from '@/types/features/tkoVehicles';
import type { UserListItem, UsersListResponse } from '@/types/features/users';

import { VehicleStatusChip } from '../components/VehicleStatusChip';
import { TKO_VEHICLE_STATUS_CHOICES } from '../constants';
import { emptyToNull, emptyToNumberNull, formatDriverName } from '../utils';
import { AttachmentsTab, type PendingAttachment } from './AttachmentsTab';

const DETAIL_TAB_CLASS = 'min-w-0 flex-1 px-2 text-xs sm:px-3 sm:text-sm';
const DETAIL_PANEL_CLASS =
  'flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto px-4 py-3';
const ORGANIZATIONS_PAGE_SIZE = 100;
const USERS_PAGE_SIZE = 100;

type FormState = {
  license_number: string;
  model: string;
  type: string;
  status: string;
  organization_id: string;
  driver_id: string;
  volume: string;
  compaction_ratio: string;
  fuel_consumption_norm: string;
  planned_write_off: string;
};

const EMPTY_FORM: FormState = {
  license_number: '',
  model: '',
  type: '',
  status: 'active',
  organization_id: '',
  driver_id: '',
  volume: '',
  compaction_ratio: '',
  fuel_consumption_norm: '',
  planned_write_off: '',
};

function detailToForm(detail: TkoVehicleDetail): FormState {
  return {
    license_number: detail.license_number ?? '',
    model: detail.model ?? '',
    type: detail.type ?? '',
    status: detail.status || 'active',
    organization_id: detail.organization ? String(detail.organization.id) : '',
    driver_id: detail.driver ? String(detail.driver.id) : '',
    volume: detail.volume == null ? '' : String(detail.volume),
    compaction_ratio:
      detail.compaction_ratio == null ? '' : String(detail.compaction_ratio),
    fuel_consumption_norm:
      detail.fuel_consumption_norm == null
        ? ''
        : String(detail.fuel_consumption_norm),
    planned_write_off: detail.planned_write_off ?? '',
  };
}

function formToPayload(form: FormState): TkoVehicleWritePayload {
  return {
    license_number: form.license_number.trim(),
    model: form.model.trim(),
    type: form.type.trim(),
    status: form.status,
    organization_id: form.organization_id
      ? Number(form.organization_id)
      : null,
    driver_id: form.driver_id ? Number(form.driver_id) : null,
    volume: emptyToNumberNull(form.volume),
    compaction_ratio: emptyToNumberNull(form.compaction_ratio),
    fuel_consumption_norm: emptyToNumberNull(form.fuel_consumption_norm),
    planned_write_off: emptyToNull(form.planned_write_off),
  };
}

function BackButton({ onBack }: { onBack: () => void }) {
  return (
    <ButtonIcon
      className="-ml-2 mt-0.5 shrink-0"
      label="Вернуться к списку"
      size="sm"
      variant="ghost"
      onPress={onBack}
    >
      <ArrowLeft className="size-5" />
    </ButtonIcon>
  );
}

function FieldInput({
  label,
  value,
  onChange,
  required,
  type = 'text',
  placeholder,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  required?: boolean;
  type?: string;
  placeholder?: string;
}) {
  return (
    <TextField isRequired={required} className="w-full">
      <Label>{label}</Label>
      <Input
        type={type}
        value={value}
        placeholder={placeholder}
        onChange={(event) => onChange(event.target.value)}
      />
    </TextField>
  );
}

type VehicleDetailPanelProps = {
  selection: Exclude<TkoVehicleSelection, null>;
  flushTop?: boolean;
  onBack?: () => void;
  detailPanelToggle?: ReactNode;
  onCreated?: (vehicleId: number) => void;
  onDeleted?: () => void;
};

export function VehicleDetailPanel({
  selection,
  flushTop = false,
  onBack,
  detailPanelToggle,
  onCreated,
  onDeleted,
}: VehicleDetailPanelProps) {
  const dispatch = useAppDispatch();
  const { detail, detailLoading, detailError, saveLoading } = useAppSelector(
    (state) => state.tkoVehicles,
  );
  const accessToken = useAppSelector((state) => state.auth.accessToken);

  const isCreate = selection === 'new';
  const vehicleId = typeof selection === 'number' ? selection : null;

  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const [organizations, setOrganizations] = useState<OrganizationListItem[]>([]);
  const [users, setUsers] = useState<UserListItem[]>([]);
  const [deleting, setDeleting] = useState(false);
  const [saving, setSaving] = useState(false);
  const [pendingVehicleFiles, setPendingVehicleFiles] = useState<PendingAttachment[]>([]);
  const [pendingInternalFiles, setPendingInternalFiles] = useState<PendingAttachment[]>([]);

  useEffect(() => {
    if (vehicleId == null) return;
    void dispatch(fetchTkoVehicleDetail(vehicleId));
  }, [dispatch, vehicleId]);

  useEffect(() => {
    return () => {
      dispatch(resetTkoVehicleDetail());
    };
  }, [dispatch]);

  useEffect(() => {
    if (!isCreate) return;
    setForm(EMPTY_FORM);
    setPendingVehicleFiles([]);
    setPendingInternalFiles([]);
  }, [isCreate]);

  useEffect(() => {
    if (isCreate) return;
    if (detail && vehicleId != null && detail.id === vehicleId) {
      setForm(detailToForm(detail));
    }
  }, [detail, isCreate, vehicleId]);

  useEffect(() => {
    let cancelled = false;

    const load = async () => {
      try {
        const [orgs, usersResponse] = await Promise.all([
          apiFetch<OrganizationsListResponse>(
            `/spa/api/organizations?page=1&page_size=${ORGANIZATIONS_PAGE_SIZE}`,
            {
              method: 'GET',
              credentials: 'include',
              headers: { Authorization: `Bearer ${accessToken}` },
            },
          ),
          apiFetch<UsersListResponse>(
            `/spa/api/users?page=1&page_size=${USERS_PAGE_SIZE}&order_by=lastname&order=ASC`,
            {
              method: 'GET',
              credentials: 'include',
              headers: { Authorization: `Bearer ${accessToken}` },
            },
          ),
        ]);
        if (cancelled) return;
        setOrganizations(orgs.organizations);
        setUsers(usersResponse.users);
      } catch {
        if (!cancelled) {
          setOrganizations([]);
          setUsers([]);
        }
      }
    };

    void load();
    return () => {
      cancelled = true;
    };
  }, [accessToken]);

  const patchForm = useCallback(<K extends keyof FormState>(key: K, value: FormState[K]) => {
    setForm((prev) => ({ ...prev, [key]: value }));
  }, []);

  const driverChoices = useMemo(() => {
    const choices = users.map((user) => ({
      id: String(user.id),
      label: [user.lastname, user.firstname, user.patronymic]
        .filter(Boolean)
        .join(' ')
        .trim() || user.login,
    }));

    if (
      detail?.driver
      && !choices.some((choice) => choice.id === String(detail.driver!.id))
    ) {
      choices.unshift({
        id: String(detail.driver.id),
        label: formatDriverName(detail.driver),
      });
    }

    return choices;
  }, [detail?.driver, users]);

  const handlePendingChange = useCallback(
    (context: TkoVehicleAttachmentContext, files: PendingAttachment[]) => {
      if (context === 'vehicle') {
        setPendingVehicleFiles(files);
        return;
      }
      setPendingInternalFiles(files);
    },
    [],
  );

  const handleSave = useCallback(async () => {
    const payload = formToPayload(form);
    if (!payload.license_number || !payload.model || !payload.type) {
      toast.error('Заполните обязательные поля');
      return;
    }

    setSaving(true);
    try {
      if (isCreate) {
        const created = await dispatch(createTkoVehicle(payload));
        const pending = [
          ...pendingVehicleFiles.map((item) => ({
            file: item.file,
            context: 'vehicle' as const,
          })),
          ...pendingInternalFiles.map((item) => ({
            file: item.file,
            context: 'internal' as const,
          })),
        ];
        for (const item of pending) {
          await dispatch(
            uploadTkoVehicleAttachment(created.id, item.file, item.context),
          );
        }
        toast.success(
          pending.length > 0 ? 'ТС добавлено, файлы загружены' : 'ТС добавлено',
        );
        onCreated?.(created.id);
        return;
      }
      if (vehicleId == null) return;
      await dispatch(updateTkoVehicle(vehicleId, payload));
      toast.success('ТС сохранено');
    } catch {
      // apiFetch toast
    } finally {
      setSaving(false);
    }
  }, [
    dispatch,
    form,
    isCreate,
    onCreated,
    pendingInternalFiles,
    pendingVehicleFiles,
    vehicleId,
  ]);

  const handleDelete = useCallback(async () => {
    if (vehicleId == null || !detail) return;
    if (!window.confirm(`Удалить ТС ${detail.license_number}?`)) return;

    setDeleting(true);
    try {
      await dispatch(deleteTkoVehicle(vehicleId));
      toast.success('ТС удалено');
      onDeleted?.();
    } catch {
      // apiFetch toast
    } finally {
      setDeleting(false);
    }
  }, [detail, dispatch, onDeleted, vehicleId]);

  const detailMatches =
    isCreate || (detail != null && vehicleId != null && detail.id === vehicleId);

  if (!isCreate && !detailMatches && (detailLoading || !detailError)) {
    return (
      <div className="relative flex h-full items-center justify-center p-6">
        {onBack ? (
          <div className="absolute left-4 top-4">
            <BackButton onBack={onBack} />
          </div>
        ) : null}
        <Spinner className="spinner-balanced" color="accent" size="lg" />
      </div>
    );
  }

  if (!isCreate && !detailMatches && detailError) {
    return (
      <div className="flex flex-col items-start gap-3 px-4 py-6">
        {onBack ? <BackButton onBack={onBack} /> : null}
        <p className="text-danger text-sm" role="alert">
          {detailError}
        </p>
      </div>
    );
  }

  const title = isCreate
    ? 'Новое ТС'
    : detail?.license_number ?? 'ТС';
  const subtitle = isCreate
    ? 'Заполните данные транспортного средства'
    : [
      detail?.model,
      detail?.type,
      detail?.created_at
        ? formatDateTimeHumanized(detail.created_at)
        : null,
    ].filter(Boolean).join(' · ');

  const attachmentCount = isCreate
    ? pendingVehicleFiles.length + pendingInternalFiles.length
    : detail
      ? detail.attachments.vehicle.length + detail.attachments.internal.length
      : 0;

  return (
    <Tabs
      className={cn(
        'documents-flow-detail-tabs flex min-h-0 w-full flex-1 flex-col',
        flushTop && 'documents-flow-detail-tabs--flush',
      )}
      defaultSelectedKey="main"
    >
      <div className="sticky top-0 z-10 shrink-0 min-w-0 px-4 pt-4">
        <div className="flex items-start justify-between gap-2 pb-3">
          <div className="flex min-w-0 flex-1 items-start gap-1">
            {onBack ? <BackButton onBack={onBack} /> : null}
            {detailPanelToggle ? (
              <div className="flex shrink-0 pt-0.5">{detailPanelToggle}</div>
            ) : null}
            <div className="ml-2.5 flex min-w-0 flex-1 flex-col gap-0.5">
              <div className="flex min-w-0 flex-wrap items-center gap-2">
                <h1 className="text-foreground truncate text-base font-semibold leading-tight sm:text-lg">
                  {title}
                </h1>
                {!isCreate && detail ? (
                  <VehicleStatusChip
                    status={detail.status}
                    statusLabel={detail.status_label}
                  />
                ) : null}
              </div>
              <p className="text-muted text-xs leading-snug break-words sm:text-sm">
                {subtitle}
              </p>
            </div>
          </div>
          {!isCreate ? (
            <Button
              size="sm"
              variant="danger"
              className="shrink-0 hidden"
              isPending={deleting}
              onPress={() => void handleDelete()}
            >
              <TrashBin className="size-4" />
              Удалить
            </Button>
          ) : null}
        </div>

        <Tabs.ListContainer className="min-w-0 px-0">
          <Tabs.List
            aria-label="Разделы ТС"
            className="w-full overflow-x-auto overflow-y-clip [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          >
            <Tabs.Tab id="main" className={DETAIL_TAB_CLASS}>
              Основное
              <Tabs.Indicator />
            </Tabs.Tab>
            <Tabs.Tab id="attachments" className={DETAIL_TAB_CLASS}>
              {attachmentCount > 0 ? (
                <span>Вложения&nbsp;({attachmentCount})</span>
              ) : (
                'Вложения'
              )}
              <Tabs.Indicator />
            </Tabs.Tab>
          </Tabs.List>
        </Tabs.ListContainer>
      </div>

      <Tabs.Panel id="main" className={DETAIL_PANEL_CLASS}>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <FieldInput
            label="Госномер"
            required
            value={form.license_number}
            onChange={(license_number) =>
              patchForm('license_number', license_number.toUpperCase().replace(/\s+/g, ''))
            }
            placeholder="Например, Е851ВС180"
          />
          <Select
            className="w-full"
            value={form.status}
            onChange={(next: Key | null) =>
              patchForm('status', next ? String(next) : 'active')
            }
            aria-label="Статус"
          >
            <Label>Статус</Label>
            <Select.Trigger>
              <Select.Value />
              <Select.Indicator />
            </Select.Trigger>
            <Select.Popover>
              <ListBox>
                {TKO_VEHICLE_STATUS_CHOICES.map((choice) => (
                  <ListBox.Item
                    key={choice.value}
                    id={choice.value}
                    textValue={choice.label}
                  >
                    {choice.label}
                    <ListBox.ItemIndicator />
                  </ListBox.Item>
                ))}
              </ListBox>
            </Select.Popover>
          </Select>
          <FieldInput
            label="Модель"
            required
            value={form.model}
            onChange={(model) => patchForm('model', model)}
          />
          <FieldInput
            label="Тип"
            required
            value={form.type}
            onChange={(type) => patchForm('type', type)}
          />
        </div>

        <Select
          className="w-full"
          placeholder="— не указан —"
          value={form.organization_id || null}
          onChange={(next: Key | null) =>
            patchForm('organization_id', next ? String(next) : '')
          }
          aria-label="Филиал"
        >
          <Label>Филиал</Label>
          <Select.Trigger>
            <Select.Value />
            <Select.Indicator />
          </Select.Trigger>
          <Select.Popover>
            <ListBox>
              <ListBox.Item id="" textValue="— не указан —">
                — не указан —
                <ListBox.ItemIndicator />
              </ListBox.Item>
              {organizations.map((org) => (
                <ListBox.Item
                  key={org.id}
                  id={String(org.id)}
                  textValue={org.name}
                >
                  {org.name}
                  <ListBox.ItemIndicator />
                </ListBox.Item>
              ))}
            </ListBox>
          </Select.Popover>
        </Select>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <FieldInput
            label="Объём кузова, м³"
            value={form.volume}
            onChange={(volume) => patchForm('volume', volume)}
          />
          <FieldInput
            label="Коэф. уплотнения"
            value={form.compaction_ratio}
            onChange={(compaction_ratio) =>
              patchForm('compaction_ratio', compaction_ratio)
            }
          />
          <FieldInput
            label="Норма расхода топлива л/100км"
            value={form.fuel_consumption_norm}
            onChange={(fuel_consumption_norm) =>
              patchForm('fuel_consumption_norm', fuel_consumption_norm)
            }
          />
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Select
            className="w-full"
            placeholder="— не указан —"
            value={form.driver_id || null}
            onChange={(next: Key | null) =>
              patchForm('driver_id', next ? String(next) : '')
            }
            aria-label="Водитель"
          >
            <Label>Водитель</Label>
            <Select.Trigger>
              <Select.Value />
              <Select.Indicator />
            </Select.Trigger>
            <Select.Popover>
              <ListBox>
                <ListBox.Item id="" textValue="— не указан —">
                  — не указан —
                  <ListBox.ItemIndicator />
                </ListBox.Item>
                {driverChoices.map((choice) => (
                  <ListBox.Item
                    key={choice.id}
                    id={choice.id}
                    textValue={choice.label}
                  >
                    {choice.label}
                    <ListBox.ItemIndicator />
                  </ListBox.Item>
                ))}
              </ListBox>
            </Select.Popover>
          </Select>
          <FieldInput
            label="Плановое списание"
            type="date"
            value={form.planned_write_off}
            onChange={(planned_write_off) =>
              patchForm('planned_write_off', planned_write_off)
            }
          />
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <Button
            variant="primary"
            isPending={saving || saveLoading}
            onPress={() => void handleSave()}
          >
            {isCreate ? 'Добавить' : 'Сохранить'}
          </Button>
        </div>
      </Tabs.Panel>

      {isCreate ? (
        <AttachmentsTab
          pendingVehicleFiles={pendingVehicleFiles}
          pendingInternalFiles={pendingInternalFiles}
          onPendingChange={handlePendingChange}
        />
      ) : detail && vehicleId != null ? (
        <AttachmentsTab
          vehicleId={vehicleId}
          vehicleFiles={detail.attachments.vehicle}
          internalFiles={detail.attachments.internal}
        />
      ) : null}
    </Tabs>
  );
}
