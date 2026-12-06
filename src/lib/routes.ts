import { categoryUrl } from './commerce/categories.ts';
import type { Category } from './commerce/types.ts';

/** Every Square category (any depth) lives at /collections/<slug>. */
export function collectionUrl(c: Pick<Category, 'slug'>): string {
  return categoryUrl(c);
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
