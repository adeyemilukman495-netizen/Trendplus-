const { test, expect } = require('@playwright/test');

const tabs = [
  { label: 'Home', href: './', path: '/' },
  { label: 'Discover', href: './discover.html', path: '/discover.html' },
  { label: 'Shorts', href: './shorts.html', path: '/shorts.html' },
  { label: 'Community', href: './community.html', path: '/community.html' },
  { label: 'Football', href: './football.html', path: '/football.html' },
  { label: 'Profile', href: './profile.html', path: '/profile.html' }
];

const pages = [
  '/', '/discover.html', '/shorts.html', '/community.html',
  '/football.html', '/profile.html', '/trending.html', '/rising.html'
];

test('six-destination tile navigation is consistent and fits a 390px mobile viewport on every main page', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });

  for (const path of pages) {
    await page.goto(path, { waitUntil: 'domcontentloaded' });
    const nav = page.locator('nav.tp-bottom-nav');
    await expect(nav).toBeVisible();

    const links = nav.locator('a');
    await expect(links).toHaveCount(6);
    await expect(nav.locator('small')).toHaveText(tabs.map(tab => tab.label));

    for (let i = 0; i < tabs.length; i++) {
      await expect(links.nth(i)).toHaveAttribute('href', tabs[i].href);
    }

    const geometry = await nav.evaluate(element => {
      const rect = element.getBoundingClientRect();
      const linkRects = [...element.querySelectorAll('a')].map(link => {
        const box = link.getBoundingClientRect();
        return { left: box.left, right: box.right };
      });
      return {
        fixed: getComputedStyle(element).position === 'fixed',
        columns: getComputedStyle(element).gridTemplateColumns.split(' ').length,
        rows: getComputedStyle(element).gridTemplateRows.split(' ').length,
        left: rect.left,
        right: rect.right,
        bottom: rect.bottom,
        width: rect.width,
        clientWidth: element.clientWidth,
        scrollWidth: element.scrollWidth,
        linkRects,
        viewportWidth: window.innerWidth,
        viewportHeight: window.innerHeight
      };
    });

    expect(geometry.fixed, path).toBeTruthy();
    expect(geometry.columns, path).toBe(4);
    expect(geometry.rows, path).toBe(2);
    expect(geometry.left, path).toBeGreaterThanOrEqual(0);
    expect(geometry.right, path).toBeLessThanOrEqual(geometry.viewportWidth);
    expect(geometry.bottom, path).toBeLessThanOrEqual(geometry.viewportHeight + 1);
    expect(geometry.scrollWidth, path).toBeLessThanOrEqual(geometry.clientWidth + 1);
    for (const box of geometry.linkRects) {
      expect(box.left, path).toBeGreaterThanOrEqual(geometry.left - 1);
      expect(box.right, path).toBeLessThanOrEqual(geometry.right + 1);
    }
  }
});

test('all six primary navigation destinations open the matching page from mobile navigation', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  for (const tab of tabs) {
    await page.goto('/', { waitUntil: 'domcontentloaded' });
    const nav = page.locator('nav.tp-bottom-nav');
    await expect(nav).toBeVisible();
    await nav.locator('a').nth(tabs.indexOf(tab)).click();
    await expect(page).toHaveURL(new RegExp(tab.path.replace(/[.*+?^${}()|[\]\\]/g, '\\\\    if (tab.label === 'Earn') {
      await expect(page).toHaveURL(/welcome\.html\?next=%2Fearn\.html$/);
    } else {
      await expect(page).toHaveURL(new RegExp(tab.path.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '$'));
    }
    await expect(page.locator('nav.tp-bottom-nav')).toBeVisible();') + '
  }
});
));
    await expect(page.locator('nav.tp-bottom-nav')).toBeVisible();
  }
});
