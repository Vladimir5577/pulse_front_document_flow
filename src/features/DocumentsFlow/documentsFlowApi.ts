import type { DocumentUserBriefDto } from '@/types/features/documentsFlow';

export const DOCUMENTS_FLOW_API = '/spa/api/documents-flow';

export function documentsFlowUrl(path: string, query?: URLSearchParams): string {
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  const base = `${DOCUMENTS_FLOW_API}${normalizedPath}`;
  if (!query || query.toString() === '') {
    return base;
  }

  return `${base}?${query.toString()}`;
}

export function getDefaultDocumentDeadline(): string {
  const date = new Date();
  date.setDate(date.getDate() + 7);

  return date.toISOString().slice(0, 10);
}

/** Нормализация пользователя из documents-flow API (camelCase / snake_case). */
export function normalizeDocumentUser(raw: unknown): DocumentUserBriefDto | null {
  if (!raw || typeof raw !== 'object') return null;

  const row = raw as Record<string, unknown>;
  const id = Number(row.id);
  if (!Number.isFinite(id) || id <= 0) return null;

  const fullName = row.fullName ?? row.full_name;
  const profession = row.profession;

  return {
    id,
    fullName: typeof fullName === 'string' ? fullName : String(fullName ?? ''),
    profession: typeof profession === 'string' ? profession : null,
  };
}

export function normalizeDocumentUsers(users: unknown): DocumentUserBriefDto[] {
  if (!Array.isArray(users)) return [];

  return users
    .map(normalizeDocumentUser)
    .filter((user): user is NonNullable<ReturnType<typeof normalizeDocumentUser>> => user !== null);
}
