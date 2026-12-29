import { test, expect } from '@playwright/test';

test('tells the whole story without errors, in both languages', async ({ page }) => {
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.goto('/');
  await expect(page.locator('h1')).toHaveText('There are three problems on this street.');
  await expect(page.locator('#gPlans > div')).toHaveCount(3);
  await page.click('[data-l=sr]');
  await expect(page.locator('h1')).toHaveText('U ovoj ulici postoje tri problema.');
  await expect(page.locator('#contact h2')).toHaveText('Koji je problem u vašoj ulici?');
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  expect(errors).toEqual([]);
});

test('answers a call, marks a task and writes the request', async ({ page }) => {
  await page.goto('/');
  await page.locator('#asks button').first().click();
  await expect(page.locator('#log .say').last()).toContainText('Upisala sam vas', { timeout: 15000 });
  await page.locator('.opt').nth(1).click();
  await expect(page.locator('#marks span').first()).toHaveText('✓');
  await page.fill('#bName', 'Žika i sinovi');
  expect(decodeURIComponent(await page.locator('#bSend').getAttribute('href'))).toContain('Žika i sinovi');
});
