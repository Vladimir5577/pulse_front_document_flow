'use client';

import { Spinner } from '@heroui/react';
import { Kanban, useKanban } from '@heroui-pro/react';
import { useAppSelector } from '@/redux/hooks';
import type { BoardColumn } from '@/types/features/projects';
import { NotionColumn, type KanbanItem } from './NotionColumn';

function KanbanBoard({ columns }: { columns: BoardColumn[] }) {
  const sorted = [...columns].sort((a, b) => a.position - b.position);

  const items: KanbanItem[] = sorted.flatMap((col) =>
    col.cards.map((card) => ({ ...card, status: String(col.id) })),
  );

  const kanban = useKanban<KanbanItem>({
    getColumn: (item) => item.status,
    getKey: (item) => String(item.id),
    initialItems: items,
    setColumn: (item, column) => ({ ...item, status: column }),
  });

  return (
    <div className="h-full w-max min-w-full pr-3">
      <Kanban
        hideScrollBar
        isEnabled={false}
        className="h-full items-stretch !overflow-x-visible overflow-visible ![grid-auto-columns:minmax(280px,280px)] [grid-auto-rows:1fr]"
      >
        {sorted.map((col) => (
          <NotionColumn key={col.id} column={col} kanban={kanban} />
        ))}
      </Kanban>
    </div>
  );
}

export function KanbanHeroUI() {
  const { data: boardData, loading, error } = useAppSelector(
    (state) => state.projects.boardView,
  );

  if (loading) {
    return (
      <div className="flex min-h-64 items-center justify-center">
        <Spinner size="lg" color="accent" />
      </div>
    );
  }

  if (error) {
    return <p className="text-muted p-4 text-sm">{error}</p>;
  }

  if (!boardData) return null;

  return (
    <div className="min-h-0 flex-1 overflow-x-auto overflow-y-hidden">
      <KanbanBoard key={boardData.id} columns={boardData.columns} />
    </div>
  );
}
