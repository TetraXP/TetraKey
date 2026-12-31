mod charts;
mod queue;

use eframe::egui::{
    self, Align2, Color32 as Color, FontId, Painter, Pos2, Rect, Response, Sense, Stroke,
    StrokeKind, Ui, pos2, vec2,
};
use queue::{Queue, State};
use std::path::PathBuf;
use tetrakey::{decode, dsp::Analysis, results};

const BG: Color = Color::from_rgb(17, 17, 21);
const PANEL: Color = Color::from_rgb(24, 24, 30);
const EDGE: Color = Color::from_rgb(49, 49, 59);
const WHITE: Color = Color::from_rgb(244, 244, 249);
const MUTED: Color = Color::from_rgb(162, 162, 180);
const LILAC: Color = Color::from_rgb(193, 171, 255);
const MINT: Color = Color::from_rgb(110, 222, 192);
const WARN: Color = Color::from_rgb(255, 169, 142);

pub(crate) fn open(inputs: Vec<PathBuf>) -> Result<(), String> {
    let icon = image::load_from_memory(include_bytes!("../../assets/icon.png"))
        .map_err(|e| e.to_string())?
        .thumbnail(128, 128)
        .to_rgba8();
    let viewport = egui::ViewportBuilder::default()
        .with_inner_size([1000., 660.])
        .with_min_inner_size([360., 530.])
        .with_app_id("com.tetrakey.app")
        .with_icon(egui::IconData {
            width: icon.width(),
            height: icon.height(),
            rgba: icon.into_raw(),
        });
    let options = eframe::NativeOptions {
        viewport,
        ..Default::default()
    };
    eframe::run_native(
        "TetraKey",
        options,
        Box::new(move |cc| {
            cc.egui_ctx.set_visuals(egui::Visuals::dark());
            let mut app = App::default();
            app.queue.add(&cc.egui_ctx, inputs);
            Ok(Box::new(app))
        }),
    )
    .map_err(|e| e.to_string())
}

fn area(x: f32, y: f32, w: f32, h: f32) -> Rect {
    Rect::from_min_size(pos2(x, y), vec2(w, h))
}

fn text(p: &Painter, at: Pos2, align: Align2, s: impl ToString, size: f32, color: Color) {
    p.text(at, align, s, FontId::proportional(size), color);
}

fn caption(p: &Painter, at: Pos2, s: impl ToString) {
    p.text(at, Align2::LEFT_CENTER, s, FontId::monospace(11.), MUTED);
}

fn title(p: &Painter, rect: Rect, s: &str, size: f32, color: Color) {
    let mut job =
        egui::text::LayoutJob::simple_singleline(s.to_string(), FontId::proportional(size), color);
    job.wrap = egui::text::TextWrapping::truncate_at_width(rect.width());
    let galley = p.layout_job(job);
    p.galley(
        rect.left_center() - vec2(0., galley.size().y / 2.),
        galley,
        color,
    );
}

fn action(ui: &mut Ui, rect: Rect, label: &str, primary: bool) -> Response {
    let r = ui
        .interact(rect, ui.id().with(label), Sense::click())
        .on_hover_cursor(egui::CursorIcon::PointingHand);
    r.widget_info(|| egui::WidgetInfo::labeled(egui::WidgetType::Button, true, label));
    let hot = r.hovered() || r.has_focus();
    let fill = match (primary, hot) {
        (true, true) => Color::from_rgb(216, 201, 255),
        (true, false) => LILAC,
        (false, true) => EDGE,
        (false, false) => PANEL,
    };
    let p = ui.painter();
    p.rect_filled(rect, 8, fill);
    if !primary {
        p.rect_stroke(rect, 8, (1., EDGE), StrokeKind::Inside);
    }
    if r.has_focus() {
        p.rect_stroke(rect.expand(3.), 10, (1.5, LILAC), StrokeKind::Outside);
    }
    text(
        p,
        rect.center(),
        Align2::CENTER_CENTER,
        label,
        14.,
        if primary { BG } else { WHITE },
    );
    r
}

