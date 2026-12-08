import { test, expect } from '@playwright/test';
import { createHash } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { resumes, pages, removedRoute, tracking } from '../scripts/assertions.mjs';
import { checkBudgets } from '../scripts/check-budgets.mjs';
import { root } from '../scripts/toolchain.mjs';

const widths = [320, 390, 768, 1024, 1440];
const heights = { 320: 800, 390: 844, 768: 1024, 1024: 768, 1440: 900 };
async function expectFocusRing(control) {
  await expect(control).toBeFocused();
  const outline = await control.evaluate(element => {
    const style = getComputedStyle(element);
    return { style: style.outlineStyle, width: parseFloat(style.outlineWidth) };
  });
  expect(outline.style, 'El control enfocado necesita un contorno visible').not.toBe('none');
  expect(outline.width, 'El contorno de foco debe medir al menos 2px').toBeGreaterThanOrEqual(2);
}
for (const language of pages) {
  for (const width of widths) {
    for (const theme of ['light', 'dark']) {
      test(`${language.language} ${width}px ${theme}`, async ({ browser, baseURL }, testInfo) => {
        const context = await browser.newContext({ viewport: { width, height: heights[width] }, colorScheme: theme, reducedMotion: 'reduce', serviceWorkers: 'block' });
        await context.addInitScript(value => localStorage.setItem('portfolio-theme', value), theme);
        const page = await context.newPage();
        const failures = [];
        const resources = new Set();
        await context.route('**/*', async route => {
          const url = new URL(route.request().url());
          if (url.origin !== baseURL && ['http:', 'https:'].includes(url.protocol)) {
            failures.push(`Solicitud externa: ${url.href}`);
            await route.abort();
          } else await route.continue();
        });
        page.on('pageerror', error => failures.push(error.message));
        page.on('response', response => {
          const url = new URL(response.url());
          if (response.status() >= 400) failures.push(`HTTP ${response.status()}: ${url.pathname}`);
          if (url.origin === baseURL) resources.add(url.pathname);
          if (tracking.test(url.href)) failures.push(`Seguimiento: ${url.href}`);
        });
        try {
          const response = await page.goto(`${baseURL}${language.path}`, { waitUntil: 'networkidle' });
          expect(response.status()).toBe(200);
          await expect(page.locator('html')).toHaveAttribute('lang', language.language);
          await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
          // First Tab must expose a usable skip link, then move focus to the main landmark.
          await page.keyboard.press('Tab');
          const skip = page.locator(':focus');
          await expect(skip).toHaveAttribute('href', '#main-content');
          await expect(skip).toBeVisible();
          await page.keyboard.press('Enter');
          await expect(page.locator('#main-content')).toBeFocused();

          const toggler = page.locator('#navbar-toggler');
          if (await toggler.isVisible()) {
            await toggler.focus();
            await page.keyboard.press('Enter');
            await expectFocusRing(toggler);
            await expect(toggler).toHaveAttribute('aria-expanded', 'true');
            await expect(page.locator('#top-nav-items')).toBeVisible();
          }
          const themeToggle = page.locator('[data-theme-toggle]');
          await expect(themeToggle).toHaveAccessibleName(/\S+/);
          await themeToggle.focus();
          await page.keyboard.press('Space');
          await expect(page.locator('html')).toHaveAttribute('data-theme', theme === 'dark' ? 'light' : 'dark');
          await expect(themeToggle).toHaveAttribute('aria-pressed', theme === 'dark' ? 'false' : 'true');
          await page.keyboard.press('Space');
          await expect(page.locator('html')).toHaveAttribute('data-theme', theme);

          const languageToggle = page.locator('#languageSelector');
          await languageToggle.focus();
          await page.keyboard.press('Enter');
          for (const target of pages) {
            const link = page.locator(`[data-language="${target.language}"]`);
            await expect(link).toBeVisible();
            const href = await link.getAttribute('href');
            expect(new URL(href, baseURL).pathname).toBe(target.path);
          }
          await page.keyboard.press('Escape');
          if (await toggler.isVisible()) {
            await toggler.click();
            await expect(toggler).toHaveAttribute('aria-expanded', 'false');
          }

          for (const name of ['skills', 'projects']) {
            const section = page.locator(`#${name}`);
            const group = page.locator(`[data-filter-group="${name}"]`);
            const buttons = group.locator('button[data-filter]');
            expect(await buttons.count()).toBeGreaterThan(1);
            for (const button of await buttons.all()) {
              const filter = await button.getAttribute('data-filter');
              await button.scrollIntoViewIfNeeded();
              await button.focus();
              await page.keyboard.press('Enter');
              await expectFocusRing(button);
              await expect(button).toHaveAttribute('aria-pressed', 'true');
              await expect(group.locator('button[aria-pressed="true"]')).toHaveCount(1);
              for (const card of await section.locator('[data-categories]').all()) {
                const categories = (await card.getAttribute('data-categories')).split(/\s+/);
                const visible = ['all', '*', 'All'].includes(filter) || categories.includes(filter);
                if (visible) await expect(card).toBeVisible();
                else await expect(card).toBeHidden();
              }
            }
            const reset = buttons.filter({ hasText: /^(All|Todos|Toutes|Tous)$/i });
            if (await reset.count()) await reset.first().click();
            else await buttons.first().click();
          }
          const resume = page.locator('a[data-resume]');
          const href = await resume.getAttribute('href');
          expect(new URL(href, baseURL).pathname).toBe(`/files/${resumes[language.language].file}`);
          const pdf = await context.request.get(new URL(href, baseURL).href);
          expect(pdf.status()).toBe(200);
          expect(pdf.headers()['content-type']).toContain('application/pdf');
          expect(createHash('sha256').update(await pdf.body()).digest('hex')).toBe(resumes[language.language].sha256);

          // Traverse the whole page so lazy images and off-screen resources enter the budget.
          await page.evaluate(async () => {
            for (let top = 0; top < document.documentElement.scrollHeight; top += window.innerHeight * 0.8) {
              window.scrollTo(0, top);
              await new Promise(resolve => setTimeout(resolve, 35));
            }
            await document.fonts.ready;
            await Promise.all([...document.images].map(image => image.decode().catch(() => {})));
          });
          await page.waitForLoadState('networkidle');
          expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), 'Desbordamiento horizontal').toBe(true);
          const clippedBadges = await page.locator('.circular-progress-value').evaluateAll(items => items
            .filter(item => item.scrollWidth > item.clientWidth || item.scrollHeight > item.clientHeight)
            .map(item => ({ text: item.textContent.trim(), width: [item.scrollWidth, item.clientWidth], height: [item.scrollHeight, item.clientHeight] })));
          expect(clippedBadges, 'Las etiquetas de habilidades deben caber completas en sus círculos').toEqual([]);
          const images = await page.locator('img').evaluateAll(items => items.filter(image => !image.complete || image.naturalWidth === 0).map(image => image.src));
          expect(images, 'Imágenes rotas').toEqual([]);
          for (const control of await page.locator('button').all()) {
            if (await control.isVisible()) await expect(control).toHaveAccessibleName(/\S+/);
          }
          expect(await page.locator('[tabindex]').evaluateAll(items => items.some(item => Number(item.getAttribute('tabindex')) > 0))).toBe(false);
          const ownLinks = await page.locator('a[href]').evaluateAll(items => items.map(item => item.getAttribute('href')));
          expect(ownLinks.some(value => {
            const url = new URL(value, baseURL);
            return url.origin === baseURL && removedRoute.test(url.pathname);
          })).toBe(false);
          expect(failures).toEqual([]);
          const inlineScripts = await page.locator('script:not([src])').allTextContents();
          const budget = await checkBudgets({ directory: join(root, '.cache/preview'), resources: [...resources], inlineScripts });
          await testInfo.attach('budget.json', { body: JSON.stringify(budget, null, 2), contentType: 'application/json' });
          await page.evaluate(() => window.scrollTo(0, 0));
          const folder = join(root, 'test-results/screenshots');
          await mkdir(folder, { recursive: true });
          const name = `${language.language}-${width}-${theme}`;
          await page.screenshot({ path: join(folder, `${name}.png`), fullPage: true, animations: 'disabled' });
          await writeFile(join(folder, `${name}.json`), JSON.stringify(budget, null, 2));
        } finally { await context.close(); }
      });
    }
  }
}
test('las rutas retiradas responden 404', async ({ request }) => {
  for (const route of ['/posts/', '/notes/', '/bn/', '/search/', '/es/posts/', '/fr/notes/', '/no-existe-portfolio-check/']) {
    const response = await request.get(route);
    expect(response.status(), route).toBe(404);
  }
});
