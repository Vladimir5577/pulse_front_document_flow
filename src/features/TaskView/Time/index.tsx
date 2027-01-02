'use client';

import { Check, Clock, Xmark } from '@gravity-ui/icons';
import { Button, Input, Spinner, TextField } from '@heroui/react';
import Link from 'next/link';
import { useRef, useState, type ReactNode } from 'react';
import { ButtonIcon } from '@/components/ButtonIcon';
import { ButtonLink } from '@/components/ButtonLink';
import { historyDiffLine, historyDiffNames } from '@/features/Projects/utils/historyDiff';
import { historyActionTitle } from '@/features/Projects/utils/historyTitle';
import { isActionAllowed } from '@/features/Projects/utils/rightsUtils';
import { formatDateTimeHumanized, formatDuration, parseDuration } from '@/lib/utils';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { fetchBoardCardActivities } from '@/redux/taskView/thunks/activities';
import { createTimeEntry, deleteTimeEntry, setCardEstimate } from '@/redux/taskView/thunks/time';

const TIME_ACTIONS = new Set(['card.updated.estimate', 'time_entry.created', 'time_entry.deleted']);

function dateToLocal(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function dateFromLocal(value: string): string | null {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return date.toISOString();
}

function preventInputBlur(event: React.MouseEvent) {
  event.preventDefault();
}

function DurationForm({
  label,
  draft,
  saving,
  invalid,
  onChange,
  onCancel,
  onSave,
  leading,
}: {
  label: string;
  draft: string;
  saving: boolean;
  invalid: boolean;
  onChange: (value: string) => void;
  onCancel: () => void;
  onSave: () => void;
  leading?: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-2 py-3">
      <TextField aria-label={label} isInvalid={invalid}>
        <Input
          autoFocus
          disabled={saving}
          placeholder="Например: 2д 3ч 30м"
          value={draft}
          variant="secondary"
          onChange={(event) => onChange(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Enter') {
              event.preventDefault();
              onSave();
            }
            if (event.key === 'Escape') {
              event.preventDefault();
              onCancel();
            }
          }}
        />
      </TextField>
      <div className="flex items-center justify-end gap-1">
        {leading}
        <EditActions saving={saving} onCancel={onCancel} onSave={onSave} />
      </div>
    </div>
  );
}

function EditActions({
  saving,
  onCancel,
  onSave,
}: {
  saving: boolean;
  onCancel: () => void;
  onSave: () => void;
}) {
  return (
    <>
      <ButtonIcon
        label="Отменить"
        isDisabled={saving}
        size="sm"
        variant="tertiary"
        onMouseDown={preventInputBlur}
        onPress={onCancel}
      >
        <Xmark className="size-4" />
      </ButtonIcon>
      <ButtonIcon
        label="Сохранить"
        isDisabled={saving}
        size="sm"
        variant="primary"
        onMouseDown={preventInputBlur}
        onPress={onSave}
      >
        {saving ? <Spinner color="current" size="sm" /> : <Check className="size-4" />}
      </ButtonIcon>
    </>
  );
}

function whenOf(action: string, entityTitle: string, createdAt: string): string {
  if (action.startsWith('time_entry.') && entityTitle) {
    const parsed = new Date(entityTitle);
    if (!Number.isNaN(parsed.getTime())) return formatDateTimeHumanized(entityTitle);
  }
  return formatDateTimeHumanized(createdAt);
}

