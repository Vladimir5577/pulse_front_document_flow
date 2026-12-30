import { expect, test } from '@playwright/test';

import {
  applyAuthTokens,
  authHeaders,
  cleanupTestPolygonsByIds,
  loadTestCredentials,
  loginViaApi,
  type AuthTokens,
} from './tko-helpers';

test.describe('Заполнение ТКО (/tko-fill)', () => {
  const creds = loadTestCredentials();
  const createdPolygonIds: number[] = [];
  let adminTokens: AuthTokens;
  let nonAdminTokens: AuthTokens | null = null;
  let testPolygonId = 0;
  let testPolygonName = '';

  test.beforeAll(async ({ request }) => {
    adminTokens = await loginViaApi(request, creds.adminLogin, creds.adminPassword);

    if (creds.nonAdminLogin && creds.nonAdminPassword) {
      nonAdminTokens = await loginViaApi(
        request,
        creds.nonAdminLogin,
        creds.nonAdminPassword,
      );
    }

    // Создаём изолированный активный полигон для безопасного тестирования заполнения
    testPolygonName = `e2e-tko-fill-${Date.now()}`;
    const res = await request.post('/spa/api/tko/polygons', {
      headers: authHeaders(adminTokens),
      data: {
        name: testPolygonName,
        is_active: true,
      },
    });
    expect(res.status()).toBe(201);
    const body = (await res.json()) as { data: { id: number } };
    testPolygonId = body.data.id;
    createdPolygonIds.push(testPolygonId);
  });

  test.afterAll(() => {
    cleanupTestPolygonsByIds(createdPolygonIds);
  });

  test('T1. Пункт меню «Заполнение ТКО», разделы, inline-панели, Sheet техники, вертикальный tabIndex и сохранение', async ({ page }) => {
    await applyAuthTokens(page, adminTokens);
    await page.goto('/');

    const navItem = page
      .getByRole('treegrid', { name: 'Аналитика' })
      .getByRole('gridcell', { name: 'Заполнение ТКО', exact: true });
    await expect(navItem).toBeVisible();
    await navItem.click();
    await expect(page).toHaveURL(/\/tko-fill/);

    await expect(page.getByRole('link', { name: 'Заполнение' })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Справочник техники на полигонах' })).toBeVisible();

    // Выбираем тестовый полигон в левом списке
    const polyOption = page.getByRole('option', { name: testPolygonName });
    await expect(polyOption).toBeVisible();
    await polyOption.click();
    await expect(polyOption).toHaveAttribute('aria-selected', 'true');

    // Проверяем, что единицы измерения в левой колонке не дублируются
    await expect(page.locator('tbody td').filter({ hasText: /^Мусоровозы \(м³\)$/ })).toHaveCount(1);
    await expect(page.locator('tbody td').filter({ hasText: 'Работа техники (часы) (дн.)' })).toHaveCount(0);

    // Проверяем вертикальный tabIndex для отчётной недели Пт–Чт (день 0 Пт: 1..12, день 1 Сб: 13..)
    const friGarbage = page.locator('input[aria-label^="Мусоровозы (м³) — Пт "]');
    const friWeight = page.locator('input[aria-label^="Вес ТКО мусоровозы (тонны) — Пт "]');
    const satGarbage = page.locator('input[aria-label^="Мусоровозы (м³) — Сб "]');
    await expect(friGarbage).toHaveAttribute('tabindex', '1');
    await expect(friWeight).toHaveAttribute('tabindex', '2');
    await expect(satGarbage).toHaveAttribute('tabindex', '13');

    // Проверяем клиентскую валидацию некорректного числа
    await friGarbage.fill('abc');
    await expect(friGarbage).toHaveAttribute('aria-invalid', 'true');
    await page.getByRole('button', { name: 'Сохранить' }).click();
    await expect(page.getByRole('alert').filter({ hasText: /Некорректное число/ }).first()).toBeVisible();

    // Вводим валидное число с пробелом и запятой (как в Excel/legacy)
    await friGarbage.fill('1 234,5');
    await expect(friGarbage).toHaveAttribute('aria-invalid', 'false');
    await friWeight.fill('318,25');

    // Inline-панель timed-метрики: chevron, Clock-шорткат и конструктор интервалов без модалки
    await page.getByRole('button', { name: 'Развернуть «Задымление (случаи)»' }).click();
    await expect(page.getByRole('button', { name: 'Свернуть «Задымление (случаи)»' })).toHaveAttribute(
      'aria-expanded',
      'true',
    );
    await page.locator('button[aria-label^="Конструктор интервалов «Задымление (случаи)» (Пт "]').click();
    await expect(page.getByRole('tab', { name: /Пт/ })).toHaveAttribute('aria-selected', 'true');
    await page.getByRole('textbox', { name: 'Описание', exact: true }).first().fill('Восточный склон');
    await page.getByRole('textbox', { name: 'С (ЧЧ:ММ)', exact: true }).first().fill('1015');
    await page.getByRole('textbox', { name: 'По (ЧЧ:ММ)', exact: true }).first().fill('1230');
    await expect(page.getByRole('textbox', { name: 'С (ЧЧ:ММ)', exact: true }).first()).toHaveValue('10:15');
    await expect(page.getByRole('textbox', { name: 'По (ЧЧ:ММ)', exact: true }).first()).toHaveValue('12:30');
    await page.getByRole('button', { name: 'Применить', exact: true }).click();
    await expect(page.getByRole('tab', { name: /Пт/ })).toBeHidden();

    const friSmokeInput = page.locator('input[aria-label^="Задымление (случаи) — Пт "]');
    await expect(friSmokeInput).toHaveValue('Восточный склон: 10:15–12:30');
    await expect(page.getByText('Есть несохранённые правки')).toBeVisible();

    // Переход на /tko-fill/machinery при несохранённых правках предупреждает и позволяет остаться
    await page.getByRole('link', { name: 'Справочник техники на полигонах' }).click();
    const leaveDialog = page.getByRole('dialog');
    await expect(leaveDialog).toContainText('Есть несохранённые изменения');
    await leaveDialog.getByRole('button', { name: 'Остаться' }).click();
    await expect(leaveDialog).toBeHidden();
    await expect(page).toHaveURL(/\/tko-fill(?:\?|$)/);
    await expect(friGarbage).toHaveValue('1 234,5');
    await expect(friSmokeInput).toHaveValue('Восточный склон: 10:15–12:30');
    await expect(page.getByText('Есть несохранённые правки')).toBeVisible();

    // Sheet состава техники открывается из тулбара; отдельного блока в таблице нет
    await expect(
      page.getByRole('button', { name: 'Развернуть блок «Работа техники»' }),
    ).toHaveCount(0);
    const machineryToolbarButton = page.getByRole('button', {
      name: /^Работа техники, видов техники в неделе:/,
    });
    await expect(machineryToolbarButton).toHaveAttribute('aria-haspopup', 'dialog');
    await machineryToolbarButton.click();
    await expect(page.getByText('Состав недели', { exact: true })).toBeVisible();
    await expect(page.getByPlaceholder('Найти или добавить вид техники')).toBeVisible();
    await page.getByRole('button', { name: 'Готово', exact: true }).click();
    await expect(page.getByText('Состав недели', { exact: true })).toBeHidden();

    // Чекбоксы и массовое редактирование строк полностью удалены
    await expect(page.locator('table').getByRole('checkbox')).toHaveCount(0);
    await expect(page.getByText('Отменить выделение')).toHaveCount(0);
    await expect(page.getByRole('dialog')).toHaveCount(0);

    // Чип несохранённых правок остаётся активным до сохранения
    await expect(page.getByText('Есть несохранённые правки')).toBeVisible();

    // Сохраняем через PUT /spa/api/tko/analytics
    const savePromise = page.waitForResponse(
      (res) => res.url().endsWith('/spa/api/tko/analytics') && res.request().method() === 'PUT',
    );
    await page.getByRole('button', { name: 'Сохранить' }).click();
    const saveRes = await savePromise;
    expect(saveRes.status()).toBe(200);
    await expect(page.getByText('Есть несохранённые правки')).toBeHidden();

    // Перезагружаем страницу и убеждаемся, что значения сохранились в tko_db
    await page.reload();
    await page.getByRole('option', { name: testPolygonName }).click();
    await expect(page.locator('input[aria-label^="Мусоровозы (м³) — Пт "]')).toHaveValue('1234.5');
    await expect(page.locator('input[aria-label^="Вес ТКО мусоровозы (тонны) — Пт "]')).toHaveValue('318.25');
    await expect(page.locator('input[aria-label^="Задымление (случаи) — Пт "]')).toHaveValue(
      'Восточный склон: 10:15–12:30',
    );
  });

  test('T2. Переключение недель, несохранённые правки при смене полигона, обновление и очистка показателя', async ({ page }) => {
    await applyAuthTokens(page, adminTokens);
    await page.goto('/tko-fill');

    const polyOption = page.getByRole('option', { name: testPolygonName });
    await expect(polyOption).toBeVisible();
    await polyOption.click();
    await expect(polyOption).toHaveAttribute('aria-selected', 'true');

    const friGarbage = page.locator('input[aria-label^="Мусоровозы (м³) — Пт "]');
    const friWeight = page.locator('input[aria-label^="Вес ТКО мусоровозы (тонны) — Пт "]');
    const friSmoke = page.locator('input[aria-label^="Задымление (случаи) — Пт "]');
    await expect(friGarbage).toHaveValue('1234.5');

    // Переключение недель назад и вперёд
    const periodBadge = page.locator('span').filter({ hasText: /^Период \d{2}\.\d{2} — \d{2}\.\d{2}$/ });
    await expect(periodBadge).toBeVisible();
    const initialPeriodText = (await periodBadge.textContent())!.trim();

    const prevWeekPromise = page.waitForResponse(
      (res) =>
        res.url().includes('/spa/api/tko/analytics?') &&
        res.url().includes('week=') &&
        res.request().method() === 'GET',
    );
    await page.getByRole('link', { name: 'Предыдущая неделя' }).click();
    expect((await prevWeekPromise).status()).toBe(200);
    await expect(periodBadge).not.toHaveText(initialPeriodText);
    await expect(friGarbage).toHaveValue('');

    const nextWeekPromise = page.waitForResponse(
      (res) =>
        res.url().includes('/spa/api/tko/analytics?') &&
        res.url().includes('week=') &&
        res.request().method() === 'GET',
    );
    await page.getByRole('link', { name: 'Следующая неделя' }).click();
    expect((await nextWeekPromise).status()).toBe(200);
    await expect(periodBadge).toHaveText(initialPeriodText);
    await expect(friGarbage).toHaveValue('1234.5');

    // Предупреждение о несохранённых правках при смене полигона («Остаться» и «Продолжить без сохранения»)
    const otherPolyOption = page.getByRole('option').filter({ hasNotText: testPolygonName }).first();
    await expect(otherPolyOption).toBeVisible();

    await friGarbage.fill('999');
    await expect(page.getByText('Есть несохранённые правки')).toBeVisible();

    await otherPolyOption.click();
    const unsavedDialog = page.getByRole('dialog');
    await expect(unsavedDialog).toContainText('Есть несохранённые изменения');
    await expect(unsavedDialog).toContainText('Продолжить без сохранения?');
    await unsavedDialog.getByRole('button', { name: 'Остаться' }).click();
    await expect(unsavedDialog).toBeHidden();
    await expect(polyOption).toHaveAttribute('aria-selected', 'true');
    await expect(friGarbage).toHaveValue('999');

    const switchOtherPromise = page.waitForResponse(
      (res) => res.url().includes('/spa/api/tko/analytics') && res.request().method() === 'GET',
    );
    await otherPolyOption.click();
    await expect(unsavedDialog).toBeVisible();
    await unsavedDialog.getByRole('button', { name: 'Продолжить без сохранения' }).click();
    expect((await switchOtherPromise).status()).toBe(200);
    await expect(unsavedDialog).toBeHidden();
    await expect(otherPolyOption).toHaveAttribute('aria-selected', 'true');
    await expect(page.getByText('Есть несохранённые правки')).toBeHidden();

    // Возвращаемся на тестовый полигон — несохранённая правка не применилась
    const switchBackPromise = page.waitForResponse(
      (res) =>
        res.url().includes('/spa/api/tko/analytics') &&
        res.url().includes(`polygon_id=${testPolygonId}`) &&
        res.request().method() === 'GET',
    );
    await polyOption.click();
    expect((await switchBackPromise).status()).toBe(200);
    await expect(polyOption).toHaveAttribute('aria-selected', 'true');
    await expect(friGarbage).toHaveValue('1234.5');

    // Обновляем один показатель и очищаем ранее сохранённый показатель
    await friGarbage.fill('500,5');
    await friWeight.fill('');

    const saveUpdatedPromise = page.waitForResponse(
      (res) => res.url().endsWith('/spa/api/tko/analytics') && res.request().method() === 'PUT',
    );
    await page.getByRole('button', { name: 'Сохранить' }).click();
    expect((await saveUpdatedPromise).status()).toBe(200);
    await expect(page.getByText('Есть несохранённые правки')).toBeHidden();

    // Проверяем сохранение после перезагрузки
    await page.reload();
    const reloadedOption = page.getByRole('option', { name: testPolygonName });
    await expect(reloadedOption).toBeVisible();
    const reloadSelectPromise = page.waitForResponse(
      (res) =>
        res.url().includes('/spa/api/tko/analytics') &&
        res.url().includes(`polygon_id=${testPolygonId}`) &&
        res.request().method() === 'GET',
    );
    await reloadedOption.click();
    expect((await reloadSelectPromise).status()).toBe(200);

    await expect(friGarbage).toHaveValue('500.5');
    await expect(friWeight).toHaveValue('');
    await expect(friSmoke).toHaveValue('Восточный склон: 10:15–12:30');
  });

  test('T3. Ограничения прав пользователя без ролей ТКО/Аналитик на /tko-fill (403 access_denied и скрытие в меню)', async ({ page, request }) => {
    test.skip(!nonAdminTokens, 'В .env.tests нет не-админской учётной записи');

    const getGridRes = await request.get('/spa/api/tko/analytics', {
      headers: authHeaders(nonAdminTokens!),
    });
    expect(getGridRes.status()).toBe(403);
    expect(await getGridRes.json()).toEqual({ error: 'access_denied' });

    const putGridRes = await request.put('/spa/api/tko/analytics', {
      headers: authHeaders(nonAdminTokens!),
      data: { polygon_id: testPolygonId, days: {} },
    });
    expect(putGridRes.status()).toBe(403);
    expect(await putGridRes.json()).toEqual({ error: 'access_denied' });

    const summaryRes = await request.get('/spa/api/tko/analytics/summary', {
      headers: authHeaders(nonAdminTokens!),
    });
    expect(summaryRes.status()).toBe(403);
    expect(await summaryRes.json()).toEqual({ error: 'access_denied' });

    await applyAuthTokens(page, nonAdminTokens!);
    await page.goto('/tko-fill');
    await expect(page.getByText('Недостаточно прав')).toBeVisible();
    await expect(
      page.getByText('Раздел «Заполнение ТКО» доступен ролям ТКО, Аналитик и Администратор.'),
    ).toBeVisible();
    await expect(page.getByRole('treegrid').first()).toBeVisible();
    await expect(page.getByRole('gridcell', { name: 'Заполнение ТКО', exact: true })).toHaveCount(0);
  });
});
