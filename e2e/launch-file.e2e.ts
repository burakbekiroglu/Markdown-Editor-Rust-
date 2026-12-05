import { expect, test } from '@playwright/test';

import { installMockTauri, type MockTauriFixture } from './mock-tauri';

/**
 * "Birlikte aç" regresyonu.
 *
 * Bildirilen hata: uygulama açılıyor ama dosya açılmıyordu. Sebep, soğuk
 * açılışta açılan dosyanın ardından ilk boyadan sonra çalışan oturum geri
 * yüklemesinin kökü ve sekme setini kayıtlı oturumla ezmesiydi. Bu test o
 * sırayı gerçek arayüzde doğrular: dosya açılır ve geri yükleme bittikten
 * sonra da açık kalır.
 */

const launchPath = 'C:\\mock\\notes\\README.md';

const fixture: MockTauriFixture = {
  root: 'C:\\mock\\notes',
  launchFile: launchPath,
  files: {
    'README.md': '# Açılış dosyası\n\n"Birlikte aç" ile geldi.\n',
    'docs/guide.md': '# Guide\n\nStep by step.\n',
  },
};

test('açılış dosyası sekme olarak açılır ve oturum geri yüklemesi onu silmez', async ({
  page,
}) => {
  await page.addInitScript(installMockTauri, fixture);
  await page.goto('/');

  // 1) Dosya, kökü ve içeriğiyle açılmış olmalı.
  const tab = page.getByRole('tab', { name: /README\.md/ });
  await expect(tab).toBeVisible();
  await expect(page.locator('.status-root')).toHaveText('notes');
  await expect(page.locator('.cm-content')).toContainText('Açılış dosyası');

  // 2) Oturum geri yükleme ilk boyadan sonra çalışır; sekme hâlâ açık kalmalı.
  await page.waitForTimeout(1500);
  await expect(page.getByRole('tab', { name: /README\.md/ })).toBeVisible();
  await expect(page.locator('.status-root')).toHaveText('notes');
  await expect(page.locator('.cm-content')).toContainText('Açılış dosyası');
});
