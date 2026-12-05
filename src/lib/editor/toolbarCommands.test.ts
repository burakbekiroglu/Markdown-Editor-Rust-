import { EditorSelection, EditorState } from '@codemirror/state';
import { describe, expect, it } from 'vitest';

import { computeToolbarEdit, type ToolbarCommandId } from './toolbarCommands';

/** Belgeyi ve seçimi kurar; `anchor === head` ise imleçtir. */
function makeState(doc: string, anchor: number, head = anchor): EditorState {
  return EditorState.create({ doc, selection: EditorSelection.single(anchor, head) });
}

/** Komutu gerçek bir CodeMirror işlemine uygular ve son durumu döner. */
function run(
  doc: string,
  anchor: number,
  head: number,
  command: ToolbarCommandId,
): { doc: string; from: number; to: number } {
  const state = makeState(doc, anchor, head);
  const edit = computeToolbarEdit(state, command);
  const next = state.update({ changes: edit.changes, selection: edit.selection }).state;
  return {
    doc: next.doc.toString(),
    from: next.selection.main.from,
    to: next.selection.main.to,
  };
}

describe('satır içi sarmalayıcılar', () => {
  it('kalın: seçimi ** ile sarar ve iç metni seçili bırakır', () => {
    expect(run('hello world', 0, 5, 'bold')).toEqual({
      doc: '**hello** world',
      from: 2,
      to: 7,
    });
  });

  it('kalın: boş seçimde çift işaretçi yazıp imleci ortaya koyar', () => {
    expect(run('', 0, 0, 'bold')).toEqual({ doc: '****', from: 2, to: 2 });
  });

  it('kalın: zaten sarmalanmış seçimde işaretçileri kaldırır (toggle)', () => {
    expect(run('**hello**', 2, 7, 'bold')).toEqual({ doc: 'hello', from: 0, to: 5 });
  });

  it('kalın: seçim işaretçileri kendisi içeriyorsa çözer', () => {
    expect(run('**hello**', 0, 9, 'bold')).toEqual({ doc: 'hello', from: 0, to: 5 });
  });

  it('italik: seçimi tek * ile sarar', () => {
    expect(run('hello', 0, 5, 'italic')).toEqual({ doc: '*hello*', from: 1, to: 6 });
  });

  it('italik: kalın çiftinin yıldızlarını italik saymaz', () => {
    expect(run('**hello**', 2, 7, 'italic')).toEqual({
      doc: '***hello***',
      from: 3,
      to: 8,
    });
  });

  it('üstü çizili: seçimi ~~ ile sarar', () => {
    expect(run('eski metin', 0, 10, 'strikethrough')).toEqual({
      doc: '~~eski metin~~',
      from: 2,
      to: 12,
    });
  });

  it('satır içi kod: seçimi ters tiklerle sarar', () => {
    expect(run('npm run check', 0, 13, 'inlineCode')).toEqual({
      doc: '`npm run check`',
      from: 1,
      to: 14,
    });
  });
});

describe('başlıklar', () => {
  it('başlıksız satıra # ekler ve imleci metne taşır', () => {
    expect(run('Başlık', 3, 3, 'heading-1')).toEqual({
      doc: '# Başlık',
      from: 5,
      to: 5,
    });
  });

  it('aynı seviyeye basınca başlık önekini kaldırır (toggle)', () => {
    expect(run('# Başlık', 4, 4, 'heading-1')).toEqual({
      doc: 'Başlık',
      from: 2,
      to: 2,
    });
  });

  it('farklı seviyeye basınca yalnızca öneki değiştirir', () => {
    expect(run('## Başlık', 5, 5, 'heading-3')).toEqual({
      doc: '### Başlık',
      from: 6,
      to: 6,
    });
  });
});

