import fs from 'node:fs';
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

  test('T1. Пункт меню «Заполнение ТКО», вкладки, inline-панели, массовая модалка, вертикальный tabIndex и сохранение', async ({ page }) => {
    await applyAuthTokens(page, adminTokens);
    await page.goto('/');

    const navItem = page
      .getByRole('treegrid', { name: 'Аналитика' })
      .getByRole('gridcell', { name: 'Заполнение ТКО', exact: true });
    await expect(navItem).toBeVisible();
    await navItem.click();
    await expect(page).toHaveURL(/\/tko-fill/);

    await expect(page.getByRole('tab', { name: 'Заполнение' })).toBeVisible();
    await expect(page.getByRole('tab', { name: 'Справочник техники' })).toBeVisible();

    // Выбираем тестовый полигон в левом списке
    const polyOption = page.getByRole('option', { name: testPolygonName });
    await expect(polyOption).toBeVisible();
    await polyOption.click();
    await expect(polyOption).toHaveAttribute('aria-selected', 'true');

    // Проверяем, что единицы измерения в левой колонке не дублируются
    await expect(page.locator('tbody td').filter({ hasText: /^Мусоровозы \(м³\)$/ })).toHaveCount(1);
    await expect(page.locator('tbody td').filter({ hasText: 'Работа техники (часы) (дн.)' })).toHaveCount(0);

    // Проверяем вертикальный tabIndex (день 0: 1..13, день 1: 14..)
    const monGarbage = page.locator('input[aria-label^="Мусоровозы (м³) — Пн "]');
    const monWeight = page.locator('input[aria-label^="Вес ТКО мусоровозы (тонны) — Пн "]');
    const tueGarbage = page.locator('input[aria-label^="Мусоровозы (м³) — Вт "]');
    await expect(monGarbage).toHaveAttribute('tabindex', '1');
    await expect(monWeight).toHaveAttribute('tabindex', '2');
    await expect(tueGarbage).toHaveAttribute('tabindex', '14');

    // Проверяем клиентскую валидацию некорректного числа
    await monGarbage.fill('abc');
    await expect(monGarbage).toHaveAttribute('aria-invalid', 'true');
    await page.getByRole('button', { name: 'Сохранить' }).click();
    await expect(page.getByRole('alert').filter({ hasText: /Некорректное число/ }).first()).toBeVisible();

    // Вводим валидное число с пробелом и запятой (как в Excel/legacy)
    await monGarbage.fill('1 234,5');
    await expect(monGarbage).toHaveAttribute('aria-invalid', 'false');
    await monWeight.fill('318,25');

    // Inline-панель timed-метрики: chevron, Clock-шорткат и конструктор интервалов без модалки
    await page.getByRole('button', { name: 'Развернуть «Задымление (случаи)»' }).click();
    await expect(page.getByRole('button', { name: 'Свернуть «Задымление (случаи)»' })).toHaveAttribute(
      'aria-expanded',
      'true',
    );
    await page.locator('button[aria-label^="Конструктор интервалов «Задымление (случаи)» (Пн "]').click();
    await expect(page.getByRole('tab', { name: /Пн/ })).toHaveAttribute('aria-selected', 'true');
    await page.getByRole('textbox', { name: 'Описание', exact: true }).first().fill('Восточный склон');
    await page.getByRole('textbox', { name: 'С (ЧЧ:ММ)', exact: true }).first().fill('1015');
    await page.getByRole('textbox', { name: 'По (ЧЧ:ММ)', exact: true }).first().fill('1230');
    await expect(page.getByRole('textbox', { name: 'С (ЧЧ:ММ)', exact: true }).first()).toHaveValue('10:15');
    await expect(page.getByRole('textbox', { name: 'По (ЧЧ:ММ)', exact: true }).first()).toHaveValue('12:30');
    await page.getByRole('button', { name: 'Применить', exact: true }).click();
    await expect(page.getByRole('tab', { name: /Пн/ })).toBeHidden();

    const monSmokeInput = page.locator('input[aria-label^="Задымление (случаи) — Пн "]');
    await expect(monSmokeInput).toHaveValue('Восточный склон: 10:15–12:30');
    await expect(page.getByText('Есть несохранённые правки')).toBeVisible();

    // Переключение вкладок не теряет черновик и не показывает диалог подтверждения
    await page.getByRole('tab', { name: 'Справочник техники' }).click();
    await expect(page).toHaveURL(/tab=machinery/);
    await expect(page.getByRole('button', { name: 'Добавить вид техники' })).toBeVisible();
    await page.getByRole('tab', { name: 'Заполнение' }).click();
    await expect(page).not.toHaveURL(/tab=machinery/);
    await expect(monGarbage).toHaveValue('1 234,5');
    await expect(monSmokeInput).toHaveValue('Восточный склон: 10:15–12:30');
    await expect(page.getByText('Есть несохранённые правки')).toBeVisible();

    // Inline-панель состава техники: кнопка тулбара и chevron заголовка блока
    const machineryToolbarButton = page.getByRole('button', { name: 'Работа техники', exact: true });
    await expect(machineryToolbarButton).toHaveAttribute('aria-expanded', 'false');
    await machineryToolbarButton.click();
    await expect(machineryToolbarButton).toHaveAttribute('aria-expanded', 'true');
    await expect(page.getByText('Состав техники на неделю', { exact: true })).toBeVisible();
    await page.getByRole('button', { name: 'Готово', exact: true }).click();
    await expect(page.getByText('Состав техники на неделю', { exact: true })).toBeHidden();
    await expect(machineryToolbarButton).toHaveAttribute('aria-expanded', 'false');

    await page.getByRole('button', { name: 'Развернуть блок «Работа техники»' }).click();
    await expect(page.getByText('Состав техники на неделю', { exact: true })).toBeVisible();
    await page.getByRole('button', { name: 'Свернуть блок «Работа техники»' }).click();
    await expect(page.getByText('Состав техники на неделю', { exact: true })).toBeHidden();

    // Массовая модалка: выделение строки, ошибка/валидация, «Изменено», применение в черновик
    const garbageRowCheckbox = page
      .locator('[data-slot="checkbox"]')
      .filter({ has: page.getByRole('checkbox', { name: 'Выделить строку: Мусоровозы (м³)' }) });
    await garbageRowCheckbox.locator('[data-slot="checkbox-control"]').click();
    await expect(page.getByRole('checkbox', { name: 'Выделить строку: Мусоровозы (м³)' })).toBeChecked();
    await expect(page.getByText('Выбрано: 1 строка')).toBeVisible();
    await page.getByRole('button', { name: 'Редактировать 1 строку' }).click();

    const bulkDialog = page.getByRole('dialog');
    await expect(bulkDialog).toBeVisible();
    await expect(bulkDialog.getByRole('heading', { name: 'Редактировать 1 строку' })).toBeVisible();
    await expect(bulkDialog.getByText('Изменений нет')).toBeVisible();

    const garbageModalField = bulkDialog
      .getByRole('textbox', { name: /^Мусоровозы \(м³\) — Пн .* \(массовое редактирование\)$/ })
      .first();
    await garbageModalField.fill('abc');
    await expect(bulkDialog.getByText('Некорректное число')).toBeVisible();
    await expect(bulkDialog.getByRole('button', { name: '1 ошибка', exact: true })).toBeVisible();
    await expect(bulkDialog.getByRole('button', { name: 'Применить к таблице' })).toBeDisabled();

    await garbageModalField.fill('1234,5');
    await expect(bulkDialog.getByText('Некорректное число')).toHaveCount(0);
    await expect(bulkDialog.getByText('1 изменение в 1 строке')).toBeVisible();
    await expect(bulkDialog.getByText('1 изменение', { exact: true })).toBeVisible();
    await expect(bulkDialog.getByRole('button', { name: 'Применить к таблице' })).toBeEnabled();
    await bulkDialog.getByRole('button', { name: 'Применить к таблице' }).click();

    await expect(bulkDialog).toBeHidden();
    await expect(monGarbage).toHaveValue('1234,5');
    await expect(page.getByText('Применено изменений: 1')).toBeVisible();
    await expect(page.getByText('Выбрано: 1 строка')).toBeVisible();
    await page.getByRole('button', { name: 'Отменить выделение' }).click();
    await expect(page.getByText('Выбрано: 1 строка')).toBeHidden();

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
    await expect(page.locator('input[aria-label^="Мусоровозы (м³) — Пн "]')).toHaveValue('1234.5');
    await expect(page.locator('input[aria-label^="Вес ТКО мусоровозы (тонны) — Пн "]')).toHaveValue('318.25');
    await expect(page.locator('input[aria-label^="Задымление (случаи) — Пн "]')).toHaveValue(
      'Восточный склон: 10:15–12:30',
    );
  });

  test('T2. Вкладка «Просмотр»: Детально / Помесячно / Понедельно + drill-down и форматирование дробей', async ({ page }) => {
    await applyAuthTokens(page, adminTokens);
    await page.goto('/tko-fill?tab=view');

    await page.getByRole('option', { name: testPolygonName }).click();

    // Детально: дробная часть не округляется (1 234,5 и 318,25), текстовые итоги = 1 день
    const garbageRow = page.locator('tbody tr').filter({ hasText: 'Мусоровозы' }).first();
    await expect(garbageRow).toContainText(/1[\s\u00a0]234,5/);
    const weightRow = page.locator('tbody tr').filter({ hasText: 'Вес ТКО мусоровозы' }).first();
    await expect(weightRow).toContainText('318,25');
    const machRow = page.locator('tbody tr').filter({ hasText: 'Работа техники' }).first();
    await expect(machRow.locator('td').last()).toHaveText('1');

    // Помесячно -> клик по текущему месяцу -> drill-down в Понедельно
    await page.getByRole('radio', { name: 'Помесячно' }).click();
    await expect(page.locator('tbody tr').first()).toContainText(/1[\s\u00a0]234,5/);

    const monthHeaderBtn = page.locator('thead th button[title^="Открыть понедельно"]').last();
    await expect(monthHeaderBtn).toBeVisible();
    await monthHeaderBtn.click();

    await expect(page.getByRole('radio', { name: 'Понедельно' })).toBeChecked();

    // Клик по неделе -> drill-down в Детально
    const weekHeaderBtn = page.locator('thead th button[title^="Открыть детально"]').first();
    await expect(weekHeaderBtn).toBeVisible();
    await weekHeaderBtn.click();
    await expect(page.getByRole('radio', { name: 'Детально' })).toBeChecked();
  });

  test('T3. Вкладка «Сводка за неделю»: строка «Итого по всем» первая, переход к детальному просмотру и Excel .xlsx', async ({ page }) => {
    await applyAuthTokens(page, adminTokens);
    await page.goto('/tko-fill?tab=summary');

    const firstRow = page.locator('tbody tr').first();
    await expect(firstRow).toContainText('Итого по всем');

    const testPolyRow = page.locator('tbody tr').filter({ hasText: testPolygonName });
    await expect(testPolyRow).toHaveCount(1);
    await expect(testPolyRow).toContainText(/1[\s\u00a0]234,5/);

    // Выгрузка в Excel (.xlsx) со сводки — проверяем валидный ZIP/XLSX
    const downloadPromise = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Выгрузить в Excel' }).click();
    const download = await downloadPromise;
    expect(download.suggestedFilename()).toMatch(/^tko_svodka_\d{4}-\d{2}-\d{2}\.xlsx$/);

    const downloadedPath = await download.path();
    expect(downloadedPath).not.toBeNull();
    const bytes = fs.readFileSync(downloadedPath!);
    expect(bytes.length).toBeGreaterThan(2000);
    // XLSX начинается с ZIP-сигнатуры PK\x03\x04
    expect(bytes[0]).toBe(0x50);
    expect(bytes[1]).toBe(0x4b);
    expect(bytes[2]).toBe(0x03);
    expect(bytes[3]).toBe(0x04);

    // Кнопка «Детальный просмотр» переводит во вкладку «Просмотр» на уровень «Детально»
    await page.getByRole('button', { name: 'Детальный просмотр' }).click();
    await expect(page).toHaveURL(/\/tko-fill\?tab=view/);
    await expect(page.getByRole('radio', { name: 'Детально' })).toBeChecked();
  });

  test('T4. Переключение недель, несохранённые правки при смене полигона, обновление и очистка показателя + пересчёт', async ({ page }) => {
    await applyAuthTokens(page, adminTokens);
    await page.goto('/tko-fill');

    const polyOption = page.getByRole('option', { name: testPolygonName });
    await expect(polyOption).toBeVisible();
    await polyOption.click();
    await expect(polyOption).toHaveAttribute('aria-selected', 'true');

    const monGarbage = page.locator('input[aria-label^="Мусоровозы (м³) — Пн "]');
    const monWeight = page.locator('input[aria-label^="Вес ТКО мусоровозы (тонны) — Пн "]');
    const monMach = page.locator('input[aria-label^="Работа техники (часы) — Пн "]');
    const monSmoke = page.locator('input[aria-label^="Задымление (случаи) — Пн "]');
    await expect(monGarbage).toHaveValue('1234.5');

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
    await page.getByRole('button', { name: 'Предыдущая неделя' }).click();
    expect((await prevWeekPromise).status()).toBe(200);
    await expect(periodBadge).not.toHaveText(initialPeriodText);
    await expect(monGarbage).toHaveValue('');

    const nextWeekPromise = page.waitForResponse(
      (res) =>
        res.url().includes('/spa/api/tko/analytics?') &&
        res.url().includes('week=') &&
        res.request().method() === 'GET',
    );
    await page.getByRole('button', { name: 'Следующая неделя' }).click();
    expect((await nextWeekPromise).status()).toBe(200);
    await expect(periodBadge).toHaveText(initialPeriodText);
    await expect(monGarbage).toHaveValue('1234.5');

    // Предупреждение о несохранённых правках при смене полигона («Остаться» и «Продолжить без сохранения»)
    const otherPolyOption = page.getByRole('option').filter({ hasNotText: testPolygonName }).first();
    await expect(otherPolyOption).toBeVisible();

    await monGarbage.fill('999');
    await expect(page.getByText('Есть несохранённые правки')).toBeVisible();

    await otherPolyOption.click();
    const unsavedDialog = page.getByRole('dialog');
    await expect(unsavedDialog).toContainText('Есть несохранённые изменения');
    await expect(unsavedDialog).toContainText('Продолжить без сохранения?');
    await unsavedDialog.getByRole('button', { name: 'Остаться' }).click();
    await expect(unsavedDialog).toBeHidden();
    await expect(polyOption).toHaveAttribute('aria-selected', 'true');
    await expect(monGarbage).toHaveValue('999');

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
    await expect(monGarbage).toHaveValue('1234.5');

    // Обновляем один показатель и очищаем два ранее сохранённых показателя
    await monGarbage.fill('500,5');
    await monWeight.fill('');
    await monMach.fill('');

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

    await expect(monGarbage).toHaveValue('500.5');
    await expect(monWeight).toHaveValue('');
    await expect(monMach).toHaveValue('');
    await expect(monSmoke).toHaveValue('Восточный склон: 10:15–12:30');

    // Проверяем пересчёт во вкладке «Просмотр»: ждём реального монтирования TkoViewTab
    // (у него появляется переключатель «Детально» и URL ?tab=view), иначе клик попадёт в старый сайдбар TkoFillTab
    const viewInitPromise = page.waitForResponse(
      (res) =>
        res.url().includes('/spa/api/tko/analytics') &&
        res.request().method() === 'GET',
    );
    await page.getByRole('radio', { name: 'Просмотр' }).click();
    await expect(page).toHaveURL(/\/tko-fill\?tab=view/);
    await expect(page.getByRole('radio', { name: 'Детально' })).toBeVisible();
    expect((await viewInitPromise).status()).toBe(200);

    const viewPolyOption = page.getByRole('option', { name: testPolygonName });
    await expect(viewPolyOption).toBeVisible();
    const viewSelectPromise = page.waitForResponse(
      (res) =>
        res.url().includes('/spa/api/tko/analytics') &&
        res.url().includes(`polygon_id=${testPolygonId}`) &&
        res.request().method() === 'GET',
    );
    await viewPolyOption.click();
    expect((await viewSelectPromise).status()).toBe(200);
    await expect(viewPolyOption).toHaveAttribute('aria-selected', 'true');

    const garbageRow = page.locator('tbody tr').filter({ hasText: 'Мусоровозы' }).first();
    await expect(garbageRow.locator('td').last()).toHaveText('500,5');
    const weightRow = page.locator('tbody tr').filter({ hasText: 'Вес ТКО мусоровозы' }).first();
    await expect(weightRow.locator('td').last()).toHaveText('—');
    const machRow = page.locator('tbody tr').filter({ hasText: 'Работа техники' }).first();
    await expect(machRow.locator('td').last()).toHaveText('—');
    const smokeRow = page.locator('tbody tr').filter({ hasText: 'Задымление' }).first();
    await expect(smokeRow.locator('td').last()).toHaveText('1');

    // Проверяем пересчёт во вкладке «Сводка за неделю»
    const summaryPromise = page.waitForResponse(
      (res) => res.url().includes('/spa/api/tko/analytics/week') && res.request().method() === 'GET',
    );
    await page.getByRole('radio', { name: 'Сводка за неделю' }).click();
    expect((await summaryPromise).status()).toBe(200);

    const testPolyRow = page.locator('tbody tr').filter({ hasText: testPolygonName });
    await expect(testPolyRow).toHaveCount(1);
    // Порядок колонок соответствует TkoMetrics: 1 — Мусоровозы, 2 — Вес ТКО мусоровозы, 9 — Работа техники, 10 — Задымление
    await expect(testPolyRow.locator('td').nth(1)).toHaveText('500,5');
    await expect(testPolyRow.locator('td').nth(2)).toHaveText('—');
    await expect(testPolyRow.locator('td').nth(9)).toHaveText('—');
    await expect(testPolyRow.locator('td').nth(10)).toHaveText('1');
  });

  test('T5. Ограничения прав пользователя без ролей ТКО/Аналитик на /tko-fill (403 access_denied и скрытие в меню)', async ({ page, request }) => {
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
