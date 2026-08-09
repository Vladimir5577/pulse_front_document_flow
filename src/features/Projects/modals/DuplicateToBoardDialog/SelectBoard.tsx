'use client';

import { LayoutHeaderColumns } from '@gravity-ui/icons';
import { Label, ListBox } from '@heroui/react';
import { useMemo } from 'react';
import { sortBoards } from '@/features/Projects/utils/boardReorder';
import { useAppSelector } from '@/redux/hooks';
import type { ProjectBoard } from '@/types/features/projects';

interface SelectBoardProps {
  onSelect: (board: ProjectBoard) => void;
}

export function SelectBoard({ onSelect }: SelectBoardProps) {
  const projectBoards = useAppSelector((state) => state.projects.view.data?.boards);
  const currentBoardId = useAppSelector((state) => state.projects.view.currentBoardId);

  const boards = useMemo(
    () => sortBoards(projectBoards ?? []).filter((board) => board.id !== currentBoardId),
    [projectBoards, currentBoardId],
  );

  if (boards.length === 0) {
    return <p className="text-muted text-sm">В проекте нет других досок.</p>;
  }

  return (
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
  );
}
