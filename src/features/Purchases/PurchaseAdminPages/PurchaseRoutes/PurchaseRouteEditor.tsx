'use client';

import { ArrowDown, ArrowUp, Plus, TrashBin } from '@gravity-ui/icons';
import type { Key } from '@heroui/react';
import { Button, Checkbox, Chip, Input, Label, ListBox, Select, TextField } from '@heroui/react';
import Link from 'next/link';
import { useCallback, useEffect, useMemo, useState } from 'react';

import { ButtonIcon } from '@/components/ButtonIcon';
import { formatDateTimeHumanized } from '@/lib/utils';
import type {
  PurchaseChoice,
  PurchaseRequestKind,
  PurchaseRouteSavePayload,
  PurchaseRouteTemplate,
  PurchaseStagePurpose,
  PurchaseTaskAssignment,
} from '@/types/features/purchases';

import { PURCHASE_CONTRACT_REVIEW_CHOICES } from '../../constants';
import {
  CANDIDATE_POOL_ROLE,
  chainSteps,
  isExecution,
  makeStage,
  makeTask,
  move,
  NOTHING,
  toDraft,
  toPayload,
  withDynamicApprovalStage,
  type DraftStage,
  type DraftTask,
  type RouteDraft,
} from './draft';

interface ChoiceSelectProps {
  label: string;
  /** Пункт «не выбрано»; null — обязательный список, такого пункта нет. */
  noneLabel: string | null;
  options: readonly PurchaseChoice[];
  value: string | null;
  isDisabled: boolean;
  onChange: (value: string | null) => void;
  className?: string;
}

/**
 * Список выбора из справочника сервера.
 *
 * Значение не из справочника не прячем и не подменяем молча: так выглядит
 * настройка, сделанная в обход формы, и админ должен увидеть, что заменит её.
 */
function ChoiceSelect({
  label,
  noneLabel,
  options,
  value,
  isDisabled,
  onChange,
  className,
}: ChoiceSelectProps) {
  const items = value === null || options.some((option) => option.value === value)
    ? options
    : [...options, { value, label: `${value} — нет в справочнике` }];

  return (
    <Select
      className={className ?? 'w-full'}
      isDisabled={isDisabled}
      value={value ?? NOTHING}
      onChange={(next: Key | null) => {
        const picked = next === null ? NOTHING : String(next);
        onChange(picked === NOTHING ? null : picked);
      }}
      aria-label={label}
    >
      <Label>{label}</Label>
      <Select.Trigger>
        <Select.Value />
        <Select.Indicator />
      </Select.Trigger>
      <Select.Popover>
        <ListBox aria-label={label}>
          {noneLabel !== null ? (
            <ListBox.Item id={NOTHING} textValue={noneLabel}>
              {noneLabel}
              <ListBox.ItemIndicator />
            </ListBox.Item>
          ) : null}
          {items.map((option) => (
            <ListBox.Item key={option.value} id={option.value} textValue={option.label}>
              {option.label}
              <ListBox.ItemIndicator />
            </ListBox.Item>
          ))}
        </ListBox>
      </Select.Popover>
    </Select>
  );
}

interface PurchaseRouteEditorProps {
  template: PurchaseRouteTemplate;
  /** Все роли модуля — пул для этапа, который заполняет разбирающий. */
  roles: PurchaseChoice[];
  /** Роли, которых можно поставить адресатом подписи. */
  taskRoles: PurchaseChoice[];
  purposes: PurchaseChoice[];
  assignmentTypes: PurchaseChoice[];
  kinds: PurchaseChoice[];
  fileTypes: PurchaseChoice[];
  isSaving: boolean;
  onSave: (payload: Omit<PurchaseRouteSavePayload, 'version'>) => void;
}

/**
 * Редактор маршрута: этапы по порядку, внутри каждого — подписи.
 *
 * Форма повторяет модель сервера, а не упрощает её. Плоская очередь, которая
 * стояла здесь до этого, спрашивала меньше, но и выражала меньше: ресёрч и
 * каждый шаг исполнения были в единственном экземпляре, а порядок исполнения
 * зашит. Ограничения были придуманы формой — сервер их не требует.
 *
 * Поэтому здесь всё, что сервер принимает: назначение этапа, его заголовок,
 * возврат автору, состав подписей и требование документа у каждой.
 */
