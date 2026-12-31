use serde_json::{Value, json};
use std::{env, f64::consts::TAU, fs, io::ErrorKind, path::PathBuf, process::Command};

const A_MINOR: &[f64] = &[220.0, 261.626, 329.628];
const CSV_HEADER: &str = "Filename,Key,Mode,Camelot,Open Key,Confidence";

struct Sandbox(PathBuf);

impl Sandbox {
    fn new() -> Self {
        let pid = std::process::id();
        for id in 0.. {
            let path = env::temp_dir().join(format!("tetrakey-cli-{pid}-{id}"));
            match fs::create_dir(&path) {
                Ok(()) => return Self(path),
                Err(e) if e.kind() == ErrorKind::AlreadyExists => continue,
                Err(e) => panic!("Could not create test directory: {e}"),
            }
        }
        unreachable!()
    }

    fn wav(&self, filename: &str, frequencies: &[f64]) {
        // One second of mono, 16-bit PCM.
        const RATE: u32 = 16000;
        let mut bytes = b"RIFF".to_vec();
        bytes.extend((36 + 2 * RATE).to_le_bytes());
        bytes.extend(b"WAVEfmt \x10\0\0\0\x01\0\x01\0");
        bytes.extend(RATE.to_le_bytes());
        bytes.extend((2 * RATE).to_le_bytes());
        bytes.extend(b"\x02\0\x10\0data");
        bytes.extend((2 * RATE).to_le_bytes());
        for i in 0..RATE {
            let phase = TAU * f64::from(i) / f64::from(RATE);
            let sample: f64 = frequencies.iter().map(|hz| (phase * hz).sin()).sum();
            bytes.extend(((sample * 8000.0) as i16).to_le_bytes());
        }
        fs::write(self.0.join(filename), bytes).unwrap();
    }

    #[track_caller]
    fn run(&self, args: &[&str], status: i32) -> (String, String) {
        let output = Command::new(env!("CARGO_BIN_EXE_tetrakey"))
            .current_dir(&self.0)
            .args(args)
            .output()
            .unwrap();
        let stdout = String::from_utf8(output.stdout).unwrap();
        let stderr = String::from_utf8(output.stderr).unwrap();
        assert_eq!(
            output.status.code(),
            Some(status),
            "{args:?}\n{stdout}\n{stderr}"
        );
        if status == 0 {
            assert!(stderr.is_empty(), "{args:?}: {stderr}");
        }
        (stdout, stderr)
    }
}

impl Drop for Sandbox {
    fn drop(&mut self) {
        let _ = fs::remove_dir_all(&self.0);
    }
}

#[test]
fn json_and_csv_agree_on_a_minor_and_preserve_the_filename() {
    let dir = Sandbox::new();
    let filename = "-Café, take 2.WAV";
    dir.wav(filename, A_MINOR);
    let (stdout, _) = dir.run(&["--json", "--", filename], 0);
    let rows: Value = serde_json::from_str(&stdout).unwrap();
    let confidence = rows[0]["confidence"].as_u64().unwrap();
    assert!((1..=100).contains(&confidence));
    assert_eq!(
        rows,
        json!([{
            "filename": filename, "key": "A", "mode": "minor",
            "camelot": "8A", "openKey": "1m", "confidence": confidence
        }])
    );

    let (csv, _) = dir.run(&["--csv", "--", filename], 0);
    assert_eq!(
        csv.trim_end(),
        format!("{CSV_HEADER}\n\"{filename}\",\"A\",\"minor\",\"8A\",\"1m\",\"{confidence}\"")
    );
}

#[test]
fn folder_scan_sorts_top_level_audio_and_ignores_other_entries() {
    let dir = Sandbox::new();
    dir.wav("z.wav", A_MINOR);
    dir.wav("a.wav", A_MINOR);
    fs::write(dir.0.join("notes.txt"), "notes").unwrap();
    fs::create_dir(dir.0.join("nested")).unwrap();
    dir.wav("nested/hidden.wav", A_MINOR);

    let (stdout, _) = dir.run(&["--json", "."], 0);
    let rows: Vec<Value> = serde_json::from_str(&stdout).unwrap();
    let names: Vec<_> = rows
        .iter()
        .map(|row| row["filename"].as_str().unwrap())
        .collect();
    assert_eq!(names, ["a.wav", "z.wav"]);
}

#[test]
fn failed_tracks_go_to_stderr_and_later_tracks_still_run() {
    let dir = Sandbox::new();
    fs::write(dir.0.join("bad.wav"), b"not a WAV file").unwrap();
    dir.wav("silent.wav", &[]);
    dir.wav("good.wav", A_MINOR);
    let (stdout, stderr) = dir.run(&["--json", "bad.wav", "silent.wav", "good.wav"], 1);
    let rows: Vec<Value> = serde_json::from_str(&stdout).unwrap();
    assert_eq!(rows.len(), 1);
    assert_eq!(rows[0]["filename"], "good.wav");
    assert!(stderr.contains("bad.wav") && stderr.contains("silent.wav"));
    assert!(!stderr.contains("good.wav"));
}

#[test]
fn all_failed_inputs_still_produce_parseable_reports() {
    let dir = Sandbox::new();
    fs::create_dir(dir.0.join("empty")).unwrap();
    fs::write(dir.0.join("notes.txt"), "notes").unwrap();
    for (format, expected) in [("--json", "[]"), ("--csv", CSV_HEADER)] {
        let (stdout, stderr) = dir.run(&[format, "missing.wav", "notes.txt", "empty"], 1);
        assert_eq!(stdout.trim(), expected);
        for name in ["missing.wav", "notes.txt", "empty"] {
            assert!(stderr.contains(name), "{stderr}");
        }
    }
}

#[test]
fn option_errors_are_distinct_from_track_failures() {
    let dir = Sandbox::new();
    for args in [
        &["--json"][..],
        &["--json", "--csv", "track.wav"],
        &["--json", "--unknown"],
    ] {
        let (stdout, stderr) = dir.run(args, 2);
        assert!(stdout.is_empty());
        assert!(!stderr.is_empty());
    }
}

#[test]
fn help_and_version_work_without_input_files() {
    let dir = Sandbox::new();
    let (help, _) = dir.run(&["--help"], 0);
    assert_eq!(
        help.contains("Open the desktop app"),
        cfg!(feature = "desktop")
    );
    assert!(help.contains("--json") && help.contains("--csv"));
    assert_eq!(dir.run(&["-h"], 0).0, help);
    let (version, _) = dir.run(&["--version"], 0);
    assert!(version.contains(env!("CARGO_PKG_VERSION")));
    assert_eq!(dir.run(&["-V"], 0).0, version);
}
