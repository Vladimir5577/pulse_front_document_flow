import type {
  DocumentOrganizationTreeNodeDto,
  DocumentOrganizationTreeNodeType,
  DocumentOrganizationTreeResponse,
  DocumentUserBriefDto,
} from '@/types/features/documentsFlow';
import type {
  OrganizationChild,
  OrganizationDetail,
  OrganizationListItem,
} from '@/types/features/organizations';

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

  const fullNameRaw = row.fullName ?? row.full_name;
  let fullName =
    typeof fullNameRaw === 'string' && fullNameRaw.trim() !== '' ? fullNameRaw : '';

  if (!fullName) {
    const lastname = row.lastname ?? row.last_name;
    const firstname = row.firstname ?? row.first_name;
    const patronymic = row.patronymic ?? row.patronymic_name;
    const parts = [lastname, firstname, patronymic].filter(
      (part): part is string => typeof part === 'string' && part.trim() !== '',
    );
    if (parts.length > 0) {
      fullName = parts.join(' ');
    }
  }

  const login = row.login;
  const profession = row.profession;

  return {
    id,
    fullName: fullName || (typeof login === 'string' ? login : String(fullNameRaw ?? '')),
    profession: typeof profession === 'string' ? profession : null,
  };
}

export function normalizeDocumentUsers(users: unknown): DocumentUserBriefDto[] {
  if (!Array.isArray(users)) return [];

  return users
    .map(normalizeDocumentUser)
    .filter((user): user is NonNullable<ReturnType<typeof normalizeDocumentUser>> => user !== null);
}

function normalizeOrganizationTreeNodeType(value: unknown): DocumentOrganizationTreeNodeType | null {
  if (value === 'organization' || value === 'filial' || value === 'department') {
    return value;
  }
  return null;
}

function normalizeOrganizationTreeNodeName(row: Record<string, unknown>): string {
  const name = row.name ?? row.fullName ?? row.full_name ?? row.label ?? row.title;
  return typeof name === 'string' ? name : String(name ?? '');
}

function normalizeOrganizationTreeNode(raw: unknown): DocumentOrganizationTreeNodeDto | null {
  if (!raw || typeof raw !== 'object') return null;

  const row = raw as Record<string, unknown>;
  const id = Number(row.id);
  if (!Number.isFinite(id) || id <= 0) return null;

  const type = row.type ?? row.organization_type ?? row.organizationType;
  const childrenRaw =
    row.children ??
    row.child_organizations ??
    row.childOrganizations ??
    row.child_organizations_tree;

  const children = Array.isArray(childrenRaw)
    ? childrenRaw
      .map(normalizeOrganizationTreeNode)
      .filter((node): node is DocumentOrganizationTreeNodeDto => node !== null)
    : [];

  return {
    id,
    name: normalizeOrganizationTreeNodeName(row),
    type: normalizeOrganizationTreeNodeType(type),
    children,
  };
}

/** Нормализация ответа дерева организаций (camelCase / snake_case, вложенные обёртки). */
export function normalizeDocumentOrganizationTree(raw: unknown): DocumentOrganizationTreeNodeDto[] {
  if (!raw) return [];

  if (Array.isArray(raw)) {
    return raw
      .map(normalizeOrganizationTreeNode)
      .filter((node): node is DocumentOrganizationTreeNodeDto => node !== null);
  }

  if (typeof raw !== 'object') return [];

  const obj = raw as Record<string, unknown> & DocumentOrganizationTreeResponse;

  if (obj.data && typeof obj.data === 'object') {
    return normalizeDocumentOrganizationTree(obj.data);
  }

  const list =
    obj.organizations ??
    obj.items ??
    obj.tree ??
    obj.nodes ??
    obj.organization_tree ??
    obj.organizationTree;

  if (Array.isArray(list)) {
    return list
      .map(normalizeOrganizationTreeNode)
      .filter((node): node is DocumentOrganizationTreeNodeDto => node !== null);
  }

  if (obj.organization && typeof obj.organization === 'object') {
    const root = normalizeOrganizationTreeNode(obj.organization);
    return root ? [root] : [];
  }

  return [];
}

export function mapOrganizationChildToTreeNode(
  child: OrganizationChild,
  type: DocumentOrganizationTreeNodeType = 'department',
): DocumentOrganizationTreeNodeDto {
  const nested = child.childOrganizations ?? [];

  return {
    id: child.id,
    name: child.name ?? child.fullName ?? '',
    type: nested.length > 0 ? 'filial' : type,
    children: nested.map((node) => mapOrganizationChildToTreeNode(node)),
  };
}

export function mapOrganizationDetailToTreeNode(
  organization: OrganizationDetail,
): DocumentOrganizationTreeNodeDto {
  return {
    id: organization.id,
    name: organization.name,
    type: organization.type,
    children: organization.childOrganizations.map((child) => mapOrganizationChildToTreeNode(child)),
  };
}

export function organizationTreeHasNestedChildren(
  nodes: DocumentOrganizationTreeNodeDto[],
): boolean {
  return nodes.some((node) => (node.children?.length ?? 0) > 0);
}

/** Плоский список организаций как одноуровневое дерево (fallback). */
export function buildFlatOrganizationTree(
  organizations: OrganizationListItem[],
): DocumentOrganizationTreeNodeDto[] {
  return organizations.map((org) => ({
    id: org.id,
    name: org.name,
    type: 'organization' as const,
    children: [],
  }));
}

export async function mapWithConcurrency<T, R>(
  items: T[],
  limit: number,
  mapper: (item: T, index: number) => Promise<R | null>,
): Promise<R[]> {
  if (items.length === 0) return [];

  const results: R[] = [];
  let nextIndex = 0;

  const worker = async () => {
    while (nextIndex < items.length) {
      const currentIndex = nextIndex;
      nextIndex += 1;

      try {
        const value = await mapper(items[currentIndex], currentIndex);
        if (value !== null) {
          results.push(value);
        }
      } catch {
        // пропускаем неудачные элементы
      }
    }
  };

  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, () => worker()));
  return results;
}
