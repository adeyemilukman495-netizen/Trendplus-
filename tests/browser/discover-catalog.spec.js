const { test, expect } = require('@playwright/test');

test.beforeEach(async ({ page }) => {
  // The catalogue is public; isolate these tests from the separate Supabase sign-in gate.
  await page.route('**/auth-gate.js*', route => route.fulfill({
    contentType: 'application/javascript',
    body: "document.documentElement.classList.remove('tp-auth-checking');"
  }));
});

const anime = {
  mal_id: 101, title: 'Sample Anime', title_english: 'Sample Anime',
  type: 'TV', year: 2026, score: 8.8, rating: 'PG-13 - Teens 13 or older',
  synopsis: 'A verified anime synopsis.',
  genres: [{ name: 'Action' }, { name: 'Fantasy' }],
  images: { jpg: { large_image_url: 'https://img.test/anime-poster.jpg' } },
  url: 'https://myanimelist.net/anime/101'
};
const animeMovie = {
  ...anime, mal_id: 102, title: 'Sample Anime Film', title_english: 'Sample Anime Film',
  type: 'Movie', rating: 'R - 17+', year: 2024,
  images: { jpg: { large_image_url: 'https://img.test/anime-film.jpg' } }
};

test('Discover loads separate poster collections and recovers from broken poster images', async ({ page }) => {
  await page.route('https://api.jikan.moe/v4/top/anime?*', route => {
    const isMovie = new URL(route.request().url()).searchParams.get('type') === 'movie';
    return route.fulfill({ json: { data: isMovie ? [animeMovie] : [anime] } });
  });
  await page.route('https://api.tvmaze.com/search/shows?q=*', route => {
    const q = new URL(route.request().url()).searchParams.get('q');
    const show = q === 'The Double' ? {
      id: 201, name: 'The Double', type: 'Scripted', premiered: '2024-06-02',
      genres: ['Drama', 'Romance'], rating: { average: 8.1 },
      network: { country: { name: 'China' } },
      image: { original: 'https://img.test/the-double.jpg' },
      url: 'https://www.tvmaze.com/shows/201/the-double'
    } : q === 'When Life Gives You Tangerines' ? {
      id: 202, name: 'When Life Gives You Tangerines', type: 'Scripted', premiered: '2025-03-07',
      genres: ['Drama', 'Romance'], rating: { average: 9.1 },
      network: { country: { name: 'South Korea' } },
      image: { original: 'https://img.test/tangerines.jpg' },
      url: 'https://www.tvmaze.com/shows/202/tangerines'
    } : q === 'Dune' ? {
      id: 203, name: 'Dune', type: 'Movie', premiered: '2021-10-22',
      genres: ['Science-Fiction'], rating: { average: 8.0 },
      network: { country: { name: 'United States' } },
      image: { original: 'https://img.test/dune.jpg' },
      url: 'https://www.tvmaze.com/shows/203/dune'
    } : null;
    return route.fulfill({ json: show ? [{ show }] : [] });
  });
  await page.route('https://img.test/**', route => route.abort());
  await page.route('https://en.wikipedia.org/api/rest_v1/page/summary/*', route => route.fulfill({ json: { type: 'standard', extract: 'No test poster available.' } }));

  await page.goto('/discover.html', { waitUntil: 'domcontentloaded' });
  await expect(page.locator('#dc-anime .dc-poster-card')).toHaveCount(1, { timeout: 15000 });
  await expect(page.locator('#dc-anime-movies .dc-poster-card')).toHaveCount(1, { timeout: 15000 });
  await expect(page.locator('#dc-movies .dc-poster-card')).not.toHaveCount(0, { timeout: 20000 });
  await expect(page.locator('#dc-cdrama .dc-poster-card')).toHaveCount(1, { timeout: 15000 });
  await expect(page.locator('#dc-kdrama .dc-poster-card')).toHaveCount(1, { timeout: 15000 });

  await expect(page.locator('#dc-anime .dc-poster-card h4')).toHaveText('Sample Anime');
  await expect(page.locator('#dc-cdrama .dc-poster-card h4')).toHaveText('The Double');
  await expect(page.locator('#dc-kdrama .dc-poster-card h4')).toHaveText('When Life Gives You Tangerines');
  await expect(page.locator('#dc-movies .dc-poster-card h4')).toHaveText('Dune');
  await expect(page.locator('#dc-anime .dc-no-poster')).toHaveText('Poster unavailable');
  await expect(page.locator('#dc-anime .dc-poster-card small')).toContainText('PG-13');
});

