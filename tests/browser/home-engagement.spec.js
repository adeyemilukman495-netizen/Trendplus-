const { test, expect } = require('@playwright/test');

test('homepage Shorts use one aggregate query instead of one likes query per card', async ({ page }) => {
  await page.route('**/data/nigeria-trends.json*', route =>
    route.fulfill({ contentType: 'application/json', body: JSON.stringify({ items: [] }) })
  );
  await page.goto('/tests/browser/fixtures/home-engagement.html');
  await expect(page.locator('#tp-home-shorts-list .tp-home-short-card')).toHaveCount(2);
  const calls = await page.evaluate(() => window.__tpCalls);
  expect(calls.some(call => call.table === 'shorts' && call.selection.includes('short_likes(count)'))).toBeTruthy();
  expect(calls.filter(call => call.table === 'short_likes')).toHaveLength(0);
});

test('public homepage feeds still load when account lookup temporarily fails', async ({ page }) => {
  await page.route('**/data/nigeria-trends.json*', route =>
    route.fulfill({ contentType: 'application/json', body: JSON.stringify({ items: [] }) })
  );
  await page.goto('/tests/browser/fixtures/home-engagement.html?auth-fails');
  await expect(page.locator('#tp-home-shorts-list .tp-home-short-card')).toHaveCount(2);
  await expect(page.locator('#tp-weekly-missions')).toContainText('Account status is temporarily unavailable');
});
