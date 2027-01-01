const { test, expect } = require('@playwright/test');

test.beforeEach(async ({ page }) => {
  // Discover's public catalogue is tested independently of Supabase sign-in.
  await page.route('**/auth-gate.js*', route => route.fulfill({
    contentType: 'application/javascript',
    body: "document.documentElement.classList.remove('tp-auth-checking');"
  }));
  await page.route('https://img.test/**', route => route.fulfill({
    contentType: 'image/png',
    body: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/m7sAAAAASUVORK5CYII=', 'base64')
  }));
});

const anime = {
  mal_id: 101, title: 'Sample Anime', title_english: 'Sample Anime', type: 'TV',
  year: 2026, members: 120000, score: 8.8, rating: 'PG-13 - Teens 13 or older',
  synopsis: 'Verified anime synopsis.', genres: [{ name: 'Action' }, { name: 'Fantasy' }],
  images: { jpg: { large_image_url: 'https://img.test/anime.jpg' } },
  url: 'https://myanimelist.net/anime/101'
};
const animeMovie = {
  ...anime, mal_id: 102, title: 'Sample Anime Film', title_english: 'Sample Anime Film',
  type: 'Movie', year: 2026, members: 900000, score: 9.0, rating: 'R - 17+',
  images: { jpg: { large_image_url: 'https://img.test/anime-film.jpg' } }
};
const show = (id, name, country, year, genre='Drama') => ({
  id, name, type: 'Scripted', premiered: year+'-01-01', genres: [genre, 'Mystery'],
  rating: { average: 8.2 }, network: { country: { name: country } },
  image: { original: 'https://img.test/'+id+'.jpg' },
  url: 'https://www.tvmaze.com/shows/'+id+'/'+id
});
function installCatalogueMocks(page, { animeFailure=false, wrongShows=false } = {}) {
  page.route('https://kitsu.io/api/edge/anime**', route => {
    if (animeFailure) return route.fulfill({ status: 503, json: { error: 'temporary' } });
    return route.fulfill({
    status: 200,
    contentType: 'application/vnd.api+json',
    body: JSON.stringify({ data: [{
      id: '2026-sample', type: 'anime',
      attributes: {
        titles: { en: 'Sample Anime' }, canonicalTitle: 'Sample Anime',
        slug: 'sample-anime', startDate: '2026-10-01',
        posterImage: { large: 'https://img.test/kitsu-sample.jpg' },
        averageRating: '88.0', userCount: 120000, ageRating: 'PG-13',
        synopsis: 'Verified 2026 anime synopsis.'
      },
      relationships: { genres: { data: [{ type: 'genres', id: 'action' }] } }
    }], included: [{ id: 'action', type: 'genres', attributes: { name: 'Action' } }] })
  });
  });
  page.route('https://api.jikan.moe/v4/seasons/now?*', route => {
    if (animeFailure) return route.fulfill({ status: 503, json: { error: 'temporary' } });
    return route.fulfill({ json: { data: [anime] } });
  });
  page.route('https://api.jikan.moe/v4/anime?*', route => {
    const url = new URL(route.request().url());
    if (url.searchParams.get('type') === 'movie') {
      return route.fulfill({ json: { data: [animeMovie] } });
    }
    return route.fulfill({ json: { data: [{
      ...anime, mal_id: 103, title: 'Hidden Gem Anime', title_english: 'Hidden Gem Anime',
      members: 25000, score: 8.4, year: 2026,
      images: { jpg: { large_image_url: 'https://img.test/hidden.jpg' } }
    }] } });
  });
  page.route('https://api.tvmaze.com/search/shows?q=*', route => {
    const q = new URL(route.request().url()).searchParams.get('q');
    const records = {
      'The First Frost': show(201, wrongShows ? 'The First Frost Life' : 'The First Frost', 'China', '2025'),
      'When Life Gives You Tangerines': show(202, 'When Life Gives You Tangerines', wrongShows ? 'China' : 'South Korea', '2026'),
      'Asura': show(203, 'Asura', 'Japan', '2025')
    };
    return route.fulfill({ json: records[q] ? [{ show: records[q] }] : [] });
  });
  page.route('https://en.wikipedia.org/w/api.php?*', route => {
    const query = new URL(route.request().url()).searchParams.get('gsrsearch') || '';
    const match = query.match(/^intitle:"(.+)"$/);
    const title = match?.[1] || '';
    const allowed = ['Godzilla Minus Zero', 'The Cat in the Hat', 'The Odyssey', 'La Bola Negra', 'The Four: No One Fights Alone', 'King'];
    if (!allowed.includes(title)) return route.fulfill({ json: { query: { pages: {} } } });
    const id = allowed.indexOf(title)+301;
    return route.fulfill({ json: { query: { pages: {
      [id]: { pageid: id, title, extract: title+' is a feature film.', thumbnail: { source: 'https://img.test/wiki-'+id+'.jpg' } }
    } } } });
  });
}