export function PurchaseRouteEditor({
  template,
  roles,
  taskRoles,
  purposes,
  assignmentTypes,
  kinds,
  fileTypes,
  isSaving,
  onSave,
}: PurchaseRouteEditorProps) {
  const [draft, setDraft] = useState<RouteDraft>(() => toDraft(template));

  // Ответ сервера — новая правда: после сохранения черновик встаёт по нему.
  useEffect(() => {
    setDraft(toDraft(template));
  }, [template]);

  const payload = toPayload(draft);

  /** Что лежит на сервере — с ним же сравниваем, чтобы не слать то же самое. */
  const savedPayload = useMemo(() => toPayload(toDraft(template)), [template]);
  const isDirty = JSON.stringify(payload) !== JSON.stringify(savedPayload);

  const labelOf = useCallback(
    (choices: PurchaseChoice[], value: string | null): string =>
      choices.find((choice) => choice.value === value)?.label ?? '',
    [],
  );

  /** Кого ждём на подписи — короткой строкой для превью. */
  const nameOf = useCallback(
    (task: DraftTask): string => {
      if (task.assignmentType === 'AUTHOR') {
        return 'Заявитель';
      }
      if (task.assignmentType === 'DYNAMIC_USERS') {
        return task.candidateRoleCode === null ? '' : labelOf(roles, task.candidateRoleCode);
      }

      return task.roleCode === null ? '' : labelOf(taskRoles, task.roleCode);
    },
    [labelOf, roles, taskRoles],
  );

  const preview = useMemo(() => chainSteps(draft, nameOf), [draft, nameOf]);

  const patchStage = useCallback((index: number, changes: Partial<DraftStage>) => {
    setDraft((current) => ({
      ...current,
      stages: current.stages.map((stage, position) => (
        position === index ? { ...stage, ...changes } : stage
      )),
    }));
  }, []);

  const patchTask = useCallback(
    (stageIndex: number, taskIndex: number, changes: Partial<DraftTask>) => {
      setDraft((current) => ({
        ...current,
        stages: current.stages.map((stage, position) => (
          position === stageIndex
            ? {
              ...stage,
              tasks: stage.tasks.map((task, taskPosition) => (
                taskPosition === taskIndex ? { ...task, ...changes } : task
              )),
            }
            : stage
        )),
      }));
    },
    [],
  );

  const setStages = useCallback((update: (stages: DraftStage[]) => DraftStage[]) => {
    setDraft((current) => ({ ...current, stages: update(current.stages) }));
  }, []);

  /**
   * Смена назначения переставляет и возврат автору: отказ на исполнении смысла
   * не имеет, деньги уже потрачены. Значение остаётся правимым — правило это
   * умолчание, а не запрет.
   */
  const changePurpose = useCallback(
    (index: number, purpose: PurchaseStagePurpose) => {
      patchStage(index, {
        purpose,
        allowsReject: !isExecution(purpose),
      });
    },
    [patchStage],
  );

  /**
   * Пул для заготовки берём из справочника сервера, а не из строки в коде: если
   * роли там нет, этап всё равно добавится с пустым пулом, и форма скажет, что
   * выбрать. Молча подставленный код, которого сервер не знает, дал бы отказ на
   * сохранении и загадку вместо причины.
   */
  const poolRole = useMemo(
    () => roles.find((role) => role.value === CANDIDATE_POOL_ROLE)?.value ?? null,
    [roles],
  );

  return (
    <div className="space-y-6">
      <div className="grid gap-3 md:grid-cols-2">
        <TextField className="w-full" isDisabled={isSaving}>
          <Label>Название маршрута</Label>
          <Input
            fullWidth
            placeholder="Например: Обычная закупка с охраной"
            value={draft.name}
            onChange={(event) => setDraft((current) => ({ ...current, name: event.target.value }))}
          />
        </TextField>

        <div>
          <Label>Применять к заявкам</Label>
          <div className="mt-1 flex flex-wrap gap-3">
            {kinds.map((kind) => (
              <Checkbox
                key={kind.value}
                isSelected={draft.allowedKinds.includes(kind.value as PurchaseRequestKind)}
                isDisabled={isSaving}
                onChange={(isSelected) => setDraft((current) => ({
                  ...current,
                  allowedKinds: isSelected
                    ? [...current.allowedKinds, kind.value as PurchaseRequestKind]
                    : current.allowedKinds.filter((item) => item !== kind.value),
                }))}
              >
                <Checkbox.Content>
                  <Checkbox.Control>
                    <Checkbox.Indicator />
                  </Checkbox.Control>
                  <span className="text-sm">{kind.label}</span>
                </Checkbox.Content>
              </Checkbox>
            ))}
          </div>
          <p className="text-muted mt-1 text-xs">
            Маршрут предлагается только для отмеченных видов — нужен хотя бы один.
          </p>
        </div>
      </div>

      <TextField className="w-full" isDisabled={isSaving}>
        <Label>Описание — зачем этот маршрут</Label>
        <Input
          fullWidth
          placeholder="Необязательно. Видно только в этой админке"
          value={draft.description ?? ''}
          onChange={(event) => setDraft((current) => ({
            ...current,
            description: event.target.value,
          }))}
        />
      </TextField>

      {preview.length > 0 ? (
        <p className="bg-surface rounded-lg p-3 text-sm">{preview.join(' → ')}</p>
      ) : null}

      {template.updatedAt !== null ? (
        <p className="text-muted text-xs">
          Изменён: {formatDateTimeHumanized(template.updatedAt)}
          {template.updatedBy !== null ? `, ${template.updatedBy.name}` : ''}
        </p>
      ) : null}

      <section className="space-y-3">
        <div>
          <h3 className="text-foreground text-sm font-semibold">Этапы по порядку</h3>
          <p className="text-muted mt-1 text-xs">
            Заявка идёт по этапам сверху вниз. Несколько подписей внутри одного этапа
            собираются одновременно и в любом порядке — этап закрывается, когда собраны все.
          </p>
        </div>

        {draft.stages.length === 0 ? (
          <p className="text-muted text-xs">
            Этапов нет. По такому маршруту заявку подать нельзя.
          </p>
        ) : (
          <ol className="space-y-3">
            {draft.stages.map((stage, stageIndex) => (
              <li key={stage.key} className="border-default-200 space-y-3 rounded-lg border p-3">
                <div className="flex flex-wrap items-start gap-2">
                  <Chip size="sm" color="accent" variant="primary" className="mt-6 text-white">
                    {stageIndex + 1}
                  </Chip>

                  <ChoiceSelect
                    className="min-w-48 flex-1"
                    isDisabled={isSaving}
                    label="Что на этапе делают"
                    noneLabel={null}
                    options={purposes}
                    value={stage.purpose}
                    onChange={(next) => next !== null
                      && changePurpose(stageIndex, next as PurchaseStagePurpose)}
                  />

                  <TextField className="min-w-48 flex-1" isDisabled={isSaving}>
                    <Label>Название этапа</Label>
                    <Input
                      fullWidth
                      placeholder={`По умолчанию: ${labelOf(purposes, stage.purpose)}`}
                      value={stage.title ?? ''}
                      onChange={(event) => patchStage(stageIndex, { title: event.target.value })}
                    />
                  </TextField>

                  <TextField className="w-40" isDisabled={isSaving}>
                    <Label>Время на этап, мин</Label>
                    <Input
                      inputMode="numeric"
                      placeholder="без ограничения"
                      value={stage.reviewMinutes === null ? '' : String(stage.reviewMinutes)}
                      onChange={(event) => {
                        const raw = event.target.value.trim();
                        if (raw === '') {
                          patchStage(stageIndex, { reviewMinutes: null });
                          return;
                        }
                        const minutes = Number.parseInt(raw, 10);
                        if (Number.isFinite(minutes) && minutes >= 1 && minutes <= 525600) {
                          patchStage(stageIndex, { reviewMinutes: minutes });
                        }
                      }}
                    />
                  </TextField>

                  <span className="mt-6 ml-auto flex gap-1">
                    <ButtonIcon
                      label="Выше"
                      size="sm"
                      variant="ghost"
                      isDisabled={stageIndex === 0 || isSaving}
                      onPress={() => setStages((stages) => move(stages, stageIndex, -1))}
                    >
                      <ArrowUp className="size-4" />
                    </ButtonIcon>
                    <ButtonIcon
                      label="Ниже"
                      size="sm"
                      variant="ghost"
                      isDisabled={stageIndex === draft.stages.length - 1 || isSaving}
                      onPress={() => setStages((stages) => move(stages, stageIndex, 1))}
                    >
                      <ArrowDown className="size-4" />
                    </ButtonIcon>
                    <ButtonIcon
                      label="Убрать этап"
                      size="sm"
                      variant="ghost"
                      isDisabled={isSaving}
                      onPress={() => setStages((stages) =>
                        stages.filter((_, position) => position !== stageIndex))}
                    >
                      <TrashBin className="text-danger size-4" />
                    </ButtonIcon>
                  </span>
                </div>

                <Checkbox
                  isSelected={stage.allowsReject}
                  isDisabled={isSaving}
                  onChange={(isSelected) => patchStage(stageIndex, { allowsReject: isSelected })}
                >
                  <Checkbox.Content>
                    <Checkbox.Control>
                      <Checkbox.Indicator />
                    </Checkbox.Control>
                    <span className="text-xs">С этого этапа можно вернуть заявку заявителю</span>
                  </Checkbox.Content>
                </Checkbox>

                <div className="flex flex-wrap gap-4">
                  <Checkbox
                    isSelected={stage.allowsInStock}
                    isDisabled={isSaving}
                    onChange={(isSelected) => patchStage(stageIndex, { allowsInStock: isSelected })}
                  >
                    <Checkbox.Content>
                      <Checkbox.Control>
                        <Checkbox.Indicator />
                      </Checkbox.Control>
                      <span className="text-xs">Отметка «На складе»</span>
                    </Checkbox.Content>
                  </Checkbox>
                  <Checkbox
                    isSelected={stage.allowsExclude}
                    isDisabled={isSaving}
                    onChange={(isSelected) => patchStage(stageIndex, { allowsExclude: isSelected })}
                  >
                    <Checkbox.Content>
                      <Checkbox.Control>
                        <Checkbox.Indicator />
                      </Checkbox.Control>
                      <span className="text-xs">Отметка «Не закупать»</span>
                    </Checkbox.Content>
                  </Checkbox>
                </div>

                <ul className="space-y-2">
                  {stage.tasks.map((task, taskIndex) => (
                    <li key={task.key} className="bg-surface space-y-2 rounded-lg p-2">
                      <div className="flex flex-wrap items-start gap-2">
                        <ChoiceSelect
                          className="min-w-48 flex-1"
                          isDisabled={isSaving}
                          label="Кто закрывает"
                          noneLabel={null}
                          options={assignmentTypes}
                          value={task.assignmentType}
                          onChange={(next) => next !== null && patchTask(stageIndex, taskIndex, {
                            assignmentType: next as PurchaseTaskAssignment,
                            // Код роли живёт в разных полях у ролевой и
                            // динамической задачи — при смене адресата чужое
                            // поле обязано опустеть, иначе уедет и то и другое.
                            roleCode: null,
                            candidateRoleCode: null,
                          })}
                        />

                        {task.assignmentType === 'ROLE' ? (
                          <ChoiceSelect
                            className="min-w-48 flex-1"
                            isDisabled={isSaving}
                            label="Роль"
                            noneLabel="— не выбрано —"
                            options={taskRoles}
                            value={task.roleCode}
                            onChange={(roleCode) => patchTask(stageIndex, taskIndex, { roleCode })}
                          />
                        ) : null}

                        {task.assignmentType === 'DYNAMIC_USERS' ? (
                          <ChoiceSelect
                            className="min-w-48 flex-1"
                            isDisabled={isSaving}
                            label="Из кого выбирает разбирающий"
                            noneLabel="— не выбрано —"
                            options={roles}
                            value={task.candidateRoleCode}
                            onChange={(candidateRoleCode) =>
                              patchTask(stageIndex, taskIndex, { candidateRoleCode })}
                          />
                        ) : null}

                        <ChoiceSelect
                          className="min-w-48 flex-1"
                          isDisabled={isSaving}
                          label="Не закрыть без документа"
                          noneLabel="— не требуется —"
                          options={fileTypes}
                          value={task.requiresFileType}
                          onChange={(requiresFileType) =>
                            patchTask(stageIndex, taskIndex, { requiresFileType })}
                        />

                        <ChoiceSelect
                          className="min-w-48 flex-1"
                          isDisabled={isSaving}
                          label="Договор"
                          noneLabel="— не требуется —"
                          options={PURCHASE_CONTRACT_REVIEW_CHOICES}
                          value={task.contractReview}
                          onChange={(contractReview) =>
                            patchTask(stageIndex, taskIndex, { contractReview })}
                        />

                        <ButtonIcon
                          label="Убрать подпись"
                          size="sm"
                          variant="ghost"
                          className="mt-6"
                          isDisabled={isSaving}
                          onPress={() => patchStage(stageIndex, {
                            tasks: stage.tasks.filter((_, position) => position !== taskIndex),
                          })}
                        >
                          <TrashBin className="text-danger size-4" />
                        </ButtonIcon>
                      </div>

                      <TextField className="w-full md:max-w-sm" isDisabled={isSaving}>
                        <Label>Название подписи</Label>
                        <Input
                          fullWidth
                          placeholder="По умолчанию: название роли"
                          value={task.title ?? ''}
                          onChange={(event) =>
                            patchTask(stageIndex, taskIndex, { title: event.target.value })}
                        />
                      </TextField>

                      {task.assignmentType === 'DYNAMIC_USERS' ? (
                        <p className="text-muted text-xs">
                          Конкретных людей назовёт разбирающий — по подписи с каждого.{' '}
                          <Link
                            href="/purchases/approvers"
                            className="text-accent underline underline-offset-2"
                          >
                            Кому выдана эта роль
                          </Link>
                        </p>
                      ) : null}
                    </li>
                  ))}
                </ul>

                <Button
                  size="sm"
                  variant="ghost"
                  isDisabled={isSaving}
                  onPress={() => patchStage(stageIndex, { tasks: [...stage.tasks, makeTask()] })}
                >
                  <Plus className="size-4" />
                  Ещё подпись на этот этап
                </Button>
              </li>
            ))}
          </ol>
        )}

        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <Button
              size="sm"
              variant="primary"
              isDisabled={isSaving}
              onPress={() => setStages((stages) => withDynamicApprovalStage(stages, poolRole))}
            >
              <Plus className="size-4" />
              Согласанты, которых выберет директор
            </Button>
            <span className="text-muted text-xs">
              Готовый этап согласования: имена подставит разбирающий на разборе заявки.
              Встанет перед отделом закупок.
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              size="sm"
              variant="secondary"
              isDisabled={isSaving}
              onPress={() => setStages((stages) => [...stages, makeStage()])}
            >
              <Plus className="size-4" />
              Добавить этап
            </Button>
            <span className="text-muted text-xs">
              Пустой этап в конец — для всего остального. Порядок меняется стрелками.
            </span>
          </div>
        </div>
      </section>

      <div className="flex flex-wrap items-center justify-end gap-2">
        {!isDirty && !isSaving ? (
          <span className="text-muted text-xs">Сохранять нечего: маршрут не менялся.</span>
        ) : null}
        {isDirty ? (
          <Button
            size="sm"
            variant="ghost"
            isDisabled={isSaving}
            onPress={() => setDraft(toDraft(template))}
          >
            Вернуть как было
          </Button>
        ) : null}
        <Button
          size="sm"
          variant="primary"
          isPending={isSaving}
          isDisabled={isSaving || !isDirty}
          onPress={() => onSave(payload)}
        >
          Сохранить маршрут
        </Button>
      </div>
    </div>
  );
}
