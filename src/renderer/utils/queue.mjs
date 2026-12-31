export const formats = ['mp3', 'wav', 'flac', 'm4a', 'ogg', 'aiff', 'aif'];

export function createAnalysisQueue(analyze, publish) {
    let rows = [];
    let busy = false;

    function update(next) {
        rows = next;
        publish(rows);
    }

    async function drain() {
        if (busy) return;
        busy = true;
        try {
            // Stop removes pending rows immediately. The shared decoder must still finish its current file.
            for (;;) {
                const current = rows.find(row => row.status === 'pending');
                if (!current) return;
                const { id, name, file } = current;
                function setStatus(state) {
                    const index = rows.findIndex(row => row.id === id);
                    if (index < 0) return;
                    update(rows.with(index, { id, name, ...state }));
                }
                const progress = value => setStatus({ status: 'analyzing', progress: value });
                progress(0);
                try {
                    const data = new Uint8Array(await file.arrayBuffer());
                    if (!rows.some(row => row.id === id)) continue;
                    const result = await analyze(data, progress);
                    setStatus({ status: 'done', ...result });
                } catch (error) {
                    setStatus({ status: 'error', error: error.message });
                }
            }
        } finally {
            busy = false;
        }
    }

    return {
        add(files) {
            const tracks = Array.from(files)
                .filter(file => formats.some(ext => file.name.toLowerCase().endsWith('.' + ext)))
                .filter(file => !file.webkitRelativePath || file.webkitRelativePath.split('/').length === 2)
                .map(file => ({ id: crypto.randomUUID(), name: file.name, file, status: 'pending' }));
            if (!tracks.length) return false;
            update([...rows, ...tracks]);
            void drain();
            return true;
        },
        stop() {
            update(rows.filter(row => row.status === 'done' || row.status === 'error'));
        },
        clear() {
            update([]);
        },
    };
}
