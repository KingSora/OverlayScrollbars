import { playwrightRollup, expectSuccess } from '@~local/playwright-tooling';
import { test } from '@playwright/test';

playwrightRollup();

test.describe('scrollbarsSetup.handleAnimation', () => {
  test('handleAnimation', async ({ page }) => {
    await expectSuccess(page);
  });

  test('handleAnimation without ScrollTimeline', async ({ page }) => {
    await page.click('#scrollT');
    await expectSuccess(page);
  });
});
