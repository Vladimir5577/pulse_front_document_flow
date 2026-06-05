import type {
  DocumentOrganizationTreeNodeDto,
  DocumentOrganizationTreeResponse,
  DocumentUserBriefDto,
} from '@/types/features/documentsFlow';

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

function normalizeOrganizationTreeNode(raw: unknown): DocumentOrganizationTreeNodeDto | null {
  if (!raw || typeof raw !== 'object') return null;

  const row = raw as Record<string, unknown>;
  const id = Number(row.id);
  if (!Number.isFinite(id) || id <= 0) return null;

  const name = row.name;
  const type = row.type;
  const childrenRaw = row.children ?? row.child_organizations ?? row.childOrganizations;

  const children = Array.isArray(childrenRaw)
    ? childrenRaw
      .map(normalizeOrganizationTreeNode)
      .filter((node): node is DocumentOrganizationTreeNodeDto => node !== null)
    : [];

  const normalizedType =
    type === 'organization' || type === 'filial' || type === 'department' ? type : null;

  return {
    id,
    name: typeof name === 'string' ? name : String(name ?? ''),
    type: normalizedType,
    children,
  };
}

/** Нормализация ответа дерева организаций (camelCase / snake_case). */
export function normalizeDocumentOrganizationTree(
  raw: DocumentOrganizationTreeResponse & {
    organizations?: unknown;
    items?: unknown;
  },
): DocumentOrganizationTreeNodeDto[] {
  const list = raw.organizations ?? raw.items;
  if (!Array.isArray(list)) return [];

  return list
    .map(normalizeOrganizationTreeNode)
    .filter((node): node is DocumentOrganizationTreeNodeDto => node !== null);
}