describe('bloklar', () => {
  it('alıntı: çok satırlı seçimde her satıra > ekler', () => {
    expect(run('bir\niki', 0, 7, 'blockquote')).toEqual({
      doc: '> bir\n> iki',
      from: 2,
      to: 11,
    });
  });

  it('alıntı: var olan > önekini kaldırır (toggle)', () => {
    expect(run('> bir\n> iki', 0, 11, 'blockquote')).toEqual({
      doc: 'bir\niki',
      from: 0,
      to: 7,
    });
  });

  it('madde listesi: çok satırlı seçimde her satıra - ekler', () => {
    expect(run('bir\niki', 0, 7, 'bulletList')).toEqual({
      doc: '- bir\n- iki',
      from: 2,
      to: 11,
    });
  });

  it('numaralı liste: her satıra 1. öneki koyar', () => {
    expect(run('bir\niki', 0, 7, 'orderedList')).toEqual({
      doc: '1. bir\n1. iki',
      from: 3,
      to: 13,
    });
  });

  it('görev listesi: her satıra - [ ] öneki koyar', () => {
    expect(run('bir\niki', 0, 7, 'taskList')).toEqual({
      doc: '- [ ] bir\n- [ ] iki',
      from: 6,
      to: 19,
    });
  });

  it('madde listesi: aynı türe basınca öneki kaldırır (toggle)', () => {
    expect(run('- bir', 2, 2, 'bulletList')).toEqual({ doc: 'bir', from: 0, to: 0 });
  });

  it('görev listesi: madde listesini görev listesine çevirir', () => {
    expect(run('- bir', 0, 5, 'taskList')).toEqual({
      doc: '- [ ] bir',
      from: 0,
      to: 9,
    });
  });

  it('kod bloğu: seçili satırları üçlü tik çitle sarar ve içeriği seçer', () => {
    expect(run('let x = 1;', 0, 10, 'codeBlock')).toEqual({
      doc: '```\nlet x = 1;\n```',
      from: 4,
      to: 14,
    });
  });

  it('kod bloğu: boş belgede imleci blok ortasına koyar', () => {
    expect(run('', 0, 0, 'codeBlock')).toEqual({
      doc: '```\n\n```',
      from: 4,
      to: 4,
    });
  });

  it('tablo: 3 sütunlu GFM iskeleti ekler ve ilk başlık hücresini seçer', () => {
    const expected =
      '| Başlık 1 | Başlık 2 | Başlık 3 |\n' +
      '| --- | --- | --- |\n' +
      '|  |  |  |\n' +
      '|  |  |  |';
    expect(run('', 0, 0, 'table')).toEqual({
      doc: expected,
      from: 2,
      to: 10,
    });
  });

  it('tablo: satır ortasında bloğu kendi satırlarına ayırır', () => {
    const result = run('önce', 4, 4, 'table');
    expect(result.doc.startsWith('önce\n| Başlık 1 ')).toBe(true);
    expect(result.from).toBe(7);
    expect(result.to).toBe(15);
  });

  it('yatay çizgi: --- ekler ve imleci sonrasına koyar', () => {
    expect(run('', 0, 0, 'horizontalRule')).toEqual({
      doc: '---',
      from: 3,
      to: 3,
    });
  });

  it('yatay çizgi: dolu satırın altına kendi satırını açar', () => {
    expect(run('metin', 5, 5, 'horizontalRule')).toEqual({
      doc: 'metin\n---',
      from: 9,
      to: 9,
    });
  });
});

describe('bağlantı ve görsel', () => {
  it('bağlantı: seçimi metin yapar, imleci url yer tutucusuna koyar', () => {
    expect(run('tıkla', 0, 5, 'link')).toEqual({
      doc: '[tıkla](url)',
      from: 8,
      to: 11,
    });
  });

  it('bağlantı: seçim yokken metin yer tutucusu ekler', () => {
    expect(run('', 0, 0, 'link')).toEqual({
      doc: '[metin](url)',
      from: 8,
      to: 11,
    });
  });

  it('görsel: seçimi alt metin yapar, imleci yol yer tutucusuna koyar', () => {
    expect(run('logo', 0, 4, 'image')).toEqual({
      doc: '![logo](görsel.png)',
      from: 8,
      to: 18,
    });
  });
});