test('Discover filters apply across rails and Clear all restores every collection', async ({ page }) => {
  await page.route('https://api.jikan.moe/v4/top/anime?*', route => {
    const isMovie = new URL(route.request().url()).searchParams.get('type') === 'movie';
    return route.fulfill({ json: { data: isMovie ? [animeMovie] : [anime] } });
  });
  await page.route('https://api.tvmaze.com/search/shows?q=*', route => {
    const q = new URL(route.request().url()).searchParams.get('q');
    const show = q === 'The Double' ? {
      id: 201, name: 'The Double', type: 'Scripted', premiered: '2024-06-02',
      genres: ['Drama', 'Romance'], network: { country: { name: 'China' } },
      image: { original: 'https://img.test/the-double.jpg' }, url: 'https://www.tvmaze.com/shows/201/the-double'
    } : null;
    return route.fulfill({ json: show ? [{ show }] : [] });
  });
  await page.route('https://en.wikipedia.org/api/rest_v1/page/summary/*', route => route.fulfill({ json: { type: 'standard', extract: 'No test poster available.' } }));

  await page.goto('/discover.html', { waitUntil: 'domcontentloaded' });
  await expect(page.locator('#dc-anime .dc-poster-card')).toHaveCount(1, { timeout: 15000 });
  await expect(page.locator('#dc-cdrama .dc-poster-card')).toHaveCount(1, { timeout: 15000 });
  await page.locator('#dc-filter-toggle').click();
  await expect(page.locator('#dc-filter-panel')).toBeVisible();

  await page.locator('#dc-year').selectOption('2026');
  await page.locator('#dc-country').selectOption('Japan');
  await page.locator('#dc-genre').selectOption('Action');
  await page.locator('#dc-age').selectOption('PG-13');
  await page.locator('#dc-kind').selectOption('Anime');
  await page.locator('#dc-apply').click();

  await expect(page.locator('#dc-anime .dc-poster-card')).toHaveCount(1);
  await expect(page.locator('#dc-anime-movies .dc-poster-card')).toHaveCount(0);
  await expect(page.locator('#dc-cdrama .dc-poster-card')).toHaveCount(0);
  await expect(page.locator('#dc-filter-count')).toHaveText('5');
  await expect(page.locator('#dc-filter-status')).toContainText('1 matching titles');

  await page.locator('#dc-reset').click();
  await expect(page.locator('#dc-filter-count')).toHaveText('0');
  await expect(page.locator('#dc-anime-movies .dc-poster-card')).toHaveCount(1);
  await expect(page.locator('#dc-cdrama .dc-poster-card')).toHaveCount(1);
});

test('Discover keeps successful rails visible when one catalogue source fails', async ({ page }) => {
  await page.route('https://api.jikan.moe/v4/top/anime?*', route => route.fulfill({ status: 503, json: { error: 'temporarily unavailable' } }));
  await page.route('https://api.tvmaze.com/search/shows?q=*', route => route.fulfill({ json: [] }));
  await page.goto('/discover.html', { waitUntil: 'domcontentloaded' });
  await expect(page.locator('#dc-anime')).toContainText('Anime catalogue could not load', { timeout: 15000 });
  await expect(page.locator('#dc-anime-movies')).toContainText('Anime film catalogue could not load', { timeout: 15000 });
  await expect(page.locator('#dc-filter-toggle')).toBeVisible();
  await page.locator('#dc-filter-toggle').click();
  await expect(page.locator('#dc-filter-panel')).toBeVisible();
});


test('Movies use an exact Wikipedia article poster when TVmaze has no verified movie entry', async ({ page }) => {
  await page.route('https://api.jikan.moe/v4/top/anime?*', route => route.fulfill({ json: { data: [] } }));
  await page.route('https://api.tvmaze.com/search/shows?q=*', route => route.fulfill({ json: [] }));
  await page.route('https://upload.wikimedia.org/**', route => route.fulfill({ contentType: 'image/png', body: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/m7sAAAAASUVORK5CYII=', 'base64') }));
  await page.route('https://en.wikipedia.org/api/rest_v1/page/summary/*', route => {
    const article = decodeURIComponent(new URL(route.request().url()).pathname.split('/').pop());
    if (article === 'Dune (2021 film)') {
      return route.fulfill({ json: {
        type: 'standard',
        extract: 'Dune is a 2021 science fiction film.',
        thumbnail: { source: 'https://upload.wikimedia.org/dune-poster.jpg' },
        content_urls: { desktop: { page: 'https://en.wikipedia.org/wiki/Dune_(2021_film)' } }
      }});
    }
    return route.fulfill({ json: { type: 'standard', extract: 'No poster available.' } });
  });

  await page.goto('/discover.html', { waitUntil: 'domcontentloaded' });
  const movies = page.locator('#dc-movies .dc-poster-card');
  await expect(movies).toHaveCount(1, { timeout: 20000 });
  await expect(movies.locator('h4')).toHaveText('Dune');
  await expect(movies.locator('img')).toHaveAttribute('src', 'https://upload.wikimedia.org/dune-poster.jpg');
  await expect(movies.locator('a')).toHaveAttribute('href', 'https://en.wikipedia.org/wiki/Dune_(2021_film)');
});
