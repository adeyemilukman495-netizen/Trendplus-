const { test, expect } = require('@playwright/test');

test('homepage presents entertainment discovery and the wider TrendPulse platform', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/', { waitUntil: 'domcontentloaded' });

  const home = page.locator('main.tp-ent-home');
  await expect(home).toBeVisible();
  await expect(home.getByRole('heading', { name: /Find your next obsession/ })).toBeVisible();
  await expect(home.getByRole('link', { name: /Explore what to watch/ })).toHaveAttribute('href', './discover.html');
  await expect(home.locator('.tp-ent-talk a[href="./community.html"]').first()).toBeVisible();
  await expect(home.locator('.tp-ent-worlds a[href="./football.html"]')).toBeVisible();
  await expect(page.locator('.tp-bottom-nav a[href="./shorts.html"]')).toBeVisible();

  const dimensions = await page.evaluate(() => ({
    viewport: document.documentElement.clientWidth,
    document: document.documentElement.scrollWidth
  }));
  expect(dimensions.document).toBeLessThanOrEqual(dimensions.viewport + 1);
});
