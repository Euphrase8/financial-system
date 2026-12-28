#!/usr/bin/env node
// Copies components, with everything they import, into an existing application and fits them to it:
// its Tailwind and React versions, its import alias, and names it already uses. No dependencies.
// It never overwrites a file: one that differs is reported and left alone.
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, posix, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { adaptCode, appTokens, forReact18, ourTokens, presetFile, tokensFile, withoutEffectEvent } from './tokens.mjs';

const FRONTEND = resolve(dirname(fileURLToPath(import.meta.url)), '../frontend');
const SRC = join(FRONTEND, 'src');
const USAGE = `Usage: node add.mjs <component...> --to <app>/src [--dry-run]
       node add.mjs --tokens --to <app>/src     only the tokens
       node add.mjs --list

  --base   also restyle the whole app: page font and color, hidden scrollbars, focus ring
Names are files without their ending: DataTable, Board, or record/Timeline when a name is used twice.`;

const { values: options, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    to: { type: 'string' },
    'dry-run': { type: 'boolean' },
    list: { type: 'boolean' },
    tokens: { type: 'boolean' },
    base: { type: 'boolean' },
  },
});

const walk = (at) =>
  readdirSync(join(SRC, at), { withFileTypes: true }).flatMap((entry) => {
    const path = `${at}/${entry.name}`;
    if (entry.isDirectory()) return walk(path);
    return /\.tsx?$/.test(path) && !/\.test\.tsx?$/.test(path) ? [path] : [];
  });
const files = ['components', 'features', 'lib'].flatMap(walk);
const bare = (path) => path.replace(/\.tsx?$/, '');
const text = (path) => readFileSync(path, 'utf8').replace(/^\uFEFF/, '').replace(/\r\n/g, '\n');
const IMPORT = /((?:from |import\()')([@./\w-]+)(?=')/g;

function find(name) {
  const found = files.filter((path) => bare(path) === name || bare(path).endsWith(`/${name}`));
  if (found.length === 1) return found[0];
  // "MultiSelect" lives in Select.tsx, "FilterPanel" in Filters.tsx.
  const holder = files.find((path) => new RegExp(`export (?:function|const) ${name.replace(/\W/g, '')}\\b`).test(text(join(SRC, path))));
  if (!found.length && holder) return holder;
  if (!found.length) throw new Error(`Unknown component: ${name}. Use --list to see them all.`);
  throw new Error(`${name} is used more than once. Choose from: ${found.map(bare).join(', ')}`);
}

/** The template file an import points at, or undefined for a package. */
function target(path, from) {
  if (!from.startsWith('@/') && !from.startsWith('.')) return undefined;
  const base = from.startsWith('@/') ? from.slice(2) : posix.join(posix.dirname(path), from);
  const local = files.find((file) => bare(file) === base);
  if (!local) throw new Error(`${path} imports ${from}, which is not in the templates`);
  return local;
}

/** Follows imports, so a component arrives complete. */
function collect(names) {
  const wanted = new Set();
  const packages = new Set();
  const queue = names.map(find);
  while (queue.length) {
    const path = queue.pop();
    if (wanted.has(path)) continue;
    wanted.add(path);
    for (const [, , from] of text(join(SRC, path)).matchAll(IMPORT)) {
      const local = target(path, from);
      if (local) queue.push(local);
      else packages.add(from.split('/').slice(0, from.startsWith('@') ? 2 : 1).join('/'));
    }
  }
  return { paths: [...wanted].sort(), packages: [...packages].sort() };
}

const version = (range) => /(\d+)(?:\.(\d+))?/.exec(range ?? '')?.slice(1).map((part) => Number(part ?? 0)) ?? [0, 0];
const major = (range) => version(range)[0];

/** The newest JavaScript the type check knows, or undefined when that is not stated. */
function es(root) {
  const config = ['tsconfig.app.json', 'tsconfig.json'].map((name) => join(root, name)).find(existsSync);
  if (!config) return undefined;
  const code = text(config);
  const said = /"lib"\s*:\s*\[([^\]]*)\]/.exec(code)?.[1] ?? /"target"\s*:\s*("[^"]*")/.exec(code)?.[1] ?? '';
  if (/esnext/i.test(said)) return undefined;
  const years = [...said.matchAll(/"es(20\d\d)(?:\.|")/gi)].map(([, year]) => Number(year));
  return years.length ? Math.max(...years) : undefined;
}

