'use client';

import { Button, Input, Label, Modal, Spinner, Switch, TextField } from '@heroui/react';
import { useEffect, useId, useState } from 'react';

import { toast } from '@/components/Toast';
import {
  createAnalyticsAdminMetric,
  updateAnalyticsAdminMetric,
} from '@/redux/analyticsSettings/analyticsSettingsThunk';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import type {
  AnalyticsAdminMetricItem,
  AnalyticsAdminMetricPayload,
  AnalyticsAdminMetricsMeta,
} from '@/types/features/analyticsSettings';

import { OptionSelect } from '../components/OptionSelect';

const EMPTY_INPUT_TYPE = '__none__';

interface MetricFormModalProps {
  isOpen: boolean;
  metric: AnalyticsAdminMetricItem | null;
  meta: AnalyticsAdminMetricsMeta;
  onOpenChange: (open: boolean) => void;
}

interface MetricFormState {
  businessKey: string;
  name: string;
  type: string;
  unit: string;
  aggregationType: string;
  inputType: string;
  category: string;
  isActive: boolean;
}

function makeInitialState(metric: AnalyticsAdminMetricItem | null): MetricFormState {
  if (!metric) {
    return {
      businessKey: '',
      name: '',
      type: 'number',
      unit: '',
      aggregationType: 'sum',
      inputType: '',
      category: '',
      isActive: true,
    };
  }

  return {
    businessKey: metric.businessKey,
    name: metric.name,
    type: metric.type,
    unit: metric.unit,
    aggregationType: metric.aggregationType,
    inputType: metric.inputType ?? '',
    category: metric.category ?? '',
    isActive: metric.isActive,
  };
}

export function MetricFormModal({ isOpen, metric, meta, onOpenChange }: MetricFormModalProps) {
  const dispatch = useAppDispatch();
  const formId = useId();
  const saving = useAppSelector((state) => state.analyticsSettings.metricSaving);
  const [form, setForm] = useState<MetricFormState>(() => makeInitialState(metric));

  const isEdit = metric !== null;

  useEffect(() => {
    if (isOpen) {
      setForm(makeInitialState(metric));
    }
  }, [isOpen, metric]);

  const canSubmit =
    form.businessKey.trim().length > 0 &&
    form.name.trim().length > 0 &&
    form.type.trim().length > 0 &&
    form.unit.trim().length > 0 &&
    form.aggregationType.trim().length > 0 &&
    form.category.trim().length > 0 &&
    !saving;

  const handleSubmit = async () => {
    if (!canSubmit) return;

    const payload: AnalyticsAdminMetricPayload = {
      businessKey: form.businessKey.trim(),
      name: form.name.trim(),
      type: form.type,
      unit: form.unit.trim(),
      aggregationType: form.aggregationType,
      inputType: form.inputType || null,
      category: form.category,
      isActive: form.isActive,
    };

    try {
      if (isEdit) {
        await dispatch(updateAnalyticsAdminMetric(metric.id, payload));
        toast.success('Метрика обновлена');
      } else {
        await dispatch(createAnalyticsAdminMetric(payload));
        toast.success('Метрика создана');
      }
      onOpenChange(false);
    } catch {
      // Тост ошибки показан в apiFetch
    }
  };

  const typeOptions = meta.types.map((opt) => ({
    value: opt.value,
    label: `${opt.label} (${opt.value})`,
  }));

  return (
    <Modal.Backdrop isOpen={isOpen} onOpenChange={onOpenChange}>
      <Modal.Container placement="center" size="lg">
        <Modal.Dialog className="max-w-2xl">
          <Modal.CloseTrigger />
          <Modal.Header>
            <Modal.Heading>{isEdit ? 'Редактирование метрики' : 'Новая метрика'}</Modal.Heading>
          </Modal.Header>
          <Modal.Body>
            <form
              id={formId}
              noValidate
              className="grid grid-cols-1 gap-4 sm:grid-cols-2"
              onSubmit={(event) => {
                event.preventDefault();
                void handleSubmit();
              }}
            >
              <TextField className="w-full" isRequired>
                <Label>Бизнес-ключ</Label>
                <Input
                  fullWidth
                  maxLength={128}
                  placeholder="fuel_consumption"
                  value={form.businessKey}
                  onChange={(e) => setForm((prev) => ({ ...prev, businessKey: e.target.value }))}
                />
                <p className="text-muted mt-1 text-xs">
                  Стабильный идентификатор на латинице (например, fuel_consumption)
                </p>
              </TextField>

              <TextField className="w-full" isRequired>
                <Label>Название</Label>
                <Input
                  fullWidth
                  maxLength={255}
                  placeholder="Расход топлива"
                  value={form.name}
                  onChange={(e) => setForm((prev) => ({ ...prev, name: e.target.value }))}
                />
              </TextField>

              <OptionSelect
                isRequired
                label="Тип значения"
                options={typeOptions}
                placeholder="Выберите тип"
                value={form.type}
                onChange={(val) => setForm((prev) => ({ ...prev, type: val }))}
              />

              <TextField className="w-full" isRequired>
                <Label>Единица измерения</Label>
                <Input
                  fullWidth
                  maxLength={32}
                  placeholder="л, км, руб., шт., %"
                  value={form.unit}
                  onChange={(e) => setForm((prev) => ({ ...prev, unit: e.target.value }))}
                />
              </TextField>

              <OptionSelect
                isRequired
                label="Тип агрегации"
                options={meta.aggregationTypes}
                placeholder="Выберите агрегацию"
                value={form.aggregationType}
                onChange={(val) => setForm((prev) => ({ ...prev, aggregationType: val }))}
              />

              <OptionSelect
                emptyOption={{ value: EMPTY_INPUT_TYPE, label: 'Не указан' }}
                label="Тип поля ввода"
                options={meta.inputTypes}
                value={form.inputType}
                onChange={(val) => setForm((prev) => ({ ...prev, inputType: val }))}
              />

              <OptionSelect
                className="w-full sm:col-span-2"
                isRequired
                label="Категория"
                options={meta.categories}
                placeholder="Выберите категорию"
                value={form.category}
                onChange={(val) => setForm((prev) => ({ ...prev, category: val }))}
              />

              <div className="border-border bg-default/20 flex items-center justify-between rounded-xl border px-3.5 py-3 sm:col-span-2">
                <div className="flex flex-col gap-0.5">
                  <span className="text-foreground text-sm font-medium">Активна</span>
                  <span className="text-muted text-xs">
                    Отображает статус активности метрики в справочнике
                  </span>
                </div>
                <Switch
                  aria-label="Активна"
                  isSelected={form.isActive}
                  onChange={(isSelected) => setForm((prev) => ({ ...prev, isActive: isSelected }))}
                >
                  <Switch.Content>
                    <Switch.Control>
                      <Switch.Thumb />
                    </Switch.Control>
                  </Switch.Content>
                </Switch>
              </div>
            </form>
          </Modal.Body>
          <Modal.Footer>
            <Button
              isDisabled={saving}
              type="button"
              variant="tertiary"
              onPress={() => onOpenChange(false)}
            >
              Отмена
            </Button>
            <Button
              form={formId}
              isDisabled={!canSubmit}
              type="submit"
              variant="primary"
            >
              {saving ? <Spinner color="current" size="sm" /> : null}
              {isEdit ? 'Сохранить' : 'Создать'}
            </Button>
          </Modal.Footer>
        </Modal.Dialog>
      </Modal.Container>
    </Modal.Backdrop>
  );
}
