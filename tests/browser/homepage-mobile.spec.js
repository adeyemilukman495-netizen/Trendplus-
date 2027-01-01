const { test, expect } = require('@playwright/test');

test.use({ viewport: { width: 390, height: 844 } });

test('current social homepage fits a 390px phone viewport without horizontal overflow', async ({ page }) => {
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  await expect(page.locator('#ps-home-title')).toHaveText('Your pulse, your people.');
  await expect(page.locator('.ps-home-composer')).toBeVisible();
  await expect(page.locator('.ps-home-quick a')).toHaveCount(4);
  const layout = await page.evaluate(() => ({
    viewport: window.innerWidth,
    document: document.documentElement.scrollWidth,
    body: document.body.scrollWidth
  }));
  expect(layout.document).toBeLessThanOrEqual(layout.viewport + 1);
  expect(layout.body).toBeLessThanOrEqual(layout.viewport + 1);
});
