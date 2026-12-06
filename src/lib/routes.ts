import type { Collection } from './commerce/types.ts';

/** Where each collection lives. Categories get their own top-level routes. */
export function collectionUrl(c: Pick<Collection, 'slug' | 'kind'>): string {
  if (c.kind === 'category') return `/${c.slug}`;
  return `/collections/${c.slug}`;
}

export const productUrl = (slug: string) => `/products/${slug}`;

const legacyProductSlugs: Record<string, string> = {
  'earth-wood': 'earth-and-wood',
  'sand-skull': 'sand-and-skull',
  stillpoint: 'the-stillpoint',
};

export function canonicalProductSlug(slug: string): string {
  return Object.hasOwn(legacyProductSlugs, slug) ? legacyProductSlugs[slug] : slug;
}
