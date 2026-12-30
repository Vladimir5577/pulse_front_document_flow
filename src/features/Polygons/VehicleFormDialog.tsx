'use client';

import { Xmark } from '@gravity-ui/icons';
import type { Key } from '@heroui/react';
import {
  Button,
  Checkbox,
  Chip,
  Input,
  Label,
  ListBox,
  Modal,
  SearchField,
  Select,
  Spinner,
  TextField,
} from '@heroui/react';
import { Sheet } from '@heroui-pro/react';
import { useCallback, useEffect, useId, useMemo, useState } from 'react';

import { toast } from '@/components/Toast';
import { InventoryPickerField } from '@/features/Inventory/components/InventoryPickerField';
import { UserAssignDialog } from '@/features/Users/modals/UserAssignDialog';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { savePolygonVehicle } from '@/redux/polygons/polygonsThunk';
import type {
  PolygonItem,
  PolygonVehicleItem,
  PolygonVehicleStatus,
  PolygonVehicleWritePayload,
  TkoOrganizationItem,
} from '@/types/features/polygons';

import { VEHICLE_STATUS_CHOICES } from './constants';
import { formatDriverName, formatPlateInput, hasLatinLetters } from './utils';

type VehicleFormDialogProps = {
  isOpen: boolean;
  vehicle: PolygonVehicleItem | null;
  polygons: PolygonItem[];
  organizations: TkoOrganizationItem[];
  onOpenChange: (open: boolean) => void;
  onSaved: () => void;
};

type FormState = {
  licenseNumber: string;
  polygonIds: number[];
  status: PolygonVehicleStatus;
  model: string;
  type: string;
  volume: string;
  netWeight: string;
  compactionRatio: string;
  fuelConsumptionNorm: string;
  plannedWriteOff: string;
  organizationId: string;
  organizationLabel: string | null;
  driverId: string;
  driverLabel: string | null;
};

const EMPTY_FORM: FormState = {
  licenseNumber: '',
  polygonIds: [],
  status: 'active',
  model: '',
  type: '',
  volume: '',
  netWeight: '',
  compactionRatio: '',
  fuelConsumptionNorm: '',
  plannedWriteOff: '',
  organizationId: '',
  organizationLabel: null,
  driverId: '',
  driverLabel: null,
};

function parseOptionalNumber(raw: string): { valid: boolean; value: number | null } {
  const normalized = raw.trim().replace(',', '.');
  if (normalized === '') return { valid: true, value: null };
  const num = Number(normalized);
  if (!Number.isFinite(num) || num < 0 || num >= 100_000_000_000) {
    return { valid: false, value: null };
  }
  return { valid: true, value: num };
}

