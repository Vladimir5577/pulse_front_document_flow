import { expect, test } from '@playwright/test';

import {
  applyAuthTokens,
  authHeaders,
  loadEnvTests,
  loginViaApi,
  type AuthTokens,
} from '../helpers';

function loadKanbanCredentialCandidates(): Array<{ login: string; password: string }> {
  const env = loadEnvTests();
  const candidates: Array<{ login: string; password: string }> = [];

  const kanbanLogin = process.env.E2E_KANBAN_LOGIN || env.E2E_KANBAN_LOGIN || '';
  const kanbanPassword = process.env.E2E_KANBAN_PASSWORD || env.E2E_KANBAN_PASSWORD || '';
  if (kanbanLogin && kanbanPassword) {
    candidates.push({ login: kanbanLogin, password: kanbanPassword });
  }

  const fallbackLogin = process.env.E2E_PURCHASE_ADMIN_LOGIN || env.E2E_PURCHASE_ADMIN_LOGIN || '';
  const fallbackPassword =
    process.env.E2E_PURCHASE_ADMIN_PASSWORD || env.E2E_PURCHASE_ADMIN_PASSWORD || '';
  if (
    fallbackLogin &&
    fallbackPassword &&
    (fallbackLogin !== kanbanLogin || fallbackPassword !== kanbanPassword)
  ) {
    candidates.push({ login: fallbackLogin, password: fallbackPassword });
  }

  if (candidates.length === 0) {
    throw new Error('Не заданы E2E_KANBAN_LOGIN / E2E_KANBAN_PASSWORD в .env.tests.');
  }
  return candidates;
}

