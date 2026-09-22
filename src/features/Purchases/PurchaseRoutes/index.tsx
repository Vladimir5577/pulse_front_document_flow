'use client';

import { ArrowLeft, Copy, Plus, TrashBin } from '@gravity-ui/icons';
import type { Key } from '@heroui/react';
import { Button, Chip, Label, ListBox, Select, Spinner } from '@heroui/react';
import { Widget } from '@heroui-pro/react';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useMemo, useState } from 'react';

import { useConfirm, usePrompt } from '@/components/Dialog';
import { toast } from '@/components/Toast';
import { useAppDispatch } from '@/redux/hooks';
import {
  clonePurchaseRoute,
  createPurchaseRoute,
  deletePurchaseRoute,
  fetchPurchaseRoutes,
  savePurchaseRoute,
  setPurchaseRouteActive,
  setPurchaseRouteDefault,
} from '@/redux/purchases/purchaseRoutesThunk';
import type {
  PurchaseChoice,
  PurchaseRequestKind,
  PurchaseRouteDefault,
  PurchaseRouteSavePayload,
  PurchaseRouteTemplate,
} from '@/types/features/purchases';

import { PurchaseAccessGate } from '../components/PurchaseAccessGate';
import { PURCHASE_NAV_LINK_CLASS } from '../constants';
import { usePurchaseAccess } from '../usePurchaseAccess';

import { PurchaseRouteEditor } from './PurchaseRouteEditor';

/**
 * Справочники для формы редактора — приходят одним запросом вместе с маршрутами.
 *
 * Все значения перечислений даёт сервер, а не фронт: назначения этапов и типы
 * адресатов живут в PHP-энумах, и продублированный здесь список разъехался бы с
 * ними на первом же новом значении.
 */
interface RouteDictionaries {
  kinds: PurchaseChoice[];
  roles: PurchaseChoice[];
  taskRoles: PurchaseChoice[];
  purposes: PurchaseChoice[];
  assignmentTypes: PurchaseChoice[];
  fileTypes: PurchaseChoice[];
}

const EMPTY_DICTIONARIES: RouteDictionaries = {
  kinds: [],
  roles: [],
  taskRoles: [],
  purposes: [],
  assignmentTypes: [],
  fileTypes: [],
};

const TRANSLIT: Record<string, string> = {
  а: 'A', б: 'B', в: 'V', г: 'G', д: 'D', е: 'E', ё: 'E', ж: 'ZH', з: 'Z', и: 'I',
  й: 'Y', к: 'K', л: 'L', м: 'M', н: 'N', о: 'O', п: 'P', р: 'R', с: 'S', т: 'T',
  у: 'U', ф: 'F', х: 'H', ц: 'C', ч: 'CH', ш: 'SH', щ: 'SCH', ъ: '', ы: 'Y', ь: '',
  э: 'E', ю: 'YU', я: 'YA',
};

/**
 * Машинный код из названия: сервер принимает только A-Z, цифры и подчёркивания.
 *
 * Спрашивать код у админа отдельным полем незачем — он нужен логам и выбору
 * маршрута при разборе, а не человеку. Занятый код разводим суффиксом: иначе
 * вторая «Обычная закупка» упиралась бы в отказ сервера.
 */
const codeFromName = (name: string, taken: string[]): string => {
  const base = [...name.toLowerCase()]
    .map((char) => TRANSLIT[char] ?? char)
    .join('')
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 45) || 'ROUTE';

  if (!taken.includes(base)) {
    return base;
  }

  let suffix = 2;
  while (taken.includes(`${base}_${suffix}`)) {
    suffix += 1;
  }

  return `${base}_${suffix}`;
};

/**
 * Маршруты согласования: из каких этапов пойдут новые заявки.
 *
 * Ведёт админ, а не отдел закупок: тот, кто меняет маршрут, решает, кого в
 * закупках вообще спрашивают, — это сильнее любой настройки модуля.
 *
 * Заготовок сколько нужно, а не по одной на вид заявки: вид задаёт лишь маршрут
 * по умолчанию, а разбирающий вправе перевести заявку на другой. Поэтому здесь
 * список заготовок и отдельный блок «что подставлять по умолчанию».
 */
