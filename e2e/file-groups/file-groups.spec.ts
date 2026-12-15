import { expect, test, type Locator, type Page } from '@playwright/test';

import {
  applyAuthTokens,
  authHeaders,
  loadEnvTests,
  loginViaApi,
  type AuthTokens,
} from '../helpers';

interface CredentialPair {
  login: string;
  password: string;
}

interface MeInfo {
  id: number;
  login: string;
  lastname?: string;
  firstname?: string;
}

interface FileGroupSummaryDto {
  id: number;
  name: string;
  personal?: boolean;
}

interface FileGroupDetailDto {
  group: { id: number; name: string; personal?: boolean };
  folders: Array<{ id: number; name: string; parentId: number | null }>;
  files: Array<{ id: number; name: string; folderId: number | null; authorId: number | null }>;
  members: Array<{ id: number; fullName: string; canUpload: boolean }>;
}

/** Минимальный валидный 1×1 PNG для проверки загрузки и предпросмотра изображений. */
const ONE_PIXEL_PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+ip1sAAAAASUVORK5CYII=',
  'base64',
);

function loadOwnerCredentialCandidates(): CredentialPair[] {
  const env = loadEnvTests();
  const candidates: CredentialPair[] = [];
  const pushUnique = (login?: string, password?: string) => {
    if (!login || !password) return;
    if (candidates.some((item) => item.login === login)) return;
    candidates.push({ login, password });
  };

  pushUnique(
    process.env.E2E_FILE_GROUPS_LOGIN || env.E2E_FILE_GROUPS_LOGIN,
    process.env.E2E_FILE_GROUPS_PASSWORD || env.E2E_FILE_GROUPS_PASSWORD,
  );
  pushUnique(
    process.env.E2E_KANBAN_LOGIN || env.E2E_KANBAN_LOGIN,
    process.env.E2E_KANBAN_PASSWORD || env.E2E_KANBAN_PASSWORD,
  );
  pushUnique(
    process.env.E2E_PURCHASE_ADMIN_LOGIN || env.E2E_PURCHASE_ADMIN_LOGIN,
    process.env.E2E_PURCHASE_ADMIN_PASSWORD || env.E2E_PURCHASE_ADMIN_PASSWORD,
  );

  if (candidates.length === 0) {
    throw new Error(
      'Не заданы учётные данные в .env.tests (E2E_FILE_GROUPS_LOGIN / E2E_KANBAN_LOGIN / E2E_PURCHASE_ADMIN_LOGIN).',
    );
  }
  return candidates;
}

function loadMemberCredentialCandidates(ownerLogin: string): CredentialPair[] {
  const env = loadEnvTests();
  const candidates: CredentialPair[] = [];
  const pushUnique = (login?: string, password?: string) => {
    if (!login || !password || login === ownerLogin) return;
    if (candidates.some((item) => item.login === login)) return;
    candidates.push({ login, password });
  };

  pushUnique(
    process.env.E2E_FILE_GROUPS_MEMBER_LOGIN || env.E2E_FILE_GROUPS_MEMBER_LOGIN,
    process.env.E2E_FILE_GROUPS_MEMBER_PASSWORD || env.E2E_FILE_GROUPS_MEMBER_PASSWORD,
  );
  pushUnique(
    process.env.E2E_PURCHASE_AUTHOR_LOGIN || env.E2E_PURCHASE_AUTHOR_LOGIN,
    process.env.E2E_PURCHASE_AUTHOR_PASSWORD || env.E2E_PURCHASE_AUTHOR_PASSWORD,
  );
  pushUnique(
    process.env.E2E_PURCHASE_DEPUTY_LOGIN || env.E2E_PURCHASE_DEPUTY_LOGIN,
    process.env.E2E_PURCHASE_DEPUTY_PASSWORD || env.E2E_PURCHASE_DEPUTY_PASSWORD,
  );

  return candidates;
}

function loadMember2CredentialCandidates(excludedLogins: string[]): CredentialPair[] {
  const env = loadEnvTests();
  const excluded = new Set(excludedLogins);
  const candidates: CredentialPair[] = [];
  const pushUnique = (login?: string, password?: string) => {
    if (!login || !password || excluded.has(login)) return;
    if (candidates.some((item) => item.login === login)) return;
    candidates.push({ login, password });
  };

  pushUnique(
    process.env.E2E_FILE_GROUPS_MEMBER_2_LOGIN || env.E2E_FILE_GROUPS_MEMBER_2_LOGIN,
    process.env.E2E_FILE_GROUPS_MEMBER_2_PASSWORD || env.E2E_FILE_GROUPS_MEMBER_2_PASSWORD,
  );
  pushUnique(
    process.env.E2E_PURCHASE_DEPUTY_LOGIN || env.E2E_PURCHASE_DEPUTY_LOGIN,
    process.env.E2E_PURCHASE_DEPUTY_PASSWORD || env.E2E_PURCHASE_DEPUTY_PASSWORD,
  );
  pushUnique(
    process.env.E2E_PURCHASE_DEPT_LOGIN || env.E2E_PURCHASE_DEPT_LOGIN,
    process.env.E2E_PURCHASE_DEPT_PASSWORD || env.E2E_PURCHASE_DEPT_PASSWORD,
  );

  return candidates;
}

