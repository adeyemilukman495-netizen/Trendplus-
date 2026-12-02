const { test, expect } = require('@playwright/test');

test('Earn stays points-and-challenges only after service marketplace retirement', async ({ request }) => {
  const earnResponse = await request.get('/earn.html');
  expect(earnResponse.ok()).toBeTruthy();
  const earnHtml = await earnResponse.text();
  expect(earnHtml).toContain('points.js?v=20261202-mobile-nav-toggle1');
  expect(earnHtml).not.toMatch(/earn-service|service marketplace|service request|service orders/i);

  const backendResponse = await request.get('/backend-client.js');
  expect(backendResponse.ok()).toBeTruthy();
  const backendSource = await backendResponse.text();
  expect(backendSource).not.toContain('earn_services');
  expect(backendSource).not.toContain('create_service_request');
  expect(backendSource).not.toContain('transition_service_order');

  const featuresResponse = await request.get('/features.js?v=20261202-marketplace-retired1');
  expect(featuresResponse.ok()).toBeTruthy();
  const featuresSource = await featuresResponse.text();
  expect(featuresSource).not.toContain('function services()');
  expect(featuresSource).not.toContain('function earn()');
});
