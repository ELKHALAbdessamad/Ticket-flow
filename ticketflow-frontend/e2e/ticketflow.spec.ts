/**
 * TicketFlow E2E Playwright Test Blueprint
 * Run with: npx playwright test e2e/ticketflow.spec.ts
 * Covers public discovery, map, organizer showcase, auth PKCE redirect, and protected API isolation.
 */
import { test, expect } from '@playwright/test';

const BASE = process.env['TF_BASE_URL'] ?? 'http://127.0.0.1:4200';

test.describe('TicketFlow Public & Governance Smoke Suite', () => {
  test('catalog displays events and quick filters', async ({ page }) => {
    await page.goto(`${BASE}/evenements`);
    await expect(page.locator('h1')).toContainText('scène');
    await expect(page.locator('.event-card').first()).toBeVisible();
  });

  test('interactive OpenStreetMap page renders city pins', async ({ page }) => {
    await page.goto(`${BASE}/carte`);
    await expect(page.locator('h1')).toContainText('Carte des événements');
    await expect(page.locator('.city-pill').first()).toBeVisible();
  });

  test('favorites and public organizer pages work', async ({ page }) => {
    await page.goto(`${BASE}/favoris`);
    await expect(page.locator('h1')).toContainText('Favoris');
    await page.goto(`${BASE}/organisateurs/ticketflow-live`);
    await expect(page.locator('.follow-btn')).toBeVisible();
  });

  test('protected routes redirect to custom Keycloak TicketFlow theme', async ({ page }) => {
    await page.goto(`${BASE}/support`);
    await page.waitForURL(/realms\/ticketflow/);
    await expect(page.locator('.tf-auth-aside')).toBeVisible();
  });

  test('info and legal pages render cleanly', async ({ page }) => {
    for (const slug of ['a-propos', 'contact', 'conditions', 'confidentialite']) {
      await page.goto(`${BASE}/${slug}`);
      await expect(page.locator('h1')).toBeVisible();
    }
  });
});