async function openCatalogPage(page: Page, tokens: AuthTokens, path: string): Promise<void> {
  await applyAuthTokens(page, tokens);
  await page.goto(path);
}

async function fillPromptAndSubmit(
  page: Page,
  value: string,
  confirmLabel: string,
): Promise<void> {
  const dialog = page.locator('[data-slot="modal-dialog"]').last();
  await expect(dialog).toBeVisible();
  const input = dialog.locator('input').first();
  await expect(input).toBeVisible();
  await input.fill(value);
  await dialog.getByRole('button', { name: confirmLabel, exact: true }).click();
}

async function confirmDangerDialog(page: Page, confirmLabel: string): Promise<void> {
  const dialog = page.locator('[data-slot="modal-dialog"]').last();
  await expect(dialog).toBeVisible();
  await dialog.getByRole('button', { name: confirmLabel, exact: true }).click();
}

async function createSharedCatalogViaUi(page: Page, name: string): Promise<number> {
  await page.getByRole('button', { name: 'Создать общий каталог' }).click();
  const dialog = page.locator('[data-slot="modal-dialog"]');
  await expect(dialog).toBeVisible();
  await expect(dialog).toContainText('Новый общий каталог');
  await dialog.getByPlaceholder('Например, «Договоры 2026»').fill(name);

  const createPromise = page.waitForResponse(
    (res) => res.url().endsWith('/spa/api/file-groups') && res.request().method() === 'POST',
  );
  await dialog.getByRole('button', { name: 'Создать', exact: true }).click();
  const res = await createPromise;
  expect(res.ok()).toBeTruthy();

  const body = (await res.json()) as { group: FileGroupSummaryDto };
  expect(body.group.id).toBeGreaterThan(0);
  await expect(page).toHaveURL(new RegExp(`/file-groups/${body.group.id}(?:\\?|$)`));
  await expect(page.getByRole('heading', { name, level: 1 })).toBeVisible();
  return body.group.id;
}

async function createFolderViaUi(
  page: Page,
  groupId: number,
  name: string,
): Promise<FileGroupDetailDto> {
  await page.getByRole('button', { name: 'Создать элемент' }).click();
  await page.getByRole('menuitem', { name: 'Папка', exact: true }).click();

  const folderPromise = page.waitForResponse(
    (res) =>
      res.url().endsWith(`/spa/api/file-groups/${groupId}/folders`) &&
      res.request().method() === 'POST',
  );
  await fillPromptAndSubmit(page, name, 'Создать');
  const res = await folderPromise;
  expect(res.ok()).toBeTruthy();
  return (await res.json()) as FileGroupDetailDto;
}

async function pickBrowserView(page: Page, label: string): Promise<void> {
  await page.locator('button[aria-label^="Вид:"]').click();
  await page.getByRole('menuitem', { name: new RegExp(label) }).click();
}

async function dispatchHtml5DragAndDrop(
  page: Page,
  source: Locator,
  target: Locator,
): Promise<void> {
  const srcHandle = await source.elementHandle();
  const dstHandle = await target.elementHandle();
  if (!srcHandle || !dstHandle) {
    throw new Error('Не найдены DOM-узлы для HTML5 Drag-and-Drop.');
  }
  await page.evaluate(
    ([src, dst]) => {
      const dataTransfer = new DataTransfer();
      src.dispatchEvent(new DragEvent('dragstart', { bubbles: true, cancelable: true, dataTransfer }));
      dst.dispatchEvent(new DragEvent('dragenter', { bubbles: true, cancelable: true, dataTransfer }));
      dst.dispatchEvent(new DragEvent('dragover', { bubbles: true, cancelable: true, dataTransfer }));
      dst.dispatchEvent(new DragEvent('drop', { bubbles: true, cancelable: true, dataTransfer }));
      src.dispatchEvent(new DragEvent('dragend', { bubbles: true, cancelable: true, dataTransfer }));
    },
    [srcHandle, dstHandle] as const,
  );
}

