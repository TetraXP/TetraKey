use super::*;
use egui::Vec2;
use std::f32::consts::{FRAC_PI_2, TAU};

fn mix(a: Color, b: Color, t: f32) -> Color {
    let channel = |x: u8, y: u8| (x as f32 + (y as f32 - x as f32) * t) as u8;
    Color::from_rgb(
        channel(a.r(), b.r()),
        channel(a.g(), b.g()),
        channel(a.b(), b.b()),
    )
}

pub(super) fn mark(p: &Painter, c: Pos2) {
    p.rect_filled(Rect::from_center_size(c, Vec2::splat(31.)), 9, LILAC);
    for (i, height) in [2., 6., 9., 4., 2.].into_iter().enumerate() {
        let mid = c + vec2((i as f32 - 2.) * 4., 0.);
        p.line_segment([mid - vec2(0., height), mid + vec2(0., height)], (2., BG));
    }
}

pub(super) fn emblem(p: &Painter, c: Pos2, r: f32) {
    let purple = Color::from_rgb(141, 113, 252);
    let blue = Color::from_rgb(109, 188, 255);
    for i in (1..=26).rev() {
        p.circle_filled(
            c,
            r * i as f32 / 22.,
            Color::from_rgba_unmultiplied(133, 89, 255, 3),
        );
    }
    for i in 0..180 {
        let a = i as f32 * TAU / 180.;
        let dir = Vec2::angled(a);
        let amplitude = (0.6 * (a * 3.).sin() + 0.3 * (a * 7.).cos() + 0.1 * (a * 19.).sin()).abs();
        let start = r * (0.48 + 0.08 * (a * 4.).sin());
        let length = r * (0.06 + 0.47 * amplitude);
        let hue = mix(purple, blue, (a.sin() + 1.) * 0.5);
        p.line_segment(
            [c + dir * start, c + dir * (start + length)],
            (r * 0.012, mix(hue, LILAC, amplitude * 0.7)),
        );
        if i % 3 == 0 {
            p.circle_filled(
                c + dir * r * 1.08,
                if i % 15 == 0 { 1.8 } else { 0.85 },
                if i % 15 == 0 { LILAC } else { EDGE },
            );
        }
    }
    for (i, h) in [0.04, 0.09, 0.17, 0.105, 0.22, 0.07, 0.04]
        .into_iter()
        .enumerate()
    {
        let v = vec2(0., r * h);
        let x = c + vec2((i as f32 - 3.) * r * 0.075, 0.);
        p.line_segment([x - v, x + v], (r * 0.033, WHITE));
    }
}

fn dial(p: &Painter, c: Pos2, r: f32, a: &Analysis) {
    p.circle_stroke(c, r * 0.69, (1., EDGE));
    for pitch in 0..12 {
        let peak = a.chroma[pitch];
        let root = pitch == usize::from(a.tonic);
        let angle = pitch as f32 * TAU / 12. - FRAC_PI_2;
        let color = if root {
            MINT
        } else {
            mix(Color::from_rgb(77, 71, 96), LILAC, peak.sqrt())
        };
        for j in -4..=4 {
            let dir = Vec2::angled(angle + j as f32 * TAU / 120.);
            let amp = 0.72 + 0.28 * (j as f32 * 0.68).cos();
            let tip = r * (0.77 + 0.22 * peak * amp);
            p.line_segment([c + dir * r * 0.73, c + dir * tip], (r * 0.023, color));
        }
        text(
            p,
            c + Vec2::angled(angle) * r * 1.105,
            Align2::CENTER_CENTER,
            results::name(pitch as u8),
            11.,
            if root { MINT } else { MUTED },
        );
    }
    text(
        p,
        c - vec2(0., r * 0.10),
        Align2::CENTER_CENTER,
        results::name(a.tonic),
        r * 0.57,
        WHITE,
    );
    text(
        p,
        c + vec2(0., r * 0.28),
        Align2::CENTER_CENTER,
        if a.minor { "minor" } else { "major" },
        (r * 0.16).max(13.),
        LILAC,
    );
}

