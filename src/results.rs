use crate::dsp::Analysis;
use serde::Serialize;
use std::fmt::Write;

const NOTES: [&str; 12] = [
    "C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B",
];

// Chromatic order, with major in the first row and minor in the second.
const CAMELOT: [[&str; 12]; 2] = [
    [
        "8B", "3B", "10B", "5B", "12B", "7B", "2B", "9B", "4B", "11B", "6B", "1B",
    ],
    [
        "5A", "12A", "7A", "2A", "9A", "4A", "11A", "6A", "1A", "8A", "3A", "10A",
    ],
];
const OPEN_KEY: [[&str; 12]; 2] = [
    [
        "1d", "8d", "3d", "10d", "5d", "12d", "7d", "2d", "9d", "4d", "11d", "6d",
    ],
    [
        "10m", "5m", "12m", "7m", "2m", "9m", "4m", "11m", "6m", "1m", "8m", "3m",
    ],
];

pub fn name(tonic: u8) -> &'static str {
    NOTES[usize::from(tonic % 12)]
}

pub fn camelot(tonic: u8, minor: bool) -> &'static str {
    CAMELOT[usize::from(minor)][usize::from(tonic % 12)]
}

pub fn open_key(tonic: u8, minor: bool) -> &'static str {
    OPEN_KEY[usize::from(minor)][usize::from(tonic % 12)]
}

/// One fifth up, one fifth down, and the relative major or minor.
pub fn compatible(tonic: u8, minor: bool) -> [(u8, bool); 3] {
    let t = tonic % 12;
    let relative = if minor { 3 } else { 9 };
    [
        ((t + 7) % 12, minor),
        ((t + 5) % 12, minor),
        ((t + relative) % 12, !minor),
    ]
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct Row<'a> {
    filename: &'a str,
    key: &'static str,
    mode: &'static str,
    camelot: &'static str,
    open_key: &'static str,
    confidence: u8,
}

pub fn export<'a>(tracks: impl Iterator<Item = (&'a str, &'a Analysis)>, json: bool) -> String {
    let rows = tracks.map(|(filename, track)| Row {
        filename,
        key: name(track.tonic),
        mode: if track.minor { "minor" } else { "major" },
        camelot: camelot(track.tonic, track.minor),
        open_key: open_key(track.tonic, track.minor),
        confidence: track.confidence,
    });
    if json {
        return serde_json::to_string_pretty(&rows.collect::<Vec<_>>())
            .expect("serialize track results");
    }

    let mut csv = String::from("Filename,Key,Mode,Camelot,Open Key,Confidence");
    for row in rows {
        write!(
            csv,
            "\n\"{}\",\"{}\",\"{}\",\"{}\",\"{}\",\"{}\"",
            row.filename.replace('"', "\"\""),
            row.key,
            row.mode,
            row.camelot,
            row.open_key,
            row.confidence
        )
        .unwrap();
    }
    csv
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn both_wheels_follow_the_circle_of_fifths() {
        let major = [0, 7, 2, 9, 4, 11, 6, 1, 8, 3, 10, 5];
        let minor = [9, 4, 11, 6, 1, 8, 3, 10, 5, 0, 7, 2];
        for (ring, relative, is_minor, letter, suffix) in [
            (major, minor, false, 'B', 'd'),
            (minor, major, true, 'A', 'm'),
        ] {
            for (i, tonic) in ring.into_iter().enumerate() {
                assert_eq!(open_key(tonic, is_minor), format!("{}{suffix}", i + 1));
                assert_eq!(
                    camelot(tonic, is_minor),
                    format!("{}{letter}", (i + 7) % 12 + 1)
                );
                assert_eq!(
                    compatible(tonic, is_minor),
                    [
                        (ring[(i + 1) % 12], is_minor),
                        (ring[(i + 11) % 12], is_minor),
                        (relative[i], !is_minor),
                    ]
                );
            }
        }
    }

    #[test]
    fn empty_exports_are_valid_documents() {
        assert_eq!(export(std::iter::empty(), true), "[]");
        assert_eq!(
            export(std::iter::empty(), false),
            "Filename,Key,Mode,Camelot,Open Key,Confidence"
        );
    }

    #[test]
    fn exports_escape_filenames_and_keep_zero_confidence() {
        let analysis = Analysis {
            tonic: 9,
            minor: true,
            confidence: 0,
            chroma: [0.0; 12],
            frames: vec![],
            seconds: 1.0,
        };
        let filename = "Café \"2\", 東京\n.wav";
        let tracks = [(filename, &analysis)];
        assert_eq!(
            export(tracks.into_iter(), false),
            concat!(
                "Filename,Key,Mode,Camelot,Open Key,Confidence\n",
                "\"Café \"\"2\"\", 東京\n.wav\",\"A\",\"minor\",\"8A\",\"1m\",\"0\""
            )
        );
        let json = export(tracks.into_iter(), true);
        assert_eq!(
            serde_json::from_str::<serde_json::Value>(&json).unwrap(),
            serde_json::json!([{
                "filename": filename, "key": "A", "mode": "minor", "camelot": "8A", "openKey": "1m", "confidence": 0
            }])
        );
    }
}