#[derive(Default)]
struct App {
    queue: Queue,
    list_view: bool,
}

impl App {
    fn choose(&mut self, ctx: &egui::Context, folder: bool) {
        let picker = rfd::FileDialog::new();
        let files = if folder {
            picker.pick_folder().map(|p| vec![p])
        } else {
            picker.add_filter("Audio", decode::EXTENSIONS).pick_files()
        };
        if let Some(paths) = files {
            self.queue.add(ctx, paths);
            self.list_view = true;
        }
    }

    fn export(&mut self, json: bool) {
        let ext = if json { "json" } else { "csv" };
        let Some(path) = rfd::FileDialog::new()
            .add_filter(ext.to_uppercase(), &[ext])
            .set_file_name(format!("tetrakey-results.{ext}"))
            .save_file()
        else {
            return;
        };
        let rows = self
            .queue
            .rows
            .iter()
            .filter_map(|r| r.analysis().map(|a| (r.name.as_str(), a)));
        self.queue.notice = match std::fs::write(&path, results::export(rows, json)) {
            Ok(()) => format!("Saved {}", crate::filename(&path)),
            Err(e) => format!("Could not save results: {e}"),
        };
    }

    fn export_menu(&mut self, ui: &mut Ui, rect: Rect) {
        let button = action(ui, rect, "Export", true);
        egui::Popup::menu(&button).show(|ui| {
            ui.set_min_width(132.);
            ui.spacing_mut().button_padding = vec2(10., 8.);
            for (label, json) in [("Save CSV", false), ("Save JSON", true)] {
                if ui.button(label).clicked() {
                    ui.close();
                    self.export(json);
                }
            }
        });
    }

    fn home(&mut self, ui: &mut Ui, body: Rect) {
        let center = body.center();
        let size = (body.height() * 0.44).min(255.).min(body.width() * 0.66);
        let y = center.y - size / 2. - 78.;
        let p = ui.painter();
        charts::emblem(p, pos2(center.x, y + size / 2. - 14.), size * 0.5);
        let baseline = y + size + 30.;
        text(
            p,
            pos2(center.x, baseline),
            Align2::CENTER_CENTER,
            "Drop audio here",
            32.,
            WHITE,
        );
        text(
            p,
            pos2(center.x, baseline + 35.),
            Align2::CENTER_CENTER,
            "Find the key of a track or an entire folder.",
            15.,
            MUTED,
        );
        if action(
            ui,
            area(center.x - 140., baseline + 68., 135., 42.),
            "Open files",
            true,
        )
        .clicked()
        {
            self.choose(ui.ctx(), false);
        }
        if action(
            ui,
            area(center.x + 5., baseline + 68., 135., 42.),
            "Open folder",
            false,
        )
        .clicked()
        {
            self.choose(ui.ctx(), true);
        }
    }