fn chromagram(ui: &mut Ui, r: Rect, a: &Analysis) {
    let p = ui.painter();
    caption(p, r.min + vec2(0., 8.), "CHROMAGRAM");
    let plot = Rect::from_min_max(r.min + vec2(22., 28.), r.max - vec2(0., 21.));
    let w = plot.width() / a.frames.len() as f32;
    let h = plot.height() / 12.;
    let response = ui.interact(plot, ui.id().with("chromagram"), Sense::hover());
    let hover = response.hover_pos();
    let high = Color::from_rgb(213, 191, 255);
    let low = Color::from_rgb(40, 37, 52);
    for i in 0..12 {
        let y = plot.bottom() - (i + 1) as f32 * h;
        let root = i == a.tonic as usize;
        if h >= 11. || i % 3 == 0 {
            text(
                p,
                pos2(r.left(), y + h / 2.),
                Align2::LEFT_CENTER,
                results::name(i as u8),
                10.,
                if root { MINT } else { MUTED },
            );
        }
        for (j, col) in a.frames.iter().enumerate() {
            let level = col[i].sqrt();
            let color = mix(low, if root { MINT } else { high }, level);
            let x = plot.left() + w * j as f32;
            p.rect_filled(area(x, y, w + 0.15, (h - 1.).max(1.)), 0, color);
        }
    }
    for i in 0..=4 {
        let at = i as f64 / 4.;
        let align = match i {
            0 => Align2::LEFT_BOTTOM,
            4 => Align2::RIGHT_BOTTOM,
            _ => Align2::CENTER_BOTTOM,
        };
        text(
            p,
            pos2(plot.left() + plot.width() * at as f32, r.bottom()),
            align,
            clock(a.seconds * at),
            11.,
            MUTED,
        );
    }
    if let Some(pos) = hover {
        let pitch = (((plot.bottom() - pos.y) / h) as usize).min(11);
        let column = (((pos.x - plot.left()) / w) as usize).min(a.frames.len() - 1);
        let at = a.seconds * column as f64 / a.frames.len() as f64;
        p.vline(pos.x, plot.y_range(), (1., WHITE));
        let value = format!(
            "{:.2}s    {}    {:.0}% of peak",
            at,
            results::name(pitch as u8),
            a.frames[column][pitch] * 100.
        );
        text(
            p,
            r.right_top() + vec2(0., 8.),
            Align2::RIGHT_CENTER,
            value,
            12.,
            WHITE,
        );
    } else {
        text(
            p,
            r.right_top() + vec2(0., 8.),
            Align2::RIGHT_CENTER,
            clock(a.seconds),
            12.,
            MUTED,
        );
    }
}

pub(super) fn details(ui: &mut Ui, body: Rect, filename: &str, a: &Analysis) {
    let narrow = body.width() < 500.;
    let pad = if narrow { 18. } else { 32. };
    let r = body.shrink2(vec2(pad, 16.));
    let p = ui.painter();
    title(
        p,
        area(r.left(), r.top(), r.width(), 32.),
        filename,
        19.,
        WHITE,
    );
    let height = ((r.height() - 32.) * 0.56).min(336.);
    let dial_size = height.min(r.width() * 0.51);
    let cy = r.top() + 40. + height * 0.5;
    let cx = r.left() + dial_size * 0.5;
    dial(p, pos2(cx, cy), dial_size * 0.415, a);
    let x = r.left() + dial_size + if narrow { 8. } else { 26. };
    let right = r.right();
    let gap = (height / 4.9).min(64.);
    let y = cy - 1.4 * gap;
    for (i, (label, value)) in [
        ("Camelot", results::camelot(a.tonic, a.minor)),
        ("Open Key", results::open_key(a.tonic, a.minor)),
    ]
    .into_iter()
    .enumerate()
    {
        let y = y + i as f32 * gap;
        text(p, pos2(x, y), Align2::LEFT_CENTER, label, 14., MUTED);
        text(p, pos2(right, y), Align2::RIGHT_CENTER, value, 21., WHITE);
        p.hline(x..=right, y + gap / 2., (1., EDGE));
    }
    text(
        p,
        pos2(x, y + 2. * gap),
        Align2::LEFT_CENTER,
        "Profile match",
        13.,
        MUTED,
    );
    text(
        p,
        pos2(right, y + 2. * gap),
        Align2::RIGHT_CENTER,
        format!("{}%", a.confidence),
        15.,
        MINT,
    );
    let line = y + 2.4 * gap;
    p.rect_filled(area(x, line, right - x, 3.), 1, EDGE);
    p.rect_filled(
        area(x, line, (right - x) * a.confidence as f32 / 100., 3.),
        1,
        MINT,
    );
    let keys = results::compatible(a.tonic, a.minor);
    let w = (right - x - 10.) / 3.;
    caption(p, pos2(x, y + 3.05 * gap), "MIX WITH");
    for (i, (note, minor)) in keys.into_iter().enumerate() {
        let box_rect = area(x + i as f32 * (w + 5.), y + 3.35 * gap, w, 28.);
        p.rect_filled(box_rect, 6, Color::from_rgb(45, 40, 61));
        let label = format!("{}{}", results::name(note), if minor { "m" } else { "" });
        text(
            p,
            box_rect.center(),
            Align2::CENTER_CENTER,
            label,
            14.,
            LILAC,
        );
    }
    let match_area = Rect::from_min_max(pos2(x, y + gap * 1.6), pos2(right, line + 5.));
    ui.interact(match_area, ui.id().with("match"), Sense::hover())
        .on_hover_text("Similarity to the closest key profile, not a probability.");
    let bottom = Rect::from_min_max(pos2(r.left(), r.top() + height + 64.), r.max);
    chromagram(ui, bottom, a);
}
