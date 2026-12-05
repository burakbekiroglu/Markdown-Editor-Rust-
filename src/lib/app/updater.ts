/**
 * İmzalı otomatik güncelleme akışı.
 *
 * Uç nokta ve genel anahtar `src-tauri/tauri.conf.json` → `plugins.updater`
 * altındadır; imza doğrulaması Rust tarafında yapılır. Bu modül yalnızca
 * kullanıcıya görünen akışı yönetir: bul, indir+kur, yeniden başlat gerektiğini
 * bildir.
 */
import { check, type Update } from '@tauri-apps/plugin-updater';

/** Arayüzün gösterdiği sürüm bilgisi. */
export interface UpdateCheck {
  /** Yeni sürüm var mı. */
  available: boolean;
  /** Sunulan sürüm (varsa). */
  version: string | null;
}

/**
 * Yeni sürümü bulur ve nesnesini döndürür.
 *
 * Nesne, indirme adımına aynen geçirilir; ikinci bir `check()` çağrısı
 * yapılmaz (arada uç nokta değişse bile kullanıcı "indiriliyor" mesajını
 * aldıktan sonra sessizce hiçbir şey olmaması engellenir).
 */
export async function findUpdate(): Promise<Update | null> {
  return check();
}

/** Bulunan güncellemeyi indirir ve kurar. */
export async function installUpdate(update: Update): Promise<UpdateCheck> {
  await update.downloadAndInstall();
  return { available: true, version: update.version };
}

/** Yeni sürüm var mı diye bakar; ağ hatası çağırana bırakılır. */
export async function checkForUpdate(): Promise<UpdateCheck> {
  const update = await check();
  return { available: update !== null, version: update?.version ?? null };
}
