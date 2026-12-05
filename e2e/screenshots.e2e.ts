import { expect, test } from '@playwright/test';

import { installMockTauri, type MockTauriFixture } from './mock-tauri';

/**
 * README için ekran görüntüleri.
 *
 * Sahte Tauri köprüsüyle gerçek arayüz çalıştırılır; çıktılar
 * `docs/screenshots/` altına yazılır ve README bunları gömer.
 */

const fixture: MockTauriFixture = {
  root: 'C:\\mock\\notes',
  files: {
    'README.md': [
      '# Markdown Editor',
      '',
      'Live preview, tabs and a formatting toolbar.',
      '',
      '## Features',
      '',
      '- Atomic saves with conflict detection',
      '- External change watcher',
      '- Light and dark themes',
      '',
      '| Shortcut | Action |',
      '| --- | --- |',
      '| Ctrl+S | Save |',
      '| Ctrl+P | Quick open |',
      '',
      '> Drop a `.md` file onto the window to preview it instantly.',
      '',
      '```ts',
      'const editor = mount(App, { target });',
      '```',
      '',
    ].join('\n'),
    'docs/guide.md': '# Guide\n\nStep by step.\n',
    'docs/advanced/tips.md': '# Tips\n\nAdvanced tips.\n',
  },
};

test('README ekran görüntülerini üretir', async ({ page }) => {
  await page.addInitScript(installMockTauri, fixture);
  await page.goto('/');

  // Boş durumdan çalışma alanına geç ve bir belge aç.
  await page.locator('.empty-action').click();
  await page.getByRole('treeitem', { name: /README\.md/ }).first().click();
  await expect(page.locator('.cm-content')).toBeVisible();
  await expect(page.locator('.md-preview, .preview').first()).toBeVisible({ timeout: 10_000 }).catch(() => {});

  await page.screenshot({ path: 'docs/screenshots/editor-preview.png' });

  // Araç çubuğu ve düzenleyici sütunu.
  await page.locator('.editor-column').screenshot({ path: 'docs/screenshots/toolbar.png' });

  // Tema seçici: açık ve koyu.
  await page.getByRole('button', { name: 'Açık', exact: true }).click();
  await page.screenshot({ path: 'docs/screenshots/theme-light.png' });

  await page.getByRole('button', { name: 'Koyu', exact: true }).click();
  await page.screenshot({ path: 'docs/screenshots/theme-dark.png' });
});
