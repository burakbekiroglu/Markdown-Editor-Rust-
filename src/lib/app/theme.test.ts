// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { get } from 'svelte/store';

import {
  applySystemTheme,
  applyTheme,
  parseThemeMode,
  readStoredMode,
  resolveTheme,
  setThemeMode,
  startThemeSync,
  themeFromMedia,
  themeFromTauri,
  themeMode,
  writeStoredMode,
  THEME_MODE_KEY,
  type ThemeModeStorage,
} from './theme';

function fakeStorage(initial: Record<string, string> = {}): ThemeModeStorage {
  const map = new Map(Object.entries(initial));
  return {
    getItem: (key: string) => map.get(key) ?? null,
    setItem: (key: string, value: string) => {
      map.set(key, value);
    },
  };
}

interface FakeMedia {
  matches: boolean;
  addEventListener: (type: string, listener: () => void) => void;
  removeEventListener: (type: string, listener: () => void) => void;
  setMatches: (matches: boolean) => void;
}

/** jsdom `matchMedia` sağlamaz; dinleyicileri elle tetiklenebilen bir sahte kurar. */
function installFakeMedia(initialLight: boolean): FakeMedia {
  const listeners = new Set<() => void>();
  const media: FakeMedia = {
    matches: initialLight,
    addEventListener: (_type, listener) => listeners.add(listener),
    removeEventListener: (_type, listener) => listeners.delete(listener),
    setMatches: (matches) => {
      media.matches = matches;
      for (const listener of listeners) listener();
    },
  };
  window.matchMedia = (() => media) as unknown as typeof window.matchMedia;
  return media;
}

let stopSync: (() => void) | null = null;

beforeEach(() => {
  installFakeMedia(false);
  setThemeMode('system');
  try {
    localStorage.clear();
  } catch {
    // Depolama yoksa temizlenecek bir şey de yok.
  }
});

afterEach(() => {
  stopSync?.();
  stopSync = null;
});

describe('tema çözümleme', () => {
  it('medya sorgusu sonucunu temaya çevirir', () => {
    expect(themeFromMedia(true)).toBe('light');
    expect(themeFromMedia(false)).toBe('dark');
  });

  it('Tauri yükünde yalnızca bilinen temaları kabul eder', () => {
    expect(themeFromTauri('light')).toBe('light');
    expect(themeFromTauri('dark')).toBe('dark');
    expect(themeFromTauri('system')).toBeNull();
    expect(themeFromTauri(undefined)).toBeNull();
    expect(themeFromTauri(1)).toBeNull();
  });

  it('sistem tercihini montajdan önce uygular', () => {
    const root = { dataset: {} as { theme?: string } };
    applySystemTheme(root, () => ({ matches: true }));
    expect(root.dataset.theme).toBe('light');
    applySystemTheme(root, () => ({ matches: false }));
    expect(root.dataset.theme).toBe('dark');
  });

  it('temayı kök elemanın data-theme özniteliğine yazar', () => {
    const root = { dataset: {} as { theme?: string } };
    applyTheme('light', root);
    expect(root.dataset.theme).toBe('light');
    applyTheme('dark', root);
    expect(root.dataset.theme).toBe('dark');
  });
});

describe('tema modu çözümleme', () => {
  it('sistem modu sistem tercihini, açık modlar kendi değerini döndürür', () => {
    expect(resolveTheme('system', true)).toBe('light');
    expect(resolveTheme('system', false)).toBe('dark');
    expect(resolveTheme('light', false)).toBe('light');
    expect(resolveTheme('dark', true)).toBe('dark');
  });

  it('yalnızca bilinen modları kabul eder, çöp değerlerde null döner', () => {
    expect(parseThemeMode('system')).toBe('system');
    expect(parseThemeMode('light')).toBe('light');
    expect(parseThemeMode('dark')).toBe('dark');
    expect(parseThemeMode('auto')).toBeNull();
    expect(parseThemeMode('')).toBeNull();
    expect(parseThemeMode(null)).toBeNull();
    expect(parseThemeMode(undefined)).toBeNull();
    expect(parseThemeMode(42)).toBeNull();
    expect(parseThemeMode({ mode: 'dark' })).toBeNull();
  });
});

describe('tema modu kalıcılığı', () => {
  it('yazılan modu aynı depodan geri okur', () => {
    const storage = fakeStorage();
    expect(readStoredMode(storage)).toBeNull();

    writeStoredMode(storage, 'dark');
    expect(readStoredMode(storage)).toBe('dark');
    expect(storage.getItem(THEME_MODE_KEY)).toBe('dark');

    writeStoredMode(storage, 'system');
    expect(readStoredMode(storage)).toBe('system');
  });

  it('geçersiz veya erişilemez depoyu güvenle yok sayar', () => {
    expect(readStoredMode(fakeStorage({ [THEME_MODE_KEY]: 'sepia' }))).toBeNull();

    const throwing: ThemeModeStorage = {
      getItem() {
        throw new Error('kapalı');
      },
      setItem() {
        throw new Error('kapalı');
      },
    };
    expect(readStoredMode(throwing)).toBeNull();
    expect(() => writeStoredMode(throwing, 'light')).not.toThrow();
  });

  it('setThemeMode tercihi kalıcılaştırır ve depoyu günceller', () => {
    setThemeMode('dark');
    expect(get(themeMode)).toBe('dark');
    expect(localStorage.getItem(THEME_MODE_KEY)).toBe('dark');
  });
});

describe('tema eşitlemesi', () => {
  it('sistem modu medya değişimlerini izler', () => {
    const media = installFakeMedia(false);
    setThemeMode('system');
    stopSync = startThemeSync();
    expect(document.documentElement.dataset.theme).toBe('dark');

    media.setMatches(true);
    expect(document.documentElement.dataset.theme).toBe('light');

    media.setMatches(false);
    expect(document.documentElement.dataset.theme).toBe('dark');
  });

  it('açık mod seçiliyken medya değişimlerini yok sayar', () => {
    const media = installFakeMedia(false);
    setThemeMode('dark');
    stopSync = startThemeSync();
    expect(document.documentElement.dataset.theme).toBe('dark');

    media.setMatches(true);
    expect(document.documentElement.dataset.theme).toBe('dark');

    setThemeMode('light');
    expect(document.documentElement.dataset.theme).toBe('light');
    media.setMatches(false);
    expect(document.documentElement.dataset.theme).toBe('light');
  });
});
