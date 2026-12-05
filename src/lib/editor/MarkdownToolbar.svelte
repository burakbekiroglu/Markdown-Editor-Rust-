<script lang="ts">
  /**
   * Office tarzı Markdown biçimlendirme araç çubuğu.
   *
   * Tamamen sunum katmanıdır: editör oturumunu tanımaz, yalnızca tıklanan
   * komut kimliğini `onCommand` üzerinden yukarı iletir. Durum tutmaz; bu
   * yüzden aktif/pasif biçim göstergesi yoktur (editör seçimine bağlı bir
   * gösterge istenirse çağıran taraf `aria-pressed` ekleyebilir).
   */
  import type { ToolbarCommandId } from './toolbarCommands';

  let { onCommand }: { onCommand: (id: ToolbarCommandId) => void } = $props();

  interface ToolbarButton {
    id: ToolbarCommandId;
    /** Ekran okuyucu ve ipucu metni (Türkçe). */
    label: string;
    /** Görünen kısa glif; ekran okuyucudan gizlenir. */
    glyph: string;
  }

  interface ToolbarGroup {
    label: string;
    items: ToolbarButton[];
  }

  const GROUPS: ToolbarGroup[] = [
    {
      label: 'Başlıklar',
      items: [
        { id: 'heading-1', label: 'Başlık 1', glyph: 'H1' },
        { id: 'heading-2', label: 'Başlık 2', glyph: 'H2' },
        { id: 'heading-3', label: 'Başlık 3', glyph: 'H3' },
        { id: 'heading-4', label: 'Başlık 4', glyph: 'H4' },
        { id: 'heading-5', label: 'Başlık 5', glyph: 'H5' },
        { id: 'heading-6', label: 'Başlık 6', glyph: 'H6' },
      ],
    },
    {
      label: 'Satır içi biçim',
      items: [
        { id: 'bold', label: 'Kalın', glyph: 'B' },
        { id: 'italic', label: 'İtalik', glyph: 'I' },
        { id: 'strikethrough', label: 'Üstü çizili', glyph: 'S' },
        { id: 'inlineCode', label: 'Satır içi kod', glyph: '`' },
        { id: 'link', label: 'Bağlantı', glyph: '↗' },
        { id: 'image', label: 'Görsel', glyph: '▧' },
      ],
    },
    {
      label: 'Bloklar',
      items: [
        { id: 'blockquote', label: 'Alıntı', glyph: '❝' },
        { id: 'bulletList', label: 'Madde listesi', glyph: '•' },
        { id: 'orderedList', label: 'Numaralı liste', glyph: '1.' },
        { id: 'taskList', label: 'Görev listesi', glyph: '☑' },
        { id: 'codeBlock', label: 'Kod bloğu', glyph: '```' },
        { id: 'table', label: 'Tablo', glyph: '▦' },
        { id: 'horizontalRule', label: 'Yatay çizgi', glyph: '—' },
      ],
    },
  ];
</script>

<div class="toolbar" role="toolbar" aria-label="Markdown biçimlendirme araç çubuğu">
  {#each GROUPS as group (group.label)}
    <div class="group" role="group" aria-label={group.label}>
      {#each group.items as item (item.id)}
        <button
          type="button"
          class="tool"
          data-command={item.id}
          aria-label={item.label}
          title={item.label}
          onclick={() => onCommand(item.id)}
        >
          <span class="glyph" aria-hidden="true">{item.glyph}</span>
        </button>
      {/each}
    </div>
  {/each}
</div>

<style>
  .toolbar {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0.15rem 0.35rem;
    padding: 0.2rem 0.45rem;
    border-bottom: 1px solid var(--border);
    background: var(--bg-elevated);
    color: var(--text-dim);
  }

  .group {
    display: flex;
    align-items: center;
    gap: 0.05rem;
  }

  .group + .group {
    padding-left: 0.35rem;
    border-left: 1px solid var(--border);
  }

  .tool {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    min-width: 1.7rem;
    height: 1.7rem;
    padding: 0 0.28rem;
    border: 1px solid transparent;
    border-radius: 4px;
    background: transparent;
    color: inherit;
    font: inherit;
    font-size: 0.74rem;
    line-height: 1;
    cursor: pointer;
  }

  .tool:hover {
    background: var(--bg-hover);
    color: var(--text);
  }

  .tool:focus-visible {
    outline: 2px solid var(--accent);
    outline-offset: -2px;
  }

  .tool:active {
    background: var(--surface-raised);
  }

  /* Glif ağırlıkları düğmenin anlamını görsel olarak da taşır. */
  .tool[data-command='bold'] .glyph {
    font-weight: 700;
  }

  .tool[data-command='italic'] .glyph {
    font-style: italic;
  }

  .tool[data-command='strikethrough'] .glyph {
    text-decoration: line-through;
  }

  .tool[data-command='inlineCode'] .glyph,
  .tool[data-command='codeBlock'] .glyph {
    font-family: var(--font-mono);
  }

  .tool[data-command^='heading-'] .glyph {
    font-size: 0.68rem;
    letter-spacing: -0.02em;
  }

  @media (prefers-reduced-motion: no-preference) {
    .tool {
      transition: background-color 80ms ease, color 80ms ease;
    }
  }
</style>
