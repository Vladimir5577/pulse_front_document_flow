'use client';

import type { Key } from '@heroui/react';
import {
  Button,
  Input,
  Label,
  ListBox,
  Modal,
  Select,
  Spinner,
  Switch,
  TextField,
} from '@heroui/react';
import { useEffect, useId, useMemo, useState } from 'react';

import { toast } from '@/components/Toast';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { saveWeighingDictionaryItem } from '@/redux/weighing/weighingThunk';
import type {
  WeighingDictionaryDefinition,
  WeighingDictionaryPayload,
  WeighingDictionaryRecord,
} from '@/types/features/weighing';

type FormValue = string | boolean;
type FormState = Record<string, FormValue>;

interface DictionaryFormDialogProps {
  definition: WeighingDictionaryDefinition;
  record: WeighingDictionaryRecord | null;
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  /** Вызывается после успешного сохранения: родитель перезагружает список. */
  onSaved?: () => void;
}

function initialState(
  definition: WeighingDictionaryDefinition,
  record: WeighingDictionaryRecord | null,
): FormState {
  const state: FormState = {};

  for (const field of definition.fields) {
    const recordValue = record?.[field.key];

    if (field.type === 'boolean') {
      state[field.key] = Boolean(recordValue);
      continue;
    }

    if (field.type === 'select') {
      state[field.key] = String(
        recordValue ?? field.options?.[0]?.value ?? '',
      );
      continue;
    }

    state[field.key] =
      recordValue === undefined || recordValue === null ? '' : String(recordValue);
  }

  return state;
}

