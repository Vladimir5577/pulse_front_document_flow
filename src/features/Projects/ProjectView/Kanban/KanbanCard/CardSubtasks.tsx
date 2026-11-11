'use client';

import { Plus, ChevronUp } from '@gravity-ui/icons';
import { Button, Label, Spinner, TextArea, TextField } from '@heroui/react';
import { useIsMobile } from '@/hooks/useIsMobile';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ButtonIcon } from '@/components/ButtonIcon';
import { toast } from '@/components/Toast';
import { cn } from '@/lib/utils';
import { isActionAllowed } from '@/features/Projects/utils/rightsUtils';
import { AUTOSEND_ON_BLUR_STORAGE_KEY } from '@/features/Settings/AutosendOnBlurToggle';
import { useLocalStorage } from '@/hooks/useLocalStorage';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import {
  createBoardCardSubtask,
  fetchBoardCardSubtasks,
} from '@/redux/taskView/thunks/subtasks';
import type { OpenStickerUserAssignee } from '../KanbanSticker/KanbanStickerMenuUserAssign';
import { SubtaskRow } from '@/features/TaskView/Subtasks/SubtaskRow';

interface CardSubtasksProps {
  cardId: number;
  onClose: () => void;
  onOpenStickerUserAssignee: OpenStickerUserAssignee;
}

function stopPropagation(e: React.SyntheticEvent) {
  e.stopPropagation();
}

const ARROW_KEYS = new Set(['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown']);

/** Отступ слева под ветку и координаты ствола — геометрия гаттера YouGile. */
const BRANCH_GUTTER_CLASS = 'pl-[18px]';
const BRANCH_TRUNK_CLASS =
  'bg-accent absolute -top-2 bottom-0 left-[10px] w-[1.5px]';

/**
 * Дуга-ответвление от вертикального ствола к ряду подзадачи (path из YouGile):
 * четверть кольца толщиной 1.2px, вертикальный конец стыкуется со стволом,
 * горизонтальный входит в ряд на ~10px ниже его верха.
 */
function SubtaskBranchArc() {
  return (
    <svg
      aria-hidden
      className="text-accent absolute top-[2px] left-[-9px]"
      fill="none"
      height="9"
      viewBox="0 0 9 9"
      width="9"
    >
      <path
        d="M9 7.4C5.18924 7.4 2.1 4.31076 2.1 0.5H0.9C0.9 4.97351 4.52649 8.6 9 8.6V7.4Z"
        fill="currentColor"
      />
    </svg>
  );
}

function SubtaskRowSkeleton() {
  return (
    <div
      aria-hidden
      className="border-separator flex min-h-[34px] items-center gap-2 rounded-lg border px-2.5 py-1.5 text-xs"
    >
      <div className="bg-default/60 size-4 shrink-0 rounded-sm" />
      <div className="bg-default/60 h-3.5 min-w-0 flex-1 rounded-md" />
      <div className="bg-default/60 size-8 shrink-0 rounded-md" />
      <div className="bg-default/60 size-5 shrink-0 rounded-full" />
    </div>
  );
}

/**
 * Инлайн-редактор подзадач внизу карточки на доске. Монтируется только когда
 * пользователь открыл его (пункт меню карточки или клик по прогресс-бару),
 * поэтому загрузка и вся логика редактирования живут здесь, а не в KanbanCard.
 *
 * Источник данных — кэш `subtasks` на item доски в Redux (наполняется
 * fetchBoardCardSubtasks): prop `task` карточки для этого не подходит, его
 * синхронизация (itemNeedsUpdate) не сравнивает подзадачи.
 */
