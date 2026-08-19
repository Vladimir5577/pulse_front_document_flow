'use client';

import { ArrowDown, ArrowUp, Persons, Plus, TrashBin } from '@gravity-ui/icons';
import type { Key } from '@heroui/react';
import { Button, Checkbox, Chip, Input, Label, ListBox, Select, TextField } from '@heroui/react';
import { useCallback, useEffect, useMemo, useState } from 'react';

import { ButtonIcon } from '@/components/ButtonIcon';
import { formatDateTimeHumanized } from '@/lib/utils';
import type {
  PurchaseChoice,
  PurchaseRoute,
  PurchaseRouteStepPayload,
  PurchaseStepPurpose,
} from '@/types/features/purchases';

import {
  APPROVERS_SLOT,
  describeProblems,
  isSlot,
  makeStep,
  moveStep,
  positionsOf,
  toDraft,
  toPayload,
  type RouteDraftStep,
} from './draft';

interface PurchaseRouteEditorProps {
  route: PurchaseRoute;
  /** Роли модуля: их набор задан enum на бэке. */
  roles: PurchaseChoice[];
  purposes: PurchaseChoice[];
  fileTypes: PurchaseChoice[];
  isSaving: boolean;
  onSave: (steps: PurchaseRouteStepPayload[]) => void;
}

/**
 * Редактор одного маршрута.
 *
 * Маршрут уходит на сервер целиком: порядок и параллельность — свойства всего
 * списка, и «сохрани один шаг» разъезжался бы с тем, что видит админ.
 *
 * Номера этапов не правятся руками. Админ переставляет строки и ставит галочку
 * «вместе с предыдущим», а номера считаются сами: иначе после каждой вставки в
 * середину пришлось бы перенумеровать хвост, и любая опечатка означала бы
 * молчаливую параллельность там, где её не хотели.
 */
