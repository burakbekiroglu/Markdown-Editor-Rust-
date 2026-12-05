// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { get } from 'svelte/store';
import { flushSync, mount, unmount } from 'svelte';

import ThemeToggle from './ThemeToggle.svelte';
import { setThemeMode, themeMode, THEME_MODE_KEY } from './theme';

let cleanup: (() => void) | null = null;

function noMedia(): MediaQueryList {
  return {
    matches: false,
    addEventListener: () => {},
    removeEventListener: () => {},
  } as unknown as MediaQueryList;
}

function render(): void {
  const target = document.createElement('div');
  document.body.append(target);

  const component = mount(ThemeToggle, { target });
  flushSync();

  cleanup = () => {
    unmount(component);
    target.remove();
  };
}

function button(label: string): HTMLButtonElement {
  const match = Array.from(document.querySelectorAll('button')).find(
    (element) => element.textContent?.trim() === label,
  );
  if (!match) throw new Error(`buton bulunamadı: ${label}`);
  return match;
}

function click(element: Element): void {
  flushSync(() => {
    element.dispatchEvent(new MouseEvent('click', { bubbles: true }));
  });
}

function pressed(): Record<string, boolean> {
  return Object.fromEntries(
    Array.from(document.querySelectorAll('button')).map((element) => [
      element.textContent?.trim() ?? '',
      element.getAttribute('aria-pressed') === 'true',
    ]),
  );
}

beforeEach(() => {
  window.matchMedia = (() => noMedia()) as unknown as typeof window.matchMedia;
  setThemeMode('system');
  try {
    localStorage.clear();
  } catch {
    // Depolama yoksa temizlenecek bir şey de yok.
  }
});

afterEach(() => {
  cleanup?.();
  cleanup = null;
  document.body.innerHTML = '';
});

describe('ThemeToggle', () => {
  it('üç modu da etiketli ve gruplanmış olarak sunar', () => {
    render();

    expect(document.querySelector('[role="group"]')?.getAttribute('aria-label')).toBe('Tema modu');
    expect(button('Sistem')).toBeInstanceOf(HTMLButtonElement);
    expect(button('Açık')).toBeInstanceOf(HTMLButtonElement);
    expect(button('Koyu')).toBeInstanceOf(HTMLButtonElement);
    for (const element of document.querySelectorAll('button')) {
      expect(element.getAttribute('type')).toBe('button');
    }
  });

  it('etkin modu aria-pressed ile işaretler', () => {
    render();
    expect(pressed()).toEqual({ Sistem: true, Açık: false, Koyu: false });

    setThemeMode('dark');
    flushSync();
    expect(pressed()).toEqual({ Sistem: false, Açık: false, Koyu: true });
  });

  it('bir moda tıklamak depoyu, kalıcılığı ve işareti günceller', () => {
    render();

    click(button('Açık'));

    expect(get(themeMode)).toBe('light');
    expect(localStorage.getItem(THEME_MODE_KEY)).toBe('light');
    expect(button('Açık').getAttribute('aria-pressed')).toBe('true');
    expect(button('Sistem').getAttribute('aria-pressed')).toBe('false');
  });
});
