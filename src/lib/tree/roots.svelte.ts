/**
 * Çoklu çalışma kökü (VS Code benzeri klasör listesi).
 *
 * Rust tarafı tek bir kökü aynı anda etkin tutar (yol sınırlaması kök başına
 * çözülür). Bu depo kullanıcının açtığı kökleri sıralı tutar, etkin kökü
 * işaretler ve listeyi `localStorage` ile kalıcılaştırır. Kök değiştirme
 * `openWorkspacePath` çağrısıyla yapılır; bu modül bilerek I/O yapmaz.
 */

export interface WorkspaceRoot {
  /** Kanonik kök yolu (mutlak). */
  path: string;
  /** Kenar çubuğunda görünen klasör adı. */
  name: string;
}

export const ROOTS_STORAGE_KEY = 'md-editor:roots';

/** Yolun görünen adı; Windows ayırıcıları dahil. */
export function rootName(path: string): string {
  const parts = path.split(/[\\/]/).filter((part) => part.length > 0);
  return parts[parts.length - 1] ?? path;
}

/** Windows yolları büyük/küçük harf ve ayırıcı duyarsızdır. */
export function samePath(a: string, b: string): boolean {
  return a.replace(/\\/g, '/').toLowerCase() === b.replace(/\\/g, '/').toLowerCase();
}

/** Depodan okunan değer güvenilmeyen girdidir; yalnızca geçerli kökler kalır. */
export function parseStoredRoots(raw: string | null): WorkspaceRoot[] {
  if (raw === null || raw.length === 0) return [];
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return [];
  }
  if (!Array.isArray(parsed)) return [];
  const roots: WorkspaceRoot[] = [];
  const seen = new Set<string>();
  for (const entry of parsed) {
    if (typeof entry !== 'object' || entry === null) continue;
    const path = (entry as { path?: unknown }).path;
    if (typeof path !== 'string' || path.length === 0) continue;
    const key = path.replace(/\\/g, '/').toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    roots.push({ path, name: rootName(path) });
  }
  return roots;
}

function storage(): Pick<Storage, 'getItem' | 'setItem'> | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null;
  }
}

/** Sıralı kök listesi; ilk öğe varsayılan etkin köktür. */
class RootsStore {
  roots = $state<WorkspaceRoot[]>([]);
  active = $state('');

  /** Kayıtlı listeyi yükler; bozuk veri boş listeye düşer. */
  hydrate(): void {
    const store = storage();
    this.roots = parseStoredRoots(store?.getItem(ROOTS_STORAGE_KEY) ?? null);
    this.active = this.roots[0]?.path ?? '';
  }

  /** Kökü listeye ekler (yinelenen yol yok sayılır) ve etkinleştirir. */
  add(path: string): void {
    if (path.length === 0) return;
    if (!this.roots.some((entry) => samePath(entry.path, path))) {
      this.roots = [...this.roots, { path, name: rootName(path) }];
      this.persist();
    }
    this.active = path;
  }

  /** Kökü listeden çıkarır; etkin kökse sıradakine geçer. */
  remove(path: string): void {
    this.roots = this.roots.filter((entry) => !samePath(entry.path, path));
    if (samePath(this.active, path)) {
      this.active = this.roots[0]?.path ?? '';
    }
    this.persist();
  }

  /** Etkin kökü işaretler; listede olmayan yol yok sayılır. */
  setActive(path: string): void {
    if (this.roots.some((entry) => samePath(entry.path, path))) {
      this.active = path;
    }
  }

  /** Listede olmayan ama oturumdan gelen kökü geri ekler. */
  ensure(path: string): void {
    if (path.length === 0) return;
    if (!this.roots.some((entry) => samePath(entry.path, path))) {
      this.roots = [...this.roots, { path, name: rootName(path) }];
      this.persist();
    }
  }

  private persist(): void {
    try {
      storage()?.setItem(
        ROOTS_STORAGE_KEY,
        JSON.stringify(this.roots.map((entry) => ({ path: entry.path }))),
      );
    } catch {
      // Depolama kapalıysa liste yalnızca bu oturumda yaşar.
    }
  }
}

export const roots = new RootsStore();
