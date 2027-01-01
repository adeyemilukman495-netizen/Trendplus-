const { test, expect } = require('@playwright/test');

const tabs = [
  { label: 'Home', href: './', path: '/Trendplus-/' },
  { label: 'Discover', href: './discover.html', path: '/Trendplus-/discover.html' },
  { label: 'Shorts', href: './shorts.html', path: '/Trendplus-/shorts.html' },
  { label: 'Community', href: './community.html', path: '/Trendplus-/community.html' },
  { label: 'Football', href: './football.html', path: '/Trendplus-/football.html' },
  { label: 'Profile', href: './profile.html', path: '/Trendplus-/profile.html' }
];

const pages = [
  './', './discover.html', './shorts.html', './community.html',
  './football.html', './earn.html', './profile.html', './trending.html', './rising.html'
];

test('live GitHub Pages release passes 390x844 navigation, console and performance checks', async ({ page, baseURL }) => {
  await page.setViewportSize({ width: 390, height: 844 });

  const consoleErrors = [];
  const pageErrors = [];
  const firstPartyFailures = [];
  const origin = new URL(baseURL).origin;

  page.on('console', message => {
    if (message.type() === 'error') {
      const location = message.location();
      consoleErrors.push({ text: message.text(), url: location.url || '' });
    }
  });
  page.on('pageerror', error => pageErrors.push(error.message));
  page.on('requestfailed', request => {
    if (request.url().startsWith(origin)) {
      firstPartyFailures.push({ url: request.url(), error: request.failure()?.errorText || 'unknown' });
    }
  });

  await page.addInitScript(() => {
    window.__tpLcp = 0;
    if ('PerformanceObserver' in window) {
      try {
        const observer = new PerformanceObserver(list => {
          for (const entry of list.getEntries()) {
            window.__tpLcp = Math.max(window.__tpLcp, entry.startTime || 0);
          }
        });
        observer.observe({ type: 'largest-contentful-paint', buffered: true });
      } catch (_) {}
    }
  });

  const measurements = [];
  for (const path of pages) {
    const response = await page.goto(path, { waitUntil: 'domcontentloaded', timeout: 45000 });
    expect(response && response.status(), path).toBe(200);

    const nav = page.locator('nav.tp-bottom-nav');
    await expect(nav).toBeVisible({ timeout: 20000 });
    await expect(nav.locator('small')).toHaveText(tabs.map(tab => tab.label));
    await expect(nav.locator('a')).toHaveCount(6);

    const links = nav.locator('a');
    for (let i = 0; i < tabs.length; i++) {
      await expect(links.nth(i)).toHaveAttribute('href', tabs[i].href);
    }

    const geometry = await nav.evaluate(element => {
      const rect = element.getBoundingClientRect();
      return {
        position: getComputedStyle(element).position,
        left: rect.left,
        right: rect.right,
        bottom: rect.bottom,
        width: rect.width,
        clientWidth: element.clientWidth,
        scrollWidth: element.scrollWidth,
        viewportWidth: innerWidth,
        viewportHeight: innerHeight
      };
    });
    expect(geometry.position, path).toBe('fixed');
    expect(geometry.left, path).toBeGreaterThanOrEqual(0);
    expect(geometry.right, path).toBeLessThanOrEqual(geometry.viewportWidth);
    expect(geometry.bottom, path).toBeLessThanOrEqual(geometry.viewportHeight + 1);
    expect(geometry.scrollWidth, path).toBeLessThanOrEqual(geometry.clientWidth + 1);

    if (path === './' || path === './football.html') {
      await page.waitForTimeout(1500);
      const metrics = await page.evaluate(() => {
        const navigation = performance.getEntriesByType('navigation')[0];
        const resources = performance.getEntriesByType('resource');
        return {
          domContentLoadedMs: Math.round(navigation?.domContentLoadedEventEnd || 0),
          loadEventEndMs: Math.round(navigation?.loadEventEnd || 0),
          resourceCount: resources.length,
          transferredBytes: resources.reduce((sum, entry) => sum + (entry.transferSize || 0), 0),
          largestContentfulPaintMs: Math.round(window.__tpLcp || 0)
        };
      });
      measurements.push({ page: path, ...metrics });
    }
  }

  const firstPartyConsoleErrors = consoleErrors.filter(item => item.url.startsWith(origin));
  console.log('LIVE_RELEASE_QA', JSON.stringify({
    viewport: '390x844',
    pagesChecked: pages.length,
    navigationOrder: tabs.map(tab => tab.label),
    performance: measurements,
    consoleErrorCount: consoleErrors.length,
    firstPartyConsoleErrors,
    pageErrors,
    firstPartyFailures
  }));

  expect(pageErrors, 'uncaught browser page errors').toEqual([]);
  expect(firstPartyConsoleErrors, 'first-party console errors').toEqual([]);
  expect(firstPartyFailures, 'failed first-party requests').toEqual([]);
});


