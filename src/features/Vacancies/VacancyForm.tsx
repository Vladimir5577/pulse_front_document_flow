'use client';

import { Button, Checkbox, Input, Label, ListBox, Select, TextArea, TextField } from '@heroui/react';
import { Widget } from '@heroui-pro/react';
import { Plus, Xmark } from '@gravity-ui/icons';
import { useCallback, useMemo, useState } from 'react';

import {
  VACANCY_BODY_BLOCK_TYPES,
  VACANCY_CITY_CHOICES,
  VACANCY_EMPLOYMENT_TYPE_CHOICES,
  VACANCY_EXPERIENCE_CHOICES,
  VACANCY_SCHEDULE_CHOICES,
} from '@/features/Vacancies/constants';
import type { VacancyBodyBlockPayload, VacancyDetail, VacancyPayload } from '@/types/features/vacancies';

type BodyBlockState = Record<string, string[]>;

const EMPTY_BODY_BLOCKS: BodyBlockState = {
  requirements: [],
  duties: [],
  conditions: [],
};

function buildBodyBlocksFromDetail(detail: VacancyDetail | null): BodyBlockState {
  if (!detail) {
    return { ...EMPTY_BODY_BLOCKS };
  }

  const nextState: BodyBlockState = { ...EMPTY_BODY_BLOCKS };
  for (const block of detail.bodyBlocks) {
    nextState[block.type.value] = [...block.items];
  }
  return nextState;
}

function buildPayloadFromForm(
  title: string,
  salary: string,
  city: string,
  employmentType: string,
  schedule: string,
  experience: string,
  contactPhone: string,
  contactEmail: string,
  sortOrder: string,
  isPublished: boolean,
  shortDescription: string,
  bodyBlocks: BodyBlockState,
): VacancyPayload {
  const bodyBlocksPayload: VacancyBodyBlockPayload[] = VACANCY_BODY_BLOCK_TYPES
    .map((blockType) => ({
      type: blockType.value,
      items: (bodyBlocks[blockType.value] ?? []).map((item) => item.trim()).filter(Boolean),
    }))
    .filter((block) => block.items.length > 0);

  return {
    title: title.trim(),
    city,
    employmentType,
    schedule,
    experience,
    salary: salary.trim() || null,
    shortDescription: shortDescription.trim() || null,
    contactPhone: contactPhone.trim() || null,
    contactEmail: contactEmail.trim() || null,
    sortOrder: Number.parseInt(sortOrder, 10) || 0,
    isPublished,
    bodyBlocks: bodyBlocksPayload,
  };
}

interface VacancyFormProps {
  initialValue?: VacancyDetail | null;
  submitLabel: string;
  loading: boolean;
  error?: string | null;
  onSubmit: (payload: VacancyPayload) => Promise<void>;
  onCancel: () => void;
}

