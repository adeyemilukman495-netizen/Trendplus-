// Regression coverage for the points-only Earn page and six-tab navigation.
const { test, expect } = require('@playwright/test');

test('Earn & Points page renders the controls required by its points controller', async ({ request }) => {
  const response = await request.get('/earn.html');
  expect(response.ok()).toBeTruthy();
  const html = await response.text();
  for (const id of [
    'points-total','points-fill','points-progress','points-percent','points-left',
    'points-mode-notice','points-history','streak-count','streak-best',
    'streak-message','streak-milestones','xp-level-name','xp-level-next',
    'xp-level-fill','xp-level-progress','xp-level-progress-label',
    'xp-level-total','xp-reward-grid','quiz-panel'
  ]) expect(html, 'missing required points UI element: '+id).toContain('id="'+id+'"');
  for (const category of ['trend','screen','brain','expert']) {
    expect(html, 'missing daily challenge category: '+category).toContain('data-start="'+category+'"');
  }
});

test('homepage navigation exposes the six current platform destinations', async ({ request }) => {
  const html = await (await request.get('/index.html')).text();
  for (const destination of ['discover.html','shorts.html','community.html','football.html','profile.html']) {
    expect(html, 'homepage is missing '+destination).toContain('href="./'+destination+'"');
  }
});

test('Daily Duel offers a working route to Pulse Points', async ({ request }) => {
  const html = await (await request.get('/challenge.html')).text();
  expect(html).toContain('href="./earn.html"');
});

test('legacy points URL forwards visitors to the complete Earn & Points page', async ({ request }) => {
  const html = await (await request.get('/points.html')).text();
  expect(html).toContain('url=./earn.html');
  expect(html).toContain('href="./earn.html"');
});

test('mobile navigation order is Home, Discover, Shorts, Community, Football, Profile', async ({ page }) => {
  await page.setContent('<header class="top"><div class="bar"><nav aria-label="Main"><ul><li><a href="./">Home</a></li></ul></nav></div></header>');
  await page.addScriptTag({ path: require.resolve('../../navigation.js') });
  await expect(page.locator('.tp-bottom-nav small')).toHaveText(['Home','Discover','Shorts','Community','Football','Profile']);
  await expect(page.locator('.tp-bottom-nav .tp-nav-icon svg')).toHaveCount(6);
  await expect(page.locator('.tp-bottom-nav a[href="./earn.html"]')).toHaveCount(0);
  await expect(page.locator('header.top nav')).toContainText('Shorts');
});

test('successful Pulse Points answers and completion have dedicated analytics events', async ({ request }) => {
  const analytics = await (await request.get('/analytics.js')).text();
  const points = await (await request.get('/points.js')).text();
  expect(analytics).toContain("'daily_challenge_answer'");
  expect(analytics).toContain("'daily_challenge_complete'");
  expect(points).toContain("trackAction?.('daily_challenge_answer')");
  expect(points).toContain("trackAction?.('daily_challenge_complete')");
});

test('leaderboard routes points actions to Earn & Points and keeps the Football tab', async ({ request }) => {
  const html = await (await request.get('/leaderboard.html')).text();
  expect(html).not.toContain('href="./points.html"');
  expect(html).toContain('href="./earn.html"');
  expect(html).toContain('href="./football.html"');
  expect(html).not.toContain('<small>Earn</small>');
  expect((html.match(/class="leader-tabs"/g) || []).length).toBe(1);
});