test('all nine Discover poster rails load exact titles and valid poster artwork', async ({ page }) => {
  installCatalogueMocks(page);
  await page.goto('/discover.html', { waitUntil: 'domcontentloaded' });

  const expected = [
    ['#dc-anime', 'Sample Anime'],
    ['#dc-anime-movies', 'Sample Anime Film'],
    ['#dc-movies', 'The Odyssey'],
    ['#dc-cdrama', 'The First Frost'],
    ['#dc-kdrama', 'When Life Gives You Tangerines'],
    ['#dc-jdrama', 'Asura'],
    ['#dc-hidden-gems', 'Sample Anime'],
    ['#dc-nollywood', 'The Four: No One Fights Alone'],
    ['#dc-bollywood', 'King']
  ];
  for (const [selector, title] of expected) {
    const card = page.locator(selector+' .dc-poster-card').filter({ hasText: title });
    await expect(card).toBeVisible({ timeout: 20000 });
    await expect(card.locator('img')).toHaveAttribute('src', /^https:\/\/img\.test\//);
  }
  await expect(page.locator('#dc-anime .dc-poster-card img').first()).toHaveJSProperty('complete', true);
});

test('film collections show verified 2026 releases in newest-first order', async ({ page }) => {
  installCatalogueMocks(page);
  await page.goto('/discover.html', { waitUntil: 'domcontentloaded' });

  const movieCards = page.locator('#dc-movies .dc-poster-card');
  await expect(movieCards.filter({ hasText: 'Godzilla Minus Zero' })).toBeVisible({ timeout: 20000 });
  await expect(movieCards.filter({ hasText: 'The Cat in the Hat' })).toBeVisible({ timeout: 20000 });
  await expect(movieCards.first()).toContainText('Godzilla Minus Zero');
  await expect(movieCards.nth(1)).toContainText('The Cat in the Hat');
  await expect(page.locator('#dc-nollywood .dc-poster-card')).toHaveCount(1);
  await expect(page.locator('#dc-nollywood .dc-poster-card').first()).toContainText('The Four: No One Fights Alone');
  await expect(page.locator('#dc-nollywood .dc-poster-card img')).toHaveAttribute('src', /^https:\/\/img\.test\//);
  await expect(page.locator('#dc-bollywood .dc-poster-card')).toHaveCount(1);
  await expect(page.locator('#dc-bollywood .dc-poster-card').first()).toContainText('King');
  await expect(page.locator('[data-collection="movies"] h3')).toContainText('Latest Movies');
  await expect(page.locator('[data-collection="nollywood"] h3')).toContainText('Latest Nollywood Films');
});

test('year, country, genre, age rating and category filters are populated from loaded records', async ({ page }) => {
  installCatalogueMocks(page);
  await page.goto('/discover.html', { waitUntil: 'domcontentloaded' });
  await expect(page.locator('#dc-anime .dc-poster-card')).toHaveCount(1, { timeout: 20000 });
  await expect(page.locator('#dc-filter-status')).toContainText('titles loaded so far');

  await page.locator('#dc-filter-toggle').click();
  await expect(page.locator('#dc-filter-panel')).toBeVisible();
  const options = async id => page.locator('#'+id+' option').allTextContents();
  expect(await options('dc-year')).toEqual(expect.arrayContaining(['2026', '2025']));
  expect(await options('dc-country')).toEqual(expect.arrayContaining(['Japan', 'China', 'South Korea', 'Nigeria', 'India']));
  expect(await options('dc-genre')).toEqual(expect.arrayContaining(['Action', 'Drama', 'Mystery']));
  expect(await options('dc-age')).toEqual(expect.arrayContaining(['PG-13', 'R', 'Not provided']));
  expect(await options('dc-kind')).toEqual(expect.arrayContaining(['Anime', 'Anime Movies', 'Movies', 'C-Drama', 'K-Drama', 'J-Drama', 'Hidden Gems', 'Nollywood', 'Bollywood']));

  await page.locator('#dc-year').selectOption('2026');
  await page.locator('#dc-country').selectOption('Japan');
  await page.locator('#dc-genre').selectOption('Action');
  await page.locator('#dc-age').selectOption('PG-13');
  await page.locator('#dc-kind').selectOption('Anime');
  await page.locator('#dc-apply').click();
  await expect(page.locator('#dc-anime .dc-poster-card')).toHaveCount(1);
  await expect(page.locator('#dc-cdrama .dc-poster-card')).toHaveCount(0);
  await expect(page.locator('#dc-filter-count')).toHaveText('5');
  await expect(page.locator('#dc-filter-status')).toContainText('1 matching titles');

  await page.locator('#dc-reset').click();
  await expect(page.locator('#dc-filter-count')).toHaveText('0');
  await expect(page.locator('#dc-cdrama .dc-poster-card')).toHaveCount(1);
  await expect(page.locator('#dc-bollywood .dc-poster-card')).toHaveCount(1);
});

test('Discover rejects partial title matches and shows do-not-guess fallbacks', async ({ page }) => {
  installCatalogueMocks(page, { wrongShows: true });
  await page.goto('/discover.html', { waitUntil: 'domcontentloaded' });
  await expect(page.locator('#dc-cdrama')).toContainText('no exact, country-verified matches', { timeout: 20000 });
  await expect(page.locator('#dc-kdrama')).toContainText('no exact, country-verified matches', { timeout: 20000 });
  await expect(page.locator('#dc-jdrama .dc-poster-card')).toHaveCount(1, { timeout: 20000 });
});

test('a failed anime provider does not block the other Discover collections or filter controls', async ({ page }) => {
  installCatalogueMocks(page, { animeFailure: true });
  await page.goto('/discover.html', { waitUntil: 'domcontentloaded' });
  await expect(page.locator('#dc-anime')).toContainText('anime catalogue could not load', { timeout: 20000 });
  await expect(page.locator('#dc-cdrama .dc-poster-card')).toHaveCount(1, { timeout: 20000 });
  await expect(page.locator('#dc-filter-toggle')).toBeVisible();
  await page.locator('#dc-filter-toggle').click();
  await expect(page.locator('#dc-filter-panel')).toBeVisible();
});


test('Discover renders completed categories without waiting for slower collections', async ({ page }) => {
  installCatalogueMocks(page);
  await page.route('https://en.wikipedia.org/w/api.php?*', async route => {
    await new Promise(resolve => setTimeout(resolve, 5000));
    return route.fulfill({ json: { query: { pages: {} } } });
  });
  await page.goto('/discover.html', { waitUntil: 'domcontentloaded' });
  await expect(page.locator('#dc-anime .dc-poster-card')).toHaveCount(1, { timeout: 12000 });
  await expect(page.locator('#dc-anime-movies .dc-poster-card')).toHaveCount(1);
  await expect(page.locator('#dc-filter-toggle')).toBeVisible();
});

test('Discover filters apply immediately and individual filter chips can be removed', async ({ page }) => {
  installCatalogueMocks(page);
  await page.goto('/discover.html', { waitUntil: 'domcontentloaded' });
  await expect(page.locator('#dc-anime .dc-poster-card')).toHaveCount(1, { timeout: 20000 });
  await page.locator('#dc-filter-toggle').click();
  await page.locator('#dc-kind').selectOption('Anime');
  await expect(page.locator('#dc-filter-count')).toHaveText('1');
  await expect(page.locator('#dc-active-filters')).toContainText('Category: Anime');
  await page.getByRole('button', { name: 'Remove Category filter' }).click();
  await expect(page.locator('#dc-filter-count')).toHaveText('0');
  await expect(page.locator('#dc-active-filters')).toBeHidden();
});

test('curated film rails keep their titles visible when the metadata provider fails', async ({ page }) => {
  installCatalogueMocks(page);
  await page.route('https://en.wikipedia.org/w/api.php?*', route =>
    route.fulfill({ status: 404, json: { error: 'metadata temporarily unavailable' } })
  );
  await page.goto('/discover.html', { waitUntil: 'domcontentloaded' });

  await expect(page.locator('#dc-movies .dc-poster-card')).toHaveCount(0, { timeout: 20000 });
  await expect(page.locator('#dc-nollywood .dc-poster-card')).toHaveCount(0, { timeout: 20000 });
  await expect(page.locator('#dc-bollywood .dc-poster-card')).toHaveCount(0, { timeout: 20000 });
  await expect(page.locator('#dc-movies')).toContainText('no titles with verified poster artwork');
});


test('anime rails recover from Kitsu failure and anime films load independently', async ({ page }) => {
  installCatalogueMocks(page);
  await page.route('https://kitsu.io/api/edge/anime**', route => route.fulfill({ status: 503, json: { error: 'unavailable' } }));
  await page.route('https://api.jikan.moe/v4/anime?*', route => {
    const url = new URL(route.request().url());
    if (url.searchParams.get('type') === 'movie') return route.fulfill({ json: { data: [animeMovie] } });
    return route.fulfill({ json: { data: [{ ...anime, mal_id: 9901, title: '2027 Fallback Anime', title_english: '2027 Fallback Anime', year: 2027, aired: { from: '2027-01-01' } }] } });
  });
  await page.route('https://api.jikan.moe/v4/seasons/**', route => route.fulfill({ json: { data: [] } }));
  await page.goto('/discover.html', { waitUntil: 'domcontentloaded' });
  await expect(page.locator('#dc-anime .dc-poster-card').filter({ hasText: '2027 Fallback Anime' })).toBeVisible({ timeout: 25000 });
  await expect(page.locator('#dc-anime-movies .dc-poster-card').filter({ hasText: 'Sample Anime Film' })).toBeVisible({ timeout: 12000 });
  await expect(page.locator('#dc-anime')).not.toContainText('Loading this collection');
  await expect(page.locator('#dc-anime-movies')).not.toContainText('Loading this collection');
});


test('curated 2026 films with verified posters are not rejected when the article extract omits the year', async ({ page }) => {
  installCatalogueMocks(page);
  await page.goto('/discover.html', { waitUntil: 'domcontentloaded' });
  const card = page.locator('#dc-movies .dc-poster-card').filter({ hasText: 'The Odyssey' });
  await expect(card).toBeVisible({ timeout: 20000 });
  await expect(card.locator('img')).toHaveAttribute('src', /^https:\/\/img\.test\//);
  await expect(page.locator('#dc-nollywood .dc-poster-card').filter({ hasText: 'The Four: No One Fights Alone' })).toBeVisible({ timeout: 20000 });
  await expect(page.locator('#dc-bollywood .dc-poster-card').filter({ hasText: 'King' })).toBeVisible({ timeout: 20000 });
});
