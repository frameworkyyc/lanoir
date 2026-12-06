/**
 * Editorial copy for Square categories, i.e. the brand's words that Square cannot hold.
 *
 * Square is the source of truth for WHICH categories exist, their names, hierarchy, order, artwork and
 * product membership (see lib/commerce/square/categories.ts). This file only adds a tagline, a longer
 * description and a visual treatment to categories the owner has asked for. A category with no entry
 * here still gets a page and a nav link, just without extra copy: nothing is invented for it.
 *
 * Entries are keyed by the Square category id (stable across renames). `names` is a fallback for
 * environments whose ids differ (Sandbox, test fixtures); it never overrides an id match.
 *
 * TODO(client): approve collection copy and supply collection photography.
 */
import type { Category, Collection } from '../lib/commerce/types.ts';

/** Square category whose products appear in the shop home "Start here" section. Not shown to customers as a category. */
export const FEATURED_CATEGORY = 'Featured';

export type CollectionVariant = 'pretty-poison' | 'after-dark' | 'mystic-minis' | 'pride' | 'neutral';

export interface CollectionCopy {
  /** Square category id. */
  id: string;
  names?: string[];
  tagline?: string;
  description?: string;
  variant?: CollectionVariant;
}

export const collectionCopy: CollectionCopy[] = [
  {
    id: 'SIGCNXZYHIYCM2TK2PU3KHEI',
    names: ['Pretty Poison'],
    tagline: 'Bold. Dangerous. Playful.',
    description: 'The signature LaNoir collection. Unmistakably ours.',
    variant: 'pretty-poison',
  },
  {
    id: 'GWPY25V7PBTMPKJZC3HH6RWZ',
    names: ['After Dark'],
    // The ONE After Dark tagline, used everywhere (client-approved wording).
    tagline: 'Some truths are only revealed after dark.',
    // No site-written description: Square categories cannot hold one, and the longer See No Evil / Hear No Evil /
    // Speak No Evil copy lives in the Square product descriptions, shown on each product page.
    description: '',
    variant: 'after-dark',
  },
  {
    id: 'URQN7WHJJQOBOLKAZ6OE7FHZ',
    names: ['Mystic Minis'],
    // The ONE Mystic Minis tagline, used everywhere (client-approved wording).
    tagline: 'Pick your spirit. Leave the rest to mystery.',
    description: 'Distinctive pieces at a more approachable scale.',
    variant: 'mystic-minis',
  },
  {
    id: 'RYI5AFO2BZVHGRRDNBXO74NF',
    names: ['Pride Exclusive'],
    tagline: 'LaNoir first. Pride energy.',
    description: 'Pride skull sets, shirts and themed accessories. Empowering, inclusive, unmistakably LaNoir.',
    variant: 'pride',
  },
];

const norm = (s: string) => s.trim().toLowerCase();

export function copyFor(category: Pick<Category, 'id' | 'name'>, entries: CollectionCopy[] = collectionCopy): CollectionCopy | undefined {
  return entries.find((e) => e.id === category.id) ?? entries.find((e) => e.names?.some((n) => norm(n) === norm(category.name)));
}

/** A Square category plus its editorial copy (empty strings when none has been written). */
export function withCopy(category: Category, entries: CollectionCopy[] = collectionCopy): Collection {
  const copy = copyFor(category, entries);
  return { ...category, tagline: copy?.tagline ?? '', description: copy?.description ?? '' };
}

export function variantFor(category: Pick<Category, 'id' | 'name'>, entries: CollectionCopy[] = collectionCopy): CollectionVariant {
  return copyFor(category, entries)?.variant ?? 'neutral';
}
