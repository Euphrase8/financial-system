#!/usr/bin/env node
// Describes an existing application in one short page, so work can start at once. It only reads.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { basename, dirname, join, posix, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { appTokens, ourTokens } from './tokens.mjs';

const SKIP = new Set(['node_modules', 'dist', 'build', 'out', 'coverage', 'vendor', 'tmp', 'public', 'target']);
const CODE = /\.(tsx|jsx|ts|js|vue|svelte)$/;
const TEST = /(\.(test|spec|stories|d)\.|__tests__|\/test\/)/;
const FINDINGS = [
  ['Browser alert or confirm', /\b(?:window\.)?(?:alert|confirm)\(\s*['"`]/, 'ui/Dialog, ui/toast'],
  ['Browser select', /<select\b/, 'ui/Select'],
  ['Browser date or time', /type=["'](?:date|time|datetime-local)["']/, 'ui/DatePicker'],
  ['Button made by hand', /<button\b/, 'ui/Button, ui/ActionButton'],
  ['Table made by hand', /<table\b/, 'shared/DataTable'],
  ['Dialog made by hand', /\bfixed inset-0\b/, 'ui/Dialog'],
  ['Status pill', /rounded-full[^"'`]*\b(?:bg|text)-(?:green|red|yellow|amber|blue|gray)-\d|\b(?:bg|text)-(?:green|red|yellow|amber|blue|gray)-\d[^"'`]*rounded-full/, 'shared/StatusText'],
  ['Raw color', /#[0-9a-f]{6}\b|#[0-9a-f]{3}\b(?=["'`;)])|\b(?:bg|text|border)-\[#/i, 'a token'],
  ['Palette color', /\b(?:bg|text|border)-(?:slate|gray|zinc|neutral|stone|red|orange|amber|yellow|green|emerald|teal|sky|blue|indigo|violet|purple|pink|rose)-\d{2,3}\b/, 'a token'],
  ['Gradient', /\bbg-(?:gradient|linear)-to-|linear-gradient\(/, 'a flat surface'],
  ['Fetch inside an effect', /useEffect\([\s\S]{0,160}?\b(?:fetch|axios)\b/, 'the query library in use'],
];

const { values: options, positionals } = parseArgs({
  allowPositionals: true,
  options: { files: { type: 'string', default: '3' } },
});

const read = (path) => readFileSync(path, 'utf8').replace(/\r\n/g, '\n');
const json = (path) => {
  try {
    return JSON.parse(read(path));
  } catch {
    return {};
  }
};
const slash = (path) => path.replaceAll('\\', '/');

function walk(dir, depth = 12) {
  if (depth < 0) return [];
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    if (entry.name.startsWith('.') || SKIP.has(entry.name)) return [];
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return walk(path, depth - 1);
    return entry.isFile() ? [slash(path)] : [];
  });
}

/** Skips files that are generated or too large to be written by hand. */
function load(files) {
  const texts = new Map();
  for (const path of files) {
    const text = read(path);
    if (text.length < 400_000 && !/\.min\.js$/.test(path)) texts.set(path, text);
  }
  return texts;
}

const lineOf = (text, index) => text.slice(0, index).split('\n').length;

function importsOf(path, text, texts, alias) {
  const found = new Map();
  for (const [, names, from] of text.matchAll(/(?:import|export)\s+(?:type\s+)?([\w*{}\s,$]+?)\s+from\s*['"]([^'"]+)['"]/g)) {
    add(names, from);
  }
  for (const [, name, from] of text.matchAll(/(\w+)\s*=\s*(?:React\.)?lazy\([\s\S]{0,40}?import\(\s*['"]([^'"]+)['"]/g)) add(name, from);
  return found;

  function add(names, from) {
    const base = from.startsWith('.')
      ? posix.join(posix.dirname(path), from)
      : alias && from.startsWith(alias.prefix) ? posix.join(alias.target, from.slice(alias.prefix.length)) : undefined;
    if (!base) return;
    const file = [base, ...['tsx', 'jsx', 'ts', 'js', 'vue'].flatMap((end) => [`${base}.${end}`, `${base}/index.${end}`])].find((one) => texts.has(one));
    if (file) for (const name of names.match(/\w+/g) ?? []) if (name !== 'as' && name !== 'type') found.set(name, file);
  }
}

function aliasOf(app) {
  for (const name of ['tsconfig.app.json', 'tsconfig.json', 'jsconfig.json']) {
    if (!existsSync(join(app, name))) continue;
    const match = /"([^"\s]+)\/\*"\s*:\s*\[\s*"([^"]+)\/\*"/.exec(read(join(app, name)));
    if (match) return { prefix: `${match[1]}/`, target: slash(join(app, match[2])) };
  }
  return undefined;
}

/** Follows "export { X } from" through index files to the file that holds the screen. */
function follow(name, file, texts, imports, left = 4) {
  if (!left || !/\/index\.[jt]sx?$/.test(file)) return file;
  const direct = imports.get(file)?.get(name);
  if (direct) return follow(name, direct, texts, imports, left - 1);
  for (const [, from] of texts.get(file).matchAll(/export\s+\*\s+from\s*['"](\.[^'"]+)['"]/g)) {
    const base = posix.join(posix.dirname(file), from);
    const next = ['.tsx', '.ts', '.jsx', '/index.ts', '/index.tsx'].map((end) => base + end).find((one) => texts.has(one));
    if (next && new RegExp(`\\b${name}\\b`).test(texts.get(next))) return follow(name, next, texts, imports, left - 1);
  }
  return file;
}

const WRAPPER = /(route|guard|gate|layout|provider|suspense|boundary|shell|fallback|navigate|redirect|require|permission|protected)/i;

function routes(texts, imports, app) {
  const rows = [];
  const next = json(join(app, 'package.json')).dependencies?.next;
  for (const [path, text] of texts) {
    if (TEST.test(path)) continue;
    const page = next && (/\/(?:src\/)?app\/(.*?)\/?page\.[jt]sx?$/.exec(path) ?? /\/(?:src\/)?pages\/(?!api\/|_)(.*)\.[jt]sx?$/.exec(path));
    if (page) {
      rows.push([`/${page[1].replace(/\([^)]*\)\/?/g, '').replace(/(^|\/)index$/, '')}`, path]);
      continue;
    }
    const starts = [...text.matchAll(/<Route\b[^>]*?\spath=["']([^"']+)["']|[{,\s]path:\s*["']([^"']*)["']/g)];
    if (!/react-router|vue-router|@angular\/router|createBrowserRouter/.test(text)) continue;
    for (const [at, match] of starts.entries()) {
      const after = text.slice(match.index, starts[at + 1]?.index).split(/<\/Route>|\n\s*<Route\b(?![\s\S]*?\spath=)/)[0];
      // The page is the innermost component. Guards, layouts and redirects stand around it.
      const names = [...after.matchAll(/<([A-Z]\w*)|[cC]omponent(?::\s*|=\{)([A-Z]\w*)/g)].map((one) => one[1] ?? one[2]);
      const name = names.findLast((one) => !WRAPPER.test(one) && imports.get(path)?.has(one));
      if (!name && (names.includes('Navigate') || !names.length)) continue;
      const file = name && follow(name, imports.get(path).get(name), texts, imports);
      rows.push([match[1] ?? match[2] ?? '', file ?? `${path}:${lineOf(text, match.index)}`]);
    }
  }
  return rows;
}

function describe(app, root) {
  const at = (path) => slash(relative(root, path)) || '.';
  const pack = json(join(app, 'package.json'));
  const has = { ...pack.devDependencies, ...pack.dependencies };
  const src = existsSync(join(app, 'src')) ? join(app, 'src') : app;
  const files = walk(src);
  const texts = load(files.filter((path) => CODE.test(path)));
  const styles = load(files.filter((path) => path.endsWith('.css')));
  const alias = aliasOf(app);
  const imports = new Map([...texts].map(([path, text]) => [path, importsOf(path, text, texts, alias)]));
  const own = [...texts].filter(([path]) => !TEST.test(path));
  const show = (names) => names.filter((name) => has[name]).map((name) => `${name} ${String(has[name]).replace(/[\^~]/, '')}`).join(', ');

  console.log(`\n# ${pack.name ?? basename(app)} (${at(app)})`);
  console.log(`Built with: ${show(['react', 'next', 'vue', '@angular/core', 'svelte', 'typescript', 'tailwindcss', 'vite']) || 'unknown'}`);
  const libraries = show(['@mui/material', 'antd', '@chakra-ui/react', 'bootstrap', 'react-bootstrap', '@mantine/core', 'react-router-dom', 'react-router', '@tanstack/react-query', 'swr', 'axios', 'react-hook-form', 'zod', 'zustand', 'redux', 'sonner', 'react-hot-toast', 'recharts', 'lucide-react']);
  if (libraries) console.log(`Libraries: ${libraries}`);
  if (Object.keys(has).some((name) => name.startsWith('@radix-ui/')) || existsSync(join(app, 'components.json'))) {
    console.log(`Radix: yes${existsSync(join(app, 'components.json')) ? ', shadcn/ui' : ''}`);
  }
  const manager = [['pnpm-lock.yaml', 'pnpm'], ['yarn.lock', 'yarn'], ['bun.lock', 'bun'], ['package-lock.json', 'npm']].find(([lock]) => existsSync(join(app, lock)) || existsSync(join(root, lock)))?.[1] ?? 'npm';
  console.log(`Commands (${manager}): ${Object.keys(pack.scripts ?? {}).join(', ') || 'none'}`);
  const router = [...texts.values()].some((text) => /createBrowserRouter|createHashRouter/.test(text)) ? 'data router' : [...texts.values()].some((text) => /<(?:Browser|Hash)Router/.test(text)) ? 'component router (UnsavedChanges needs a data router)' : '';
  if (router) console.log(`Router: ${router}`);
  if (/^\D*3/.test(has.tailwindcss ?? '')) console.log('Tailwind 3: copy components with add, which rewrites newer classes');
  console.log(`Import alias: ${alias ? `${alias.prefix} is ${at(alias.target)}/` : 'none'}`);

  const tokens = appTokens([...styles.values()].join('\n'));
  const clash = [...ourTokens()].filter(([name, value]) => tokens.has(name) && tokens.get(name) !== value).map(([name]) => name);
  if (styles.size) console.log(`Styles: ${[...styles.keys()].map(at).slice(0, 4).join(', ')}`);
  if (tokens.size) console.log(`Own tokens: ${tokens.size}${clash.length ? `; same names as ours, other values: ${clash.slice(0, 12).join(' ')}${clash.length > 12 ? ' ...' : ''}` : ''}`);

  const screens = routes(texts, imports, app);
  if (screens.length) {
    console.log('\nScreens');
    for (const [path, file] of screens.slice(0, 60)) console.log(`  ${path || '(index)'}  ${file.startsWith(slash(root)) ? at(file) : file}`);
    if (screens.length > 60) console.log(`  and ${screens.length - 60} more`);
  }

  const uses = new Map();
  for (const [path, found] of imports) if (!TEST.test(path)) for (const file of new Set(found.values())) uses.set(file, (uses.get(file) ?? 0) + 1);
  const shared = [...uses].filter(([path, count]) => count > 1 && /\.(tsx|jsx|vue|svelte)$/.test(path)).sort((a, b) => b[1] - a[1]);
  if (shared.length) {
    console.log('\nShared components, by files that use them');
    for (const [path, count] of shared.slice(0, 15)) console.log(`  ${count}  ${at(path)}`);
  }

  const most = Number(options.files) || 3;
  const rows = FINDINGS.flatMap(([label, pattern, becomes]) => {
    const hits = own.flatMap(([path, text]) => {
      const all = [...text.matchAll(new RegExp(pattern, `g${pattern.flags}`))];
      return all.length ? [{ path, count: all.length, line: lineOf(text, all[0].index) }] : [];
    }).sort((a, b) => b.count - a.count);
    if (!hits.length) return [];
    const where = hits.slice(0, most).map(({ path, count, line }) => `${at(path)}:${line}${count > 1 ? ` (${count})` : ''}`);
    return [`  ${label}: ${hits.reduce((sum, { count }) => sum + count, 0)} in ${hits.length} files, becomes ${becomes}\n    ${where.join('  ')}`];
  });
  if (rows.length) console.log(`\nWorth changing when you touch it\n${rows.join('\n')}`);
  const long = own.map(([path, text]) => [path, text.split('\n').length]).filter(([, lines]) => lines > 300).sort((a, b) => b[1] - a[1]);
  if (long.length) console.log(`  Long files: ${long.slice(0, 5).map(([path, lines]) => `${at(path)} (${lines})`).join('  ')}`);
}

function main() {
  const root = resolve(positionals[0] ?? '.');
  if (!existsSync(root)) throw new Error(`Folder not found: ${root}`);
  const files = walk(root, 4);
  const apps = files
    .filter((path) => basename(path) === 'package.json')
    .map((path) => dirname(path))
    .filter((dir) => {
      const { dependencies = {}, devDependencies = {} } = json(join(dir, 'package.json'));
      return ['react', 'next', 'vue', 'svelte', '@angular/core'].some((name) => dependencies[name] ?? devDependencies[name]);
    });
  const rules = ['AGENTS.md', 'CLAUDE.md', 'PROJECT_PROFILE.md', 'DEVELOPMENT_PROGRESS.md', 'README.md'].filter((name) => existsSync(join(root, name)));
  console.log(`Read first: ${rules.join(', ') || 'no instructions found'}`);
  for (const path of files.filter((one) => basename(one) === 'go.mod')) {
    const modules = new Set(walk(dirname(path), 5).map((one) => /\/internal\/(?:modules\/)?([\w-]+)\//.exec(one)?.[1]).filter(Boolean));
    console.log(`Go API: ${slash(relative(root, dirname(path))) || '.'}${modules.size ? `, modules: ${[...modules].slice(0, 30).join(', ')}` : ''}`);
  }
  if (!apps.length) console.log('No React, Next, Vue, Svelte or Angular application was found up to four folders deep.');
  for (const app of apps) describe(app, root);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    main();
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
