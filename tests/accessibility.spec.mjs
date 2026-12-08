import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { pages } from '../scripts/assertions.mjs';

test.use({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });
for (const language of pages) {
  for (const theme of ['light', 'dark']) {
    test(`accesibilidad ${language.language} ${theme}`, async ({ page, context }, testInfo) => {
      await context.addInitScript(value => localStorage.setItem('portfolio-theme', value), theme);
      await page.goto(language.path, { waitUntil: 'networkidle' });
      await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
      await page.evaluate(() => document.fonts.ready);
      for (const state of ['default', 'language-menu-focused']) {
        if (state === 'language-menu-focused') {
          await page.locator('#languageSelector').focus();
          await page.keyboard.press('Enter');
          const languageLink = page.locator('[data-language]').first();
          await expect(languageLink).toBeVisible();
          await languageLink.focus();
        }
        const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze();
        await testInfo.attach(`axe-${state}.json`, { body: JSON.stringify(results, null, 2), contentType: 'application/json' });
        expect(results.violations.map(violation => ({
          id: violation.id,
          impact: violation.impact,
          description: violation.description,
          elements: violation.nodes.map(node => ({ target: node.target, reason: node.failureSummary })),
        })), state).toEqual([]);
      }
    });
  }
}
