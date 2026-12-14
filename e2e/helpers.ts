import fs from 'node:fs';
import path from 'node:path';
import type { APIRequestContext, Page } from '@playwright/test';

export interface AuthTokens {
  token: string;
  refresh_token: string;
}

export function parseEnvFile(filePath: string): Record<string, string> {
  if (!fs.existsSync(filePath)) {
    return {};
  }
  const map: Record<string, string> = {};
  const lines = fs.readFileSync(filePath, 'utf8').split(/\r?\n/);
  for (const line of lines) {
    const match = line.match(/^\s*([A-Z0-9_]+)=(.*)$/);
    if (!match) continue;
    const key = match[1];
    let val = match[2].trim();
    if (
      (val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith('\'') && val.endsWith('\''))
    ) {
      val = val.slice(1, -1);
    }
    map[key] = val;
  }
  return map;
}

export function loadEnvTests(): Record<string, string> {
  return parseEnvFile(path.resolve(__dirname, '..', '.env.tests'));
}

export function authHeaders(tokens: AuthTokens): Record<string, string> {
  return { Authorization: `Bearer ${tokens.token}` };
}

export async function loginViaApi(
  request: APIRequestContext,
  login: string,
  password: string,
): Promise<AuthTokens> {
  const res = await request.post('/spa/api/login_check', {
    data: { login, password },
  });
  if (!res.ok()) {
    throw new Error(`Login failed for ${login}: HTTP ${res.status()} ${await res.text()}`);
  }
  const body = (await res.json()) as Partial<AuthTokens>;
  if (!body.token || !body.refresh_token) {
    throw new Error(`Login response missing tokens for ${login}`);
  }
  return { token: body.token, refresh_token: body.refresh_token };
}

export async function applyAuthTokens(page: Page, tokens: AuthTokens): Promise<void> {
  await page.addInitScript(
    ({ accessToken, refreshToken }: { accessToken: string; refreshToken: string }) => {
      window.localStorage.setItem('accessToken', JSON.stringify(accessToken));
      window.localStorage.setItem('refreshToken', JSON.stringify(refreshToken));
    },
    { accessToken: tokens.token, refreshToken: tokens.refresh_token },
  );
}
