'use client';

import { Xmark } from '@gravity-ui/icons';
import {
  Button,
  Input,
  Label,
  Spinner,
  Switch,
  TextField,
} from '@heroui/react';
import { Sheet } from '@heroui-pro/react';
import { useCallback, useEffect, useId, useMemo, useState } from 'react';

import { toast } from '@/components/Toast';
import { InventoryPickerField } from '@/features/Inventory/components/InventoryPickerField';
import { OrganizationAssignDialog } from '@/features/Organizations/modals/OrganizationAssignDialog';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { savePolygonOrganization } from '@/redux/polygons/polygonsThunk';
import type {
  TkoOrganizationItem,
  TkoOrganizationWritePayload,
} from '@/types/features/polygons';

type OrganizationFormDialogProps = {
  isOpen: boolean;
  organization: TkoOrganizationItem | null;
  onOpenChange: (open: boolean) => void;
  onSaved: () => void;
};

type FormState = {
  name: string;
  inn: string;
  phone: string;
  dskOrgId: string;
  dskOrgLabel: string | null;
  isActive: boolean;
};

const EMPTY_FORM: FormState = {
  name: '',
  inn: '',
  phone: '',
  dskOrgId: '',
  dskOrgLabel: null,
  isActive: true,
};

function parseInn(raw: string): { valid: boolean; value: string | null } {
  const trimmed = raw.trim();
  if (trimmed === '') return { valid: true, value: null };
  if (/^\d{10}$|^\d{12}$/.test(trimmed)) {
    return { valid: true, value: trimmed };
  }
  return { valid: false, value: null };
}

