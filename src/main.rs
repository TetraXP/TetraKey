#![cfg_attr(all(windows, feature = "desktop"), windows_subsystem = "windows")]

#[cfg(feature = "desktop")]
mod desktop;

use std::{
    env, fs,
    io::{self, Write},
    path::{Path, PathBuf},
    process::ExitCode,
    sync::atomic::AtomicBool,
};
use tetrakey::{decode, results};

fn help() {
    println!("TetraKey · offline musical key analysis\n");
    #[cfg(feature = "desktop")]
    println!("  tetrakey [FILES OR FOLDERS...]          Open the desktop app");
    println!(
        "  tetrakey --json FILES OR FOLDERS...     Write JSON to stdout
  tetrakey --csv FILES OR FOLDERS...      Write CSV to stdout

Folders include supported files at their top level. Use -- before a filename
that starts with a dash. Failed files go to stderr and set exit status 1."
    );
}

fn main() -> ExitCode {
    match run() {
        Ok(code) => code,
        Err(message) => {
            eprintln!("tetrakey: {message}");
            ExitCode::from(2)
        }
    }
}

fn run() -> Result<ExitCode, String> {
    let mut paths = vec![];
    let mut json = None;
    let mut options = true;
    for arg in env::args_os().skip(1) {
        if options {
            match arg.to_str() {
                Some("--") => {
                    options = false;
                    continue;
                }
                Some("--help" | "-h") => {
                    help();
                    return Ok(ExitCode::SUCCESS);
                }
                Some("--version" | "-V") => {
                    println!("TetraKey {}", env!("CARGO_PKG_VERSION"));
                    return Ok(ExitCode::SUCCESS);
                }
                Some("--json" | "--csv") => {
                    if json.replace(arg == "--json").is_some() {
                        return Err("select only one output format".into());
                    }
                    continue;
                }
                Some(flag) if flag.starts_with('-') => {
                    return Err(format!("unknown option {flag}; try --help"));
                }
                _ => {}
            }
        }
        paths.push(PathBuf::from(arg));
    }
    if let Some(json) = json {
        if paths.is_empty() {
            return Err("choose at least one file or folder".into());
        }
        return report(paths, json);
    }
    #[cfg(feature = "desktop")]
    return desktop::open(paths).map(|()| ExitCode::SUCCESS);
    #[cfg(not(feature = "desktop"))]
    Err("this build requires --json or --csv".into())
}

fn filename(path: &Path) -> String {
    path.file_name()
        .unwrap_or(path.as_os_str())
        .to_string_lossy()
        .into_owned()
}

fn files(path: PathBuf) -> Result<Vec<PathBuf>, String> {
    if !path.is_dir() {
        return if decode::supported(&path) {
            Ok(vec![path])
        } else {
            Err(format!("{}: unsupported audio format", filename(&path)))
        };
    }
    let mut files = Vec::new();
    let error = |err: io::Error| format!("{}: {err}", path.display());
    for entry in fs::read_dir(&path).map_err(error)? {
        let file = entry.map_err(error)?.path();
        if decode::supported(&file) && file.is_file() {
            files.push(file);
        }
    }
    if files.is_empty() {
        return Err(format!("{}: no supported audio files", path.display()));
    }
    files.sort_unstable();
    Ok(files)
}

fn report(paths: Vec<PathBuf>, json: bool) -> Result<ExitCode, String> {
    let mut complete = Vec::new();
    let mut status = ExitCode::SUCCESS;
    let cancel = AtomicBool::new(false);
    for path in paths {
        let tracks = match files(path) {
            Ok(t) => t,
            Err(message) => {
                eprintln!("{message}");
                status = ExitCode::FAILURE;
                continue;
            }
        };
        for track in tracks {
            match decode::analyze(&track, &cancel, |_| {}) {
                Ok(mut audio) => {
                    audio.frames = Vec::new();
                    complete.push((filename(&track), audio));
                }
                Err(message) => {
                    eprintln!("{}: {message}", track.display());
                    status = ExitCode::FAILURE;
                }
            }
        }
    }
    let body = results::export(
        complete.iter().map(|(name, track)| (name.as_str(), track)),
        json,
    );
    writeln!(io::stdout().lock(), "{body}").map_err(|e| e.to_string())?;
    Ok(status)
}
