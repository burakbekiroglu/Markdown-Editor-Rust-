//! Command-line file resolution for the editor launcher.
//!
//! `md_file_arg` is the single gate every OS launch path (cold start, second
//! instance) goes through, so its edge cases are tested against real files in a
//! temporary directory rather than mocked paths.

use std::path::{Path, PathBuf};

use md_editor_lib::launch::{dropped_markdown_file, md_file_arg};

/// Create `name` inside `directory` and return its absolute path.
fn touch(directory: &Path, name: &str) -> PathBuf {
    let path = directory.join(name);
    std::fs::write(&path, b"# doc\n").expect("test file must be writable");
    assert!(path.is_absolute(), "tempdir paths are absolute");
    path
}

fn args(items: &[&str]) -> Vec<String> {
    items.iter().map(|item| item.to_string()).collect()
}

#[test]
fn absolute_existing_markdown_file_is_returned() {
    let workspace = tempfile::tempdir().expect("tempdir");
    let file = touch(workspace.path(), "notes.md");

    let resolved = md_file_arg(vec![file.to_string_lossy().into_owned()]);
    assert_eq!(resolved.as_deref(), Some(file.as_path()));
}

#[test]
fn relative_path_is_rejected() {
    // The absolute form of an existing file is accepted (positive control)...
    let workspace = tempfile::tempdir().expect("tempdir");
    let file = touch(workspace.path(), "notes.md");
    assert!(md_file_arg(vec![file.to_string_lossy().into_owned()]).is_some());

    // ...while a bare relative path is refused even though a file with that
    // name exists elsewhere: argv from the OS is always absolute, and a
    // relative path would resolve against the wrong working directory.
    assert_eq!(md_file_arg(args(&["notes.md"])), None);
    assert_eq!(md_file_arg(args(&[r"sub\notes.md"])), None);
}

#[test]
fn non_markdown_extension_is_ignored_and_next_argument_wins() {
    let workspace = tempfile::tempdir().expect("tempdir");
    let text = touch(workspace.path(), "notes.txt");
    let document = touch(workspace.path(), "notes.md");
    let exe = workspace.path().join("Markdown Editor.exe");

    // The executable path and the .txt file are skipped; the .md file is first
    // valid argument.
    let resolved = md_file_arg(vec![
        exe.to_string_lossy().into_owned(),
        text.to_string_lossy().into_owned(),
        document.to_string_lossy().into_owned(),
    ]);
    assert_eq!(resolved.as_deref(), Some(document.as_path()));
}

#[test]
fn markdown_extension_is_case_insensitive() {
    let workspace = tempfile::tempdir().expect("tempdir");
    let upper = touch(workspace.path(), "Notes.MD");
    let mixed = touch(workspace.path(), "Readme.MarkDown");

    assert_eq!(
        md_file_arg(vec![upper.to_string_lossy().into_owned()]).as_deref(),
        Some(upper.as_path())
    );
    assert_eq!(
        md_file_arg(vec![mixed.to_string_lossy().into_owned()]).as_deref(),
        Some(mixed.as_path())
    );
}

#[test]
fn no_arguments_resolve_to_none() {
    assert_eq!(md_file_arg(Vec::<String>::new()), None);
    assert_eq!(md_file_arg(args(&["--flag"])), None);
}

#[test]
fn directory_path_is_rejected() {
    let workspace = tempfile::tempdir().expect("tempdir");
    // A directory whose *name* looks like a Markdown file must not pass.
    let directory = workspace.path().join("folder.md");
    std::fs::create_dir(&directory).expect("test directory");

    assert_eq!(md_file_arg(vec![directory.to_string_lossy().into_owned()]), None);
}

#[test]
fn missing_file_is_rejected() {
    let workspace = tempfile::tempdir().expect("tempdir");
    let missing = workspace.path().join("gone.md");

    assert_eq!(md_file_arg(vec![missing.to_string_lossy().into_owned()]), None);
}

#[test]
fn drop_prefers_first_markdown_entry_over_non_markdown_and_directories() {
    let workspace = tempfile::tempdir().expect("tempdir");
    let text = touch(workspace.path(), "image.png");
    let directory = workspace.path().join("folder");
    std::fs::create_dir(&directory).expect("test directory");
    let document = touch(workspace.path(), "chapter.markdown");

    let picked = dropped_markdown_file(&[text, directory, document.clone()]);
    assert_eq!(picked.as_deref(), Some(document.as_path()));
}
