'use client';

import { Ellipsis, Plus } from '@gravity-ui/icons';
import { Button, Tooltip } from '@heroui/react';
import type { UseKanbanReturn } from '@heroui-pro/react';
import { Kanban, useKanbanCardPlaceholder, useKanbanColumn } from '@heroui-pro/react';
import type { BoardCard, BoardColumn } from '@/types/features/projects';
import { NotionCard } from './NotionCard';

export type KanbanItem = BoardCard & { status: string };

const colorMap: Record<string, { meta: string; css: string }> = {
  'bg-primary': { meta: 'text-accent', css: 'var(--color-accent)' },
  'bg-warning': { meta: 'text-warning', css: 'var(--color-warning)' },
  'bg-success': { meta: 'text-success', css: 'var(--color-success)' },
  'bg-danger': { meta: 'text-danger',  css: 'var(--color-danger)'  },
  'bg-info': { meta: 'text-accent',  css: 'var(--color-accent)'  },
  'bg-dark': { meta: 'text-muted',   css: 'var(--color-default)' },
};

function resolveColor(headerColor: string) {
  return colorMap[headerColor] ?? { meta: 'text-muted', css: 'var(--color-default)' };
}

function EmptyColumnState({ isDropTarget }: { isDropTarget: boolean }) {
  if (isDropTarget) {
    return (
      <div
        className="kanban__drop-indicator box-border min-h-[var(--kanban-drop-height,2.5rem)] w-full min-w-0 shrink-0"
        data-drop-target
      />
    );
  }

  return <span className="text-muted w-full py-6 text-center text-sm">No tasks yet.</span>;
}

export function NotionColumn({
  column,
  kanban,
}: {
  column: BoardColumn;
  kanban: UseKanbanReturn<KanbanItem>;
}) {
  const { renderDropIndicator } = useKanbanCardPlaceholder({
    renderIndicator: (target) => <Kanban.DropIndicator target={target} />,
  });
  const { dragAndDropHooks, items } = useKanbanColumn(kanban, String(column.id), {
    renderDropIndicator,
  });

  const { css: c } = resolveColor(column.headerColor);
  const bgAlpha8 = `color-mix(in oklch, ${c} 8%, transparent)`;
  const bgAlpha15 = `color-mix(in oklch, ${c} 15%, transparent)`;

  return (
    <Kanban.Column className="gap-0">
      <div className="bg-background sticky top-0 z-10 pt-2">
        <Kanban.ColumnHeader
          className="rounded-t-[calc(var(--radius-2xl)_+_var(--radius-sm))] px-3 py-2.5"
          style={{ backgroundColor: bgAlpha8 }}
        >
          <span
            className="flex items-center gap-2 rounded-[calc(var(--radius)*infinity)] px-3 py-1"
            style={{ backgroundColor: bgAlpha15 }}
          >
            <Kanban.ColumnIndicator style={{ backgroundColor: c }} />
            <Kanban.ColumnTitle>{column.title}</Kanban.ColumnTitle>
          </span>
          <Kanban.ColumnCount style={{ color: c }}>{items.length}</Kanban.ColumnCount>
          <Kanban.ColumnActions>
            <Tooltip delay={300}>
              <Button isIconOnly aria-label="Add task" size="sm" variant="ghost" style={{ color: c }}>
                <Plus />
              </Button>
              <Tooltip.Content>Add task</Tooltip.Content>
            </Tooltip>
            <Tooltip delay={300}>
              <Button isIconOnly aria-label="More options" size="sm" variant="ghost" style={{ color: c }}>
                <Ellipsis />
              </Button>
              <Tooltip.Content>More options</Tooltip.Content>
            </Tooltip>
          </Kanban.ColumnActions>
        </Kanban.ColumnHeader>
      </div>
      <Kanban.ColumnBody className="rounded-t-none" style={{ backgroundColor: bgAlpha8 }}>
        <Kanban.CardList
          aria-label={column.title}
          className="pb-2 pt-0 [&[data-empty]]:items-stretch [&[data-empty]]:justify-start [&_[data-slot=kanban-empty]]:w-full [&_[data-slot=kanban-empty]]:p-0"
          dragAndDropHooks={dragAndDropHooks}
          items={items}
          renderEmptyState={({ isDropTarget }) => (
            <EmptyColumnState isDropTarget={isDropTarget} />
          )}
        >
          {(task) => (
            <Kanban.Card textValue={task.title}>
              <NotionCard task={task} />
            </Kanban.Card>
          )}
        </Kanban.CardList>
      </Kanban.ColumnBody>
    </Kanban.Column>
  );
}
