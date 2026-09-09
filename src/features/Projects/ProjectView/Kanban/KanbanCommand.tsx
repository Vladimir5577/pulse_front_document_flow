'use client';

import { Button } from '@heroui/react';
import { Command } from '@heroui-pro/react';
import { Magnifier } from '@gravity-ui/icons';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import type { Key } from 'react-aria-components';
import { projectTaskPath } from '@/features/Projects/utils/projectViewPaths';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { selectBoardColumns, selectBoardItems } from '@/redux/projects/selectors/projectsSelector';
import { openTaskFromBoard } from '@/redux/taskView/thunks/cards';

/** Палитра быстрого поиска задач по доске (Ctrl/Cmd+K). Pro Command с встроенным фильтром. */
export function KanbanCommand() {
  const dispatch = useAppDispatch();
  const router = useRouter();
  const items = useAppSelector(selectBoardItems);
  const columns = useAppSelector(selectBoardColumns);
  const projectId = useAppSelector((state) => state.projects.view.data?.id);
  const boardId = useAppSelector((state) => state.projects.boardView.data?.id);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.code === 'KeyF') {
        event.preventDefault();
        setOpen((value) => !value);
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, []);

  const columnTitle = (status: string) =>
    columns.find((column) => String(column.id) === status)?.title ?? '';

  const handleAction = (key: Key) => {
    setOpen(false);
    const cardId = Number(key);
    void dispatch(openTaskFromBoard(cardId));
    if (projectId != null && boardId != null) {
      router.push(projectTaskPath(projectId, boardId, cardId), { scroll: false });
    }
  };

  return (
    <>
      <Button
        id="tour-kanban-search"
        size="sm"
        variant="outline"
        onPress={() => setOpen(true)}
        aria-label="Поиск задач"
        className="min-w-0 max-h-[32px] max-w-[32px] sm:max-w-full"
      >
        <Magnifier className="size-4" />
        <span className="hidden sm:inline">Поиск задач</span>
        <kbd className="border-separator text-muted ml-2 hidden rounded border px-1.5 text-[10px] sm:inline-flex">
          Ctrl+F
        </kbd>
      </Button>
      <Command>
        <Command.Backdrop isOpen={open} onOpenChange={setOpen}>
          <Command.Container>
            <Command.Dialog aria-label="Поиск задач">
              <Command.InputGroup autoFocus>
                <Command.InputGroup.Input placeholder="Поиск задач по названию…" />
              </Command.InputGroup>
              <Command.List
                aria-label="Найденные задачи"
                items={items}
                onAction={handleAction}
                renderEmptyState={() => (
                  <div className="text-muted p-4 text-center text-sm">Ничего не найдено</div>
                )}
              >
                {(task) => (
                  <Command.Item id={String(task.id)} textValue={task.title}>
                    <span className="min-w-0 flex-1 truncate">{task.title}</span>
                    {columnTitle(task.status) && (
                      <span className="text-muted ml-2 shrink-0 text-xs">
                        {columnTitle(task.status)}
                      </span>
                    )}
                  </Command.Item>
                )}
              </Command.List>
            </Command.Dialog>
          </Command.Container>
        </Command.Backdrop>
      </Command>
    </>
  );
}
