// The design tokens, and how components and tokens change to fit an application that has its own.
//   beside  the app already uses some of our names: ours get a prefix so neither side changes the other
//   prefix  "ui", or another word when the app uses that as well
//   tw3     Tailwind 3: newer class names are rewritten, and the theme becomes a preset
import { readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const STYLES = join(resolve(dirname(fileURLToPath(import.meta.url)), '..'), 'frontend/src/index.css');
const read = (path) => readFileSync(path, 'utf8').replace(/\r\n/g, '\n');
const css = () => read(STYLES);

/** First value of each custom property. */
export function appTokens(text) {
  const found = new Map();
  for (const [, name, value] of text.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/(--[\w-]+)\s*:\s*([^;{}]+);/g)) {
    if (!found.has(name)) found.set(name, value.trim());
  }
  return found;
}
export const ourTokens = () => appTokens(css());

function block(text, start) {
  let depth = 0;
  for (let at = text.indexOf('{', start); at < text.length; at++) {
    if (text[at] === '{') depth++;
    else if (text[at] === '}' && --depth === 0) return at + 1;
  }
  throw new Error('The template stylesheet has an unclosed block');
}
/** Takes every block that opens with one of these words out of the text. */
function takeOut(text, pattern) {
  const taken = [];
  for (let match = pattern.exec(text); match; match = pattern.exec(text)) {
    const end = block(text, match.index);
    taken.push(text.slice(match.index, end));
    text = text.slice(0, match.index) + text.slice(end).replace(/^\n+/, '\n');
  }
  return { text, taken };
}

const theme = () => appTokens(takeOut(css(), /^@theme inline/m).taken[0]);
const named = (kind) => [...theme()].filter(([name]) => name.startsWith(`--${kind}-`)).map(([name, value]) => [name.slice(kind.length + 3), value]);
const COLORS = new Set(named('color').map(([name]) => name));
const OWN = {
  animate: new Set(named('animate').map(([name]) => name)),
  ease: new Set(['out-expo']),
  shadow: new Set(['float', 'hero']),
  rounded: new Set(['control']),
};
const UTILITIES = new Set(['scroll-x', 'scroll-y', 'scroll-open']);
const COLORED = /^(bg|text|border(?:-[trblxyse])?|ring|outline|fill|stroke|from|via|to|divide|placeholder|caret|accent|decoration)-([a-z]+(?:-[a-z0-9]+)*)(\/.+)?$/;
// Properties that only hold a color or a size of ours. The rest of :root keeps its name.
const VARIABLES = [...appTokens(takeOut(css(), /^@theme inline/m).text).keys()].map((name) => name.slice(2)).sort((a, b) => b.length - a.length);
const VARIABLE = new RegExp(`--(${VARIABLES.join('|')}|chart-(?=\\$))(?![\\w-])|--(chart-)(?=\\$\\{)`, 'g');

/** "sm:hover:bg-accent/10" is two variants and a utility. Colons inside brackets do not count. */
function split(word) {
  const parts = [];
  let depth = 0;
  let from = 0;
  for (let at = 0; at < word.length; at++) {
    if ('[('.includes(word[at])) depth++;
    else if ('])'.includes(word[at])) depth--;
    else if (word[at] === ':' && depth === 0) {
      parts.push(word.slice(from, at));
      from = at + 1;
    }
  }
  return { variants: parts, utility: word.slice(from) };
}

function beside(utility, prefix) {
  const colored = COLORED.exec(utility);
  if (colored && COLORS.has(colored[2])) return `${colored[1]}-${prefix}-${colored[2]}${colored[3] ?? ''}`;
  if (UTILITIES.has(utility)) return `${prefix}-${utility}`;
  const [, kind, name] = /^(animate|ease|shadow|rounded)-(.+)$/.exec(utility) ?? [];
  return kind && OWN[kind].has(name) ? `${kind}-${prefix}-${name}` : utility;
}

const variant3 = (variant) =>
  variant
    .replace(/^aria-(invalid|current)$/, 'aria-[$1=true]')
    .replace(/^has-data-(\[.+\])$/, 'has-[[data-$1]]')
    .replace(/^has-\[\[data-\[(.+)\]\]\]$/, 'has-[[data-$1]]')
    .replace(/^has-(checked|disabled|focus-visible)$/, 'has-[:$1]')
    .replace(/^data-(disabled|highlighted)$/, 'data-[$1]')
    .replace(/^nth-\[(.+)\]$/, '[&:nth-child($1)]');

