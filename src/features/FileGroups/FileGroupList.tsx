'use client';

import { TrashBin } from '@gravity-ui/icons';
import { Button, Input, Label, Spinner, TextField } from '@heroui/react';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';

import { toast } from '@/components/Toast';
import { createFileGroup, deleteFileGroup, fetchFileGroups, type FileGroupSummary } from '@/features/FileGroups/api';

export function FileGroupList() {
  const router = useRouter();
  const [items, setItems] = useState<FileGroupSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [name, setName] = useState('');
  const [creating, setCreating] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setItems(await fetchFileGroups());
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const handleCreate = async () => {
    const title = name.trim();
    if (!title) return;
    setCreating(true);
    try {
      await createFileGroup(title);
      setName('');
      await load();
      toast.success('Группа создана');
    } finally {
      setCreating(false);
    }
  };

  const handleDelete = async (group: FileGroupSummary) => {
    if (!window.confirm(`Удалить группу «${group.name}» вместе с файлами?`)) return;
    await deleteFileGroup(group.id);
    await load();
    toast.success('Группа удалена');
  };

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-4 p-4">
      <h1 className="text-lg font-semibold">Общие файлы</h1>
      <p className="text-muted text-sm">
        Группа и папки. Приглашённые видят все файлы, править офисные может тот, кому создатель выдал запись.
      </p>
      <div className="flex items-end gap-2">
        <TextField className="min-w-0 flex-1" name="file-group-name">
          <Label>Название группы</Label>
          <Input
            value={name}
            variant="secondary"
            onChange={(event) => setName(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter') void handleCreate();
            }}
          />
        </TextField>
        <Button isDisabled={creating || name.trim() === ''} variant="primary" onPress={() => void handleCreate()}>
          Создать
        </Button>
      </div>
      {loading ? (
        <div className="flex justify-center py-10">
          <Spinner color="accent" />
        </div>
      ) : items.length === 0 ? (
        <p className="text-muted text-sm">Групп пока нет.</p>
      ) : (
        <ul className="border-border bg-default flex flex-col rounded-xl border">
          {items.map((group) => (
            <li key={group.id} className="border-border flex items-center gap-2 border-b px-3 py-2 last:border-b-0">
              <button
                className="min-w-0 flex-1 text-left"
                type="button"
                onClick={() => router.push(`/file-groups/${group.id}`)}
              >
                <span className="block truncate text-sm font-medium">{group.name}</span>
                <span className="text-muted block truncate text-xs">
                  {group.isOwner ? 'Вы создатель' : 'Вас пригласили'}
                  {` · участников ${group.memberCount}`}
                </span>
              </button>
              {group.isOwner ? (
                <Button isIconOnly aria-label="Удалить группу" size="sm" variant="ghost" onPress={() => void handleDelete(group)}>
                  <TrashBin />
                </Button>
              ) : null}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