export function VehicleFormDialog({
  isOpen,
  vehicle,
  polygons,
  organizations,
  onOpenChange,
  onSaved,
}: VehicleFormDialogProps) {
  const dispatch = useAppDispatch();
  const formId = useId();
  const { vehicleSaveLoading } = useAppSelector((state) => state.polygons);

  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const [polygonSearch, setPolygonSearch] = useState('');
  const [orgSearch, setOrgSearch] = useState('');
  const [isOrgPickerOpen, setOrgPickerOpen] = useState(false);
  const [isDriverPickerOpen, setDriverPickerOpen] = useState(false);

  const isEdit = vehicle !== null;

  useEffect(() => {
    if (!isOpen) return;
    setPolygonSearch('');
    setOrgSearch('');
    setForm(
      vehicle
        ? {
          licenseNumber: vehicle.license_number,
          polygonIds: [...vehicle.polygon_ids],
          status: (vehicle.status as PolygonVehicleStatus) || 'active',
          model: vehicle.model ?? '',
          type: vehicle.type ?? '',
          volume: vehicle.volume !== null ? String(vehicle.volume) : '',
          netWeight: vehicle.net_weight !== null ? String(vehicle.net_weight) : '',
          compactionRatio:
            vehicle.compaction_ratio !== null ? String(vehicle.compaction_ratio) : '',
          fuelConsumptionNorm:
            vehicle.fuel_consumption_norm !== null ? String(vehicle.fuel_consumption_norm) : '',
          plannedWriteOff: vehicle.planned_write_off ?? '',
          organizationId: vehicle.organization ? String(vehicle.organization.id) : '',
          organizationLabel: vehicle.organization
            ? vehicle.organization.is_active === false
              ? `${vehicle.organization.name} (неактивна)`
              : vehicle.organization.name
            : null,
          driverId: vehicle.driver ? String(vehicle.driver.id) : '',
          driverLabel: vehicle.driver ? formatDriverName(vehicle.driver) : null,
        }
        : EMPTY_FORM,
    );
  }, [isOpen, vehicle]);

  const hasLatin = useMemo(() => hasLatinLetters(form.licenseNumber), [form.licenseNumber]);
  const cleanedPlate = useMemo(
    () => formatPlateInput(form.licenseNumber),
    [form.licenseNumber],
  );

  const volumeParsed = useMemo(() => parseOptionalNumber(form.volume), [form.volume]);
  const netWeightParsed = useMemo(() => parseOptionalNumber(form.netWeight), [form.netWeight]);
  const compactionParsed = useMemo(
    () => parseOptionalNumber(form.compactionRatio),
    [form.compactionRatio],
  );
  const fuelParsed = useMemo(
    () => parseOptionalNumber(form.fuelConsumptionNorm),
    [form.fuelConsumptionNorm],
  );

  const canSubmit =
    cleanedPlate.length > 0 &&
    !hasLatin &&
    volumeParsed.valid &&
    netWeightParsed.valid &&
    compactionParsed.valid &&
    fuelParsed.valid &&
    !vehicleSaveLoading;

  const filteredPolygons = useMemo(() => {
    const q = polygonSearch.trim().toLowerCase();
    if (!q) return polygons;
    return polygons.filter((p) => p.name.toLowerCase().includes(q));
  }, [polygonSearch, polygons]);

  const filteredActiveOrganizations = useMemo(() => {
    const q = orgSearch.trim().toLowerCase();
    return organizations.filter((o) => {
      if (!o.is_active) return false;
      if (!q) return true;
      return o.name.toLowerCase().includes(q) || (o.inn ?? '').toLowerCase().includes(q);
    });
  }, [orgSearch, organizations]);

  const selectedPolygonSet = useMemo(() => new Set(form.polygonIds), [form.polygonIds]);

  const togglePolygon = useCallback((id: number) => {
    setForm((prev) => {
      const exists = prev.polygonIds.includes(id);
      const next = exists
        ? prev.polygonIds.filter((pid) => pid !== id)
        : [...prev.polygonIds, id];
      return { ...prev, polygonIds: next };
    });
  }, []);

  const handleSubmit = useCallback(async () => {
    if (!canSubmit) return;

    const payload: PolygonVehicleWritePayload = {
      license_number: cleanedPlate,
      polygon_ids: form.polygonIds,
      status: form.status,
      model: form.model.trim() || null,
      type: form.type.trim() || null,
      volume: volumeParsed.value,
      net_weight: netWeightParsed.value,
      compaction_ratio: compactionParsed.value,
      fuel_consumption_norm: fuelParsed.value,
      planned_write_off: form.plannedWriteOff || null,
      organization_id: form.organizationId ? Number(form.organizationId) : null,
      driver_id: form.driverId ? Number(form.driverId) : null,
    };

    try {
      await dispatch(savePolygonVehicle(vehicle?.id ?? null, payload));
      toast.success(isEdit ? 'Автомобиль обновлён' : 'Автомобиль добавлен');
      onOpenChange(false);
      onSaved();
    } catch {
      // apiFetch уже показал тост с причиной отказа
    }
  }, [
    canSubmit,
    compactionParsed.value,
    dispatch,
    form.driverId,
    form.model,
    form.organizationId,
    form.plannedWriteOff,
    form.polygonIds,
    form.status,
    form.type,
    fuelParsed.value,
    isEdit,
    cleanedPlate,
    netWeightParsed.value,
    onOpenChange,
    onSaved,
    vehicle,
    volumeParsed.value,
  ]);

  const polygonNameById = useMemo(() => {
    const map = new Map<number, string>();
    for (const p of polygons) map.set(p.id, p.name);
    return map;
  }, [polygons]);

  return (
    <>
      <Sheet
        isDismissable={false}
        isOpen={isOpen}
        placement="right"
        onOpenChange={onOpenChange}
      >
        <Sheet.Backdrop variant="blur">
          <Sheet.Content className="h-full w-screen max-w-none lg:w-[50vw] lg:max-w-[700px]">
            <Sheet.Dialog className="flex h-full min-h-0 flex-col">
              <Sheet.Header className="border-separator shrink-0 border-b px-4 py-4 sm:px-6">
                <div className="flex w-full flex-nowrap items-center gap-2">
                  <Button
                    isIconOnly
                    aria-label="Закрыть"
                    className="shrink-0"
                    isDisabled={vehicleSaveLoading}
                    variant="ghost"
                    onPress={() => onOpenChange(false)}
                  >
                    <Xmark className="size-4" />
                  </Button>
                  <Sheet.Heading className="m-0 w-auto min-w-0 flex-1 truncate text-left text-base leading-snug font-semibold">
                    {isEdit ? `Редактирование ТС · ${vehicle.license_number}` : 'Новый автомобиль'}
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
                  <TextField className="w-full" isInvalid={hasLatin} isRequired>
                    <Label>Госномер</Label>
                    <Input
                      fullWidth
                      placeholder="Например, Т337ЕХ180"
                      value={form.licenseNumber}
                      onChange={(e) =>
                        setForm((prev) => ({ ...prev, licenseNumber: e.target.value }))
                      }
                    />
                    {hasLatin ? (
                      <p className="text-danger mt-1 text-xs" role="alert">
                        В номере есть латинские буквы — переключитесь на кириллицу
                      </p>
                    ) : form.licenseNumber.trim() && cleanedPlate !== form.licenseNumber.trim() ? (
                      <p className="text-muted mt-1 text-xs">
                        Сохранится как: <span className="font-mono font-semibold">{cleanedPlate}</span>
                      </p>
                    ) : null}
                  </TextField>

                  <Select
                    aria-label="Статус"
                    className="w-full"
                    value={form.status}
                    onChange={(next: Key | null) =>
                      setForm((prev) => ({
                        ...prev,
                        status: (next ? String(next) : 'active') as PolygonVehicleStatus,
                      }))
                    }
                  >
                    <Label>Статус</Label>
                    <Select.Trigger>
                      <Select.Value />
                      <Select.Indicator />
                    </Select.Trigger>
                    <Select.Popover>
                      <ListBox>
                        {VEHICLE_STATUS_CHOICES.map((choice) => (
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

                  <div className="border-border bg-default/20 flex flex-col gap-2.5 rounded-xl border p-3 sm:col-span-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <Label>Полигоны ({form.polygonIds.length})</Label>
                      <div className="flex items-center gap-2">
                        <Button
                          size="sm"
                          variant="ghost"
                          onPress={() =>
                            setForm((prev) => ({
                              ...prev,
                              polygonIds: polygons.filter((p) => p.is_active).map((p) => p.id),
                            }))
                          }
                        >
                          Выбрать активные
                        </Button>
                        {form.polygonIds.length > 0 ? (
                          <Button
                            size="sm"
                            variant="ghost"
                            onPress={() => setForm((prev) => ({ ...prev, polygonIds: [] }))}
                          >
                            Очистить
                          </Button>
                        ) : null}
                      </div>
                    </div>

                    <p className="text-muted text-xs">
                      Выберите полигоны, на весовые которых выгружается этот номер. Если не выбрано ни одного, машина попадёт только в общий список (без параметра polygon_id).
                    </p>

                    {form.polygonIds.length > 0 ? (
                      <div className="flex flex-wrap gap-1.5">
                        {form.polygonIds.map((pid) => (
                          <Chip key={pid} color="accent" size="sm" variant="soft">
                            <Chip.Label className="max-w-[240px] truncate">
                              {polygonNameById.get(pid) ?? `#${pid}`}
                            </Chip.Label>
                          </Chip>
                        ))}
                      </div>
                    ) : null}

                    <SearchField
                      aria-label="Поиск полигона"
                      className="w-full"
                      value={polygonSearch}
                      variant="primary"
                      onChange={setPolygonSearch}
                    >
                      <SearchField.Group className="w-full">
                        <SearchField.SearchIcon />
                        <SearchField.Input className="w-full" placeholder="Фильтр по названию полигона" />
                        <SearchField.ClearButton />
                      </SearchField.Group>
                    </SearchField>

                    <div className="app-scrollbar max-h-48 space-y-1.5 overflow-y-auto pe-1">
                      {filteredPolygons.map((p) => (
                        <Checkbox
                          key={p.id}
                          className="w-full cursor-pointer"
                          isSelected={selectedPolygonSet.has(p.id)}
                          onChange={() => togglePolygon(p.id)}
                        >
                          <Checkbox.Content className="flex items-center gap-2">
                            <Checkbox.Control>
                              <Checkbox.Indicator />
                            </Checkbox.Control>
                            <span className="text-foreground text-sm">
                              {p.name}
                              {!p.is_active ? (
                                <span className="text-muted ms-1.5 text-xs">(неактивен)</span>
                              ) : null}
                            </span>
                          </Checkbox.Content>
                        </Checkbox>
                      ))}
                      {filteredPolygons.length === 0 ? (
                        <p className="text-muted py-2 text-center text-xs">Полигоны не найдены</p>
                      ) : null}
                    </div>
                  </div>

                  <TextField className="w-full">
                    <Label>Модель</Label>
                    <Input
                      fullWidth
                      placeholder="Например, КАМАЗ 53605"
                      value={form.model}
                      onChange={(e) => setForm((prev) => ({ ...prev, model: e.target.value }))}
                    />
                  </TextField>

                  <TextField className="w-full">
                    <Label>Тип ТС</Label>
                    <Input
                      fullWidth
                      placeholder="Например, Мусоровоз"
                      value={form.type}
                      onChange={(e) => setForm((prev) => ({ ...prev, type: e.target.value }))}
                    />
                  </TextField>

                  <TextField className="w-full" isInvalid={!volumeParsed.valid}>
                    <Label>Объём, м³</Label>
                    <Input
                      fullWidth
                      inputMode="decimal"
                      placeholder="Необязательно"
                      value={form.volume}
                      onChange={(e) => setForm((prev) => ({ ...prev, volume: e.target.value }))}
                    />
                    {!volumeParsed.valid ? (
                      <p className="text-danger mt-1 text-xs" role="alert">
                        Укажите корректное неотрицательное число
                      </p>
                    ) : null}
                  </TextField>

                  <TextField className="w-full" isInvalid={!netWeightParsed.valid}>
                    <Label>Масса нетто, кг</Label>
                    <Input
                      fullWidth
                      inputMode="decimal"
                      placeholder="Необязательно"
                      value={form.netWeight}
                      onChange={(e) => setForm((prev) => ({ ...prev, netWeight: e.target.value }))}
                    />
                    {!netWeightParsed.valid ? (
                      <p className="text-danger mt-1 text-xs" role="alert">
                        Укажите корректное неотрицательное число
                      </p>
                    ) : null}
                  </TextField>

                  <TextField className="w-full" isInvalid={!compactionParsed.valid}>
                    <Label>Коэфф. уплотнения</Label>
                    <Input
                      fullWidth
                      inputMode="decimal"
                      placeholder="Необязательно"
                      value={form.compactionRatio}
                      onChange={(e) =>
                        setForm((prev) => ({ ...prev, compactionRatio: e.target.value }))
                      }
                    />
                    {!compactionParsed.valid ? (
                      <p className="text-danger mt-1 text-xs" role="alert">
                        Укажите корректное неотрицательное число
                      </p>
                    ) : null}
                  </TextField>

                  <TextField className="w-full" isInvalid={!fuelParsed.valid}>
                    <Label>Норма расхода топлива</Label>
                    <Input
                      fullWidth
                      inputMode="decimal"
                      placeholder="Необязательно"
                      value={form.fuelConsumptionNorm}
                      onChange={(e) =>
                        setForm((prev) => ({ ...prev, fuelConsumptionNorm: e.target.value }))
                      }
                    />
                    {!fuelParsed.valid ? (
                      <p className="text-danger mt-1 text-xs" role="alert">
                        Укажите корректное неотрицательное число
                      </p>
                    ) : null}
                  </TextField>

                  <TextField className="w-full">
                    <Label>Плановое списание</Label>
                    <Input
                      fullWidth
                      type="date"
                      value={form.plannedWriteOff}
                      onChange={(e) =>
                        setForm((prev) => ({ ...prev, plannedWriteOff: e.target.value }))
                      }
                    />
                  </TextField>

                  <InventoryPickerField
                    label="Организация"
                    placeholder="Не выбрана"
                    value={form.organizationLabel}
                    onClear={() =>
                      setForm((prev) => ({
                        ...prev,
                        organizationId: '',
                        organizationLabel: null,
                      }))
                    }
                    onOpen={() => setOrgPickerOpen(true)}
                  />

                  <InventoryPickerField
                    label="Водитель"
                    placeholder="Не назначен"
                    value={form.driverLabel}
                    onClear={() =>
                      setForm((prev) => ({
                        ...prev,
                        driverId: '',
                        driverLabel: null,
                      }))
                    }
                    onOpen={() => setDriverPickerOpen(true)}
                  />
                </form>
              </Sheet.Body>

              <Sheet.Footer className="border-separator flex shrink-0 flex-col gap-3 border-t px-4 py-4 sm:px-6">
                <div className="flex w-full flex-col gap-2 sm:flex-row sm:justify-end">
                  <Button
                    className="w-full sm:w-auto"
                    isDisabled={vehicleSaveLoading}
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
                    {vehicleSaveLoading ? <Spinner color="current" size="sm" /> : null}
                    {isEdit ? 'Сохранить' : 'Добавить'}
                  </Button>
                </div>
              </Sheet.Footer>
            </Sheet.Dialog>
          </Sheet.Content>
        </Sheet.Backdrop>
      </Sheet>

      <Modal.Backdrop
        isOpen={isOrgPickerOpen}
        onOpenChange={(open) => {
          setOrgPickerOpen(open);
          if (!open) setOrgSearch('');
        }}
      >
        <Modal.Container placement="center" className="max-sm:items-stretch max-sm:p-0">
          <Modal.Dialog className="flex h-[75dvh] w-[96vw] max-w-xl flex-col max-sm:h-dvh max-sm:min-h-dvh max-sm:w-screen max-sm:rounded-none">
            <Modal.CloseTrigger />
            <Modal.Header className="shrink-0">
              <Modal.Heading className="pe-8 text-base">Организация автомобиля</Modal.Heading>
            </Modal.Header>

            <Modal.Body className="flex min-h-0 flex-1 flex-col gap-3 overflow-hidden">
              <SearchField
                aria-label="Поиск организации для автомобиля"
                className="w-full shrink-0"
                value={orgSearch}
                variant="primary"
                onChange={setOrgSearch}
              >
                <SearchField.Group className="w-full">
                  <SearchField.SearchIcon />
                  <SearchField.Input className="w-full" placeholder="Поиск по названию или ИНН" />
                  <SearchField.ClearButton />
                </SearchField.Group>
              </SearchField>

              <div className="border-border min-h-0 flex-1 overflow-y-auto rounded-xl border p-1">
                <button
                  type="button"
                  className="hover:bg-default text-muted w-full rounded-md px-3 py-2 text-left text-sm"
                  onClick={() => {
                    setForm((prev) => ({
                      ...prev,
                      organizationId: '',
                      organizationLabel: null,
                    }));
                    setOrgPickerOpen(false);
                    setOrgSearch('');
                  }}
                >
                  Не выбрана
                </button>

                {filteredActiveOrganizations.length === 0 ? (
                  <p className="text-muted px-3 py-4 text-sm">
                    Активные организации не найдены. Добавьте организацию на вкладке «Организации».
                  </p>
                ) : (
                  filteredActiveOrganizations.map((org) => {
                    const isSelected = form.organizationId === String(org.id);
                    return (
                      <button
                        key={org.id}
                        type="button"
                        className={`hover:bg-default flex w-full items-center justify-between gap-2 rounded-md px-3 py-2 text-left text-sm transition-colors ${
                          isSelected ? 'bg-accent/10 font-medium' : ''
                        }`}
                        onClick={() => {
                          setForm((prev) => ({
                            ...prev,
                            organizationId: String(org.id),
                            organizationLabel: org.name,
                          }));
                          setOrgPickerOpen(false);
                          setOrgSearch('');
                        }}
                      >
                        <div className="min-w-0 flex-1">
                          <div className="text-foreground truncate">{org.name}</div>
                          {org.inn ? (
                            <div className="text-muted font-mono text-xs">ИНН {org.inn}</div>
                          ) : null}
                        </div>
                        {org.dsk_org_id !== null ? (
                          <Chip color="accent" size="sm" variant="soft">
                            <Chip.Label>ДСК #{org.dsk_org_id}</Chip.Label>
                          </Chip>
                        ) : null}
                      </button>
                    );
                  })
                )}
              </div>
            </Modal.Body>
          </Modal.Dialog>
        </Modal.Container>
      </Modal.Backdrop>

      <UserAssignDialog
        isOpen={isDriverPickerOpen}
        title="Водитель автомобиля"
        onAssign={async (user) => {
          setForm((prev) => ({
            ...prev,
            driverId: String(user.id),
            driverLabel: formatDriverName({
              id: user.id,
              lastname: user.lastname ?? null,
              firstname: user.firstname ?? null,
              patronymic: user.patronymic ?? null,
            }),
          }));
        }}
        onOpenChange={setDriverPickerOpen}
      />
    </>
  );
}
