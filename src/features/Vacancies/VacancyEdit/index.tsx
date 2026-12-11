'use client';

import { Plus, Xmark, ArrowLeft } from '@gravity-ui/icons';
import type { Key } from '@heroui/react';
import {
  Button,
  Checkbox,
  Input,
  Label,
  ListBox,
  Select,
  Spinner,
  TextArea,
  TextField,
} from '@heroui/react';
import { Widget } from '@heroui-pro/react';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';

import { toast } from '@/components/Toast';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import {
  createVacancy,
  fetchVacancyDetail,
  updateVacancy,
} from '@/redux/vacancies/vacancyThunk';
import type {
  VacancyBodyBlockPayload,
  VacancyDetail,
  VacancyPayload,
} from '@/types/features/vacancies';

import {
  VACANCY_BODY_BLOCK_TYPES,
  VACANCY_CITY_CHOICES,
  VACANCY_EMPLOYMENT_TYPE_CHOICES,
  VACANCY_EXPERIENCE_CHOICES,
  VACANCY_SCHEDULE_CHOICES,
} from '../constants';

type BodyBlockState = Record<string, string[]>;

const EMPTY_BODY_BLOCKS: BodyBlockState = {
  requirements: [],
  duties: [],
  conditions: [],
};

function buildBodyBlocksFromDetail(detail: VacancyDetail | null): BodyBlockState {
  if (!detail) return { ...EMPTY_BODY_BLOCKS };

  const next: BodyBlockState = { ...EMPTY_BODY_BLOCKS };
  for (const block of detail.bodyBlocks) {
    next[block.type.value] = [...block.items];
  }
  return next;
}

function buildPayload(fields: {
  title: string;
  salary: string;
  city: string;
  employmentType: string;
  schedule: string;
  experience: string;
  contactPhone: string;
  contactEmail: string;
  sortOrder: string;
  isPublished: boolean;
  shortDescription: string;
  bodyBlocks: BodyBlockState;
}): VacancyPayload | null {
  if (!fields.title.trim()) {
    toast.error('Укажите название вакансии');
    return null;
  }
  if (!fields.city || !fields.employmentType || !fields.schedule || !fields.experience) {
    toast.error('Заполните город, занятость, график и опыт');
    return null;
  }

  const bodyBlocksPayload: VacancyBodyBlockPayload[] = VACANCY_BODY_BLOCK_TYPES
    .map((blockType) => ({
      type: blockType.value,
      items: (fields.bodyBlocks[blockType.value] ?? [])
        .map((item) => item.trim())
        .filter(Boolean),
    }))
    .filter((block) => block.items.length > 0);

  return {
    title: fields.title.trim(),
    city: fields.city,
    employmentType: fields.employmentType,
    schedule: fields.schedule,
    experience: fields.experience,
    salary: fields.salary.trim() || null,
    shortDescription: fields.shortDescription.trim() || null,
    contactPhone: fields.contactPhone.trim() || null,
    contactEmail: fields.contactEmail.trim() || null,
    sortOrder: Number.parseInt(fields.sortOrder, 10) || 0,
    isPublished: fields.isPublished,
    bodyBlocks: bodyBlocksPayload,
  };
}

type VacancyEditProps = {
  /** Без id — создание. */
  vacancyId?: number;
};

