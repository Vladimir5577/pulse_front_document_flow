'use client';

import { ArrowDownToLine, ArrowLeft, ArrowRight, ChevronDown, Comment as CommentIcon, Printer, TrashBin } from '@gravity-ui/icons';
import type { Key } from '@heroui/react';
import { Button, Chip, Input, Label, ListBox, Modal, Select, Spinner, Switch, Table, TextArea, TextField } from '@heroui/react';
import { Widget } from '@heroui-pro/react';
import { useRouter } from 'next/navigation';
import { Fragment, useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { ButtonIcon } from '@/components/ButtonIcon';
import { useConfirm, usePrompt } from '@/components/Dialog';
import { toast } from '@/components/Toast';
import { downloadAuthedFile } from '@/lib/download';
import { cn, formatDate, formatDateTimeHumanized } from '@/lib/utils';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import {
  addPurchaseComment,
  classifyPurchase,
  decidePurchaseTask,
  deletePurchase,
  deletePurchaseFile,
  fetchPurchaseDetail,
  revokePurchaseTask,
  transitionPurchase,
  updatePurchaseSourcing,
  uploadPurchaseFile,
} from '@/redux/purchases/purchasesThunk';
import { fetchPurchaseCategories } from '@/redux/purchases/purchaseCategoriesThunk';
import type {
  PurchaseCategory,
  PurchaseDetail as PurchaseDetailType,
  PurchaseHistoryEntry,
  PurchaseItem,
} from '@/types/features/purchases';

import { PurchaseStepper } from './components/PurchaseStepper';
import { StatusChip } from './components/StatusChip';
import { UrgencyChip } from './components/UrgencyChip';
import {
  PURCHASE_FILE_TYPE_CHOICES,
  PURCHASE_LAW_CHOICES,
  PURCHASE_METHOD_CHOICES,
} from './constants';
import { buildPurchaseMemoHtml, downloadPurchaseMemo } from './printPurchaseMemo';
import { formatPurchaseAmount, formatPurchaseNumber, isPurchaseOverdue } from './utils';

interface PurchaseDetailProps {
  purchaseId: number;
}

type FeedEntry = {
  key: string;
  kind: 'history' | 'comment';
  authorName: string;
  text: string;
  comment: string | null;
  createdAt: string | null;
};

/**
 * Строка ленты. Основной текст — код события, а не смена статуса: почти всё
 * согласование идёт внутри одного ON_APPROVAL, и по статусам лента выглядела бы
 * как «На согласовании → На согласовании». Статусы дописываем, только если они
 * действительно поменялись.
 */
function describeHistoryEntry(entry: PurchaseHistoryEntry): string {
  const from = entry.fromStatus;
  const movedStatus = from !== null && from.value !== entry.toStatus.value;

  if (entry.action === null) {
    // Записи, сделанные до появления кода события
    return movedStatus ? `${from.label} → ${entry.toStatus.label}` : entry.toStatus.label;
  }

  return movedStatus
    ? `${entry.action.label} · ${from.label} → ${entry.toStatus.label}`
    : entry.action.label;
}

function buildActivityFeed(detail: PurchaseDetailType): FeedEntry[] {
  const history: FeedEntry[] = detail.history.map((entry) => ({
    key: `h-${entry.id}`,
    kind: 'history',
    authorName: entry.user?.name ?? '—',
    text: describeHistoryEntry(entry),
    comment: entry.comment,
    createdAt: entry.createdAt,
  }));

  const comments: FeedEntry[] = detail.comments.map((comment) => ({
    key: `c-${comment.id}`,
    kind: 'comment',
    authorName: comment.author?.name ?? '—',
    text: comment.text,
    comment: null,
    createdAt: comment.createdAt,
  }));

  return [...history, ...comments].sort((a, b) =>
    (b.createdAt ?? '').localeCompare(a.createdAt ?? ''),
  );
}

const OTHER_CATEGORY_ID = 0;

function groupPurchaseItems(
  items: PurchaseItem[],
  categories: PurchaseCategory[],
): { categoryId: number; categoryName: string; items: PurchaseItem[] }[] {
  const order: number[] = [];
  const byId = new Map<number, PurchaseItem[]>();

  for (const item of items) {
    const category = item.categoryItemId
      ? categories.find((entry) =>
          entry.items.some((catalogItem) => catalogItem.id === item.categoryItemId),
        )
      : undefined;
    const id = category?.id ?? OTHER_CATEGORY_ID;
    if (!byId.has(id)) {
      order.push(id);
      byId.set(id, []);
    }
    byId.get(id)!.push(item);
  }

  return order.map((id) => ({
    categoryId: id,
    categoryName:
      id === OTHER_CATEGORY_ID
        ? 'Прочее'
        : (categories.find((entry) => entry.id === id)?.name ?? 'Прочее'),
    items: byId.get(id)!,
  }));
}

export function PurchaseDetail({ purchaseId }: PurchaseDetailProps) {
  const dispatch = useAppDispatch();
  const router = useRouter();
  const confirmDialog = useConfirm();
  const promptDialog = usePrompt();
  const { detail, detailLoading, detailError, actionLoading } = useAppSelector((state) => state.purchases);

  const currentUserId = useAppSelector((state) => state.auth.user?.id ?? null);
  const categories = useAppSelector((state) => state.purchases.categories);
  const categoriesLoaded = useAppSelector((state) => state.purchases.categoriesLoaded);

  const [commentText, setCommentText] = useState('');
  const [uploadPending, setUploadPending] = useState(false);
  /* Пусто — тип ещё не выбирали руками. Подставляем тот, которого ждёт активная
     задача маршрута: задача «Договор и документы» не закроется без файла CONTRACT,
     и если залить его как «Прочее», заявка встанет намертво. Стадия договора —
     свойство задачи, а не статуса: статуса CONTRACT_PENDING нет. */
  const [uploadType, setUploadType] = useState('');
  const requiredFileType = detail?.stages
    .flatMap((stage) => stage.tasks)
    .find((task) => task.isActive && task.requiresFileType)?.requiresFileType ?? null;
  const effectiveUploadType = uploadType || requiredFileType || 'OTHER';
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Классификация (правит отдел закупок на рассмотрении)
  const [classifyDraft, setClassifyDraft] = useState({ categoryId: '', law: '', method: '' });
  const [classifySaving, setClassifySaving] = useState(false);

  /* Ресёрч: поставщик и реальные цены. Правит отдел закупок на своём этапе —
     до подписей бухгалтерии, юристов, замов и директора, потому что подписывают
     они именно эти цифры. Ключ в prices — id позиции. */
  const [sourcingDraft, setSourcingDraft] = useState<{
    supplier: string;
    prices: Record<number, string>;
  }>({ supplier: '', prices: {} });
  const [sourcingSaving, setSourcingSaving] = useState(false);
  const [collapsedCategoryIds, setCollapsedCategoryIds] = useState<number[]>([]);
  const [memoOpen, setMemoOpen] = useState(false);
  const memoFrameRef = useRef<HTMLIFrameElement>(null);

  useEffect(() => {
    void dispatch(fetchPurchaseDetail(purchaseId));
  }, [dispatch, purchaseId]);

  useEffect(() => {
    if (!categoriesLoaded) {
      void dispatch(fetchPurchaseCategories());
    }
  }, [categoriesLoaded, dispatch]);

  useEffect(() => {
    if (detail && detail.id === purchaseId) {
      setClassifyDraft({
        categoryId: detail.category ? String(detail.category.id) : '',
        // Закон по умолчанию 223-ФЗ: автор его не заполняет, а у заявок,
        // созданных до этого правила, поле пустое.
        law: detail.law?.value ?? 'FZ_223',
        method: detail.method?.value ?? '',
      });

      const prices: Record<number, string> = {};
      for (const item of detail.items) {
        if (item.id !== null) {
          prices[item.id] = String(Number(item.estimatedPrice));
        }
      }
      setSourcingDraft({ supplier: detail.supplier ?? '', prices });
    }
  }, [detail, purchaseId]);

  /**
   * Задача, по которой я вправе решать прямо сейчас. Не «моя строка в списке
   * согласантов», а именно активная задача: до своей очереди кнопок нет.
   * Роль читается из самой задачи, поэтому проверка одна на все роли.
   */
  const myTask = useMemo(
    () =>
      detail?.stages
        .flatMap((stage) => stage.tasks)
        .find((task) => task.id === detail.actions.activeTaskId) ?? null,
    [detail],
  );

  /**
   * Этап моей задачи. Нужен ради формулировки кнопки: оплату и поставку
   * закрывают той же ручкой, что и подпись, но «согласовать оплату» — не то, что
   * там делают.
   */
  const myStage = useMemo(
    () => detail?.stages.find((stage) => stage.tasks.some((task) => task.id === myTask?.id)) ?? null,
    [detail, myTask],
  );

  const feed = useMemo(() => (detail ? buildActivityFeed(detail) : []), [detail]);

  const groupedItems = useMemo(() => {
    if (!detail) {
      return [];
    }
    const groups = groupPurchaseItems(detail.items, categories);
    return groups.map((group, groupIndex) => {
      const priorCount = groups
        .slice(0, groupIndex)
        .reduce((sum, entry) => sum + entry.items.length, 0);
      return {
        ...group,
        rows: group.items.map((item, lineIndex) => ({
          item,
          index: priorCount + lineIndex + 1,
        })),
      };
    });
  }, [categories, detail]);

  const showItemGroups = groupedItems.some((group) => group.categoryId !== OTHER_CATEGORY_ID);

  const memoHtml = useMemo(
    () =>
      detail
        ? buildPurchaseMemoHtml(detail, groupedItems, showItemGroups, { toolbar: false })
        : '',
    [detail, groupedItems, showItemGroups],
  );

  const toggleItemCategory = useCallback((id: number) => {
    setCollapsedCategoryIds((prev) =>
      prev.includes(id) ? prev.filter((entry) => entry !== id) : [...prev, id],
    );
  }, []);

  const lastRejectComment = useMemo(() => {
    if (!detail || detail.status.value !== 'REJECTED') {
      return null;
    }
    const entry = [...detail.history].reverse().find((h) => h.toStatus.value === 'REJECTED');
    return entry?.comment ?? null;
  }, [detail]);

  const runTransition = useCallback(
    async (action: Parameters<typeof transitionPurchase>[1], body?: Record<string, unknown>, successMessage?: string) => {
      try {
        await dispatch(transitionPurchase(purchaseId, action, body));
        if (successMessage) {
          toast.success(successMessage);
        }
      } catch {
        // apiFetch показывает toast
      }
    },
    [dispatch, purchaseId],
  );

  const handleSubmit = useCallback(async () => {
    const ok = await confirmDialog({
      title: 'Отправить заявку в отдел закупок?',
      confirmLabel: 'Отправить',
    });
    if (ok) {
      await runTransition('submit', undefined, 'Заявка отправлена в отдел закупок');
    }
  }, [confirmDialog, runTransition]);

  /**
   * Согласовать свою задачу. Решение необратимо: этап закроется и следующим
   * участникам уйдут уведомления. Снять можно только собственную подпись и
   * только до исполнения, поэтому подтверждение обязательно.
   */
  const handleApproveTask = useCallback(async () => {
    if (!myTask) return;
    const ok = await confirmDialog({
      title: 'Согласовать?',
      message: 'Отменить согласование потом нельзя — заявка уйдёт дальше по маршруту.',
      confirmLabel: 'Согласовать',
    });
    if (!ok) return;

    try {
      await dispatch(decidePurchaseTask(purchaseId, myTask.id, 'approve'));
      toast.success('Согласовано');
    } catch {
      // apiFetch показывает toast
    }
  }, [confirmDialog, dispatch, myTask, purchaseId]);

  const handleRejectTask = useCallback(async () => {
    if (!myTask) return;
    const comment = await promptDialog({
      title: 'Вернуть на доработку',
      label: 'Комментарий для автора (обязательно)',
      placeholder: 'Что нужно исправить?',
      confirmLabel: 'Вернуть',
      required: true,
    });
    if (!comment) return;

    try {
      await dispatch(decidePurchaseTask(purchaseId, myTask.id, 'reject', comment));
      toast.success('Заявка возвращена на доработку');
    } catch {
      // apiFetch показывает toast
    }
  }, [dispatch, myTask, promptDialog, purchaseId]);

  /**
   * Вернуть заявку на этап ресёрча. Отдельно от «вернуть на доработку»: те, кто
   * идёт после закупок, бракуют пакет документов, а не саму заявку — автор этих
   * документов не готовил и починить их не может.
   */
  const handleReturnToSourcing = useCallback(async () => {
    if (!myTask) return;
    const comment = await promptDialog({
      title: 'Вернуть в отдел закупок',
      label: 'Что переделать (обязательно)',
      placeholder: 'Что не так с документами или ценами?',
      confirmLabel: 'Вернуть в закупки',
      required: true,
    });
    if (!comment) return;

    try {
      await dispatch(decidePurchaseTask(purchaseId, myTask.id, 'return', comment));
      toast.success('Заявка возвращена в отдел закупок');
    } catch {
      // apiFetch показывает toast
    }
  }, [dispatch, myTask, promptDialog, purchaseId]);

  /**
   * Снять свою подпись — только собственную и только пока заявка не ушла в
   * исполнение; право на это отдаёт бэкенд в actions. Сгорают и все
   * согласования, полученные после.
   */
  const handleRevokeTask = useCallback(async () => {
    const taskId = detail?.actions.revokableTaskId;
    if (taskId == null) return;

    const ok = await confirmDialog({
      title: 'Снять своё согласование?',
      message: 'Сгорят и все согласования, полученные после вашего. Участникам уйдут уведомления.',
      confirmLabel: 'Снять',
    });
    if (!ok) return;

    try {
      await dispatch(revokePurchaseTask(purchaseId, taskId));
      toast.success('Согласование снято');
    } catch {
      // apiFetch показывает toast
    }
  }, [confirmDialog, detail?.actions.revokableTaskId, dispatch, purchaseId]);

  const handleClassifySave = useCallback(async () => {
    setClassifySaving(true);
    try {
      await dispatch(classifyPurchase(purchaseId, {
        categoryId: classifyDraft.categoryId ? Number(classifyDraft.categoryId) : null,
        law: classifyDraft.law || null,
        method: classifyDraft.method || null,
      }));
      toast.success('Классификация сохранена');
    } catch {
      // apiFetch показывает toast
    } finally {
      setClassifySaving(false);
    }
  }, [classifyDraft, dispatch, purchaseId]);

  /* Пустое поле цены — «не менял», а не «ноль»: отправив пустую строку, мы
     получили бы отказ сервера на позицию, которую никто не трогал. */
  const handleSourcingSave = useCallback(async () => {
    if (!detail) {
      return;
    }

    const prices = detail.items.flatMap((item) => {
      if (item.id === null) {
        return [];
      }
      const price = (sourcingDraft.prices[item.id] ?? '').trim().replace(',', '.');

      return price === '' ? [] : [{ id: item.id, estimatedPrice: price }];
    });

    setSourcingSaving(true);
    try {
      await dispatch(updatePurchaseSourcing(purchaseId, {
        supplier: sourcingDraft.supplier.trim() || null,
        items: prices,
      }));
      toast.success('Поставщик и цены сохранены');
    } catch {
      // apiFetch показывает toast
    } finally {
      setSourcingSaving(false);
    }
  }, [detail, dispatch, purchaseId, sourcingDraft]);

  const handleCancel = useCallback(async () => {
    const ok = await confirmDialog({
      title: 'Отменить заявку?',
      message: 'Заявка перейдёт в статус «Отменено». Это действие необратимо.',
      confirmLabel: 'Отменить заявку',
      danger: true,
    });
    if (ok) {
      await runTransition('cancel', undefined, 'Заявка отменена');
    }
  }, [confirmDialog, runTransition]);

  const handleDelete = useCallback(async () => {
    const ok = await confirmDialog({
      title: 'Удалить черновик?',
      message: 'Черновик будет удалён безвозвратно.',
      confirmLabel: 'Удалить',
      danger: true,
    });
    if (!ok) {
      return;
    }
    try {
      await dispatch(deletePurchase(purchaseId));
      toast.success('Черновик удалён');
      router.push('/purchases');
    } catch {
      // apiFetch показывает toast
    }
  }, [confirmDialog, dispatch, purchaseId, router]);

  const handleTogglePriority = useCallback(async () => {
    if (!detail) {
      return;
    }
    const next = detail.priority.value === 'URGENT' ? 'NORMAL' : 'URGENT';
    await runTransition('priority', { priority: next },
      next === 'URGENT' ? 'Заявка отмечена срочной' : 'Срочность снята');
  }, [detail, runTransition]);

  const handleAddComment = useCallback(async () => {
    const text = commentText.trim();
    if (!text) {
      return;
    }
    try {
      await dispatch(addPurchaseComment(purchaseId, text));
      setCommentText('');
      toast.success('Комментарий добавлен');
    } catch {
      // apiFetch показывает toast
    }
  }, [commentText, dispatch, purchaseId]);

  const handleUploadFile = useCallback(async (file: File | null) => {
    if (!file) {
      return;
    }
    setUploadPending(true);
    try {
      await dispatch(uploadPurchaseFile(purchaseId, file, effectiveUploadType));
      toast.success('Файл загружен');
    } catch {
      // apiFetch показывает toast
    } finally {
      setUploadPending(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  }, [dispatch, purchaseId, effectiveUploadType]);

  const handleDeleteFile = useCallback(async (fileId: number) => {
    const ok = await confirmDialog({
      title: 'Удалить файл?',
      confirmLabel: 'Удалить',
      danger: true,
    });
    if (!ok) {
      return;
    }
    try {
      await dispatch(deletePurchaseFile(purchaseId, fileId));
      toast.success('Файл удалён');
    } catch {
      // apiFetch показывает toast
    }
  }, [confirmDialog, dispatch, purchaseId]);

  // Ролевого гейта нет: приглашённый согласант может не иметь закупочных ролей,
  // право на просмотр решает бэкенд (voter) — при отказе придёт detailError.
  if (detailLoading && detail === null) {
    return (
      <div className="flex justify-center py-16">
        <Spinner size="lg" color="accent" />
      </div>
    );
  }

  if (detailError) {
    return (
      <div className="p-4 text-sm text-danger" role="alert">
        {detailError}
      </div>
    );
  }

  if (!detail) {
    return <div className="p-4 text-sm">Заявка не найдена.</div>;
  }

  const { actions } = detail;
  const overdue = isPurchaseOverdue(detail.dueDate, detail.status.value);

  return (
    <div className="space-y-4 p-2 md:p-6">
      <div className="flex flex-wrap items-center gap-2">
        <Button size="sm" variant="secondary" onPress={() => router.push('/purchases')}>
          <ArrowLeft className="size-4" /> Назад к списку
        </Button>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <h1 className="text-xl font-semibold">Заявка №{detail.id}</h1>
        <ButtonIcon
          label="Печатная форма"
          size="sm"
          variant="ghost"
          onPress={() => setMemoOpen(true)}
        >
          <Printer className="size-4" />
        </ButtonIcon>
        <ButtonIcon
          label="Скачать служебную записку"
          size="sm"
          variant="ghost"
          onPress={() => downloadPurchaseMemo(memoHtml, detail.id)}
        >
          <ArrowDownToLine className="size-4" />
        </ButtonIcon>
        <StatusChip status={detail.status} />
        <UrgencyChip priority={detail.priority} />
      </div>

      <Modal.Backdrop isOpen={memoOpen} onOpenChange={setMemoOpen}>
        <Modal.Container>
          <Modal.Dialog className="max-w-4xl">
            <Modal.CloseTrigger />
            <Modal.Header className="flex-row items-center gap-2 pr-10">
              <Modal.Heading className="min-w-0 flex-1">Служебная записка</Modal.Heading>
              <div className="flex shrink-0 items-center gap-2">
                <Button
                  size="sm"
                  variant="secondary"
                  onPress={() => downloadPurchaseMemo(memoHtml, detail.id)}
                >
                  <ArrowDownToLine className="size-4" /> Скачать
                </Button>
                <Button
                  size="sm"
                  variant="primary"
                  onPress={() => memoFrameRef.current?.contentWindow?.print()}
                >
                  <Printer className="size-4" /> Печать
                </Button>
              </div>
            </Modal.Header>
            <Modal.Body>
              <iframe
                ref={memoFrameRef}
                title="Служебная записка"
                srcDoc={memoHtml}
                className="h-[75vh] w-full rounded-md bg-white"
              />
            </Modal.Body>
          </Modal.Dialog>
        </Modal.Container>
      </Modal.Backdrop>

      {detail.status.value === 'REJECTED' ? (
        <div className="rounded-lg border border-danger bg-danger-50 p-4 text-sm" role="alert">
          <div className="font-medium text-danger">Возвращено на доработку</div>
          {lastRejectComment ? (
            <div className="mt-1 whitespace-pre-wrap">{lastRejectComment}</div>
          ) : null}
          {actions.canEdit ? (
            <Button
              className="mt-3"
              size="sm"
              variant="primary"
              onPress={() => router.push(`/purchases/${detail.id}/edit`)}
            >
              Исправить и подать заново
            </Button>
          ) : null}
        </div>
      ) : null}

      {detail.status.value === 'CANCELLED' ? (
        <div className="rounded-lg border p-4 text-sm text-muted" role="alert">
          Заявка отменена.
        </div>
      ) : null}

      <Widget className="w-full">
        <Widget.Content className="space-y-6 py-5">
          <PurchaseStepper stages={detail.stages} status={detail.status.value} />

          <dl className="grid gap-3 sm:grid-cols-[180px_1fr]">
            <dt className="text-muted text-sm">Название</dt>
            <dd className="font-medium">{detail.title}</dd>

            <dt className="text-muted text-sm">Департамент</dt>
            <dd>{detail.organization.name ?? '—'}</dd>

            <dt className="text-muted text-sm">Автор</dt>
            <dd>{detail.createdBy?.name ?? '—'}</dd>

            <dt className="text-muted text-sm">Исполнитель</dt>
            <dd>{detail.executor?.name ?? '—'}</dd>

            {/* Результат ресёрча отдела закупок: автор поставщика не знает */}
            <dt className="text-muted text-sm">Поставщик</dt>
            <dd>{detail.supplier ?? '—'}</dd>

            <dt className="text-muted text-sm">Срок поставки</dt>
            <dd className={overdue ? 'text-danger font-medium' : ''}>
              {detail.dueDate ? formatDate(detail.dueDate) : '—'}
              {overdue ? ' (просрочено)' : ''}
            </dd>

            <dt className="text-muted text-sm">Сумма</dt>
            <dd className="text-base font-semibold">{formatPurchaseAmount(detail.totalAmount)}</dd>

            <dt className="text-muted text-sm">Категория</dt>
            <dd>{detail.category?.name ?? '—'}</dd>

            <dt className="text-muted text-sm">Закон</dt>
            <dd>{detail.law?.label ?? '—'}</dd>

            <dt className="text-muted text-sm">Категория закупки</dt>
            <dd>{detail.method?.label ?? '—'}</dd>

            {detail.description ? (
              <>
                <dt className="text-muted text-sm">Описание</dt>
                <dd className="whitespace-pre-wrap">{detail.description}</dd>
              </>
            ) : null}

            {detail.technicalSpec ? (
              <>
                <dt className="text-muted text-sm">Техническое задание</dt>
                <dd className="whitespace-pre-wrap">{detail.technicalSpec}</dd>
              </>
            ) : null}

          </dl>

          {actions.canClassify ? (
            <div className="space-y-3 rounded-lg border p-4">
              <div className="text-sm font-medium">Классификация (заполняет отдел закупок)</div>
              <div className="grid gap-3 md:grid-cols-3">
                <Select
                  className="w-full"
                  value={classifyDraft.categoryId || null}
                  onChange={(next: Key | null) =>
                    setClassifyDraft((prev) => ({ ...prev, categoryId: next ? String(next) : '' }))}
                  aria-label="Категория"
                >
                  <Label>Категория</Label>
                  <Select.Trigger>
                    <Select.Value />
                    <Select.Indicator />
                  </Select.Trigger>
                  <Select.Popover>
                    <ListBox aria-label="Категории">
                      <ListBox.Item id="" textValue="— Не выбрана —">
                        — Не выбрана —
                        <ListBox.ItemIndicator />
                      </ListBox.Item>
                      {categories.map((category) => (
                        <ListBox.Item key={category.id} id={String(category.id)} textValue={category.name}>
                          {category.name}
                          <ListBox.ItemIndicator />
                        </ListBox.Item>
                      ))}
                    </ListBox>
                  </Select.Popover>
                </Select>

                <Select
                  className="w-full"
                  value={classifyDraft.law || null}
                  onChange={(next: Key | null) =>
                    setClassifyDraft((prev) => ({ ...prev, law: next ? String(next) : '' }))}
                  aria-label="Закон"
                >
                  <Label>Закон</Label>
                  <Select.Trigger>
                    <Select.Value />
                    <Select.Indicator />
                  </Select.Trigger>
                  <Select.Popover>
                    <ListBox aria-label="Законы">
                      <ListBox.Item id="" textValue="— Не выбран —">
                        — Не выбран —
                        <ListBox.ItemIndicator />
                      </ListBox.Item>
                      {PURCHASE_LAW_CHOICES.map((choice) => (
                        <ListBox.Item key={choice.value} id={choice.value} textValue={choice.label}>
                          {choice.label}
                          <ListBox.ItemIndicator />
                        </ListBox.Item>
                      ))}
                    </ListBox>
                  </Select.Popover>
                </Select>

                <Select
                  className="w-full"
                  value={classifyDraft.method || null}
                  onChange={(next: Key | null) =>
                    setClassifyDraft((prev) => ({ ...prev, method: next ? String(next) : '' }))}
                  aria-label="Категория закупки"
                >
                  <Label>Категория закупки</Label>
                  <Select.Trigger>
                    <Select.Value />
                    <Select.Indicator />
                  </Select.Trigger>
                  <Select.Popover>
                    <ListBox aria-label="Категории закупки">
                      <ListBox.Item id="" textValue="— Не выбрана —">
                        — Не выбрана —
                        <ListBox.ItemIndicator />
                      </ListBox.Item>
                      {PURCHASE_METHOD_CHOICES.map((choice) => (
                        <ListBox.Item key={choice.value} id={choice.value} textValue={choice.label}>
                          {choice.label}
                          <ListBox.ItemIndicator />
                        </ListBox.Item>
                      ))}
                    </ListBox>
                  </Select.Popover>
                </Select>
              </div>
              <Button size="sm" variant="secondary" isPending={classifySaving} onPress={() => void handleClassifySave()}>
                Сохранить классификацию
              </Button>
            </div>
          ) : null}

          {/* Ресёрч закупок. Правится только на их этапе: дальше эти цифры
              подписывают бухгалтерия, юристы, замы, директор и финдиректор. */}
          {actions.canEditSourcing ? (
            <div className="space-y-3 rounded-lg border p-4">
              <div className="text-sm font-medium">Поставщик и цены (заполняет отдел закупок)</div>
              <p className="text-muted text-xs">
                Меняется только пока заявка у вас: дальше по маршруту эти цифры подписывают.
              </p>

              <TextField className="max-w-md">
                <Label>Поставщик</Label>
                <Input
                  value={sourcingDraft.supplier}
                  onChange={(event) =>
                    setSourcingDraft((prev) => ({ ...prev, supplier: event.target.value }))}
                  placeholder="У кого закупаем"
                />
              </TextField>

              <ul className="divide-default-200 divide-y">
                {detail.items.filter((item) => item.id !== null).map((item) => (
                  <li key={item.id} className="flex items-center gap-3 py-2 text-sm">
                    <span className={`min-w-0 flex-1 truncate ${item.excluded ? 'text-muted line-through' : ''}`}>
                      {item.name}
                    </span>
                    <span className="text-muted shrink-0 text-xs">
                      {Number(item.approvedQuantity ?? item.quantity)} {item.unit}
                    </span>
                    <TextField aria-label={`Цена «${item.name}»`} className="w-32 shrink-0">
                      <Input
                        inputMode="decimal"
                        value={sourcingDraft.prices[item.id as number] ?? ''}
                        onChange={(event) =>
                          setSourcingDraft((prev) => ({
                            ...prev,
                            prices: { ...prev.prices, [item.id as number]: event.target.value },
                          }))}
                        placeholder="Цена за ед."
                      />
                    </TextField>
                  </li>
                ))}
              </ul>

              <Button size="sm" variant="secondary" isPending={sourcingSaving} onPress={() => void handleSourcingSave()}>
                Сохранить поставщика и цены
              </Button>
            </div>
          ) : null}

          <div className="flex flex-wrap gap-2 border-t pt-4">
            {actions.canSubmit ? (
              <Button variant="primary" size="sm" isPending={actionLoading} onPress={() => void handleSubmit()}>
                Отправить в отдел закупок
              </Button>
            ) : null}
            {/* Не моя очередь — говорим, кого ждём: иначе непонятно, почему нет кнопок */}
            {!actions.canApproveTask && detail.currentStage ? (
              <p className="text-muted w-full text-xs" role="status">
                Ждём: {detail.currentStage.labels.join(', ') || detail.currentStage.title}
              </p>
            ) : null}
            {/* Одна пара кнопок на всё: право даёт задача, а не статус и не роль.
                Этапы исполнения закрываются ей же — оплата и поставка стали
                задачами маршрута, и отдельных кнопок под статусы больше нет. */}
            {actions.canApproveTask && myTask ? (
              <Button variant="primary" size="sm" isPending={actionLoading} onPress={() => void handleApproveTask()}>
                {myStage?.isExecution ? `Отметить: ${myTask.title}` : `Согласовать: ${myTask.title}`}
              </Button>
            ) : null}
            {actions.canRejectTask ? (
              <Button variant="secondary" size="sm" isPending={actionLoading} onPress={() => void handleRejectTask()}>
                Вернуть на доработку
              </Button>
            ) : null}
            {/* Возврат внутрь маршрута: заявка остаётся на согласовании, а
                переделывает документы отдел закупок, а не автор */}
            {actions.canReturnToSourcing ? (
              <Button variant="secondary" size="sm" isPending={actionLoading}
                onPress={() => void handleReturnToSourcing()}>
                Вернуть в отдел закупок
              </Button>
            ) : null}
            {actions.canRevokeTask ? (
              <Button variant="secondary" size="sm" isPending={actionLoading} onPress={() => void handleRevokeTask()}>
                Снять согласование
              </Button>
            ) : null}
            {actions.canSetPriority ? (
              <Button variant="secondary" size="sm" isPending={actionLoading} onPress={() => void handleTogglePriority()}>
                {detail.priority.value === 'URGENT' ? 'Снять срочность' : 'Отметить срочной'}
              </Button>
            ) : null}
            {actions.canEdit && detail.status.value !== 'REJECTED' ? (
              <Button variant="secondary" size="sm" onPress={() => router.push(`/purchases/${detail.id}/edit`)}>
                Редактировать
              </Button>
            ) : null}
            {actions.canCancel ? (
              <Button variant="secondary" size="sm" className="text-danger" isPending={actionLoading}
                onPress={() => void handleCancel()}>
                Отменить заявку
              </Button>
            ) : null}
            {actions.canDelete ? (
              <Button variant="secondary" size="sm" className="text-danger" onPress={() => void handleDelete()}>
                Удалить черновик
              </Button>
            ) : null}
          </div>
        </Widget.Content>
      </Widget>

      <Widget className="w-full">
        <Widget.Header className="flex h-auto flex-row items-center justify-between py-3">
          <Widget.Title>Позиции</Widget.Title>
          {detail.items.length > 0 ? (
            <Chip size="sm" variant="primary" color="accent">
              <Chip.Label>{detail.items.length}</Chip.Label>
            </Chip>
          ) : null}
        </Widget.Header>
        <Widget.Content>
          {detail.items.length === 0 ? (
            <div className="text-muted text-sm">Позиции не добавлены.</div>
          ) : (
            <Table>
              <Table.ScrollContainer>
                <Table.Content aria-label="Позиции заявки">
                  <Table.Header>
                    <Table.Column id="index" className="w-12">
                      №
                    </Table.Column>
                    <Table.Column isRowHeader id="name">
                      Наименование
                    </Table.Column>
                    <Table.Column id="qty" className="w-20 text-right">
                      Кол-во
                    </Table.Column>
                    <Table.Column id="unit" className="w-16">
                      Ед.
                    </Table.Column>
                    <Table.Column id="price" className="w-28 text-right">
                      Цена, ₽
                    </Table.Column>
                    <Table.Column id="sum" className="w-28 text-right">
                      Итого, ₽
                    </Table.Column>
                  </Table.Header>
                  <Table.Body>
                    {groupedItems.map(({ categoryId, categoryName, rows }) => {
                      const isOpen = !collapsedCategoryIds.includes(categoryId);
                      return (
                        <Fragment key={categoryId}>
                          {showItemGroups ? (
                            <Table.Row id={`category-${categoryId}`}>
                              <Table.Cell colSpan={6} className="bg-default/40 py-1">
                                <button
                                  type="button"
                                  className="text-foreground flex w-full items-center gap-1.5 text-left text-sm font-semibold"
                                  aria-expanded={isOpen}
                                  onClick={() => toggleItemCategory(categoryId)}
                                >
                                  <ChevronDown
                                    className={cn(
                                      'size-4 shrink-0 transition-transform',
                                      !isOpen && '-rotate-90',
                                    )}
                                    aria-hidden
                                  />
                                  {categoryName}
                                </button>
                              </Table.Cell>
                            </Table.Row>
                          ) : null}
                          {isOpen || !showItemGroups
                            ? rows.map(({ item, index }) => {
                                /* Что решил директор: снятую позицию показываем зачёркнутой, а
                                   урезанное количество — рядом с заявленным. Прятать нельзя:
                                   автор должен видеть, что из его заявки согласовали не всё. */
                                const approved = item.approvedQuantity !== null
                                  ? Number(item.approvedQuantity)
                                  : Number(item.quantity);
                                const cut =
                                  item.approvedQuantity !== null
                                  && approved !== Number(item.quantity);

                                return (
                                  <Table.Row
                                    key={item.id ?? item.position}
                                    id={String(item.id ?? `pos-${item.position}`)}
                                    className={item.excluded ? 'text-muted' : undefined}
                                  >
                                    <Table.Cell className="text-muted tabular-nums">
                                      {index}
                                    </Table.Cell>
                                    <Table.Cell className="min-w-0 font-medium">
                                      <span className={item.excluded ? 'line-through' : 'text-pretty break-words'}>
                                        {item.name}
                                      </span>
                                      {item.excluded ? (
                                        <span className="text-danger ml-2 text-xs font-normal">
                                          снята директором
                                        </span>
                                      ) : null}
                                      {item.description ? (
                                        <div className="text-muted text-xs font-normal whitespace-pre-wrap">
                                          {item.description}
                                        </div>
                                      ) : null}
                                    </Table.Cell>
                                    <Table.Cell className="text-right tabular-nums">
                                      {item.excluded ? Number(item.quantity) : approved}
                                      {cut && !item.excluded ? (
                                        <span className="text-muted ml-1 text-xs line-through">
                                          {Number(item.quantity)}
                                        </span>
                                      ) : null}
                                    </Table.Cell>
                                    <Table.Cell className="text-muted">{item.unit}</Table.Cell>
                                    <Table.Cell className="text-right tabular-nums">
                                      {formatPurchaseNumber(Number(item.estimatedPrice))}
                                    </Table.Cell>
                                    <Table.Cell className="text-right tabular-nums">
                                      {item.excluded
                                        ? '—'
                                        : formatPurchaseNumber(approved * Number(item.estimatedPrice))}
                                    </Table.Cell>
                                  </Table.Row>
                                );
                              })
                            : null}
                        </Fragment>
                      );
                    })}
                    <Table.Row id="items-total">
                      <Table.Cell colSpan={5} className="font-medium">
                        Итого
                      </Table.Cell>
                      <Table.Cell className="text-right font-medium tabular-nums">
                        {formatPurchaseNumber(detail.totalAmount)}
                      </Table.Cell>
                    </Table.Row>
                  </Table.Body>
                </Table.Content>
              </Table.ScrollContainer>
            </Table>
          )}
        </Widget.Content>
      </Widget>

      {detail.stages.length > 0 ? (
        <Widget className="w-full">
          <Widget.Header className="flex h-auto flex-row items-center justify-between py-3">
            <Widget.Title>Маршрут{detail.route.name ? `: ${detail.route.name}` : ''}</Widget.Title>
          </Widget.Header>
          <Widget.Content className="space-y-4">
            {/* Этап, внутри — его задачи: подписи одного этапа параллельны, и
                вложенность показывает это вместо совпадающих номеров у строк */}
            <ol className="space-y-2">
              {detail.stages.map((stage) => (
                <li
                  key={stage.id}
                  className={`rounded-lg border p-2 text-sm ${stage.isActive ? 'border-accent' : ''} ${
                    stage.status.value === 'SKIPPED' ? 'opacity-60' : ''
                  }`}
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-muted w-6 shrink-0 text-xs tabular-nums">{stage.position}</span>
                    <span className="font-medium">{stage.title}</span>
                    <Chip
                      size="sm"
                      color={
                        stage.status.value === 'COMPLETED'
                          ? 'success'
                          : stage.isActive
                            ? 'accent'
                            : 'default'
                      }
                      variant="primary"
                      className={stage.status.value === 'COMPLETED' || stage.isActive ? 'text-white' : ''}
                    >
                      {stage.isActive ? 'Сейчас здесь' : stage.status.label}
                    </Chip>
                    {/* Людей ещё не выбрали: этап без задач иначе читается как провал */}
                    {stage.awaitingAssignment && stage.candidateRole ? (
                      <span className="text-muted text-xs">
                        назначает разбирающий, из: {stage.candidateRole.label}
                      </span>
                    ) : null}
                  </div>

                  {stage.tasks.length > 0 ? (
                    <ul className="mt-2 space-y-1 border-t pt-2 pl-6">
                      {stage.tasks.map((task) => {
                        const decided = task.decision.value !== 'PENDING';
                        const approved = task.decision.value === 'APPROVED';

                        return (
                          <li key={task.id} className="flex flex-wrap items-center gap-2">
                            <span className={task.isActive ? 'font-medium' : ''}>{task.title}</span>
                            {/* Кого ждали: у ролевой задачи человек не назван — подпишет любой носитель */}
                            {task.approverUser ? (
                              <span className="text-muted text-xs">{task.approverUser.name}</span>
                            ) : null}
                            <Chip
                              size="sm"
                              color={approved ? 'success' : task.decision.value === 'REJECTED' ? 'danger' : 'default'}
                              variant="primary"
                              className={decided ? 'text-white' : ''}
                            >
                              {task.decision.label}
                            </Chip>
                            {/* Задачу не закрыть без вложения этого типа */}
                            {task.requiresFileType ? (
                              <span className="text-muted text-xs">
                                нужен документ:{' '}
                                {PURCHASE_FILE_TYPE_CHOICES.find(
                                  (choice) => choice.value === task.requiresFileType,
                                )?.label ?? task.requiresFileType}
                              </span>
                            ) : null}
                            {/* Кто фактически нажал — у ролевой задачи это единственный след */}
                            {task.decidedBy ? (
                              <span className="text-muted ml-auto text-xs">
                                {task.decidedBy.name}
                                {task.decidedAt ? `, ${formatDateTimeHumanized(task.decidedAt)}` : ''}
                              </span>
                            ) : null}
                            {task.comment ? (
                              <p className="text-muted w-full text-xs">{task.comment}</p>
                            ) : null}
                          </li>
                        );
                      })}
                    </ul>
                  ) : null}
                </li>
              ))}
            </ol>
          </Widget.Content>
        </Widget>
      ) : null}

      <Widget className="w-full">
        <Widget.Header className="flex h-auto flex-row items-center justify-between py-3">
          <Widget.Title>Файлы ({detail.files.length})</Widget.Title>
          {actions.canComment ? (
            <div className="flex items-center gap-2">
              <Select
                className="w-56"
                value={effectiveUploadType}
                onChange={(next: Key | null) => setUploadType(next ? String(next) : 'OTHER')}
                aria-label="Тип файла"
              >
                <Select.Trigger>
                  <Select.Value />
                  <Select.Indicator />
                </Select.Trigger>
                <Select.Popover>
                  <ListBox aria-label="Типы файлов">
                    {PURCHASE_FILE_TYPE_CHOICES.map((choice) => (
                      <ListBox.Item key={choice.value} id={choice.value} textValue={choice.label}>
                        {choice.label}
                        <ListBox.ItemIndicator />
                      </ListBox.Item>
                    ))}
                  </ListBox>
                </Select.Popover>
              </Select>
              <input
                ref={fileInputRef}
                type="file"
                className="hidden"
                onChange={(event) => void handleUploadFile(event.target.files?.[0] ?? null)}
              />
              <Button size="sm" variant="secondary" isPending={uploadPending}
                onPress={() => fileInputRef.current?.click()}>
                Загрузить файл
              </Button>
            </div>
          ) : null}
        </Widget.Header>
        <Widget.Content>
          {/* УПД — единственное подтверждение, что закупка состоялась, и добыть
              его потом, когда заявка уехала в архив, некому. */}
          {detail.status.value === 'DELIVERED' && !detail.files.some((f) => f.type.value === 'UPD') ? (
            <div className="mb-2 text-sm text-warning">
              Приложите УПД — без него заявку нельзя закрыть.
            </div>
          ) : null}
          {detail.files.length === 0 ? (
            <div className="text-muted text-sm">Файлов нет.</div>
          ) : (
            <ul className="space-y-2">
              {detail.files.map((file) => (
                <li key={file.id} className="flex items-center gap-2 text-sm">
                  <button
                    type="button"
                    className="flex items-center gap-1.5 text-accent hover:underline"
                    onClick={() => void downloadAuthedFile(file.downloadUrl, file.originalName)}
                  >
                    <ArrowDownToLine className="size-4" />
                    {file.originalName}
                  </button>
                  {file.type.value !== 'OTHER' ? (
                    <Chip size="sm" color="accent" variant="primary" className="text-white">
                      {file.type.label}
                    </Chip>
                  ) : null}
                  <span className="text-muted text-xs">
                    {file.uploadedBy?.name ?? '—'} · {formatDateTimeHumanized(file.createdAt ?? '')}
                  </span>
                  {file.canDelete ? (
                    <button
                      type="button"
                      aria-label="Удалить файл"
                      className="text-muted hover:text-danger"
                      onClick={() => void handleDeleteFile(file.id)}
                    >
                      <TrashBin className="size-4" />
                    </button>
                  ) : null}
                </li>
              ))}
            </ul>
          )}
        </Widget.Content>
      </Widget>

      <Widget className="w-full">
        <Widget.Header>
          <Widget.Title>Активность</Widget.Title>
        </Widget.Header>
        <Widget.Content className="space-y-4">
          {actions.canComment ? (
            <div className="space-y-2">
              <TextField aria-label="Комментарий">
                <TextArea
                  rows={3}
                  value={commentText}
                  onChange={(event) => setCommentText(event.target.value)}
                  placeholder="Написать комментарий"
                />
              </TextField>
              <Button size="sm" variant="primary" isDisabled={!commentText.trim()}
                onPress={() => void handleAddComment()}>
                Комментировать
              </Button>
            </div>
          ) : null}

          {feed.length === 0 ? (
            <div className="text-muted text-sm">Пока нет активности.</div>
          ) : (
            <ul className="space-y-3">
              {feed.map((entry) => (
                <li key={entry.key} className="flex gap-2 text-sm">
                  {entry.kind === 'history' ? (
                    <ArrowRight className="text-muted mt-0.5 size-4 shrink-0" />
                  ) : (
                    <CommentIcon className="text-muted mt-0.5 size-4 shrink-0" />
                  )}
                  <div>
                    <span className="text-muted text-xs">
                      {entry.authorName} · {entry.createdAt ? formatDateTimeHumanized(entry.createdAt) : '—'}
                    </span>
                    <div className="whitespace-pre-wrap">{entry.text}</div>
                    {entry.comment ? (
                      <div className="text-muted mt-0.5 text-xs whitespace-pre-wrap">{entry.comment}</div>
                    ) : null}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Widget.Content>
      </Widget>
    </div>
  );
}
