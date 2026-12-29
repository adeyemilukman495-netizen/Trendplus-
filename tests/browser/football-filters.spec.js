const { test, expect } = require('@playwright/test');

const fixtures = [
  {
    home: 'Portland Thorns', away: 'Orlando Pride',
    home_logo: '', away_logo: '', home_score: null, away_score: null,
    status: 'upcoming', status_text: 'Not started', live_minute: null,
    time: '2026-12-29T18:00:00+00:00', competition: 'NWSL', country: 'USA',
    url: '/football/match/portland-thorns-vs-orlando-pride/nwsl101xx/'
  },
  {
    home: 'Arsenal Women', away: 'Chelsea Women',
    home_logo: '', away_logo: '', home_score: null, away_score: null,
    status: 'upcoming', status_text: 'Not started', live_minute: null,
    time: '2026-12-29T19:00:00+00:00', competition: "FA Women's Super League", country: 'England',
    url: '/football/match/arsenal-women-vs-chelsea-women/wsl102xxxx/'
  },
  {
    home: 'Arsenal', away: 'Chelsea',
    home_logo: '', away_logo: '', home_score: null, away_score: null,
    status: 'upcoming', status_text: 'Not started', live_minute: null,
    time: '2026-12-29T20:00:00+00:00', competition: 'Premier League', country: 'England',
    url: '/football/match/arsenal-vs-chelsea/epl103xxxxx/'
  }
];

async function mockSportScore(page, fail = false) {
  await page.route('https://sportscore.com/api/v1/**', async route => {
    if (fail) {
      await route.fulfill({
        status: 503,
        contentType: 'application/json',
        body: JSON.stringify({ error: 'SportScore is temporarily unavailable.' })
      });
      return;
    }
    const url = new URL(route.request().url());
    if (url.pathname === '/api/v1/football/live/') {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ sport: 'football', matches: [] })
      });
      return;
    }
    if (url.pathname === '/api/v1/fixtures/') {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ sport: 'football', date: url.searchParams.get('date'), count: fixtures.length, matches: fixtures })
      });
      return;
    }
    if (url.pathname === '/api/v1/match/') {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          sport: 'football',
          match: {
            id: 'nwsl101xx', home: 'Portland Thorns', away: 'Orlando Pride',
            status: 'finished', status_text: 'Finished', incidents: [
              { time: 12, type: 'Goal', side: 'home', player: 'Test Player', is_goal: true }
            ]
          }
        })
      });
      return;
    }
    await route.fulfill({ status: 404, contentType: 'application/json', body: JSON.stringify({ error: 'Unknown endpoint' }) });
  });
}

test('Football filters correctly recognise NWSL and women’s competitions and load match events', async ({ page }) => {
  await mockSportScore(page);
  await page.goto('/football.html', { waitUntil: 'domcontentloaded' });
  await page.getByRole('button', { name: 'Today', exact: true }).click();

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
  await page.locator('.fixture[data-id="nwsl101xx"]').click();
  await expect(page.locator('#events')).toContainText('Goal · Normal Goal');
  await expect(page.locator('#events')).toContainText('Test Player');
});

test('Football displays a clear SportScore service error instead of an empty successful state', async ({ page }) => {
  await mockSportScore(page, true);
  await page.goto('/football.html', { waitUntil: 'domcontentloaded' });
  await expect(page.locator('#status')).toContainText('SportScore is temporarily unavailable.');
  await expect(page.locator('#status')).toHaveClass(/error/);
  await expect(page.locator('#fixtures')).toContainText('No matches found');
});
