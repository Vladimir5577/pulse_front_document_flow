import { expect, test, type Locator } from '@playwright/test';
import type { AnalyticsTkoWeekApiResponse } from '../../src/types/features/analyticsTko';

import {
  applyAuthTokens,
  loadTestCredentials,
  loginViaApi,
  type AuthTokens,
} from './tko-helpers';

async function expectPeriodTotals(table: Locator, { metrics, days }: Pick<AnalyticsTkoWeekApiResponse, 'metrics' | 'days'>) {
  expect(metrics.length).toBeGreaterThan(0);
  for (const metric of metrics) {
    const values = days.map((day) => day.values[metric.key]).filter(Boolean);
    const numbers = values.map(Number).filter(Number.isFinite);
    const count = values.filter((value) => value.trim()).length;
    const total = metric.type === 'text'
      ? count || '—'
      : numbers.length ? Number(numbers.reduce((sum, n) => sum + n, 0).toFixed(2)) : '—';
    const row = table.locator('tbody tr').filter({ has: table.page().getByText(metric.label, { exact: true }) });
    await expect(row.locator('td').last()).toHaveText(`${total}${metric.unit ?? ''}`);
  }
}

test.describe('Существующие дашборды «Аналитика ТКО» на новом Go-бэкенде (/analytics-tko)', () => {
  const creds = loadTestCredentials();
  let adminTokens: AuthTokens;

  test.beforeAll(async ({ request }) => {
    adminTokens = await loginViaApi(request, creds.adminLogin, creds.adminPassword);
  });

  test('A1. /analytics-tko: сводка, переключение KPI, полная таблица и модалка суточной детализации', async ({ page }) => {
    const pageErrors: string[] = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));

    await applyAuthTokens(page, adminTokens);
    const summaryPromise = page.waitForResponse(
      (res) => res.url().includes('/spa/api/tko/analytics/summary') && res.request().method() === 'GET',
    );
    await page.goto('/analytics-tko');

    const summaryRes = await summaryPromise;
    expect(summaryRes.status()).toBe(200);
    const summaryJson = (await summaryRes.json()) as {
      availableWeeks: unknown[];
      weeks: unknown[];
    };
    expect(summaryJson.availableWeeks.length).toBeGreaterThan(0);
    expect(summaryJson.weeks.length).toBeGreaterThan(0);

    // Слайдер периода в шапке
    const sliderSurface = page.locator('[data-slot="surface"]').filter({ hasText: 'Период' }).first();
    await expect(sliderSurface).toBeVisible();
    await expect(sliderSurface.locator('[data-slot="chip"]')).toContainText('—');

    await expect(page.getByRole('heading', { name: 'Ключевые показатели ТКО' })).toBeVisible();
    await expect(page.getByText('Терминал').first()).toBeVisible();

    // Ссылки на дочерние экраны детализации
    await expect(
      page.getByRole('link', { name: 'Детализация недель по полигонам и видам отходов' }),
    ).toBeVisible();
    await expect(
      page.getByRole('link', { name: 'Детализация показателя «Удельный вес» по полигонам и дням' }),
    ).toBeVisible();

    // Раскрытие и скрытие дополнительных KPI
    await page.getByRole('button', { name: /Все показатели/ }).click();
    await expect(page.getByText('Мусоровозы').first()).toBeVisible();
    await page.getByRole('button', { name: 'Скрыть доп. показатели' }).click();
    await expect(page.getByRole('button', { name: /Все показатели/ })).toBeVisible();

    // Раскрытие полной таблицы аналитики и открытие модалки суточной детализации по полигону
    await page.getByRole('button', { name: 'Полные данные аналитики ТКО' }).click();
    await expect(page.getByRole('button', { name: 'Скрыть полные данные аналитики ТКО' })).toBeVisible();
    const fullTable = page.getByRole('grid', { name: 'Полные данные' });
    await expect(fullTable).toBeVisible();

    const firstPolygonCellBtn = fullTable.locator('tbody button.underline').first();
    await expect(firstPolygonCellBtn).toBeVisible();
    const weekModalPromise = page.waitForResponse(
      (res) =>
        res.url().includes('/spa/api/tko/analytics?') &&
        res.url().includes('polygon_id=') &&
        res.request().method() === 'GET',
    );
    await firstPolygonCellBtn.click();
    const weekResponse = await weekModalPromise;
    expect(weekResponse.status()).toBe(200);

    const weekModal = page.getByRole('dialog');
    await expect(weekModal).toBeVisible();
    const weekTable = weekModal.getByRole('grid', { name: 'Суточная аналитика ТКО' });
    await expect(weekTable).toBeVisible();
    await expectPeriodTotals(weekTable, await weekResponse.json());

    expect(pageErrors).toEqual([]);
  });

  test('A2. /analytics-tko/week-details: карточки, переключение недель и рейтинг удельного веса', async ({ page }) => {
    const pageErrors: string[] = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));

    await applyAuthTokens(page, adminTokens);
    const summaryPromise = page.waitForResponse(
      (res) => res.url().includes('/spa/api/tko/analytics/summary') && res.request().method() === 'GET',
    );
    const weekPromise = page.waitForResponse(
      (res) => res.url().includes('/spa/api/tko/analytics/week') && res.request().method() === 'GET',
    );
    await page.goto('/analytics-tko/week-details');

    const summaryRes = await summaryPromise;
    expect(summaryRes.status()).toBe(200);
    const summaryJson = (await summaryRes.json()) as {
      availableWeeks: Array<{ startDate: string; endDate: string }>;
    };

    const weekRes = await weekPromise;
    expect(weekRes.status()).toBe(200);
    const weekJson = (await weekRes.json()) as { rows: unknown[] };
    expect(weekJson.rows.length).toBeGreaterThan(0);

    await expect(
      page.getByRole('heading', { name: 'Детализация недели по полигонам и видам отходов' }),
    ).toBeVisible();
    const periodEl = page.locator('p').filter({ hasText: ' — ' }).first();
    await expect(periodEl).toBeVisible();
    await expect(page.getByText('Всего:').first()).toBeVisible();

    // Раскрытие и скрытие рейтинга по удельному весу
    await page.getByRole('button', { name: 'Показать рейтинг по удельному весу' }).click();
    await expect(page.getByText('Удельный вес Вывоз ТКО Мусоровозы')).toBeVisible();
    await page.getByRole('button', { name: 'Скрыть рейтинг по удельному весу' }).click();
    await expect(page.getByText('Удельный вес Вывоз ТКО Мусоровозы')).toBeHidden();

    // Переключение недель назад и вперёд
    const prevBtn = page.getByRole('button', { name: 'Предыдущая неделя' });
    const nextBtn = page.getByRole('button', { name: 'Следующая неделя' });
    await expect(nextBtn).toBeDisabled();

    if (summaryJson.availableWeeks.length > 1) {
      const initialPeriod = (await periodEl.textContent())!.trim();
      await expect(prevBtn).toBeEnabled();

      const prevWeekPromise = page.waitForResponse(
        (res) =>
          res.url().includes('/spa/api/tko/analytics/week') &&
          res.url().includes('week=') &&
          res.request().method() === 'GET',
      );
      await prevBtn.click();
      const prevWeekRes = await prevWeekPromise;
      expect(prevWeekRes.status()).toBe(200);
      const prevWeekJson = (await prevWeekRes.json()) as { rows: unknown[] };
      expect(prevWeekJson.rows.length).toBeGreaterThan(0);

      await expect(page).toHaveURL(/\/analytics-tko\/week-details\?week=\d{4}-\d{2}-\d{2}/);
      await expect(periodEl).not.toHaveText(initialPeriod);
      await expect(nextBtn).toBeEnabled();

      const nextWeekPromise = page.waitForResponse(
        (res) =>
          res.url().includes('/spa/api/tko/analytics/week') &&
          res.url().includes('week=') &&
          res.request().method() === 'GET',
      );
      await nextBtn.click();
      expect((await nextWeekPromise).status()).toBe(200);
      await expect(periodEl).toHaveText(initialPeriod);
      await expect(nextBtn).toBeDisabled();
    }

    expect(pageErrors).toEqual([]);
  });

  test('A3. /analytics-tko/polygons-details: аккордеон, данные для расчёта и выбор периода RangeSlider', async ({ page }) => {
    const pageErrors: string[] = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));

    await applyAuthTokens(page, adminTokens);
    const summaryPromise = page.waitForResponse(
      (res) => res.url().includes('/spa/api/tko/analytics/summary') && res.request().method() === 'GET',
    );
    await page.goto('/analytics-tko/polygons-details');

    const summaryRes = await summaryPromise;
    expect(summaryRes.status()).toBe(200);
    const summaryJson = (await summaryRes.json()) as {
      availableWeeks: Array<{ startDate: string; endDate: string }>;
    };

    await expect(page.getByText('Детальная аналитика ТКО по полигонам и дням')).toBeVisible();

    const customPromise = page.waitForResponse(
      (res) =>
        res.url().includes('/spa/api/tko/analytics/custom-period') &&
        res.request().method() === 'GET',
    );
    const firstAccordionTrigger = page.locator('main h3 button').first();
    await expect(firstAccordionTrigger).toBeVisible();
    await firstAccordionTrigger.click();

    const firstCustomRes = await customPromise;
    expect(firstCustomRes.status()).toBe(200);
    const firstCustomUrl = firstCustomRes.url();

    await expect(page.getByText('Удельный вес: Вывоз ТКО Мусоровозы')).toBeVisible();
    await expect(page.getByText('Удельный вес: Контейнеры + Ломовозы')).toBeVisible();

    // Раскрытие таблицы «Данные для расчета»
    await page.getByRole('button', { name: 'Данные для расчета' }).click();
    await expect(page.getByRole('button', { name: 'Скрыть данные для расчета' })).toBeVisible();
    const detailTable = page.getByRole('grid', { name: 'Суточная аналитика ТКО' });
    await expect(detailTable).toBeVisible();
    await expect(detailTable).toContainText('Медианное:');
    await expect(detailTable).toContainText('Среднее:');
    await expect(detailTable).toContainText('Итого:');
    await expectPeriodTotals(detailTable, await firstCustomRes.json());

    // Изменение периода через RangeSlider пересчитывает summary и custom-period
    if (summaryJson.availableWeeks.length >= 2) {
      const sliderSurface = page.locator('[data-slot="surface"]').filter({ hasText: 'Период' }).first();
      await sliderSurface.scrollIntoViewIfNeeded();
      await expect(sliderSurface).toBeVisible();
      const periodChip = sliderSurface.locator('[data-slot="chip"]');
      const initialChipText = (await periodChip.textContent())!.trim();

      const track = sliderSurface.locator('div.touch-none').first();
      const leftThumb = sliderSurface.locator('button[aria-hidden]').first();
      const trackBox = await track.boundingBox();
      const thumbBox = await leftThumb.boundingBox();
      expect(trackBox).not.toBeNull();
      expect(thumbBox).not.toBeNull();

      const stepPx = trackBox!.width / summaryJson.availableWeeks.length;
      const shiftPx = Math.max(Math.ceil(stepPx * 1.15), 8);
      // При >=4 неделях расширяем диапазон на ~1 неделю влево (не выходя за лимит 182 дней),
      // иначе сужаем на 1 неделю вправо
      const direction = summaryJson.availableWeeks.length >= 4 ? -1 : 1;
      const startX = thumbBox!.x + 3;
      const startY = thumbBox!.y + thumbBox!.height / 2;

      const updatedSummaryPromise = page.waitForResponse(
        (res) => res.url().includes('/spa/api/tko/analytics/summary') && res.request().method() === 'GET',
      );
      const updatedCustomPromise = page.waitForResponse(
        (res) =>
          res.url().includes('/spa/api/tko/analytics/custom-period') &&
          res.request().method() === 'GET',
      );

      await page.mouse.move(startX, startY);
      await page.mouse.down();
      await page.mouse.move(startX + direction * shiftPx, startY, { steps: 6 });
      await page.mouse.up();

      expect((await updatedSummaryPromise).status()).toBe(200);
      const updatedCustomRes = await updatedCustomPromise;
      expect(updatedCustomRes.status()).toBe(200);
      expect(updatedCustomRes.url()).not.toBe(firstCustomUrl);
      await expect(periodChip).not.toHaveText(initialChipText);
      await expectPeriodTotals(detailTable, await updatedCustomRes.json());
    }

    expect(pageErrors).toEqual([]);
  });

  test('A4. Переход по карточке KPI (/analytics-tko/terminal-volume) и возврат назад', async ({ page }) => {
    const pageErrors: string[] = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));

    await applyAuthTokens(page, adminTokens);
    const summaryPromise = page.waitForResponse(
      (res) => res.url().includes('/spa/api/tko/analytics/summary') && res.request().method() === 'GET',
    );
    await page.goto('/analytics-tko');
    expect((await summaryPromise).status()).toBe(200);

    const terminalCardLink = page.locator('a[href="/analytics-tko/terminal-volume"]');
    await expect(terminalCardLink).toBeVisible();
    await terminalCardLink.click();

    await expect(page).toHaveURL(/\/analytics-tko\/terminal-volume$/);
    await expect(page.getByText(/Актуальность данных:/)).toBeVisible();

    const backLink = page.getByRole('link', { name: 'Назад' });
    await expect(backLink).toBeVisible();
    await expect(backLink).toContainText('Аналитика ТКО');
    await backLink.click();

    await expect(page).toHaveURL(/\/analytics-tko$/);
    await expect(page.getByRole('heading', { name: 'Ключевые показатели ТКО' })).toBeVisible();
    expect(pageErrors).toEqual([]);
  });
});
