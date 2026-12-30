import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import { selectCardsByColumnId } from '@/redux/projects/selectors/projectsSelector';
import type { KanbanItem } from '@/types/features/projects';
import { KanbanBoard } from './KanbanBoard';

const dispatch = vi.fn().mockResolvedValue(undefined);
const patch = vi.fn();
const replace = vi.fn();
const renderKanban = vi.fn();
const full = [1, 2, 3, 4].map((id) => ({ id, position: id, status: '7' }) as KanbanItem);

vi.mock('@dnd-kit/react', () => ({ DragDropProvider: () => null }));
vi.mock('@dnd-kit/dom', () => ({}));
vi.mock('@dnd-kit/react/sortable', () => ({}));
vi.mock('@/components/Kanban', () => ({ Kanban: (props: unknown) => { renderKanban(props); return null; } }));
vi.mock('@/components/Toast', () => ({ toast: { error: vi.fn() } }));
vi.mock('@/features/Projects/utils/rightsUtils', () => ({ isActionAllowed: () => true }));
vi.mock('@/redux/hooks', () => ({
  useAppDispatch: () => dispatch,
  useAppSelector: (select: unknown) => select === selectCardsByColumnId ? { 7: full } : 'KANBAN_ADMIN',
}));
vi.mock('@/redux/projects/selectors/projectsSelector', () => ({ selectCardsByColumnId: vi.fn() }));
vi.mock('@/redux/projects/slices', () => ({ boardCardsByColumnReplaced: (value: unknown) => replace(value) }));
vi.mock('@/redux/projects/thunks/columns', () => ({}));
vi.mock('@/redux/taskView/thunks/cards', () => ({ patchBoardCard: (...args: unknown[]) => patch(...args) }));
vi.mock('./AddColumnButton', () => ({ AddColumnButton: () => null }));
vi.mock('./KanbanColumn', () => ({ KanbanColumn: () => null }));
vi.mock('./hooks/useKanbanBoardRealtime', () => ({ useKanbanBoardRealtime: vi.fn() }));

it('places a moved card before the hidden neighbour and restores the full column on failure', async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  const root = createRoot(document.createElement('div'));
  try {
    await act(async () => root.render(
      <KanbanBoard
        boardId={1}
        projectId={2}
        columns={[{ id: 7, title: 'Column', headerColor: '', position: 1 }]}
        cardsByColumnId={{ 7: [full[0], full[2], full[3]] }}
        onOpenCardMenu={vi.fn()}
        onOpenStickerMenu={vi.fn()}
        onOpenStickerDueDate={vi.fn()}
        onOpenStickerLabels={vi.fn()}
        onOpenStickerPriority={vi.fn()}
        onOpenStickerUserAssignee={vi.fn()}
        openLabelsCardId={null}
      />,
    ));
    dispatch.mockResolvedValueOnce(undefined).mockRejectedValueOnce(new Error('offline'));
    const { onCardsReorder } = renderKanban.mock.calls[0][0];
    await act(async () => onCardsReorder({ 7: [full[0], full[3], full[2]] }, '4'));
    expect(patch).toHaveBeenCalledWith(4, { columnId: 7, position: 1.5 });
    expect(replace).toHaveBeenNthCalledWith(1, { 7: [full[0], { ...full[3], position: 1.5 }, full[1], full[2]] });
    expect(replace).toHaveBeenNthCalledWith(2, { 7: full });
  } finally {
    await act(async () => root.unmount());
    vi.unstubAllGlobals();
  }
});