export function OrganizationFormDialog({
  isOpen,
  organization,
  onOpenChange,
  onSaved,
}: OrganizationFormDialogProps) {
  const dispatch = useAppDispatch();
  const formId = useId();
  const { organizationSaveLoading } = useAppSelector((state) => state.polygons);

  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const [isDskPickerOpen, setDskPickerOpen] = useState(false);

  const isEdit = organization !== null;

  useEffect(() => {
    if (!isOpen) return;
    setForm(
      organization
        ? {
          name: organization.name,
          inn: organization.inn ?? '',
          phone: organization.phone ?? '',
          dskOrgId: organization.dsk_org_id !== null ? String(organization.dsk_org_id) : '',
          dskOrgLabel:
            organization.dsk_org_id !== null ? `ДСК #${organization.dsk_org_id}` : null,
          isActive: organization.is_active,
        }
        : EMPTY_FORM,
    );
  }, [isOpen, organization]);

  const trimmedName = form.name.trim();
  const innParsed = useMemo(() => parseInn(form.inn), [form.inn]);
  const innError = !innParsed.valid ? 'ИНН должен содержать 10 или 12 цифр' : null;

  const canSubmit = trimmedName.length > 0 && innParsed.valid && !organizationSaveLoading;

  const handleSubmit = useCallback(async () => {
    if (!canSubmit) return;

    const payload: TkoOrganizationWritePayload = {
      name: trimmedName,
      dsk_org_id: form.dskOrgId ? Number(form.dskOrgId) : null,
      inn: innParsed.value,
      phone: form.phone.trim() || null,
      is_active: form.isActive,
    };

    try {
      await dispatch(savePolygonOrganization(organization?.id ?? null, payload));
      toast.success(isEdit ? 'Организация обновлена' : 'Организация добавлена');
      onOpenChange(false);
      onSaved();
    } catch {
      // apiFetch уже показал тост с причиной отказа
    }
  }, [
    canSubmit,
    dispatch,
    form.dskOrgId,
    form.isActive,
    form.phone,
    innParsed.value,
    isEdit,
    onOpenChange,
    onSaved,
    organization,
    trimmedName,
  ]);

  return (
    <>
      <Sheet
        isDismissable={false}
        isOpen={isOpen}
        placement="right"
        onOpenChange={onOpenChange}
      >
        <Sheet.Backdrop variant="blur">
          <Sheet.Content className="h-full w-screen max-w-none lg:w-[44vw] lg:max-w-[560px]">
            <Sheet.Dialog className="flex h-full min-h-0 flex-col">
              <Sheet.Header className="border-separator shrink-0 border-b px-4 py-4 sm:px-6">
                <div className="flex w-full flex-nowrap items-center gap-2">
                  <Button
                    isIconOnly
                    aria-label="Закрыть"
                    className="shrink-0"
                    isDisabled={organizationSaveLoading}
                    variant="ghost"
                    onPress={() => onOpenChange(false)}
                  >
                    <Xmark className="size-4" />
                  </Button>
                  <Sheet.Heading className="m-0 w-auto min-w-0 flex-1 truncate text-left text-base leading-snug font-semibold">
                    {isEdit
                      ? `Редактирование организации · ${organization.name}`
                      : 'Новая организация'}
                  </Sheet.Heading>
                </div>
              </Sheet.Header>

              <Sheet.Body className="min-h-0 flex-1 overflow-y-auto px-4 py-4 sm:px-6">
                <form
                  id={formId}
                  className="grid gap-4 sm:grid-cols-2"
                  onSubmit={(event) => {
                    event.preventDefault();
                    void handleSubmit();
                  }}
                >
                  <TextField className="w-full sm:col-span-2" isRequired>
                    <Label>Название</Label>
                    <Input
                      fullWidth
                      maxLength={255}
                      placeholder="Например, ООО «Вектор» или Донецкий филиал"
                      value={form.name}
                      onChange={(e) => setForm((prev) => ({ ...prev, name: e.target.value }))}
                    />
                  </TextField>

                  <TextField className="w-full" isInvalid={Boolean(innError)}>
                    <Label>ИНН</Label>
                    <Input
                      fullWidth
                      inputMode="numeric"
                      maxLength={12}
                      placeholder="10 или 12 цифр"
                      value={form.inn}
                      onChange={(e) => setForm((prev) => ({ ...prev, inn: e.target.value }))}
                    />
                    {innError ? (
                      <p className="text-danger mt-1 text-xs" role="alert">
                        {innError}
                      </p>
                    ) : null}
                  </TextField>

                  <TextField className="w-full">
                    <Label>Телефон</Label>
                    <Input
                      fullWidth
                      maxLength={100}
                      placeholder="+7 (999) 000-00-00"
                      value={form.phone}
                      onChange={(e) => setForm((prev) => ({ ...prev, phone: e.target.value }))}
                    />
                  </TextField>

                  <div className="sm:col-span-2">
                    <InventoryPickerField
                      label="Привязка к организации ДСК (опционально)"
                      placeholder="Сторонняя (без привязки к ДСК)"
                      value={form.dskOrgLabel}
                      onClear={() =>
                        setForm((prev) => ({
                          ...prev,
                          dskOrgId: '',
                          dskOrgLabel: null,
                        }))
                      }
                      onOpen={() => setDskPickerOpen(true)}
                    />
                    <p className="text-muted mt-1 text-xs">
                      Можно привязать только организацию верхнего уровня из справочника ДСК.
                    </p>
                  </div>

                  <div className="border-border bg-default/20 flex items-center justify-between rounded-xl border px-3.5 py-3 sm:col-span-2">
                    <div className="flex flex-col gap-0.5">
                      <span className="text-foreground text-sm font-medium">Активна</span>
                      <span className="text-muted text-xs">
                        Неактивные организации скрыты из выбора для новых автомобилей.
                      </span>
                    </div>
                    <Switch
                      aria-label="Активна"
                      isSelected={form.isActive}
                      onChange={(isSelected) =>
                        setForm((prev) => ({ ...prev, isActive: isSelected }))
                      }
                    >
                      <Switch.Content>
                        <Switch.Control>
                          <Switch.Thumb />
                        </Switch.Control>
                      </Switch.Content>
                    </Switch>
                  </div>
                </form>
              </Sheet.Body>

              <Sheet.Footer className="border-separator flex shrink-0 flex-col gap-3 border-t px-4 py-4 sm:px-6">
                <div className="flex w-full flex-col gap-2 sm:flex-row sm:justify-end">
                  <Button
                    className="w-full sm:w-auto"
                    isDisabled={organizationSaveLoading}
                    type="button"
                    variant="tertiary"
                    onPress={() => onOpenChange(false)}
                  >
                    Отмена
                  </Button>
                  <Button
                    className="w-full sm:w-auto"
                    isDisabled={!canSubmit}
                    type="button"
                    variant="primary"
                    onPress={() => void handleSubmit()}
                  >
                    {organizationSaveLoading ? <Spinner color="current" size="sm" /> : null}
                    {isEdit ? 'Сохранить' : 'Добавить'}
                  </Button>
                </div>
              </Sheet.Footer>
            </Sheet.Dialog>
          </Sheet.Content>
        </Sheet.Backdrop>
      </Sheet>

      <OrganizationAssignDialog
        allowEmpty
        description="Выберите организацию верхнего уровня из справочника ДСК."
        isOpen={isDskPickerOpen}
        title="Привязка к организации ДСК"
        onAssign={(org) => {
          setForm((prev) => ({
            ...prev,
            dskOrgId: org ? String(org.id) : '',
            dskOrgLabel: org ? `${org.name} (ДСК #${org.id})` : null,
            name: org && prev.name.trim() === '' ? org.name : prev.name,
          }));
        }}
        onOpenChange={setDskPickerOpen}
      />
    </>
  );
}