test('live Home anime and Hidden Gems rails load real titles and posters', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('./', { waitUntil: 'domcontentloaded' });

  const rails = ['tp-ent-anime', 'tp-ent-gems', 'tp-ent-latest'];
  for (const id of rails) {
    const rail = page.locator('#' + id);
    await expect(rail, id + ' section').toBeVisible();
    await expect.poll(async () => rail.locator('.tp-ent-card').count(), {
      message: id + ' should render catalogue titles',
      timeout: 30000
    }).toBeGreaterThan(0);
    const cards = rail.locator('.tp-ent-card');
    await expect(cards.first().locator('h3')).not.toBeEmpty();
    await expect.poll(async () => cards.locator('img').evaluateAll(images =>
      images.filter(image => image.complete && image.naturalWidth > 0).length
    ), {
      message: id + ' should display at least one working poster',
      timeout: 15000
    }).toBeGreaterThan(0);
  }
});

test('live mobile navigation opens all six destinations', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  for (let i = 0; i < tabs.length; i++) {
    await page.goto('./', { waitUntil: 'domcontentloaded' });
    const nav = page.locator('nav.tp-bottom-nav');
    await expect(nav).toBeVisible({ timeout: 20000 });
    await nav.locator('a').nth(i).click();
    await page.waitForURL(url => url.pathname === tabs[i].path);
    await expect(page.locator('nav.tp-bottom-nav')).toBeVisible();
  }
});


test('live desktop layout fits a 1365x900 viewport across the main sections', async ({ page }) => {
  await page.setViewportSize({ width: 1365, height: 900 });
  const desktopPages = pages;

  for (const path of desktopPages) {
    const response = await page.goto(path, { waitUntil: 'domcontentloaded', timeout: 45000 });
    expect(response && response.status(), path).toBe(200);
    await page.waitForTimeout(250);

    const geometry = await page.evaluate(() => {
      const visibleNavs = [...document.querySelectorAll('header nav, .shorts-main-nav, .wa-main-nav, .profile-main-nav')]
        .filter(element => {
          const style = getComputedStyle(element);
          return style.display !== 'none' && style.visibility !== 'hidden';
        })
        .map(element => {
          const rect = element.getBoundingClientRect();
          return { left: rect.left, right: rect.right };
        });
      return {
        viewportWidth: window.innerWidth,
        documentWidth: document.documentElement.scrollWidth,
        bodyWidth: document.body.scrollWidth,
        visibleNavs
      };
    });

    expect(geometry.documentWidth, path).toBeLessThanOrEqual(geometry.viewportWidth + 1);
    expect(geometry.bodyWidth, path).toBeLessThanOrEqual(geometry.viewportWidth + 1);
    for (const nav of geometry.visibleNavs) {
      expect(nav.left, path).toBeGreaterThanOrEqual(0);
      expect(nav.right, path).toBeLessThanOrEqual(geometry.viewportWidth + 1);
    }
  }
});
