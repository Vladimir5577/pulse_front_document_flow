export type VersionedElement = { id: string; version: number };

export type SizedFile = { dataURL?: string };

export function fileSize(file: SizedFile | undefined): number {
  return file?.dataURL?.length ?? 0;
}

export function pendingElements<T extends VersionedElement>(
  elements: readonly T[],
  sent: ReadonlyMap<string, number>,
): T[] {
  const pending: T[] = [];
  for (const element of elements) {
    if (sent.get(element.id) !== element.version) pending.push(element);
  }
  return pending;
}

export function pendingFiles<T extends SizedFile>(
  files: Record<string, T>,
  sent: ReadonlyMap<string, number>,
): Record<string, T> {
  const pending: Record<string, T> = {};
  for (const id of Object.keys(files)) {
    if (sent.get(id) !== fileSize(files[id])) pending[id] = files[id];
  }
  return pending;
}

export function rememberElementVersions(elements: readonly VersionedElement[], sent: Map<string, number>): void {
  for (const element of elements) sent.set(element.id, element.version);
}

export function rememberFileSizes(files: Record<string, SizedFile>, sent: Map<string, number>): void {
  for (const id of Object.keys(files)) sent.set(id, fileSize(files[id]));
}

/**
 * После чужого пакета Excalidraw может поднять version (починка индексов).
 * Эти фигуры уже на холсте — помечаем их отправленными, иначе следующий кадр
 * увезёт всю сцену и затрёт правки соседа более старым номером.
 * Неотправленную свою правку, которую reconcile оставил, не помечаем.
 */
export function rememberAppliedScene(
  before: readonly VersionedElement[],
  after: readonly VersionedElement[],
  sent: Map<string, number>,
): void {
  const beforeVersion = new Map<string, number>();
  for (const element of before) beforeVersion.set(element.id, element.version);
  for (const element of after) {
    const previous = beforeVersion.get(element.id);
    const keptUnsentLocal =
      previous !== undefined && sent.get(element.id) !== previous && previous === element.version;
    if (!keptUnsentLocal) sent.set(element.id, element.version);
  }
}
