'use client';

import { TrashBin } from '@gravity-ui/icons';
import { Button, Input, Label, Spinner, TextField } from '@heroui/react';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';

import { toast } from '@/components/Toast';
import {
  createDocumentBoard,
  deleteDocumentBoard,
  fetchDocumentBoards,
  type DocumentBoardSummary,
} from '@/features/DocumentsFlow/DocumentBoards/boardApi';

function formatUpdated(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleString('ru-RU', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
}

export function DocumentBoardList() {
  const router = useRouter();
  const [items, setItems] = useState<DocumentBoardSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [title, setTitle] = useState('');
  const [creating, setCreating] = useState(false);
  const [deletingId, setDeletingId] = useState<number | null>(null);

  const load = useCallback(async () => {
    const next = await fetchDocumentBoards();
    setItems(next);
  }, []);

  useEffect(() => {
    let cancelled = false;
    void fetchDocumentBoards()
      .then((next) => {
        if (!cancelled) setItems(next);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const handleCreate = async () => {
    const name = title.trim() || 'Схема';
    setCreating(true);
    try {
      const board = await createDocumentBoard({ title: name });
      router.push(`/document-boards/${board.id}`);
    } catch {
      setCreating(false);
    }
  };

  const handleDelete = async (board: DocumentBoardSummary) => {
    setDeletingId(board.id);
    try {
      await deleteDocumentBoard(board.id);
      await load();
      toast.success('Схема удалена');
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-4 p-4">
      <h1 className="text-lg font-semibold">Схемы</h1>
      <div className="flex items-end gap-2">
        <TextField className="min-w-0 flex-1" name="board-title">
          <Label>Название</Label>
          <Input
            value={title}
            variant="secondary"
            onChange={(event) => setTitle(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter') void handleCreate();
            }}
          />
        </TextField>
        <Button isDisabled={creating} variant="primary" onPress={() => void handleCreate()}>
          Создать
        </Button>
      </div>

      {loading ? (
        <div className="flex justify-center py-10">
          <Spinner color="accent" />
        </div>
      ) : items.length === 0 ? (
        <p className="text-muted text-sm">Схем пока нет. Создайте первую или добавьте схему во вкладке файлов документа.</p>
      ) : (
        <ul className="border-border bg-default flex flex-col rounded-xl border">
          {items.map((board) => (
            <li key={board.id} className="border-border flex items-center gap-2 border-b px-3 py-2 last:border-b-0">
              <button
                className="min-w-0 flex-1 text-left"
                type="button"
                onClick={() => router.push(`/document-boards/${board.id}`)}
              >
                <span className="block truncate text-sm font-medium">{board.title}</span>
                <span className="text-muted block truncate text-xs">
                  {board.documentName ? `Документ: ${board.documentName}` : 'Без документа'}
                  {board.updatedAt ? ` · ${formatUpdated(board.updatedAt)}` : ''}
                </span>
              </button>
              {board.canManage ? (
                <Button
                  isIconOnly
                  aria-label="Удалить схему"
                  isDisabled={deletingId === board.id}
                  size="sm"
                  variant="ghost"
                  onPress={() => void handleDelete(board)}
                >
                  {deletingId === board.id ? <Spinner size="sm" color="accent" /> : <TrashBin className="size-3.5" />}
                </Button>
              ) : null}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
