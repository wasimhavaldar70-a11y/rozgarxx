/**
 * Site-wide translation helper.
 *
 * tx('English text') returns the Marathi or Hindi version for the language the
 * visitor picked, or the English text if no translation exists yet. The
 * LanguageProvider sets the current language during render, and the app root
 * re-renders on change, so every tx() call picks up the new language at once.
 */
import { MR } from './mr';
import { HI } from './hi';

export type TxLanguage = 'en' | 'mr' | 'hi';

let current: TxLanguage = 'en';

/** A few layout keys (e.g. the hero headline parts) whose word order differs by language. */
const EN: Record<string, string> = {
  'hero.before': 'Get',
  'hero.highlight': 'hired',
  'hero.after': 'faster,',
  'latest.before': 'Explore'
};

export function setTxLanguage(lang: TxLanguage) {
  current = lang;
}

export function getTxLanguage(): TxLanguage {
  return current;
}

function lookup(s: string): string | undefined {
  if (current === 'en') return EN[s];
  const dict = current === 'mr' ? MR : HI;
  const direct = dict[s];
  if (direct !== undefined) return direct;
  const trimmed = s.trim();
  if (trimmed !== s) {
    const hit = dict[trimmed];
    if (hit !== undefined) {
      const lead = s.slice(0, s.indexOf(trimmed));
      const trail = s.slice(s.indexOf(trimmed) + trimmed.length);
      return lead + hit + trail;
    }
  }
  return undefined;
}

/** Translate a user-visible string. Non-strings are returned unchanged. */
export function tx<T>(value: T): T {
  if (typeof value !== 'string') return value;
  return (lookup(value) ?? value) as unknown as T;
}

/**
 * Translate a sentence with placeholders, e.g.
 * txf('{count} jobs match', { count: 3 }) → "3 नोकऱ्या जुळतात"
 */
export function txf(template: string, vars: Record<string, string | number>): string {
  const base = current === 'en' ? template : lookup(template) ?? template;
  return base.replace(/\{(\w+)\}/g, (m, k) => (k in vars ? String(vars[k]) : m));
}