export default function PurchaseRoutes() {
  const dispatch = useAppDispatch();
  const router = useRouter();
  const promptDialog = usePrompt();
  const confirmDialog = useConfirm();
  const { isAdmin, isLoaded: isAccessLoaded } = usePurchaseAccess();

  const [templates, setTemplates] = useState<PurchaseRouteTemplate[]>([]);
  const [defaults, setDefaults] = useState<PurchaseRouteDefault[]>([]);
  const [dictionaries, setDictionaries] = useState<RouteDictionaries>(EMPTY_DICTIONARIES);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [isLoading, setLoading] = useState(true);
  const [isSaving, setSaving] = useState(false);

  const load = useCallback(
    async (selectId?: number) => {
      try {
        const data = await dispatch(fetchPurchaseRoutes());
        setTemplates(data.items);
        setDefaults(data.defaults);
        setDictionaries({
          kinds: data.kinds,
          roles: data.roles,
          taskRoles: data.taskRoles,
          purposes: data.purposes.map((purpose) =>
            purpose.value === 'PAYMENT' ? { ...purpose, label: 'Отдел закупок' } : purpose,
          ),
          assignmentTypes: data.assignmentTypes,
          fileTypes: data.fileTypes,
        });
        setSelectedId((current) => selectId ?? current ?? data.items[0]?.id ?? null);
      } catch {
        // apiFetch показывает toast
      } finally {
        setLoading(false);
      }
    },
    [dispatch],
  );

  useEffect(() => {
    if (!isAdmin) {
      setLoading(false);
      return;
    }
    void load();
  }, [isAdmin, load]);

  const selected = useMemo(
    () => templates.find((template) => template.id === selectedId) ?? null,
    [selectedId, templates],
  );

  /**
   * Сохранить маршрут. Тело собирает редактор и всегда целиком: сервер заменяет
   * маршрут одним запросом. Версия едет вместе с правкой — по ней сервер видит,
   * что админ правил тот маршрут, который открывал, а не затирает чужую правку.
   */
  const save = useCallback(
    async (template: PurchaseRouteTemplate, payload: Omit<PurchaseRouteSavePayload, 'version'>) => {
      setSaving(true);
      try {
        const saved = await dispatch(savePurchaseRoute(template.id, {
          ...payload,
          version: template.version,
        }));

        setTemplates((current) => current.map((item) => (item.id === saved.id ? saved : item)));
        toast.success('Маршрут сохранён — по нему пойдут новые заявки');
      } catch {
        // apiFetch показывает toast
      } finally {
        setSaving(false);
      }
    },
    [dispatch],
  );

  const handleCreate = useCallback(async () => {
    const name = await promptDialog({
      title: 'Новый маршрут',
      label: 'Название',
      placeholder: 'Например: Крупная закупка с охраной',
      confirmLabel: 'Создать',
      required: true,
    });
    if (!name) {
      return;
    }

    setSaving(true);
    try {
      // Скелет рабочего маршрута, а не пустышка: разбор у директора и хвост
      // исполнения. Пустой маршрут сервер не примет, а хвост, забытый админом,
      // означал бы заявку, которая после подписей закрывается сама, минуя оплату
      // и поставку. Согласантов админ добавляет сам — это и есть регламент.
      const created = await dispatch(createPurchaseRoute({
        code: codeFromName(name, templates.map((template) => template.code)),
        name,
        allowedKinds: ['STANDARD'],
        stages: [
          { purpose: 'TRIAGE', tasks: [{ assignmentType: 'ROLE', roleCode: 'DIRECTOR' }] },
          { purpose: 'PAYMENT', tasks: [{ assignmentType: 'ROLE', roleCode: 'PURCHASE_DEPARTMENT' }] },
          { purpose: 'DELIVERY', tasks: [{ assignmentType: 'AUTHOR' }] },
          { purpose: 'CLOSING', tasks: [{ assignmentType: 'ROLE', roleCode: 'PURCHASE_DEPARTMENT' }] },
        ],
      }));
      await load(created.id);
      toast.success('Маршрут создан — добавьте согласантов и включите его');
    } catch {
      // apiFetch показывает toast
    } finally {
      setSaving(false);
    }
  }, [dispatch, load, promptDialog, templates]);

  const handleClone = useCallback(
    async (template: PurchaseRouteTemplate) => {
      const name = await promptDialog({
        title: 'Копия маршрута',
        label: 'Название копии',
        defaultValue: `${template.name} — копия`,
        confirmLabel: 'Создать копию',
        required: true,
      });
      if (!name) {
        return;
      }

      setSaving(true);
      try {
        const copy = await dispatch(clonePurchaseRoute(
          template.id,
          codeFromName(name, templates.map((item) => item.code)),
          name,
        ));
        await load(copy.id);
        toast.success('Копия создана');
      } catch {
        // apiFetch показывает toast
      } finally {
        setSaving(false);
      }
    },
    [dispatch, load, promptDialog, templates],
  );

  const handleToggleActive = useCallback(
    async (template: PurchaseRouteTemplate) => {
      setSaving(true);
      try {
        const saved = await dispatch(setPurchaseRouteActive(template.id, !template.isActive));
        setTemplates((current) => current.map((item) => (item.id === saved.id ? saved : item)));
        toast.success(saved.isActive ? 'Маршрут включён' : 'Маршрут выключен');
      } catch {
        // apiFetch показывает toast
      } finally {
        setSaving(false);
      }
    },
    [dispatch],
  );

  const handleSetDefault = useCallback(
    async (kind: PurchaseRequestKind, templateId: number) => {
      setSaving(true);
      try {
        await dispatch(setPurchaseRouteDefault(kind, templateId));
        await load();
        toast.success('Маршрут по умолчанию назначен');
      } catch {
        // apiFetch показывает toast
      } finally {
        setSaving(false);
      }
    },
    [dispatch, load],
  );

  /** Кому этот маршрут подставляется по умолчанию — показываем в списке. */
  const defaultFor = useCallback(
    (templateId: number): string[] =>
      defaults.filter((item) => item.templateId === templateId).map((item) => item.name),
    [defaults],
  );

  const handleDelete = useCallback(
    async (template: PurchaseRouteTemplate) => {
      const usedFor = defaultFor(template.id);
      const ok = await confirmDialog({
        title: `Удалить маршрут «${template.name}»?`,
        message: usedFor.length > 0
          ? `Сначала удалятся все заявки по этому маршруту, вместе с файлами. Вернуть их нельзя. Маршрут ещё и по умолчанию (${usedFor.join(', ')}) — после удаления такие заявки нельзя будет подать, пока не выберете другой.`
          : 'Сначала удалятся все заявки по этому маршруту, вместе с файлами. Вернуть их нельзя.',
        confirmLabel: 'Удалить',
        danger: true,
      });
      if (!ok) {
        return;
      }

      const nextId = templates.find((item) => item.id !== template.id)?.id ?? null;
      setSaving(true);
      try {
        await dispatch(deletePurchaseRoute(template.id));
        await load();
        setSelectedId(nextId);
        toast.success('Маршрут удалён');
      } catch {
        // apiFetch показывает toast
      } finally {
        setSaving(false);
      }
    },
    [confirmDialog, defaultFor, dispatch, load, templates],
  );

  if (!isAccessLoaded || !isAdmin) {
    return (
      <PurchaseAccessGate
        isLoaded={isAccessLoaded}
        message="Маршруты согласования ведёт администратор."
      />
    );
  }

  return (
    <div className="flex w-full min-w-0 flex-col px-2 pt-3 pb-6 md:px-6">
      <Button
        size="sm"
        variant="ghost"
        className={`mb-3 w-fit shrink-0 ${PURCHASE_NAV_LINK_CLASS}`}
        onPress={() => router.push('/purchases')}
      >
        <ArrowLeft className="size-4" />
        <span>Закупки</span>
      </Button>

      {isLoading ? (
        <div className="flex justify-center py-10">
          <Spinner size="lg" color="accent" />
        </div>
      ) : (
        <div className="grid gap-4 lg:grid-cols-[320px_1fr]">
          <div className="space-y-4">
            {/* Что подставлять при подаче. Вид заявки задаёт кнопка создания, а
                маршрут по умолчанию — этот блок; дальше разбирающий может его
                сменить, если в заявке обнаружилось что-то ещё. */}
            <Widget className="w-full">
              <Widget.Header className="py-3">
                <Widget.Title>По умолчанию</Widget.Title>
              </Widget.Header>
              <Widget.Content className="space-y-3">
                {defaults.map((item) => (
                  <div key={item.kind}>
                    <Select
                      className="w-full"
                      isDisabled={isSaving}
                      value={item.templateId != null ? String(item.templateId) : ''}
                      onChange={(next: Key | null) =>
                        next && void handleSetDefault(item.kind, Number(next))}
                      aria-label={`Маршрут по умолчанию: ${item.name}`}
                    >
                      <Label>{item.name}</Label>
                      <Select.Trigger>
                        <Select.Value />
                        <Select.Indicator />
                      </Select.Trigger>
                      <Select.Popover>
                        <ListBox aria-label="Маршруты согласования">
                          {templates
                            .filter((template) => template.isActive)
                            .map((template) => (
                              <ListBox.Item
                                key={template.id}
                                id={String(template.id)}
                                textValue={template.name}
                              >
                                {template.name}
                                <ListBox.ItemIndicator />
                              </ListBox.Item>
                            ))}
                        </ListBox>
                      </Select.Popover>
                    </Select>
                    {!item.isConfigured ? (
                      <p className={item.kind === 'FAST' ? 'text-muted mt-1 text-xs' : 'text-danger mt-1 text-xs'}>
                        {item.kind === 'FAST'
                          ? 'Быстрые заявки пока подать нельзя: для этого вида нет маршрута. Обычные заявки это не затрагивает.'
                          : 'Заявки этого вида подать нельзя: годного маршрута нет, а типового в коде модуль не держит.'}
                      </p>
                    ) : null}
                  </div>
                ))}
              </Widget.Content>
            </Widget>

            <Widget className="w-full">
              <Widget.Header className="flex h-auto flex-row items-center justify-between py-3">
                <Widget.Title>Маршруты ({templates.length})</Widget.Title>
                <Button size="sm" variant="secondary" isDisabled={isSaving}
                  onPress={() => void handleCreate()}>
                  <Plus className="size-4" />
                  Новая
                </Button>
              </Widget.Header>
              <Widget.Content>
                <ul className="space-y-1">
                  {templates.map((template) => {
                    const usedFor = defaultFor(template.id);

                    return (
                      <li key={template.id}>
                        <button
                          type="button"
                          className={`w-full rounded-lg border p-2 text-left text-sm ${
                            template.id === selectedId ? 'border-accent' : 'border-transparent'
                          } ${template.isActive ? '' : 'opacity-60'}`}
                          onClick={() => setSelectedId(template.id)}
                        >
                          <span className="flex flex-wrap items-center gap-1.5">
                            <span className="font-medium">{template.name}</span>
                            {!template.isActive ? (
                              <Chip size="sm" variant="secondary">выключен</Chip>
                            ) : null}
                          </span>
                          <span className="text-muted block text-xs">
                            {template.stages.length > 0
                              ? `шагов: ${template.stages.length}`
                              : 'шагов нет'}
                            {usedFor.length > 0 ? ` · по умолчанию: ${usedFor.join(', ')}` : ''}
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </Widget.Content>
            </Widget>
          </div>

          {selected === null ? (
            <Widget className="w-full">
              <Widget.Content className="py-10">
                <p className="text-muted text-center text-sm">
                  Маршрутов пока нет. Создайте первый — по его этапам пойдут новые заявки.
                </p>
              </Widget.Content>
            </Widget>
          ) : (
            <Widget className="w-full min-w-0">
              <Widget.Header className="flex h-auto flex-row items-center justify-between gap-2 py-3">
                <Widget.Title>{selected.name}</Widget.Title>
                <span className="flex shrink-0 gap-2">
                  <Button size="sm" variant="ghost" isDisabled={isSaving}
                    onPress={() => void handleClone(selected)}>
                    <Copy className="size-4" />
                    Копия
                  </Button>
                  <Button size="sm" variant="ghost" isDisabled={isSaving} className="text-danger"
                    onPress={() => void handleDelete(selected)}>
                    <TrashBin className="size-4" />
                    Удалить
                  </Button>
                  <Button size="sm" variant="ghost" isDisabled={isSaving}
                    className={selected.isActive ? 'text-danger' : ''}
                    onPress={() => void handleToggleActive(selected)}>
                    {selected.isActive ? 'Выключить' : 'Включить'}
                  </Button>
                </span>
              </Widget.Header>

              <Widget.Content>
                <PurchaseRouteEditor
                  assignmentTypes={dictionaries.assignmentTypes}
                  fileTypes={dictionaries.fileTypes}
                  isSaving={isSaving}
                  kinds={dictionaries.kinds}
                  purposes={dictionaries.purposes}
                  roles={dictionaries.roles}
                  taskRoles={dictionaries.taskRoles}
                  template={selected}
                  onSave={(payload) => void save(selected, payload)}
                />
              </Widget.Content>
            </Widget>
          )}
        </div>
      )}
    </div>
  );
}