test.describe.serial('Файлы (FileGroups): каталоги, папки, файлы, перенос, права и Redux (FG1–FG10)', () => {
  const ownerCandidates = loadOwnerCredentialCandidates();
  const runId = Date.now();
  const mainNameInitial = `e2e-fg-main-${runId}`;
  const mainNameRenamed = `e2e-fg-renamed-${runId}`;
  const targetName = `e2e-fg-target-${runId}`;

  let ownerTokens: AuthTokens;
  let ownerMe: MeInfo;
  let memberTokens: AuthTokens | null = null;
  let memberMe: MeInfo | null = null;
  let member2Me: MeInfo | null = null;

  let mainGroupId: number | null = null;
  let targetGroupId: number | null = null;
  let folderAId: number | null = null;
  let folderBId: number | null = null;
  let sub1Id: number | null = null;
  let diagramFileId: number | null = null;
  let memberFileId: number | null = null;
  let mainDeleted = false;
  let targetDeleted = false;
  const createdGroupIds = new Set<number>();

  test.beforeAll(async ({ request }) => {
    let lastError: unknown;
    let ownerLogin = '';
    for (const candidate of ownerCandidates) {
      try {
        ownerTokens = await loginViaApi(request, candidate.login, candidate.password);
        ownerLogin = candidate.login;
        const meRes = await request.get('/spa/api/me', { headers: authHeaders(ownerTokens) });
        expect(meRes.ok()).toBeTruthy();
        ownerMe = (await meRes.json()) as MeInfo;
        lastError = null;
        break;
      } catch (err) {
        lastError = err;
      }
    }
    if (lastError) throw lastError;

    let memberLogin = '';
    for (const candidate of loadMemberCredentialCandidates(ownerLogin)) {
      try {
        const tokens = await loginViaApi(request, candidate.login, candidate.password);
        const meRes = await request.get('/spa/api/me', { headers: authHeaders(tokens) });
        if (!meRes.ok()) continue;
        const me = (await meRes.json()) as MeInfo;
        if (me.id === ownerMe.id) continue;
        memberTokens = tokens;
        memberMe = me;
        memberLogin = candidate.login;
        break;
      } catch {
        // Пробуем следующего кандидата
      }
    }

    if (memberMe) {
      for (const candidate of loadMember2CredentialCandidates([ownerLogin, memberLogin])) {
        try {
          const tokens = await loginViaApi(request, candidate.login, candidate.password);
          const meRes = await request.get('/spa/api/me', { headers: authHeaders(tokens) });
          if (!meRes.ok()) continue;
          const me = (await meRes.json()) as MeInfo;
          if (me.id === ownerMe.id || me.id === memberMe.id) continue;
          member2Me = me;
          break;
        } catch {
          // Пробуем следующего кандидата
        }
      }
    }
  });

  test.afterAll(async ({ request }) => {
    if (!ownerTokens) return;
    for (const id of createdGroupIds) {
      if ((id === mainGroupId && mainDeleted) || (id === targetGroupId && targetDeleted)) {
        continue;
      }
      await request.delete(`/spa/api/file-groups/${id}`, {
        headers: authHeaders(ownerTokens),
      });
    }
  });

  test('FG1. Открытие /file-groups и отображение личного пространства «Мои файлы» без мигания ошибки', async ({
    page,
  }) => {
    await openCatalogPage(page, ownerTokens, '/file-groups');

    await expect(page.getByText('Личное пространство')).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Мои файлы', level: 1 })).toBeVisible();
    await expect(page.getByText('Каталог недоступен')).toHaveCount(0);
    await expect(page.getByText('Не удалось загрузить каталоги')).toHaveCount(0);
  });

  test('FG2. Создание общих каталогов и переименование каталога с проверкой пустого имени по Enter', async ({
    page,
  }) => {
    await openCatalogPage(page, ownerTokens, '/file-groups');

    mainGroupId = await createSharedCatalogViaUi(page, mainNameInitial);
    createdGroupIds.add(mainGroupId);

    // Переименование через меню в шапке
    await page.getByRole('button', { name: 'Действия с каталогом', exact: true }).click();
    await page.getByRole('menuitem', { name: 'Переименовать', exact: true }).click();

    const renameDialog = page.locator('[data-slot="modal-dialog"]');
    await expect(renameDialog).toBeVisible();
    await expect(renameDialog).toContainText('Название каталога');
    const renameInput = renameDialog.locator('input').first();

    // Пустое имя + Enter не должно закрывать модалку и не должно слать PATCH
    await renameInput.fill('   ');
    await renameInput.press('Enter');
    await expect(renameDialog).toBeVisible();
    await expect(renameDialog.getByRole('button', { name: 'Сохранить' })).toBeDisabled();

    // Валидное имя + Enter
    const patchPromise = page.waitForResponse(
      (res) =>
        res.url().endsWith(`/spa/api/file-groups/${mainGroupId}`) &&
        res.request().method() === 'PATCH',
    );
    await renameInput.fill(mainNameRenamed);
    await renameInput.press('Enter');
    expect((await patchPromise).ok()).toBeTruthy();

    await expect(renameDialog).toBeHidden();
    await expect(page.getByRole('heading', { name: mainNameRenamed, level: 1 })).toBeVisible();
    await expect(page.locator('aside').getByText(mainNameRenamed)).toBeVisible();

    // Второй каталог для проверки межкаталожного переноса/копирования
    targetGroupId = await createSharedCatalogViaUi(page, targetName);
    createdGroupIds.add(targetGroupId);
  });

  test('FG3. Папки: создание, вложенность, навигация и переименование корневой папки из подпапки', async ({
    page,
  }) => {
    expect(mainGroupId).not.toBeNull();
    const gid = mainGroupId!;

    await openCatalogPage(page, ownerTokens, `/file-groups/${gid}`);
    await expect(page.getByRole('heading', { name: mainNameRenamed, level: 1 })).toBeVisible();

    const afterA = await createFolderViaUi(page, gid, 'e2e-folder-A');
    folderAId = afterA.folders.find((folder) => folder.name === 'e2e-folder-A')?.id ?? null;
    expect(folderAId).not.toBeNull();

    const afterB = await createFolderViaUi(page, gid, 'e2e-folder-B');
    folderBId = afterB.folders.find((folder) => folder.name === 'e2e-folder-B')?.id ?? null;
    expect(folderBId).not.toBeNull();

    // Открываем e2e-folder-A и создаём внутри две подпапки
    await page.getByText('e2e-folder-A', { exact: true }).last().click();
    await expect(page).toHaveURL(new RegExp(`/file-groups/${gid}\\?folder=${folderAId}`));

    const afterSub1 = await createFolderViaUi(page, gid, 'e2e-sub-1');
    sub1Id = afterSub1.folders.find((folder) => folder.name === 'e2e-sub-1')?.id ?? null;
    expect(sub1Id).not.toBeNull();

    await createFolderViaUi(page, gid, 'e2e-sub-conflict');

    // Регрессия: находясь в подпапке e2e-folder-A (где есть e2e-sub-conflict),
    // переименовываем КОРНЕВУЮ папку e2e-folder-B через сайдбар в e2e-sub-conflict — конфликта быть не должно.
    const sidebarFolderB = page.locator('aside').getByRole('button', { name: 'e2e-folder-B', exact: true });
    await expect(sidebarFolderB).toBeVisible();
    await sidebarFolderB.click({ button: 'right' });
    await page.getByRole('menuitem', { name: 'Переименовать', exact: true }).click();

    const renameRootPromise = page.waitForResponse(
      (res) =>
        res.url().endsWith(`/spa/api/file-groups/${gid}/folders/${folderBId}`) &&
        res.request().method() === 'PATCH',
    );
    await fillPromptAndSubmit(page, 'e2e-sub-conflict', 'Сохранить');
    expect((await renameRootPromise).ok()).toBeTruthy();
    await expect(
      page.locator('aside').getByRole('button', { name: 'e2e-sub-conflict', exact: true }).first(),
    ).toBeVisible();

    // Переход вглубь + Назад / Вперёд / На уровень выше
    await page.getByText('e2e-sub-1', { exact: true }).last().click();
    await expect(page).toHaveURL(new RegExp(`/file-groups/${gid}\\?folder=${sub1Id}`));

    await page.getByRole('button', { name: 'Назад', exact: true }).click();
    await expect(page).toHaveURL(new RegExp(`/file-groups/${gid}\\?folder=${folderAId}`));

    await page.getByRole('button', { name: 'Вперёд', exact: true }).click();
    await expect(page).toHaveURL(new RegExp(`/file-groups/${gid}\\?folder=${sub1Id}`));

    await page.getByRole('button', { name: 'На уровень выше', exact: true }).click();
    await expect(page).toHaveURL(new RegExp(`/file-groups/${gid}\\?folder=${folderAId}`));

    await page.getByRole('button', { name: 'Корень каталога', exact: true }).click();
    await expect(page).toHaveURL(new RegExp(`/file-groups/${gid}$`));
  });

  test('FG4. Файлы: загрузка, предпросмотр картинки, переименование, скачивание и создание схемы (.excalidraw)', async ({
    page,
  }) => {
    expect(mainGroupId).not.toBeNull();
    const gid = mainGroupId!;

    await openCatalogPage(page, ownerTokens, `/file-groups/${gid}`);
    await expect(page.getByRole('heading', { name: mainNameRenamed, level: 1 })).toBeVisible();

    const fileInput = page.locator('input[type="file"]');

    // Загрузка двух файлов (txt + png)
    const uploadResponses: Promise<unknown>[] = [
      page.waitForResponse(
        (res) =>
          res.url().endsWith(`/spa/api/file-groups/${gid}/files`) &&
          res.request().method() === 'POST',
      ),
      page.waitForResponse(
        (res) =>
          res.url().endsWith(`/spa/api/file-groups/${gid}/files`) &&
          res.request().method() === 'POST',
      ),
    ];
    await fileInput.setInputFiles([
      {
        name: 'e2e-note.txt',
        mimeType: 'text/plain',
        buffer: Buffer.from('hello file groups e2e', 'utf8'),
      },
      {
        name: 'e2e-pic.png',
        mimeType: 'image/png',
        buffer: ONE_PIXEL_PNG,
      },
    ]);
    await Promise.all(uploadResponses);

    await expect(page.getByText('e2e-note.txt', { exact: true })).toBeVisible();
    await expect(page.getByText('e2e-pic.png', { exact: true })).toBeVisible();

    // Предпросмотр изображения
    await page.getByText('e2e-pic.png', { exact: true }).click();
    const previewDialog = page.locator('[data-slot="modal-dialog"]');
    await expect(previewDialog).toBeVisible();
    await expect(previewDialog).toContainText('e2e-pic.png');
    await page.keyboard.press('Escape');
    await expect(previewDialog).toBeHidden();

    // Переименование файла через меню файла
    await page.getByRole('button', { name: 'Действия с файлом «e2e-note.txt»' }).click();
    await page.getByRole('menuitem', { name: 'Переименовать', exact: true }).click();
    const renameFilePromise = page.waitForResponse(
      (res) =>
        res.url().includes(`/spa/api/file-groups/${gid}/files/`) &&
        res.request().method() === 'PATCH',
    );
    await fillPromptAndSubmit(page, 'e2e-note-renamed.txt', 'Сохранить');
    expect((await renameFilePromise).ok()).toBeTruthy();
    await expect(page.getByText('e2e-note-renamed.txt', { exact: true })).toBeVisible();

    // Скачивание файла
    const downloadPromise = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Скачать: e2e-note-renamed.txt' }).click();
    const download = await downloadPromise;
    expect(download.suggestedFilename()).toBe('e2e-note-renamed.txt');

    // Создание схемы .excalidraw и возврат в каталог
    await page.getByRole('button', { name: 'Создать элемент' }).click();
    await page.getByRole('menuitem', { name: 'Схема (.excalidraw)' }).click();
    const createFilePromise = page.waitForResponse(
      (res) =>
        res.url().endsWith(`/spa/api/file-groups/${gid}/files/create`) &&
        res.request().method() === 'POST',
    );
    await fillPromptAndSubmit(page, 'e2e-scheme', 'Создать');
    const createFileRes = await createFilePromise;
    expect(createFileRes.ok()).toBeTruthy();
    const created = (await createFileRes.json()) as { createdFileId: number };
    diagramFileId = created.createdFileId;

    await expect(page).toHaveURL(new RegExp(`/file-groups/${gid}/files/${diagramFileId}/edit`));
    await expect(page.getByText('e2e-scheme.excalidraw')).toBeVisible();
    await page.getByRole('button', { name: 'Закрыть', exact: true }).click();
    await expect(page).toHaveURL(new RegExp(`/file-groups/${gid}$`));
    await expect(page.getByText('e2e-scheme.excalidraw', { exact: true })).toBeVisible();
  });

  test('FG5. Виды отображения, табличный мультивыбор по клику строки и глобальный поиск', async ({
    page,
  }) => {
    expect(mainGroupId).not.toBeNull();
    const gid = mainGroupId!;

    await openCatalogPage(page, ownerTokens, `/file-groups/${gid}`);
    await expect(page.getByText('e2e-note-renamed.txt', { exact: true })).toBeVisible();

    // Переключаем вид на «Таблица»
    await pickBrowserView(page, 'Таблица');
    const table = page.locator('table');
    await expect(table).toBeVisible();

    // Регрессия: клик по строке <tr> в режиме мультивыбора не должен сбрасывать выделение
    await page.getByRole('button', { name: 'Выбрать несколько' }).click();
    await table.locator('tbody tr', { hasText: 'e2e-note-renamed.txt' }).getByText('e2e-note-renamed.txt').click();
    await expect(page.getByText('Выбрано: 1')).toBeVisible();

    await table.locator('tbody tr', { hasText: 'e2e-pic.png' }).getByText('e2e-pic.png').click();
    await expect(page.getByText('Выбрано: 2')).toBeVisible();

    await page.getByRole('button', { name: 'Снять выделение' }).click();
    await expect(page.getByText('Выбрано:')).toHaveCount(0);

    // Проверяем остальные виды и возвращаем «Список»
    await pickBrowserView(page, 'Средние значки');
    await expect(page.getByText('e2e-note-renamed.txt', { exact: true })).toBeVisible();
    await pickBrowserView(page, 'Крупные значки');
    await expect(page.getByText('e2e-note-renamed.txt', { exact: true })).toBeVisible();
    await pickBrowserView(page, 'Список');

    // Поиск по всему каталогу (находит вложенную подпапку e2e-sub-1 из корня)
    const searchInput = page.getByPlaceholder('Поиск файлов…');
    await searchInput.fill('e2e-sub-1');
    await expect(page.getByText(/Найдено: 1/)).toBeVisible();
    await expect(
      page.locator('[data-slot="item-card"]', { hasText: 'e2e-sub-1' }).getByText('e2e-folder-A'),
    ).toBeVisible();

    await searchInput.fill('');
    await expect(page.getByText('e2e-note-renamed.txt', { exact: true })).toBeVisible();
  });

  test('FG6. Копирование/перенос в FileGroupMoveDialog (новая папка + no-op защита) и DnD на папку без потери клика', async ({
    page,
  }) => {
    expect(mainGroupId).not.toBeNull();
    expect(targetGroupId).not.toBeNull();
    const gid = mainGroupId!;
    const tgid = targetGroupId!;

    await openCatalogPage(page, ownerTokens, `/file-groups/${gid}`);
    await expect(page.getByText('e2e-folder-A', { exact: true }).last()).toBeVisible();

    // Регрессия: при «Переместить в…» для корневой папки кнопка корня и сама папка/потомки должны быть disabled
    await page.getByRole('button', { name: 'Действия с папкой «e2e-folder-A»' }).click();
    await page.getByRole('menuitem', { name: 'Переместить в…', exact: true }).click();
    const moveDialog = page.locator('[data-slot="modal-dialog"]');
    await expect(moveDialog).toBeVisible();
    await expect(moveDialog.getByRole('button', { name: `${mainNameRenamed} (корень)` })).toBeDisabled();
    await expect(moveDialog.getByRole('button', { name: 'e2e-folder-A', exact: true })).toBeDisabled();
    await expect(moveDialog.getByRole('button', { name: 'e2e-sub-1', exact: true })).toBeDisabled();
    await expect(moveDialog.getByRole('button', { name: 'Переместить сюда' })).toBeDisabled();
    await moveDialog.getByRole('button', { name: 'Отмена', exact: true }).click();
    await expect(moveDialog).toBeHidden();

    // Копируем e2e-note-renamed.txt в целевой каталог, создав новую папку прямо из диалога
    await page.getByRole('button', { name: 'Действия с файлом «e2e-note-renamed.txt»' }).click();
    await page.getByRole('menuitem', { name: 'Копировать в…', exact: true }).click();
    const copyDialog = page.locator('[data-slot="modal-dialog"]');
    await expect(copyDialog).toBeVisible();

    await copyDialog.locator('[data-slot="select-trigger"]').click();
    await page.getByRole('option', { name: targetName, exact: true }).click();

    await copyDialog.getByRole('button', { name: 'Новая папка' }).click();
    const targetFolderPromise = page.waitForResponse(
      (res) =>
        res.url().endsWith(`/spa/api/file-groups/${tgid}/folders`) &&
        res.request().method() === 'POST',
    );
    await fillPromptAndSubmit(page, 'e2e-move-dest', 'Создать');
    expect((await targetFolderPromise).ok()).toBeTruthy();

    await expect(copyDialog.getByRole('button', { name: 'e2e-move-dest', exact: true })).toBeVisible();

    const transferPromise = page.waitForResponse(
      (res) =>
        res.url().endsWith(`/spa/api/file-groups/${gid}/transfer`) &&
        res.request().method() === 'POST',
    );
    await copyDialog.getByRole('button', { name: 'Копировать сюда' }).click();
    expect((await transferPromise).ok()).toBeTruthy();

    // Проверяем, что новая папка и скопированный файл сразу видны в целевом каталоге через Redux
    await page.locator('aside').getByText(targetName, { exact: true }).click();
    await expect(page).toHaveURL(new RegExp(`/file-groups/${tgid}$`));
    await expect(page.getByText('e2e-move-dest', { exact: true }).last()).toBeVisible();
    await page.getByText('e2e-move-dest', { exact: true }).last().click();
    await expect(page.getByText('e2e-note-renamed.txt', { exact: true })).toBeVisible();

    // Возвращаемся в основной каталог и проверяем DnD файла на папку + немедленный клик по папке
    await page.locator('aside').getByText(mainNameRenamed, { exact: true }).click();
    await expect(page).toHaveURL(new RegExp(`/file-groups/${gid}$`));

    const fileCard = page.locator('[data-slot="item-card"]', { hasText: 'e2e-pic.png' });
    const folderItem = page
      .locator('li', {
        has: page.locator('[data-slot="item-card"]', { hasText: 'e2e-folder-A' }),
      })
      .first();
    const dndMovePromise = page.waitForResponse(
      (res) =>
        res.url().endsWith(`/spa/api/file-groups/${gid}/transfer`) &&
        res.request().method() === 'POST',
    );
    await dispatchHtml5DragAndDrop(page, fileCard, folderItem);
    expect((await dndMovePromise).ok()).toBeTruthy();

    // Регрессия: первый же клик по папке после DnD должен открыть её (не проглотиться)
    await folderItem.click();
    await expect(page).toHaveURL(new RegExp(`/file-groups/${gid}\\?folder=${folderAId}`));
    await expect(page.getByText('e2e-pic.png', { exact: true })).toBeVisible();
  });

  test('FG7. Массовое удаление родителя и потомка из поиска (без 404) и откат ?folder= при удалении предка', async ({
    page,
  }) => {
    expect(mainGroupId).not.toBeNull();
    expect(folderAId).not.toBeNull();
    expect(sub1Id).not.toBeNull();
    const gid = mainGroupId!;

    await openCatalogPage(page, ownerTokens, `/file-groups/${gid}`);
    await expect(page.getByRole('heading', { name: mainNameRenamed, level: 1 })).toBeVisible();

    // Создаём временное дерево для проверки каскадного массового удаления из поиска
    const treeParentRes = await createFolderViaUi(page, gid, 'e2e-bulk-parent');
    const bulkParentId = treeParentRes.folders.find((f) => f.name === 'e2e-bulk-parent')?.id;
    expect(bulkParentId).toBeTruthy();
    await page.getByText('e2e-bulk-parent', { exact: true }).last().click();
    await expect(page).toHaveURL(new RegExp(`/file-groups/${gid}\\?folder=${bulkParentId}`));
    await createFolderViaUi(page, gid, 'e2e-bulk-child');
    await page.getByRole('button', { name: 'Корень каталога', exact: true }).click();
    await expect(page).toHaveURL(new RegExp(`/file-groups/${gid}$`));

    // Ищем оба элемента по префиксу e2e-bulk- и выделяем оба
    const failedDeletes: number[] = [];
    const onResponse = (res: { url: () => string; request: () => { method: () => string }; status: () => number }) => {
      if (res.url().includes(`/spa/api/file-groups/${gid}/`) && res.request().method() === 'DELETE' && res.status() >= 400) {
        failedDeletes.push(res.status());
      }
    };
    page.on('response', onResponse);

    await page.getByPlaceholder('Поиск файлов…').fill('e2e-bulk-');
    await expect(page.getByText(/Найдено: 2/)).toBeVisible();

    await page.getByRole('button', { name: 'Выбрать несколько' }).click();
    await page.locator('[data-slot="item-card"]').getByText('e2e-bulk-parent', { exact: true }).click();
    await page.locator('[data-slot="item-card"]').getByText('e2e-bulk-child', { exact: true }).click();
    await expect(page.getByText('Выбрано: 2')).toBeVisible();

    const deleteBulkPromise = page.waitForResponse(
      (res) =>
        res.url().endsWith(`/spa/api/file-groups/${gid}/folders/${bulkParentId}`) &&
        res.request().method() === 'DELETE',
    );
    await page.getByRole('button', { name: 'Удалить', exact: true }).click();
    await confirmDangerDialog(page, 'Удалить');
    expect((await deleteBulkPromise).ok()).toBeTruthy();

    page.off('response', onResponse);
    expect(failedDeletes).toEqual([]);

    await page.getByPlaceholder('Поиск файлов…').fill('');

    // Открываем вложенную e2e-sub-1 и удаляем её родителя e2e-folder-A через контекстное меню сайдбара
    await page.goto(`/file-groups/${gid}?folder=${sub1Id}`);
    await expect(page).toHaveURL(new RegExp(`/file-groups/${gid}\\?folder=${sub1Id}`));

    const sidebarFolderA = page.locator('aside').getByRole('button', { name: 'e2e-folder-A', exact: true });
    await expect(sidebarFolderA).toBeVisible();
    await sidebarFolderA.click({ button: 'right' });
    await page.getByRole('menuitem', { name: 'Удалить папку', exact: true }).click();

    const deleteParentPromise = page.waitForResponse(
      (res) =>
        res.url().endsWith(`/spa/api/file-groups/${gid}/folders/${folderAId}`) &&
        res.request().method() === 'DELETE',
    );
    await confirmDangerDialog(page, 'Удалить');
    expect((await deleteParentPromise).ok()).toBeTruthy();

    // URL должен откатиться в корень без ?folder=
    await expect(page).toHaveURL(new RegExp(`/file-groups/${gid}$`));
    await expect(page.locator('aside').getByRole('button', { name: 'e2e-folder-A', exact: true })).toHaveCount(0);
  });

  test('FG8. Участники: приглашение, право загрузки и права записи на файл', async ({ page }) => {
    test.skip(!memberTokens || !memberMe, 'Второй пользователь не задан в .env.tests');
    expect(mainGroupId).not.toBeNull();
    const gid = mainGroupId!;

    await openCatalogPage(page, ownerTokens, `/file-groups/${gid}`);
    await expect(page.getByRole('heading', { name: mainNameRenamed, level: 1 })).toBeVisible();

    // Приглашаем второго пользователя через UI
    await page.getByRole('button', { name: /^Участники:/ }).click();
    const membersDialog = page.locator('[data-slot="modal-dialog"]');
    await expect(membersDialog).toBeVisible();

    const searchQuery = memberMe!.lastname?.trim() || memberMe!.login;
    await membersDialog.getByPlaceholder('Фамилия, имя или логин').fill(searchQuery);

    const addMemberPromise = page.waitForResponse(
      (res) =>
        res.url().endsWith(`/spa/api/file-groups/${gid}/members`) &&
        res.request().method() === 'POST',
    );
    const candidateBtn = membersDialog
      .locator('ul button')
      .filter({ hasText: memberMe!.lastname || memberMe!.login })
      .first();
    await expect(candidateBtn).toBeVisible();
    await candidateBtn.click();
    expect((await addMemberPromise).ok()).toBeTruthy();

    // Включаем «Может загружать» первому участнику
    const uploadTogglePromise = page.waitForResponse(
      (res) =>
        res.url().endsWith(`/spa/api/file-groups/${gid}/members/${memberMe!.id}`) &&
        res.request().method() === 'PATCH',
    );
    await membersDialog.getByText('Может загружать').first().click();
    expect((await uploadTogglePromise).ok()).toBeTruthy();

    // Если задан второй участник — тоже добавляем (для проверки прав записи после выхода первого участника)
    if (member2Me) {
      const searchQuery2 = member2Me.lastname?.trim() || member2Me.login;
      await membersDialog.getByPlaceholder('Фамилия, имя или логин').fill(searchQuery2);
      const addMember2Promise = page.waitForResponse(
        (res) =>
          res.url().endsWith(`/spa/api/file-groups/${gid}/members`) &&
          res.request().method() === 'POST',
      );
      const candidate2Btn = membersDialog
        .locator('ul button')
        .filter({ hasText: member2Me.lastname || member2Me.login })
        .first();
      await expect(candidate2Btn).toBeVisible();
      await candidate2Btn.click();
      expect((await addMember2Promise).ok()).toBeTruthy();
    }

    await membersDialog.getByRole('button', { name: 'Готово', exact: true }).click();
    await expect(membersDialog).toBeHidden();

    // Настраиваем права записи на e2e-scheme.excalidraw
    if (diagramFileId != null) {
      await page.getByRole('button', { name: 'Действия с файлом «e2e-scheme.excalidraw»' }).click();
      await page.getByRole('menuitem', { name: 'Права записи', exact: true }).click();
      const writersDialog = page.locator('[data-slot="modal-dialog"]');
      await expect(writersDialog).toBeVisible();
      await writersDialog.locator('ul li [data-slot="checkbox-control"]').first().click();
      const writersSavePromise = page.waitForResponse(
        (res) =>
          res.url().endsWith(`/spa/api/file-groups/${gid}/files/${diagramFileId}/writers`) &&
          res.request().method() === 'PUT',
      );
      await writersDialog.getByRole('button', { name: 'Сохранить', exact: true }).click();
      expect((await writersSavePromise).ok()).toBeTruthy();
      await expect(writersDialog).toBeHidden();
    }
  });

  test('FG9. Доступ приглашённого участника (1280px шапка) и выход из каталога', async ({ page }) => {
    test.skip(!memberTokens || !memberMe, 'Второй пользователь не задан в .env.tests');
    expect(mainGroupId).not.toBeNull();
    const gid = mainGroupId!;

    // Проверяем вёрстку шапки с чипом «Доступ по приглашению» и кнопками загрузки на 1280px
    await page.setViewportSize({ width: 1280, height: 720 });
    await openCatalogPage(page, memberTokens!, `/file-groups/${gid}`);
    await expect(page.getByRole('heading', { name: mainNameRenamed, level: 1 })).toBeVisible();
    await expect(page.getByText('Доступ по приглашению')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Загрузить файл' })).toBeVisible();

    // Участник создаёт свою схему (чтобы в FG10 проверить «Права записи» после его выхода из каталога)
    if (member2Me) {
      await page.getByRole('button', { name: 'Создать элемент' }).click();
      await page.getByRole('menuitem', { name: 'Схема (.excalidraw)' }).click();
      const createMemberFilePromise = page.waitForResponse(
        (res) =>
          res.url().endsWith(`/spa/api/file-groups/${gid}/files/create`) &&
          res.request().method() === 'POST',
      );
      await fillPromptAndSubmit(page, 'e2e-member-scheme', 'Создать');
      const createdRes = await createMemberFilePromise;
      expect(createdRes.ok()).toBeTruthy();
      const createdBody = (await createdRes.json()) as { createdFileId: number };
      memberFileId = createdBody.createdFileId;

      await expect(page).toHaveURL(new RegExp(`/file-groups/${gid}/files/${memberFileId}/edit`));
      await page.getByRole('button', { name: 'Закрыть', exact: true }).click();
      await expect(page).toHaveURL(new RegExp(`/file-groups/${gid}$`));
    }

    await page.getByRole('button', { name: 'Действия с каталогом', exact: true }).click();
    await page.getByRole('menuitem', { name: 'Покинуть каталог', exact: true }).click();
    const leavePromise = page.waitForResponse(
      (res) =>
        res.url().endsWith(`/spa/api/file-groups/${gid}/members/${memberMe!.id}`) &&
        res.request().method() === 'DELETE',
    );
    await confirmDangerDialog(page, 'Покинуть');
    expect((await leavePromise).ok()).toBeTruthy();
    await expect(page).toHaveURL(/\/file-groups$/);
  });

  test('FG10. Удаление тестовых каталогов через UI (шапка и сайдбар)', async ({ page }) => {
    expect(mainGroupId).not.toBeNull();
    expect(targetGroupId).not.toBeNull();
    const gid = mainGroupId!;
    const tgid = targetGroupId!;

    await openCatalogPage(page, ownerTokens, `/file-groups/${gid}`);
    await expect(page.getByRole('heading', { name: mainNameRenamed, level: 1 })).toBeVisible();

    // Регрессия: автор файла e2e-member-scheme.excalidraw уже вышел из каталога,
    // сохранение прав записи для оставшегося участника 2 не должно падать в HTTP 400.
    if (memberFileId != null && member2Me) {
      await page.getByRole('button', { name: 'Действия с файлом «e2e-member-scheme.excalidraw»' }).click();
      await page.getByRole('menuitem', { name: 'Права записи', exact: true }).click();
      const writersDialog = page.locator('[data-slot="modal-dialog"]');
      await expect(writersDialog).toBeVisible();
      await writersDialog.locator('ul li [data-slot="checkbox-control"]').first().click();
      const writersSavePromise = page.waitForResponse(
        (res) =>
          res.url().endsWith(`/spa/api/file-groups/${gid}/files/${memberFileId}/writers`) &&
          res.request().method() === 'PUT',
      );
      await writersDialog.getByRole('button', { name: 'Сохранить', exact: true }).click();
      expect((await writersSavePromise).status()).toBe(200);
      await expect(writersDialog).toBeHidden();
    }

    // Удаляем основной каталог через UI
    await page.getByRole('button', { name: 'Действия с каталогом', exact: true }).click();
    await page.getByRole('menuitem', { name: 'Удалить каталог', exact: true }).click();
    const deleteMainPromise = page.waitForResponse(
      (res) =>
        res.url().endsWith(`/spa/api/file-groups/${gid}`) &&
        res.request().method() === 'DELETE',
    );
    await confirmDangerDialog(page, 'Удалить каталог');
    expect((await deleteMainPromise).ok()).toBeTruthy();
    mainDeleted = true;

    await expect(page).toHaveURL(/\/file-groups$/);
    await expect(page.locator('aside').getByText(mainNameRenamed)).toHaveCount(0);

    // Удаляем второй тестовый каталог через меню в сайдбаре
    const targetMenuBtn = page.getByRole('button', { name: `Действия с каталогом «${targetName}»` });
    await targetMenuBtn.hover();
    await targetMenuBtn.click();
    await page.getByRole('menuitem', { name: 'Удалить каталог', exact: true }).click();
    const deleteTargetPromise = page.waitForResponse(
      (res) =>
        res.url().endsWith(`/spa/api/file-groups/${tgid}`) &&
        res.request().method() === 'DELETE',
    );
    await confirmDangerDialog(page, 'Удалить каталог');
    expect((await deleteTargetPromise).ok()).toBeTruthy();
    targetDeleted = true;

    await expect(page.locator('aside').getByText(targetName)).toHaveCount(0);
  });
});
