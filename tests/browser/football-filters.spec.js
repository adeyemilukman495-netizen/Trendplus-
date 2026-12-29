const { test, expect } = require('@playwright/test');

const fixtures = [
  {
    fixture: { id: 101, date: '2026-12-29T18:00:00+00:00', status: { short: 'NS', long: 'Not Started', elapsed: null } },
    league: { id: 1, name: 'NWSL', country: 'USA' },
    teams: { home: { id: 1, name: 'Portland Thorns', logo: '' }, away: { id: 2, name: 'Orlando Pride', logo: '' } },
    goals: { home: null, away: null }
  },
  {
    fixture: { id: 102, date: '2026-12-29T19:00:00+00:00', status: { short: 'NS', long: 'Not Started', elapsed: null } },
    league: { id: 2, name: "FA Women's Super League", country: 'England' },
    teams: { home: { id: 3, name: 'Arsenal Women', logo: '' }, away: { id: 4, name: 'Chelsea Women', logo: '' } },
    goals: { home: null, away: null }
  },
  {
    fixture: { id: 103, date: '2026-12-29T20:00:00+00:00', status: { short: 'NS', long: 'Not Started', elapsed: null } },
    league: { id: 3, name: 'Premier League', country: 'England' },
    teams: { home: { id: 5, name: 'Arsenal', logo: '' }, away: { id: 6, name: 'Chelsea', logo: '' } },
    goals: { home: null, away: null }
  }
];

async function mockFootballApi(page, fail = false) {
  await page.route('**/functions/v1/football-api**', async route => {
    const url = new URL(route.request().url());
    const routeName = url.searchParams.get('route');
    if (fail) {
      await route.fulfill({ status: 503, contentType: 'application/json', body: JSON.stringify({ error: 'Football API is temporarily unavailable.' }) });
      return;
    }
    const response = routeName === 'fixtures/events'
      ? [{ time: { elapsed: 12, extra: null }, type: 'Goal', detail: 'Normal Goal', team: { name: 'Portland Thorns' }, player: { name: 'Test Player' }, assist: { name: '' } }]
      : fixtures;
    await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ errors: [], response }) });
  });
}

test('Football filters correctly recognise NWSL and women’s competitions and load match events', async ({ page }) => {
  await mockFootballApi(page);
  await page.goto('/football.html', { waitUntil: 'domcontentloaded' });

  await expect(page.locator('#status')).toContainText('Updated just now');
  await expect(page.locator('.fixture')).toHaveCount(3);

  await page.getByRole('button', { name: 'Women’s', exact: true }).click();
  await expect(page.locator('.fixture')).toHaveCount(2);
  await expect(page.locator('#fixtures')).toContainText('NWSL');
  await expect(page.locator('#fixtures')).toContainText('FA Women');

  await page.getByRole('button', { name: 'Men’s', exact: true }).click();
  await expect(page.locator('.fixture')).toHaveCount(1);
  await expect(page.locator('#fixtures')).toContainText('Premier League');

  await page.getByRole('button', { name: 'All matches' }).click();
  await expect(page.locator('.fixture')).toHaveCount(3);
  await page.locator('.fixture[data-id="101"]').click();
  await expect(page.locator('#events')).toContainText('Goal · Normal Goal');
  await expect(page.locator('#events')).toContainText('Test Player');
});

test('Football displays a clear service error instead of an empty successful state', async ({ page }) => {
  await mockFootballApi(page, true);
  await page.goto('/football.html', { waitUntil: 'domcontentloaded' });
  await expect(page.locator('#status')).toContainText('Football API is temporarily unavailable.');
  await expect(page.locator('#status')).toHaveClass(/error/);
  await expect(page.locator('#fixtures')).toContainText('No matches found');
});
