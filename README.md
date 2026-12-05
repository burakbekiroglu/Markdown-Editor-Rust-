# Markdown Editor

A fast, lightweight Markdown editor for Windows, built on **Tauri 2 + Svelte 5 + CodeMirror 6**.
It opens a folder — or a single `.md` file — and gives you a file tree, tabs, live preview,
external-change detection and conflict-safe saves.

![Editor with preview](docs/screenshots/editor-preview.png)

## Features

- **Single-file opening** — double-click a `.md` file, right-click → *Open with*, or pass it on
  the command line; the file opens in a tab without opening its folder first.
- **File associations** — the NSIS installer registers `.md` / `.markdown`, so Explorer and
  *Open with* can launch the editor directly.
- **Drag & drop** — drop a Markdown file onto the window and it opens in preview mode.
- **Multiple workspace folders** — keep a list of folders in the sidebar and switch between them
  (VS Code style); the active folder drives the tree, quick-open index and watcher.
- **Themes** — follow Windows (system) or pin light/dark explicitly; the choice survives restarts.
- **Formatting toolbar** — headings 1–6, bold, italic, strikethrough, inline code, code block,
  link, image, blockquote, bullet/ordered/task lists, tables and horizontal rules.
- **CodeMirror 6** editor with Markdown syntax highlighting and per-tab undo history.
- **Live preview** via markdown-it + DOMPurify, with relative images resolved inside the workspace.
- **Atomic saves** with an `expectedHash` conflict check, BOM and CRLF/LF preservation.
- **External-change watcher** (150 ms debounce, self-write echo dedup) and a conflict banner.
- **Session restore** — roots, tabs, cursor/scroll positions, view mode and sidebar width.
- **Keyboard shortcuts** — Ctrl+S/B/W/F/P with browser defaults suppressed.
- **Safe by construction** — every path is confined to a workspace root, preview HTML is sanitized.

## Screenshots

| Editor and preview | Formatting toolbar |
|---|---|
| ![Editor](docs/screenshots/editor-preview.png) | ![Toolbar](docs/screenshots/toolbar.png) |

| Light theme | Dark theme |
|---|---|
| ![Light](docs/screenshots/theme-light.png) | ![Dark](docs/screenshots/theme-dark.png) |

## Requirements

- Windows 10 1809+ or Windows 11 (WebView2 runtime; preinstalled on Windows 11)
- Node.js 22+ and npm
- Rust stable toolchain with MSVC Build Tools
- Long paths are normalised Rust-side with `dunce`; no extra setup is required

## Install

Download the latest `Markdown Editor_<version>_x64-setup.exe` from
[Releases](https://github.com/burakbekiroglu/Markdown-Editor-Rust-/releases) and run it.
The installer registers the `.md` / `.markdown` associations and the *Open with* entry, and
removes them on uninstall.

## Development

```bash
npm install          # install frontend dependencies
npm run tauri:dev    # Vite + Tauri dev window (http://localhost:1420)
```

The Rust dependencies are compiled on the first `tauri:dev` run (this may take a few minutes).

### Tests and quality checks

```bash
npm run check        # svelte-check + TypeScript
npm test             # Vitest unit tests
npm run test:e2e     # Playwright E2E over the mock Tauri bridge (e2e/mock-tauri.ts)
```

Rust side:

```bash
cargo test --manifest-path src-tauri/Cargo.toml
```

### Production build

```bash
npm run tauri:build  # NSIS installer under src-tauri/target/release/bundle
```

- Bundle target: `nsis` (`src-tauri/tauri.conf.json` → `bundle.targets`)
- Missing WebView2 is downloaded by the installer (`downloadBootstrapper`)
- `npm run build` (svelte-check + vite build) runs before packaging

### Performance and budget checks

```bash
npm run perf:bundle        # bundle size budget
npm run perf:startup       # first-paint latency
npm run perf:installer     # installer size budget
npm run perf:memory        # working set with 5 tabs
```

## Updates

The app is wired to the Tauri updater and checks GitHub Releases for a newer signed build.
Releases are produced by `.github/workflows/release.yml`; the signing key is supplied through
the `TAURI_SIGNING_PRIVATE_KEY` / `TAURI_SIGNING_PRIVATE_KEY_PASSWORD` repository secrets.
Copy the generated `latest.json` and `.sig` artifacts to the release — the app downloads,
verifies the signature and installs the update on the next start.

## Keyboard shortcuts

| Shortcut | Command |
|---|---|
| Ctrl+S | Save |
| Ctrl+B | Bold |
| Ctrl+W | Close tab |
| Ctrl+F | Find |
| Ctrl+P | Quick open |

Shortcuts are translated from a single `keydown` listener into commands
(`src/lib/app/shortcuts.ts`); browser defaults (Ctrl+P print, Ctrl+S save dialog) are suppressed.

## Documentation

- `docs/ARCHITECTURE.md` — IPC contract, path safety, atomic writes, watcher dedup
- `docs/QA-WINDOWS.md` — Windows 10/11 QA checklist, missing-WebView2 scenario, encoding/EOL tests
- `docs/PERFORMANCE.md`, `docs/STARTUP-BASELINE.md` — performance procedures

## Repository layout

```
src/            Svelte 5 + CodeMirror frontend (lib/ipc, lib/editor, lib/tree, lib/preview,
                lib/save, lib/session, lib/watch, lib/app)
src-tauri/      Rust backend (fs_ops, paths.rs confinement, fs/atomic.rs, watcher.rs,
                workspace_commands.rs, launch.rs)
e2e/            Playwright E2E with the mock Tauri bridge
scripts/        Budget and performance measurement commands
docs/           Architecture, QA and performance documentation
```
