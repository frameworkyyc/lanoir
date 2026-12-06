/**
 * Which Square categories appear in the shop's "Featured collections" section, and in what order.
 *
 * Default: Pretty Poison, After Dark, Mystic Minis. The list is matched against live Square categories
 * by id or by name (case-insensitive), so a rename in Square does not break it; entries that no longer
 * exist in Square are skipped.
 *
 * Changing it WITHOUT a code change: set the Cloudflare variable FEATURED_COLLECTIONS to a comma-separated
 * list of category names or ids (e.g. "Pretty Poison, After Dark, Mystic Minis"). The order is the display
 * order. Unset or empty = the defaults below. Display copy (taglines) lives in config/collections.ts.
 */
import { copyFor, type CollectionCopy } from './collections.ts';
import type { Category } from '../lib/commerce/types.ts';

export const DEFAULT_FEATURED_COLLECTIONS = ['Pretty Poison', 'After Dark', 'Mystic Minis'];

/** The owner-controlled selection: `raw` is the FEATURED_COLLECTIONS variable (may be undefined). */
export function featuredSelection(raw: string | undefined | null): string[] {
  const list = (raw ?? '').split(/[,\n]/).map((s) => s.trim()).filter(Boolean);
  return list.length > 0 ? list.slice(0, 6) : DEFAULT_FEATURED_COLLECTIONS;
}

/** Resolves the selection against live Square categories, preserving the selection's order and dropping unknowns/duplicates. */
export function pickFeatured(categories: Category[], selection: string[], entries?: CollectionCopy[]): Category[] {
  const norm = (s: string) => s.trim().toLowerCase();
  const out: Category[] = [];
  for (const wanted of selection) {
    const hit = categories.find((c) => c.id === wanted || c.slug === wanted || norm(c.name) === norm(wanted))
      ?? categories.find((c) => copyFor(c, entries)?.names?.some((n) => norm(n) === norm(wanted)));
    if (hit && !out.some((c) => c.id === hit.id)) out.push(hit);
  }
  return out;
}
