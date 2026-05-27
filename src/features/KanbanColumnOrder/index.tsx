'use client';

import type { Key } from '@heroui/react';
import { Label, ListBox, Select, Spinner } from '@heroui/react';
import { useSearchParams } from 'next/navigation';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import {
  resetBoardView,
  resetProjectView,
  setCurrentBoardId,
} from '@/redux/projects/projectsSlice';
import { fetchProjectBoard } from '@/redux/projects/projectsThunkBoards';
import { fetchProjectById } from '@/redux/projects/projectsThunk';
import { BoardsTabs } from '@/features/Projects/ProjectItem/BoardsTabs';
import { KanbanColumnOrderView } from './KanbanView';

const PROJECT_SEARCH_PARAM = 'project';

export function KanbanColumnOrderPage() {
  const dispatch = useAppDispatch();
  const searchParams = useSearchParams();
  const user = useAppSelector((state) => state.auth.user);
  const { data: project, loading, error, currentBoardId } = useAppSelector(
    (state) => state.projects.view,
  );

  const navProjects = useMemo(() => user?.projects ?? [], [user?.projects]);
  const [selectedProjectId, setSelectedProjectId] = useState<number | null>(null);

  const projectIdFromUrl = useMemo(() => {
    const raw = searchParams.get(PROJECT_SEARCH_PARAM);
    if (raw == null) return null;
    const parsed = Number(raw);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
  }, [searchParams]);

  useEffect(() => {
    if (projectIdFromUrl != null) {
      setSelectedProjectId(projectIdFromUrl);
      return;
    }
    if (selectedProjectId == null && navProjects.length > 0) {
      setSelectedProjectId(navProjects[0].id);
    }
  }, [navProjects, projectIdFromUrl, selectedProjectId]);

  useEffect(() => {
    if (selectedProjectId == null) {
      return;
    }
    dispatch(setCurrentBoardId(null));
    dispatch(resetBoardView());
    void dispatch(fetchProjectById(selectedProjectId));
    return () => {
      dispatch(resetProjectView());
    };
  }, [dispatch, selectedProjectId]);

  useEffect(() => {
    if (!project || project.id !== selectedProjectId || currentBoardId == null) {
      return;
    }
    const boardBelongsToProject = project.boards.some((b) => b.id === currentBoardId);
    if (!boardBelongsToProject) {
      return;
    }
    void dispatch(fetchProjectBoard(project.id, currentBoardId));
  }, [currentBoardId, dispatch, project, selectedProjectId]);

  const currentBoard =
    project?.boards.find((b) => b.id === currentBoardId) ?? null;

  const handleProjectChange = useCallback((value: Key | null) => {
    if (value == null) return;
    const nextId = Number(value);
    if (!Number.isFinite(nextId) || nextId <= 0) return;
    setSelectedProjectId(nextId);
  }, []);

  if (navProjects.length === 0) {
    return (
      <div className="p-4 md:p-6">
        <p className="text-muted text-sm">Нет доступных проектов. Создайте проект в боковом меню.</p>
      </div>
    );
  }

  return (
    <div className="flex h-[calc(100dvh-4rem)] flex-col gap-3 p-2 md:p-4">
      <div className="flex flex-col gap-2 md:flex-row md:items-end md:justify-between">
        <div>
          <h1 className="text-foreground text-lg font-semibold">Порядок колонок Kanban</h1>
          <p className="text-muted mt-1 max-w-2xl text-sm">
            Отдельный режим доски: колонки переставляются кнопками «влево» / «вправо». Карточки
            по-прежнему перетаскиваются мышью, как на странице проекта.
          </p>
        </div>
        <Select
          aria-label="Проект"
          className="w-full max-w-xs"
          placeholder="Выберите проект"
          value={selectedProjectId != null ? String(selectedProjectId) : null}
          onChange={handleProjectChange}
        >
          <Label className="sr-only">Проект</Label>
          <Select.Trigger>
            <Select.Value />
            <Select.Indicator />
          </Select.Trigger>
          <Select.Popover>
            <ListBox>
              {navProjects.map((p) => (
                <ListBox.Item key={p.id} id={String(p.id)} textValue={p.name}>
                  {p.name}
                  <ListBox.ItemIndicator />
                </ListBox.Item>
              ))}
            </ListBox>
          </Select.Popover>
        </Select>
      </div>

      {loading ? (
        <div className="flex min-h-64 flex-1 items-center justify-center">
          <Spinner size="lg" color="accent" />
        </div>
      ) : error ? (
        <p className="text-muted text-sm">{error}</p>
      ) : project ? (
        <>
          <BoardsTabs />
          {currentBoard ? <KanbanColumnOrderView /> : null}
        </>
      ) : null}
    </div>
  );
}
