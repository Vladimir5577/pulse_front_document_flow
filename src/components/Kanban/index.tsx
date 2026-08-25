'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  type CSSProperties,
  type HTMLAttributes,
  type ReactNode,
} from 'react';
import {
  DragDropManager,
  Draggable,
  Droppable,
} from '@dnd-kit/dom';
import { useKanbanDragManager } from './hooks/useKanbanDragManager';
import { cn } from '@/lib/utils';
import './index.css';

type CardLike = { id: string | number };

type KanbanContextValue = {
  registerColumn: (columnId: string, element: HTMLElement | null) => void;
  registerCard: (cardId: string, element: HTMLElement | null) => void;
};

const KanbanContext = createContext<KanbanContextValue | null>(null);

function useKanbanContext(component: string): KanbanContextValue {
  const ctx = useContext(KanbanContext);
  if (!ctx) {
    throw new Error(`${component} must be used within <Kanban>`);
  }
  return ctx;
}

export type KanbanProps<T extends CardLike> = {
  cardsByColumnId: Record<string, T[]>;
  columnIds: string[];
  isDragDisabled?: boolean;
  onCardsReorder: (next: Record<string, T[]>, movedCardId: string) => void;
  children: ReactNode;
  className?: string;
  id?: string;
  style?: CSSProperties;
};

function KanbanRoot<T extends CardLike>({
  cardsByColumnId,
  columnIds,
  isDragDisabled = false,
  onCardsReorder,
  children,
  className,
  id = 'kanban-container',
  style,
}: KanbanProps<T>) {
  const managerRef = useRef<DragDropManager | null>(null);
  const taskRefs = useRef<Record<string, HTMLElement | null>>({});
  const columnRefs = useRef<Record<string, HTMLElement | null>>({});
  const cardsRef = useRef(cardsByColumnId);
  const onCardsReorderRef = useRef(onCardsReorder);
  const isDragDisabledRef = useRef(isDragDisabled);

  useEffect(() => {
    cardsRef.current = cardsByColumnId;
    onCardsReorderRef.current = onCardsReorder;
    isDragDisabledRef.current = isDragDisabled;
  });

  const draggablesRef = useRef<Map<string, Draggable>>(new Map());
  const droppablesRef = useRef<Map<string, Droppable>>(new Map());

  const registerColumn = useCallback((columnId: string, element: HTMLElement | null) => {
    if (!element) {
      delete columnRefs.current[columnId];
      return;
    }
    columnRefs.current[columnId] = element;
  }, []);

  /**
   * Создаёт/перепривязывает Draggable карточки. Ничего не делает, если элемент
   * не изменился — ref-колбэки Card стабильны, поэтому вызывается только на
   * mount/unmount, а не на каждый рендер.
   */
  const registerCard = useCallback((cardId: string, element: HTMLElement | null) => {
    const existing = draggablesRef.current.get(cardId);
    if (!element) {
      // Удаляем ключ целиком: иначе реестр копит null-ы всех когда-либо
      // показанных карточек и каждый drop обходит их в Object.entries.
      delete taskRefs.current[cardId];
      if (existing) {
        existing.destroy();
        draggablesRef.current.delete(cardId);
      }
      return;
    }
    taskRefs.current[cardId] = element;

    if (existing?.element === element) {
      return;
    }
    existing?.destroy();

    const manager = managerRef.current;
    if (!manager || isDragDisabledRef.current) {
      return;
    }

    draggablesRef.current.set(
      cardId,
      new Draggable(
        {
          id: cardId,
          element,
          type: 'task',
        },
        manager,
      ),
    );
  }, []);

  const handleReorder = useCallback((orderedIdsByColumn: Record<string, string[]>, movedCardId: string) => {
    const prev = cardsRef.current;
    const cardById = new Map<string, T>();
    for (const cards of Object.values(prev)) {
      for (const card of cards) {
        cardById.set(String(card.id), card);
      }
    }

    const next: Record<string, T[]> = {};
    for (const [columnId, ids] of Object.entries(orderedIdsByColumn)) {
      next[columnId] = ids
        .map((cardId) => cardById.get(cardId))
        .filter((card): card is T => card != null);
    }
    onCardsReorderRef.current(next, movedCardId);
  }, []);

  useKanbanDragManager({
    managerRef,
    taskRefs,
    columnRefs,
    columnIds,
    isDisabled: isDragDisabled,
    onCardsReorder: handleReorder,
  });

  // Реконсиляция dnd-сущностей с данными: добираем недостающие, убираем лишние.
  // Массовое destroy/recreate на каждый чих здесь недопустимо — 200+ карточек.
  useEffect(() => {
    const manager = managerRef.current;
    if (!manager || isDragDisabled) {
      for (const d of draggablesRef.current.values()) d.destroy();
      for (const d of droppablesRef.current.values()) d.destroy();
      draggablesRef.current.clear();
      droppablesRef.current.clear();
      return;
    }

    const nextColumnIds = new Set(columnIds);
    for (const [columnId, droppable] of droppablesRef.current) {
      if (!nextColumnIds.has(columnId)) {
        droppable.destroy();
        droppablesRef.current.delete(columnId);
      }
    }
    for (const columnId of columnIds) {
      const columnElement = columnRefs.current[columnId];
      if (!columnElement) continue;
      const existing = droppablesRef.current.get(columnId);
      if (existing) {
        if (existing.element === columnElement) continue;
        existing.destroy();
        droppablesRef.current.delete(columnId);
      }
      droppablesRef.current.set(
        columnId,
        new Droppable(
          {
            id: `column-${columnId}`,
            element: columnElement,
            type: 'column',
            accept: 'task',
          },
          manager,
        ),
      );
    }

    const liveCardIds = new Set<string>();
    for (const columnId of columnIds) {
      for (const card of cardsByColumnId[columnId] ?? []) {
        liveCardIds.add(String(card.id));
      }
    }
    for (const [cardId, draggable] of draggablesRef.current) {
      if (!liveCardIds.has(cardId)) {
        draggable.destroy();
        draggablesRef.current.delete(cardId);
      }
    }
    for (const cardId of liveCardIds) {
      const taskElement = taskRefs.current[cardId];
      if (!taskElement) continue;
      const existing = draggablesRef.current.get(cardId);
      if (existing) {
        if (existing.element === taskElement) continue;
        existing.destroy();
        draggablesRef.current.delete(cardId);
      }
      draggablesRef.current.set(
        cardId,
        new Draggable(
          {
            id: cardId,
            element: taskElement,
            type: 'task',
          },
          manager,
        ),
      );
    }
  }, [cardsByColumnId, columnIds, isDragDisabled]);

  useEffect(() => {
    const draggables = draggablesRef.current;
    const droppables = droppablesRef.current;
    return () => {
      for (const d of draggables.values()) d.destroy();
      for (const d of droppables.values()) d.destroy();
      draggables.clear();
      droppables.clear();
    };
  }, []);

  const ctx = useMemo(
    () => ({ registerColumn, registerCard }),
    [registerColumn, registerCard],
  );

  return (
    <KanbanContext.Provider value={ctx}>
      <div id={id} className={className} style={style}>
        {children}
      </div>
    </KanbanContext.Provider>
  );
}