test.describe.serial('Канбан: проекты, доски, задачи, метки, архив и DnD (K1–K16)', () => {
  const candidates = loadKanbanCredentialCandidates();
  const projectName = `e2e-${Date.now()}`;

  let creds = candidates[0];
  let tokens: AuthTokens;
  let projectId: number | null = null;
  let boardId: number | null = null;
  let cardAId: number | null = null;
  let cardBId: number | null = null;
  let projectDeleted = false;

  test.beforeAll(async ({ request }) => {
    let lastError: unknown;
    for (const candidate of candidates) {
      try {
        tokens = await loginViaApi(request, candidate.login, candidate.password);
        creds = candidate;
        return;
      } catch (err) {
        lastError = err;
      }
    }
    throw lastError;
  });

  test.afterAll(async ({ request }) => {
    if (projectId == null || projectDeleted) return;
    await request.delete(`/spa/api/kanban/projects/${projectId}`, {
      headers: authHeaders(tokens),
    });
  });

  test('K1. Логин через форму входа', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('#username')).toBeVisible();
    await page.locator('#username').fill(creds.login);
    await page.locator('#password').fill(creds.password);
    await page.getByRole('button', { name: 'Войти' }).click();

    await expect(page.getByRole('button', { name: 'Создать новый проект' })).toBeVisible();
  });

  test('K2. Создание тестового проекта e2e-* через UI', async ({ page }) => {
    await applyAuthTokens(page, tokens);
    await page.goto('/');

    await page.getByRole('button', { name: 'Создать новый проект' }).click();
    const dialog = page.locator('[data-slot="modal-dialog"]');
    await expect(dialog).toBeVisible();
    await dialog.getByPlaceholder('Например: Проект Договоры').fill(projectName);

    const createPromise = page.waitForResponse(
      (res) => res.url().endsWith('/spa/api/kanban/projects') && res.request().method() === 'POST',
    );
    await dialog.getByRole('button', { name: 'Создать проект' }).click();
    const createRes = await createPromise;
    expect(createRes.ok()).toBeTruthy();

    const created = (await createRes.json()) as { id: number };
    projectId = created.id;
    expect(projectId).toBeGreaterThan(0);

    await expect(page).toHaveURL(new RegExp(`/projects/${projectId}(?:/|$)`));
    await expect(page.getByRole('heading', { name: projectName })).toBeVisible();
  });

  test('K3. Создание доски e2e-board-1 с дефолтными колонками', async ({ page }) => {
    expect(projectId).not.toBeNull();
    await applyAuthTokens(page, tokens);
    await page.goto(`/projects/${projectId}`);

    const addBoardBtn = page.getByRole('button', { name: 'Добавить доску' });
    await expect(addBoardBtn).toBeVisible();
    await addBoardBtn.click();

    const dialog = page.locator('[data-slot="modal-dialog"]');
    await expect(dialog).toBeVisible();
    await dialog.getByPlaceholder('Название доски').fill('e2e-board-1');

    const boardPromise = page.waitForResponse(
      (res) =>
        res.url().endsWith(`/spa/api/kanban/projects/${projectId}/boards`) &&
        res.request().method() === 'POST',
    );
    await dialog.getByRole('button', { name: 'Создать доску' }).click();
    const boardRes = await boardPromise;
    expect(boardRes.ok()).toBeTruthy();

    const board = (await boardRes.json()) as { id: number };
    boardId = board.id;

    await expect(page).toHaveURL(new RegExp(`/projects/${projectId}/board-${boardId}`));
    await expect(page.getByRole('tab', { name: 'e2e-board-1' })).toHaveCount(1);

    for (const colTitle of ['К выполнению', 'В работе', 'Сделаны', 'Проверены']) {
      await expect(
        page.locator('[data-kanban-column]').filter({ hasText: colTitle }).first(),
      ).toBeVisible();
    }
  });

  test('K4. Создание задач e2e-card-A и e2e-card-B в «К выполнению»', async ({ page }) => {
    expect(projectId).not.toBeNull();
    expect(boardId).not.toBeNull();

    await applyAuthTokens(page, tokens);
    await page.goto(`/projects/${projectId}/board-${boardId}`);

    const todoCol = page.locator('[data-kanban-column]').filter({ hasText: 'К выполнению' }).first();
    await expect(todoCol).toBeVisible();

    await todoCol.getByRole('button', { name: 'Добавить задачу' }).click();
    const titleInput = todoCol.getByPlaceholder('Название задачи');
    await expect(titleInput).toBeVisible();

    const createCard = async (title: string): Promise<number> => {
      const cardPromise = page.waitForResponse(
        (res) => res.url().endsWith('/spa/api/kanban/cards') && res.request().method() === 'POST',
      );
      await titleInput.fill(title);
      await titleInput.press('Enter');
      const res = await cardPromise;
      expect(res.ok()).toBeTruthy();
      const data = (await res.json()) as { id: number };
      return data.id;
    };

    cardAId = await createCard('e2e-card-A');
    cardBId = await createCard('e2e-card-B');
    await titleInput.press('Escape');

    await expect(todoCol.locator(`[data-kanban-card-id="${cardAId}"]`)).toContainText('e2e-card-A');
    await expect(todoCol.locator(`[data-kanban-card-id="${cardBId}"]`)).toContainText('e2e-card-B');
  });

  test('K5–K7. TaskView: вкладки, описание со ссылкой и комментарий со ссылками', async ({ page }) => {
    expect(projectId).not.toBeNull();
    expect(boardId).not.toBeNull();
    expect(cardAId).not.toBeNull();

    await applyAuthTokens(page, tokens);
    await page.goto(`/projects/${projectId}/board-${boardId}`);

    // K5: Открытие TaskView, проверка всех 5 вкладок
    await page.locator(`[data-kanban-card-id="${cardAId}"]`).getByText('e2e-card-A').click();
    const aside = page.locator('aside#kanban-card-edit');
    await expect(aside).toBeVisible();
    await expect(page).toHaveURL(new RegExp(`/projects/${projectId}/board-${boardId}/task-${cardAId}`));

    for (const tabName of ['Комментарии', 'Описание', 'Подзадачи', 'Время', 'Параметры']) {
      await expect(aside.getByRole('tab', { name: tabName })).toBeVisible();
    }

    // K6: Описание и внешняя ссылка
    await aside.getByRole('tab', { name: 'Описание' }).click();
    await aside.getByText('Нет описания').click();
    await aside.getByPlaceholder('Введите описание задачи…').fill('ссылка https://example.org');

    const descSavePromise = page.waitForResponse(
      (res) =>
        res.url().endsWith(`/spa/api/kanban/cards/${cardAId}`) &&
        res.request().method() === 'PATCH',
    );
    await aside.getByRole('button', { name: 'Сохранить' }).click();
    expect((await descSavePromise).ok()).toBeTruthy();

    const descLink = aside.locator('a[href^="https://example.org"]').first();
    await expect(descLink).toBeVisible();
    await expect(descLink).toHaveAttribute('target', '_blank');
    await expect(descLink).toHaveAttribute('rel', /noopener/);

    // K7: Комментарий со ссылками
    await aside.getByRole('tab', { name: 'Комментарии' }).click();
    await aside
      .getByPlaceholder('Написать комментарий...')
      .fill('e2e ссылки https://example.org и www.example.com');

    const commentPromise = page.waitForResponse(
      (res) =>
        res.url().endsWith(`/spa/api/kanban/cards/${cardAId}/comments`) &&
        res.request().method() === 'POST',
    );
    await aside.getByRole('button', { name: 'Отправить комментарий' }).click();
    expect((await commentPromise).ok()).toBeTruthy();

    const link1 = aside.locator('a[href^="https://example.org"]').first();
    const link2 = aside.locator('a[href^="https://www.example.com"]').first();
    await expect(link1).toBeVisible();
    await expect(link1).toHaveAttribute('target', '_blank');
    await expect(link1).toHaveAttribute('rel', /noopener/);
    await expect(link2).toBeVisible();
    await expect(link2).toHaveAttribute('target', '_blank');
    await expect(link2).toHaveAttribute('rel', /noopener/);

    // Закрытие TaskView (конец K5)
    await aside.getByRole('button', { name: 'Закрыть редактор задачи' }).click();
    await expect(aside).toBeHidden();
    await expect(page).toHaveURL(new RegExp(`/projects/${projectId}/board-${boardId}$`));
  });

  test('K8. Подзадачи: создание, статус 0/2 → 1/2, инлайн на карточке, переименование и удаление', async ({ page }) => {
    expect(projectId).not.toBeNull();
    expect(boardId).not.toBeNull();
    expect(cardAId).not.toBeNull();

    await applyAuthTokens(page, tokens);
    await page.goto(`/projects/${projectId}/board-${boardId}`);

    const cardA = page.locator(`[data-kanban-card-id="${cardAId}"]`);
    await cardA.getByText('e2e-card-A').click();
    const aside = page.locator('aside#kanban-card-edit');
    await expect(aside).toBeVisible();
    await aside.getByRole('tab', { name: 'Подзадачи' }).click();

    const subtaskInput = aside.getByPlaceholder('Новая подзадача...');
    const createSubtask = async (title: string): Promise<number> => {
      const subPromise = page.waitForResponse(
        (res) => res.url().endsWith('/spa/api/kanban/cards') && res.request().method() === 'POST',
      );
      await subtaskInput.fill(title);
      await aside.getByRole('button', { name: 'Добавить подзадачу' }).click();
      const res = await subPromise;
      expect(res.ok()).toBeTruthy();
      const data = (await res.json()) as { id: number };
      await expect(aside.getByText(title, { exact: true })).toBeVisible();
      return data.id;
    };

    const sub1Id = await createSubtask('e2e-sub-1');
    const sub2Id = await createSubtask('e2e-sub-2');
    await expect(aside.getByText('0/2')).toBeVisible();
    await expect(cardA).toContainText('0/2');

    // Переключение чекбокса e2e-sub-1: 0/2 → 1/2 в TaskView и на карточке
    const sub1Row = aside.locator('.group\\/subtask-row').filter({ hasText: 'e2e-sub-1' });
    const completeSubPromise = page.waitForResponse(
      (res) =>
        res.url().endsWith(`/spa/api/kanban/cards/${sub1Id}/complete`) &&
        res.request().method() === 'PATCH',
    );
    await sub1Row.locator('[data-slot="checkbox-control"]').click();
    expect((await completeSubPromise).ok()).toBeTruthy();
    await expect(sub1Row.getByRole('checkbox')).toBeChecked();
    await expect(aside.getByText('1/2')).toBeVisible();
    await expect(cardA).toContainText('1/2');

    // Проверка инлайн-подзадач на карточке A
    await aside.getByRole('button', { name: 'Закрыть редактор задачи' }).click();
    await expect(aside).toBeHidden();

    await cardA.getByRole('button', { name: 'Показать подзадачи' }).click();
    const inlineSubtasks = cardA.locator('[data-kanban-card-subtasks]');
    await expect(inlineSubtasks).toBeVisible();
    await expect(inlineSubtasks).toContainText('e2e-sub-1');
    await expect(inlineSubtasks).toContainText('e2e-sub-2');
    await expect(
      inlineSubtasks.locator('.group\\/subtask-row').filter({ hasText: 'e2e-sub-1' }).getByRole('checkbox'),
    ).toBeChecked();
    await expect(
      inlineSubtasks.locator('.group\\/subtask-row').filter({ hasText: 'e2e-sub-2' }).getByRole('checkbox'),
    ).not.toBeChecked();
    await cardA.getByRole('button', { name: 'Свернуть подзадачи' }).click();
    await expect(inlineSubtasks).toBeHidden();

    // Переименование и удаление подзадачи e2e-sub-2
    await cardA.getByText('e2e-card-A').click();
    await expect(aside).toBeVisible();
    await aside.getByRole('tab', { name: 'Подзадачи' }).click();

    const sub2Row = aside.locator('.group\\/subtask-row').filter({ hasText: 'e2e-sub-2' });
    await sub2Row.getByText('e2e-sub-2', { exact: true }).click();
    const editSubInput = aside.getByRole('textbox', { name: 'Текст подзадачи' });
    await expect(editSubInput).toBeVisible();
    await editSubInput.fill('e2e-sub-2-edited');

    const renameSubPromise = page.waitForResponse(
      (res) =>
        res.url().endsWith(`/spa/api/kanban/cards/${sub2Id}`) &&
        res.request().method() === 'PATCH',
    );
    await aside.getByRole('button', { name: 'Сохранить' }).click();
    expect((await renameSubPromise).ok()).toBeTruthy();
    await expect(aside.getByText('e2e-sub-2-edited', { exact: true })).toBeVisible();

    const sub2EditedRow = aside
      .locator('.group\\/subtask-row')
      .filter({ hasText: 'e2e-sub-2-edited' });
    await sub2EditedRow.getByRole('button', { name: 'Удалить подзадачу' }).click();
    const deleteSubDialog = page.locator('[data-slot="modal-dialog"]');
    await expect(deleteSubDialog).toBeVisible();
    await expect(deleteSubDialog).toContainText('Удалить подзадачу?');

    const deleteSubPromise = page.waitForResponse(
      (res) =>
        res.url().endsWith(`/spa/api/kanban/cards/${sub2Id}`) &&
        res.request().method() === 'DELETE',
    );
    await deleteSubDialog.getByRole('button', { name: 'Удалить' }).click();
    expect((await deleteSubPromise).ok()).toBeTruthy();
    await expect(deleteSubDialog).toBeHidden();

    await expect(aside.getByText('e2e-sub-2-edited')).toHaveCount(0);
    await expect(aside.getByText('1/1')).toBeVisible();
    await expect(cardA).toContainText('1/1');

    await aside.getByRole('button', { name: 'Закрыть редактор задачи' }).click();
    await expect(aside).toBeHidden();
  });

  test('K9. Поиск задач и фильтр «Мои задачи»', async ({ page }) => {
    expect(projectId).not.toBeNull();
    expect(boardId).not.toBeNull();

    await applyAuthTokens(page, tokens);
    await page.goto(`/projects/${projectId}/board-${boardId}`);

    await page.getByRole('button', { name: 'Поиск задач' }).click();
    const searchDialog = page.getByRole('dialog', { name: 'Поиск задач' });
    await expect(searchDialog).toBeVisible();
    await expect(page.getByRole('dialog', { name: 'Search commands' })).toHaveCount(0);

    await searchDialog.getByPlaceholder('Поиск задач по названию…').fill('e2e-card-A');
    await expect(searchDialog.getByText('e2e-card-A')).toBeVisible();
    // Первый Escape очищает SearchField, второй закрывает палитру Command
    await page.keyboard.press('Escape');
    if (await searchDialog.isVisible()) {
      await page.keyboard.press('Escape');
    }
    await expect(searchDialog).toBeHidden();

    // Фильтр «Мои задачи» (у HeroUI Checkbox input скрыт под label/control — кликаем по подписи)
    const myTasksCheckbox = page.getByRole('checkbox', { name: 'Мои задачи' });
    const myTasksLabel = page.getByText('Мои задачи', { exact: true });
    await expect(myTasksLabel).toBeVisible();
    await expect(page.locator('[data-kanban-card-id]')).toHaveCount(2);

    await myTasksLabel.click();
    await expect(myTasksCheckbox).toBeChecked();
    await expect(page.locator('[data-kanban-card-id]')).toHaveCount(0);

    await myTasksLabel.click();
    await expect(myTasksCheckbox).not.toBeChecked();
    await expect(page.locator('[data-kanban-card-id]')).toHaveCount(2);
  });

  test('K10. Параметры задачи: приоритет, метки (создание/привязка/снятие) и просроченный срок', async ({ page }) => {
    expect(projectId).not.toBeNull();
    expect(boardId).not.toBeNull();
    expect(cardAId).not.toBeNull();

    await applyAuthTokens(page, tokens);
    await page.goto(`/projects/${projectId}/board-${boardId}`);

    const cardA = page.locator(`[data-kanban-card-id="${cardAId}"]`);
    await cardA.getByText('e2e-card-A').click();
    const aside = page.locator('aside#kanban-card-edit');
    await expect(aside).toBeVisible();
    await aside.getByRole('tab', { name: 'Параметры' }).click();

    // Приоритет: «Высокий» → проверка в Параметрах и чипа на карточке
    const priorityTrigger = aside.locator('button[aria-label="Приоритет"]');
    await expect(priorityTrigger).toContainText('Не задан');
    await priorityTrigger.click();
    const priorityPopover = page
      .locator('[data-slot="popover-dialog"]')
      .filter({ has: page.getByRole('button', { name: 'Высокий', exact: true }) });
    await expect(priorityPopover).toBeVisible();

    const priorityPromise = page.waitForResponse(
      (res) =>
        res.url().endsWith(`/spa/api/kanban/cards/${cardAId}`) &&
        res.request().method() === 'PATCH',
    );
    await priorityPopover.getByRole('button', { name: 'Высокий', exact: true }).click();
    expect((await priorityPromise).ok()).toBeTruthy();
    await expect(priorityTrigger).toContainText('Высокий');
    await expect(cardA.locator('[data-kanban-card-priority-trigger]')).toContainText('Высокий');

    // Метки: единственная DOM-кнопка «Добавить метку», создание, привязка и снятие
    const addLabelBtn = aside.locator('button', { hasText: 'Добавить метку' });
    await expect(addLabelBtn).toHaveCount(1);
    await addLabelBtn.click();

    const labelsPopover = page
      .locator('[data-slot="popover-dialog"]')
      .filter({ has: page.getByPlaceholder('Новая метка') });
    await expect(labelsPopover).toBeVisible();

    const labelInput = labelsPopover.getByPlaceholder('Новая метка');
    await expect(labelInput).toBeEnabled();
    await labelInput.fill('e2e-label-1');

    const createLabelPromise = page.waitForResponse(
      (res) =>
        res.url().endsWith(`/spa/api/kanban/projects/${projectId}/boards/${boardId}/labels`) &&
        res.request().method() === 'POST',
    );
    await labelsPopover.getByRole('button', { name: 'Создать', exact: true }).click();
    const createLabelRes = await createLabelPromise;
    expect(createLabelRes.ok()).toBeTruthy();
    const createdLabel = (await createLabelRes.json()) as { id: number };
    expect(createdLabel.id).toBeGreaterThan(0);

    const labelToggleBtn = labelsPopover.getByRole('button', { name: 'e2e-label-1', exact: true });
    await expect(labelToggleBtn).toBeVisible();
    await expect(labelToggleBtn).toBeEnabled();

    const attachLabelPromise = page.waitForResponse(
      (res) =>
        res
          .url()
          .endsWith(
            `/spa/api/kanban/projects/${projectId}/boards/${boardId}/labels/cards/${cardAId}/${createdLabel.id}`,
          ) && res.request().method() === 'POST',
    );
    await labelToggleBtn.click();
    const attachLabelRes = await attachLabelPromise;
    expect(attachLabelRes.ok()).toBeTruthy();
    expect(((await attachLabelRes.json()) as { action: string }).action).toBe('attached');

    await expect(labelInput).toBeEnabled();
    await labelInput.focus();
    await page.keyboard.press('Escape');
    await expect(labelsPopover).toBeHidden();

    const removeLabelBtn = aside.getByRole('button', { name: 'Снять метку «e2e-label-1»' });
    await expect(removeLabelBtn).toBeVisible();
    await expect(
      cardA.locator('[data-kanban-card-labels-trigger]').filter({ hasText: 'e2e-label-1' }),
    ).toBeVisible();

    const detachLabelPromise = page.waitForResponse(
      (res) =>
        res
          .url()
          .endsWith(
            `/spa/api/kanban/projects/${projectId}/boards/${boardId}/labels/cards/${cardAId}/${createdLabel.id}`,
          ) && res.request().method() === 'POST',
    );
    await removeLabelBtn.click();
    const detachLabelRes = await detachLabelPromise;
    expect(detachLabelRes.ok()).toBeTruthy();
    expect(((await detachLabelRes.json()) as { action: string }).action).toBe('detached');
    await expect(aside.getByText('Нет меток')).toBeVisible();
    await expect(cardA.locator('[data-kanban-card-labels-trigger]')).toHaveCount(0);

    // Просроченный срок
    const dueDateInput = aside.locator('input[type="datetime-local"]');
    await expect(dueDateInput).toBeVisible();
    const dueBadge = cardA.locator('[data-kanban-card-due-date-trigger]');
    for (const value of ['2020-01-15T10:00', '', '2020-01-15T10:00']) {
      const dueSavePromise = page.waitForResponse(
        (res) =>
          res.url().endsWith(`/spa/api/kanban/cards/${cardAId}`) &&
          res.request().method() === 'PATCH' &&
          'dueDate' in res.request().postDataJSON(),
      );
      await dueDateInput.fill(value);
      await dueDateInput.blur();
      const response = await dueSavePromise;
      expect(response.ok()).toBeTruthy();
      if (value) {
        await expect(dueBadge).toBeVisible();
      } else {
        expect(response.request().postDataJSON().dueDate).toBeNull();
        await expect(dueBadge).toHaveCount(0);
      }
    }

    await aside.getByRole('button', { name: 'Закрыть редактор задачи' }).click();
    await expect(aside).toBeHidden();

    await expect(dueBadge).toBeVisible();
    await expect(dueBadge).toHaveClass(/text-danger/);
  });

  test('K11. Отметка выполнения карточки на доске и снятие в TaskView', async ({ page }) => {
    expect(projectId).not.toBeNull();
    expect(boardId).not.toBeNull();
    expect(cardAId).not.toBeNull();

    await applyAuthTokens(page, tokens);
    await page.goto(`/projects/${projectId}/board-${boardId}`);

    const cardA = page.locator(`[data-kanban-card-id="${cardAId}"]`);
    const completeBtn = cardA.locator('[data-kanban-card-complete-trigger]');
    await expect(completeBtn).toHaveAttribute('aria-label', 'Отметить выполненной');

    const completePromise = page.waitForResponse(
      (res) =>
        res.url().endsWith(`/spa/api/kanban/cards/${cardAId}/complete`) &&
        res.request().method() === 'PATCH',
    );
    await completeBtn.click();
    const completeRes = await completePromise;
    expect(completeRes.ok()).toBeTruthy();
    expect(((await completeRes.json()) as { completedAt: string | null }).completedAt).toBeTruthy();

    await expect(completeBtn).toHaveAttribute('aria-label', 'Снять отметку выполнения');
    await expect(completeBtn).toHaveClass(/text-success/);
    await expect(cardA.locator('span.line-through', { hasText: 'e2e-card-A' })).toBeVisible();
    await expect(cardA.locator('[data-kanban-card-due-date-trigger]')).toHaveClass(/text-muted/);

    // Сохранение состояния после перезагрузки и снятие отметки в TaskView
    await page.reload();
    const cardAAfterReload = page.locator(`[data-kanban-card-id="${cardAId}"]`);
    await expect(
      cardAAfterReload.locator('[data-kanban-card-complete-trigger]'),
    ).toHaveAttribute('aria-label', 'Снять отметку выполнения');

    await cardAAfterReload.getByText('e2e-card-A').click();
    const aside = page.locator('aside#kanban-card-edit');
    await expect(aside).toBeVisible();

    const uncompleteBtn = aside.getByRole('button', { name: 'Снять отметку выполнения' });
    await expect(uncompleteBtn).toBeVisible();
    const uncompletePromise = page.waitForResponse(
      (res) =>
        res.url().endsWith(`/spa/api/kanban/cards/${cardAId}/complete`) &&
        res.request().method() === 'PATCH',
    );
    await uncompleteBtn.click();
    const uncompleteRes = await uncompletePromise;
    expect(uncompleteRes.ok()).toBeTruthy();
    expect(((await uncompleteRes.json()) as { completedAt: string | null }).completedAt).toBeNull();
    await expect(aside.getByRole('button', { name: 'Отметить выполненной' })).toBeVisible();

    await aside.getByRole('button', { name: 'Закрыть редактор задачи' }).click();
    await expect(aside).toBeHidden();

    await expect(
      cardAAfterReload.locator('[data-kanban-card-complete-trigger]'),
    ).toHaveAttribute('aria-label', 'Отметить выполненной');
    await expect(cardAAfterReload.locator('span.line-through')).toHaveCount(0);
    await expect(cardAAfterReload.locator('[data-kanban-card-due-date-trigger]')).toHaveClass(
      /text-danger/,
    );
  });

  test('K12. Меню карточки: дублирование и переименование задачи', async ({ page }) => {
    expect(projectId).not.toBeNull();
    expect(boardId).not.toBeNull();
    expect(cardAId).not.toBeNull();

    await applyAuthTokens(page, tokens);
    await page.goto(`/projects/${projectId}/board-${boardId}`);

    const todoCol = page.locator('[data-kanban-column]').filter({ hasText: 'К выполнению' }).first();
    const cardA = todoCol.locator(`[data-kanban-card-id="${cardAId}"]`);
    await expect(cardA).toBeVisible();

    await cardA.getByRole('button', { name: 'Параметры задачи' }).click();
    const menuPopover = page.locator('[data-kanban-card-menu-popover]');
    await expect(menuPopover).toBeVisible();
    await expect(menuPopover.getByRole('button', { name: 'Удалить задачу' })).toHaveCount(0);

    const dupPromise = page.waitForResponse(
      (res) =>
        res.url().endsWith(`/spa/api/kanban/cards/${cardAId}/duplicate`) &&
        res.request().method() === 'POST',
    );
    await menuPopover.getByRole('button', { name: 'Дублировать задачу', exact: true }).click();
    const dupRes = await dupPromise;
    expect(dupRes.ok()).toBeTruthy();
    const dupData = (await dupRes.json()) as { id: number; title: string };
    expect(dupData.id).toBeGreaterThan(0);
    expect(dupData.id).not.toBe(cardAId);

    const dupCard = todoCol.locator(`[data-kanban-card-id="${dupData.id}"]`);
    await expect(dupCard).toBeVisible();
    await expect(dupCard).toContainText('e2e-card-A');
    await expect(dupCard.locator('[data-kanban-card-priority-trigger]')).toContainText('Высокий');

    // Переименование дубликата через меню карточки
    await dupCard.getByRole('button', { name: 'Параметры задачи' }).click();
    await expect(menuPopover).toBeVisible();
    await menuPopover.getByRole('button', { name: 'Переименовать задачу', exact: true }).click();

    const renameDialog = page.locator('[data-slot="modal-dialog"]');
    await expect(renameDialog).toBeVisible();
    await expect(renameDialog).toContainText('Переименовать задачу');
    await renameDialog.locator('input').fill('e2e-card-A-copy');

    const renamePromise = page.waitForResponse(
      (res) =>
        res.url().endsWith(`/spa/api/kanban/cards/${dupData.id}`) &&
        res.request().method() === 'PATCH',
    );
    await renameDialog.getByRole('button', { name: 'Сохранить' }).click();
    expect((await renamePromise).ok()).toBeTruthy();
    await expect(renameDialog).toBeHidden();

    await expect(dupCard).toContainText('e2e-card-A-copy');
    await expect(cardA).toContainText('e2e-card-A');
  });

  test('K13. Колонка e2e-col-extra: создание, переименование и удаление через меню колонки', async ({ page }) => {
    expect(projectId).not.toBeNull();
    expect(boardId).not.toBeNull();

    await applyAuthTokens(page, tokens);
    await page.goto(`/projects/${projectId}/board-${boardId}`);

    await page.getByRole('button', { name: 'Добавить колонку' }).click();
    const promptDialog = page.locator('[data-slot="modal-dialog"]');
    await expect(promptDialog).toBeVisible();

    const colPromise = page.waitForResponse(
      (res) =>
        res.url().endsWith(`/spa/api/kanban/projects/${projectId}/boards/${boardId}/columns`) &&
        res.request().method() === 'POST',
    );
    await promptDialog.locator('input').fill('e2e-col-extra');
    await promptDialog.getByRole('button', { name: 'Добавить' }).click();
    const colRes = await colPromise;
    expect(colRes.ok()).toBeTruthy();
    const createdCol = (await colRes.json()) as { id: number };
    expect(createdCol.id).toBeGreaterThan(0);
    await expect(promptDialog).toBeHidden();

    const extraCol = page.locator(`[data-kanban-column="${createdCol.id}"]`);
    await expect(page.locator('[data-kanban-column]')).toHaveCount(5);
    await expect(extraCol).toBeVisible();
    await expect(extraCol).toContainText('e2e-col-extra');
    await expect(page.getByPlaceholder('Название задачи')).toHaveCount(0);

    // Переименование тестовой колонки через меню колонки (ButtonIcon label="Еще")
    await extraCol.scrollIntoViewIfNeeded();
    const extraMenuBtn = extraCol.getByRole('button', { name: 'Еще' });
    await extraMenuBtn.click();
    await page.getByRole('menuitem', { name: 'Переименовать колонку' }).click();

    const renameColDialog = page.locator('[data-slot="modal-dialog"]');
    await expect(renameColDialog).toBeVisible();
    await expect(renameColDialog).toContainText('Переименовать колонку');
    await renameColDialog.locator('input').fill('e2e-col-renamed');

    const renameColPromise = page.waitForResponse(
      (res) =>
        res
          .url()
          .endsWith(
            `/spa/api/kanban/projects/${projectId}/boards/${boardId}/columns/${createdCol.id}`,
          ) && res.request().method() === 'PATCH',
    );
    await renameColDialog.getByRole('button', { name: 'Сохранить' }).click();
    expect((await renameColPromise).ok()).toBeTruthy();
    await expect(renameColDialog).toBeHidden();
    await expect(extraCol).toContainText('e2e-col-renamed');

    // Удаление тестовой колонки через меню колонки
    await expect(extraMenuBtn).toBeEnabled();
    await extraMenuBtn.click();
    await page.getByRole('menuitem', { name: 'Удалить колонку' }).click();

    const deleteColDialog = page.locator('[data-slot="modal-dialog"]');
    await expect(deleteColDialog).toBeVisible();
    await expect(deleteColDialog).toContainText('Удалить колонку?');
    await expect(deleteColDialog).toContainText('e2e-col-renamed');

    const deleteColPromise = page.waitForResponse(
      (res) =>
        res
          .url()
          .endsWith(
            `/spa/api/kanban/projects/${projectId}/boards/${boardId}/columns/${createdCol.id}`,
          ) && res.request().method() === 'DELETE',
    );
    await deleteColDialog.getByRole('button', { name: 'Удалить' }).click();
    expect((await deleteColPromise).ok()).toBeTruthy();
    await expect(deleteColDialog).toBeHidden();

    await expect(extraCol).toHaveCount(0);
    await expect(page.locator('[data-kanban-column]')).toHaveCount(4);
  });

  test('K14. DnD карточки B в «В работе» и история переходов', async ({ page }) => {
    expect(projectId).not.toBeNull();
    expect(boardId).not.toBeNull();
    expect(cardBId).not.toBeNull();

    await applyAuthTokens(page, tokens);
    await page.goto(`/projects/${projectId}/board-${boardId}`);

    const cardB = page.locator(`[data-kanban-card-id="${cardBId}"]`);
    const inProgressCol = page.locator('[data-kanban-column]').filter({ hasText: 'В работе' }).first();
    await expect(cardB).toBeVisible();
    await expect(inProgressCol).toBeVisible();
    await cardB.scrollIntoViewIfNeeded();

    const cardBox = await cardB.boundingBox();
    const targetBox = await inProgressCol.boundingBox();
    expect(cardBox).not.toBeNull();
    expect(targetBox).not.toBeNull();

    const movePromise = page.waitForResponse(
      (res) =>
        res.url().endsWith(`/spa/api/kanban/cards/${cardBId}/move`) &&
        res.request().method() === 'POST',
    );

    await page.mouse.move(cardBox!.x + cardBox!.width / 2, cardBox!.y + cardBox!.height / 2);
    await page.mouse.down();
    await page.mouse.move(targetBox!.x + targetBox!.width / 2, targetBox!.y + 120, { steps: 14 });
    await page.mouse.up();

    expect((await movePromise).ok()).toBeTruthy();
    await expect(inProgressCol.locator(`[data-kanban-card-id="${cardBId}"]`)).toBeVisible();

    // Проверка сохранения позиции после reload и истории в Параметрах
    await page.reload();
    const inProgressAfterReload = page
      .locator('[data-kanban-column]')
      .filter({ hasText: 'В работе' })
      .first();
    await expect(inProgressAfterReload.locator(`[data-kanban-card-id="${cardBId}"]`)).toBeVisible();

    await inProgressAfterReload
      .locator(`[data-kanban-card-id="${cardBId}"]`)
      .getByText('e2e-card-B')
      .click();
    const aside = page.locator('aside#kanban-card-edit');
    await expect(aside).toBeVisible();
    await aside.getByRole('tab', { name: 'Параметры' }).click();
    await aside.getByRole('button', { name: 'Посмотреть историю' }).click();
    await expect(aside).toContainText(/К выполнению\s*→\s*В работе/);
    await aside.getByRole('button', { name: 'Закрыть редактор задачи' }).click();
    await expect(aside).toBeHidden();
  });

  test('K15. Архивация карточки B, просмотр в архиве доски и восстановление', async ({ page }) => {
    expect(projectId).not.toBeNull();
    expect(boardId).not.toBeNull();
    expect(cardBId).not.toBeNull();

    await applyAuthTokens(page, tokens);
    await page.goto(`/projects/${projectId}/board-${boardId}`);

    const cardB = page.locator(`[data-kanban-card-id="${cardBId}"]`);
    await expect(cardB).toBeVisible();
    await cardB.getByRole('button', { name: 'Параметры задачи' }).click();
    const menuPopover = page.locator('[data-kanban-card-menu-popover]');
    await expect(menuPopover).toBeVisible();
    await expect(menuPopover.getByRole('button', { name: 'Удалить задачу' })).toHaveCount(0);

    const archivePromise = page.waitForResponse(
      (res) =>
        res.url().endsWith(`/spa/api/kanban/cards/${cardBId}/archive`) &&
        res.request().method() === 'PATCH',
    );
    await menuPopover.getByRole('button', { name: 'Архивировать задачу' }).click();
    const archiveRes = await archivePromise;
    expect(archiveRes.ok()).toBeTruthy();
    expect(((await archiveRes.json()) as { isArchived: boolean }).isArchived).toBe(true);
    await expect(page.locator(`[data-kanban-card-id="${cardBId}"]`)).toHaveCount(0);

    // Переход в архив доски через меню вкладки доски
    await page.getByRole('button', { name: 'Меню доски «e2e-board-1»' }).click();
    const archiveLoadPromise = page.waitForResponse(
      (res) =>
        res.url().includes(`/spa/api/kanban/projects/${projectId}/boards/${boardId}/archive`) &&
        res.request().method() === 'GET',
    );
    await page.getByRole('menuitem', { name: 'Архив доски' }).click();
    expect((await archiveLoadPromise).ok()).toBeTruthy();

    await expect(page).toHaveURL(new RegExp(`/projects/${projectId}/board-${boardId}/archive$`));
    await expect(page.getByRole('heading', { name: 'Архив доски: e2e-board-1' })).toBeVisible();
    await expect(page.getByText('Всего: 1')).toBeVisible();

    // HeroUI Table.Content имеет role="grid"
    const archiveGrid = page.getByRole('grid', { name: 'Архив задач' });
    await expect(archiveGrid).toBeVisible();
    const archivedRow = archiveGrid.getByRole('row').filter({ hasText: 'e2e-card-B' });
    await expect(archivedRow).toHaveCount(1);
    await expect(archivedRow).toContainText('В работе');

    // Восстановление карточки из архива
    await archivedRow.getByRole('button', { name: 'Восстановить задачу из архива' }).click();
    const restoreDialog = page.locator('[data-slot="modal-dialog"]');
    await expect(restoreDialog).toBeVisible();
    await expect(restoreDialog).toContainText('Восстановить задачу?');

    const restorePromise = page.waitForResponse(
      (res) =>
        res.url().endsWith(`/spa/api/kanban/cards/${cardBId}/archive`) &&
        res.request().method() === 'PATCH',
    );
    await restoreDialog.getByRole('button', { name: 'Восстановить' }).click();
    const restoreRes = await restorePromise;
    expect(restoreRes.ok()).toBeTruthy();
    expect(((await restoreRes.json()) as { isArchived: boolean }).isArchived).toBe(false);
    await expect(restoreDialog).toBeHidden();
    await expect(page.getByText('В архиве нет задач')).toBeVisible();

    // Возврат на доску и проверка возврата карточки B в «В работе»
    await page.getByText('Назад к доске').click();
    await expect(page).toHaveURL(new RegExp(`/projects/${projectId}/board-${boardId}$`));
    const inProgressCol = page.locator('[data-kanban-column]').filter({ hasText: 'В работе' }).first();
    await expect(inProgressCol.locator(`[data-kanban-card-id="${cardBId}"]`)).toContainText(
      'e2e-card-B',
    );
  });

  test('K16. Удаление тестового проекта по API и проверка сайдбара', async ({ page, request }) => {
    expect(projectId).not.toBeNull();

    const delRes = await request.delete(`/spa/api/kanban/projects/${projectId}`, {
      headers: authHeaders(tokens),
    });
    expect(delRes.ok()).toBeTruthy();
    projectDeleted = true;

    const getRes = await request.get(`/spa/api/kanban/projects/${projectId}`, {
      headers: authHeaders(tokens),
    });
    expect(getRes.status()).not.toBe(200);

    await applyAuthTokens(page, tokens);
    await page.goto('/');
    await expect(page.getByRole('button', { name: 'Создать новый проект' })).toBeVisible();
    await expect(page.getByText(projectName)).toHaveCount(0);
  });
});
