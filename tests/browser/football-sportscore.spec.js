const { test, expect } = require('@playwright/test');

const liveFixture = {
  home: 'Benfica',
  away: 'Sporting CP',
  home_logo: '/home.png',
  away_logo: '/away.png',
  home_score: '2',
  away_score: '1',
  status: 'live',
  status_text: '2nd half',
  live_minute: '80',
  time: '2026-12-29T20:45:00+00:00',
  competition: 'Portuguese Primeira Liga',
  country: 'Portugal',
  url: '/football/match/benfica-vs-sporting/abc123def456/'
};

const datedFixtures = [
  {
    home: 'Arsenal Women',
    away: 'Chelsea Women',
    home_logo: '',
    away_logo: '',
    home_score: null,
    away_score: null,
    status: 'upcoming',
    status_text: 'Not started',
    live_minute: null,
    time: '2026-12-30T19:30:00+00:00',
    competition: "FA Women's Super League",
    country: 'England',
    competition_slug: 'womens-super-league',
    url: '/football/match/arsenal-women-vs-chelsea-women/women12345678/'
  },
  {
    home: 'Arsenal',
    away: 'Chelsea',
    home_logo: '',
    away_logo: '',
    home_score: null,
    away_score: null,
    status: 'upcoming',
    status_text: 'Not started',
    live_minute: null,
    time: '2026-12-30T20:00:00+00:00',
    competition: 'English Premier League',
    country: 'England',
    competition_slug: 'english-premier-league',
    url: '/football/match/arsenal-vs-chelsea/men12345678/'
  }
];

async function mockSportScore(page, options = {}) {
  const requests = [];
  await page.route('https://sportscore.com/api/v1/**', async route => {
    const url = new URL(route.request().url());
    requests.push(url);
    if (options.fail) {
      await route.fulfill({
        status: 503,
        contentType: 'application/json',
        body: JSON.stringify({ error: 'SportScore is temporarily unavailable.' })
      });
      return;
    }

    if (url.pathname === '/api/v1/football/live/') {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ sport: 'football', matches: [liveFixture] })
      });
      return;
    }

    if (url.pathname === '/api/v1/fixtures/') {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          sport: 'football',
          date: url.searchParams.get('date'),
          count: datedFixtures.length,
          matches: datedFixtures
        })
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
            id: 'abc123def456',
            home: 'Benfica',
            away: 'Sporting CP',
            home_score: '2',
            away_score: '1',
            status: 'live',
            status_text: '2nd half',
            live_minute: '80',
            incidents: [
              { time: 5, type: 'Goal', type_id: 1, side: 'away', player: 'Rodrigo Zalazar', is_goal: true },
              { time: 25, type: 'Goal', type_id: 1, side: 'home', player: 'Vangelis Pavlidis', is_goal: true },
              { time: 42, type: 'Yellow card', type_id: 3, side: 'home', player: 'Enzo Barrenechea', is_card: true },
              { time: 70, type: 'Substitution', side: 'away', player: 'Player Coming On' }
            ],
            lineups: null,
            stats: null
          }
        })
      });
      return;
    }

    await route.fulfill({ status: 404, contentType: 'application/json', body: JSON.stringify({ error: 'Unknown test endpoint' }) });
  });
  return requests;
}

test('SportScore live fixtures map into TrendPulse cards and keep string match IDs', async ({ page }) => {
  const requests = await mockSportScore(page);
  await page.goto('/football.html', { waitUntil: 'domcontentloaded' });
  await page.getByRole('tab', { name: 'Live', exact: true }).click();

  await expect(page.locator('#status')).toContainText('Updated just now');
  await expect(page.locator('.fixture')).toHaveCount(1);
  await expect(page.locator('#fixtures')).toContainText('Benfica');
  await expect(page.locator('#fixtures')).toContainText('Sporting CP');
  await expect(page.locator('#fixtures')).toContainText('LIVE');
  await expect(page.locator('#fixtures')).toContainText('2 : 1');

  await page.locator('.fixture[data-id="abc123def456"]').click();
  await expect(page.locator('#events')).toContainText('Goal · Normal Goal');
  await expect(page.locator('#events')).toContainText('Rodrigo Zalazar');
  await expect(page.locator('#events')).toContainText('Benfica');
  await expect(page.locator('#events')).toContainText('Card · Yellow card');
  await expect(page.locator('#events')).toContainText('Substitution');

  const matchRequest = requests.find(url => url.pathname === '/api/v1/match/');
  expect(matchRequest).toBeTruthy();
  expect(matchRequest.searchParams.get('id')).toBe('abc123def456');
  expect(requests.every(url => url.origin === 'https://sportscore.com')).toBeTruthy();
});

test('SportScore date fixtures preserve date filtering and women’s competition filtering', async ({ page }) => {
  const requests = await mockSportScore(page);
  await page.goto('/football.html', { waitUntil: 'domcontentloaded' });

  await page.getByRole('tab', { name: 'Today', exact: true }).click();
  await expect(page.locator('#fixtures')).toContainText('FA Women');
  const fixtureRequest = requests.find(url => url.pathname === '/api/v1/fixtures/');
  expect(fixtureRequest).toBeTruthy();
  expect(fixtureRequest.searchParams.get('date')).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  expect(fixtureRequest.searchParams.get('sport')).toBe('football');

  await page.getByRole('button', { name: 'Women’s', exact: true }).click();
  await expect(page.locator('.fixture')).toHaveCount(1);
  await expect(page.locator('#fixtures')).toContainText('Arsenal Women');

  await page.getByRole('button', { name: 'Men’s', exact: true }).click();
  await expect(page.locator('.fixture')).toHaveCount(1);
  await expect(page.locator('#fixtures')).toContainText('English Premier League');
});

test('SportScore errors appear as a clear service error', async ({ page }) => {
  await mockSportScore(page, { fail: true });
  await page.goto('/football.html', { waitUntil: 'domcontentloaded' });
  await expect(page.locator('#status')).toContainText('SportScore is temporarily unavailable.');
  await expect(page.locator('#status')).toHaveClass(/error/);
});

test('Football page displays required SportScore attribution', async ({ page }) => {
  await mockSportScore(page);
  await page.goto('/football.html', { waitUntil: 'domcontentloaded' });
  const attribution = page.getByRole('link', { name: 'Powered by SportScore' });
  await expect(attribution).toBeVisible();
  await expect(attribution).toHaveAttribute('href', 'https://sportscore.com/');
});

test('Football opens on the full selected day fixtures, not only currently live teams', async ({ page }) => {
  const requests = await mockSportScore(page);
  await page.goto('/football.html', { waitUntil: 'domcontentloaded' });
  await expect(page.getByRole('tab', { name: 'Today', exact: true })).toHaveAttribute('aria-selected', 'true');
  await expect(page.locator('#fixtures')).toContainText('Arsenal');
  await expect(page.locator('#fixtures')).toContainText('Chelsea');
  const fixtureRequest = requests.find(url => url.pathname === '/api/v1/fixtures/');
  expect(fixtureRequest).toBeTruthy();
  expect(fixtureRequest.searchParams.get('date')).toMatch(/^\\d{4}-\\d{2}-\\d{2}$/);
});
