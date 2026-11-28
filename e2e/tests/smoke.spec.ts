import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

import { E2E_API_URL } from '../e2e.env.js';

const BLOCKING_IMPACTS = new Set(['serious', 'critical']);

test.describe('smoke', () => {
  test('home shows the product title and the call to action', async ({ page }) => {
    await page.goto('/');
    await expect(page).toHaveTitle('Protocolo SV Cloud');
    await expect(page.getByRole('heading', { level: 1, name: 'Protocolo SV Cloud' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Comenzar' })).toBeVisible();
  });

  test('home has no serious or critical accessibility violations', async ({ page }) => {
    await page.goto('/');
    const results = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
      .analyze();
    const blocking = results.violations
      .filter((violation) => BLOCKING_IMPACTS.has(violation.impact ?? ''))
      .map((violation) => `${violation.id} (${String(violation.impact)}): ${violation.help}`);
    expect(blocking).toEqual([]);
  });

  test('api is up and reports its dependencies', async ({ request }) => {
    const response = await request.get(`${E2E_API_URL}/api/v1/health`);
    // 503 is valid here: CI has no object storage, so s3 may be "down".
    expect([200, 503]).toContain(response.status());
    expect(Object.keys((await response.json()) as object).sort()).toEqual([
      'db',
      'redis',
      's3',
      'status',
    ]);
  });
});