function look(to) {
  let root = to;
  while (!existsSync(join(root, 'package.json')) && dirname(root) !== root) root = dirname(root);
  if (!existsSync(join(root, 'package.json'))) throw new Error(`No package.json above ${to}`);
  const pack = JSON.parse(text(join(root, 'package.json')));
  const has = { ...pack.devDependencies, ...pack.dependencies };
  const styles = readdirSync(to, { recursive: true }).map(String).filter((path) => path.endsWith('.css') && !/(^|[\\/])tokens\.css$/.test(path));
  const theirs = appTokens(styles.map((path) => text(join(to, path))).join('\n'));
  const clash = [...ourTokens()].filter(([name, value]) => theirs.has(name) && theirs.get(name) !== value).map(([name]) => name);
  const tw3 = major(has.tailwindcss) === 3;
  const [, written, , chosen] = (existsSync(join(to, 'tokens.css')) && /^\/\* tokens (beside|shared)( tailwind-\d)?(?: as (\w+))?/.exec(text(join(to, 'tokens.css')))) || [];
  const tailwind = ['js', 'ts', 'cjs', 'mjs'].map((end) => join(root, `tailwind.config.${end}`)).find(existsSync);
  // Our own preset is imported by name, so its "ui-" names never count as the app's.
  const words = [...styles.map((path) => text(join(to, path))), tailwind ? text(tailwind) : ''].join('\n');
  const taken = (one) => new RegExp(`--(?:color-)?${one}-|['"]${one}-|\\b${one}['"]?\\s*:\\s*\\{`).test(words);
  const prefix = chosen ?? (written ? 'ui' : (['ui', 'kit', 'eu'].find((one) => !taken(one)) ?? 'own'));
  const config = ['tsconfig.app.json', 'tsconfig.json', 'jsconfig.json'].map((name) => join(root, name)).find((path) => existsSync(path) && /\/\*"\s*:/.test(text(path)));
  const alias = config ? /"([^"\s]+)\/\*"\s*:\s*\[\s*"([^"]+)\/\*"/.exec(text(config)) : undefined;
  return {
    root,
    has,
    clash,
    tw3,
    tw4: major(has.tailwindcss) === 4,
    before192: major(has.react) > 0 && (major(has.react) < 19 || (major(has.react) === 19 && version(has.react)[1] < 2)),
    react18: major(has.react) > 0 && major(has.react) < 19,
    // Tailwind 3 keeps its names in a config that cannot be read safely, so ours always stand apart there.
    written,
    prefix,
    lib: es(root),
    beside: written ? written === 'beside' : tw3 || clash.length > 0,
    alias: alias && resolve(root, alias[2]) === to ? alias[1] : undefined,
    cn: existsSync(join(to, 'lib/utils.ts')) && /export (?:function|const) cn\b/.test(text(join(to, 'lib/utils.ts'))),
    styles,
  };
}

/** Beside an app's own files, "ui/button.tsx" and "ui/Button.tsx" are one file on Windows and Mac. */
function home(path, app) {
  if (path === 'lib/cn.ts' && app.cn) return 'lib/utils.ts';
  return app.beside ? path.replace(/^(components|lib)\//, '$1/kit/') : path;
}

function fit(path, app) {
  const at = home(path, app);
  let code = text(join(SRC, path)).replace(IMPORT, (whole, start, from) => {
    const local = target(path, from);
    if (!local) return whole;
    const there = bare(home(local, app));
    if (from.startsWith('@/') && app.alias) return `${start}${app.alias}/${there}`;
    const near = posix.relative(posix.dirname(at), there);
    return `${start}${near.startsWith('.') ? near : `./${near}`}`;
  });
  code = adaptCode(code, app);
  if (app.before192) code = withoutEffectEvent(code);
  return app.react18 && path.endsWith('.tsx') ? forReact18(code) : code;
}

function put(full, label, content, kept) {
  if (existsSync(full)) {
    const same = text(full) === content;
    if (!same) kept.push(label);
    return console.log(`${same ? 'same   ' : 'kept   '} ${label}`);
  }
  if (!options['dry-run']) {
    mkdirSync(dirname(full), { recursive: true });
    writeFileSync(full, content);
  }
  console.log(`${options['dry-run'] ? 'would add' : 'added  '} ${label}`);
}

function main() {
  if (options.list) return console.log(files.map(bare).join('\n'));
  if ((!positionals.length && !options.tokens) || !options.to) {
    console.log(USAGE);
    process.exitCode = 1;
    return;
  }
  const to = resolve(options.to);
  if (!existsSync(to)) throw new Error(`Folder not found: ${to}`);
  const app = look(to);
  if (!app.tw3 && !app.tw4) throw new Error('This app does not use Tailwind 3 or 4. Follow the design rules in its own styling instead of copying.');
  const { paths, packages } = collect(positionals);
  const kept = [];
  const next = [];

  // After the first run these belong to the app, which sets its own color in them.
  const first = !app.written;
  if (first) put(join(to, 'tokens.css'), 'tokens.css', tokensFile({ ...app, base: options.base }), kept);
  if (app.tw3 && !existsSync(join(app.root, 'tailwind.tokens.js'))) put(join(app.root, 'tailwind.tokens.js'), '../tailwind.tokens.js', presetFile(app), kept);
  for (const path of paths) {
    if (path === 'lib/cn.ts' && app.cn) continue;
    put(join(to, home(path, app)), home(path, app), fit(path, app), kept);
  }

  const sheets = app.styles.map((path) => text(join(to, path))).join('\n');
  if (!/tokens\.css/.test(sheets)) next.push(app.tw3 ? "Add @import './tokens.css'; as the first line of the app's stylesheet." : "Add @import './tokens.css'; right after the Tailwind import.");
  if (app.tw3) {
    const config = ['js', 'ts', 'cjs', 'mjs'].map((end) => join(app.root, `tailwind.config.${end}`)).find(existsSync);
    if (!config || !/tailwind\.tokens/.test(text(config))) next.push("In the Tailwind config: import tokens from './tailwind.tokens.js', and add presets: [tokens].");
  }
  const ours = JSON.parse(text(join(FRONTEND, 'package.json'))).dependencies;
  const missing = packages.filter((name) => !app.has[name]).map((name) => `${name}@${name === 'tailwind-merge' && app.tw3 ? '^2.6.0' : ours[name]}`);
  if (missing.length) next.push(`Install: ${missing.join(' ')}`);
  const older = packages.filter((name) => app.has[name] && ours[name] && !['react', 'react-dom', 'tailwind-merge'].includes(name) && major(app.has[name]) !== major(ours[name]));
  if (older.length) next.push(`Other major versions, so run the type check: ${older.map((name) => `${name} ${app.has[name]}`).join(', ')}`);
  if (first && app.beside) {
    next.push(`${app.clash.length ? `The app has its own ${app.clash.slice(0, 6).join(' ')}. ` : ''}Ours are named ${app.prefix}-* and live in components/kit, so existing screens do not change.`);
    next.push(`Set --${app.prefix}-accent, --${app.prefix}-accent-hover and --${app.prefix}-accent-ink in tokens.css to the app's main color.`);
  }
  if (!app.alias && paths.length) next.push('No import alias found, so imports are relative.');
  if (first && !options.base) next.push(`Put "${app.beside ? `bg-${app.prefix}-canvas text-sm text-${app.prefix}-ink` : 'bg-canvas text-sm text-ink'}" on the root of a page that uses these.`);
  if (app.lib && app.lib < 2023 && paths.length) next.push(`Set "lib" in the tsconfig to ["ES2023", "DOM", "DOM.Iterable"]. It is ES${app.lib}, and these use newer array methods.`);
  if (kept.length) next.push(`Already there and different, so not changed: ${kept.slice(0, 6).join(', ')}`);
  if (next.length) console.log(`\nNext\n${next.map((line) => `- ${line}`).join('\n')}`);
}

try {
  main();
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