export function EditTime() {
  const dispatch = useAppDispatch();
  const card = useAppSelector((state) => state.taskView.card.data);
  const cardId = useAppSelector((state) => state.taskView.card.cardId);
  const memberRole = useAppSelector((state) => state.taskView.context.memberRole);
  const userId = useAppSelector((state) => state.auth.user?.id ?? null);
  const members = useAppSelector((state) => state.taskView.context.members);
  const columns = useAppSelector((state) => state.taskView.context.columns);
  const activities = useAppSelector((state) => state.taskView.card.activities);

  const [mode, setMode] = useState<'plan' | 'log' | null>(null);
  const [draft, setDraft] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const savingRef = useRef(false);
  const [workAt, setWorkAt] = useState(() => dateToLocal(new Date()));
  const [showDate, setShowDate] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);

  const estimate = card?.estimateMinutes ?? null;
  const logged = card?.loggedMinutes ?? 0;
  const isArchived = card?.isArchived === true;
  const canPlan =
    !isArchived &&
    userId != null &&
    (userId === card?.createdBy?.id || isActionAllowed('time_estimate', memberRole));
  const planned = estimate ?? 0;
  const totalMinutes = Math.max(planned, logged);
  const overMinutes = planned > 0 && logged > planned ? logged - planned : 0;
  const spentWithin = overMinutes > 0 ? planned : logged;
  const names = historyDiffNames(members, columns);
  const timeItems = activities.items.filter((item) => TIME_ACTIONS.has(item.action));
  const deletedIds = new Set(
    timeItems.filter((item) => item.action === 'time_entry.deleted').map((item) => item.entityId),
  );

  const closeEditor = () => {
    setMode(null);
    setDraft('');
    setError(null);
    setShowDate(false);
  };

  const openPlan = () => {
    if (!canPlan) return;
    savingRef.current = false;
    setMode('plan');
    setDraft(estimate != null && estimate > 0 ? formatDuration(estimate) : '');
    setError(null);
  };

  const openLog = () => {
    savingRef.current = false;
    setMode('log');
    setDraft('');
    setError(null);
    setWorkAt(dateToLocal(new Date()));
    setShowDate(false);
  };

  const savePlan = async () => {
    if (cardId == null || savingRef.current) return;
    const minutes = parseDuration(draft);
    if (minutes == null) {
      setError('Введите время в формате 2д 3ч 30м');
      return;
    }
    if (minutes === estimate) {
      closeEditor();
      return;
    }
    setSaving(true);
    savingRef.current = true;
    setError(null);
    try {
      await dispatch(setCardEstimate(cardId, minutes));
      closeEditor();
    } catch {
      setError('Не удалось сохранить план');
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  };

  const saveLog = async () => {
    if (cardId == null || savingRef.current || mode !== 'log') return;
    const minutes = parseDuration(draft);
    if (minutes == null) {
      setError('Введите время как 2д 3ч 30м');
      return;
    }
    const workAtIso = dateFromLocal(workAt);
    if (workAtIso == null) {
      setError('Укажите дату списания');
      return;
    }
    setSaving(true);
    savingRef.current = true;
    setError(null);
    try {
      await dispatch(createTimeEntry(cardId, minutes, workAtIso));
      if (historyOpen) await dispatch(fetchBoardCardActivities(cardId));
      closeEditor();
    } catch {
      setError('Не удалось записать время');
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  };

  const clearPlan = async () => {
    if (cardId == null || savingRef.current || estimate == null) return;
    setSaving(true);
    savingRef.current = true;
    setError(null);
    try {
      await dispatch(setCardEstimate(cardId, null));
      if (historyOpen) await dispatch(fetchBoardCardActivities(cardId));
      closeEditor();
    } catch {
      setError('Не удалось сбросить план');
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  };

  const removeEntry = async (entryId: number) => {
    if (cardId == null || savingRef.current) return;
    setSaving(true);
    savingRef.current = true;
    try {
      await dispatch(deleteTimeEntry(cardId, entryId));
      await dispatch(fetchBoardCardActivities(cardId));
    } catch {
      setError('Не удалось удалить списание');
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  };

  const toggleHistory = async () => {
    const next = !historyOpen;
    setHistoryOpen(next);
    if (next && cardId != null && !activities.loading) {
      try {
        await dispatch(fetchBoardCardActivities(cardId));
      } catch {
        /* ошибка уже в activities.error */
      }
    }
  };

  if (cardId == null) return null;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col relative">
        {error ? <div className="text-danger text-xs absolute">{error}</div> : null}
        {saving && mode == null ? <Spinner aria-label="Сохранение" size="sm" /> : null}
        {mode === 'plan' ? (
          <div className="flex flex-col gap-2 py-3">
            <DurationForm
              draft={draft}
              invalid={Boolean(error)}
              label="Запланировать время"
              leading={
                estimate != null && estimate > 0 ? (
                  <ButtonLink
                    className="me-auto"
                    isDisabled={saving}
                    onMouseDown={preventInputBlur}
                    onPress={() => void clearPlan()}
                  >
                    Сбросить план
                  </ButtonLink>
                ) : null
              }
              saving={saving}
              onCancel={closeEditor}
              onChange={(value) => {
                setDraft(value);
                setError(null);
              }}
              onSave={() => void savePlan()}
            />
          </div>
        ) : mode === 'log' ? (
          <div className="flex flex-col gap-2 py-3">
            <DurationForm
              draft={draft}
              invalid={Boolean(error)}
              label="Записать время"
              saving={saving}
              leading={
                <ButtonLink
                  className="me-auto"
                  isDisabled={saving}
                  onMouseDown={preventInputBlur}
                  onPress={() => setShowDate((open) => !open)}
                >
                  Дата списания
                </ButtonLink>
              }
              onCancel={closeEditor}
              onChange={(value) => {
                setDraft(value);
                setError(null);
              }}
              onSave={() => void saveLog()}
            />
            {showDate ? (
              <Input
                aria-label="Дата списания"
                disabled={saving}
                type="datetime-local"
                value={workAt}
                variant="secondary"
                onChange={(event) => setWorkAt(event.target.value)}
              />
            ) : null}
          </div>
        ) : isArchived ? (
          totalMinutes === 0 ? (
            <p className="text-muted py-1 text-sm">Время не записывалось</p>
          ) : null
        ) : (
          <div className="flex flex-col gap-2 py-3">
            <div className="text-muted text-xs pb-3">
              Запланируйте время на задачу и запишите, сколько времени потрачено. На странице{' '}
              <Link href="/tasks?assignee_id=all&completed=all" className="text-accent underline underline-offset-2 hover:text-foreground">
                поиск задач
              </Link>{' '}
              есть возможность посмотреть на какие задачи сотрудники тратили время. Используйте фильтр «Запись
              времени сотрудниками».
            </div>
            <div className="flex items-center gap-2">
              <Button className="w-fit" size="sm" variant="primary" onPress={openLog}>
                {logged > 0 ? `Записано: ${formatDuration(logged)}` : 'Записать время'}
              </Button>
              {canPlan ? (
                <Button className="w-fit" size="sm" variant="primary" onPress={openPlan}>
                  {estimate != null && estimate > 0 ? `План: ${formatDuration(estimate)}` : 'Запланировать время'}
                </Button>
              ) : estimate != null && estimate > 0 ? (
                <p className="text-sm">План: {formatDuration(estimate)}</p>
              ) : null}
            </div>
          </div>
        )}

        {totalMinutes > 0 ? (
          <div
            role="img"
            aria-label={
              overMinutes > 0
                ? `Записано ${formatDuration(logged)}, план ${formatDuration(planned)}`
                : `Записано ${formatDuration(logged)}, план ${formatDuration(planned)}`
            }
            title={
              overMinutes > 0
                ? `Запланировано: ${formatDuration(planned)}, Записано: ${formatDuration(logged)}`
                : `Запланировано: ${formatDuration(planned)}, Записано: ${formatDuration(logged)}`
            }
            className="relative flex h-[18px] w-full overflow-hidden bg-surface"
          >
            <div
              className="bg-success/30"
              style={{ width: `${(spentWithin / totalMinutes) * 100}%` }}
            />
            {overMinutes > 0 ? (
              <div
                className="bg-danger/30"
                style={{ width: `${(overMinutes / totalMinutes) * 100}%` }}
              />
            ) : (
              <div className="flex-1 bg-warning/30" />
            )}
            <span className="absolute inset-0 flex items-center justify-between px-1.5 text-2xs leading-none text-surface-foreground">
              <span>Записано: {formatDuration(logged)}</span>
              <span>
                План: {formatDuration(planned)}
                {overMinutes > 0 ? ` · +${formatDuration(overMinutes)}` : ''}
              </span>
            </span>
          </div>
        ) : null}
      </div>

      <Button className="w-full justify-center"
        size="sm"
        variant="secondary"
        onPress={() => void toggleHistory()}
      >
        <Clock className="size-4" />
        {historyOpen ? 'Скрыть историю' : 'История записи времени'}
      </Button>

      {historyOpen ? (
        activities.loading && timeItems.length === 0 ? (
          <div className="flex justify-center py-4">
            <Spinner size="sm" />
          </div>
        ) : activities.error ? (
          <p className="text-danger text-sm">{activities.error}</p>
        ) : timeItems.length === 0 ? (
          <p className="text-muted text-sm">Событий учёта времени пока нет.</p>
        ) : (
          <ul className="divide-separator divide-y">
            {timeItems.map((item) => {
              const diff = historyDiffLine(item.action, item.before, item.after, names);
              const canDelete =
                !isArchived &&
                item.action === 'time_entry.created' &&
                item.entityId != null &&
                item.user?.id === userId &&
                !deletedIds.has(item.entityId);
              return (
                <li key={item.id} className="flex items-start justify-between gap-2 py-2">
                  <div>
                    <p className="text-sm">{historyActionTitle(item.action)}</p>
                    {diff ? <p className="text-muted text-xs">{diff}</p> : null}
                    <p className="text-muted text-xs">
                      {item.user?.name ?? 'Система'} · {whenOf(item.action, item.entityTitle, item.createdAt)}
                    </p>
                  </div>
                  {canDelete ? (
                    <Button size="sm" variant="ghost" onPress={() => void removeEntry(item.entityId as number)}>
                      Удалить
                    </Button>
                  ) : null}
                </li>
              );
            })}
          </ul>
        )
      ) : null}
    </div>
  );
}
