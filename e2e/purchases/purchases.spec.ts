import { expect, test, type APIRequestContext, type Page } from '@playwright/test';

import {
  applyAuthTokens,
  authHeaders,
  loadEnvTests,
  loginViaApi,
  type AuthTokens,
} from '../helpers';

type RoleKey =
  | 'admin'
  | 'director'
  | 'author'
  | 'deputy'
  | 'dept'
  | 'accounting'
  | 'legal'
  | 'finance';

interface RoleAccount {
  key: RoleKey;
  login: string;
  password: string;
  roleCode?: string;
  roleChip?: string;
}

interface ApproverLedgerEntry {
  key: RoleKey;
  userId: number;
  userName: string;
  approverId: number;
  added: boolean;
  changed: boolean;
  prevRoleCodes: string[];
}

interface PurchaseApproverDto {
  id: number;
  user: { id: number; name: string; login?: string };
  roles: Array<{ code: string; name: string }>;
}

interface PurchaseMyAccessDto {
  isAdmin: boolean;
  capabilities: string[];
  roles: Array<{ code: string; name: string }>;
}

interface PurchaseStageTaskDto {
  id: number;
  title: string;
  assignmentType?: string;
  approverRole?: { value: string | null; label?: string } | null;
  approverUser?: { id: number | null; name: string } | null;
  requiresFileType?: string | null;
  contractReview?: string | null;
  contractReviewPassed?: boolean;
  contractReviewedFileIds?: number[];
  isActive?: boolean;
}

interface PurchaseStageDto {
  id: number;
  position: number;
  title: string;
  purpose: { value: string };
  status: { value: string };
  isActive?: boolean;
  overdue?: boolean;
  candidateRole?: { value: string; label: string } | null;
  tasks: PurchaseStageTaskDto[];
}

interface PurchaseDetailDto {
  id: number;
  title: string;
  status: { value: string; label: string };
  currentStage: { title: string; labels: string[] } | null;
  rejectComment?: string | null;
  items: Array<{
    id: number | null;
    name: string;
    excluded: boolean;
    inStock: boolean;
    invoiceFileId: number | null;
    contractId: number | null;
  }>;
  files: Array<{
    id: number;
    originalName: string;
    type: { value: string };
    contractFileId?: number | null;
  }>;
  contracts: Array<{
    id: number;
    name: string;
    file: { id: number } | null;
    status: { value: string };
  }>;
  stages: PurchaseStageDto[];
  actions: {
    canEdit: boolean;
    canSubmit: boolean;
    canApproveTask: boolean;
    canRejectTask?: boolean;
    canEditSourcing?: boolean;
    canBindDocuments?: boolean;
    activeTaskId: number | null;
    assignableStages?: Array<{ id: number; title: string; candidateRoleCode: string | null }>;
  };
}

function loadPurchaseAccounts(): Record<RoleKey, RoleAccount> {
  const env = loadEnvTests();
  const read = (k: string) => process.env[k] || env[k] || '';

  const accounts: Record<RoleKey, RoleAccount> = {
    admin: {
      key: 'admin',
      login: read('E2E_PURCHASE_ADMIN_LOGIN'),
      password: read('E2E_PURCHASE_ADMIN_PASSWORD'),
    },
    director: {
      key: 'director',
      login: read('E2E_PURCHASE_DIRECTOR_LOGIN'),
      password: read('E2E_PURCHASE_DIRECTOR_PASSWORD'),
      roleCode: 'DIRECTOR',
      roleChip: 'Директор',
    },
    author: {
      key: 'author',
      login: read('E2E_PURCHASE_AUTHOR_LOGIN'),
      password: read('E2E_PURCHASE_AUTHOR_PASSWORD'),
    },
    deputy: {
      key: 'deputy',
      login: read('E2E_PURCHASE_DEPUTY_LOGIN'),
      password: read('E2E_PURCHASE_DEPUTY_PASSWORD'),
      roleCode: 'PROFILE_DEPUTY',
      roleChip: 'Профильный зам',
    },
    dept: {
      key: 'dept',
      login: read('E2E_PURCHASE_DEPT_LOGIN'),
      password: read('E2E_PURCHASE_DEPT_PASSWORD'),
      roleCode: 'PURCHASE_DEPARTMENT',
      roleChip: 'Отдел закупок',
    },
    accounting: {
      key: 'accounting',
      login: read('E2E_PURCHASE_ACCOUNTING_LOGIN'),
      password: read('E2E_PURCHASE_ACCOUNTING_PASSWORD'),
      roleCode: 'ACCOUNTING',
      roleChip: 'Бухгалтерия',
    },
    legal: {
      key: 'legal',
      login: read('E2E_PURCHASE_LEGAL_LOGIN'),
      password: read('E2E_PURCHASE_LEGAL_PASSWORD'),
      roleCode: 'LEGAL',
      roleChip: 'Юристы',
    },
    finance: {
      key: 'finance',
      login: read('E2E_PURCHASE_FINANCE_LOGIN'),
      password: read('E2E_PURCHASE_FINANCE_PASSWORD'),
      roleCode: 'FINANCE_DIRECTOR',
      roleChip: 'Финансовый директор',
    },
  };

  if (!accounts.admin.login || !accounts.admin.password) {
    throw new Error('Не заданы E2E_PURCHASE_ADMIN_LOGIN / E2E_PURCHASE_ADMIN_PASSWORD в .env.tests.');
  }
  if (!accounts.author.login || !accounts.author.password) {
    throw new Error('Не заданы E2E_PURCHASE_AUTHOR_LOGIN / E2E_PURCHASE_AUTHOR_PASSWORD в .env.tests.');
  }

  return accounts;
}

async function userHasPurchaseNotice(
  request: APIRequestContext,
  tokens: AuthTokens,
  purchaseId: number,
  titleNeedle?: string,
  attempts = 8,
): Promise<boolean> {
  const linkSuffix = `/purchases/${purchaseId}`;
  for (let i = 0; i < attempts; i++) {
    const res = await request.get('/spa/api/notifications?page=1&page_size=50', {
      headers: authHeaders(tokens),
    });
    if (res.ok()) {
      const data = (await res.json()) as {
        items?: Array<{ title?: string; link?: string }>;
      };
      const found = (data.items ?? []).some((n) => {
        const link = String(n.link || '');
        const linkMatches =
          link === linkSuffix ||
          link.endsWith(linkSuffix) ||
          link.includes(`${linkSuffix}?`) ||
          link.includes(`${linkSuffix}#`);
        return (
          linkMatches &&
          (!titleNeedle || String(n.title || '').toLowerCase().includes(titleNeedle.toLowerCase()))
        );
      });
      if (found) return true;
    }
    if (i < attempts - 1) {
      await new Promise((r) => setTimeout(r, 400));
    }
  }
  return false;
}

async function fetchPurchaseCard(
  request: APIRequestContext,
  tokens: AuthTokens,
  purchaseId: number,
): Promise<PurchaseDetailDto | null> {
  const res = await request.get(`/spa/api/purchase/purchases/${purchaseId}`, {
    headers: authHeaders(tokens),
  });
  if (!res.ok()) return null;
  return (await res.json()) as PurchaseDetailDto;
}

function isPurchaseListResponse(url: string): boolean {
  return url.includes('/spa/api/purchase/purchases?');
}

function pickRoleForPendingTask(
  stage: PurchaseStageDto,
  task: PurchaseStageTaskDto,
  deputyUserId: number | undefined,
): RoleKey | null {
  if (task.assignmentType === 'AUTHOR') return 'author';
  const roleCode = task.approverRole?.value;
  if (roleCode === 'DIRECTOR') return 'director';
  if (roleCode === 'PURCHASE_DEPARTMENT') return 'dept';
  if (roleCode === 'ACCOUNTING') return 'accounting';
  if (roleCode === 'LEGAL') return 'legal';
  if (roleCode === 'FINANCE_DIRECTOR') return 'finance';
  if (
    roleCode === 'PROFILE_DEPUTY' ||
    stage.candidateRole?.value === 'PROFILE_DEPUTY' ||
    (deputyUserId != null && task.approverUser?.id === deputyUserId)
  ) {
    return 'deputy';
  }
  return null;
}

