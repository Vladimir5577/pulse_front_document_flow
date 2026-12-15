import type { FileGroupDetail } from '@/types/features/fileGroups';

/**
 * Что именно отобрали у текущего пользователя между двумя ответами detail.
 * Повышение прав и удаление файлов событиями не считаются: уведомлять не о чем.
 */
export type FileGroupAccessEvent =
  | { kind: 'deleted' }
  | { kind: 'file_deleted'; fileName?: string }
  | { kind: 'catalog' }
  | { kind: 'upload' }
  | { kind: 'edit'; fileNames: string[] };

export type FileGroupAccessNotice = {
  title: string;
  message: string;
  confirmLabel: string;
};

/** 403/404 на detail — это и есть потеря доступа: файлов каталога больше не видно. */
export function isFileGroupAccessError(error: unknown): boolean {
  const status = (error as { status?: number } | null)?.status;

  return status === 403 || status === 404;
}

export function diffFileGroupAccess(
  previous: FileGroupDetail | null,
  next: FileGroupDetail,
): FileGroupAccessEvent[] {
  if (!previous || previous.group.isOwner || next.group.isOwner) {
    return [];
  }

  const events: FileGroupAccessEvent[] = [];
  if (previous.group.canUpload && !next.group.canUpload) {
    events.push({ kind: 'upload' });
  }

  const writable = new Set(previous.files.filter((file) => file.canWrite).map((file) => file.id));
  const lost = next.files
    .filter((file) => writable.has(file.id) && !file.canWrite)
    .map((file) => file.name);
  if (lost.length > 0) {
    events.push({ kind: 'edit', fileNames: lost });
  }

  return events;
}

const MAX_NAMES = 3;

/** ««a», «b» и ещё 2» — без простыни имён в модалке. */
function filesList(names: string[]): string {
  const quoted = names.slice(0, MAX_NAMES).map((name) => `«${name}»`);
  const rest = names.length - quoted.length;
  if (rest > 0) {
    return `${quoted.join(', ')} и ещё ${rest}`;
  }
  if (quoted.length === 1) {
    return quoted[0];
  }

  return `${quoted.slice(0, -1).join(', ')} и ${quoted.at(-1)}`;
}

function byWhom(ownerName?: string | null): string {
  const name = ownerName?.trim();

  return name ? `Права изменил создатель каталога — ${name}.` : 'Права изменил создатель каталога.';
}

export function buildFileGroupAccessNotice(
  events: FileGroupAccessEvent[],
  context: { groupName?: string | null; ownerName?: string | null },
): FileGroupAccessNotice {
  const name = context.groupName?.trim();
  const groupGenitive = name ? `каталога «${name}»` : 'каталога';
  const groupPrepositional = name ? `в каталоге «${name}»` : 'в каталоге';
  const groupPrepositionalSentence = `${groupPrepositional[0].toUpperCase()}${groupPrepositional.slice(1)}`;
  const edit = events.find(
    (event): event is Extract<FileGroupAccessEvent, { kind: 'edit' }> => event.kind === 'edit',
  );

  if (events.some((event) => event.kind === 'deleted')) {
    return {
      title: 'Каталог удалён',
      message: name
        ? `Каталог «${name}» удалил создатель. Файлы каталога больше недоступны.`
        : 'Создатель удалил каталог. Файлы каталога больше недоступны.',
      confirmLabel: 'Понятно',
    };
  }

  const fileDeleted = events.find(
    (event): event is Extract<FileGroupAccessEvent, { kind: 'file_deleted' }> =>
      event.kind === 'file_deleted',
  );
  if (fileDeleted) {
    const fileLabel = fileDeleted.fileName ? `«${fileDeleted.fileName}»` : 'Файл';
    return {
      title: 'Файл удалён',
      message: `${fileLabel} удалили ${groupPrepositional}.`,
      confirmLabel: 'Понятно',
    };
  }

  if (events.some((event) => event.kind === 'catalog')) {
    return {
      title: 'Доступ к каталогу закрыт',
      message: `Вас убрали из ${groupGenitive}. Файлы каталога больше недоступны. ${byWhom(context.ownerName)}`,
      confirmLabel: 'Понятно',
    };
  }

  if (events.some((event) => event.kind === 'upload')) {
    const extra = edit
      ? ` Также отозвано право редактировать ${filesList(edit.fileNames)}.`
      : '';

    return {
      title: 'Загрузка в каталог недоступна',
      message: `${groupPrepositionalSentence} у вас больше нет права загружать файлы.${extra} ${byWhom(context.ownerName)}`,
      confirmLabel: 'Понятно',
    };
  }

  if (edit) {
    const subject = edit.fileNames.length === 1
      ? `файл ${filesList(edit.fileNames)} теперь доступен только для просмотра`
      : `файлы ${filesList(edit.fileNames)} теперь доступны только для просмотра`;

    return {
      title: 'Право редактирования отозвано',
      message: `${groupPrepositionalSentence} ${subject}. ${byWhom(context.ownerName)}`,
      confirmLabel: 'Понятно',
    };
  }

  return {
    title: 'Права в каталоге изменились',
    message: `Создатель изменил ваши права ${groupPrepositional}.`,
    confirmLabel: 'Понятно',
  };
}
