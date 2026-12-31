// Runs the production build on `port` with a stub preloaded over the backend API.
import http from 'node:http';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../../', import.meta.url));

export const requester = (port) => (host, path) =>
  new Promise((resolve, reject) => {
    http
      .get({ hostname: '127.0.0.1', port, path, headers: { host }, timeout: 20_000 }, (res) => {
        let body = '';
        res.setEncoding('utf8').on('data', (chunk) => (body += chunk)).on('end', () => resolve({ status: res.statusCode, body }));
      })
      .on('error', reject);
  });

export async function startServer(stub, port) {
  const get = requester(port);
  const child = spawn(
    process.execPath,
    ['--import', new URL(stub, import.meta.url).href, 'node_modules/next/dist/bin/next', 'start', '-p', String(port)],
    { cwd: root }
  );
  let log = '';
  for (const stream of [child.stdout, child.stderr]) stream.on('data', (chunk) => (log += chunk));
  for (let i = 0; i < 60; i++) {
    if (child.exitCode != null) break;
    if (await get('tahbeer.net', '/robots.txt').then(() => true, () => false)) {
      return { get, log: () => log, stop: () => child.kill() };
    }
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  child.kill();
  throw new Error(`next start did not become ready:\n${log.slice(-2000)}`);
}
