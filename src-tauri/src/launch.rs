//! OS açılış yollarıyla dosya açma.
//!
//! Editörün tek dosya açabilmesi üç ayrı girişten gelir ve üçü de aynı
//! sözleşmeye bağlanır:
//!
//! 1. **Soğuk başlatma** - süreç `uygulama.exe notlar.md` ile başlar. Argüman
//!    çözümlenir ve [`LaunchState`] içine konur; webview hazır olunca
//!    [`take_launch_file`] komutuyla **bir kez** çekilir.
//! 2. **İkinci örnek** - uygulama zaten açıkken aynı dosya yeniden
//!    çağrılır. `tauri-plugin-single-instance` ikinci süreçten argv'yi alır,
//!    çözümlenen dosya duruma yazılır ve `open-file` olayı yayınlanır.
//! 3. **Pencereye bırakma** - `.md` dosyası pencerenin üstüne sürüklenip
//!    bırakılır; ilk `.md`/`.markdown` girdisi aynı `open-file` olayıyla
//!    iletilir.
//!
//! Tek kural kaynağı [`md_file_arg`]: yalnızca var olan, mutlak ve uzantısı
//! `md`/`markdown` (büyük-küçük harf duyarsız) olan bir yol kabul edilir.
//! Bu sayede kenar durumları Tauri çalışma zamanı olmadan test edilebilir.

use std::path::{Path, PathBuf};
use std::sync::{Mutex, MutexGuard, PoisonError};

use tauri::{Emitter, Manager, State};

use crate::security;

/// Webview'e "şu dosyayı aç" diyen olay adı. Yükü, dosyanın mutlak yoludur
/// (`String`).
pub const OPEN_FILE_EVENT: &str = "open-file";

/// Uzantısı editörün açtığı bir Markdown dosyası mı?
///
/// `md`/`markdown` büyük-küçük harf duyarsız karşılaştırılır: Windows
/// dosya adları harf duyarsızdır, `Notlar.MD` de açılmalıdır.
fn is_markdown_extension(path: &Path) -> bool {
    path.extension()
        .and_then(|extension| extension.to_str())
        .is_some_and(|extension| {
            extension.eq_ignore_ascii_case("md") || extension.eq_ignore_ascii_case("markdown")
        })
}

/// Bir yolun editör tarafından kabul edilebilir olup olmadığını söyler:
/// mutlak, var olan bir dosya ve Markdown uzantılı.
fn is_launch_file(path: &Path) -> bool {
    path.is_absolute() && is_markdown_extension(path) && path.is_file()
}

/// Verilen yollar arasından editörün açacağı **ilk** dosyayı seçer.
fn first_launch_file(paths: impl IntoIterator<Item = PathBuf>) -> Option<PathBuf> {
    paths.into_iter().find(|path| is_launch_file(path))
}

/// Argüman listesinden açılacak Markdown dosyasını çözer.
///
/// İlk geçerli argüman kazanır. Geçersiz olanlar sessizce atlanır:
/// yürütülebilir yol (`.exe`), anahtar kelimeler (`--flag`), var olmayan
/// dosyalar, dizinler ve göreli yollar. Girdi listesi süreç argümanlarıdır;
/// çağıran `argv[0]`'ı da geçebilir, zira uzantı kontrolü onu zaten eler.
///
/// Göreli yolların reddedilmesi bilinçlidir: süreç argümanları işletim
/// sisteminden her zaman mutlak gelir; gelen göreli bir yol (elle çalıştırma)
/// ikinci örneğin çalışma dizinine göre çözümlenip yanlış dosyayı açabilirdi.
pub fn md_file_arg(args: impl IntoIterator<Item = String>) -> Option<PathBuf> {
    first_launch_file(args.into_iter().map(PathBuf::from))
}

/// Penceredeki sürükle-bırak listesinden açılacak dosyayı seçer.
///
/// Klasörler ve Markdown olmayan dosyalar atlanır; ilk `.md`/`.markdown`
/// girdisi tercih edilir.
pub fn dropped_markdown_file(paths: &[PathBuf]) -> Option<PathBuf> {
    first_launch_file(paths.iter().cloned())
}

/// Soğuk başlatmada süreç argümanlarından dosyayı çözer.
///
/// `args_os` kullanılır: geçersiz Unicode içeren bir dosya yolu süreci
/// panikletmemeli, yalnızca atlanmalıdır.
pub fn cold_start_file() -> Option<PathBuf> {
    md_file_arg(
        std::env::args_os()
            .skip(1)
            .map(|arg| arg.to_string_lossy().into_owned()),
    )
}

/// Açılacak dosyayı webview'e **tek kanaldan** iletir.
///
/// İkinci örnek ve sürükle-bırak yolları bunu çağırır. Ana webview zaten
/// açıksa dosya `open-file` olayıyla canlı teslim edilir; yolu ayrıca
/// `LaunchState`'e yazmak, sonraki `take_launch_file` (sayfa yeniden
/// yüklemesi) tarafından yeniden teslim edilmesine ve aynı dosyanın iki kez
/// açılmasına yol açardı. Pencere henüz kurulmadıysa (açılış sırasında gelen
/// ikinci örnek) dinleyici olmadığından yol, ilk `take` için kuyruğa alınır.
pub fn announce_open_file(app: &tauri::AppHandle, path: &Path) {
    if app
        .get_webview_window(security::MAIN_WINDOW_LABEL)
        .is_none()
    {
        app.state::<LaunchState>().store(path.to_path_buf());
        return;
    }
    // Olay kaybı kullanıcıyı sessiz bırakır: dosya açılmaz, hata da görünmez.
    if let Err(error) = app.emit(OPEN_FILE_EVENT, path.to_string_lossy().into_owned()) {
        eprintln!("[error] açılacak dosya webview'e iletilemedi: {error}");
    }
}

/// İkinci süreçten devralınan argümanları çözüp pencereye iletir.
pub fn forward_launch_file(app: &tauri::AppHandle, args: &[String]) {
    if let Some(path) = md_file_arg(args.iter().cloned()) {
        announce_open_file(app, &path);
    }
}

/// Soğuk başlatmada çözülen dosyanın süreç ömrü boyunca tutulduğu durum.
///
/// Webview ilk boyamadan sonra [`take_launch_file`] ile **bir kez** çeker;
/// çekilen yol silinir, böylece reload aynı dosyayı ikinci kez açmaz.
#[derive(Debug, Default)]
pub struct LaunchState(Mutex<Option<PathBuf>>);

impl LaunchState {
    pub fn new() -> Self {
        Self::default()
    }

    /// Bekleyen açılış dosyasını saklar; varsa öncekinin yerine geçer.
    pub fn store(&self, path: PathBuf) {
        *self.lock() = Some(path);
    }

    /// Bekleyen dosyayı mutlak yol olarak döndürür ve durumu boşaltır.
    pub fn take_launch_file(&self) -> Option<String> {
        self.lock()
            .take()
            .map(|path| path.to_string_lossy().into_owned())
    }

    /// Kilit zehirlenmiş olsa bile içerik kullanılabilir; saklanan yolu
    /// kaybetmek yerine içeriği alırız.
    fn lock(&self) -> MutexGuard<'_, Option<PathBuf>> {
        self.0.lock().unwrap_or_else(PoisonError::into_inner)
    }
}

/// Bekleyen açılış dosyasını frontend'e teslim eder; her çağrı durumu boşaltır.
#[tauri::command]
pub fn take_launch_file(state: State<'_, LaunchState>) -> Option<String> {
    state.take_launch_file()
}
