/**
 * Araç çubuğu komutlarının saf çekirdeği.
 *
 * Her komut yalnızca bir `EditorState` okur ve `view.dispatch` ile
 * uygulanabilecek bir `{ changes, selection }` düzenlemesi döner. Modülde DOM
 * erişimi yoktur; bu yüzden birim testlerinde `state.update(...)` ile
 * doğrulanabilir.
 *
 * Seçim davranışı:
 * - Satır öneki komutlarında (başlık, alıntı, listeler) `selection` verilmez;
 *   CodeMirror değişiklikleri imleci/seçimi otomatik eşler.
 * - Satır içi sarmalayıcılarda sarmalanan metin seçili kalır.
 * - `codeBlock`, `table`, `horizontalRule` blok olarak eklenir; imleç yeni
 *   bloğun içine yerleşir.
 *
 * Aç/kapa (toggle) destekleyen komutlar: heading-1..6, bold, italic,
 * strikethrough, inlineCode, blockquote, bulletList, orderedList, taskList.
 * `codeBlock`, `link`, `image`, `table` ve `horizontalRule` her zaman ekler.
 */

import {
  EditorSelection,
  type ChangeSpec,
  type EditorState,
  type Line,
} from '@codemirror/state';

export type ToolbarCommandId =
  | 'heading-1'
  | 'heading-2'
  | 'heading-3'
  | 'heading-4'
  | 'heading-5'
  | 'heading-6'
  | 'bold'
  | 'italic'
  | 'strikethrough'
  | 'inlineCode'
  | 'codeBlock'
  | 'link'
  | 'image'
  | 'blockquote'
  | 'bulletList'
  | 'orderedList'
  | 'taskList'
  | 'table'
  | 'horizontalRule';

/** `view.dispatch({ changes, selection })` için saf sonuç. */
export interface ToolbarEdit {
  changes: ChangeSpec;
  /** Verilmezse CodeMirror mevcut seçimi değişiklikler üzerinden eşler. */
  selection?: EditorSelection;
}

interface TextChange {
  from: number;
  to: number;
  insert: string;
}

/** Tüm komutlar birincil (main) seçim üzerinde çalışır. */
function mainRange(state: EditorState): { from: number; to: number } {
  const { from, to } = state.selection.main;
  return { from, to };
}

/** Seçimin dokunduğu satır aralığı; satır başında biten seçim son satırı almaz. */
function selectedLines(state: EditorState): { first: Line; last: Line } {
  const { from, to } = mainRange(state);
  const first = state.doc.lineAt(from);
  let endPos = to;
  if (to > from) {
    const endLine = state.doc.lineAt(to);
    if (endLine.from === to && endLine.number > first.number) endPos = to - 1;
  }
  return { first, last: state.doc.lineAt(endPos) };
}

/**
 * Satır içi işaretçi ile sarmalar; seçim zaten sarmalıysa işaretçileri kaldırır.
 * `marker` genişliği 1 olan `*` için `guardDouble`, `**` çiftinin parçası olan
 * yıldızları italik saymamak için kullanılır.
 */
function wrapInline(
  state: EditorState,
  marker: string,
  options: { guardDouble?: boolean } = {},
): ToolbarEdit {
  const { from, to } = mainRange(state);
  const text = state.doc.toString();
  const before = text.slice(Math.max(0, from - marker.length), from);
  const after = text.slice(to, to + marker.length);

  const doubleBefore = options.guardDouble === true && text[from - marker.length - 1] === marker;
  const doubleAfter = options.guardDouble === true && text[to + marker.length] === marker;
  const wrappedOutside = before === marker && after === marker && !doubleBefore && !doubleAfter;

  if (to > from) {
    const selected = text.slice(from, to);
    const wrapsItself =
      selected.length > marker.length * 2 &&
      selected.startsWith(marker) &&
      selected.endsWith(marker) &&
      (options.guardDouble !== true ||
        (!selected.startsWith(marker + marker) && !selected.endsWith(marker + marker)));

    // Seçim işaretçileri kendisi içeriyorsa yalnızca iç metni bırak.
    if (wrapsItself) {
      const inner = selected.slice(marker.length, -marker.length);
      return {
        changes: { from, to, insert: inner },
        selection: EditorSelection.single(from, from + inner.length),
      };
    }

    // İşaretçiler seçimin dışındaysa çifti kaldır.
    if (wrappedOutside) {
      const start = from - marker.length;
      return {
        changes: { from: start, to: to + marker.length, insert: selected },
        selection: EditorSelection.single(start, start + selected.length),
      };
    }

    // Sarmala, seçimi iç metinde bırak.
    return {
      changes: { from, to, insert: marker + selected + marker },
      selection: EditorSelection.single(from + marker.length, to + marker.length),
    };
  }

  // Boş seçim: işaretçi çiftini yaz ve imleci ortaya koy.
  return {
    changes: { from, to, insert: marker + marker },
    selection: EditorSelection.single(from + marker.length),
  };
}