    fn library(&mut self, ui: &mut Ui, rect: Rect, compact: bool) {
        let q = &mut self.queue;
        let p = ui.painter();
        p.rect_filled(rect, 0, PANEL);
        caption(
            p,
            rect.min + vec2(21., 25.),
            format!("TRACKS  /  {}", q.rows.len()),
        );
        let list = Rect::from_min_max(rect.min + vec2(10., 48.), rect.max - vec2(10., 8.));
        let mut child = ui.new_child(egui::UiBuilder::new().max_rect(list));
        child.spacing_mut().item_spacing.y = 0.;
        egui::ScrollArea::vertical()
            .auto_shrink([false, false])
            .show_rows(&mut child, 62., q.rows.len(), |ui, range| {
                for i in range {
                    let track = &q.rows[i];
                    let (row, response) =
                        ui.allocate_exact_size(vec2(ui.available_width(), 62.), Sense::click());
                    let response = response.on_hover_cursor(egui::CursorIcon::PointingHand);
                    response.widget_info(|| {
                        egui::WidgetInfo::labeled(egui::WidgetType::Button, true, &track.name)
                    });
                    let p = ui.painter();
                    let selected = i == q.selected && !compact;
                    let color = if selected {
                        Color::from_rgb(48, 42, 65)
                    } else {
                        EDGE
                    };
                    if selected || response.hovered() || response.has_focus() {
                        p.rect_filled(row.shrink2(vec2(0., 2.)), 8, color);
                    }
                    if response.has_focus() {
                        p.rect_stroke(row.shrink(2.), 8, (1., LILAC), StrokeKind::Inside);
                    }
                    let x = row.left() + 12.;
                    let y = row.center().y;
                    let (status, color) = match &track.state {
                        State::Waiting => ("Queued".to_string(), MUTED),
                        State::Reading(p) => (format!("Analyzing  {:.0}%", p * 100.), LILAC),
                        State::Failed(e) => (e.clone(), WARN),
                        State::Done(a) => {
                            text(
                                p,
                                pos2(row.right() - 14., y),
                                Align2::RIGHT_CENTER,
                                results::camelot(a.tonic, a.minor),
                                16.,
                                LILAC,
                            );
                            (format!("{}   ·   {}", key(a), clock(a.seconds)), MUTED)
                        }
                    };
                    title(
                        p,
                        area(x, y - 19., row.width() - 75., 18.),
                        &track.name,
                        15.,
                        WHITE,
                    );
                    title(
                        p,
                        area(x, y + 3., row.width() - 75., 18.),
                        &status,
                        12.,
                        color,
                    );
                    if response.clicked() {
                        q.selected = i;
                        self.list_view = false;
                    }
                    response.on_hover_text(&track.name);
                }
            });
    }

    fn toolbar(&mut self, ui: &mut Ui, rect: Rect, compact: bool) {
        let y = rect.top() + 16.;
        let x = rect.left() + 20.;
        let mut right = rect.right() - 18.;
        let empty = self.queue.rows.is_empty() && !self.queue.busy();
        if !compact || empty {
            charts::mark(ui.painter(), pos2(x + 15., y + 16.));
            text(
                ui.painter(),
                pos2(x + 41., y + 16.),
                Align2::LEFT_CENTER,
                "TetraKey",
                21.,
                WHITE,
            );
        }
        if empty {
            if !compact {
                text(
                    ui.painter(),
                    pos2(right, y + 16.),
                    Align2::RIGHT_CENTER,
                    if cfg!(target_os = "macos") {
                        "Open files   Cmd + O"
                    } else {
                        "Open files   Ctrl + O"
                    },
                    13.,
                    MUTED,
                );
            }
            return;
        }
        if self.queue.completed > 0 {
            self.export_menu(ui, area(right - 78., y, 78., 33.));
            right -= 86.;
        }
        if self.queue.busy() {
            if action(ui, area(right - 63., y, 63., 33.), "Stop", false).clicked() {
                self.queue.stop();
            }
        } else if action(ui, area(right - 63., y, 63., 33.), "Clear", false).clicked() {
            self.queue = Queue::default();
            return;
        }
        right -= 71.;
        if compact && !self.list_view && action(ui, area(x, y, 72., 33.), "Tracks", false).clicked()
        {
            self.list_view = true;
        }
        let button = action(ui, area(right - 78., y, 78., 33.), "+ Add", false);
        egui::Popup::menu(&button).show(|ui| {
            ui.set_min_width(136.);
            ui.spacing_mut().button_padding = vec2(10., 8.);
            for (label, folder) in [("Open files", false), ("Open folder", true)] {
                if ui.button(label).clicked() {
                    ui.close();
                    self.choose(ui.ctx(), folder);
                }
            }
        });
    }
}

fn key(a: &Analysis) -> String {
    format!(
        "{} {}",
        results::name(a.tonic),
        if a.minor { "minor" } else { "major" }
    )
}

fn clock(seconds: f64) -> String {
    let s = seconds.round() as u64;
    format!("{}:{:02}", s / 60, s % 60)
}

