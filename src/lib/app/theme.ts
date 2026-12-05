/**
 * Sistem teması eşitlemesi.
 *
 * İki kaynak aynı `data-theme` özniteliğini besler: `prefers-color-scheme`
 * medya sorgusu (tarayıcı/WebView2 varsayılanı) ve Tauri'nin pencere tema
 * olayı. CSS'te medya sorgusu tek başına da doğru token setini seçer; öznitelik
 * çalışma anında gelen değişimi uygular. Bu modül ağır bağımlılık içermez;
 * Tauri olay API'si yalnızca ihtiyaç anında dinamik `import()` ile yüklenir.
 */

import { get, writable } from 'svelte/store';

export type Theme = 'light' | 'dark';

/** Kullanıcının tema tercihi; `system` işletim sistemi tercihini izler. */
export type ThemeMode = 'system' | 'light' | 'dark';

/** Segmented denetimin sırası; klavye gezinmesi ve testler bu diziyi izler. */
export const THEME_MODES: readonly ThemeMode[] = ['system', 'light', 'dark'];

/** Tercihin `localStorage` anahtarı; değer `ThemeMode` metnidir. */
export const THEME_MODE_KEY = 'md-editor:theme-mode';

/** Medya sorgusu sonucunu temaya çevirir. */
export function themeFromMedia(prefersLight: boolean): Theme {
  return prefersLight ? 'light' : 'dark';
}

/** Tauri olay yükü güvenilmeyen veridir; tanınmayan değer yok sayılır. */
export function themeFromTauri(value: unknown): Theme | null {
  return value === 'light' || value === 'dark' ? value : null;
}

/** Tercih modunu, verilen sistem tercihine göre somut temaya çözer. */
export function resolveTheme(mode: ThemeMode, systemPrefersLight: boolean): Theme {
  return mode === 'system' ? themeFromMedia(systemPrefersLight) : mode;
}

/** Depodan gelen değer güvenilmeyen veridir; tanınmayan mod `null` döner. */
export function parseThemeMode(value: unknown): ThemeMode | null {
  return value === 'system' || value === 'light' || value === 'dark' ? value : null;
}

/** Depo erişimi için gereken en küçük yüzey; testler sahte bir depo verebilir. */
export type ThemeModeStorage = Pick<Storage, 'getItem' | 'setItem'>;

/** Kayıtlı tercihi okur; geçersiz veya erişilemezse `null`. */
export function readStoredMode(storage: ThemeModeStorage): ThemeMode | null {
  try {
    return parseThemeMode(storage.getItem(THEME_MODE_KEY));
  } catch {
    return null;
  }
}

/** Tercihi yazar; kota/kapalı depolama sessizce yok sayılır (oturumluk tercih). */
export function writeStoredMode(storage: ThemeModeStorage, mode: ThemeMode): void {
  try {
    storage.setItem(THEME_MODE_KEY, mode);
  } catch {
    // Yazma başarısız olsa da tema bu oturumda uygulanmaya devam eder.
  }
}

/** `localStorage` yoksa veya erişim engelliyse `null`. */
function safeStorage(): ThemeModeStorage | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null;
  }
}

/** Sistem tercihi; DOM yoksa güvenli varsayılan olarak koyu kabul edilir. */
function systemPrefersLight(): boolean {
  try {
    return typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function'
      ? window.matchMedia('(prefers-color-scheme: light)').matches
      : false;
  } catch {
    return false;
  }
}

function createThemeModeStore() {
  const storage = safeStorage();
  const initial = readStoredMode(storage ?? { getItem: () => null, setItem: () => {} }) ?? 'system';
  const { subscribe, set } = writable<ThemeMode>(initial);

  function setThemeMode(mode: ThemeMode): void {
    set(mode);
    if (storage) writeStoredMode(storage, mode);
    if (typeof document !== 'undefined') applyTheme(resolveTheme(mode, systemPrefersLight()));
  }

  return {
    subscribe,
    set: setThemeMode,
    update(fn: (value: ThemeMode) => ThemeMode): void {
      setThemeMode(fn(get({ subscribe })));
    },
  };
}

/**
 * Tema tercihi deposu. `$themeMode` ile abone olunur; `setThemeMode` (veya
 * `themeMode.set`) tercihi yazar ve temayı hemen uygular.
 */
export const themeMode = createThemeModeStore();

/** Tercihi kalıcılaştırır ve temayı hemen uygular. */
export const setThemeMode = themeMode.set;

