const { test, expect } = require('@playwright/test');

test('anime page shows current season and expands an episode guide', async ({ page }) => {
  await page.route('https://api.jikan.moe/v4/seasons/now?limit=12', route => route.fulfill({ json: { data: [{ mal_id: 11, title: 'Sample Anime', season: 'winter', year: 2027, episodes: 12, status: 'Currently Airing', synopsis: 'Sample synopsis.', images: { jpg: { image_url: 'https://example.com/poster.jpg' } }, url: 'https://myanimelist.net/anime/11' }] } }));
  await page.route('**/api.jikan.moe/v4/anime/11/episodes*', route => route.fulfill({ json: { data: [{ mal_id: 1, title: 'The Beginning', aired: '2027-01-01' }], pagination: { has_next_page: false } } }));
  await page.route('https://kitsu.io/**', route => route.fulfill({ json: { data: [] } }));
  await page.goto('/anime.html', { waitUntil: 'domcontentloaded' });
  const guide = page.locator('#anime-season-guide');
  await expect(guide).toBeVisible();
  await expect(guide.getByText('Sample Anime')).toBeVisible();
  await guide.getByRole('button', { name: 'Episode guide' }).click({ force: true });
  await expect(guide.getByText(/The Beginning/)).toBeVisible();
});

test('K-drama page renders release updates and show season/episode guide', async ({ page }) => {
  await page.route('https://api.tvmaze.com/schedule?country=KR&date=*', route => route.fulfill({ json: [{ name: 'Episode One', season: 1, number: 1, airtime: '21:00', airdate: '2027-01-01', show: { name: 'Sample K-Drama', url: 'https://www.tvmaze.com/shows/77/sample' } }] }));
  await page.route('https://api.tvmaze.com/search/shows?q=*', route => route.fulfill({ json: [{ show: { id: 77, name: 'Sample K-Drama', type: 'Scripted', genres: ['Drama'], premiered: '2027-01-01', status: 'Running', summary: '<p>Sample summary.</p>', url: 'https://www.tvmaze.com/shows/77/sample', officialSite: 'https://example.com', image: null } }] }));
  await page.route('https://api.tvmaze.com/shows/77/seasons', route => route.fulfill({ json: [{ number: 1, premiereDate: '2027-01-01' }] }));
  await page.route('https://api.tvmaze.com/shows/77/episodes?specials=1', route => route.fulfill({ json: [{ season: 1, number: 1, name: 'Pilot', airdate: '2027-01-01' }] }));
  await page.goto('/k-drama.html', { waitUntil: 'domcontentloaded' });
  await expect(page.locator('.tp-drama-releases')).toBeVisible();
  await expect(page.getByText('Sample K-Drama')).toBeVisible();
  await page.locator('#tvmaze-query').fill('Sample K-Drama');
  await page.getByRole('button', { name: 'Search', exact: true }).click();
  const result = page.locator('.tp-tv-card').filter({ hasText: 'Sample K-Drama' });
  await expect(result).toBeVisible();
  await result.getByRole('button', { name: 'Season & episode guide' }).click({ force: true });
  await expect(result.getByText('Pilot')).toBeVisible();
  await expect(result.getByRole('link', { name: 'Official site ↗' })).toHaveAttribute('href', 'https://example.com');
});

test('reviews page includes community rating, recommendation and discussion controls', async ({ page }) => {
  await page.goto('/reviews.html', { waitUntil: 'domcontentloaded' });
  await expect(page.locator('#review-summary')).toBeVisible();
  await expect(page.locator('#review-filter')).toBeVisible();
  await expect(page.locator('#review-sort')).toBeVisible();
  await expect(page.getByRole('link', { name: /Join discussions/ })).toHaveAttribute('href', './community.html');
  await expect(page.locator('#review-recommendations')).toBeVisible();
});
