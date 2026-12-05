<script lang="ts">
  /**
   * Tema modu seçici (Sistem / Açık / Koyu).
   *
   * Global `themeMode` deposuna bağlıdır ve uygulama durumundan bağımsızdır.
   * Segmentler `aria-pressed` ile etkin seçeneği bildirir; her düğme sıradan
   * bir düğme olduğundan Tab/Enter/Space ile klavyeden kullanılabilir.
   */
  import { THEME_MODES, themeMode, setThemeMode, type ThemeMode } from './theme';

  const LABELS: Record<ThemeMode, string> = {
    system: 'Sistem',
    light: 'Açık',
    dark: 'Koyu',
  };

  const TITLES: Record<ThemeMode, string> = {
    system: 'İşletim sistemi temasını izle',
    light: 'Her zaman açık tema',
    dark: 'Her zaman koyu tema',
  };
</script>

<div class="theme-toggle" role="group" aria-label="Tema modu">
  {#each THEME_MODES as mode (mode)}
    <button
      type="button"
      aria-pressed={$themeMode === mode}
      title={TITLES[mode]}
      class:active={$themeMode === mode}
      onclick={() => setThemeMode(mode)}
    >
      {LABELS[mode]}
    </button>
  {/each}
</div>

<style>
  .theme-toggle {
    display: inline-flex;
    align-items: stretch;
    border: 1px solid var(--border);
    border-radius: 6px;
    overflow: hidden;
  }

  button {
    padding: 0.18rem 0.6rem;
    border: 0;
    border-right: 1px solid var(--border);
    background: transparent;
    color: var(--text-muted);
    font: inherit;
    font-size: 0.72rem;
    line-height: 1.5;
    cursor: pointer;
  }

  button:last-child {
    border-right: 0;
  }

  button:hover:not(.active) {
    background: var(--bg-elevated);
    color: var(--text);
  }

  button.active,
  button[aria-pressed='true'] {
    background: color-mix(in srgb, var(--accent) 22%, transparent);
    color: var(--text);
  }

  button:focus-visible {
    outline: 2px solid var(--accent);
    outline-offset: -2px;
  }

  @media (prefers-reduced-motion: reduce) {
    button {
      transition: none;
    }
  }
</style>
