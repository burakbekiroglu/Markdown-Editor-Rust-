import { svelte } from '@sveltejs/vite-plugin-svelte';
import { configDefaults, defineConfig } from 'vitest/config';

// Svelte bileşenleri tarayıcı derlemesini gerektirir; testler Node altında
// çalıştığı için `svelte` paketinin `browser` koşulu ayrıca eklenir. Aksi
// halde `mount(...)` sunucu derlemesinden gelir ve kullanılamaz.
export default defineConfig({
  plugins: [svelte()],
  resolve: { conditions: ['browser'] },
  // `.wrongstack` altındaki ajan çalışma kopyaları projenin testleri değildir;
  // taranırlarsa aynı testler onlarca kez çalışıp yanlış kırmızı üretir.
  test: {
    exclude: [...configDefaults.exclude, '.wrongstack/**'],
  },
});