/** Открывает карточку нашей заявки в панели сплита на /purchases (без перехода на /purchases/{id}). */
async function openPurchaseInSplitList(
  page: Page,
  tokens: AuthTokens,
  purchaseTitle: string,
  purchaseId?: number,
) {
  await applyAuthTokens(page, tokens);
  const initialListPromise = page.waitForResponse(
    (res) => res.request().method() === 'GET' && isPurchaseListResponse(res.url()),
    { timeout: 30_000 },
  );
  await page.goto('/purchases');
  await initialListPromise.catch(() => null);

  const searchInput = page.getByPlaceholder('Номер или название');
  await expect(searchInput).toBeVisible({ timeout: 20_000 });

  const searchListPromise = page.waitForResponse(
    (res) =>
      res.request().method() === 'GET' &&
      isPurchaseListResponse(res.url()) &&
      res.url().includes('search='),
    { timeout: 30_000 },
  );
  await searchInput.fill(purchaseTitle);
  const searchRes = await searchListPromise;
  expect(searchRes.ok()).toBeTruthy();

  const row = page.locator('tbody tr').filter({ hasText: purchaseTitle }).first();
  await expect(row).toBeVisible({ timeout: 15_000 });
  // Кликаем в первую ячейку (№), чтобы не задеть InformationHint или кнопку «Удалить»
  await row.locator('td').first().click();

  if (purchaseId != null) {
    await expect(page.getByRole('heading', { name: `Заявка №${purchaseId}` })).toBeVisible({
      timeout: 20_000,
    });
  }
}