export function PurchaseRouteEditor({
  route,
  roles,
  purposes,
  fileTypes,
  isSaving,
  onSave,
}: PurchaseRouteEditorProps) {
  const [draft, setDraft] = useState<RouteDraftStep[]>(() => toDraft(route.steps));

  // Ответ сервера — новая правда: после сохранения черновик встаёт по нему.
  // Правки при этом не теряются: объект маршрута меняется только когда ответ
  // пришёл.
  useEffect(() => {
    setDraft(toDraft(route.steps));
  }, [route]);

  const positions = positionsOf(draft);
  const problems = describeProblems(draft);
  const payload = toPayload(draft);

  /** Что лежит на сервере — с ним же сравниваем черновик, чтобы не слать то же самое. */
  const savedPayload = useMemo(() => toPayload(toDraft(route.steps)), [route.steps]);
  const isDirty = JSON.stringify(payload) !== JSON.stringify(savedPayload);

  const labelOfRole = useCallback(
    (code: string | null): string => roles.find((role) => role.value === code)?.label ?? '',
    [roles],
  );

  const patch = useCallback((index: number, changes: Partial<RouteDraftStep>) => {
    setDraft((current) => current.map((step, position) => (
      position === index ? { ...step, ...changes } : step
    )));
  }, []);

  /**
   * Строка маршрута для превью: параллельные шаги склеиваются в одну.
   * То же делает бэк в превью формы создания — здесь это проверка глазами.
   */
  const preview = useMemo(() => {
    const rows: string[] = [];
    let previous = 0;

    draft.forEach((step, index) => {
      const title = step.title.trim() !== ''
        ? step.title.trim()
        : isSlot(step)
          ? 'Профильные замы'
          : labelOfRole(step.roleCode) || 'Шаг без роли';

      if (positions[index] === previous) {
        rows[rows.length - 1] += ` и ${title}`;
        return;
      }

      previous = positions[index];
      rows.push(title);
    });

    return rows;
  }, [draft, labelOfRole, positions]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        {route.isConfigured ? (
          <span className="text-muted text-xs">
            Изменён: {formatDateTimeHumanized(route.updatedAt)}
            {route.updatedBy !== null ? `, ${route.updatedBy}` : ''}
          </span>
        ) : (
          <Chip size="sm" variant="secondary" className="text-danger">Не настроен</Chip>
        )}
      </div>

      <p className={route.isConfigured ? 'text-muted text-xs' : 'text-danger text-xs'}>
        {route.isConfigured
          ? 'Правка касается только новых заявок: у заявки в пути шаги свои, они заморожены при подаче.'
          : 'Заявки этого вида пока подать нельзя: собранного маршрута нет, а типового в коде модуль не держит. Добавьте шаги и сохраните.'}
      </p>

      {preview.length > 0 ? (
        <p className="bg-surface rounded-lg p-3 text-sm">{preview.join(' → ')}</p>
      ) : null}

      <ol className="space-y-3">
        {draft.map((step, index) => (
          <li key={step.key} className="border-default-200 rounded-lg border p-3">
            <div className="mb-3 flex flex-wrap items-center gap-2">
              <Chip size="sm" color="accent" variant="primary" className="text-white">
                Этап {positions[index]}
              </Chip>
              {isSlot(step) ? (
                <span className="text-muted flex items-center gap-1 text-xs">
                  <Persons className="size-3.5" />
                  Подписантов назначает директор на разборе
                </span>
              ) : null}

              <span className="ml-auto flex gap-1">
                <ButtonIcon
                  label="Выше"
                  size="sm"
                  variant="ghost"
                  isDisabled={index === 0 || isSaving}
                  onPress={() => setDraft((current) => moveStep(current, index, -1))}
                >
                  <ArrowUp className="size-4" />
                </ButtonIcon>
                <ButtonIcon
                  label="Ниже"
                  size="sm"
                  variant="ghost"
                  isDisabled={index === draft.length - 1 || isSaving}
                  onPress={() => setDraft((current) => moveStep(current, index, 1))}
                >
                  <ArrowDown className="size-4" />
                </ButtonIcon>
                <ButtonIcon
                  label="Убрать шаг"
                  size="sm"
                  variant="ghost"
                  isDisabled={isSaving}
                  onPress={() => setDraft((current) => current
                    .filter((_, position) => position !== index)
                    .map((item, position) => (position === 0 ? { ...item, isParallel: false } : item)))}
                >
                  <TrashBin className="text-danger size-4" />
                </ButtonIcon>
              </span>
            </div>

            <div className="grid gap-3 md:grid-cols-2">
              <Select
                className="w-full"
                isDisabled={isSaving}
                value={isSlot(step) ? APPROVERS_SLOT : step.roleCode}
                onChange={(next: Key | null) => patch(
                  index,
                  next === APPROVERS_SLOT
                    ? { approverKind: 'USER', roleCode: null, purpose: 'SIGN_OFF', requiresFileType: null }
                    : { approverKind: 'ROLE', roleCode: next === null ? null : String(next) },
                )}
                aria-label="Кто подписывает"
              >
                <Label>Кто подписывает</Label>
                <Select.Trigger>
                  <Select.Value />
                  <Select.Indicator />
                </Select.Trigger>
                <Select.Popover>
                  <ListBox aria-label="Роли модуля">
                    {roles.map((role) => (
                      <ListBox.Item key={role.value} id={role.value} textValue={role.label}>
                        {role.label}
                        <ListBox.ItemIndicator />
                      </ListBox.Item>
                    ))}
                    <ListBox.Item id={APPROVERS_SLOT} textValue="Профильные замы">
                      Профильные замы
                      <ListBox.ItemIndicator />
                    </ListBox.Item>
                  </ListBox>
                </Select.Popover>
              </Select>

              <Select
                className="w-full"
                isDisabled={isSaving || isSlot(step)}
                value={step.purpose}
                onChange={(next: Key | null) => {
                  if (next !== null) {
                    patch(index, { purpose: String(next) as PurchaseStepPurpose });
                  }
                }}
                aria-label="Что делают на шаге"
              >
                <Label>Что делают на шаге</Label>
                <Select.Trigger>
                  <Select.Value />
                  <Select.Indicator />
                </Select.Trigger>
                <Select.Popover>
                  <ListBox aria-label="Назначение шага">
                    {purposes.map((purpose) => (
                      <ListBox.Item key={purpose.value} id={purpose.value} textValue={purpose.label}>
                        {purpose.label}
                        <ListBox.ItemIndicator />
                      </ListBox.Item>
                    ))}
                  </ListBox>
                </Select.Popover>
              </Select>

              <TextField className="w-full" isDisabled={isSaving}>
                <Label>Заголовок шага</Label>
                <Input
                  fullWidth
                  placeholder={isSlot(step) ? 'Профильные замы' : labelOfRole(step.roleCode)}
                  value={step.title}
                  onChange={(event) => patch(index, { title: event.target.value })}
                />
              </TextField>

              <Select
                className="w-full"
                isDisabled={isSaving || isSlot(step)}
                value={step.requiresFileType ?? ''}
                onChange={(next: Key | null) => patch(index, {
                  requiresFileType: next === null || next === '' ? null : String(next),
                })}
                aria-label="Требует документ"
              >
                <Label>Требует документ</Label>
                <Select.Trigger>
                  <Select.Value />
                  <Select.Indicator />
                </Select.Trigger>
                <Select.Popover>
                  <ListBox aria-label="Типы вложений">
                    <ListBox.Item id="" textValue="— Не требует —">
                      — Не требует —
                      <ListBox.ItemIndicator />
                    </ListBox.Item>
                    {fileTypes.map((type) => (
                      <ListBox.Item key={type.value} id={type.value} textValue={type.label}>
                        {type.label}
                        <ListBox.ItemIndicator />
                      </ListBox.Item>
                    ))}
                  </ListBox>
                </Select.Popover>
              </Select>
            </div>

            {index > 0 ? (
              <Checkbox
                className="mt-3"
                isSelected={step.isParallel}
                isDisabled={isSaving}
                onChange={(isSelected) => patch(index, { isParallel: isSelected })}
              >
                <Checkbox.Content>
                  <Checkbox.Control>
                    <Checkbox.Indicator />
                  </Checkbox.Control>
                  <span className="text-sm">
                    Вместе с предыдущим шагом — заявка уйдёт дальше, когда подпишут оба
                  </span>
                </Checkbox.Content>
              </Checkbox>
            ) : null}
          </li>
        ))}
      </ol>

      <div className="flex flex-wrap gap-2">
        <Button
          size="sm"
          variant="secondary"
          isDisabled={isSaving}
          onPress={() => setDraft((current) => [...current, makeStep('ROLE')])}
        >
          <Plus className="size-4" />
          Шаг согласования
        </Button>
        <Button
          size="sm"
          variant="secondary"
          isDisabled={isSaving}
          onPress={() => setDraft((current) => [...current, makeStep('USER')])}
        >
          <Persons className="size-4" />
          Слот профильных замов
        </Button>
      </div>

      {problems.length > 0 ? (
        <ul className="text-danger space-y-1 text-xs">
          {problems.map((problem) => <li key={problem}>{problem}</li>)}
        </ul>
      ) : null}

      <div className="flex flex-wrap justify-end gap-2">
        {isDirty ? (
          <Button
            size="sm"
            variant="ghost"
            isDisabled={isSaving}
            onPress={() => setDraft(toDraft(route.steps))}
          >
            Вернуть как было
          </Button>
        ) : null}
        <Button
          size="sm"
          variant="primary"
          isPending={isSaving}
          isDisabled={isSaving || !isDirty || problems.length > 0}
          onPress={() => onSave(payload)}
        >
          Сохранить маршрут
        </Button>
      </div>
    </div>
  );
}