/** Mevcut başlık önekini değiştirir veya kaldırır (aynı seviyeye basınca kapanır). */
function applyHeading(state: EditorState, level: number): ToolbarEdit {
  const { head } = state.selection.main;
  const line = state.doc.lineAt(head);
  const match = /^(#{1,6})\s+/.exec(line.text);
  const prefix = `${'#'.repeat(level)} `;

  if (match !== null) {
    if (match[1].length === level) {
      return { changes: { from: line.from, to: line.from + match[0].length, insert: '' } };
    }
    return { changes: { from: line.from, to: line.from + match[0].length, insert: prefix } };
  }
  return { changes: { from: line.from, to: line.from, insert: prefix } };
}

type PrefixKind = 'quote' | 'bullet' | 'ordered' | 'task';

interface PrefixMatch {
  kind: PrefixKind;
  /** Satır başındaki boşluk; korunur. */
  indent: string;
  /** Boşluk + işaretçi + ardındaki boşluğun toplam uzunluğu. */
  length: number;
}

/** Satır başındaki tek bir blok önekini (alıntı/liste) çözer. */
function matchPrefix(text: string): PrefixMatch | null {
  const indent = /^[ \t]*/.exec(text)?.[0] ?? '';
  const rest = text.slice(indent.length);

  const quote = /^>\s?/.exec(rest);
  if (quote !== null) {
    return { kind: 'quote', indent, length: indent.length + quote[0].length };
  }

  const list = /^([-*+])\s+(?:\[([ xX])\]\s+)?/.exec(rest);
  if (list !== null) {
    return {
      kind: list[2] === undefined ? 'bullet' : 'task',
      indent,
      length: indent.length + list[0].length,
    };
  }

  const ordered = /^\d+[.)]\s+/.exec(rest);
  if (ordered !== null) {
    return { kind: 'ordered', indent, length: indent.length + ordered[0].length };
  }

  return null;
}

/**
 * Seçili satırların her birine blok öneki uygular. Aynı tür zaten varsa
 * kaldırır; farklı bir önek varsa değiştirir (ör. madde → görev listesi).
 */
function applyLinePrefixes(
  state: EditorState,
  kind: PrefixKind,
  marker: string,
): ToolbarEdit {
  const { first, last } = selectedLines(state);
  const changes: TextChange[] = [];

  for (let number = first.number; number <= last.number; number += 1) {
    const line = state.doc.line(number);
    const match = matchPrefix(line.text);
    if (match?.kind === kind) {
      changes.push({ from: line.from, to: line.from + match.length, insert: match.indent });
    } else if (match !== null) {
      changes.push({
        from: line.from,
        to: line.from + match.length,
        insert: match.indent + marker,
      });
    } else {
      const indent = /^[ \t]*/.exec(line.text)?.[0] ?? '';
      changes.push({ from: line.from, to: line.from, insert: indent + marker });
    }
  }

  return { changes };
}

/**
 * Seçimi (veya imleci) bir blok metniyle değiştirir. İmleç satırın ortasında
 * ve satırda başka metin varsa bloğu kendi satırlarına ayırır.
 * `selection` blok içindeki göreli aralıktır.
 */
function replaceWithBlock(
  state: EditorState,
  block: string,
  selection: { from: number; to: number },
): ToolbarEdit {
  const { from, to } = mainRange(state);
  const firstLine = state.doc.lineAt(from);
  const lastLine = state.doc.lineAt(to);
  const hasTextBefore = from > firstLine.from && firstLine.text.slice(0, from - firstLine.from).trim() !== '';
  const hasTextAfter = to < lastLine.to && lastLine.text.slice(to - lastLine.from).trim() !== '';
  const prefix = hasTextBefore ? '\n' : '';
  const suffix = hasTextAfter ? '\n' : '';
  const offset = from + prefix.length;

  return {
    changes: { from, to, insert: prefix + block + suffix },
    selection: EditorSelection.single(offset + selection.from, offset + selection.to),
  };
}

