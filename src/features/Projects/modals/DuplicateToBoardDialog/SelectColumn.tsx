'use client';

import type { Key, Selection } from '@heroui/react';
import { ListBox, Spinner } from '@heroui/react';
import { useEffect, useState } from 'react';
import { toast } from '@/components/Toast';
import { columnColorMix, resolveColor } from '@/features/Projects/utils/columnColor';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { fetchProjectBoardDetail } from '@/redux/projects/thunks/boards';
import type { BoardColumn } from '@/types/features/projects';

interface SelectColumnProps {
  boardId: number;
  projectId?: number;
  boardTitle: string;
  selectedColumnId: number | null;
  disabled?: boolean;
  onSelect: (columnId: number) => void;
  onError: () => void;
}

export function SelectColumn({
  boardId,
  projectId: projectIdProp,
  boardTitle,
  selectedColumnId,
  disabled = false,
  onSelect,
  onError,
}: SelectColumnProps) {
  const dispatch = useAppDispatch();
  const currentProjectId = useAppSelector((state) => state.projects.view.data?.id);
  const projectId = projectIdProp ?? currentProjectId;
  const [columns, setColumns] = useState<BoardColumn[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (projectId == null) return;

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
  }, [boardId, projectId, dispatch, onError]);

  const handleSelectionChange = (keys: Selection) => {
    if (disabled) return;
    const key = keys === 'all' ? null : ([...keys][0] as Key | undefined);
    if (key == null) return;
    onSelect(Number(key));
  };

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
          selectionMode="single"
          selectedKeys={selectedColumnId == null ? new Set() : new Set([selectedColumnId])}
          onSelectionChange={handleSelectionChange}
          disabledKeys={disabled ? columns.map((column) => column.id) : undefined}
        >
          {columns.map((column) => {
            const color = resolveColor(column.headerColor);
            return (
              <ListBox.Item
                key={column.id}
                id={column.id}
                textValue={column.title}
                className="min-w-0 rounded-md"
              >
                <span
                  className="text-foreground inline-flex w-fit min-w-0 items-center rounded-[calc(var(--radius)*infinity)] px-3 py-1 text-sm"
                  style={{ backgroundColor: columnColorMix(color, 35) }}
                >
                  {column.title}
                </span>
                <ListBox.ItemIndicator />
              </ListBox.Item>
            );
          })}
        </ListBox>
      )}
    </>
  );
}
