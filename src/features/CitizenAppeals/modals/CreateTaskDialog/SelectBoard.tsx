'use client';

import { LayoutHeaderColumns } from '@gravity-ui/icons';
import { Label, ListBox } from '@heroui/react';

import type { ProjectBoard } from '@/types/features/projects';

export function SelectBoard({
  projectName,
  boards,
  onSelect,
}: {
  projectName: string;
  boards: ProjectBoard[];
  onSelect: (board: ProjectBoard) => void;
}) {
  if (boards.length === 0) {
    return <p className="text-muted text-sm">В проекте нет досок.</p>;
  }

  return (
    <>
      <p className="text-muted ps-3 text-sm">
        Проект: <span className="text-foreground">{projectName}</span>
      </p>
      <ListBox
        aria-label="Выберите доску"
        className="max-h-72 w-full overflow-y-auto"
        selectionMode="none"
        onAction={(key) => {
          const board = boards.find((item) => String(item.id) === String(key));
          if (board) onSelect(board);
        }}
      >
        {boards.map((board) => (
          <ListBox.Item key={board.id} id={board.id} textValue={board.title}>
            <LayoutHeaderColumns className="text-muted size-4 shrink-0" />
            <Label>{board.title}</Label>
          </ListBox.Item>
        ))}
      </ListBox>
    </>
  );
}
