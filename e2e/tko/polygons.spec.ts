import { expect, test } from '@playwright/test';

import {
  applyAuthTokens,
  authHeaders,
  cleanupTestOrganizationsByIds,
  cleanupTestPolygonsByIds,
  cleanupTestVehiclesByIds,
  cleanupTestVehiclesByPlates,
  cleanupTestWeighingsByIds,
  loadTestCredentials,
  loginViaApi,
  type AuthTokens,
} from './tko-helpers';

test.describe('Полигоны, ТС, взвешивания и weigh-gate (/polygons)', () => {
  const creds = loadTestCredentials();
  const createdPolygonIds: number[] = [];
  const createdOrganizationIds: number[] = [];
  const createdVehicleIds: number[] = [];
  const importedVehiclePlates: string[] = [];
  const createdWeighingIds: number[] = [];
  let adminTokens: AuthTokens;
  let nonAdminTokens: AuthTokens | null = null;
  let weighGatePassword = '';
  let firstPolygonId = 1;
  let firstPolygonName = '';
  let secondPolygonId = 2;
  let secondPolygonName = '';

  test.beforeAll(async ({ request }) => {
    adminTokens = await loginViaApi(request, creds.adminLogin, creds.adminPassword);

    const polyRes = await request.get('/spa/api/tko/polygons', {
      headers: authHeaders(adminTokens),
    });
    expect(polyRes.ok()).toBeTruthy();
    const polyData = (await polyRes.json()) as {
      items: Array<{ id: number; name: string; is_active: boolean }>;
      weigh_gate_password: string;
    };
    weighGatePassword = polyData.weigh_gate_password;
    expect(polyData.items.length).toBeGreaterThan(1);
    const firstActive = polyData.items.find((p) => p.is_active) ?? polyData.items[0];
    const secondPoly = polyData.items.find((p) => p.id !== firstActive.id)!;
    firstPolygonId = firstActive.id;
    firstPolygonName = firstActive.name;
    secondPolygonId = secondPoly.id;
    secondPolygonName = secondPoly.name;

    if (creds.nonAdminLogin && creds.nonAdminPassword) {
      nonAdminTokens = await loginViaApi(
        request,
        creds.nonAdminLogin,
        creds.nonAdminPassword,
      );
    }
  });

  test.afterAll(async ({ request }) => {
    await cleanupTestWeighingsByIds(request, adminTokens, createdWeighingIds);
    await cleanupTestVehiclesByIds(request, adminTokens, createdVehicleIds);
    await cleanupTestVehiclesByPlates(request, adminTokens, importedVehiclePlates);
    await cleanupTestOrganizationsByIds(request, adminTokens, createdOrganizationIds);
    cleanupTestPolygonsByIds(createdPolygonIds);
  });

  test('P1. Вкладка «Полигоны»: список, статус, GPS и URL weigh-gate для администратора', async ({ page }) => {
    await applyAuthTokens(page, adminTokens);
    await page.goto('/polygons?tab=polygons');

    await expect(
      page
        .getByRole('treegrid', { name: 'Аналитика' })
        .getByRole('gridcell', { name: 'Полигоны с весами', exact: true }),
    ).toBeVisible();

    const table = page.getByRole('table', { name: 'Полигоны и настройки весовых' });
    await expect(table).toBeVisible();
    await expect(table.locator('tbody tr').first()).toBeVisible();

    const rowCount = await table.locator('tbody tr').count();
    expect(rowCount).toBeGreaterThan(1);

    await expect(page.getByText('Общий справочник активных номеров')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Добавить полигон' })).toBeVisible();

    await page.getByRole('button', { name: 'Показать полные URL' }).click();
    await expect(table.getByText(/\/spa\/api\/tko\/weigh-gate\/cars\?polygon_id=/).first()).toBeVisible();
    await page.getByRole('button', { name: 'Скрыть полные URL' }).click();
  });

  test('P2. Создание и редактирование полигона через PolygonFormDialog (с валидацией GPS)', async ({ page }) => {
    const uniqueName = `e2e-tko-polygon-${Date.now()}`;
    await applyAuthTokens(page, adminTokens);
    await page.goto('/polygons?tab=polygons');

    const table = page.getByRole('table', { name: 'Полигоны и настройки весовых' });
    await expect(table).toBeVisible();

    await page.getByRole('button', { name: 'Добавить полигон' }).click();
    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();

    await dialog.getByPlaceholder('Например, Полигон №1').fill(uniqueName);
    // Вводим только широту — форма должна потребовать долготу и заблокировать отправку
    await dialog.getByPlaceholder('55.751244').fill('48,123456');
    await expect(dialog.getByText('Укажите долготу вместе с широтой')).toBeVisible();
    await expect(dialog.getByRole('button', { name: 'Добавить' })).toBeDisabled();

    await dialog.getByPlaceholder('37.618423').fill('37,654321');
    await dialog.getByPlaceholder('ФИО ответственного').fill('Иванов Тест');
    await dialog.getByPlaceholder('+7 (999) 000-00-00').fill('+7 999 000 11 22');

    const createPromise = page.waitForResponse(
      (res) => res.url().endsWith('/spa/api/tko/polygons') && res.request().method() === 'POST',
    );
    await dialog.getByRole('button', { name: 'Добавить' }).click();
    const createRes = await createPromise;
    expect(createRes.status()).toBe(201);
    const createdJson = (await createRes.json()) as { data: { id: number } };
    createdPolygonIds.push(createdJson.data.id);

    await expect(dialog).toBeHidden();

    // Ищем созданный полигон и проверяем поля
    const searchInput = page.getByPlaceholder('Поиск по названию или контакту');
    await searchInput.fill(uniqueName);
    const row = table.locator('tbody tr').filter({ hasText: uniqueName });
    await expect(row).toHaveCount(1);
    await expect(row).toContainText('Активен');
    await expect(row).toContainText('48.123456, 37.654321');
    await expect(row).toContainText('Иванов Тест');

    // Редактируем полигон: меняем контакт и выключаем активность
    await row.getByRole('button', { name: 'Редактировать полигон' }).click();
    const editDialog = page.getByRole('dialog');
    await expect(editDialog).toBeVisible();
    await editDialog.getByPlaceholder('ФИО ответственного').fill('Петров Обновлён');
    await editDialog.locator('[data-slot="switch-control"]').click();
    await expect(editDialog.getByRole('switch', { name: 'Активен' })).not.toBeChecked();

    const patchPromise = page.waitForResponse(
      (res) =>
        res.url().includes(`/spa/api/tko/polygons/${createdJson.data.id}`) &&
        res.request().method() === 'PATCH',
    );
    await editDialog.getByRole('button', { name: 'Сохранить' }).click();
    const patchRes = await patchPromise;
    expect(patchRes.status()).toBe(200);
    await expect(editDialog).toBeHidden();

    // Перезагружаем страницу и проверяем сохранение в tko_db
    await page.reload();
    await expect(table).toBeVisible();
    await page.getByPlaceholder('Поиск по названию или контакту').fill(uniqueName);
    const reloadedRow = table.locator('tbody tr').filter({ hasText: uniqueName });
    await expect(reloadedRow).toContainText('Неактивен');
    await expect(reloadedRow).toContainText('Петров Обновлён');
  });

  test('P3. Drag-and-drop сортировка полигонов (PUT /spa/api/tko/polygons/reorder) с откатом порядка', async ({ page, request }) => {
    await applyAuthTokens(page, adminTokens);
    await page.goto('/polygons?tab=polygons');

    const table = page.getByRole('table', { name: 'Полигоны и настройки весовых' });
    await expect(table.locator('tbody tr').nth(1)).toBeVisible();

    const beforeRes = await request.get('/spa/api/tko/polygons', {
      headers: authHeaders(adminTokens),
    });
    const beforeItems = ((await beforeRes.json()) as { items: Array<{ id: number; name: string }> }).items;
    const originalOrder = beforeItems.map((p, idx) => ({ id: p.id, position: idx + 1 }));

    const firstRow = table.locator('tbody tr').nth(0);
    const secondRow = table.locator('tbody tr').nth(1);
    const firstHandle = firstRow.getByRole('button', { name: /Переместить/ });
    const secondBox = await secondRow.boundingBox();
    const handleBox = await firstHandle.boundingBox();
    expect(handleBox).not.toBeNull();
    expect(secondBox).not.toBeNull();

    try {
      const reorderPromise = page.waitForResponse(
        (res) =>
          res.url().endsWith('/spa/api/tko/polygons/reorder') &&
          res.request().method() === 'PUT',
      );

      await page.mouse.move(
        handleBox!.x + handleBox!.width / 2,
        handleBox!.y + handleBox!.height / 2,
      );
      await page.mouse.down();
      await page.mouse.move(
        handleBox!.x + handleBox!.width / 2,
        secondBox!.y + secondBox!.height - 4,
        { steps: 12 },
      );
      await page.mouse.up();

      const reorderRes = await reorderPromise;
      expect(reorderRes.status()).toBe(200);

      await page.reload();
      await expect(table.locator('tbody tr').first()).toContainText(beforeItems[1].name);
    } finally {
      // Возвращаем исходный порядок полигонов
      await request.put('/spa/api/tko/polygons/reorder', {
        headers: authHeaders(adminTokens),
        data: { order: originalOrder },
      });
    }
  });

  test('P4. Справочник ТС: валидация, создание, дубль 409, редактирование (PATCH + weigh-gate/cars) и удаление', async ({ page, request }) => {
    const suffix = String(Date.now()).slice(-3);
    // Только кириллические буквы в госномере
    const plate = `Е${suffix}КХ199`;

    await applyAuthTokens(page, adminTokens);
    await page.goto('/polygons?tab=vehicles');

    await page.getByRole('button', { name: 'Добавить автомобиль' }).first().click();
    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();

    // Клиентская валидация латиницы в госномере
    await dialog.getByPlaceholder('Например, Т337ЕХ180').fill('A123BC199');
    await expect(
      dialog.getByRole('alert').filter({ hasText: 'В номере есть латинские буквы' }),
    ).toBeVisible();
    await expect(dialog.getByRole('button', { name: 'Добавить' })).toBeDisabled();

    await dialog.getByPlaceholder('Например, Т337ЕХ180').fill(plate);
    await dialog.getByPlaceholder('Например, КАМАЗ 53605').fill('КАМАЗ E2E');
    await dialog.getByPlaceholder('Например, Мусоровоз').fill('Мусоровоз');

    // Привязываем к первому активному полигону
    await dialog.getByPlaceholder('Фильтр по названию полигона').fill(firstPolygonName);
    await dialog.locator('label').filter({ hasText: firstPolygonName }).first().click();

    const createPromise = page.waitForResponse(
      (res) =>
        res.url().endsWith('/spa/api/tko/polygons/vehicles') &&
        res.request().method() === 'POST',
    );
    await dialog.getByRole('button', { name: 'Добавить' }).click();
    const createRes = await createPromise;
    expect(createRes.status()).toBe(201);
    const createdVehicle = (await createRes.json()) as { data: { id: number } };
    createdVehicleIds.push(createdVehicle.data.id);
    await expect(dialog).toBeHidden();

    // Серверная валидация дубля госномера: 409 tko_vehicle_license_exists
    const duplicateRes = await request.post('/spa/api/tko/polygons/vehicles', {
      headers: authHeaders(adminTokens),
      data: { license_number: plate, polygon_ids: [firstPolygonId] },
    });
    expect(duplicateRes.status()).toBe(409);
    expect(await duplicateRes.json()).toEqual({ error: 'tko_vehicle_license_exists' });

    const carsUrl = weighGatePassword
      ? `/spa/api/tko/weigh-gate/cars?polygon_id=${firstPolygonId}&password=${encodeURIComponent(weighGatePassword)}`
      : '';

    // Проверяем, что weigh-gate/cars сразу отдаёт номер для выбранного полигона
    if (carsUrl) {
      const carsRes = await request.get(carsUrl);
      expect(carsRes.status()).toBe(200);
      const cars = (await carsRes.json()) as string[];
      expect(cars).toContain(plate);
    }

    // Ищем номер в таблице ТС
    await page.getByPlaceholder('Номер, модель или тип ТС').fill(plate);
    const vehiclesGrid = page.getByRole('grid', { name: 'Справочник автомобилей' });
    await expect(vehiclesGrid).toBeVisible();
    const row = vehiclesGrid.locator('tbody tr').filter({ hasText: plate });
    await expect(row).toHaveCount(1);
    await expect(row).toContainText('КАМАЗ E2E');
    await expect(row).toContainText('В работе');

    // Редактируем ТС (PATCH): меняем модель и переводим статус в «Неактивна»
    await row.getByRole('button', { name: 'Редактировать' }).click();
    const editDialog = page.getByRole('dialog');
    await expect(editDialog).toBeVisible();
    await expect(editDialog).toContainText(`Редактирование ТС · ${plate}`);

    await editDialog.getByPlaceholder('Например, КАМАЗ 53605').fill('КАМАЗ E2E Обновлён');
    const statusTrigger = editDialog.locator('[data-slot="select-trigger"]');
    await statusTrigger.click();
    await page.getByRole('option', { name: 'Неактивна', exact: true }).click();
    await expect(statusTrigger).toContainText('Неактивна');

    const patchInactivePromise = page.waitForResponse(
      (res) =>
        res.url().includes(`/spa/api/tko/polygons/vehicles/${createdVehicle.data.id}`) &&
        res.request().method() === 'PATCH',
    );
    await editDialog.getByRole('button', { name: 'Сохранить' }).click();
    expect((await patchInactivePromise).status()).toBe(200);
    await expect(editDialog).toBeHidden();

    await expect(row).toContainText('КАМАЗ E2E Обновлён');
    await expect(row).toContainText('Неактивна');

    // Неактивное ТС должно пропасть из weigh-gate/cars
    if (carsUrl) {
      const carsInactiveRes = await request.get(carsUrl);
      expect(carsInactiveRes.status()).toBe(200);
      const carsInactive = (await carsInactiveRes.json()) as string[];
      expect(carsInactive).not.toContain(plate);
    }

    // Возвращаем статус обратно в «В работе» и проверяем возврат в weigh-gate/cars
    await row.getByRole('button', { name: 'Редактировать' }).click();
    await expect(editDialog).toBeVisible();
    await editDialog.locator('[data-slot="select-trigger"]').click();
    await page.getByRole('option', { name: 'В работе', exact: true }).click();
    await expect(editDialog.locator('[data-slot="select-trigger"]')).toContainText('В работе');

    const patchActivePromise = page.waitForResponse(
      (res) =>
        res.url().includes(`/spa/api/tko/polygons/vehicles/${createdVehicle.data.id}`) &&
        res.request().method() === 'PATCH',
    );
    await editDialog.getByRole('button', { name: 'Сохранить' }).click();
    expect((await patchActivePromise).status()).toBe(200);
    await expect(editDialog).toBeHidden();

    await expect(row).toContainText('В работе');
    if (carsUrl) {
      const carsActiveRes = await request.get(carsUrl);
      expect(carsActiveRes.status()).toBe(200);
      const carsActive = (await carsActiveRes.json()) as string[];
      expect(carsActive).toContain(plate);
    }

    // Удаляем ТС через UI
    await row.getByRole('button', { name: 'Удалить' }).click();
    const confirmDialog = page.getByRole('dialog');
    await expect(confirmDialog).toBeVisible();
    const delPromise = page.waitForResponse(
      (res) =>
        res.url().includes(`/spa/api/tko/polygons/vehicles/${createdVehicle.data.id}`) &&
        res.request().method() === 'DELETE',
    );
    await confirmDialog.getByRole('button', { name: 'Удалить' }).click();
    const delRes = await delPromise;
    expect(delRes.status()).toBe(204);

    // Убираем из списка cleanup и проверяем отсутствие в weigh-gate/cars
    const idx = createdVehicleIds.indexOf(createdVehicle.data.id);
    if (idx !== -1) createdVehicleIds.splice(idx, 1);

    if (carsUrl) {
      const carsAfterRes = await request.get(carsUrl);
      const carsAfter = (await carsAfterRes.json()) as string[];
      expect(carsAfter).not.toContain(plate);
    }
  });

  test('P5. Массовый импорт ТС из JSON-файла (VehiclesImportDialog), дедупликация и очистка', async ({ page, request }) => {
    const suffix = String(Date.now()).slice(-3);
    // Кириллические госномера с разными сериями (гарантированно уникальны в рамках прогона)
    const plate1 = `М${suffix}АВ199`;
    const plate2 = `М${suffix}АЕ199`;
    importedVehiclePlates.push(plate1, plate2);

    await applyAuthTokens(page, adminTokens);
    await page.goto('/polygons?tab=vehicles');

    await page.getByRole('button', { name: 'Загрузить из файла' }).first().click();
    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();
    await expect(dialog).toContainText('Загрузка автомобилей из файла');

    const fileInput = dialog.locator('input[type="file"]');

    // Проверяем валидацию латиницы в загруженном файле
    await fileInput.setInputFiles({
      name: 'invalid-cars.json',
      mimeType: 'application/json',
      buffer: Buffer.from(JSON.stringify(['A111AA199']), 'utf8'),
    });
    await expect(
      dialog.getByRole('alert').filter({ hasText: 'В файле есть номера с латинскими буквами (1)' }),
    ).toBeVisible();
    await expect(dialog.getByRole('button', { name: 'Загрузить (1)' })).toBeDisabled();

    // Загружаем валидный cars.json с дублем внутри файла
    await fileInput.setInputFiles({
      name: 'e2e-cars.json',
      mimeType: 'application/json',
      buffer: Buffer.from(JSON.stringify([plate1, plate2, plate1]), 'utf8'),
    });
    await expect(dialog).toContainText(/Уникальных номеров:\s*2/);
    await expect(dialog).toContainText('дублей в файле: 1');
    await expect(dialog).toContainText(plate1);
    await expect(dialog).toContainText(plate2);

    // Привязываем к первому активному полигону
    await dialog.getByPlaceholder('Фильтр по названию полигона').fill(firstPolygonName);
    await dialog.locator('label').filter({ hasText: firstPolygonName }).first().click();
    await expect(dialog.getByText('Привязать новые ТС к полигонам (1)')).toBeVisible();

    const importPromise = page.waitForResponse(
      (res) =>
        res.url().endsWith('/spa/api/tko/polygons/vehicles/import') &&
        res.request().method() === 'POST',
    );
    await dialog.getByRole('button', { name: 'Загрузить (2)' }).click();
    const importRes = await importPromise;
    expect(importRes.status()).toBe(200);
    expect(await importRes.json()).toEqual({
      created: 2,
      skipped: 0,
      invalid: 0,
      total: 2,
    });
    await expect(dialog).toBeHidden();

    // Повторный импорт тех же номеров не перезаписывает и пропускает существующие
    const reimportRes = await request.post('/spa/api/tko/polygons/vehicles/import', {
      headers: authHeaders(adminTokens),
      data: { plates: [plate1, plate2], polygon_ids: [firstPolygonId] },
    });
    expect(reimportRes.status()).toBe(200);
    expect(await reimportRes.json()).toEqual({
      created: 0,
      skipped: 2,
      invalid: 0,
      total: 2,
    });

    // Проверяем наличие в таблице ТС
    await page.getByPlaceholder('Номер, модель или тип ТС').fill(plate1);
    const vehiclesGrid = page.getByRole('grid', { name: 'Справочник автомобилей' });
    const row1 = vehiclesGrid.locator('tbody tr').filter({ hasText: plate1 });
    await expect(row1).toHaveCount(1);
    await expect(row1).toContainText(firstPolygonName);
    await expect(row1).toContainText('В работе');

    const carsUrl = weighGatePassword
      ? `/spa/api/tko/weigh-gate/cars?polygon_id=${firstPolygonId}&password=${encodeURIComponent(weighGatePassword)}`
      : '';
    if (carsUrl) {
      const carsRes = await request.get(carsUrl);
      expect(carsRes.status()).toBe(200);
      const cars = (await carsRes.json()) as string[];
      expect(cars).toContain(plate1);
      expect(cars).toContain(plate2);
    }

    // Удаляем оба импортированных ТС через API и проверяем отсутствие в weigh-gate/cars
    for (const plate of [plate1, plate2]) {
      const listRes = await request.get(
        `/spa/api/tko/polygons/vehicles?search=${encodeURIComponent(plate)}&page_size=25`,
        { headers: authHeaders(adminTokens) },
      );
      expect(listRes.status()).toBe(200);
      const listJson = (await listRes.json()) as {
        items: Array<{ id: number; license_number: string }>;
      };
      const match = listJson.items.find((item) => item.license_number === plate);
      expect(match).toBeDefined();
      createdVehicleIds.push(match!.id);

      const delRes = await request.delete(`/spa/api/tko/polygons/vehicles/${match!.id}`, {
        headers: authHeaders(adminTokens),
      });
      expect(delRes.status()).toBe(204);

      const vidIdx = createdVehicleIds.indexOf(match!.id);
      if (vidIdx !== -1) createdVehicleIds.splice(vidIdx, 1);
      const plateIdx = importedVehiclePlates.indexOf(plate);
      if (plateIdx !== -1) importedVehiclePlates.splice(plateIdx, 1);
    }

    if (carsUrl) {
      const carsAfterRes = await request.get(carsUrl);
      const carsAfter = (await carsAfterRes.json()) as string[];
      expect(carsAfter).not.toContain(plate1);
      expect(carsAfter).not.toContain(plate2);
    }
  });

  test('P6. Weigh-gate (401/422/201/200) и журнал взвешиваний: известное и неизвестное ТС, фильтры и удаление', async ({ page, request }) => {
    test.skip(!weighGatePassword, 'WEIGH_GATE_API_KEY не задан на сервере');

    const suffix = String(Date.now()).slice(-3);
    const knownPlate = `У${suffix}ТК199`;
    const unknownPlate = `Х${suffix}ХХ199`;
    const now = Date.now();
    const unknownWeighedAt = new Date(now).toISOString().replace(/\.\d+Z$/, 'Z');
    const knownWeighedAt = new Date(now - 1000).toISOString().replace(/\.\d+Z$/, 'Z');
    const url = `/spa/api/tko/weigh-gate/weighings?polygon_id=${firstPolygonId}&password=${encodeURIComponent(weighGatePassword)}`;

    // 401 weigh_gate_unauthorized на неверный пароль weigh-gate
    const wrongCarsRes = await request.get(
      `/spa/api/tko/weigh-gate/cars?polygon_id=${firstPolygonId}&password=wrong-e2e-password`,
    );
    expect(wrongCarsRes.status()).toBe(401);
    expect(await wrongCarsRes.json()).toEqual({ error: 'weigh_gate_unauthorized' });

    const wrongPostRes = await request.post(
      `/spa/api/tko/weigh-gate/weighings?polygon_id=${firstPolygonId}&password=wrong-e2e-password`,
      { data: { plate: unknownPlate, weightKg: 18420, weighedAt: unknownWeighedAt } },
    );
    expect(wrongPostRes.status()).toBe(401);
    expect(await wrongPostRes.json()).toEqual({ error: 'weigh_gate_unauthorized' });

    // 422 на битый payload
    const badRes = await request.post(url, {
      data: { plate: unknownPlate, weightKg: -5, weighedAt: unknownWeighedAt },
    });
    expect(badRes.status()).toBe(422);
    expect(await badRes.json()).toEqual({ error: 'weigh_gate_invalid_payload' });

    // Создаём временное известное ТС в справочнике для проверки «В справочнике» и модели/типа
    const createKnownVehicleRes = await request.post('/spa/api/tko/polygons/vehicles', {
      headers: authHeaders(adminTokens),
      data: {
        license_number: knownPlate,
        model: 'МАЗ Справочник',
        type: 'Контейнеровоз',
        polygon_ids: [firstPolygonId],
      },
    });
    expect(createKnownVehicleRes.status()).toBe(201);
    const knownVehicleId = ((await createKnownVehicleRes.json()) as { data: { id: number } }).data.id;
    createdVehicleIds.push(knownVehicleId);

    // 201 на валидное взвешивание неизвестного ТС
    const unknownOkRes = await request.post(url, {
      data: { plate: unknownPlate, weightKg: 18420, weighedAt: unknownWeighedAt },
    });
    expect(unknownOkRes.status()).toBe(201);
    const unknownBody = (await unknownOkRes.json()) as { ok: boolean; id: number; duplicate: boolean };
    expect(unknownBody.ok).toBe(true);
    expect(unknownBody.duplicate).toBe(false);
    createdWeighingIds.push(unknownBody.id);

    // 200 на повтор (дедупликация)
    const dupRes = await request.post(url, {
      data: { plate: unknownPlate, weightKg: 18420, weighedAt: unknownWeighedAt },
    });
    expect(dupRes.status()).toBe(200);
    const dupBody = (await dupRes.json()) as { ok: boolean; duplicate: boolean };
    expect(dupBody.duplicate).toBe(true);

    // 201 на валидное взвешивание известного ТС (определяется по vehicle_id в БД)
    const knownOkRes = await request.post(url, {
      data: { plate: knownPlate, weightKg: 21500, weighedAt: knownWeighedAt },
    });
    expect(knownOkRes.status()).toBe(201);
    const knownBody = (await knownOkRes.json()) as { ok: boolean; id: number; duplicate: boolean };
    expect(knownBody.ok).toBe(true);
    expect(knownBody.duplicate).toBe(false);
    createdWeighingIds.push(knownBody.id);

    // Открываем журнал «Взвешивания» под администратором
    await applyAuthTokens(page, adminTokens);
    await page.goto('/polygons');

    const plateSearch = page.getByPlaceholder('Например, Т337ЕХ180');
    const dirFilter = page.getByRole('radiogroup', { name: 'Фильтр по справочнику' });
    const polygonSelectTrigger = page.locator('[data-slot="select-trigger"]');

    // Проверяем запись известного ТС: статус «В справочнике» и модель/тип из справочника
    await plateSearch.fill(knownPlate);
    const knownRow = page.locator('tbody tr').filter({ hasText: knownPlate });
    await expect(knownRow).toHaveCount(1);
    await expect(knownRow).toContainText(firstPolygonName);
    await expect(knownRow).toContainText(/21[\s\u00a0]500 кг/);
    await expect(knownRow).toContainText('В справочнике');
    await expect(knownRow).toContainText('МАЗ Справочник · Контейнеровоз');

    // Фильтр по справочнику: «Неизвестные» скрывает известное ТС, «В справочнике» возвращает его
    const filterUnknownPromise = page.waitForResponse(
      (res) =>
        res.url().includes('/spa/api/tko/polygons/weighings?') &&
        res.url().includes('has_vehicle=false') &&
        res.request().method() === 'GET',
    );
    await dirFilter.getByRole('radio', { name: 'Неизвестные' }).click();
    expect((await filterUnknownPromise).status()).toBe(200);
    await expect(knownRow).toHaveCount(0);
    await expect(page.getByText('По фильтрам взвешиваний нет')).toBeVisible();

    const filterInDirPromise = page.waitForResponse(
      (res) =>
        res.url().includes('/spa/api/tko/polygons/weighings?') &&
        res.url().includes('has_vehicle=true') &&
        res.request().method() === 'GET',
    );
    await dirFilter.getByRole('radio', { name: 'В справочнике' }).click();
    expect((await filterInDirPromise).status()).toBe(200);
    await expect(knownRow).toHaveCount(1);

    // Фильтр по полигону: выбор другого полигона скрывает запись, возврат первого — показывает снова
    const filterSecondPolyPromise = page.waitForResponse(
      (res) =>
        res.url().includes('/spa/api/tko/polygons/weighings?') &&
        res.url().includes(`polygon_id=${secondPolygonId}`) &&
        res.request().method() === 'GET',
    );
    await polygonSelectTrigger.click();
    await page.getByRole('option', { name: secondPolygonName, exact: true }).click();
    expect((await filterSecondPolyPromise).status()).toBe(200);
    await expect(knownRow).toHaveCount(0);

    const filterFirstPolyPromise = page.waitForResponse(
      (res) =>
        res.url().includes('/spa/api/tko/polygons/weighings?') &&
        res.url().includes(`polygon_id=${firstPolygonId}`) &&
        res.request().method() === 'GET',
    );
    await polygonSelectTrigger.click();
    await page.getByRole('option', { name: firstPolygonName, exact: true }).click();
    expect((await filterFirstPolyPromise).status()).toBe(200);
    await expect(knownRow).toHaveCount(1);

    // Удаляем взвешивание известного ТС через UI
    await knownRow.getByRole('button', { name: 'Удалить взвешивание' }).click();
    const confirmKnownDialog = page.getByRole('dialog');
    await expect(confirmKnownDialog).toBeVisible();
    const delKnownPromise = page.waitForResponse(
      (res) =>
        res.url().includes(`/spa/api/tko/polygons/weighings/${knownBody.id}`) &&
        res.request().method() === 'DELETE',
    );
    await confirmKnownDialog.getByRole('button', { name: 'Удалить' }).click();
    expect((await delKnownPromise).status()).toBe(204);
    await expect(knownRow).toHaveCount(0);
    const knownWIdx = createdWeighingIds.indexOf(knownBody.id);
    if (knownWIdx !== -1) createdWeighingIds.splice(knownWIdx, 1);

    // Сбрасываем фильтры и проверяем неизвестное ТС + удаление через UI
    const resetPromise = page.waitForResponse(
      (res) =>
        res.url().includes('/spa/api/tko/polygons/weighings?') &&
        !res.url().includes('has_vehicle=') &&
        !res.url().includes('polygon_id=') &&
        res.request().method() === 'GET',
    );
    await page.getByRole('button', { name: 'Сбросить', exact: true }).click();
    expect((await resetPromise).status()).toBe(200);
    await expect(plateSearch).toHaveValue('');
    await expect(dirFilter.getByRole('radio', { name: 'Все' })).toBeChecked();

    await plateSearch.fill(unknownPlate);
    const unknownRow = page.locator('tbody tr').filter({ hasText: unknownPlate });
    await expect(unknownRow).toHaveCount(1);
    await expect(unknownRow).toContainText(/18[\s\u00a0]420 кг/);
    await expect(unknownRow).toContainText('Неизвестный');

    await unknownRow.getByRole('button', { name: 'Удалить взвешивание' }).click();
    const confirmUnknownDialog = page.getByRole('dialog');
    await expect(confirmUnknownDialog).toBeVisible();
    const delUnknownPromise = page.waitForResponse(
      (res) =>
        res.url().includes(`/spa/api/tko/polygons/weighings/${unknownBody.id}`) &&
        res.request().method() === 'DELETE',
    );
    await confirmUnknownDialog.getByRole('button', { name: 'Удалить' }).click();
    expect((await delUnknownPromise).status()).toBe(204);
    await expect(unknownRow).toHaveCount(0);
    const unknownWIdx = createdWeighingIds.indexOf(unknownBody.id);
    if (unknownWIdx !== -1) createdWeighingIds.splice(unknownWIdx, 1);

    // Удаляем временное известное ТС
    const delVehicleRes = await request.delete(`/spa/api/tko/polygons/vehicles/${knownVehicleId}`, {
      headers: authHeaders(adminTokens),
    });
    expect(delVehicleRes.status()).toBe(204);
    const knownVIdx = createdVehicleIds.indexOf(knownVehicleId);
    if (knownVIdx !== -1) createdVehicleIds.splice(knownVIdx, 1);
  });

  test('P7. Ограничения прав не-администратора (403 access_denied на админ-ручках и скрытие в меню)', async ({ page, request }) => {
    test.skip(!nonAdminTokens, 'В .env.tests нет не-админской учётной записи');

    const postRes = await request.post('/spa/api/tko/polygons', {
      headers: authHeaders(nonAdminTokens!),
      data: { name: 'e2e-tko-forbidden' },
    });
    expect(postRes.status()).toBe(403);
    expect(await postRes.json()).toEqual({ error: 'access_denied' });

    const reorderRes = await request.put('/spa/api/tko/polygons/reorder', {
      headers: authHeaders(nonAdminTokens!),
      data: { order: [{ id: firstPolygonId, position: 1 }] },
    });
    expect(reorderRes.status()).toBe(403);
    expect(await reorderRes.json()).toEqual({ error: 'access_denied' });

    const delRes = await request.delete('/spa/api/tko/polygons/weighings/999999', {
      headers: authHeaders(nonAdminTokens!),
    });
    expect(delRes.status()).toBe(403);
    expect(await delRes.json()).toEqual({ error: 'access_denied' });

    const orgListRes = await request.get('/spa/api/tko/polygons/organizations', {
      headers: authHeaders(nonAdminTokens!),
    });
    expect(orgListRes.status()).toBe(403);
    expect(await orgListRes.json()).toEqual({ error: 'access_denied' });

    const orgPostRes = await request.post('/spa/api/tko/polygons/organizations', {
      headers: authHeaders(nonAdminTokens!),
      data: { name: 'e2e-tko-org-forbidden' },
    });
    expect(orgPostRes.status()).toBe(403);
    expect(await orgPostRes.json()).toEqual({ error: 'access_denied' });

    await applyAuthTokens(page, nonAdminTokens!);
    await page.goto('/polygons');
    await expect(page.getByText('Недостаточно прав')).toBeVisible();
    await expect(page.getByRole('treegrid').first()).toBeVisible();
    await expect(page.getByRole('gridcell', { name: 'Полигоны с весами', exact: true })).toHaveCount(0);
    await expect(page.getByRole('row', { name: 'Полигоны с весами', exact: true })).toHaveCount(0);
  });

  test('P8. Вкладка «Организации»: валидация ИНН, CRUD, привязка к ТС, фильтр и запрет удаления при ТС > 0', async ({ page, request }) => {
    const ts = Date.now();
    const orgName = `e2e-tko-org-${ts}`;
    const plate = `К${String(ts).slice(-3)}ОР199`;

    await applyAuthTokens(page, adminTokens);
    await page.goto('/polygons?tab=organizations');

    const orgGrid = page.getByRole('grid', { name: 'Справочник организаций полигонов' });
    await expect(orgGrid).toBeVisible();
    await expect(orgGrid.locator('tbody tr').first()).toBeVisible();

    // Открываем форму создания и проверяем клиентскую валидацию ИНН
    await page.getByRole('button', { name: 'Добавить организацию' }).first().click();
    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();

    await dialog.getByPlaceholder('Например, ООО «Вектор» или Донецкий филиал').fill(orgName);
    await dialog.getByPlaceholder('10 или 12 цифр').fill('12345');
    await expect(
      dialog.getByRole('alert').filter({ hasText: 'ИНН должен содержать 10 или 12 цифр' }),
    ).toBeVisible();
    await expect(dialog.getByRole('button', { name: 'Добавить' })).toBeDisabled();

    await dialog.getByPlaceholder('10 или 12 цифр').fill('7707083893');
    await dialog.getByPlaceholder('+7 (999) 000-00-00').fill('+7 949 000 11 22');

    const createOrgPromise = page.waitForResponse(
      (res) =>
        res.url().endsWith('/spa/api/tko/polygons/organizations') &&
        res.request().method() === 'POST',
    );
    await dialog.getByRole('button', { name: 'Добавить' }).click();
    const createOrgRes = await createOrgPromise;
    expect(createOrgRes.status()).toBe(201);
    const createdOrg = (await createOrgRes.json()) as { data: { id: number } };
    const orgId = createdOrg.data.id;
    createdOrganizationIds.push(orgId);
    await expect(dialog).toBeHidden();

    // Серверная проверка регистронезависимого дубля названия: 409
    const dupOrgRes = await request.post('/spa/api/tko/polygons/organizations', {
      headers: authHeaders(adminTokens),
      data: { name: `  ${orgName.toUpperCase()}  ` },
    });
    expect(dupOrgRes.status()).toBe(409);
    expect(await dupOrgRes.json()).toEqual({ error: 'tko_organization_name_exists' });

    // Ищем организацию и проверяем колонки + редактирование телефона
    const orgSearch = page.getByPlaceholder('Название, ИНН или телефон');
    await orgSearch.fill(orgName);
    const orgRow = orgGrid.locator('tbody tr').filter({ hasText: orgName });
    await expect(orgRow).toHaveCount(1);
    await expect(orgRow).toContainText('7707083893');
    await expect(orgRow).toContainText('+7 949 000 11 22');
    await expect(orgRow).toContainText('Сторонняя');
    await expect(orgRow).toContainText('Активна');

    await orgRow.getByRole('button', { name: 'Редактировать' }).click();
    const editOrgDialog = page.getByRole('dialog');
    await expect(editOrgDialog).toBeVisible();
    await editOrgDialog.getByPlaceholder('+7 (999) 000-00-00').fill('+7 949 222 33 44');
    const patchPhonePromise = page.waitForResponse(
      (res) =>
        res.url().includes(`/spa/api/tko/polygons/organizations/${orgId}`) &&
        res.request().method() === 'PATCH',
    );
    await editOrgDialog.getByRole('button', { name: 'Сохранить' }).click();
    expect((await patchPhonePromise).status()).toBe(200);
    await expect(editOrgDialog).toBeHidden();
    await expect(orgRow).toContainText('+7 949 222 33 44');

    // Переходим во вкладку «Автомобили», создаём ТС и выбираем нашу организацию в плоском пикере
    await page.goto('/polygons?tab=vehicles');
    await page.getByRole('button', { name: 'Добавить автомобиль' }).first().click();
    const vehicleDialog = page.getByRole('dialog');
    await expect(vehicleDialog).toBeVisible();

    await vehicleDialog.getByPlaceholder('Например, Т337ЕХ180').fill(plate);
    await vehicleDialog.getByText('Не выбрана', { exact: true }).click();

    const pickerModal = page.getByRole('dialog').filter({ hasText: 'Организация автомобиля' });
    await expect(pickerModal).toBeVisible();
    await pickerModal.getByPlaceholder('Поиск по названию или ИНН').fill(orgName);
    await pickerModal.locator('button').filter({ hasText: orgName }).click();
    await expect(pickerModal).toBeHidden();
    await expect(vehicleDialog).toContainText(orgName);

    const createVehiclePromise = page.waitForResponse(
      (res) =>
        res.url().endsWith('/spa/api/tko/polygons/vehicles') &&
        res.request().method() === 'POST',
    );
    await vehicleDialog.getByRole('button', { name: 'Добавить' }).click();
    const createVehicleRes = await createVehiclePromise;
    expect(createVehicleRes.status()).toBe(201);
    const vehicleId = ((await createVehicleRes.json()) as { data: { id: number } }).data.id;
    createdVehicleIds.push(vehicleId);
    await expect(vehicleDialog).toBeHidden();

    // Фильтруем таблицу «Автомобили» по нашей организации
    const orgFilterTrigger = page
      .locator('[data-slot="select-trigger"]')
      .filter({ hasText: 'Все организации' });
    const filterByOrgPromise = page.waitForResponse(
      (res) =>
        res.url().includes('/spa/api/tko/polygons/vehicles?') &&
        res.url().includes(`organization_id=${orgId}`) &&
        res.request().method() === 'GET',
    );
    await orgFilterTrigger.click();
    await page.getByRole('option', { name: orgName, exact: true }).click();
    expect((await filterByOrgPromise).status()).toBe(200);

    const vehiclesGrid = page.getByRole('grid', { name: 'Справочник автомобилей' });
    const vRow = vehiclesGrid.locator('tbody tr').filter({ hasText: plate });
    await expect(vRow).toHaveCount(1);
    await expect(vRow).toContainText(orgName);

    // Возвращаемся в «Организации»: счётчик ТС = 1, кнопка удаления disabled, API DELETE -> 409
    await page.goto('/polygons?tab=organizations');
    await expect(orgGrid).toBeVisible();
    await page.getByPlaceholder('Название, ИНН или телефон').fill(orgName);
    await expect(orgRow).toHaveCount(1);
    await expect(orgRow.locator('td').nth(4)).toHaveText('1');
    await expect(
      orgRow.getByRole('button', { name: 'Нельзя удалить: есть привязанные ТС' }),
    ).toBeDisabled();

    const blockedDelRes = await request.delete(`/spa/api/tko/polygons/organizations/${orgId}`, {
      headers: authHeaders(adminTokens),
    });
    expect(blockedDelRes.status()).toBe(409);
    expect(await blockedDelRes.json()).toEqual({ error: 'tko_organization_has_vehicles' });

    // Деактивируем организацию и проверяем: 422 для нового ТС, но 200 при PATCH существующего ТС
    await orgRow.getByRole('button', { name: 'Редактировать' }).click();
    await expect(editOrgDialog).toBeVisible();
    await editOrgDialog.locator('[data-slot="switch-control"]').click();
    await expect(editOrgDialog.getByRole('switch', { name: 'Активна' })).not.toBeChecked();
    const patchInactivePromise = page.waitForResponse(
      (res) =>
        res.url().includes(`/spa/api/tko/polygons/organizations/${orgId}`) &&
        res.request().method() === 'PATCH',
    );
    await editOrgDialog.getByRole('button', { name: 'Сохранить' }).click();
    expect((await patchInactivePromise).status()).toBe(200);
    await expect(editOrgDialog).toBeHidden();
    await expect(orgRow).toContainText('Неактивна');

    // Сегмент активности: «Активные» скрывает, «Неактивные» показывает
    const activitySegment = page.getByRole('radiogroup', {
      name: 'Фильтр по активности организаций',
    });
    await activitySegment.getByRole('radio', { name: 'Активные', exact: true }).click();
    await expect(orgRow).toHaveCount(0);
    await activitySegment.getByRole('radio', { name: 'Неактивные', exact: true }).click();
    await expect(orgRow).toHaveCount(1);

    const newWithInactiveOrg = await request.post('/spa/api/tko/polygons/vehicles', {
      headers: authHeaders(adminTokens),
      data: { license_number: `Т${String(ts).slice(-3)}НН199`, organization_id: orgId },
    });
    expect(newWithInactiveOrg.status()).toBe(422);
    expect(await newWithInactiveOrg.json()).toEqual({ error: 'tko_organization_inactive' });

    const patchExistingVehicle = await request.patch(`/spa/api/tko/polygons/vehicles/${vehicleId}`, {
      headers: authHeaders(adminTokens),
      data: { model: 'КАМАЗ Неактивная орг', organization_id: orgId },
    });
    expect(patchExistingVehicle.status()).toBe(200);

    // Удаляем временное ТС, после чего удаляем организацию через UI
    const delVehRes = await request.delete(`/spa/api/tko/polygons/vehicles/${vehicleId}`, {
      headers: authHeaders(adminTokens),
    });
    expect(delVehRes.status()).toBe(204);
    const vIdx = createdVehicleIds.indexOf(vehicleId);
    if (vIdx !== -1) createdVehicleIds.splice(vIdx, 1);

    await page.reload();
    await expect(orgGrid).toBeVisible();
    await page.getByPlaceholder('Название, ИНН или телефон').fill(orgName);
    await expect(orgRow).toHaveCount(1);
    await expect(orgRow.locator('td').nth(4)).toHaveText('0');

    await orgRow.getByRole('button', { name: 'Удалить', exact: true }).click();
    const confirmDelDialog = page.getByRole('dialog');
    await expect(confirmDelDialog).toBeVisible();
    const delOrgPromise = page.waitForResponse(
      (res) =>
        res.url().includes(`/spa/api/tko/polygons/organizations/${orgId}`) &&
        res.request().method() === 'DELETE',
    );
    await confirmDelDialog.getByRole('button', { name: 'Удалить' }).click();
    expect((await delOrgPromise).status()).toBe(204);
    await expect(orgRow).toHaveCount(0);

    const oIdx = createdOrganizationIds.indexOf(orgId);
    if (oIdx !== -1) createdOrganizationIds.splice(oIdx, 1);
  });
});
