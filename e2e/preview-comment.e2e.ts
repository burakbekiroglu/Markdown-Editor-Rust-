import { expect, test } from '@playwright/test';

import { installMockTauri, type MockTauriFixture } from './mock-tauri';

const fixture: MockTauriFixture = {
  root: 'C:\\mock\\notes',
  files: {
    'README.md': [
      '<!-- Small behavior changes use TEMPLATE-mini.md — brevity is sanctioned, discipline is not. -->',
      '<!-- Write the content in the document language from AGENTS.md. Headings, field labels and Status values stay English: scripts/doctor and the segment entry checks read them. -->',
      '',
      '# Başlık',
      '',
      'Görünür metin.',
      '',
      '```html',
      '<!-- kod içinde kalmalı -->',
      '```',
    ].join('\n'),
  },
};

test('HTML comments stay out of the preview but survive inside code', async ({ page }) => {
  await page.addInitScript(installMockTauri, fixture);
  await page.goto('/');
  await page.locator('.empty-action').click();
  await page.getByRole('treeitem', { name: /README\.md/ }).first().click();
  await page.waitForTimeout(1200);

  const pane = page.locator('.preview-pane');
  const text = await pane.innerText();

  expect(text).not.toContain('TEMPLATE-mini');
  expect(text).not.toContain('AGENTS.md');
  expect(text).toContain('Başlık');
  expect(text).toContain('Görünür metin.');
  // Kod bloğu içindeki yorum korunur.
  expect(text).toContain('kod içinde kalmalı');
});
