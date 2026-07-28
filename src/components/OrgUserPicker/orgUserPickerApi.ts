import {
  documentsFlowUrl,
  normalizeDocumentUsers,
} from '@/features/DocumentsFlow/documentsFlowApi';
import { apiFetch } from '@/lib/api';
import type { OrganizationsListResponse } from '@/types/features/organizations';
import type { DocumentUsersListResponse } from '@/types/features/documentsFlow';

import type { OrgUserPickerOption } from './types';

const SEARCH_PAGE_SIZE = 50;

function authHeaders(accessToken: string | null): HeadersInit {
  return { Authorization: `Bearer ${accessToken}` };
}

/**
 * Поиск сотрудников.
 *
 * Основной путь — `/documents-flow/users/search`. На живой базе он умеет отдавать пусто,
 * поэтому при пустом или ошибочном ответе добираем через общий `/spa/api/users`
 * (та же двухступенчатая схема, что и в документообороте — поведение сознательно совпадает).
 */
export async function searchOrgUsers(
  query: string,
  accessToken: string | null,
  signal?: AbortSignal,
): Promise<OrgUserPickerOption[]> {
  const headers = authHeaders(accessToken);
  const trimmed = query.trim();

  try {
    const data = await apiFetch<DocumentUsersListResponse>(
      documentsFlowUrl('/users/search', new URLSearchParams({ query: trimmed })),
      { method: 'GET', credentials: 'include', headers, signal },
    );

    const users = normalizeDocumentUsers(data.users);
    if (users.length > 0) {
      return users.map((user) => ({
        id: user.id,
        name: user.fullName || `Пользователь #${user.id}`,
        hint: user.profession ?? null,
      }));
    }
  } catch (e: unknown) {
    if (e instanceof DOMException && e.name === 'AbortError') throw e;
    // остальные ошибки — пробуем запасной источник ниже
  }

  const fallbackQuery = new URLSearchParams({
    page: '1',
    page_size: String(SEARCH_PAGE_SIZE),
    search: trimmed,
  });

  const response = await apiFetch<{ users?: unknown }>(
    `/spa/api/users?${fallbackQuery.toString()}`,
    { method: 'GET', credentials: 'include', headers, signal },
  );

  return normalizeDocumentUsers(response.users).map((user) => ({
    id: user.id,
    name: user.fullName || `Пользователь #${user.id}`,
    hint: user.profession ?? null,
  }));
}

/**
 * Поиск подразделений.
 *
 * Пустой запрос допустим: организаций немного, первая страница — нормальный стартовый список.
 */
export async function searchOrgDepartments(
  query: string,
  accessToken: string | null,
  signal?: AbortSignal,
): Promise<OrgUserPickerOption[]> {
  const params = new URLSearchParams({
    page: '1',
    page_size: String(SEARCH_PAGE_SIZE),
  });

  const trimmed = query.trim();
  if (trimmed !== '') {
    params.set('search', trimmed);
  }

  const data = await apiFetch<OrganizationsListResponse>(
    `/spa/api/organizations?${params.toString()}`,
    { method: 'GET', credentials: 'include', headers: authHeaders(accessToken), signal },
  );

  if (!Array.isArray(data.organizations)) {
    return [];
  }

  return data.organizations.map((org) => ({
    id: org.id,
    name: org.name,
    hint: org.fullName && org.fullName !== org.name ? org.fullName : null,
  }));
}
