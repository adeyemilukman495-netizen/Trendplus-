const { test, expect } = require('@playwright/test');

test.use({ viewport: { width: 390, height: 844 } });

test('Shorts feed batches follow state and uses it without per-card auth lookups', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.route('**/supabase-js@2*', route => route.fulfill({
    contentType: 'application/javascript',
    body: `
      window.__shortCalls = { currentUser: 0, followsReads: 0, followsWrites: [], writes: [] };
      const sample = [
        {id:'short-1',title:'Following creator clip',caption:'',category:'Anime',author_id:'creator-2',created_at:'2026-12-02T00:00:00Z',video_url:'https://example.test/one.mp4',visibility:'public',allow_comments:true,allow_download:true,profiles:{display_name:'Creator Two',username:'creator2',bio:'Anime fan'},short_likes:[{count:4}]},
        {id:'short-2',title:'New creator clip',caption:'',category:'Movies',author_id:'creator-3',created_at:'2026-12-01T00:00:00Z',video_url:'https://example.test/two.mp4',visibility:'public',allow_comments:true,allow_download:true,profiles:{display_name:'Creator Three',username:'creator3',bio:'Film fan'},short_likes:[{count:1}]}
      ];
      function result(table, selection) {
        if (table === 'shorts') return {data:sample,error:null};
        if (table === 'follows') return {data:[{followed_id:'creator-3'}],error:null};
        return {data:[],error:null};
      }
      function query(table) {
        const q = {
          selection:'',
          select(columns){this.selection=columns;if(table==='follows')window.__shortCalls.followsReads++;return this;},
          eq(){return this;}, in(){return this;}, order(){return this;},
          limit(){return Promise.resolve(result(table,this.selection));},
          maybeSingle(){return Promise.resolve({data:null,error:null});},
          insert(payload){window.__shortCalls.writes.push({table,payload});if(table==='follows')window.__shortCalls.followsWrites.push(payload);return Promise.resolve({error:null});},
          delete(){return this;}, update(){return this;},
          then(resolve,reject){return Promise.resolve(result(table,this.selection)).then(resolve,reject);}
        };
        return q;
      }
      window.supabase = {createClient:()=>({
        auth:{getUser:async()=>{window.__shortCalls.currentUser++;return {data:{user:{id:'viewer-1'}},error:null}}},
        from:query,
        storage:{from:()=>({createSignedUrl:async()=>({data:{signedUrl:'https://example.test/signed.mp4'},error:null})})}
      })};
    `
  }));
  await page.route('**/supabase-config.js*', route => route.fulfill({
    contentType:'application/javascript',
    body:"window.TRENDPULSE_SUPABASE_URL='https://example.supabase.co';window.TRENDPULSE_SUPABASE_PUBLISHABLE_KEY='test-key';"
  }));
  await page.route('**/auth-gate.js*', route => route.fulfill({contentType:'application/javascript',body:"document.documentElement.classList.remove('tp-auth-checking');"}));
  for (const file of ['analytics.js','pulse-assistant.js','notifications.js']) {
    await page.route('**/' + file + '*', route => route.fulfill({contentType:'application/javascript',body:''}));
  }
  await page.route('https://example.test/*.mp4', route => route.fulfill({status:204,body:''}));
  await page.goto('/shorts.html', {waitUntil:'domcontentloaded'});

  await expect(page.locator('.short-slide')).toHaveCount(2);
  await expect(page.locator('.short-slide').nth(0).locator('.short-follow')).toHaveText('＋ Follow');
  await expect(page.locator('.short-slide').nth(1).locator('.short-follow')).toHaveText('✓ Following');

  const initialCalls = await page.evaluate(() => window.__shortCalls);
  expect(initialCalls.currentUser).toBe(1);
  expect(initialCalls.followsReads).toBe(1);

  const firstCard = page.locator('.short-slide').nth(0);
  await firstCard.scrollIntoViewIfNeeded();
  await expect(firstCard.locator('.short-follow')).toBeVisible();
  await firstCard.locator('.short-follow').click();
  await expect(firstCard.locator('.short-follow')).toHaveText('✓ Following');

  const layoutDebug = await page.evaluate(() => { const rect = el => {const r=el.getBoundingClientRect(),s=getComputedStyle(el);return {x:r.x,y:r.y,width:r.width,height:r.height,display:s.display,visibility:s.visibility,zIndex:s.zIndex,bottom:s.bottom}};return {viewport:{w:innerWidth,h:innerHeight},app:rect(document.querySelector('.shorts-app')),feed:rect(document.querySelector('#content')),slide:rect(document.querySelector('.short-slide')),actions:rect(document.querySelector('.short-actions')),like:rect(document.querySelector('.short-action')),topbar:rect(document.querySelector('.shorts-topbar')),switch:rect(document.querySelector('.shorts-feed-switch')),dock:rect(document.querySelector('.shorts-bottom'))}; });
  console.log('SHORTS LAYOUT DEBUG', JSON.stringify(layoutDebug));
  await expect(firstCard.locator('.short-action').first()).toBeVisible();
  await firstCard.locator('.short-action').first().click();
  await expect(firstCard.locator('.short-action').first()).toContainText('5 Likes');
  await firstCard.locator('.short-save-action').click();
  await expect(firstCard.locator('.short-save-action')).toContainText('Saved');

  const afterActions = await page.evaluate(() => window.__shortCalls);
  expect(afterActions.followsWrites).toHaveLength(1);
  expect(afterActions.followsWrites[0].followed_id).toBe('creator-2');
  expect(afterActions.writes.some(write => write.table === 'short_likes')).toBeTruthy();
  expect(afterActions.writes.some(write => write.table === 'short_watchlist')).toBeTruthy();

  await page.locator('[data-short-feed="following"]').click();
  await expect(page.locator('.short-slide')).toHaveCount(1);
  await expect(page.locator('.short-slide').first()).toContainText('New creator clip');
  await page.locator('[data-short-feed="foryou"]').click();
  await expect(page.locator('.short-slide')).toHaveCount(2);
});