export function CardSubtasks({ cardId, onClose, onOpenStickerUserAssignee }: CardSubtasksProps) {
  const dispatch = useAppDispatch();
  const [getAutosendOnBlur] = useLocalStorage<boolean>(AUTOSEND_ON_BLUR_STORAGE_KEY);
  const isMobile = useIsMobile();
  const memberRole = useAppSelector((state) => state.projects.view.data?.memberRole);
  const canEdit = isActionAllowed('card_edit', memberRole);
  // Без .flat(): инлайн-селектор исполняется на каждый dispatch стора, пока
  // открыта панель — аллокация полного массива доски тут ни к чему.
  const item = useAppSelector((state) => {
    const board = state.projects.boardView.data;
    if (!board) return undefined;
    for (const cards of Object.values(board.cardsByColumnId)) {
      const found = cards.find((it) => it.id === cardId);
      if (found) return found;
    }
    return undefined;
  });
  const subtasks = item?.subtasks;

  const [isLoading, setIsLoading] = useState(subtasks == null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [newTitle, setNewTitle] = useState('');
  const [isAdding, setIsAdding] = useState(false);

  const isFetchingRef = useRef(false);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const inputContainerRef = useRef<HTMLDivElement>(null);
  const pendingFocusRef = useRef(false);
  const hasInitialFocusedRef = useRef(false);

  const focusInput = useCallback(() => {
    if (isMobile) return;

    requestAnimationFrame(() => {
      const input = inputRef.current;
      if (!input || input.disabled) return;
      input.focus();
      const len = input.value.length;
      input.setSelectionRange(len, len);
    });
  }, [isMobile]);

  const refresh = useCallback(async () => {
    if (isFetchingRef.current) return;
    isFetchingRef.current = true;
    try {
      await dispatch(fetchBoardCardSubtasks(cardId));
      setLoadError(null);
    } catch {
      setLoadError('Не удалось загрузить подзадачи');
    } finally {
      isFetchingRef.current = false;
      setIsLoading(false);
    }
  }, [cardId, dispatch]);

  // Грузим подзадачи только когда кэша нет (первое открытие, перезагрузка доски)
  // или он разошёлся со счётчиками карточки (чужое изменение пришло по Mercure
  // патчем счётчиков без массива). Без безусловного рефетча при открытии: он
  // гонялся бы с быстрым добавлением подзадачи и затирал бы её ответом GET.
  // Зависимости — сами входы дрейфа (а не свёрнутый boolean), чтобы после
  // неудачного рефетча следующий патч счётчиков снова запускал загрузку.
  const cachedDone = useMemo(
    () => (subtasks ?? []).filter((subtask) => subtask.isCompleted).length,
    [subtasks],
  );
  const checklistTotal = item?.checklistTotal;
  const checklistDone = item?.checklistDone;

  const sortedSubtasks = useMemo(
    () => [...(subtasks ?? [])].sort((a, b) => a.position - b.position),
    [subtasks],
  );

  const showLoadingPlaceholders = subtasks == null && isLoading;
  const placeholderCount = checklistTotal ?? 0;
  const showBranch = showLoadingPlaceholders
    ? placeholderCount > 0
    : sortedSubtasks.length > 0;

  useEffect(() => {
    const isDrifted =
      subtasks != null &&
      (checklistTotal !== subtasks.length || checklistDone !== cachedDone);
    if ((subtasks != null && !isDrifted) || isFetchingRef.current) return;
    if (subtasks == null) setIsLoading(true); // спиннер только когда нечего показать
    void refresh();
  }, [subtasks, checklistTotal, checklistDone, cachedDone, refresh]);

  // GridList (react-aria) перехватывает keydown на capture-фазе: GridListItem
  // уводит фокус по стрелкам (в т.ч. на соседние карточки), а typeahead списка
  // глотает пробел и прыгает на карточку с совпавшим названием при наборе текста.
  // Bubble-обработчики на обёртке от этого не защищают. Гасим такие клавиши для
  // текстовых полей редактора на window capture: React в Next.js App Router
  // делегирует события с самого document, поэтому слушатель должен висеть выше —
  // на window. stopPropagation (без preventDefault) сохраняет нативное поведение
  // каретки и ввода. Поповеры/диалоги рендерятся в порталах вне
  // [data-kanban-card-subtasks] и под фильтр не попадают.
  useEffect(() => {
    const onKeyDownCapture = (e: KeyboardEvent) => {
      if (!ARROW_KEYS.has(e.key) && e.key.length !== 1) return;
      const target = e.target;
      if (!(target instanceof Element)) return;
      if (!target.matches('textarea, input')) return;
      if (!target.closest('[data-kanban-card-subtasks]')) return;
      e.stopPropagation();
    };
    window.addEventListener('keydown', onKeyDownCapture, true);
    return () => window.removeEventListener('keydown', onKeyDownCapture, true);
  }, []);

  useEffect(() => {
    if (!canEdit || hasInitialFocusedRef.current || subtasks == null || isAdding) return;
    hasInitialFocusedRef.current = true;
    focusInput();
  }, [canEdit, focusInput, isAdding, subtasks]);

  useEffect(() => {
    if (!isAdding && pendingFocusRef.current) {
      pendingFocusRef.current = false;
      focusInput();
    }
  }, [focusInput, isAdding]);

  const handleAdd = useCallback(async () => {
    const title = newTitle.trim();
    if (!title || isAdding) return;

    setIsAdding(true);
    try {
      await dispatch(createBoardCardSubtask(cardId, title));
      setNewTitle('');
    } catch {
      toast.error('Не удалось добавить подзадачу');
    } finally {
      pendingFocusRef.current = true;
      setIsAdding(false);
    }
  }, [cardId, dispatch, isAdding, newTitle]);

  useEffect(() => {
    const handlePointerDown = (event: PointerEvent) => {
      const container = inputContainerRef.current;
      if (!container || container.contains(event.target as Node)) return;
      if (isAdding) return;
      if (getAutosendOnBlur() !== true) return;

      if (newTitle.trim()) {
        void handleAdd();
      }
    };

    document.addEventListener('pointerdown', handlePointerDown, true);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown, true);
    };
  }, [getAutosendOnBlur, handleAdd, isAdding, newTitle]);

  return (
    // stopPropagation по всем событиям: клики внутри редактора не должны
    // открывать панель задачи, а клавиатура в полях — дёргать навигацию списка
    // карточек (react-aria). Синтетические события из порталов (поповер
    // исполнителя) всплывают по React-дереву и тоже гасятся здесь.
    // draggable + preventDefault на dragstart: сама карточка (GridListItem)
    // остаётся draggable, и без этого жест внутри редактора (перетаскивание
    // выделенного текста или нажатие на не-выделяемом контенте) подхватывал бы
    // всю карточку — браузер ищет ближайшего draggable-предка, теперь им
    // становится обёртка, и drag отменяется.
    <div
      draggable
      data-kanban-card-subtasks=""
      className="border-separator flex cursor-default flex-col gap-2 border-t pt-2 mt-2"
      onClick={stopPropagation}
      onPointerDown={stopPropagation}
      onMouseDown={stopPropagation}
      onTouchStart={stopPropagation}
      onKeyDown={stopPropagation}
      onKeyUp={stopPropagation}
      onDragStart={(e) => {
        e.preventDefault();
        e.stopPropagation();
      }}
    >
      <div className="flex items-center justify-between gap-2">
        <h6 className="text-foreground m-0 text-xs">Подзадачи</h6>
        <ButtonIcon
          label="Свернуть подзадачи"
          className="size-6 min-h-6 min-w-6"
          size="sm"
          variant="ghost"
          onPress={onClose}
        >
          <ChevronUp className="size-3.5" />
        </ButtonIcon>
      </div>

      {subtasks == null && loadError ? (
        // Ошибку показываем только когда показать больше нечего: если кэш есть,
        // неудачный фоновый рефетч не должен прятать рабочий список.
        <div className="flex flex-col items-start gap-2">
          <p className="text-danger m-0 text-xs">{loadError}</p>
          <Button
            size="sm"
            variant="tertiary"
            onPress={() => {
              setLoadError(null);
              setIsLoading(true);
              void refresh();
            }}
          >
            Повторить
          </Button>
        </div>
      ) : (
        <div
          aria-busy={showLoadingPlaceholders}
          aria-label={showLoadingPlaceholders ? 'Загрузка подзадач' : undefined}
          className={cn('relative flex flex-col gap-1.5', showBranch && BRANCH_GUTTER_CLASS)}
        >
          {/* Ствол ветки: тянется от заголовка секции до низа списка, дуги
              ответвляются в каждый ряд — визуальное ветвление как в YouGile. */}
          {showBranch && <span aria-hidden className={BRANCH_TRUNK_CLASS} />}
          {showLoadingPlaceholders &&
            (placeholderCount > 0 ? (
              Array.from({ length: placeholderCount }, (_, index) => (
                <div key={index} className="relative">
                  <SubtaskBranchArc />
                  <SubtaskRowSkeleton />
                </div>
              ))
            ) : (
              <div aria-hidden className="min-h-[34px]" />
            ))}
          {!showLoadingPlaceholders && sortedSubtasks.length === 0 ? (
            <p className="text-muted m-0 text-sm">Нет подзадач</p>
          ) : null}
          {!showLoadingPlaceholders
            ? sortedSubtasks.map((subtask) => (
              <div key={subtask.id} className="relative">
                <SubtaskBranchArc />
                <SubtaskRow
                  assignVariant="avatar"
                  canEdit={canEdit}
                  cardId={cardId}
                  className="text-xs"
                  subtask={subtask}
                  onOpenStickerUserAssignee={onOpenStickerUserAssignee}
                />
              </div>
            ))
            : null}
        </div>
      )}

      {canEdit && (
        <div ref={inputContainerRef} className="flex items-end gap-2">
          <TextField className="min-w-0 flex-1" name={`new-subtask-${cardId}`}>
            <Label className="sr-only">Новая подзадача</Label>
            <TextArea
              ref={inputRef}
              className="field-sizing-content resize-none w-full"
              disabled={isAdding || subtasks == null}
              placeholder="Новая подзадача..."
              rows={1}
              value={newTitle}
              variant="secondary"
              onChange={(e) => setNewTitle(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  void handleAdd();
                }
              }}
            />
          </TextField>
          <Button
            isIconOnly
            aria-label="Добавить подзадачу"
            isDisabled={isAdding || subtasks == null || newTitle.trim().length === 0}
            size="sm"
            variant="primary"
            onPress={() => void handleAdd()}
          >
            {isAdding ? <Spinner color="current" size="sm" /> : <Plus className="size-4" />}
          </Button>
        </div>
      )}
    </div>
  );
}
