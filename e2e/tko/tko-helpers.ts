import { execFileSync } from 'node:child_process';
import type { APIRequestContext } from '@playwright/test';

import {
  applyAuthTokens,
  authHeaders,
  loadEnvTests,
  loginViaApi,
  type AuthTokens,
} from '../helpers';

export { applyAuthTokens, authHeaders, loginViaApi, type AuthTokens };

export interface TestCredentials {
  adminLogin: string;
  adminPassword: string;
  nonAdminLogin: string;
  nonAdminPassword: string;
}

export function loadTestCredentials(): TestCredentials {
  const env = loadEnvTests();
  const adminLogin =
    process.env.E2E_TKO_ADMIN_LOGIN ||
    env.E2E_TKO_ADMIN_LOGIN ||
    env.E2E_PURCHASE_ADMIN_LOGIN ||
    env.E2E_KANBAN_LOGIN ||
    '';
  const adminPassword =
    process.env.E2E_TKO_ADMIN_PASSWORD ||
    env.E2E_TKO_ADMIN_PASSWORD ||
    env.E2E_PURCHASE_ADMIN_PASSWORD ||
    env.E2E_KANBAN_PASSWORD ||
    '';
  const nonAdminLogin =
    process.env.E2E_TKO_NON_ADMIN_LOGIN ||
    env.E2E_TKO_NON_ADMIN_LOGIN ||
    env.E2E_PURCHASE_AUTHOR_LOGIN ||
    '';
  const nonAdminPassword =
    process.env.E2E_TKO_NON_ADMIN_PASSWORD ||
    env.E2E_TKO_NON_ADMIN_PASSWORD ||
    env.E2E_PURCHASE_AUTHOR_PASSWORD ||
    '';

  if (!adminLogin || !adminPassword) {
    throw new Error(
      'Не заданы учётные данные администратора в .env.tests (E2E_TKO_ADMIN_LOGIN / E2E_PURCHASE_ADMIN_LOGIN / E2E_KANBAN_LOGIN).',
    );
  }

  return {
    adminLogin,
    adminPassword,
    nonAdminLogin,
    nonAdminPassword,
  };
}

/**
 * Удаляет только временные e2e-записи из tko_postgres (у полигонов нет HTTP DELETE).
 * Идентификаторы строго валидируются перед подстановкой.
 */
export function cleanupTestPolygonsByIds(polygonIds: number[]): void {
  const validIds = polygonIds.filter((id) => Number.isInteger(id) && id > 0);
  if (validIds.length === 0) return;

  const idList = validIds.join(',');
  const sql = [
    `DELETE FROM weighings WHERE polygon_id IN (${idList});`,
    `DELETE FROM analytics_tko WHERE polygon_id IN (${idList});`,
    `DELETE FROM vehicle_polygons WHERE polygon_id IN (${idList});`,
    `DELETE FROM polygons WHERE id IN (${idList}) AND name LIKE 'e2e-tko-%';`,
    'SELECT setval(pg_get_serial_sequence(\'polygons\', \'id\'), COALESCE(MAX(id), 1), MAX(id) IS NOT NULL) FROM polygons;',
    'SELECT setval(pg_get_serial_sequence(\'polygons_activity\', \'id\'), COALESCE(MAX(id), 1), MAX(id) IS NOT NULL) FROM polygons_activity;',
    'SELECT setval(pg_get_serial_sequence(\'analytics_tko\', \'id\'), COALESCE(MAX(id), 1), MAX(id) IS NOT NULL) FROM analytics_tko;',
    'SELECT setval(pg_get_serial_sequence(\'weighings\', \'id\'), COALESCE(MAX(id), 1), MAX(id) IS NOT NULL) FROM weighings;',
  ].join(' ');

  execFileSync(
    'docker',
    ['exec', 'tko_postgres', 'psql', '-U', 'root', '-d', 'tko_db', '-v', 'ON_ERROR_STOP=1', '-c', sql],
    { stdio: 'pipe' },
  );
}

/**
 * Удаляет временные ТС по их идентификаторам через HTTP DELETE (идемпотентно).
 */
export async function cleanupTestVehiclesByIds(
  request: APIRequestContext,
  tokens: AuthTokens | undefined,
  vehicleIds: number[],
): Promise<void> {
  if (!tokens) return;
  const uniqueIds = Array.from(new Set(vehicleIds.filter((id) => Number.isInteger(id) && id > 0)));
  for (const vid of uniqueIds) {
    await request.delete(`/spa/api/tko/polygons/vehicles/${vid}`, {
      headers: authHeaders(tokens),
    });
  }
}

/**
 * Находит и удаляет временные ТС по точным госномерам (страховка для массового импорта).
 */
export async function cleanupTestVehiclesByPlates(
  request: APIRequestContext,
  tokens: AuthTokens | undefined,
  plates: string[],
): Promise<void> {
  if (!tokens) return;
  const uniquePlates = Array.from(new Set(plates.map((p) => p.trim()).filter(Boolean)));
  for (const plate of uniquePlates) {
    const res = await request.get(
      `/spa/api/tko/polygons/vehicles?search=${encodeURIComponent(plate)}&page_size=25`,
      { headers: authHeaders(tokens) },
    );
    if (!res.ok()) continue;
    const body = (await res.json()) as {
      items?: Array<{ id: number; license_number: string }>;
    };
    const exact = body.items?.filter((item) => item.license_number === plate) ?? [];
    for (const item of exact) {
      await request.delete(`/spa/api/tko/polygons/vehicles/${item.id}`, {
        headers: authHeaders(tokens),
      });
    }
  }
}

/**
 * Удаляет временные взвешивания по их идентификаторам через HTTP DELETE (идемпотентно).
 */
export async function cleanupTestWeighingsByIds(
  request: APIRequestContext,
  tokens: AuthTokens | undefined,
  weighingIds: number[],
): Promise<void> {
  if (!tokens) return;
  const uniqueIds = Array.from(new Set(weighingIds.filter((id) => Number.isInteger(id) && id > 0)));
  for (const wid of uniqueIds) {
    await request.delete(`/spa/api/tko/polygons/weighings/${wid}`, {
      headers: authHeaders(tokens),
    });
  }
}

/**
 * Удаляет временные организации ТКО по их идентификаторам через HTTP DELETE (после удаления ТС).
 */
export async function cleanupTestOrganizationsByIds(
  request: APIRequestContext,
  tokens: AuthTokens | undefined,
  orgIds: number[],
): Promise<void> {
  if (!tokens) return;
  const uniqueIds = Array.from(new Set(orgIds.filter((id) => Number.isInteger(id) && id > 0)));
  for (const oid of uniqueIds) {
    await request.delete(`/spa/api/tko/polygons/organizations/${oid}`, {
      headers: authHeaders(tokens),
    });
  }
}
