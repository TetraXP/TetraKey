import { spawn } from 'node:child_process';
import { once } from 'node:events';
import electron from 'electron';
import { createServer } from 'vite';

const server = await createServer();
try {
    await server.listen();
    const app = spawn(electron, ['.'], {
        env: { ...process.env, NODE_ENV: 'development' },
        stdio: 'inherit',
    });
    const [code] = await once(app, 'exit');
    process.exitCode = code ?? 1;
} finally {
    await server.close();
}
