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

/** Версии, которые пришли по сокету и победили локальные, больше не шлём обратно. */
export function rememberRemoteVersions(
  scene: readonly VersionedElement[],
  remote: readonly VersionedElement[],
  sent: Map<string, number>,
): void {
  const versions = new Map<string, number>();
  for (const element of scene) versions.set(element.id, element.version);
  for (const element of remote) {
    if (versions.get(element.id) === element.version) sent.set(element.id, element.version);
  }
}
