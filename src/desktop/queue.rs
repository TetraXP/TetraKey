use super::*;
use std::sync::{
    Arc,
    atomic::{AtomicBool, Ordering},
    mpsc,
};
use std::thread;

pub(super) enum State {
    Waiting,
    Reading(f32),
    Done(Analysis),
    Failed(String),
}

pub(super) struct Track {
    pub name: String,
    pub state: State,
}

impl Track {
    pub fn analysis(&self) -> Option<&Analysis> {
        match &self.state {
            State::Done(a) => Some(a),
            _ => None,
        }
    }
}

enum Event {
    List(Vec<String>),
    Progress(f32),
    Finished(Result<Analysis, String>),
    Error(String),
}

struct Worker {
    stop: Arc<AtomicBool>,
    receiver: mpsc::Receiver<Event>,
    current: usize,
}

impl Drop for Worker {
    fn drop(&mut self) {
        self.stop.store(true, Ordering::Relaxed);
    }
}

#[derive(Default)]
pub(super) struct Queue {
    pub rows: Vec<Track>,
    pub selected: usize,
    pub notice: String,
    pub completed: usize,
    waiting: Vec<PathBuf>,
    worker: Option<Worker>,
}

impl Queue {
    pub fn busy(&self) -> bool {
        self.worker.is_some()
    }

    pub fn add(&mut self, ctx: &egui::Context, paths: Vec<PathBuf>) {
        self.waiting.extend(paths);
        if self.busy() || self.waiting.is_empty() {
            return;
        }
        let inputs = std::mem::take(&mut self.waiting);
        let stop = Arc::new(AtomicBool::new(false));
        let (sender, receiver) = mpsc::sync_channel(8);
        self.worker = Some(Worker {
            stop: stop.clone(),
            receiver,
            current: self.rows.len(),
        });
        self.notice.clear();
        let ctx = ctx.clone();
        thread::spawn(move || {
            let notify = |event| {
                let sent = sender.send(event).is_ok();
                if sent {
                    ctx.request_repaint();
                }
                sent
            };
            for path in inputs {
                if stop.load(Ordering::Relaxed) {
                    break;
                }
                let tracks = match crate::files(path) {
                    Ok(files) => files,
                    Err(message) => {
                        notify(Event::Error(message));
                        continue;
                    }
                };
                if !notify(Event::List(
                    tracks.iter().map(|file| crate::filename(file)).collect(),
                )) {
                    break;
                }
                for track in tracks {
                    if stop.load(Ordering::Relaxed) {
                        return;
                    }
                    let analysis = decode::analyze(&track, &stop, |p| {
                        if sender.try_send(Event::Progress(p)).is_ok() {
                            ctx.request_repaint_after(std::time::Duration::from_millis(33));
                        }
                    });
                    if !notify(Event::Finished(analysis)) {
                        return;
                    }
                }
            }
            drop(sender);
            ctx.request_repaint();
        });
    }

    pub fn update(&mut self, ctx: &egui::Context) {
        let Some(worker) = &mut self.worker else {
            return;
        };
        loop {
            match worker.receiver.try_recv() {
                Ok(Event::List(names)) => {
                    self.rows.extend(names.into_iter().map(|name| Track {
                        name,
                        state: State::Waiting,
                    }));
                }
                Ok(Event::Error(message)) => self.notice = message,
                Ok(Event::Progress(p)) => self.rows[worker.current].state = State::Reading(p),
                Ok(Event::Finished(result)) => {
                    self.rows[worker.current].state = match result {
                        Ok(analysis) => {
                            if self.completed == 0 {
                                self.selected = worker.current;
                            }
                            self.completed += 1;
                            State::Done(analysis)
                        }
                        Err(message) => State::Failed(message),
                    };
                    worker.current += 1;
                }
                Err(mpsc::TryRecvError::Empty) => break,
                Err(mpsc::TryRecvError::Disconnected) => {
                    self.finish_batch();
                    self.add(ctx, Vec::new());
                    break;
                }
            }
        }
    }

    pub fn stop(&mut self) {
        self.waiting.clear();
        self.finish_batch();
    }

    fn finish_batch(&mut self) {
        if let Some(worker) = self.worker.take() {
            self.rows.truncate(worker.current);
            self.selected = self.selected.min(self.rows.len().saturating_sub(1));
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn stop_keeps_finished_tracks_and_disconnects_in_flight_results() {
        let (sender, receiver) = mpsc::channel();
        let stop = Arc::new(AtomicBool::new(false));
        let mut queue = Queue {
            worker: Some(Worker {
                stop: stop.clone(),
                receiver,
                current: 0,
            }),
            ..Queue::default()
        };
        let ctx = egui::Context::default();
        sender
            .send(Event::List(vec![
                "one".into(),
                "two".into(),
                "three".into(),
            ]))
            .unwrap();
        sender
            .send(Event::Finished(Ok(Analysis {
                tonic: 9,
                minor: true,
                confidence: 94,
                chroma: [0.; 12],
                frames: vec![],
                seconds: 1.,
            })))
            .unwrap();
        sender.send(Event::Progress(0.5)).unwrap();
        queue.update(&ctx);
        queue.selected = 2;
        queue.add(&ctx, vec!["four.wav".into()]);
        queue.stop();
        assert!(stop.load(Ordering::Relaxed));
        assert!(sender.send(Event::Progress(0.9)).is_err());
        assert!(!queue.busy());
        assert!(queue.waiting.is_empty());
        assert_eq!(queue.completed, 1);
        assert_eq!(queue.rows.len(), 1);
        assert_eq!(queue.rows[queue.selected].name, "one");
    }
}
