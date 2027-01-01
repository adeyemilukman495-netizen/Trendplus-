const { test, expect } = require('@playwright/test');

async function stubBackend(page) {
  await page.route('**/backend-client.js*', route => route.fulfill({
    contentType: 'application/javascript',
    body: "window.TPBackend={ready:true,currentUser:async()=>null,getGroupRooms:async()=>[{id:'11111111-1111-4111-8111-111111111111',name:'Anime discussion',category:'Anime',description:'Talk about anime.'},{id:'22222222-2222-4222-8222-222222222222',name:'Film club',category:'Movies',description:'Talk about films.'}],getGroupRoomMemberships:async()=>[],getShorts:async()=>[],searchProfiles:async()=>[{id:'creator-1',display_name:'Creator One',username:'creatorone'}]};"
  }));
}

async function releaseAuthGate(page) {
  await page.route('**/auth-gate.js*', route => route.fulfill({
    contentType: 'application/javascript',
    body: "document.documentElement.classList.remove('tp-auth-checking');"
  }));
  await page.route('**/analytics.js*', route => route.fulfill({ contentType: 'application/javascript', body: '' }));
  await page.route('**/notifications.js*', route => route.fulfill({ contentType: 'application/javascript', body: '' }));
}

test('Discover search shortcut focuses the search field and submits a catalogue query', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await releaseAuthGate(page);
  await stubBackend(page);
  await page.route('https://kitsu.io/api/edge/anime?*', route => route.fulfill({
    json: { data: [{ id: 'test-anime-1', attributes: { canonicalTitle: 'Sample Anime', posterImage: { small: 'https://example.test/sample-poster.jpg' }, startDate: '2026-10-01', synopsis: 'A test catalogue result.' } }] }
  }));
  await page.route('https://example.test/sample-poster.jpg', route => route.fulfill({ status: 200, contentType: 'image/svg+xml', body: '<svg xmlns="http://www.w3.org/2000/svg" width="20" height="30"></svg>' }));
  await page.goto('./discover.html', { waitUntil: 'domcontentloaded' });
  const jump = page.locator('#discover-search-jump');
  const query = page.locator('#query');
  await expect(jump).toBeVisible();
  await jump.click();
  await expect(query).toBeFocused();
  await query.fill('Sample Anime');
  await page.locator('#kind').selectOption({ label: 'Anime' });
  await page.locator('#search-form').evaluate(form => form.requestSubmit());
  await expect(page.locator('#status')).toContainText('Found 1 Anime result');
  await expect(page.locator('#content')).toContainText('Sample Anime');
  await expect(page.locator('#content').getByRole('button', { name: /Watchlist/ })).toBeVisible();
});

test('Shorts search opens, searches creators and shorts, changes scope, and closes', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await releaseAuthGate(page);
  await page.route('**/features.js*', route => route.fulfill({ contentType: 'application/javascript', body: '' }));
  await page.route('**/backend-client.js*', route => route.fulfill({
    contentType: 'application/javascript',
    body: "window.TPBackend={currentUser:async()=>null,searchProfiles:async()=>[{id:'creator-1',display_name:'Creator One',username:'creatorone'}],getShorts:async()=>[{id:'short-1',title:'Creator One Anime Edit',caption:'A sample short',category:'Anime',profiles:{display_name:'Creator One',username:'creatorone'}}]};"
  }));
  await page.goto('./shorts.html', { waitUntil: 'domcontentloaded' });
  const dialog = page.locator('#shorts-search-dialog');
  await page.getByRole('button', { name: 'Search TrendPulse' }).click();
  await expect(dialog).toBeVisible();
  const input = page.locator('#shorts-search-input');
  await input.fill('Creator One');
  await expect(page.locator('#shorts-search-results')).toContainText('Creator One');
  await expect(page.locator('#shorts-search-results')).toContainText('Anime Edit');
  await page.locator('[data-search-scope="creators"]').click();
  await expect(page.locator('#shorts-search-results')).toContainText('Creators');
  await expect(page.locator('#shorts-search-results')).not.toContainText('Anime Edit');
  await page.locator('[data-search-scope="titles"]').click();
  await expect(page.locator('#shorts-search-results')).toContainText('Search “Creator One” in Discover');
  await page.locator('#shorts-search-close').click();
  await expect(dialog).not.toBeVisible();
});

test('Community room search and category filters update the visible room list', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await releaseAuthGate(page);
  await stubBackend(page);
  await page.goto('./community.html', { waitUntil: 'domcontentloaded' });
  const rooms = page.locator('#community-room-list .wa-room');
  const visibleRooms = page.locator('#community-room-list .wa-room:visible');
  await expect(visibleRooms).toHaveCount(2);
  await page.locator('.wa-filter-chips [data-room-filter="anime"]').click();
  await expect(visibleRooms).toHaveCount(1);
  await expect(visibleRooms.first()).toContainText('Anime discussion');
  await page.locator('.wa-filter-chips [data-room-filter="all"]').click();
  await page.locator('#community-search').fill('Film club');
  await expect(visibleRooms).toHaveCount(1);
  await expect(visibleRooms.first()).toContainText('Film club');
  await page.locator('#community-search').fill('');
  await page.locator('#community-create-open').click();
  await expect(page.locator('#community-signin')).toBeVisible();
  await expect(page.locator('#community-create-dialog')).not.toBeVisible();
  await expect(rooms).toHaveCount(2);
});

test('Profile sign-up and sign-in controls switch the correct forms', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await releaseAuthGate(page);
  await stubBackend(page);
  await page.goto('./profile.html', { waitUntil: 'domcontentloaded' });
  await expect(page.locator('#signin-form')).toBeVisible();
  await expect(page.locator('#signup-form')).toBeHidden();
  await page.locator('#show-signup').click();
  await expect(page.locator('#signup-form')).toBeVisible();
  await expect(page.locator('#signin-form')).toBeHidden();
  await page.locator('#show-signin').click();
  await expect(page.locator('#signin-form')).toBeVisible();
  await expect(page.locator('#signup-form')).toBeHidden();
});

test('Shorts upload dialog opens for a signed-in creator and can be dismissed', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await releaseAuthGate(page);
  await page.route('**/backend-client.js*', route => route.fulfill({
    contentType: 'application/javascript',
    body: "window.TPBackend={ready:true,currentUser:async()=>({id:'qa-creator',email:'qa@example.test'}),getShorts:async()=>[],getShortFollowStates:async()=>[],getShortWatchlist:async()=>[]};"
  }));
  await page.goto('./shorts.html', { waitUntil: 'domcontentloaded' });
  await page.locator('#open-upload').click();
  await expect(page.locator('#upload-dialog')).toBeVisible();
  await page.locator('#close-upload').click();
  await expect(page.locator('#upload-dialog')).not.toBeVisible();
});
