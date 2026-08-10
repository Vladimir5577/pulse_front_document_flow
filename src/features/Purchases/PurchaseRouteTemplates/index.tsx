'use client';

import { ArrowLeft, Plus, TrashBin } from '@gravity-ui/icons';
import { Button, Chip, Input, Label, Spinner, Switch, TextField } from '@heroui/react';
import { EmptyState, Widget } from '@heroui-pro/react';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';

import { useConfirm } from '@/components/Dialog';
import { toast } from '@/components/Toast';
import { apiFetch } from '@/lib/api';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import {
  deletePurchaseRouteTemplate,
  fetchPurchaseRouteTemplates,
  savePurchaseRouteTemplate,
} from '@/redux/purchases/purchasesThunk';
import type { PurchaseRouteTemplate } from '@/types/features/purchases';

import {
  PURCHASE_APPROVER_KIND_CHOICES,
  PURCHASE_APPROVER_ROLE_CHOICES,
  PURCHASE_FILE_TYPE_CHOICES,
  PURCHASE_NAV_LINK_CLASS,
  PURCHASE_ROUTE_TEMPLATE_ROLES,
  PURCHASE_TEMPLATE_PURPOSE_CHOICES,
} from '../constants';

interface UserSearchResult {
  id: number;
  fullName: string;
  profession: string | null;
}

/** Черновик шага в редакторе: id есть только у уже сохранённых. */
interface StepDraft {
  key: string;
  position: number;
  kind: string;
  role: string;
  userId: number | null;
  userName: string;
  title: string;
  requiresFileType: string;
}

interface TemplateDraft {
  id?: number;
  name: string;
  isDefaultFor: string;
  active: boolean;
  steps: StepDraft[];
}

let draftKeySeq = 0;
const nextKey = (): string => `step-${(draftKeySeq += 1)}`;

const toDraft = (template: PurchaseRouteTemplate): TemplateDraft => ({
  id: template.id,
  name: template.name,
  isDefaultFor: template.isDefaultFor ?? '',
  active: template.active,
  steps: template.steps.map((step) => ({
    key: nextKey(),
    position: step.position,
    kind: step.kind,
    role: step.role?.value ?? '',
    userId: step.user?.id ?? null,
    userName: step.user?.name ?? '',
    title: step.title ?? '',
    requiresFileType: step.requiresFileType ?? '',
  })),
});

const emptyDraft = (): TemplateDraft => ({
  name: '',
  isDefaultFor: '',
  active: true,
  // Первым шагом стартового шаблона обязан быть отдел закупок — на этом держатся
  // правка маршрута и отзыв. Подставляем сразу, чтобы не ловить 400 на сохранении.
  steps: [{
    key: nextKey(),
    position: 1,
    kind: 'ROLE',
    role: 'ROLE_PURCHASE_DEPARTMENT',
    userId: null,
    userName: '',
    title: 'Рассмотрение отделом закупок',
    requiresFileType: '',
  }],
});

/** Компактный select: нативный, чтобы не тащить сюда листбоксы ради трёх опций. */
function PlainSelect({
  label,
  value,
  options,
  onChange,
  className,
}: {
  label: string;
  value: string;
  options: readonly { value: string; label: string }[];
  onChange: (value: string) => void;
  className?: string;
}) {
  return (
    <label className={`flex flex-col gap-1 text-xs ${className ?? ''}`}>
      <span className="text-muted">{label}</span>
      <select
        className="border-border bg-surface h-9 rounded-lg border px-2 text-sm"
        value={value}
        onChange={(event) => onChange(event.target.value)}
      >
        {options.map((option) => (
          <option key={option.value} value={option.value}>{option.label}</option>
        ))}
      </select>
    </label>
  );
}

/**
 * Справочник маршрутов согласования.
 *
 * Ради этого экрана всё и затевалось: «завтра добавят бухгалтерию» должно быть
 * строкой в интерфейсе, а не задачей разработчику. Раньше цепочка была зашита
 * в статусы, и новый согласующий означал правку шести мест в коде.
 *
 * Два шаблона стартовые — их выбирают кнопки создания заявки. Остальные лежат
 * заготовками: автор их не видит, применяет отдел закупок на своём шаге.
 */
