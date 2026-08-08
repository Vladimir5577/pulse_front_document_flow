import type { ProjectBoard } from '@/types/features/projects';

function computePosition(prev: number | undefined, next: number | undefined): number {
  if (prev !== undefined && next !== undefined) {
    return (prev + next) / 2;
  }
  if (prev !== undefined) {
    return prev + 1;
  }
  if (next !== undefined) {
    return next / 2;
  }
  return 1;
}

export function sortBoards(boards: ProjectBoard[]): ProjectBoard[] {
  return [...boards].sort((a, b) => a.position - b.position);
}

/** Первая доска по position — единый источник для path `/projects/:id`. */
export function getFirstBoardId(boards: readonly ProjectBoard[]): number | null {
  if (boards.length === 0) return null;
  let first = boards[0];
  for (let i = 1; i < boards.length; i++) {
    if (boards[i].position < first.position) first = boards[i];
  }
  return first.id;
}

export function commitBoardReorder(
  boards: ProjectBoard[],
  movedId: number,
  newIndex: number,
): { boards: ProjectBoard[]; newPosition: number } | null {
  const oldIndex = boards.findIndex((b) => b.id === movedId);
  if (oldIndex === -1 || oldIndex === newIndex) return null;

  const reordered = [...boards];
  const [moved] = reordered.splice(oldIndex, 1);
  reordered.splice(newIndex, 0, moved);

  const newPosition = computePosition(
    newIndex > 0 ? reordered[newIndex - 1].position : undefined,
    newIndex < reordered.length - 1 ? reordered[newIndex + 1].position : undefined,
  );

  return {
    boards: reordered.map((board) =>
      board.id === movedId ? { ...board, position: newPosition } : board,
    ),
    newPosition,
  };
}

