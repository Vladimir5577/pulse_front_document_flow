/** Перемещает элемент с ключом `movedKey` перед/после `targetKey` в массиве. */
export function reorderByKey<T>(
  items: T[],
  getKey: (item: T) => string,
  movedKey: string,
  targetKey: string,
  before: boolean,
  patch?: Partial<T>,
): T[] {
  const moved = items.find((it) => getKey(it) === movedKey);
  if (!moved) return items;
  const patched = patch ? { ...moved, ...patch } : moved;
  const without = items.filter((it) => getKey(it) !== movedKey);
  const targetIdx = without.findIndex((it) => getKey(it) === targetKey);
  if (targetIdx === -1) return items;
  const insertAt = before ? targetIdx : targetIdx + 1;
  return [...without.slice(0, insertAt), patched, ...without.slice(insertAt)];
}