export default function PurchaseRouteTemplates() {
  const dispatch = useAppDispatch();
  const router = useRouter();
  const confirmDialog = useConfirm();

  const templates = useAppSelector((state) => state.purchases.routeTemplates);
  const loading = useAppSelector((state) => state.purchases.routeTemplatesLoading);
  const loaded = useAppSelector((state) => state.purchases.routeTemplatesLoaded);
  const accessToken = useAppSelector((state) => state.auth.accessToken);
  const userRoles = useAppSelector((state) => state.auth.user?.roles ?? []);
  const canManage = PURCHASE_ROUTE_TEMPLATE_ROLES.some((role) => userRoles.includes(role));

  const [draft, setDraft] = useState<TemplateDraft | null>(null);
  const [saving, setSaving] = useState(false);
  const [userQuery, setUserQuery] = useState('');
  const [userResults, setUserResults] = useState<UserSearchResult[]>([]);
  const [targetStepKey, setTargetStepKey] = useState<string | null>(null);

  useEffect(() => {
    if (canManage && !loaded) {
      void dispatch(fetchPurchaseRouteTemplates());
    }
  }, [canManage, dispatch, loaded]);

  const patchStep = useCallback((key: string, patch: Partial<StepDraft>) => {
    setDraft((prev) => prev && {
      ...prev,
      steps: prev.steps.map((step) => (step.key === key ? { ...step, ...patch } : step)),
    });
  }, []);

  const handleSearchUser = useCallback(async () => {
    const query = userQuery.trim();
    if (query.length < 2) {
      setUserResults([]);
      return;
    }
    try {
      const data = await apiFetch<{ items: UserSearchResult[] }>(
        `/spa/api/documents-flow/users/search?query=${encodeURIComponent(query)}`,
        { credentials: 'include', headers: { Authorization: `Bearer ${accessToken}` } },
      );
      setUserResults(data.items ?? []);
    } catch {
      setUserResults([]);
    }
  }, [accessToken, userQuery]);

  const handleSave = useCallback(async () => {
    if (!draft) return;

    if (!draft.name.trim()) {
      toast.error('Укажите название маршрута');
      return;
    }
    const invalid = draft.steps.find(
      (step) => (step.kind === 'ROLE' && !step.role) || (step.kind === 'USER' && step.userId == null),
    );
    if (invalid) {
      toast.error('У каждого шага должен быть указан адресат: роль или сотрудник');
      return;
    }

    setSaving(true);
    try {
      await dispatch(savePurchaseRouteTemplate({
        id: draft.id,
        name: draft.name.trim(),
        isDefaultFor: (draft.isDefaultFor || null) as PurchaseRouteTemplate['isDefaultFor'],
        active: draft.active,
        steps: draft.steps.map((step) => ({
          position: step.position,
          kind: step.kind,
          role: step.kind === 'ROLE' ? step.role : undefined,
          userId: step.kind === 'USER' ? step.userId ?? undefined : undefined,
          title: step.title.trim() || null,
          requiresFileType: step.requiresFileType || null,
        })),
      }));
      toast.success('Маршрут сохранён');
      setDraft(null);
    } catch {
      // apiFetch показывает toast: там же придут ошибки валидации бэка —
      // «уже есть стартовый шаблон», «первый шаг не отдел закупок»,
      // «у роли нет ни одного носителя»
    } finally {
      setSaving(false);
    }
  }, [dispatch, draft]);

  const handleDelete = useCallback(async (template: PurchaseRouteTemplate) => {
    const ok = await confirmDialog({
      title: `Удалить маршрут «${template.name}»?`,
      message: 'Заявки, которые уже идут по нему, не пострадают — их маршрут скопирован в саму заявку.',
      confirmLabel: 'Удалить',
    });
    if (!ok) return;

    try {
      await dispatch(deletePurchaseRouteTemplate(template.id));
      toast.success('Маршрут удалён');
    } catch {
      // 409 приходит, если на шаблон уже ссылаются заявки — тогда его надо
      // деактивировать, а не удалять
    }
  }, [confirmDialog, dispatch]);

  if (!canManage) {
    return (
      <div className="p-4 text-sm text-danger">
        Недостаточно прав для управления маршрутами согласования.
      </div>
    );
  }

  return (
    <div className="flex w-full min-w-0 flex-col px-2 pt-3 pb-0 md:px-6">
      <Button
        size="sm"
        variant="ghost"
        className={`mb-3 w-fit shrink-0 ${PURCHASE_NAV_LINK_CLASS}`}
        onPress={() => router.push('/purchases')}
      >
        <ArrowLeft className="size-4" />
        <span>Закупки</span>
      </Button>

      <Widget className="w-full">
        <Widget.Header className="flex h-auto flex-row items-center justify-between py-3">
          <Widget.Title>Маршруты согласования</Widget.Title>
          <Button variant="primary" size="sm" onPress={() => setDraft(emptyDraft())}>
            <Plus className="size-4" /> Добавить маршрут
          </Button>
        </Widget.Header>

        <Widget.Content className="space-y-4">
          <Widget.Description>
            Кто и в каком порядке согласует заявку. Два маршрута стартовые — их выбирают кнопки
            «Быстрая заявка» и «Создать заявку». Остальные это заготовки: автор их не видит,
            отдел закупок применяет их вручную на своём шаге. Шаг директора от порога суммы
            добавляется сам и удалить его нельзя.
          </Widget.Description>

          {loading && templates.length === 0 ? (
            <div className="flex justify-center py-16"><Spinner size="lg" color="accent" /></div>
          ) : null}

          {!loading && templates.length === 0 ? (
            <EmptyState>
              <EmptyState.Header>
                <EmptyState.Title>Маршрутов пока нет</EmptyState.Title>
                <EmptyState.Description>
                  Пока нет стартовых маршрутов, подать заявку не получится: сервер откажет
                  с ошибкой «не настроен маршрут». Заведите «Быструю» и «Обычную».
                </EmptyState.Description>
              </EmptyState.Header>
            </EmptyState>
          ) : null}

          <ul className="space-y-3">
            {templates.map((template) => (
              <li key={template.id} className="rounded-xl border p-3">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-medium">{template.name}</span>
                  {template.isDefaultFor === 'FAST' ? (
                    <Chip size="sm" color="accent" variant="primary" className="text-white">быстрая по умолчанию</Chip>
                  ) : null}
                  {template.isDefaultFor === 'STANDARD' ? (
                    <Chip size="sm" color="accent" variant="primary" className="text-white">обычная по умолчанию</Chip>
                  ) : null}
                  {template.isDefaultFor === null ? (
                    <Chip size="sm" color="default" variant="primary">заготовка</Chip>
                  ) : null}
                  {!template.active ? (
                    <Chip size="sm" color="warning" variant="primary" className="text-white">выключен</Chip>
                  ) : null}

                  <span className="ml-auto flex gap-2">
                    <Button size="sm" variant="secondary" onPress={() => setDraft(toDraft(template))}>
                      Изменить
                    </Button>
                    <Button size="sm" variant="ghost" onPress={() => void handleDelete(template)}>
                      <TrashBin className="size-4" />
                    </Button>
                  </span>
                </div>

                <p className="text-muted mt-2 text-xs">
                  {template.steps.length === 0
                    ? 'Шагов нет'
                    : template.steps
                      .map((step) => step.title ?? step.role?.label ?? step.user?.name ?? '—')
                      .join(' → ')}
                </p>
              </li>
            ))}
          </ul>
        </Widget.Content>
      </Widget>

      {draft ? (
        <Widget className="mt-4 w-full">
          <Widget.Header className="py-3">
            <Widget.Title>{draft.id ? 'Изменение маршрута' : 'Новый маршрут'}</Widget.Title>
          </Widget.Header>
          <Widget.Content className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <TextField className="w-full">
                <Label>Название</Label>
                <Input
                  fullWidth
                  placeholder="Например: Маршрут с бухгалтерией"
                  value={draft.name}
                  onChange={(event) => setDraft({ ...draft, name: event.target.value })}
                />
              </TextField>
              <PlainSelect
                label="Назначение"
                value={draft.isDefaultFor}
                options={PURCHASE_TEMPLATE_PURPOSE_CHOICES}
                onChange={(value) => setDraft({ ...draft, isDefaultFor: value })}
              />
            </div>

            <div className="flex items-center gap-3">
              <Switch
                aria-label="Активен"
                isSelected={draft.active}
                onChange={(next) => setDraft({ ...draft, active: next })}
              >
                <Switch.Content>
                  <Switch.Control><Switch.Thumb /></Switch.Control>
                </Switch.Content>
              </Switch>
              <span className="text-sm">Активен</span>
            </div>

            <div className="space-y-2">
              <p className="text-muted text-xs">
                Одинаковый номер этапа = шаги идут параллельно, ждём всех. Разный — по очереди.
              </p>

              {draft.steps.map((step) => (
                <div key={step.key} className="flex flex-wrap items-end gap-2 rounded-lg border p-2">
                  <label className="flex w-16 flex-col gap-1 text-xs">
                    <span className="text-muted">Этап</span>
                    <input
                      type="number"
                      min={1}
                      className="border-border bg-surface h-9 w-full rounded-lg border px-2 text-sm"
                      value={step.position}
                      onChange={(event) => patchStep(step.key, { position: Math.max(1, Number(event.target.value) || 1) })}
                    />
                  </label>

                  <PlainSelect
                    label="Адресат"
                    className="w-52"
                    value={step.kind}
                    options={PURCHASE_APPROVER_KIND_CHOICES}
                    onChange={(value) => patchStep(step.key, { kind: value })}
                  />

                  {step.kind === 'ROLE' ? (
                    <PlainSelect
                      label="Роль"
                      className="w-56"
                      value={step.role}
                      options={[{ value: '', label: '— выберите —' }, ...PURCHASE_APPROVER_ROLE_CHOICES]}
                      onChange={(value) => patchStep(step.key, { role: value })}
                    />
                  ) : null}

                  {step.kind === 'USER' ? (
                    <div className="flex flex-col gap-1 text-xs">
                      <span className="text-muted">Сотрудник</span>
                      <div className="flex items-center gap-2">
                        <span className="text-sm">{step.userName || 'не выбран'}</span>
                        <Button size="sm" variant="secondary" onPress={() => { setTargetStepKey(step.key); setUserQuery(''); setUserResults([]); }}>
                          Выбрать
                        </Button>
                      </div>
                    </div>
                  ) : null}

                  <TextField className="w-56">
                    <Label>Подпись шага</Label>
                    <Input
                      fullWidth
                      placeholder="Договор и документы"
                      value={step.title}
                      onChange={(event) => patchStep(step.key, { title: event.target.value })}
                    />
                  </TextField>

                  <PlainSelect
                    label="Требует файл"
                    className="w-52"
                    value={step.requiresFileType}
                    options={[{ value: '', label: '— не требует —' }, ...PURCHASE_FILE_TYPE_CHOICES]}
                    onChange={(value) => patchStep(step.key, { requiresFileType: value })}
                  />

                  <Button
                    size="sm"
                    variant="ghost"
                    onPress={() => setDraft({ ...draft, steps: draft.steps.filter((s) => s.key !== step.key) })}
                  >
                    <TrashBin className="size-4" />
                  </Button>
                </div>
              ))}

              <Button
                size="sm"
                variant="secondary"
                onPress={() => setDraft({
                  ...draft,
                  steps: [...draft.steps, {
                    key: nextKey(),
                    position: Math.max(0, ...draft.steps.map((s) => s.position)) + 1,
                    kind: 'ROLE',
                    role: '',
                    userId: null,
                    userName: '',
                    title: '',
                    requiresFileType: '',
                  }],
                })}
              >
                <Plus className="size-4" /> Добавить шаг
              </Button>
            </div>

            {targetStepKey ? (
              <div className="space-y-2 rounded-lg border p-3">
                <div className="flex items-end gap-2">
                  <TextField className="flex-1">
                    <Label>Поиск сотрудника</Label>
                    <Input
                      fullWidth
                      placeholder="Фамилия, минимум 2 символа"
                      value={userQuery}
                      onChange={(event) => setUserQuery(event.target.value)}
                      onKeyDown={(event) => {
                        if (event.key === 'Enter') {
                          event.preventDefault();
                          void handleSearchUser();
                        }
                      }}
                    />
                  </TextField>
                  <Button size="sm" variant="secondary" onPress={() => void handleSearchUser()}>Найти</Button>
                  <Button size="sm" variant="ghost" onPress={() => setTargetStepKey(null)}>Закрыть</Button>
                </div>
                <ul className="flex flex-wrap gap-1.5">
                  {userResults.map((user) => (
                    <li key={user.id}>
                      <Button
                        size="sm"
                        variant="secondary"
                        onPress={() => {
                          patchStep(targetStepKey, { userId: user.id, userName: user.fullName });
                          setTargetStepKey(null);
                        }}
                      >
                        {user.fullName}
                      </Button>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
          </Widget.Content>
          <Widget.Footer className="justify-end gap-2">
            <Button variant="ghost" onPress={() => setDraft(null)}>Отмена</Button>
            <Button variant="primary" isPending={saving} onPress={() => void handleSave()}>Сохранить</Button>
          </Widget.Footer>
        </Widget>
      ) : null}
    </div>
  );
}
