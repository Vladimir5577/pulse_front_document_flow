/** Вычисляет position между соседями (fractional indexing). */
export function computePosition(prev: number | undefined, next: number | undefined): number {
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

export function sortByPosition<T extends { position: number }>(items: T[]): T[] {
  return [...items].sort((a, b) => a.position - b.position);
}

/** Проставляет новые position (используется при rebalance) — порядок массива не трогает. */
export function applyPositions<T extends { id: number; position: number }>(
  items: T[],
  positions: { id: number; position: number }[],
): T[] {
  const byId = new Map(positions.map((item) => [item.id, item.position]));
  return items.map((item) => {
    const position = byId.get(item.id);
    return position !== undefined && position !== item.position ? { ...item, position } : item;
  });
}
