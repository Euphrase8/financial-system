#!/usr/bin/env node
// Opens the design gallery from this copy of the templates. No dependencies.
// It is built in ~/.euphrase/preview, so nothing is installed inside the skill or a project.
import { execSync, spawn, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';

const TEMPLATES = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const TARGET = join(process.env.EUPHRASE_HOME ?? homedir(), '.euphrase', 'preview');
const SKIP = new Set(['node_modules', 'dist']);
const MARK = '<meta name="euphrase-preview"';

const { values: options } = parseArgs({
  options: {
    port: { type: 'string', default: '5181' },
    'no-open': { type: 'boolean' },
    'files-only': { type: 'boolean' },
    check: { type: 'boolean' },
  },
});

function walk(root, at = '') {
  return readdirSync(join(root, at), { withFileTypes: true }).flatMap((entry) => {
    const path = at ? `${at}/${entry.name}` : entry.name;
    if (entry.isDirectory()) return SKIP.has(entry.name) ? [] : walk(root, path);
    return entry.isFile() ? [path] : [];
  });
}

/** The starter with the gallery on top. Only changed files are written, so an open preview stays quick. */
function build() {
  mkdirSync(TARGET, { recursive: true });
  const files = new Map();
  for (const layer of ['frontend', 'preview']) {
    for (const path of walk(join(TEMPLATES, layer))) files.set(path, readFileSync(join(TEMPLATES, layer, path)));
  }
  for (const path of walk(TARGET)) if (!files.has(path)) rmSync(join(TARGET, path));
  for (const [path, content] of files) {
    const full = join(TARGET, path);
    if (existsSync(full) && readFileSync(full).equals(content)) continue;
    mkdirSync(dirname(full), { recursive: true });
    writeFileSync(full, content);
  }
  return createHash('sha256').update(files.get('package.json')).update(files.get('package-lock.json')).digest('hex');
}

function installPackages(wanted) {
  const stamp = join(TARGET, 'node_modules', '.euphrase');
  if (existsSync(stamp) && readFileSync(stamp, 'utf8') === wanted) return;
  console.log('Installing the preview packages. This happens once per version.');
  execSync('npm ci --no-audit --no-fund', { cwd: TARGET, stdio: 'inherit' });
  writeFileSync(stamp, wanted);
}

async function alreadyOpen(url) {
  try {
    const page = await fetch(url, { signal: AbortSignal.timeout(1500) });
    return (await page.text()).includes(MARK);
  } catch {
    return false;
  }
}

function check() {
  let failed = false;
  for (const script of ['typecheck', 'lint', 'test', 'build']) {
    const { status } = spawnSync(`npm run -s ${script}`, { cwd: TARGET, shell: true, stdio: 'inherit' });
    console.log(`${status === 0 ? 'passed' : 'FAILED'}  ${script}`);
    failed ||= status !== 0;
  }
  if (failed) process.exitCode = 1;
}

async function main() {
  if (!/^\d{2,5}$/.test(options.port)) throw new Error('The port must be a number, for example 5181');
  const wanted = build();
  if (options['files-only']) return console.log(`Preview files are in ${TARGET}`);
  const url = `http://localhost:${options.port}/`;
  if (!options.check && (await alreadyOpen(url))) return console.log(`Already open and refreshed: ${url}`);
  installPackages(wanted);
  if (options.check) return check();
  const vite = [join(TARGET, 'node_modules/vite/bin/vite.js'), '--port', options.port, '--strictPort'];
  if (!options['no-open']) vite.push('--open');
  const server = spawn(process.execPath, vite, { cwd: TARGET, stdio: 'inherit' });
  server.on('exit', (code) => (process.exitCode = code ?? 0));
  for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => server.kill(signal));
}

main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