impl eframe::App for App {
    fn update(&mut self, ctx: &egui::Context, _frame: &mut eframe::Frame) {
        self.queue.update(ctx);
        let dropped = ctx.input(|i| {
            i.raw
                .dropped_files
                .iter()
                .filter_map(|f| f.path.clone())
                .collect::<Vec<_>>()
        });
        if !dropped.is_empty() {
            self.queue.add(ctx, dropped);
            self.list_view = true;
        }
        if ctx.input(|i| i.modifiers.command && i.key_pressed(egui::Key::O)) {
            self.choose(ctx, ctx.input(|i| i.modifiers.shift));
        }
        egui::CentralPanel::default()
            .frame(egui::Frame::NONE.fill(BG))
            .show(ctx, |ui| {
                let r = ui.max_rect();
                let compact = r.width() < 760.;
                self.toolbar(ui, r, compact);
                let body = Rect::from_min_max(r.min + vec2(0., 65.), r.max - vec2(0., 36.));
                let border = Stroke::new(1.0_f32, EDGE);
                let p = ui.painter().clone();
                p.hline(r.x_range(), body.top(), border);
                p.hline(r.x_range(), body.bottom(), border);
                if self.queue.rows.is_empty() {
                    if self.queue.busy() {
                        text(
                            &p,
                            body.center(),
                            Align2::CENTER_CENTER,
                            "Reading files…",
                            17.,
                            MUTED,
                        );
                    } else {
                        self.home(ui, body);
                    }
                } else {
                    let split = if compact {
                        body.right()
                    } else {
                        body.left() + (body.width() * 0.30).clamp(242., 358.)
                    };
                    if !compact || self.list_view {
                        self.library(
                            ui,
                            Rect::from_min_max(body.min, pos2(split, body.bottom())),
                            compact,
                        );
                    }
                    if !compact || !self.list_view {
                        let details = if compact {
                            body
                        } else {
                            Rect::from_min_max(pos2(split, body.top()), body.max)
                        };
                        let track = &self.queue.rows[self.queue.selected];
                        match &track.state {
                            State::Done(audio) => charts::details(ui, details, &track.name, audio),
                            State::Failed(e) => title(&p, details.shrink(24.), e, 16., WARN),
                            State::Reading(progress) => text(
                                &p,
                                details.center(),
                                Align2::CENTER_CENTER,
                                format!("Analyzing  {:.0}%", progress * 100.),
                                18.,
                                LILAC,
                            ),
                            State::Waiting => text(
                                &p,
                                details.center(),
                                Align2::CENTER_CENTER,
                                "Waiting for analysis",
                                16.,
                                MUTED,
                            ),
                        }
                    }
                }
                let status = if !self.queue.notice.is_empty() {
                    self.queue.notice.clone()
                } else if self.queue.rows.is_empty() {
                    "MP3   WAV   FLAC   M4A   OGG   AIFF   AAC".into()
                } else {
                    format!(
                        "{} of {} analyzed",
                        self.queue.completed,
                        self.queue.rows.len()
                    )
                };
                title(
                    &p,
                    area(20., body.bottom(), r.width() - 126., 36.),
                    &status,
                    12.,
                    MUTED,
                );
                let end = pos2(r.right() - 20., r.bottom() - 18.);
                text(&p, end, Align2::RIGHT_CENTER, "Offline", 12., MUTED);
                p.circle_filled(end - vec2(49., 0.), 3., MINT);
                if ctx.input(|i| !i.raw.hovered_files.is_empty()) {
                    p.rect_filled(body, 0, Color::from_black_alpha(215));
                    p.rect_stroke(body.shrink(12.), 12, (2., LILAC), StrokeKind::Inside);
                    text(
                        &p,
                        body.center(),
                        Align2::CENTER_CENTER,
                        "Drop to analyze",
                        24.,
                        WHITE,
                    );
                }
            });
    }
}
