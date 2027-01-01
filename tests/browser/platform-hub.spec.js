const { test, expect } = require('@playwright/test');

test('homepage presents entertainment discovery and the main TrendPulse destinations', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  await expect(page.locator('#tp-ent-title')).toContainText('Find your next');
  await expect(page.locator('#tp-ent-trending')).toBeVisible();
  await expect(page.locator('#tp-ent-anime')).toBeVisible();
  await expect(page.locator('#tp-ent-cdrama')).toBeVisible();
  await expect(page.locator('#tp-ent-kdrama')).toBeVisible();
  await expect(page.locator('.tp-ent-talk a[href="./community.html"]')).toBeVisible();
  const nav = page.locator('.tp-bottom-nav');
  for (const destination of ['discover.html','shorts.html','community.html','football.html','profile.html']) {
    await expect(nav.locator('a[href="./' + destination + '"]')).toHaveCount(1);
  }
  const dimensions = await page.evaluate(() => ({
    viewport: document.documentElement.clientWidth,
    document: document.documentElement.scrollWidth
  }));
  expect(dimensions.document).toBeLessThanOrEqual(dimensions.viewport + 1);
});
