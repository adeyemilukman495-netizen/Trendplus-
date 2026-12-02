const { test, expect } = require('@playwright/test');

test('homepage presents entertainment, football and community as one platform', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/', { waitUntil: 'domcontentloaded' });

  const hub = page.getByRole('region', { name: 'One place for every passion' });
  await expect(hub).toBeVisible();
  await expect(hub.getByRole('heading', { name: 'One place for every passion' })).toBeVisible();
  await expect(hub.getByRole('link', { name: /Follow the matchday/ })).toHaveAttribute('href', './football.html');
  await expect(hub.getByRole('link', { name: /Explore more sports/ })).toHaveAttribute('href', './sports.html');
  await expect(hub.getByRole('link', { name: /Find your next favourite/ })).toHaveAttribute('href', './discover.html');

  const dimensions = await page.evaluate(() => ({
    viewport: document.documentElement.clientWidth,
    document: document.documentElement.scrollWidth
  }));
  expect(dimensions.document).toBeLessThanOrEqual(dimensions.viewport + 1);
});