function utility3(utility) {
  if (utility === 'outline-2') return ['outline', 'outline-2'];
  const next = utility
    .replace(/-\((--[\w-]+)\)$/, '-[var($1)]')
    .replace(/^bg-linear-to-/, 'bg-gradient-to-')
    .replace(/^bg-size-\[(.+)\]$/, 'bg-[length:$1]')
    .replace(/^mask-\[(.+)\]$/, '[mask-image:$1]')
    .replace(/^field-sizing-content$/, '[field-sizing:content]')
    .replace(/^rounded-sm$/, 'rounded-[4px]');
  if (next.startsWith('transition-[')) {
    const properties = next.slice(12, -1).split(',').map((name) => (/^(translate|scale|rotate)$/.test(name) ? 'transform' : name));
    return [`transition-[${[...new Set(properties)].join(',')}]`];
  }
  return [next];
}

export function adaptClass(word, fit) {
  const { variants, utility } = split(word);
  const name = fit.beside ? beside(utility, fit.prefix) : utility;
  if (!fit.tw3) return [...variants, name].join(':');
  return utility3(name).map((one) => [...variants.map(variant3), one].join(':')).join(' ');
}

/** Rewrites the classes and variables of one component. */
export function adaptCode(text, fit) {
  if (!fit.beside && !fit.tw3) return text;
  const done = text.replace(/(?<=^|[\s'"`])[^\s'"`]+(?=$|[\s'"`])/gm, (word) => (/^[a-z@[&*!-]/.test(word) ? adaptClass(word, fit) : word));
  return fit.beside ? renameVariables(done, fit.prefix) : done;
}
const renameVariables = (text, prefix) => text.replace(VARIABLE, (_, name, part) => `--${prefix}-${name ?? part}`);

const GLOBAL = /^(?:@page|@layer base)\b/m;

/** The stylesheet for an existing app. Rules that would restyle every page are left out unless asked for. */
export function tokensFile(fit) {
  let text = css().replace("@import 'tailwindcss';\n\n", '').replace(/^@custom-variant.*\n\n/m, '');
  const globals = takeOut(text, new RegExp(GLOBAL.source, 'm'));
  const extra = fit.base ? `\n${globals.taken.join('\n\n')}\n` : `\n${STILL}\n`;
  text = globals.text;
  const { text: plain, taken } = takeOut(text, /^@theme inline/m);
  text = plain;
  // Apps switch themes with a class as often as with our attribute.
  text = text.replaceAll("[data-theme='dark']", ":is([data-theme='dark'], .dark)");
  if (fit.tw3) {
    const utilities = takeOut(text, /^@utility [\w-]+/m);
    const plainCss = utilities.taken.map((one) => one.replace(/^@utility ([\w-]+)/, '.$1'));
    // Each one is a component class, so "max-sm:scroll-x" works as well.
    text = `${utilities.text}\n@layer utilities {\n${plainCss.join('\n')}\n}\n`;
  } else {
    const keep = [...theme()].filter(([name]) => !/^--(font-sans|radius-(sm|md|lg))$/.test(name));
    text = `@theme inline {\n${keep.map(([name, value]) => `  ${name}: ${value};`).join('\n')}\n}\n\n${text}`;
    if (!taken.length) throw new Error('The template stylesheet has no theme');
  }
  // Light or dark for the whole document is the app's choice, so nothing of ours may depend on its color-scheme.
  if (fit.beside) text = bothThemes(text).replace(/\n  color-scheme: (?:light|dark);(?=\n\})/g, '');
  text = `${text.trim()}\n${extra}`;
  if (fit.beside) {
    const own = fit.prefix;
    text = text.replace(/--(color|animate|shadow|ease)-([\w-]+)(?=\s*:)/g, (_, kind, name) => `--${kind}-${own}-${name}`).replace('--radius-control:', `--radius-${own}-control:`);
    text = renameVariables(text, own).replaceAll('var(--ease-out-expo)', `var(--ease-${own}-out-expo)`);
    text = text.replace(/(@utility |\.)(scroll-(?:x|y|open))\b/g, `$1${own}-$2`);
    const frames = [...text.matchAll(/@keyframes ([\w-]+)/g)].map(([, name]) => name);
    for (const name of frames) {
      text = text.replace(new RegExp(`(@keyframes |animation: |--animate-${own}-[\\w-]+: )${name}\\b`, 'g'), `$1${own}-${name}`);
    }
  }
  const how = `tokens ${fit.beside ? 'beside' : 'shared'} ${fit.tw3 ? 'tailwind-3' : 'tailwind-4'}${fit.beside ? ` as ${fit.prefix}` : ''}`;
  return `/* ${how}. Written by the euphrase add tool. */\n${text}`;
}

/** light-dark() follows color-scheme, which an app may never set. Two rules follow its theme switch instead. */
function bothThemes(text) {
  const pair = /light-dark\(([^(),]+), ([^(),]+)\)/g;
  const dark = ":is([data-theme='dark'], .dark)";
  return text.replace(/^(:root|\[data-[^{\n]+\]) \{\n([^{}]*)\}/gm, (whole, selector, body) => {
    const lines = body.split('\n').filter((line) => line.includes('light-dark('));
    if (!lines.length) return whole;
    return `${selector} {\n${body.replace(pair, '$1')}}\n${selector === ':root' ? dark : `${dark}${selector}`} {\n${lines.join('\n').replace(pair, '$2')}\n}`;
  });
}

const STILL = `@media (prefers-reduced-motion: reduce) {
  *,
  ::before,
  ::after {
    animation-delay: 0s !important;
    animation-duration: 0.01ms !important;
    animation-iteration-count: 1 !important;
    transition-duration: 0.01ms !important;
  }
}`;

/** The same theme as a Tailwind 3 preset. */
export function presetFile(fit) {
  const name = (one) => (fit.beside ? `${fit.prefix}-${one}` : one);
  const variable = (value) => (fit.beside ? renameVariables(value, fit.prefix) : value);
  const expo = theme().get('--ease-out-expo');
  const rows = (entries) => entries.map(([key, value]) => `        '${name(key)}': ${value},`).join('\n');
  const text = (value) => JSON.stringify(variable(value));
  const colors = rows(named('color').map(([key, value]) => [key, `color(${text(value)})`]));
  const shadows = rows(named('shadow').map(([key, value]) => [key, text(value)]));
  const animations = rows(
    named('animate').map(([key, value]) => {
      const still = value.replace('var(--ease-out-expo)', expo);
      return [key, text(fit.beside ? `${fit.prefix}-${still}` : still)];
    }),
  );
  return `// Tokens as a Tailwind 3 preset. Written by the euphrase add tool.
// In the Tailwind config: import tokens from './tailwind.tokens.js', then presets: [tokens]
const color = (value) => ({ opacityValue }) =>
  opacityValue === undefined ? value : \`color-mix(in srgb, \${value} calc(\${opacityValue} * 100%), transparent)\`;
const steps = Object.fromEntries(Array.from({ length: 321 }, (_, at) => [String(at / 2), \`\${at / 8}rem\`]));
const percent = Object.fromEntries(Array.from({ length: 101 }, (_, at) => [String(at), String(at / 100)]));

/** @type {import('tailwindcss').Config} */
export default {
  content: [],
  theme: {
    extend: {
      colors: {
${colors}
      },
      boxShadow: {
${shadows}
      },
      borderRadius: { '${name('control')}': 'var(--${name('corner')})' },
      transitionTimingFunction: { '${name('out-expo')}': '${expo}' },
      transitionDuration: { 250: '250ms', 350: '350ms', 400: '400ms', 600: '600ms' },
      animation: {
${animations}
      },
      spacing: steps,
      opacity: percent,
      scale: { ...percent, 115: '1.15' },
    },
  },
  plugins: [
    ({ addUtilities, addVariant }) => {
      addUtilities({ '.\\\\@container': { 'container-type': 'inline-size' } });
      addVariant('@3xl', '@container (min-width: 48rem)');
    },
  ],
};
`;
}

/** React 18 drops a ref passed as a plain property, and does not know inert as true or false. */
export function forReact18(text) {
  let wrapped = '';
  let out = text.replace(/\binert=\{((?:[^{}]|\{[^{}]*\})+)\}/g, (_, value) => `{...((${value}) ? { inert: '' } : {})}`);
  if (/ComponentProps<|\bref\?:/.test(out)) {
    // Inner components too: a ref stops at the first one that does not pass it on.
    out = out.replace(/^(export )?function ([A-Z]\w*)(\((?:[^()]|\([^()]*\))*\))/gm, (whole, exported = '', name, parameters) => {
      if (!/\.\.\.props\b|^\(props:/.test(parameters)) return whole;
      wrapped += `\n${exported}const ${name} = passRef((props: object, ref) => ${name}Base((ref ? { ...props, ref } : props) as never)) as unknown as typeof ${name}Base;\n`;
      return `function ${name}Base${parameters}`;
    });
  }
  return wrapped ? `import { forwardRef as passRef } from 'react';\n${out}${wrapped}` : out;
}

const EFFECT_EVENT = `
/** React before 19.2 has no useEffectEvent. */
function useEffectEvent<T extends (...args: never[]) => unknown>(run: T): T {
  const latest = useRef(run);
  useLayoutEffect(() => {
    latest.current = run;
  });
  return useCallback(((...args: never[]) => latest.current(...args)) as T, []);
}
`;
export function withoutEffectEvent(text) {
  if (!/import \{[^}]*\buseEffectEvent\b/.test(text)) return text;
  const out = text.replace(/(import \{[^}]*)\buseEffectEvent, /, '$1').trimEnd();
  return `import { useCallback, useLayoutEffect, useRef } from 'react';\n${out}\n${EFFECT_EVENT}`;
}
