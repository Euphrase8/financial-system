import { addDays, type Day } from '@/lib/dates';
import { toMinor } from '@/lib/money';

export interface ReceiptLine {
  text: string;
  /** From 0 to 100. */
  confidence: number;
}

/** What a receipt seems to say. What is not sure is missing. */
export interface ReceiptFacts {
  shop?: string;
  day?: Day;
  /** Minor units. */
  total?: number;
}

const SURE = 60;
const totals = /\b(grand\s*total|total|jumla(\s*kuu)?|amount\s*(due|payable)|net\s*amount)\b/i;
const strongest = /\b(grand\s*total|total\s*incl\w*|jumla\s*kuu|amount\s*(due|payable))/i;
const notTotals = /\b(sub\s*-?total|tax|vat|kodi|excl\w*|items?|qty|discount|change|cash|saved|savings|points)\b/i;
const heading = /legal|receipt|risiti|invoice|welcome|karibu|\b(tin|vrn|uin|tel|phone|mobile|p\.?\s*o\.?\s*box|serial|date|time)\b/i;
const money = /(?:^|[^\d.,/:-])(\d{1,3}(?:[, ]\d{3})+(?:\.\d{2})?|\d+(?:\.\d{2})?)(?![\d,:/-])/g;

function amountOf(text: string): number | undefined {
  const last = [...text.matchAll(money)].at(-1)?.[1];
  const value = last ? toMinor(last.replace(/[, ]/g, '')) : 0;
  return value > 0 ? value : undefined;
}

/** One value that every line agrees on, or nothing. */
function agreed<T>(values: (T | undefined)[]): T | undefined {
  const found = new Set(values.filter((value) => value !== undefined));
  return found.size === 1 ? [...found][0] : undefined;
}

function dayIn(text: string): Day | undefined {
  const iso = /\b(20\d{2})[-/.](\d{1,2})[-/.](\d{1,2})\b/.exec(text);
  const usual = /\b(\d{1,2})[-/.](\d{1,2})[-/.](20\d{2}|\d{2})\b/.exec(text);
  const [year, month, day] = iso ? [iso[1], iso[2], iso[3]] : usual ? [usual[3], usual[2], usual[1]] : [];
  if (!year || !month || !day) return undefined;
  const text8 = `${year.length === 2 ? `20${year}` : year}-${month.padStart(2, '0')}-${day.padStart(2, '0')}`;
  const date = new Date(`${text8}T00:00:00Z`);
  // 31 February rolls over to March, so it is not the same day any more.
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === text8 ? text8 : undefined;
}

export function readReceipt(lines: ReceiptLine[], now: Day): ReceiptFacts {
  const sure = lines.filter(({ confidence }) => confidence >= SURE).map(({ text }) => text.trim());
  const candidates = sure.filter((text) => totals.test(text) && (strongest.test(text) || !notTotals.test(text)));
  const best = candidates.filter((text) => strongest.test(text) && !/excl/i.test(text));
  const day = agreed(sure.map(dayIn));
  const shop = sure.slice(0, 8).find((text) => (text.match(/\p{L}/gu)?.length ?? 0) >= 4 && !/\d{3}/.test(text) && !heading.test(text));
  return {
    shop: shop?.replace(/^[^\p{L}\d]+|[^\p{L}\d.)]+$/gu, '').slice(0, 80),
    day: day && day <= now && day > addDays(now, -366) ? day : undefined,
    total: agreed((best.length > 0 ? best : candidates).map(amountOf)),
  };
}
