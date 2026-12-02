const { test, expect } = require('@playwright/test');

test.use({ viewport: { width: 390, height: 844 } });

test('homepage fits a 390px phone viewport without page-level horizontal overflow', async ({ page }) => {
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  await expect(page.locator('h1')).toContainText('watching today');
  const toggle = page.locator('.site-menu-toggle');
  await expect(toggle).toBeVisible();
  await expect(page.locator('header.top nav')).toBeHidden();
  await toggle.click();
  await expect(page.locator('header.top nav')).toBeVisible();
  await expect(toggle).toHaveAttribute('aria-expanded', 'true');
  const layout = await page.evaluate(() => ({
    viewport: window.innerWidth,
    document: document.documentElement.scrollWidth,
    body: document.body.scrollWidth,
    navOverflowX: getComputedStyle(document.querySelector('header.top nav')).overflowX
  }));
  expect(layout.document).toBeLessThanOrEqual(layout.viewport + 1);
  expect(layout.body).toBeLessThanOrEqual(layout.viewport + 1);
  expect(['auto', 'scroll']).toContain(layout.navOverflowX);
  await page.keyboard.press('Escape');
  await expect(page.locator('header.top nav')).toBeHidden();
  await expect(toggle).toHaveAttribute('aria-expanded', 'false');
});
