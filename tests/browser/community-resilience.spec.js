const { test, expect } = require('@playwright/test');

test('community list remains visible when account lookup temporarily fails', async ({ page }) => {
  await page.goto('/tests/browser/fixtures/community-resilience.html', { waitUntil: 'domcontentloaded' });
  await expect(page.locator('#community-room-list .wa-room')).toHaveCount(1);
  await expect(page.locator('#community-room-list')).toContainText('Anime discussion');
  await expect(page.locator('#community-signin')).toBeVisible();
  await expect(page.locator('#community-signin')).toContainText('Public communities are still available');
  await expect(page.locator('.wa-filter-chips [data-room-filter="all"]')).toContainText('All communities');
});