/** 3 sütunlu GFM tablo iskeleti (başlık + ayırıcı + iki gövde satırı). */
const TABLE_BLOCK = [
  '| Başlık 1 | Başlık 2 | Başlık 3 |',
  '| --- | --- | --- |',
  '|  |  |  |',
  '|  |  |  |',
].join('\n');

function insertTable(state: EditorState): ToolbarEdit {
  const cell = TABLE_BLOCK.indexOf('Başlık 1');
  return replaceWithBlock(state, TABLE_BLOCK, {
    from: cell,
    to: cell + 'Başlık 1'.length,
  });
}

/**
 * Seçili satırları üçlü ters tik çitle sarar. Seçim yoksa imlecin satırını
 * kod bloğuna çevirir (boş satırda imleç bloğun ortasında kalır).
 */
function insertCodeBlock(state: EditorState): ToolbarEdit {
  const { first, last } = selectedLines(state);
  const inner = state.doc.sliceString(first.from, last.to);
  const block = '```\n' + inner + '\n```';
  const offset = first.from;

  return {
    changes: { from: first.from, to: last.to, insert: block },
    selection: EditorSelection.single(offset + 4, offset + 4 + inner.length),
  };
}

/** Seçimi bağlantı metni yapar; imleç `url` yer tutucusuna gelir. */
function insertLink(state: EditorState): ToolbarEdit {
  const { from, to } = mainRange(state);
  const label = to > from ? state.doc.sliceString(from, to) : 'metin';
  const text = `[${label}](url)`;
  const urlStart = text.indexOf('url');

  return {
    changes: { from, to, insert: text },
    selection: EditorSelection.single(from + urlStart, from + urlStart + 'url'.length),
  };
}

/** Seçimi alt metin yapar; imleç yol yer tutucusuna gelir. */
function insertImage(state: EditorState): ToolbarEdit {
  const { from, to } = mainRange(state);
  const alt = to > from ? state.doc.sliceString(from, to) : 'alt metin';
  const text = `![${alt}](görsel.png)`;
  const pathStart = text.indexOf('görsel.png');

  return {
    changes: { from, to, insert: text },
    selection: EditorSelection.single(from + pathStart, from + pathStart + 'görsel.png'.length),
  };
}

function insertHorizontalRule(state: EditorState): ToolbarEdit {
  return replaceWithBlock(state, '---', { from: 3, to: 3 });
}

/**
 * Komut kimliğini saf bir düzenlemeye çevirir. Çağıran taraf sonucu
 * `view.dispatch(edit)` ile uygular.
 */
export function computeToolbarEdit(state: EditorState, command: ToolbarCommandId): ToolbarEdit {
  switch (command) {
    case 'heading-1':
      return applyHeading(state, 1);
    case 'heading-2':
      return applyHeading(state, 2);
    case 'heading-3':
      return applyHeading(state, 3);
    case 'heading-4':
      return applyHeading(state, 4);
    case 'heading-5':
      return applyHeading(state, 5);
    case 'heading-6':
      return applyHeading(state, 6);
    case 'bold':
      return wrapInline(state, '**');
    case 'italic':
      return wrapInline(state, '*', { guardDouble: true });
    case 'strikethrough':
      return wrapInline(state, '~~');
    case 'inlineCode':
      return wrapInline(state, '`');
    case 'codeBlock':
      return insertCodeBlock(state);
    case 'link':
      return insertLink(state);
    case 'image':
      return insertImage(state);
    case 'blockquote':
      return applyLinePrefixes(state, 'quote', '> ');
    case 'bulletList':
      return applyLinePrefixes(state, 'bullet', '- ');
    case 'orderedList':
      return applyLinePrefixes(state, 'ordered', '1. ');
    case 'taskList':
      return applyLinePrefixes(state, 'task', '- [ ] ');
    case 'table':
      return insertTable(state);
    case 'horizontalRule':
      return insertHorizontalRule(state);
    default: {
      // Yeni bir komut eklenirse derleyici burada uyarır.
      const exhaustive: never = command;
      return exhaustive;
    }
  }
}
