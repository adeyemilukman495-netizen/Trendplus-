const { test, expect } = require('@playwright/test');

const pages = [
  ['Home', '/index.html'],
  ['Discover', '/discover.html'],
  ['Football', '/football.html'],
  ['Shorts', '/shorts.html'],
  ['Community', '/community.html'],
  ['Earn', '/earn.html'],
  ['Profile', '/profile.html'],
];

for (const [name, path] of pages) {
  test(`${name} loads the Pulse Cinema layer on desktop and mobile`, async ({ page }) => {
    for (const viewport of [
      { width: 1440, height: 900 },
      { width: 390, height: 844 },
    ]) {
      await page.setViewportSize(viewport);
      const response = await page.goto(path, { waitUntil: 'domcontentloaded' });
      expect(response && response.ok(), `${path} should load successfully`).toBeTruthy();
      await expect(page.locator('link[href*="pulse-cinema.css"]')).toHaveCount(1);
      await expect.poll(() => page.evaluate(() =>
        getComputedStyle(document.documentElement).getPropertyValue('--pc-bg').trim()
      )).toBe('#070811');
      const layout = await page.evaluate(() => ({
        viewport: window.innerWidth,
        document: document.documentElement.scrollWidth,
        offenders: [...document.querySelectorAll('body *')].map(el => {
          const r = el.getBoundingClientRect();
          const cs = getComputedStyle(el);
          return {tag:el.tagName, id:el.id, className:typeof el.className==='string'?el.className:'', right:Math.round(r.right), left:Math.round(r.left), width:Math.round(r.width), position:cs.position, overflowX:cs.overflowX};
        }).filter(x => x.right > window.innerWidth + 1 && x.width > 0)
          .sort((a,b)=>b.right-a.right).slice(0,12),
      }));
      expect(
        layout.document,
        `${name} has horizontal overflow at ${viewport.width}px: ${JSON.stringify(layout.offenders)}`
      ).toBeLessThanOrEqual(layout.viewport + 1);
    }
  });
}