function FormSelect({
  label,
  value,
  choices,
  required,
  onChange,
}: {
  label: string;
  value: string;
  choices: readonly { value: string; label: string }[];
  required?: boolean;
  onChange: (value: string) => void;
}) {
  return (
    <Select
      className="w-full"
      placeholder="Выберите"
      value={value || null}
      isRequired={required}
      onChange={(next: Key | null) => onChange(next ? String(next) : '')}
      aria-label={label}
    >
      <Label>
        {label}
        {required ? ' *' : ''}
      </Label>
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
}

export function VacancyEdit({ vacancyId }: VacancyEditProps) {
  const dispatch = useAppDispatch();
  const router = useRouter();
  const { detail, detailLoading, saveLoading, saveError } = useAppSelector(
    (state) => state.vacancies,
  );
  const userRoles = useAppSelector((state) => state.auth.user?.roles ?? []);
  const canManage =
    userRoles.includes('ROLE_HR') || userRoles.includes('ROLE_ADMIN');

  const isEdit = vacancyId !== undefined;

  const [title, setTitle] = useState('');
  const [salary, setSalary] = useState('');
  const [city, setCity] = useState('');
  const [employmentType, setEmploymentType] = useState('');
  const [schedule, setSchedule] = useState('');
  const [experience, setExperience] = useState('');
  const [contactPhone, setContactPhone] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [sortOrder, setSortOrder] = useState('0');
  const [isPublished, setIsPublished] = useState(false);
  const [shortDescription, setShortDescription] = useState('');
  const [bodyBlocks, setBodyBlocks] = useState<BodyBlockState>({ ...EMPTY_BODY_BLOCKS });
  const [prefilled, setPrefilled] = useState(false);

  useEffect(() => {
    if (isEdit && vacancyId) {
      void dispatch(fetchVacancyDetail(vacancyId));
    }
  }, [dispatch, isEdit, vacancyId]);

  useEffect(() => {
    if (isEdit && detail && detail.id === vacancyId && !prefilled) {
      setTitle(detail.title);
      setSalary(detail.salary ?? '');
      setCity(detail.city.value);
      setEmploymentType(detail.employmentType.value);
      setSchedule(detail.schedule.value);
      setExperience(detail.experience.value);
      setContactPhone(detail.contactPhone ?? '');
      setContactEmail(detail.contactEmail ?? '');
      setSortOrder(String(detail.sortOrder ?? 0));
      setIsPublished(detail.isPublished);
      setShortDescription(detail.shortDescription ?? '');
      setBodyBlocks(buildBodyBlocksFromDetail(detail));
      setPrefilled(true);
    }
  }, [detail, isEdit, prefilled, vacancyId]);

  const updateBlockItem = useCallback(
    (blockType: string, index: number, value: string) => {
      setBodyBlocks((prev) => {
        const items = [...(prev[blockType] ?? [])];
        items[index] = value;
        return { ...prev, [blockType]: items };
      });
    },
    [],
  );

  const addBlockItem = useCallback((blockType: string) => {
    setBodyBlocks((prev) => ({
      ...prev,
      [blockType]: [...(prev[blockType] ?? []), ''],
    }));
  }, []);

  const removeBlockItem = useCallback((blockType: string, index: number) => {
    setBodyBlocks((prev) => ({
      ...prev,
      [blockType]: (prev[blockType] ?? []).filter((_, i) => i !== index),
    }));
  }, []);

  const handleCancel = useCallback(() => {
    if (isEdit && vacancyId) {
      router.push(`/vacancies?vacancy=${vacancyId}`);
      return;
    }
    router.push('/vacancies');
  }, [isEdit, router, vacancyId]);

  const handleSubmit = useCallback(async () => {
    const payload = buildPayload({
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
    });
    if (!payload) return;

    try {
      const saved =
        isEdit && vacancyId
          ? await dispatch(updateVacancy(vacancyId, payload))
          : await dispatch(createVacancy(payload));

      toast.success(isEdit ? 'Вакансия сохранена' : 'Вакансия создана');
      router.push(`/vacancies?vacancy=${saved.id}`);
    } catch {
      // apiFetch toast
    }
  }, [
    bodyBlocks,
    city,
    contactEmail,
    contactPhone,
    dispatch,
    employmentType,
    experience,
    isEdit,
    isPublished,
    router,
    salary,
    schedule,
    shortDescription,
    sortOrder,
    title,
    vacancyId,
  ]);

  if (!canManage) {
    return (
      <div className="p-4 text-sm text-danger">
        Недостаточно прав для управления вакансиями.
      </div>
    );
  }

  if (isEdit && detailLoading && (!detail || detail.id !== vacancyId)) {
    return (
      <div className="flex h-[calc(100dvh-4rem)] items-center justify-center">
        <Spinner className="spinner-balanced" size="lg" color="accent" />
      </div>
    );
  }

  if (isEdit && !detailLoading && (!detail || detail.id !== vacancyId)) {
    return (
      <div className="p-4 text-sm text-danger" role="alert">
        Вакансия не найдена.
      </div>
    );
  }

  return (
    <div className="space-y-4 p-2 md:p-6">

      <Button
        size="sm"
        variant="ghost"
        className="rounded-xl bg-surface font-semibold text-accent backdrop-blur-md hover:bg-surface/90 hover:underline underline-offset-2"
        onPress={handleCancel}
      >
        <ArrowLeft className="size-4" />
        <span>Вакансии</span>
      </Button>

      {saveError ? (
        <p className="text-danger text-sm" role="alert">
          {saveError}
        </p>
      ) : null}

      <Widget className="w-full">
        <Widget.Header>
          <Widget.Title>Основная информация</Widget.Title>
        </Widget.Header>
        <Widget.Content className="space-y-4 py-4">
          <div className="grid gap-4 md:grid-cols-2">
            <TextField className="md:col-span-2" isRequired>
              <Label>Название *</Label>
              <Input
                value={title}
                onChange={(event) => setTitle(event.target.value)}
                maxLength={255}
              />
            </TextField>

            <TextField>
              <Label>Зарплата</Label>
              <Input
                value={salary}
                onChange={(event) => setSalary(event.target.value)}
                placeholder="от 50 000 ₽"
                maxLength={100}
              />
            </TextField>

            <FormSelect
              label="Город"
              value={city}
              choices={VACANCY_CITY_CHOICES}
              required
              onChange={setCity}
            />
            <FormSelect
              label="Занятость"
              value={employmentType}
              choices={VACANCY_EMPLOYMENT_TYPE_CHOICES}
              required
              onChange={setEmploymentType}
            />
            <FormSelect
              label="График"
              value={schedule}
              choices={VACANCY_SCHEDULE_CHOICES}
              required
              onChange={setSchedule}
            />
            <FormSelect
              label="Опыт"
              value={experience}
              choices={VACANCY_EXPERIENCE_CHOICES}
              required
              onChange={setExperience}
            />

            <TextField>
              <Label>Телефон</Label>
              <Input
                value={contactPhone}
                onChange={(event) => setContactPhone(event.target.value)}
                maxLength={32}
              />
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

            <div className="flex items-end pb-2">
              <Checkbox isSelected={isPublished} onChange={setIsPublished}>
                <Checkbox.Content>
                  <Checkbox.Control>
                    <Checkbox.Indicator />
                  </Checkbox.Control>
                  {isEdit ? 'Опубликована' : 'Опубликовать сразу'}
                </Checkbox.Content>
              </Checkbox>
            </div>

            <TextField className="md:col-span-2">
              <Label>Краткое описание</Label>
              <TextArea
                rows={3}
                value={shortDescription}
                onChange={(event) => setShortDescription(event.target.value)}
                maxLength={5000}
              />
            </TextField>
          </div>
        </Widget.Content>
      </Widget>

      {VACANCY_BODY_BLOCK_TYPES.map((blockType) => {
        const items = bodyBlocks[blockType.value] ?? [];
        return (
          <Widget key={blockType.value} className="w-full">
            <Widget.Header className="flex h-auto flex-row items-center justify-between py-3">
              <Widget.Title>{blockType.label}</Widget.Title>
              <Button
                size="sm"
                variant="secondary"
                onPress={() => addBlockItem(blockType.value)}
              >
                <Plus className="size-4" /> Добавить пункт
              </Button>
            </Widget.Header>
            <Widget.Content className="space-y-2">
              {items.length === 0 ? (
                <p className="text-muted text-sm">
                  Нет пунктов. Нажмите «Добавить пункт».
                </p>
              ) : (
                items.map((item, index) => (
                  <div key={`${blockType.value}-${index}`} className="flex gap-2">
                    <TextField className="min-w-0 flex-1">
                      <Input
                        value={item}
                        maxLength={500}
                        onChange={(event) =>
                          updateBlockItem(blockType.value, index, event.target.value)
                        }
                      />
                    </TextField>
                    <Button
                      size="sm"
                      variant="ghost"
                      aria-label="Удалить пункт"
                      onPress={() => removeBlockItem(blockType.value, index)}
                    >
                      <Xmark className="size-4" />
                    </Button>
                  </div>
                ))
              )}
            </Widget.Content>
          </Widget>
        );
      })}

      <div className="flex flex-wrap justify-end gap-2">
        <Button variant="secondary" onPress={handleCancel}>
          Отмена
        </Button>
        <Button
          variant="primary"
          isPending={saveLoading}
          onPress={() => void handleSubmit()}
        >
          {isEdit ? 'Сохранить' : 'Создать'}
        </Button>
      </div>
    </div>
  );
}