export function DictionaryFormDialog({
  definition,
  record,
  isOpen,
  onOpenChange,
  onSaved,
}: DictionaryFormDialogProps) {
  const dispatch = useAppDispatch();
  const formId = useId();
  const { saving } = useAppSelector((state) => state.weighing.dictionaries);
  const [form, setForm] = useState<FormState>(() => initialState(definition, record));

  useEffect(() => {
    if (isOpen) {
      setForm(initialState(definition, record));
    }
  }, [definition, record, isOpen]);

  const isEdit = record !== null;

  const validationError = useMemo(() => {
    for (const field of definition.fields) {
      const value = form[field.key];

      if (field.required && field.type !== 'boolean') {
        if (typeof value !== 'string' || value.trim() === '') {
          return `Заполните поле «${field.label}»`;
        }
      }

      if (field.type === 'number' && typeof value === 'string' && value.trim() !== '') {
        const parsed = Number(value.replace(',', '.'));
        if (!Number.isFinite(parsed)) {
          return `Поле «${field.label}» должно быть числом`;
        }
      }
    }

    return null;
  }, [definition, form]);

  const handleSubmit = async () => {
    if (validationError) {
      toast.error(validationError);
      return;
    }

    const payload: WeighingDictionaryPayload = {};

    for (const field of definition.fields) {
      const value = form[field.key];

      if (field.type === 'boolean') {
        payload[field.key] = Boolean(value);
      } else if (field.type === 'number') {
        const text = String(value ?? '').replace(',', '.').trim();
        payload[field.key] = text === '' ? null : Number(text);
      } else {
        payload[field.key] = String(value ?? '').trim();
      }
    }

    try {
      await dispatch(
        saveWeighingDictionaryItem({
          code: definition.code,
          id: record?.id,
          payload,
        }),
      ).unwrap();

      toast.success(isEdit ? 'Запись сохранена' : 'Запись добавлена');
      onOpenChange(false);
      onSaved?.();
    } catch (error) {
      toast.error(
        typeof error === 'string' ? error : 'Не удалось сохранить запись',
      );
    }
  };

  return (
    <Modal isOpen={isOpen} onOpenChange={onOpenChange}>
      <Modal.Backdrop>
        <Modal.Container>
          <Modal.Dialog className="sm:max-w-[560px]">
            <Modal.CloseTrigger />
            <Modal.Header>
              <Modal.Heading>
                {isEdit ? `Изменить: ${definition.singular}` : `Новый ${definition.singular}`}
              </Modal.Heading>
            </Modal.Header>

            <Modal.Body>
              <form
                className="grid gap-4 sm:grid-cols-2"
                id={formId}
                onSubmit={(event) => {
                  event.preventDefault();
                  void handleSubmit();
                }}
              >
                {definition.fields.map((field) => {
                  if (field.type === 'boolean') {
                    return (
                      <div
                        key={field.key}
                        className="flex items-center justify-between gap-3 rounded-lg border border-separator px-3 py-2.5 sm:col-span-2"
                      >
                        <div className="space-y-0.5">
                          <p className="text-sm font-medium">{field.label}</p>
                          {field.hint ? (
                            <p className="text-muted text-xs">{field.hint}</p>
                          ) : null}
                        </div>
                        <Switch
                          isSelected={Boolean(form[field.key])}
                          onChange={(value) =>
                            setForm((prev) => ({ ...prev, [field.key]: value }))
                          }
                        >
                          <Switch.Control>
                            <Switch.Thumb />
                          </Switch.Control>
                          <Switch.Content className="sr-only">{field.label}</Switch.Content>
                        </Switch>
                      </div>
                    );
                  }

                  if (field.type === 'select') {
                    return (
                      <Select
                        key={field.key}
                        aria-label={field.label}
                        className="w-full"
                        isRequired={field.required}
                        value={String(form[field.key] ?? '')}
                        onChange={(next: Key | null) =>
                          setForm((prev) => ({
                            ...prev,
                            [field.key]: next ? String(next) : '',
                          }))
                        }
                      >
                        <Label>{field.label}</Label>
                        <Select.Trigger>
                          <Select.Value />
                          <Select.Indicator />
                        </Select.Trigger>
                        <Select.Popover>
                          <ListBox>
                            {(field.options ?? []).map((option) => (
                              <ListBox.Item
                                key={option.value}
                                id={option.value}
                                textValue={option.label}
                              >
                                {option.label}
                                <ListBox.ItemIndicator />
                              </ListBox.Item>
                            ))}
                          </ListBox>
                        </Select.Popover>
                      </Select>
                    );
                  }

                  const inputType =
                    field.type === 'password'
                      ? 'password'
                      : field.type === 'number'
                        ? 'number'
                        : field.type === 'date'
                          ? 'date'
                          : field.type === 'datetime'
                            ? 'datetime-local'
                            : 'text';

                  return (
                    <TextField
                      key={field.key}
                      className={field.formOnly ? 'w-full sm:col-span-2' : 'w-full'}
                      isRequired={field.required}
                    >
                      <Label>{field.label}</Label>
                      <Input
                        fullWidth
                        inputMode={field.type === 'number' ? 'decimal' : undefined}
                        placeholder={field.label}
                        step={field.type === 'number' ? 'any' : undefined}
                        type={inputType}
                        value={String(form[field.key] ?? '')}
                        onChange={(event) =>
                          setForm((prev) => ({
                            ...prev,
                            [field.key]: event.target.value,
                          }))
                        }
                      />
                      {field.hint ? (
                        <p className="text-muted mt-1 text-xs">{field.hint}</p>
                      ) : null}
                    </TextField>
                  );
                })}
              </form>
            </Modal.Body>

            <Modal.Footer>
              <Button
                isDisabled={saving}
                variant="tertiary"
                onPress={() => onOpenChange(false)}
              >
                Отмена
              </Button>
              <Button isDisabled={saving} variant="primary" onPress={() => void handleSubmit()}>
                {saving ? <Spinner color="current" size="sm" /> : null}
                {isEdit ? 'Сохранить' : 'Добавить'}
              </Button>
            </Modal.Footer>
          </Modal.Dialog>
        </Modal.Container>
      </Modal.Backdrop>
    </Modal>
  );
}
