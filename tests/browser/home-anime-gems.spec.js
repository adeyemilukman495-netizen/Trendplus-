const { test, expect } = require('@playwright/test');

test('Home anime, latest updates and hidden gems render recent poster-backed titles', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });

  const makeAnime = (id, title, year, members, score) => ({
    mal_id: id,
    title,
    title_english: title,
    images: { jpg: { large_image_url: 'https://cdn.example.test/anime-' + id + '.jpg' } },
    score,
    members,
    year,
    aired: { from: year + '-04-01', prop: { from: { year: Number(year) } } },
    genres: [{ name: 'Action' }],
    synopsis: 'A recent anime release for Home feed testing.',
    url: 'https://myanimelist.net/anime/' + id
  });

  await page.route('https://kitsu.io/api/edge/anime**', async route => {
    const titles = [
      ['91001', 'Fresh Season Discovery A', '2026-11-01', '84.0', 42000],
      ['91002', 'Fresh Season Discovery B', '2026-10-12', '81.0', 68000],
      ['91003', 'Fresh Season Discovery C', '2026-09-20', '85.0', 55000],
      ['91004', 'Fresh Season Discovery D', '2026-08-15', '82.0', 92000]
    ];
    const data = titles.map(([id, title, startDate, averageRating, userCount]) => ({
      id,
      type: 'anime',
      attributes: {
        titles: { en: title },
        canonicalTitle: title,
        slug: title.toLowerCase().replace(/ /g, '-'),
        posterImage: { large: 'https://cdn.example.test/anime-' + id + '.jpg' },
        averageRating,
        userCount,
        startDate,
        synopsis: 'A recent anime release for Home feed testing.'
      }
    }));
    await route.fulfill({
      status: 200,
      contentType: 'application/vnd.api+json',
      body: JSON.stringify({ data })
    });
  });

  await page.route('https://cdn.example.test/**', route => route.fulfill({
    status: 200, contentType: 'image/png',
    body: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/m7sAAAAASUVORK5CYII=', 'base64')
  }));
  await page.route('https://en.wikipedia.org/api/rest_v1/page/summary/**', route => {
    const article = decodeURIComponent(new URL(route.request().url()).pathname.split('/').pop());
    return route.fulfill({ json: {
      extract: 'A 2026 feature film.',
      thumbnail: { source: 'https://cdn.example.test/poster-' + article + '.jpg' },
      content_urls: { desktop: { page: 'https://en.wikipedia.org/wiki/' + article } }
    }});
  });

  await page.route('https://api.tvmaze.com/search/shows**', route =>
    route.fulfill({ status: 200, contentType: 'application/json', body: '[]' })
  );

  await page.route('https://en.wikipedia.org/api/rest_v1/page/summary/**', async route => {
    const article = decodeURIComponent(new URL(route.request().url()).pathname.split('/').pop());
    const key = article.toLowerCase().replace(/[^a-z]/g, '');
    const old = ['oppenheimerfilm', 'barbiefilm', 'avengersendgame', 'thebatmanfilm', 'thegodfather', 'thedarkknightfilm', 'inception', 'interstellarfilm', 'avatar2009film', 'topgunmaverick', 'parasite2019film', 'everythingeverywhereallatonce', 'rrrfilm', 'baahubalithebeginning', 'thewanderingearth', 'crouchingtigerhiddendragon', 'cityofgod2002film', 'lifeisbeautiful', 'spidermanacrossthespiderverse', 'thesupermariobrosmovie', 'atribecalledjudah', 'gangsoflagos', 'kingofboys', 'omoghettothesaga', 'firstlovejapanesetvseries', 'aliceinborderlandtvseries', 'midnightdinerjapanesetvseries', '3idiots', 'jawan', 'pathaanfilm', 'animal2023indianfilm', 'dangalfilm', 'sholay', 'bigbuckbunny', 'sintel', 'tearsofsteel', 'elephantsdream', 'spring2019film', 'glasshalf', 'coffeerun', 'charge2022film'].includes(key);
    const year = old ? '2022' : '2026';
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        extract: 'A ' + year + ' entertainment release.',
        thumbnail: { source: 'https://cdn.example.test/poster-' + article + '.jpg' },
        content_urls: { desktop: { page: 'https://en.wikipedia.org/wiki/' + article } }
      })
    });
  });

  await page.goto('/', { waitUntil: 'domcontentloaded' });

  for (const id of ['tp-ent-anime', 'tp-ent-gems', 'tp-ent-latest']) {
    const rail = page.locator('#' + id);
    await expect(rail).toBeVisible();
    await expect(rail).not.toContainText(/Loading (anime|discoveries)|Searching for hidden gems/i);
    await expect(rail.locator('.tp-ent-card')).toHaveCount(4);
    await expect(rail.locator('img')).toHaveCount(4);
  }

  await expect(page.locator('#tp-ent-movies .tp-ent-card')).toHaveCount(13, { timeout: 30000 });
  for (const meta of await page.locator('#tp-ent-movies .tp-ent-card-meta').allInnerTexts()) {
    expect(meta).toContain('2026');
  }

  const forbiddenOldTitles = ['Oppenheimer', 'Barbie', 'Avengers: Endgame', 'The Batman'];
  const titles = (await page.locator('.tp-ent-card h3').allInnerTexts()).join(' | ');
  for (const title of forbiddenOldTitles) expect(titles).not.toContain(title);

  const releaseYears = await page.locator('.tp-ent-card-meta').allInnerTexts();
  for (const meta of releaseYears) {
    const match = meta.match(/\b(19|20)\d{2}\b/);
    if (match) expect(Number(match[0])).toBeGreaterThanOrEqual(2023);
  }
});


test('Home falls back to current and upcoming Jikan anime when Kitsu is unavailable', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.route('https://kitsu.io/api/edge/anime**', route => route.fulfill({ status: 503, json: { error: 'unavailable' } }));
  await page.route('https://api.jikan.moe/v4/anime?*', route => {
    const items = [1,2,3,4].map(id => ({ mal_id: 92000+id, title: '2027 Anime Fallback '+id, title_english: '2027 Anime Fallback '+id, year: 2027, members: 30000+id, score: 8.2, aired: { from: '2027-02-01', prop: { from: { year: 2027 } } }, images: { jpg: { large_image_url: 'https://cdn.example.test/fallback-'+id+'.jpg' } }, genres: [{ name: 'Action' }], synopsis: 'Current anime fallback test.', url: 'https://myanimelist.net/anime/'+(92000+id) }));
    return route.fulfill({ json: { data: items } });
  });
  await page.route('https://api.jikan.moe/v4/seasons/**', route => route.fulfill({ json: { data: [] } }));
  await page.route('https://api.tvmaze.com/search/shows**', route => route.fulfill({ json: [] }));
  await page.route('https://en.wikipedia.org/api/rest_v1/page/summary/**', route => route.fulfill({ json: { extract: 'A 2026 film.', thumbnail: { source: 'https://cdn.example.test/poster.jpg' } } }));
  await page.route('https://cdn.example.test/**', route => route.fulfill({ status: 200, contentType: 'image/png', body: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/m7sAAAAASUVORK5CYII=', 'base64') }));
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  for (const id of ['tp-ent-anime', 'tp-ent-gems', 'tp-ent-latest']) {
    await expect(page.locator('#'+id+' .tp-ent-card')).toHaveCount(4, { timeout: 25000 });
    await expect(page.locator('#'+id)).not.toContainText(/Loading|could not be loaded/i);
  }
});
