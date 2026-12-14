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
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { savePolygon } from '@/redux/polygons/polygonsThunk';
import type { PolygonItem, PolygonWritePayload } from '@/types/features/polygons';

type PolygonFormDialogProps = {
  isOpen: boolean;
  polygon: PolygonItem | null;
  onOpenChange: (open: boolean) => void;
  onSaved: () => void;
};

type FormState = {
  name: string;
  gpsLat: string;
  gpsLng: string;
  contactName: string;
  contactPhone: string;
  isActive: boolean;
};

const EMPTY_FORM: FormState = {
  name: '',
  gpsLat: '',
  gpsLng: '',
  contactName: '',
  contactPhone: '',
  isActive: true,
};

function parseCoord(
  raw: string,
  min: number,
  max: number,
): { empty: boolean; valid: boolean; value: number | null } {
  const normalized = raw.trim().replace(',', '.');
  if (normalized === '') {
    return { empty: true, valid: true, value: null };
  }
  if (!/^[+-]?\d+(?:\.\d+)?$/.test(normalized)) {
    return { empty: false, valid: false, value: null };
  }
  const num = Number(normalized);
  if (!Number.isFinite(num) || num < min || num > max) {
    return { empty: false, valid: false, value: null };
  }
  return { empty: false, valid: true, value: num };
}

export function PolygonFormDialog({
  isOpen,
  polygon,
  onOpenChange,
  onSaved,
}: PolygonFormDialogProps) {
  const dispatch = useAppDispatch();
  const formId = useId();
  const { polygonSaveLoading } = useAppSelector((state) => state.polygons);

  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const isEdit = polygon !== null;

  useEffect(() => {
    if (!isOpen) return;
    setForm(
      polygon
        ? {
          name: polygon.name,
          gpsLat: polygon.gps_lat !== null ? String(polygon.gps_lat) : '',
          gpsLng: polygon.gps_lng !== null ? String(polygon.gps_lng) : '',
          contactName: polygon.contact_name ?? '',
          contactPhone: polygon.contact_phone ?? '',
          isActive: polygon.is_active,
        }
        : EMPTY_FORM,
    );
  }, [isOpen, polygon]);

  const trimmedName = form.name.trim();
  const latParsed = useMemo(() => parseCoord(form.gpsLat, -90, 90), [form.gpsLat]);
  const lngParsed = useMemo(() => parseCoord(form.gpsLng, -180, 180), [form.gpsLng]);
  const coordsPairMismatch = latParsed.empty !== lngParsed.empty;

  const latError = !latParsed.valid
    ? 'Широта должна быть числом от -90 до 90'
    : coordsPairMismatch && latParsed.empty
      ? 'Укажите широту вместе с долготой'
      : null;

  const lngError = !lngParsed.valid
    ? 'Долгота должна быть числом от -180 до 180'
    : coordsPairMismatch && lngParsed.empty
      ? 'Укажите долготу вместе с широтой'
      : null;

  const canSubmit =
    trimmedName.length > 0 &&
    latParsed.valid &&
    lngParsed.valid &&
    !coordsPairMismatch &&
    !polygonSaveLoading;

  const handleSubmit = useCallback(async () => {
    if (!canSubmit) return;

    const payload: PolygonWritePayload = {
      name: trimmedName,
      gps_lat: latParsed.value,
      gps_lng: lngParsed.value,
      contact_name: form.contactName.trim() || null,
      contact_phone: form.contactPhone.trim() || null,
      is_active: form.isActive,
    };

    try {
      await dispatch(savePolygon(polygon?.id ?? null, payload));
      toast.success(isEdit ? 'Полигон обновлён' : 'Полигон добавлен');
      onOpenChange(false);
      onSaved();
    } catch {
      // apiFetch уже показал тост с причиной отказа
    }
  }, [
    canSubmit,
    dispatch,
    form.contactName,
    form.contactPhone,
    form.isActive,
    isEdit,
    latParsed.value,
    lngParsed.value,
    onOpenChange,
    onSaved,
    polygon,
    trimmedName,
  ]);

  return (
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
                  isDisabled={polygonSaveLoading}
                  variant="ghost"
                  onPress={() => onOpenChange(false)}
                >
                  <Xmark className="size-4" />
                </Button>
                <Sheet.Heading className="m-0 w-auto min-w-0 flex-1 truncate text-left text-base leading-snug font-semibold">
                  {isEdit ? `Редактирование полигона · ${polygon.name}` : 'Новый полигон'}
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
                    placeholder="Например, Полигон №1"
                    value={form.name}
                    onChange={(e) => setForm((prev) => ({ ...prev, name: e.target.value }))}
                  />
                </TextField>

                <TextField className="w-full" isInvalid={Boolean(latError)}>
                  <Label>GPS широта (lat)</Label>
                  <Input
                    fullWidth
                    inputMode="decimal"
                    placeholder="55.751244"
                    value={form.gpsLat}
                    onChange={(e) => setForm((prev) => ({ ...prev, gpsLat: e.target.value }))}
                  />
                  {latError ? (
                    <p className="text-danger mt-1 text-xs" role="alert">
                      {latError}
                    </p>
                  ) : null}
                </TextField>

                <TextField className="w-full" isInvalid={Boolean(lngError)}>
                  <Label>GPS долгота (lng)</Label>
                  <Input
                    fullWidth
                    inputMode="decimal"
                    placeholder="37.618423"
                    value={form.gpsLng}
                    onChange={(e) => setForm((prev) => ({ ...prev, gpsLng: e.target.value }))}
                  />
                  {lngError ? (
                    <p className="text-danger mt-1 text-xs" role="alert">
                      {lngError}
                    </p>
                  ) : null}
                </TextField>

                <TextField className="w-full sm:col-span-2">
                  <Label>Контакт</Label>
                  <Input
                    fullWidth
                    maxLength={255}
                    placeholder="ФИО ответственного"
                    value={form.contactName}
                    onChange={(e) => setForm((prev) => ({ ...prev, contactName: e.target.value }))}
                  />
                </TextField>

                <TextField className="w-full sm:col-span-2">
                  <Label>Телефон</Label>
                  <Input
                    fullWidth
                    maxLength={64}
                    placeholder="+7 (999) 000-00-00"
                    value={form.contactPhone}
                    onChange={(e) => setForm((prev) => ({ ...prev, contactPhone: e.target.value }))}
                  />
                </TextField>

                <div className="border-border bg-default/20 flex items-center justify-between rounded-xl border px-3.5 py-3 sm:col-span-2">
                  <div className="flex flex-col gap-0.5">
                    <span className="text-foreground text-sm font-medium">Активен</span>
                    <span className="text-muted text-xs">
                      Активные полигоны отображаются в отчётности и заполнении ТКО.
                    </span>
                  </div>
                  <Switch
                    aria-label="Активен"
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
                  isDisabled={polygonSaveLoading}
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
                  {polygonSaveLoading ? <Spinner color="current" size="sm" /> : null}
                  {isEdit ? 'Сохранить' : 'Добавить'}
                </Button>
              </div>
            </Sheet.Footer>
          </Sheet.Dialog>
        </Sheet.Content>
      </Sheet.Backdrop>
    </Sheet>
  );
}