type ColumnProps = HTMLAttributes<HTMLDivElement> & {
  id: string;
  children: ReactNode;
};

function Column({ id, children, className, ...rest }: ColumnProps) {
  const { registerColumn } = useKanbanContext('Kanban.Column');
  const handleRef = useCallback(
    (element: HTMLElement | null) => registerColumn(id, element),
    [id, registerColumn],
  );

  return (
    <div
      {...rest}
      id={`column-${id}`}
      data-kanban-column={id}
      className={cn(className)}
      ref={handleRef}
    >
      {children}
    </div>
  );
}

function ColumnHeader({ className, children, ...rest }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div {...rest} data-slot="kanban-column-header" className={cn(className)}>
      {children}
    </div>
  );
}

function ColumnBody({ className, children, ...rest }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div {...rest} data-slot="kanban-column-body" className={cn('flex min-h-0 flex-1 flex-col', className)}>
      {children}
    </div>
  );
}

function CardList({ className, children, ...rest }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      {...rest}
      data-task-list
      data-slot="kanban-card-list"
      className={cn('flex flex-col gap-2', className)}
    >
      {children}
    </div>
  );
}

type CardProps = HTMLAttributes<HTMLDivElement> & {
  id: string;
  children: ReactNode;
};

function Card({ id, children, className, ...rest }: CardProps) {
  const { registerCard } = useKanbanContext('Kanban.Card');
  const handleRef = useCallback(
    (element: HTMLElement | null) => registerCard(id, element),
    [id, registerCard],
  );

  return (
    <div
      {...rest}
      data-slot="kanban-card"
      data-kanban-card-id={id}
      className={cn('kanban-task', className)}
      ref={handleRef}
    >
      {children}
    </div>
  );
}

function DragHandle({ className, ...rest }: HTMLAttributes<HTMLSpanElement>) {
  return (
    <span
      {...rest}
      data-slot="kanban-drag-handle"
      className={cn('sr-only', className)}
      aria-hidden={rest['aria-label'] ? undefined : true}
    />
  );
}

export const Kanban = Object.assign(KanbanRoot, {
  Column,
  ColumnHeader,
  ColumnBody,
  CardList,
  Card,
  DragHandle,
});

export default Kanban;
