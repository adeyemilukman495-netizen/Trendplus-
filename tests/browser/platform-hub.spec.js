const { test, expect } = require('@playwright/test');

test('homepage presents discovery, Shorts, community and football as one platform', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/', { waitUntil: 'domcontentloaded' });

  const home = page.locator('#pulse-social-home');
  await expect(home).toBeVisible();
  await expect(home.getByRole('heading', { name: 'Your pulse, your people.' })).toBeVisible();
  await expect(home.getByRole('link', { name: /Find your next favourite/ })).toHaveAttribute('href', './discover.html');
  await expect(home.getByRole('link', { name: /Watch creator clips/ })).toHaveAttribute('href', './shorts.html');
  await expect(home.getByRole('link', { name: /Meet your fandom/ })).toHaveAttribute('href', './community.html');
  await expect(home.getByRole('link', { name: /Follow matchday/ })).toHaveAttribute('href', './football.html');

  const dimensions = await page.evaluate(() => ({
    viewport: document.documentElement.clientWidth,
    document: document.documentElement.scrollWidth
  }));
  expect(dimensions.document).toBeLessThanOrEqual(dimensions.viewport + 1);
});
