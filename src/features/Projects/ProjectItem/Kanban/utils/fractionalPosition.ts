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