/** `applyTheme` için gereken en küçük yüzey; testler sahte bir kök verebilir. */
export interface ThemeTarget {
  dataset: { theme?: string };
}

/**
 * Temayı kök elemana yazar. CSS `:root[data-theme=...]` kuralları ve
 * `color-scheme` bu özniteliği izler.
 *
 * `dataset.theme` kullanılır: `dataset['data-theme']` gibi tire içeren bir
 * anahtar DOMStringMap üzerinde `SyntaxError` fırlatır ve çağıran `onMount`
 * zincirini keser.
 */
export function applyTheme(theme: Theme, root: ThemeTarget = document.documentElement): void {
  root.dataset.theme = theme;
}

/** Medya sorgusunun ihtiyaç duyulan tek yüzeyi; testler sahte bir kaynak verebilir. */
export interface MediaQuerySource {
  (query: string): { matches: boolean };
}

/**
 * Sistem tercihini dinleyici kurmadan uygular.
 *
 * `main.ts` bunu montajdan **önce** çağırır: ilk kare koyu varsayılanla boyanıp
 * ardından açığa dönmez (tema kırpışması yok). `startThemeSync` aynı çözümlemeyi
 * dinleyicilerle sürdürür.
 */
export function applySystemTheme(
  root: ThemeTarget = document.documentElement,
  matchMedia: MediaQuerySource = (query) => window.matchMedia(query),
): void {
  applyTheme(themeFromMedia(matchMedia('(prefers-color-scheme: light)').matches), root);
}

/**
 * Montajdan önce kayıtlı tercihi uygular.
 *
 * `main.ts` bunu ilk kare boyanmadan çağırır; kullanıcı açık tema seçtiyse
 * sistem koyu olsa bile ilk kare açık boyanır (tema kırpışması yok).
 */
export function applyInitialTheme(
  root: ThemeTarget = document.documentElement,
  matchMedia: MediaQuerySource = (query) => window.matchMedia(query),
): void {
  const prefersLight = matchMedia('(prefers-color-scheme: light)').matches;
  applyTheme(resolveTheme(get(themeMode), prefersLight), root);
}

/**
 * Tema eşitlemesini başlatır ve mevcut modu hemen uygular.
 *
 * `system` modunda hem `prefers-color-scheme` medya sorgusu hem Tauri pencere
 * tema olayı izlenir. `light`/`dark` modlarında sistem değişimleri yok sayılır;
 * tema yalnızca `setThemeMode` ile değişir. Dönen fonksiyon tüm dinleyicileri
 * kaldırır; bileşen yok olduğunda çağrılır.
 */
export function startThemeSync(): () => void {
  if (typeof window === 'undefined' || typeof document === 'undefined') return () => {};

  const media = window.matchMedia('(prefers-color-scheme: light)');
  const isSystem = (): boolean => get(themeMode) === 'system';

  // Medya değişimi yalnızca sistem modunda uygulanır; açık tema seçiliyken
  // işletim sistemi tercihi değişse bile kullanıcı seçimi korunur.
  const syncFromMedia = (): void => {
    if (isSystem()) applyTheme(themeFromMedia(media.matches));
  };

  // Depo değişimleri (kullanıcı seçimi) anında uygulanır.
  const unsubscribe = themeMode.subscribe((mode) =>
    applyTheme(resolveTheme(mode, media.matches)),
  );
  media.addEventListener('change', syncFromMedia);

  let stopTauri: (() => void) | null = null;
  let cancelled = false;

  void import('@tauri-apps/api/event')
    .then(({ listen, TauriEvent }) =>
      // Pencereye hedefli `tauri://theme-changed` olayı, hedefsiz (Any)
      // dinleyicilere de teslim edilir; böylece `@tauri-apps/api/window`
      // modülünün (~21 KB ham) ilk yük paketine girmesi gerekmez.
      listen<unknown>(TauriEvent.WINDOW_THEME_CHANGED, ({ payload }) => {
        const theme = themeFromTauri(payload);
        if (theme !== null && isSystem()) applyTheme(theme);
      }),
    )
    .then((unlisten) => {
      if (cancelled) unlisten();
      else stopTauri = unlisten;
    })
    .catch(() => {
      // Tarayıcıda veya olay izni yoksa pencere teması olayı kurulamaz;
      // medya sorgusu tek başına doğru temayı üretmeye devam eder.
    });

  return () => {
    cancelled = true;
    unsubscribe();
    media.removeEventListener('change', syncFromMedia);
    stopTauri?.();
    stopTauri = null;
  };
}