test.describe.serial('Закупки: контур согласования и админ-справочники (P0–P22)', () => {
  const accounts = loadPurchaseAccounts();
  const runTs = Date.now();
  const purchaseTitle = `e2e-purchase-${runTs}`;
  const contractFileName = `e2e-contract-${runTs}.docx`;

  const tokensByRole = new Map<RoleKey, AuthTokens>();
  const ledger: ApproverLedgerEntry[] = [];
  const createdPurchaseIds: number[] = [];
  const createdContractIds: number[] = [];

  let routeMissing = false;
  let categoryCreated = false;
  let createdCategoryId: number | null = null;
  let purchaseAId: number | null = null;
  let submitted = false;
  let reachedDelivered = false;
  let tornDown = false;

  function recordCreatedContracts(card: PurchaseDetailDto | null) {
    if (!card) return;
    for (const contract of card.contracts ?? []) {
      if (
        contract.name.startsWith('e2e-') &&
        !createdContractIds.includes(contract.id)
      ) {
        createdContractIds.push(contract.id);
      }
    }
  }

  async function adminPurgeAll(request: APIRequestContext) {
    const adminTokens = tokensByRole.get('admin');
    if (!adminTokens) return;

    const seen = new Set<number>();
    for (const id of createdPurchaseIds) {
      if (seen.has(id)) continue;
      seen.add(id);

      const card = await fetchPurchaseCard(request, adminTokens, id);
      if (card?.title && !card.title.startsWith('e2e-')) continue;
      recordCreatedContracts(card);

      const res = await request.delete(`/spa/api/purchase/purchases/${id}/purge`, {
        headers: authHeaders(adminTokens),
      });
      if (!res.ok() && res.status() !== 404) {
        throw new Error(`Purge failed for #${id}: HTTP ${res.status()}`);
      }
    }
  }

  async function adminDeleteCreatedContracts(request: APIRequestContext) {
    const adminTokens = tokensByRole.get('admin');
    if (!adminTokens) return;

    const seen = new Set<number>();
    for (const contractId of createdContractIds) {
      if (seen.has(contractId)) continue;
      seen.add(contractId);

      const res = await request.delete(
        `/spa/api/purchase/purchases/approved-contracts/${contractId}`,
        { headers: authHeaders(adminTokens) },
      );
      if (!res.ok() && res.status() !== 404) {
        throw new Error(`Failed to remove e2e contract #${contractId}: HTTP ${res.status()}`);
      }
    }
  }

  async function teardownApprovers(request: APIRequestContext) {
    const adminTokens = tokensByRole.get('admin');
    if (!adminTokens) return;

    for (const row of ledger) {
      if (!row.added && !row.changed) continue;
      if (row.added) {
        const res = await request.delete(
          `/spa/api/purchase/purchase-approvers/${row.approverId}`,
          { headers: authHeaders(adminTokens) },
        );
        if (!res.ok() && res.status() !== 404) {
          throw new Error(`Failed to remove approver #${row.approverId}: HTTP ${res.status()}`);
        }
      } else if (row.changed) {
        const res = await request.put(
          `/spa/api/purchase/purchase-approvers/${row.approverId}/roles`,
          {
            headers: authHeaders(adminTokens),
            data: { roleCodes: row.prevRoleCodes },
          },
        );
        if (!res.ok() && res.status() !== 404) {
          throw new Error(`Failed to restore roles for #${row.approverId}: HTTP ${res.status()}`);
        }
      }
    }
  }

  async function fullTeardown(request: APIRequestContext) {
    if (tornDown) return;
    tornDown = true;

    const adminTokens = tokensByRole.get('admin');
    if (!adminTokens) return;

    const errors: unknown[] = [];

    try {
      await adminPurgeAll(request);
    } catch (err) {
      errors.push(err);
    }

    try {
      await adminDeleteCreatedContracts(request);
    } catch (err) {
      errors.push(err);
    }

    if (categoryCreated && createdCategoryId != null) {
      try {
        const res = await request.delete(
          `/spa/api/purchase/purchase-categories/${createdCategoryId}`,
          { headers: authHeaders(adminTokens) },
        );
        if (!res.ok() && res.status() !== 404) {
          errors.push(new Error(`Failed to remove e2e category #${createdCategoryId}: HTTP ${res.status()}`));
        }
      } catch (err) {
        errors.push(err);
      }
    }

    try {
      await teardownApprovers(request);
    } catch (err) {
      errors.push(err);
    }

    if (errors.length > 0) {
      throw errors[0];
    }
  }

  /**
   * Проверяет доставку уведомлений по контракту PurchaseNotificationPublisher::viewersOf:
   * все события заявки получают автор и назначенный профильный зам (кроме самого актора).
   */
  async function assertWatchersNotified(
    request: APIRequestContext,
    purchaseId: number,
    titleNeedle: string,
    actorRole: RoleKey,
    includeDeputy: boolean,
  ) {
    const watchers: RoleKey[] = includeDeputy ? ['author', 'deputy'] : ['author'];
    const misses: string[] = [];

    for (const role of watchers) {
      if (role === actorRole || accounts[role].login === accounts[actorRole].login) continue;
      const roleTokens = tokensByRole.get(role);
      if (!roleTokens) continue;
      const hasNotice = await userHasPurchaseNotice(request, roleTokens, purchaseId, titleNeedle);
      if (!hasNotice) {
        misses.push(role);
      }
    }
    expect(misses, `Уведомление «${titleNeedle}» не пришло: ${misses.join(', ')}`).toEqual([]);
  }

  test.beforeAll(async ({ request }) => {
    test.setTimeout(90_000);
    for (const account of Object.values(accounts)) {
      if (!account.login || !account.password) continue;
      const tokens = await loginViaApi(request, account.login, account.password);
      tokensByRole.set(account.key, tokens);
    }
  });

  test.afterAll(async ({ request }) => {
    test.setTimeout(90_000);
    await fullTeardown(request);
  });

  test('P0. Админ: проверка участников (/purchases/approvers) и route-preview', async ({ page, request }) => {
    test.setTimeout(120_000);
    const adminTokens = tokensByRole.get('admin')!;

    await applyAuthTokens(page, adminTokens);
    await page.goto('/purchases/approvers');
    await expect(page.getByText('Участники закупок')).toBeVisible({ timeout: 20_000 });

    const approversRes = await request.get('/spa/api/purchase/purchase-approvers', {
      headers: authHeaders(adminTokens),
    });
    expect(approversRes.ok()).toBeTruthy();
    const approversData = (await approversRes.json()) as
      | PurchaseApproverDto[]
      | { items: PurchaseApproverDto[] };
    let approvers: PurchaseApproverDto[] = Array.isArray(approversData)
      ? approversData
      : approversData.items;

    const roleAccounts: RoleAccount[] = [
      accounts.director,
      accounts.deputy,
      accounts.dept,
      accounts.accounting,
      accounts.legal,
      accounts.finance,
    ];

    for (const acc of roleAccounts) {
      if (!acc.login || !acc.roleCode || !acc.roleChip) continue;

      const usersRes = await request.get(
        `/spa/api/users?search=${encodeURIComponent(acc.login)}&page=1&page_size=20`,
        { headers: authHeaders(adminTokens) },
      );
      if (!usersRes.ok()) continue;
      const usersJson = (await usersRes.json()) as {
        users?: Array<{ id: number; login: string; firstname?: string; lastname?: string }>;
        items?: Array<{ id: number; login: string; firstname?: string; lastname?: string }>;
      };
      const usersList = usersJson.users ?? usersJson.items ?? [];
      const user = usersList.find((u) => u.login === acc.login);
      if (!user) continue;

      const existing = approvers.find((a) => a.user.id === user.id);
      let userName =
        existing?.user.name ||
        [user.lastname, user.firstname].filter(Boolean).join(' ').trim() ||
        acc.login;

      if (existing && existing.roles.some((r) => r.code === acc.roleCode)) {
        // Роль уже висит — не трогаем
        ledger.push({
          key: acc.key,
          userId: user.id,
          userName,
          approverId: existing.id,
          added: false,
          changed: false,
          prevRoleCodes: existing.roles.map((r) => r.code),
        });
        continue;
      }

      let approverId = existing?.id;
      const added = !existing;
      const prevRoleCodes = existing ? existing.roles.map((r) => r.code) : [];

      if (!existing) {
        const addRes = await request.post('/spa/api/purchase/purchase-approvers', {
          headers: authHeaders(adminTokens),
          data: { userId: user.id },
        });
        expect(addRes.ok()).toBeTruthy();
        const updatedList = (await addRes.json()) as
          | PurchaseApproverDto[]
          | { items: PurchaseApproverDto[] };
        approvers = Array.isArray(updatedList) ? updatedList : updatedList.items;
        const created = approvers.find((a) => a.user.id === user.id);
        expect(created).toBeDefined();
        approverId = created!.id;
        if (created!.user.name) {
          userName = created!.user.name;
        }
      }

      const nextRoleCodes = [...new Set([...prevRoleCodes, acc.roleCode])];
      const roleRes = await request.put(
        `/spa/api/purchase/purchase-approvers/${approverId}/roles`,
        {
          headers: authHeaders(adminTokens),
          data: { roleCodes: nextRoleCodes },
        },
      );
      expect(roleRes.ok()).toBeTruthy();
      const updatedAfterRoles = (await roleRes.json()) as
        | PurchaseApproverDto[]
        | { items: PurchaseApproverDto[] };
      approvers = Array.isArray(updatedAfterRoles) ? updatedAfterRoles : updatedAfterRoles.items;

      ledger.push({
        key: acc.key,
        userId: user.id,
        userName,
        approverId: approverId!,
        added,
        changed: true,
        prevRoleCodes,
      });
    }

    // Обновляем страницу и проверяем, что чипы ролей участников отображаются
    if (ledger.some((entry) => entry.added || entry.changed)) {
      await page.reload();
      await expect(page.getByText('Участники закупок')).toBeVisible({ timeout: 20_000 });
    }
    for (const acc of roleAccounts) {
      const entry = ledger.find((e) => e.key === acc.key);
      if (!entry || !acc.roleChip) continue;
      const itemRow = page.locator('ol li').filter({ hasText: entry.userName }).first();
      await expect(itemRow).toContainText(acc.roleChip, { timeout: 15_000 });
    }

    // Проверяем превью дефолтного маршрута STANDARD
    const previewRes = await request.get('/spa/api/purchase/purchases/route-preview?kind=STANDARD', {
      headers: authHeaders(adminTokens),
    });
    expect(previewRes.ok()).toBeTruthy();
    const preview = (await previewRes.json()) as {
      isConfigured?: boolean;
      stages?: Array<{ title: string }>;
    };
    routeMissing = preview.isConfigured === false || !preview.stages?.length;
  });

  test('P1. Админ: справочник категорий (/purchases/categories)', async ({ page, request }) => {
    test.setTimeout(60_000);
    const adminTokens = tokensByRole.get('admin')!;

    await applyAuthTokens(page, adminTokens);
    await page.goto('/purchases/categories');
    await expect(page.getByText('Категории закупок')).toBeVisible({ timeout: 20_000 });

    const catRes = await request.get('/spa/api/purchase/purchase-categories', {
      headers: authHeaders(adminTokens),
    });
    expect(catRes.ok()).toBeTruthy();
    const catData = (await catRes.json()) as
      | Array<{ id: number; name: string }>
      | { items: Array<{ id: number; name: string }> };
    const categories = Array.isArray(catData) ? catData : (catData.items ?? []);

    if (categories.length > 0) {
      categoryCreated = false;
      await expect(page.getByRole('grid', { name: 'Категории закупок' })).toBeVisible({
        timeout: 15_000,
      });
      return;
    }

    // Пусто — создаём временную категорию и позицию через UI (снесётся в P22)
    const catName = `e2e-cat-${runTs}`;
    await page.getByRole('button', { name: 'Добавить категорию' }).click();
    const catDialog = page.getByRole('dialog');
    await expect(catDialog).toBeVisible();
    await catDialog.locator('input').fill(catName);

    const createCatPromise = page.waitForResponse(
      (res) =>
        res.url().endsWith('/spa/api/purchase/purchase-categories') &&
        res.request().method() === 'POST',
    );
    await catDialog.getByRole('button', { name: 'Создать' }).click();
    const createCatRes = await createCatPromise;
    expect(createCatRes.ok()).toBeTruthy();
    const createdCat = (await createCatRes.json()) as { id: number };
    createdCategoryId = createdCat.id;
    categoryCreated = true;

    const catRow = page.locator('tbody tr').filter({ hasText: catName }).first();
    await expect(catRow).toBeVisible();
    await catRow.locator('td').first().click();

    await page.getByRole('button', { name: 'Добавить позицию' }).click();
    const itemDialog = page.getByRole('dialog');
    await expect(itemDialog).toBeVisible();
    await itemDialog.locator('input').fill('e2e-item-1');
    await itemDialog.getByRole('button', { name: 'Добавить' }).click();
    await expect(page.getByText('e2e-item-1')).toBeVisible();
  });

  test('P2. Админ: маршруты (/purchases/routes) и подтверждённые договоры (/purchases/approved-contracts)', async ({ page }) => {
    test.setTimeout(60_000);
    const adminTokens = tokensByRole.get('admin')!;

    await applyAuthTokens(page, adminTokens);
    await page.goto('/purchases/routes');

    await expect(page.getByText('По умолчанию')).toBeVisible({ timeout: 20_000 });
    await expect(page.getByText(/Маршруты \(\d+\)/)).toBeVisible();

    // Справочник подтверждённых договоров — строго read-only
    const contractsResPromise = page.waitForResponse(
      (res) =>
        res.request().method() === 'GET' &&
        res.url().includes('/spa/api/purchase/purchases/approved-contracts?'),
      { timeout: 30_000 },
    );
    await page.goto('/purchases/approved-contracts');
    const contractsRes = await contractsResPromise;
    expect(contractsRes.ok()).toBeTruthy();
    const contractsBody = (await contractsRes.json()) as {
      items?: Array<{ id: number }>;
    };

    await expect(page.getByPlaceholder('Название договора')).toBeVisible({ timeout: 20_000 });
    await expect(page.getByRole('button', { name: 'Добавить договор' })).toBeVisible();
    await expect(page.getByText('Не удалось загрузить список.')).toHaveCount(0);

    if ((contractsBody.items?.length ?? 0) > 0) {
      await expect(page.getByRole('grid', { name: 'Договоры' })).toBeVisible({ timeout: 15_000 });
    } else {
      await expect(page.getByText('Договоров нет')).toBeVisible({ timeout: 15_000 });
    }
  });

  test('P3–P6. Автор: гейты доступа не-админа, список, валидация и создание обычного черновика', async ({ page, request }) => {
    test.setTimeout(90_000);
    const authorTokens = tokensByRole.get('author')!;

    // P3–P4: проверяем my-access и гейты прав не-админа (PurchaseAccessGate)
    const accessRes = await request.get('/spa/api/purchase/purchases/my-access', {
      headers: authHeaders(authorTokens),
    });
    expect(accessRes.ok()).toBeTruthy();
    const access = (await accessRes.json()) as PurchaseMyAccessDto;

    await applyAuthTokens(page, authorTokens);

    if (!access.isAdmin) {
      await page.goto('/purchases/approvers');
      await expect(page.getByText('Состав участников модуля закупок ведёт администратор.')).toBeVisible({
        timeout: 20_000,
      });
      await expect(page.getByText('Участники закупок')).toHaveCount(0);

      await page.goto('/purchases/routes');
      await expect(page.getByText('Маршруты согласования ведёт администратор.')).toBeVisible({
        timeout: 20_000,
      });
      await expect(page.getByText('По умолчанию')).toHaveCount(0);
    }

    if (!access.capabilities.includes('MANAGE_DICTIONARIES')) {
      await page.goto('/purchases/approved-contracts');
      await expect(
        page.getByText('Недостаточно прав для просмотра подтвержденных договоров.'),
      ).toBeVisible({ timeout: 20_000 });
      await expect(page.getByRole('button', { name: 'Добавить договор' })).toHaveCount(0);
    }

    await page.goto('/purchases');

    await expect(page.getByPlaceholder('Номер или название')).toBeVisible({ timeout: 20_000 });
    await expect(page.getByRole('button', { name: 'Создать заявку' })).toBeVisible();
    await expect(
      page.getByRole('button', { name: /Нужно решение|Заявок на решение нет/ }),
    ).toBeVisible();
    if (!access.isAdmin) {
      await expect(page.getByRole('button', { name: 'Участники', exact: true })).toHaveCount(0);
      await expect(
        page.getByRole('button', { name: 'Маршруты согласования', exact: true }),
      ).toHaveCount(0);
    }

    // P5: диалог выбора и валидация пустого названия
    await page.getByRole('button', { name: 'Создать заявку' }).click();
    const choiceDialog = page.getByRole('dialog');
    await expect(choiceDialog).toBeVisible();
    await choiceDialog.getByRole('button', { name: /Обычная заявка/ }).click();
    await expect(page).toHaveURL(/\/purchases\/new$/);

    await page.getByRole('button', { name: 'Сохранить черновик' }).click();
    await expect(page.getByText('Укажите название заявки')).toBeVisible();
    await expect(page).toHaveURL(/\/purchases\/new$/);

    const routeBanner = page.getByText(/Маршрут согласования/);
    await expect(routeBanner.first()).toBeVisible({ timeout: 15_000 });

    // P6: заполнение и сохранение черновика
    await page.getByPlaceholder('Например: Ноутбуки для ИТ-отдела').fill(purchaseTitle);
    await page
      .getByPlaceholder('Что нужно закупить и зачем')
      .fill('нужно https://example.org');
    await page.locator('input[type="date"]').fill('2020-01-15');

    await page.getByPlaceholder('Наименование').fill('e2e-pos-1');
    const firstItemSection = page.locator('input[type="number"]');
    await firstItemSection.nth(0).fill('2');
    await firstItemSection.nth(1).fill('100');

    const createPromise = page.waitForResponse(
      (res) =>
        res.url().endsWith('/spa/api/purchase/purchases') &&
        res.request().method() === 'POST',
    );
    await page.getByRole('button', { name: 'Сохранить черновик' }).click();
    const createRes = await createPromise;
    expect(createRes.ok()).toBeTruthy();

    const created = (await createRes.json()) as { id: number };
    purchaseAId = created.id;
    createdPurchaseIds.push(purchaseAId);
    expect(purchaseAId).toBeGreaterThan(0);
  });

  test('P7–P8. Автор: карточка черновика, редактирование позиций и «Служебная записка»', async ({ page }) => {
    test.setTimeout(90_000);
    expect(purchaseAId).not.toBeNull();
    const authorTokens = tokensByRole.get('author')!;

    // P7: карточка черновика
    await applyAuthTokens(page, authorTokens);
    await page.goto(`/purchases/${purchaseAId}`);

    await expect(page.getByRole('heading', { name: `Заявка №${purchaseAId}` })).toBeVisible({
      timeout: 20_000,
    });
    await expect(page.getByText('Черновик').first()).toBeVisible();
    await expect(page.getByText(/200\s*₽/).first()).toBeVisible();
    await expect(page.getByText('(просрочено)')).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Редактировать' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Отправить на согласование' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Удалить черновик' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Отменить заявку' })).toHaveCount(0);

    const descLink = page.locator('a[href^="https://example.org"]').first();
    await expect(descLink).toBeVisible();
    await expect(descLink).toHaveAttribute('target', '_blank');
    await expect(descLink).toHaveAttribute('rel', /noopener/);

    // P8: редактирование — добавляем вторую позицию
    await page.getByRole('button', { name: 'Редактировать' }).click();
    await expect(page).toHaveURL(new RegExp(`/purchases/${purchaseAId}/edit$`));

    await page.getByRole('button', { name: 'Добавить позицию' }).click();
    await page.getByPlaceholder('Наименование').nth(1).fill('e2e-pos-2');
    const numInputs = page.locator('input[type="number"]');
    await numInputs.nth(2).fill('1');
    await numInputs.nth(3).fill('50');

    const updatePromise = page.waitForResponse(
      (res) =>
        res.url().endsWith(`/spa/api/purchase/purchases/${purchaseAId}`) &&
        res.request().method() === 'PUT',
    );
    await page.getByRole('button', { name: 'Сохранить', exact: true }).click();
    expect((await updatePromise).ok()).toBeTruthy();

    await page.goto(`/purchases/${purchaseAId}`);
    await expect(page.getByRole('heading', { name: `Заявка №${purchaseAId}` })).toBeVisible({
      timeout: 20_000,
    });
    await expect(page.getByText('e2e-pos-1')).toBeVisible();
    await expect(page.getByText('e2e-pos-2')).toBeVisible();
    await expect(page.getByText(/250\s*₽/).first()).toBeVisible();

    // Модалка «Служебная записка» (PurchaseMemoModal): открывается, формирует бланк с позициями
    await page.getByRole('button', { name: 'Служебная записка' }).click();
    const memoDialog = page.getByRole('dialog');
    await expect(memoDialog.getByRole('heading', { name: 'Служебная записка' })).toBeVisible();
    await memoDialog.getByRole('button', { name: 'Сформировать' }).click();

    await expect(memoDialog.getByRole('button', { name: 'Распечатать' })).toBeVisible();
    await expect(
      memoDialog.getByRole('button', { name: 'Скачать служебную записку' }),
    ).toBeVisible();

    const memoFrame = memoDialog.frameLocator('iframe[title="Служебная записка"]');
    await expect(memoFrame.getByRole('heading', { name: 'Служебная записка' })).toBeVisible();
    await expect(memoFrame.getByText('Прошу рассмотреть и согласовать закупку:')).toBeVisible();
    await expect(memoFrame.getByText(/e2e-pos-1\s*–\s*2\s*шт/)).toBeVisible();
    await expect(memoFrame.getByText(/e2e-pos-2\s*–\s*1\s*шт/)).toBeVisible();

    await page.keyboard.press('Escape');
    await expect(memoDialog).toBeHidden();
  });

  test('P9. Автор: комментарий со ссылками и уведомления на черновике', async ({ page, request }) => {
    test.setTimeout(60_000);
    expect(purchaseAId).not.toBeNull();
    const authorTokens = tokensByRole.get('author')!;

    await applyAuthTokens(page, authorTokens);
    await page.goto(`/purchases/${purchaseAId}`);
    await expect(page.getByRole('heading', { name: `Заявка №${purchaseAId}` })).toBeVisible({
      timeout: 20_000,
    });

    await page
      .getByPlaceholder('Написать комментарий')
      .fill('e2e ссылки https://example.org и www.example.com');
    const commentPromise = page.waitForResponse(
      (res) =>
        res.url().endsWith(`/spa/api/purchase/purchases/${purchaseAId}/comments`) &&
        res.request().method() === 'POST',
    );
    await page.getByRole('button', { name: 'Комментировать' }).click();
    expect((await commentPromise).ok()).toBeTruthy();

    const commentLink1 = page.locator('ul li a[href^="https://example.org"]').first();
    const commentLink2 = page.locator('ul li a[href^="https://www.example.com"]').first();
    await expect(commentLink1).toBeVisible();
    await expect(commentLink1).toHaveAttribute('target', '_blank');
    await expect(commentLink1).toHaveAttribute('rel', /noopener/);
    await expect(commentLink2).toBeVisible();
    await expect(commentLink2).toHaveAttribute('target', '_blank');
    await expect(commentLink2).toHaveAttribute('rel', /noopener/);

    // По PurchaseNotificationPublisher::viewersOf коммент автора на черновике не уходит никому
    for (const viewer of ['admin', 'director', 'dept', 'finance'] as RoleKey[]) {
      const vt = tokensByRole.get(viewer);
      if (!vt || accounts[viewer].login === accounts.author.login) continue;
      expect(await userHasPurchaseNotice(request, vt, purchaseAId!, 'комментарий', 1)).toBe(false);
    }
  });

  test('P10–P11. Автор: отмена диалога подачи и поиск заявки в списке', async ({ page, request }) => {
    test.setTimeout(60_000);
    expect(purchaseAId).not.toBeNull();
    const authorTokens = tokensByRole.get('author')!;

    await applyAuthTokens(page, authorTokens);
    await page.goto(`/purchases/${purchaseAId}`);
    await expect(page.getByRole('heading', { name: `Заявка №${purchaseAId}` })).toBeVisible({
      timeout: 20_000,
    });

    // P10: диалог подачи → Отмена (статус остаётся DRAFT)
    await page.getByRole('button', { name: 'Отправить на согласование' }).click();
    const confirmDialog = page.getByRole('dialog');
    await expect(confirmDialog).toBeVisible();
    await confirmDialog.getByRole('button', { name: 'Отмена' }).click();
    await expect(confirmDialog).toBeHidden();

    const cardAfterCancel = await fetchPurchaseCard(request, authorTokens, purchaseAId!);
    expect(cardAfterCancel?.status.value).toBe('DRAFT');

    // P11: поиск заявки в списке /purchases
    await openPurchaseInSplitList(page, authorTokens, purchaseTitle, purchaseAId!);
    await expect(page).toHaveURL(new RegExp(`purchase=${purchaseAId}`));
  });

  test('P13. Автор: подача заявки, история активности и уведомления', async ({ page, request }) => {
    test.setTimeout(90_000);
    const hasDirectorAndDeputy =
      ledger.some((e) => e.key === 'director') && ledger.some((e) => e.key === 'deputy');
    test.skip(
      routeMissing || !hasDirectorAndDeputy || purchaseAId == null,
      'Маршрут STANDARD не настроен либо отсутствуют директор/зам',
    );

    const authorTokens = tokensByRole.get('author')!;
    await applyAuthTokens(page, authorTokens);
    await page.goto(`/purchases/${purchaseAId}`);
    await expect(page.getByRole('heading', { name: `Заявка №${purchaseAId}` })).toBeVisible({
      timeout: 20_000,
    });

    await page.getByRole('button', { name: 'Отправить на согласование' }).click();
    const confirmDialog = page.getByRole('dialog');
    await expect(confirmDialog).toBeVisible();

    const submitPromise = page.waitForResponse(
      (res) =>
        res.url().endsWith(`/spa/api/purchase/purchases/${purchaseAId}/submit`) &&
        res.request().method() === 'POST',
    );
    await confirmDialog.getByRole('button', { name: 'Отправить' }).click();
    expect((await submitPromise).ok()).toBeTruthy();
    submitted = true;

    const card = await fetchPurchaseCard(request, authorTokens, purchaseAId!);
    expect(card?.status.value).not.toBe('DRAFT');

    // После подачи авторский DELETE больше не проходит
    const authorDelRes = await request.delete(`/spa/api/purchase/purchases/${purchaseAId}`, {
      headers: authHeaders(authorTokens),
    });
    expect(authorDelRes.status()).toBe(403);

    // История активности: раскрывается и показывает создание и подачу заявки
    const historyPromise = page.waitForResponse(
      (res) =>
        res.request().method() === 'GET' &&
        res.url().includes(`/spa/api/purchase/purchases/${purchaseAId}/history`),
      { timeout: 20_000 },
    );
    await page.getByRole('button', { name: 'Показать историю активности' }).click();
    expect((await historyPromise).ok()).toBeTruthy();
    await expect(page.getByText('Заявка создана')).toBeVisible();
    await expect(page.getByText('Заявка подана · Черновик → На согласовании')).toBeVisible();

    // После подачи на первый этап адресное «ждёт вашего решения» приходит директору
    const directorTokens = tokensByRole.get('director');
    if (directorTokens && accounts.director.login !== accounts.author.login) {
      const directorCard = await fetchPurchaseCard(request, directorTokens, purchaseAId!);
      if (directorCard?.actions.canApproveTask) {
        expect(
          await userHasPurchaseNotice(request, directorTokens, purchaseAId!, 'ждёт вашего решения'),
        ).toBe(true);
      }
    }

    // Комментарий от другого участника после подачи приходит автору заявки
    const commenterKey: RoleKey =
      tokensByRole.has('director') && accounts.director.login !== accounts.author.login
        ? 'director'
        : 'admin';
    const commenterTokens = tokensByRole.get(commenterKey)!;
    if (accounts[commenterKey].login !== accounts.author.login) {
      const noticeCommentRes = await request.post(
        `/spa/api/purchase/purchases/${purchaseAId}/comments`,
        {
          headers: authHeaders(commenterTokens),
          data: { text: 'e2e-notice' },
        },
      );
      expect(noticeCommentRes.ok()).toBeTruthy();
      expect(
        await userHasPurchaseNotice(request, authorTokens, purchaseAId!, 'комментарий'),
      ).toBe(true);
    }
  });

  test('P13.1. Автор: фильтры списка /purchases (Новые / В процессе / Завершенные, Цена от, Просроченные)', async ({ page, request }) => {
    test.setTimeout(90_000);
    expect(purchaseAId).not.toBeNull();
    const authorTokens = tokensByRole.get('author')!;

    const card = await fetchPurchaseCard(request, authorTokens, purchaseAId!);
    const isCurrentlyOverdue = card?.stages.some((s) => s.isActive && s.overdue) ?? false;

    await applyAuthTokens(page, authorTokens);
    const initialListPromise = page.waitForResponse(
      (res) => res.request().method() === 'GET' && isPurchaseListResponse(res.url()),
      { timeout: 30_000 },
    );
    await page.goto('/purchases');
    await initialListPromise.catch(() => null);

    const searchInput = page.getByPlaceholder('Номер или название');
    await expect(searchInput).toBeVisible({ timeout: 20_000 });

    const waitList = (predicate: (url: string) => boolean) =>
      page.waitForResponse(
        (res) =>
          res.request().method() === 'GET' &&
          isPurchaseListResponse(res.url()) &&
          predicate(res.url()),
        { timeout: 30_000 },
      );

    // Сужаем список до нашей заявки (сумма 250 ₽)
    const searchResPromise = waitList((u) => u.includes('search='));
    await searchInput.fill(purchaseTitle);
    expect((await searchResPromise).ok()).toBeTruthy();

    const ourRow = page.locator('tbody tr').filter({ hasText: purchaseTitle }).first();
    await expect(ourRow).toBeVisible({ timeout: 15_000 });

    // Теги прогресса: Новые / В процессе / Завершенные + снятие выбора
    const filterTags = page.locator('[data-slot="tag-group"]');
    const newTag = filterTags.locator('[data-slot="tag"]', { hasText: 'Новые' });
    const progressTag = filterTags.locator('[data-slot="tag"]', { hasText: 'В процессе' });
    const doneTag = filterTags.locator('[data-slot="tag"]', { hasText: 'Завершенные' });

    const newPromise = waitList((u) => u.includes('progress=new'));
    await newTag.click();
    expect((await newPromise).ok()).toBeTruthy();
    if (submitted) {
      await expect(ourRow).toBeVisible();
    } else {
      await expect(page.getByText('Заявок нет')).toBeVisible();
    }

    const progressPromise = waitList((u) => u.includes('progress=progress'));
    await progressTag.click();
    expect((await progressPromise).ok()).toBeTruthy();
    await expect(page.getByText('Заявок нет')).toBeVisible();

    const donePromise = waitList((u) => u.includes('progress=done'));
    await doneTag.click();
    expect((await donePromise).ok()).toBeTruthy();
    await expect(page.getByText('Заявок нет')).toBeVisible();

    // Повторный клик снимает тег (progress='')
    const clearTagPromise = waitList((u) => !u.includes('progress='));
    await doneTag.click();
    expect((await clearTagPromise).ok()).toBeTruthy();
    await expect(ourRow).toBeVisible();

    // Фильтр «Цена от» (у нашей заявки сумма 250 ₽)
    const minAmountInput = page.getByPlaceholder('Цена от');
    await expect(minAmountInput).toBeVisible();

    const highMinPromise = waitList((u) => u.includes('min_amount=1000'));
    await minAmountInput.fill('1000');
    expect((await highMinPromise).ok()).toBeTruthy();
    await expect(page.getByText('Заявок нет')).toBeVisible();

    const lowMinPromise = waitList((u) => u.includes('min_amount=200'));
    await minAmountInput.fill('200');
    expect((await lowMinPromise).ok()).toBeTruthy();
    await expect(ourRow).toBeVisible();

    const clearMinPromise = waitList((u) => !u.includes('min_amount='));
    await minAmountInput.fill('');
    expect((await clearMinPromise).ok()).toBeTruthy();
    await expect(ourRow).toBeVisible();

    // Чекбокс «Просроченные» (видим на lg >= 1024px)
    const overdueCheckbox = page.getByRole('checkbox', { name: 'Просроченные' });
    const overdueControl = page
      .locator('[data-slot="checkbox"]')
      .filter({ hasText: 'Просроченные' })
      .locator('[data-slot="checkbox-control"]');
    await expect(overdueControl).toBeVisible();

    const overdueOnPromise = waitList((u) => u.includes('overdue=1'));
    await overdueControl.click();
    expect((await overdueOnPromise).ok()).toBeTruthy();
    await expect(overdueCheckbox).toBeChecked();
    if (isCurrentlyOverdue) {
      await expect(ourRow).toBeVisible();
    } else {
      await expect(page.getByText('Заявок нет')).toBeVisible();
    }

    const overdueOffPromise = waitList((u) => !u.includes('overdue=1'));
    await overdueControl.click();
    expect((await overdueOffPromise).ok()).toBeTruthy();
    await expect(overdueCheckbox).not.toBeChecked();
    await expect(ourRow).toBeVisible();
  });

  test('P14–P20. Прохождение 8-этапного маршрута STANDARD и закрытие поставки', async ({ page, request }) => {
    test.setTimeout(300_000);
    test.skip(!submitted || purchaseAId == null, 'Заявка не подавалась в P13');

    const deputyEntry = ledger.find((e) => e.key === 'deputy');
    const stepRoles: RoleKey[] = [
      'director',
      'dept',
      'deputy',
      'accounting',
      'legal',
      'finance',
      'author',
    ];

    let deputyAssigned = false;
    let latestCard = await fetchPurchaseCard(request, tokensByRole.get('admin')!, purchaseAId!);

    for (let step = 0; step < 15; step++) {
      if (!latestCard || latestCard.status.value === 'DELIVERED') {
        reachedDelivered = latestCard?.status.value === 'DELIVERED';
        break;
      }

      // Определяем роль по активной задаче без лишних переборов всех учёток
      const activeStageSnapshot = latestCard.stages.find((s) => s.isActive);
      const pendingTasks = (activeStageSnapshot?.tasks ?? []).filter((t) => t.isActive);
      const candidateRoles: RoleKey[] = [];
      for (const task of pendingTasks) {
        const picked = activeStageSnapshot
          ? pickRoleForPendingTask(activeStageSnapshot, task, deputyEntry?.userId)
          : null;
        if (picked && !candidateRoles.includes(picked)) {
          candidateRoles.push(picked);
        }
      }
      for (const fallbackRole of stepRoles) {
        if (!candidateRoles.includes(fallbackRole)) {
          candidateRoles.push(fallbackRole);
        }
      }

      let actor: { role: RoleKey; tokens: AuthTokens; card: PurchaseDetailDto } | null = null;
      for (const role of candidateRoles) {
        const roleTokens = tokensByRole.get(role);
        if (!roleTokens) continue;
        const card = await fetchPurchaseCard(request, roleTokens, purchaseAId!);
        if (card?.actions.canApproveTask && card.actions.activeTaskId != null) {
          actor = { role, tokens: roleTokens, card };
          break;
        }
      }

      if (!actor) {
        break;
      }

      const { role, tokens: actorTokens, card } = actor;
      recordCreatedContracts(card);
      const activeTaskId = card.actions.activeTaskId!;
      const activeStage = card.stages.find((s) => s.tasks.some((t) => t.id === activeTaskId));
      const activeTask = activeStage?.tasks.find((t) => t.id === activeTaskId);
      const isTriage = activeStage?.purpose.value === 'TRIAGE';
      const isDelivery = activeStage?.purpose.value === 'DELIVERY';

      // Если шаг требует обязательный файл — прикладываем тестовый документ перед открытием модалки
      const requiredFileType = !isTriage ? activeTask?.requiresFileType ?? null : null;
      if (
        requiredFileType === 'CONTRACT' &&
        !card.files.some((f) => f.type.value === 'CONTRACT') &&
        card.contracts.length === 0
      ) {
        const contractRes = await request.post(`/spa/api/purchase/purchases/${purchaseAId}/files`, {
          headers: authHeaders(actorTokens),
          multipart: {
            type: 'CONTRACT',
            file: {
              name: contractFileName,
              mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
              buffer: Buffer.from('PK\x03\x04e2e-contract'),
            },
          },
        });
        expect(
          contractRes.ok(),
          `CONTRACT upload failed: HTTP ${contractRes.status()} ${await contractRes.text()}`,
        ).toBeTruthy();

        // GET карточки запускает PurchaseContractCatalog::ensureDrafts() — сразу запоминаем id договора для teardown
        const withDraftContract = await fetchPurchaseCard(request, actorTokens, purchaseAId!);
        recordCreatedContracts(withDraftContract);
      } else if (requiredFileType === 'INVOICE') {
        let invoiceFileId = card.files.find((f) => f.type.value === 'INVOICE')?.id ?? null;
        if (invoiceFileId == null) {
          const invRes = await request.post(`/spa/api/purchase/purchases/${purchaseAId}/files`, {
            headers: authHeaders(actorTokens),
            multipart: {
              type: 'INVOICE',
              file: {
                name: `e2e-invoice-${runTs}.pdf`,
                mimeType: 'application/pdf',
                buffer: Buffer.from('%PDF-1.4 e2e-invoice'),
              },
            },
          });
          expect(
            invRes.ok(),
            `INVOICE upload failed: HTTP ${invRes.status()} ${await invRes.text()}`,
          ).toBeTruthy();
          const invBody = (await invRes.json()) as { id: number };
          invoiceFileId = invBody.id;
        }

        // К каждому неутверждённому договору прикрепляем подписанный скан (SIGNED_CONTRACT)
        const confirmedFileIds = new Set(
          (card.contracts ?? [])
            .filter((c) => c.status.value !== 'DRAFT' && c.file != null)
            .map((c) => c.file!.id),
        );
        const unapprovedContractFiles = card.files.filter(
          (f) => f.type.value === 'CONTRACT' && !confirmedFileIds.has(f.id),
        );
        const existingSigned = card.files.filter((f) => f.type.value === 'SIGNED_CONTRACT');

        for (const contractFile of unapprovedContractFiles) {
          const alreadyHasSigned = existingSigned.some((s) => s.contractFileId === contractFile.id);
          if (alreadyHasSigned) continue;
          const signedRes = await request.post(`/spa/api/purchase/purchases/${purchaseAId}/files`, {
            headers: authHeaders(actorTokens),
            multipart: {
              type: 'SIGNED_CONTRACT',
              contractFileId: String(contractFile.id),
              file: {
                name: `e2e-signed-contract-${runTs}.pdf`,
                mimeType: 'application/pdf',
                buffer: Buffer.from('%PDF-1.4 e2e-signed'),
              },
            },
          });
          expect(
            signedRes.ok(),
            `SIGNED_CONTRACT upload failed: HTTP ${signedRes.status()} ${await signedRes.text()}`,
          ).toBeTruthy();
        }

        if (
          unapprovedContractFiles.length === 0 &&
          card.contracts.length === 0 &&
          existingSigned.length === 0
        ) {
          const looseSignedRes = await request.post(
            `/spa/api/purchase/purchases/${purchaseAId}/files`,
            {
              headers: authHeaders(actorTokens),
              multipart: {
                type: 'SIGNED_CONTRACT',
                file: {
                  name: `e2e-signed-contract-${runTs}.pdf`,
                  mimeType: 'application/pdf',
                  buffer: Buffer.from('%PDF-1.4 e2e-signed'),
                },
              },
            },
          );
          expect(
            looseSignedRes.ok(),
            `Loose SIGNED_CONTRACT upload failed: HTTP ${looseSignedRes.status()} ${await looseSignedRes.text()}`,
          ).toBeTruthy();
        }

        const refreshed = await fetchPurchaseCard(request, actorTokens, purchaseAId!);
        recordCreatedContracts(refreshed);
        expect(invoiceFileId).not.toBeNull();
        expect(refreshed).not.toBeNull();

        const firstContractId = refreshed!.contracts[0]?.id ?? null;
        const bindItems = refreshed!.items
          .filter((i) => i.id != null && !i.excluded && !i.inStock)
          .map((i) => ({
            id: i.id as number,
            invoiceFileId: invoiceFileId as number,
            ...(firstContractId != null ? { contractId: firstContractId } : {}),
          }));
        if (bindItems.length > 0) {
          const bindRes = await request.patch(
            `/spa/api/purchase/purchases/${purchaseAId}/files/bindings`,
            {
              headers: authHeaders(actorTokens),
              data: { items: bindItems },
            },
          );
          expect(
            bindRes.ok(),
            `Bindings PATCH failed: HTTP ${bindRes.status()} ${await bindRes.text()}`,
          ).toBeTruthy();
        }
      } else if (
        requiredFileType != null &&
        !card.files.some((f) => f.type.value === requiredFileType)
      ) {
        const docRes = await request.post(`/spa/api/purchase/purchases/${purchaseAId}/files`, {
          headers: authHeaders(actorTokens),
          multipart: {
            type: requiredFileType,
            file: {
              name: `e2e-${requiredFileType.toLowerCase()}-${runTs}.pdf`,
              mimeType: 'application/pdf',
              buffer: Buffer.from('%PDF-1.4 e2e-doc'),
            },
          },
        });
        expect(
          docRes.ok(),
          `${requiredFileType} upload failed: HTTP ${docRes.status()} ${await docRes.text()}`,
        ).toBeTruthy();
      }

      // Если шаг требует рецензирование / утверждение рецензий договора — отмечаем договор просмотренным
      if (!isTriage && activeTask?.contractReview && !activeTask.contractReviewPassed) {
        const latest = await fetchPurchaseCard(request, actorTokens, purchaseAId!);
        const reviewed = new Set(activeTask.contractReviewedFileIds ?? []);
        const contractFiles = (latest?.files ?? []).filter(
          (f) => f.type.value === 'CONTRACT' && !reviewed.has(f.id),
        );
        for (const cf of contractFiles) {
          const reviewRes = await request.post(
            `/spa/api/purchase/purchases/${purchaseAId}/tasks/${activeTaskId}/contract-review`,
            {
              headers: authHeaders(actorTokens),
              data: { fileId: cf.id },
            },
          );
          expect(
            reviewRes.ok(),
            `contract-review failed for task #${activeTaskId} / file #${cf.id}: HTTP ${reviewRes.status()} ${await reviewRes.text()}`,
          ).toBeTruthy();
        }
      }

      // Разбиральщики работают из списка /purchases (сплит), автор на поставке — с прямой карточки
      if (role === 'author' && isDelivery) {
        await applyAuthTokens(page, actorTokens);
        await page.goto(`/purchases/${purchaseAId}`);
        await expect(page.getByRole('heading', { name: `Заявка №${purchaseAId}` })).toBeVisible({
          timeout: 20_000,
        });
      } else {
        await openPurchaseInSplitList(page, actorTokens, purchaseTitle, purchaseAId!);
      }

      // Если отдел закупок на этапе ресёрча — заполняем поставщика в панели сплита
      if (card.actions.canEditSourcing) {
        const supplierInput = page.getByPlaceholder('У кого закупаем');
        await expect(supplierInput).toBeVisible({ timeout: 15_000 });
        await supplierInput.fill('e2e-supplier');
        const saveSourcingPromise = page.waitForResponse(
          (res) =>
            res.url().endsWith(`/spa/api/purchase/purchases/${purchaseAId}/sourcing`) &&
            res.request().method() === 'PATCH',
          { timeout: 20_000 },
        );
        await page.getByRole('button', { name: 'Сохранить поставщика и цены' }).click();
        expect((await saveSourcingPromise).ok()).toBeTruthy();
      }

      // Открываем модалку решения с карточки / панели сплита
      const openDecisionBtn = page
        .getByRole('button', {
          name: /^(Разобрать заявку|Согласовать|Оплачено|Передать в оплату|Подтвердить получение)/,
        })
        .first();
      await expect(openDecisionBtn).toBeVisible({ timeout: 15_000 });
      await openDecisionBtn.click();

      const modal = page.getByRole('dialog');
      await expect(modal).toBeVisible();
      // Убеждаемся, что в модалке именно наша заявка e2e-* и тело модалки загрузилось
      await expect(modal.getByRole('heading', { name: purchaseTitle })).toBeVisible({
        timeout: 20_000,
      });
      await expect(modal.locator('aside')).toBeVisible({ timeout: 20_000 });

      // На разборе (TRIAGE) директор назначает нашего профильного зама
      if (isTriage && (card.actions.assignableStages?.length ?? 0) > 0 && deputyEntry) {
        const deputyHeading = modal.getByRole('heading', {
          name: 'Назначить ответственного за заявку',
        });
        const deputySection = (await deputyHeading.count()) > 0
          ? modal.locator('aside > div').filter({ hasText: 'Назначить ответственного за заявку' }).first()
          : modal.locator('aside');
        const deputyRow = deputySection.locator('li').filter({ hasText: deputyEntry.userName }).first();
        await expect(deputyRow).toBeVisible({ timeout: 20_000 });
        await deputyRow.locator('[data-slot="switch-control"]').click();
      }

      const primaryBtn = modal
        .locator('aside')
        .getByRole('button', {
          name: /^(Отправить дальше|Согласовать|Оплачено|Передать в оплату|Подтвердить получение)/,
        })
        .first();
      await expect(primaryBtn).toBeEnabled({ timeout: 15_000 });

      const decisionPromise = page.waitForResponse(
        (res) =>
          res.request().method() === 'POST' &&
          (res.url().endsWith(`/spa/api/purchase/purchases/${purchaseAId}/triage`) ||
            res.url().includes(`/spa/api/purchase/purchases/${purchaseAId}/tasks/${activeTaskId}/approve`)),
        { timeout: 30_000 },
      );
      await primaryBtn.click();
      const decisionRes = await decisionPromise;
      expect(
        decisionRes.ok(),
        `Decision POST failed on step ${step} (${role}): HTTP ${decisionRes.status()} ${await decisionRes.text()}`,
      ).toBeTruthy();

      const afterCard = (await decisionRes.json()) as PurchaseDetailDto;
      latestCard = afterCard;
      recordCreatedContracts(afterCard);

      // Ждём ухода нашей заявки из модалки; если карусель открыла чужую — сразу закрываем Escape
      await expect(modal.getByRole('heading', { name: purchaseTitle })).toBeHidden({
        timeout: 15_000,
      });
      if (await modal.isVisible()) {
        await page.keyboard.press('Escape');
        await expect(modal).toBeHidden();
      }

      if (isTriage && deputyEntry) {
        deputyAssigned = true;
        const deputyTokens = tokensByRole.get('deputy');
        if (deputyTokens && accounts.deputy.login !== accounts[role].login) {
          expect(
            await userHasPurchaseNotice(request, deputyTokens, purchaseAId!, 'ответственный'),
          ).toBe(true);
        }
      }

      // Уведомления по PurchaseApprovalWorkflow::announce / notifyPaymentConfirmed:
      // на параллельном этапе «Заявка продвинулась» и «ждёт вашего решения» уходят только когда этап закрылся целиком
      const closedStage = afterCard.stages.find((s) => s.id === activeStage?.id);
      const stageClosed = closedStage?.status.value === 'COMPLETED';
      if (stageClosed && closedStage?.title) {
        await assertWatchersNotified(
          request,
          purchaseAId!,
          `Заявка продвинулась: ${closedStage.title}`,
          role,
          deputyAssigned,
        );

        if (activeStage?.purpose.value === 'PAYMENT') {
          await assertWatchersNotified(
            request,
            purchaseAId!,
            'Оплата по вашей закупке',
            role,
            deputyAssigned,
          );
        }

        const nextStage = afterCard.stages.find((s) => s.isActive);
        if (nextStage) {
          const notifiedNextRoles = new Set<RoleKey>();
          for (const nextTask of nextStage.tasks.filter((t) => t.isActive)) {
            const nextRole = pickRoleForPendingTask(nextStage, nextTask, deputyEntry?.userId);
            if (
              !nextRole ||
              nextRole === role ||
              accounts[nextRole].login === accounts[role].login ||
              notifiedNextRoles.has(nextRole)
            ) {
              continue;
            }
            notifiedNextRoles.add(nextRole);
            const nextTokens = tokensByRole.get(nextRole);
            if (nextTokens) {
              expect(
                await userHasPurchaseNotice(request, nextTokens, purchaseAId!, 'ждёт вашего решения'),
                `Уведомление «ждёт вашего решения» не пришло роли ${nextRole}`,
              ).toBe(true);
            }
          }
        }
      }
    }

    const finalCard = await fetchPurchaseCard(request, tokensByRole.get('admin')!, purchaseAId!);
    recordCreatedContracts(finalCard);
    reachedDelivered = finalCard?.status.value === 'DELIVERED';
    expect(finalCard?.status.value).toBe('DELIVERED');
  });

  test('P21. Админ: заявка в списке со статусом «Доставлено» и история активности', async ({ page, request }) => {
    test.setTimeout(60_000);
    test.skip(!reachedDelivered || purchaseAId == null, 'Заявка не дошла до DELIVERED');

    const adminTokens = tokensByRole.get('admin')!;
    const card = await fetchPurchaseCard(request, adminTokens, purchaseAId!);
    expect(card?.status.value).toBe('DELIVERED');

    await openPurchaseInSplitList(page, adminTokens, purchaseTitle, purchaseAId!);
    const row = page.locator('tbody tr').filter({ hasText: purchaseTitle }).first();
    await expect(row).toBeVisible();
    await expect(page.getByText('Доставлено').first()).toBeVisible();

    // Раскрываем историю активности в карточке и проверяем записи перехода к завершению
    const historyPromise = page.waitForResponse(
      (res) =>
        res.request().method() === 'GET' &&
        res.url().includes(`/spa/api/purchase/purchases/${purchaseAId}/history`),
      { timeout: 20_000 },
    );
    await page.getByRole('button', { name: 'Показать историю активности' }).click();
    expect((await historyPromise).ok()).toBeTruthy();
    await expect(page.getByText(/Статус изменён.*Доставлено/).first()).toBeVisible();
    await expect(page.getByText('Согласовано').first()).toBeVisible();
  });

  test('P21.1. Возврат на доработку (reject) и повторная подача на одноразовой заявке', async ({ page, request }) => {
    test.setTimeout(90_000);
    const directorTokens = tokensByRole.get('director');
    const authorTokens = tokensByRole.get('author')!;
    test.skip(
      routeMissing || !directorTokens || !ledger.some((e) => e.key === 'director'),
      'Маршрут STANDARD не настроен либо отсутствует директор',
    );

    const rejectTitle = `e2e-purchase-reject-${runTs}`;
    const createRes = await request.post('/spa/api/purchase/purchases', {
      headers: authHeaders(authorTokens),
      data: {
        createdAs: 'STANDARD',
        title: rejectTitle,
        description: 'e2e проверка возврата на доработку',
        items: [{ name: 'e2e-reject-pos', quantity: 1, unit: 'шт', estimatedPrice: 100 }],
      },
    });
    expect(createRes.ok()).toBeTruthy();
    const created = (await createRes.json()) as { id: number };
    const rejectPurchaseId = created.id;
    // Сразу регистрируем id в createdPurchaseIds для гарантированного purge в P22 / afterAll
    createdPurchaseIds.push(rejectPurchaseId);

    const submitRes = await request.post(
      `/spa/api/purchase/purchases/${rejectPurchaseId}/submit`,
      { headers: authHeaders(authorTokens) },
    );
    expect(submitRes.ok()).toBeTruthy();

    const directorCard = await fetchPurchaseCard(request, directorTokens!, rejectPurchaseId);
    test.skip(
      !directorCard?.actions.canApproveTask || !directorCard?.actions.canRejectTask,
      'Первый этап маршрута не допускает возврат на доработку директором',
    );

    // Директор возвращает нашу одноразовую заявку на доработку (НИКОГДА не жмём «Отказ» / cancel)
    await openPurchaseInSplitList(page, directorTokens!, rejectTitle, rejectPurchaseId);
    const openDecisionBtn = page
      .getByRole('button', { name: /^(Разобрать заявку|Согласовать)/ })
      .first();
    await expect(openDecisionBtn).toBeVisible({ timeout: 15_000 });
    await openDecisionBtn.click();

    const decisionModal = page
      .getByRole('dialog')
      .filter({ has: page.getByRole('heading', { name: rejectTitle }) });
    await expect(decisionModal).toBeVisible({ timeout: 20_000 });

    const rejectBtn = decisionModal.getByRole('button', {
      name: /^(Мотивированный отказ|Вернуть на доработку)$/,
    });
    await expect(rejectBtn).toBeVisible({ timeout: 20_000 });
    await rejectBtn.click();

    const promptDialog = page
      .getByRole('dialog')
      .filter({
        has: page.getByRole('heading', {
          name: /^(Мотивированный отказ|Вернуть на доработку)$/,
        }),
      });
    await expect(promptDialog).toBeVisible();
    await promptDialog.locator('textarea').fill('e2e-reject-reason');

    const rejectPromise = page.waitForResponse(
      (res) =>
        res.request().method() === 'POST' &&
        (res.url().endsWith(`/spa/api/purchase/purchases/${rejectPurchaseId}/triage`) ||
          (res.url().includes(`/spa/api/purchase/purchases/${rejectPurchaseId}/tasks/`) &&
            res.url().endsWith('/reject'))),
      { timeout: 30_000 },
    );
    await promptDialog.getByRole('button', { name: /^(Вернуть на доработку|Вернуть)$/ }).click();
    expect((await rejectPromise).ok()).toBeTruthy();

    await expect(decisionModal).toBeHidden({ timeout: 15_000 });
    const remainingModal = page.getByRole('dialog').first();
    if (await remainingModal.isVisible()) {
      await page.keyboard.press('Escape');
      await expect(remainingModal).toBeHidden();
    }

    const rejectedCard = await fetchPurchaseCard(request, authorTokens, rejectPurchaseId);
    expect(rejectedCard?.status.value).toBe('REJECTED');
    expect(rejectedCard?.rejectComment).toContain('e2e-reject-reason');

    if (accounts.director.login !== accounts.author.login) {
      expect(
        await userHasPurchaseNotice(request, authorTokens, rejectPurchaseId, 'возвращена на доработку'),
      ).toBe(true);
    }

    // Автор видит причину возврата, правит и подаёт заявку повторно
    await applyAuthTokens(page, authorTokens);
    await page.goto(`/purchases/${rejectPurchaseId}`);
    await expect(page.getByRole('heading', { name: `Заявка №${rejectPurchaseId}` })).toBeVisible({
      timeout: 20_000,
    });
    await expect(page.getByText('Возвращено на доработку').first()).toBeVisible();
    await expect(page.getByText('e2e-reject-reason')).toBeVisible();

    await page.getByRole('button', { name: 'Исправить и подать заново' }).click();
    await expect(page).toHaveURL(new RegExp(`/purchases/${rejectPurchaseId}/edit$`));
    await expect(page.getByPlaceholder('Например: Ноутбуки для ИТ-отдела')).toHaveValue(
      rejectTitle,
      { timeout: 15_000 },
    );

    // Ставим чекбокс подтверждения (HeroUI Checkbox — кликаем по checkbox-control)
    const confirmCheckbox = page.getByRole('checkbox', { name: 'Подтверждение заявки' });
    const confirmControl = page
      .locator('[data-slot="checkbox"]')
      .filter({ has: confirmCheckbox })
      .locator('[data-slot="checkbox-control"]');
    await confirmControl.click();
    await expect(confirmCheckbox).toBeChecked();

    const putPromise = page.waitForResponse(
      (res) =>
        res.request().method() === 'PUT' &&
        res.url().endsWith(`/spa/api/purchase/purchases/${rejectPurchaseId}`),
      { timeout: 30_000 },
    );
    const resubmitPromise = page.waitForResponse(
      (res) =>
        res.request().method() === 'POST' &&
        res.url().endsWith(`/spa/api/purchase/purchases/${rejectPurchaseId}/submit`),
      { timeout: 30_000 },
    );
    await page.getByRole('button', { name: 'Сохранить и подать' }).click();
    expect((await putPromise).ok()).toBeTruthy();
    expect((await resubmitPromise).ok()).toBeTruthy();

    const resubmittedCard = await fetchPurchaseCard(request, authorTokens, rejectPurchaseId);
    expect(resubmittedCard?.status.value).toBe('ON_APPROVAL');

    // Проверяем историю переходов (возврат и повторная подача)
    await page.goto(`/purchases/${rejectPurchaseId}`);
    await expect(page.getByRole('heading', { name: `Заявка №${rejectPurchaseId}` })).toBeVisible({
      timeout: 20_000,
    });
    const historyPromise = page.waitForResponse(
      (res) =>
        res.request().method() === 'GET' &&
        res.url().includes(`/spa/api/purchase/purchases/${rejectPurchaseId}/history`),
      { timeout: 20_000 },
    );
    await page.getByRole('button', { name: 'Показать историю активности' }).click();
    expect((await historyPromise).ok()).toBeTruthy();
    await expect(page.getByText('Возвращена автору · На согласовании → Возвращено на доработку')).toBeVisible();
    await expect(page.getByText('Заявка подана · Возвращено на доработку → На согласовании')).toBeVisible();
  });

  test('P22. Админ: purge тестовых заявок, удаление e2e-договора и откат навешенных ролей', async ({ request }) => {
    test.setTimeout(90_000);
    const adminTokens = tokensByRole.get('admin')!;
    await fullTeardown(request);

    for (const id of new Set(createdPurchaseIds)) {
      const checkRes = await request.get(`/spa/api/purchase/purchases/${id}`, {
        headers: authHeaders(adminTokens),
      });
      expect(checkRes.status()).not.toBe(200);
    }
  });
});
