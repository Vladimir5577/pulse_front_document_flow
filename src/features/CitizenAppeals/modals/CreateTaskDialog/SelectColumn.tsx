'use client';

import { Label, ListBox, Spinner } from '@heroui/react';
import { useEffect, useState } from 'react';

import { toast } from '@/components/Toast';
import { resolveColor } from '@/features/Projects/utils/columnColor';
import { useAppDispatch } from '@/redux/hooks';
import { fetchProjectBoardDetail } from '@/redux/projects/thunks/boards';
import type { BoardColumn } from '@/types/features/projects';

export function SelectColumn({
  projectId,
  boardId,
  boardTitle,
  onSelect,
  onError,
}: {
  projectId: number;
  boardId: number;
  boardTitle: string;
  onSelect: (column: BoardColumn) => void;
  onError: () => void;
}) {
  const dispatch = useAppDispatch();
  const [columns, setColumns] = useState<BoardColumn[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;

    setLoading(true);
    setColumns([]);

    void dispatch(fetchProjectBoardDetail(projectId, boardId))
      .then((detail) => {
        if (!cancelled) setColumns(detail.columns);
      })
      .catch(() => {
        if (cancelled) return;
        toast.error('Не удалось загрузить колонки доски');
        onError();
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [boardId, dispatch, onError, projectId]);

  return (
    <>
      <p className="text-muted ps-3 text-sm">
        Доска: <span className="text-foreground">{boardTitle}</span>
      </p>
      {loading ? (
        <div className="flex justify-center py-6">
          <Spinner size="sm" color="accent" />
        </div>
      ) : columns.length === 0 ? (
        <p className="text-muted ps-3 text-sm">На доске нет колонок.</p>
      ) : (
        <ListBox
          aria-label="Выберите колонку"
          className="max-h-72 w-full overflow-y-auto"
          selectionMode="none"
          onAction={(key) => {
            const column = columns.find((item) => String(item.id) === String(key));
            if (column) onSelect(column);
          }}
        >
          {columns.map((column) => {
            const color = resolveColor(column.headerColor);
            return (
              <ListBox.Item key={column.id} id={column.id} textValue={column.title}>
                <span
                  className="size-2.5 shrink-0 rounded-full"
                  style={{ backgroundColor: color }}
                />
                <Label>{column.title}</Label>
              </ListBox.Item>
            );
          })}
        </ListBox>
      )}
    </>
  );
}