export function VacancyForm({
  initialValue = null,
  submitLabel,
  loading,
  error = null,
  onSubmit,
  onCancel,
}: VacancyFormProps) {
  const [title, setTitle] = useState(initialValue?.title ?? '');
  const [salary, setSalary] = useState(initialValue?.salary ?? '');
  const [city, setCity] = useState(initialValue?.city.value ?? '');
  const [employmentType, setEmploymentType] = useState(initialValue?.employmentType.value ?? '');
  const [schedule, setSchedule] = useState(initialValue?.schedule.value ?? '');
  const [experience, setExperience] = useState(initialValue?.experience.value ?? '');
  const [contactPhone, setContactPhone] = useState(initialValue?.contactPhone ?? '');
  const [contactEmail, setContactEmail] = useState(initialValue?.contactEmail ?? '');
  const [sortOrder, setSortOrder] = useState(String(initialValue?.sortOrder ?? 0));
  const [isPublished, setIsPublished] = useState(initialValue?.isPublished ?? false);
  const [shortDescription, setShortDescription] = useState(initialValue?.shortDescription ?? '');
  const [bodyBlocks, setBodyBlocks] = useState<BodyBlockState>(() => buildBodyBlocksFromDetail(initialValue));

  const canSubmit = useMemo(
    () => title.trim().length > 0 && city && employmentType && schedule && experience && !loading,
    [city, employmentType, experience, loading, schedule, title],
  );

  const handleAddBlockItem = useCallback((blockType: string) => {
    setBodyBlocks((prev) => ({
      ...prev,
      [blockType]: [...(prev[blockType] ?? []), ''],
    }));
  }, []);

  const handleBlockItemChange = useCallback((blockType: string, index: number, value: string) => {
    setBodyBlocks((prev) => ({
      ...prev,
      [blockType]: (prev[blockType] ?? []).map((item, itemIndex) => (itemIndex === index ? value : item)),
    }));
  }, []);

  const handleRemoveBlockItem = useCallback((blockType: string, index: number) => {
    setBodyBlocks((prev) => ({
      ...prev,
      [blockType]: (prev[blockType] ?? []).filter((_, itemIndex) => itemIndex !== index),
    }));
  }, []);

  const handleSubmit = useCallback(async () => {
    if (!canSubmit) {
      return;
    }

    await onSubmit(buildPayloadFromForm(
      title,
      salary,
      city,
      employmentType,
      schedule,
      experience,
      contactPhone,
      contactEmail,
      sortOrder,
      isPublished,
      shortDescription,
      bodyBlocks,
    ));
  }, [
    bodyBlocks,
    canSubmit,
    city,
    contactEmail,
    contactPhone,
    employmentType,
    experience,
    isPublished,
    onSubmit,
    salary,
    schedule,
    shortDescription,
    sortOrder,
    title,
  ]);

  const renderSelect = (
    label: string,
    value: string,
    onChange: (nextValue: string) => void,
    choices: readonly { value: string; label: string }[],
    required = false,
  ) => (
    <Select
      className="w-full"
      value={value || null}
      onChange={(nextValue) => onChange(nextValue ? String(nextValue) : '')}
      aria-label={label}
      isRequired={required}
    >
      <Label>{label}</Label>
      <Select.Trigger>
        <Select.Value />
        <Select.Indicator />
      </Select.Trigger>
      <Select.Popover>
        <ListBox>
          {choices.map((choice) => (
            <ListBox.Item key={choice.value} id={choice.value} textValue={choice.label}>
              {choice.label}
              <ListBox.ItemIndicator />
            </ListBox.Item>
          ))}
        </ListBox>
      </Select.Popover>
    </Select>
  );

  return (
    <div className="space-y-4">
      {error ? (
        <div className="text-danger text-sm" role="alert">
          {error}
        </div>
      ) : null}

      <Widget className="w-full">
        <Widget.Header>
          <Widget.Title>Основная информация</Widget.Title>
        </Widget.Header>
        <Widget.Content className="space-y-4">
          <TextField isRequired>
            <Label>Название</Label>
            <Input value={title} onChange={(event) => setTitle(event.target.value)} maxLength={255} />
          </TextField>

          <TextField>
            <Label>Зарплата</Label>
            <Input
              value={salary}
              onChange={(event) => setSalary(event.target.value)}
              maxLength={100}
              placeholder="от 50 000 ₽"
            />
          </TextField>

          {renderSelect('Город', city, setCity, VACANCY_CITY_CHOICES, true)}
          {renderSelect('Занятость', employmentType, setEmploymentType, VACANCY_EMPLOYMENT_TYPE_CHOICES, true)}
          {renderSelect('График', schedule, setSchedule, VACANCY_SCHEDULE_CHOICES, true)}
          {renderSelect('Опыт', experience, setExperience, VACANCY_EXPERIENCE_CHOICES, true)}

          <TextField>
            <Label>Телефон</Label>
            <Input value={contactPhone} onChange={(event) => setContactPhone(event.target.value)} maxLength={32} />
          </TextField>

          <TextField>
            <Label>Email</Label>
            <Input
              type="email"
              value={contactEmail}
              onChange={(event) => setContactEmail(event.target.value)}
            />
          </TextField>

          <TextField>
            <Label>Порядок сортировки</Label>
            <Input
              type="number"
              min={0}
              value={sortOrder}
              onChange={(event) => setSortOrder(event.target.value)}
            />
          </TextField>

          <Checkbox isSelected={isPublished} onChange={setIsPublished}>
            <Checkbox.Control>
              <Checkbox.Indicator />
            </Checkbox.Control>
            <Checkbox.Content>
              <Label>Опубликовать сразу</Label>
            </Checkbox.Content>
          </Checkbox>

          <TextField>
            <Label>Краткое описание</Label>
            <TextArea
              value={shortDescription}
              onChange={(event) => setShortDescription(event.target.value)}
              rows={3}
              maxLength={5000}
            />
          </TextField>
        </Widget.Content>
      </Widget>

      {VACANCY_BODY_BLOCK_TYPES.map((blockType) => (
        <Widget key={blockType.value} className="w-full">
          <Widget.Header className="flex items-center justify-between gap-2">
            <Widget.Title>{blockType.label}</Widget.Title>
            <Button size="sm" variant="secondary" onPress={() => handleAddBlockItem(blockType.value)}>
              <Plus className="size-4" />
              Добавить пункт
            </Button>
          </Widget.Header>
          <Widget.Content className="space-y-2">
            {(bodyBlocks[blockType.value] ?? []).length === 0 ? (
              <p className="text-muted text-sm">Нет пунктов. Нажмите «Добавить пункт».</p>
            ) : (
              (bodyBlocks[blockType.value] ?? []).map((item, index) => (
                <div key={`${blockType.value}-${index}`} className="flex items-center gap-2">
                  <Input
                    className="flex-1"
                    value={item}
                    onChange={(event) => handleBlockItemChange(blockType.value, index, event.target.value)}
                    maxLength={500}
                  />
                  <Button
                    isIconOnly
                    size="sm"
                    variant="ghost"
                    aria-label="Удалить пункт"
                    onPress={() => handleRemoveBlockItem(blockType.value, index)}
                  >
                    <Xmark className="size-4" />
                  </Button>
                </div>
              ))
            )}
          </Widget.Content>
        </Widget>
      ))}

      <div className="flex flex-wrap gap-2">
        <Button variant="primary" isDisabled={!canSubmit} isPending={loading} onPress={() => void handleSubmit()}>
          {submitLabel}
        </Button>
        <Button variant="secondary" onPress={onCancel}>
          Отмена
        </Button>
      </div>
    </div>
  );
}
