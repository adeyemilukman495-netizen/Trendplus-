const { test, expect } = require('@playwright/test');

test.setTimeout(120000);

test('Home anime, latest updates and hidden gems resolve without stale fallback titles', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/', { waitUntil: 'domcontentloaded' });

  for (const id of ['tp-ent-anime', 'tp-ent-gems', 'tp-ent-latest']) {
    const rail = page.locator('#' + id);
    await expect(rail).toBeVisible();
    await expect(rail).not.toContainText(/Loading (anime|discoveries)|Searching for hidden gems/i, { timeout: 100000 });
  }

  const forbiddenOldTitles = [
    'Love Between Fairy and Devil',
    'Hidden Love',
    'Weak Hero Class 1',
    'Moving',
    'Oppenheimer',
    'Barbie',
    'Avengers: Endgame',
    'The Batman'
  ];
  const homeText = (await page.locator('.tp-ent-card h3').allInnerTexts()).join(' | ');
  for (const title of forbiddenOldTitles) {
    expect(homeText).not.toContain(title);
  }

  const releaseYears = await page.locator('.tp-ent-card-meta').allInnerTexts();
  for (const meta of releaseYears) {
    const match = meta.match(/\b(19|20)\d{2}\b/);
    if (match) expect(Number(match[0])).toBeGreaterThanOrEqual(2023);
  }
});
