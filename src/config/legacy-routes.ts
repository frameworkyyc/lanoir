/**
 * Old public URLs that must keep working now that categories come from Square.
 *
 * Square category slugs follow the current Square name (so a rename in Square changes the URL). These aliases
 * map URLs that were published earlier to wherever the same thing lives today, as permanent redirects.
 * Targets are looked up in the LIVE Square categories by id (stable), falling back to name.
 * `target: null` means "Square no longer has this category": it redirects to Shop All instead of 404ing.
 */
import type { Category } from '../lib/commerce/types.ts';
import { categoryUrl } from '../lib/commerce/categories.ts';

export interface LegacyAlias {
  /** The old slug, e.g. /collections/frost-flare or /accessories. */
  from: string;
  target: { id?: string; name: string } | null;
}

export const legacyAliases: LegacyAlias[] = [
  { from: 'frost-flare', target: { id: '3C6KEBRLRNLO7NWHNSLZUX3V', name: 'Frost & Flare' } },
  { from: 'accessories', target: { id: 'HBSEAN2CARM4GDXSB7EP365E', name: 'Wear Your Expression - LaNoir Jewelry' } },
  { from: 'accessories-jewelry', target: { id: 'HBSEAN2CARM4GDXSB7EP365E', name: 'Wear Your Expression - LaNoir Jewelry' } },
  { from: 'jewelry', target: { id: 'HBSEAN2CARM4GDXSB7EP365E', name: 'Wear Your Expression - LaNoir Jewelry' } },
  // Statement Wear is not a category in Square, so it has nowhere to point but the whole catalogue.
  { from: 'statement-wear', target: null },
];

const norm = (s: string) => s.trim().toLowerCase();

/** Where an old slug lives now: a category URL, or `/shop`. `undefined` = not an alias. */
export function resolveLegacy(slug: string, categories: Category[], aliases: LegacyAlias[] = legacyAliases): string | undefined {
  const alias = aliases.find((a) => a.from === slug);
  if (!alias) return undefined;
  if (!alias.target) return '/shop';
  const hit = categories.find((c) => c.id === alias.target!.id) ?? categories.find((c) => norm(c.name) === norm(alias.target!.name));
  return hit ? categoryUrl(hit) : '/shop';
}
