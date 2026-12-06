/**
 * Reads Square CATEGORY objects into provider-neutral Categories. Pure: no network, no globals.
 *
 * Square is the source of truth for names, hierarchy (parent_category), order, artwork and online
 * visibility. A category is active when it is not deleted, is present at the configured location, is a
 * regular (retail) category and has not been hidden online. The "Featured" flag category is excluded:
 * it marks products for the shop home, it is not something customers browse.
 */
import { categorySlug } from '../categories.ts';
import type { Category, Media } from '../types.ts';
import { isPresentAt } from './present.ts';
import type { SquareCatalogObject } from './types.ts';

const norm = (s: string | undefined) => (s ?? '').trim().toLowerCase();

export function imageFor(byId: Map<string, SquareCatalogObject>, ids: string[] | undefined, alt: string): Media | undefined {
  for (const id of ids ?? []) {
    const obj = byId.get(id);
    const url = obj?.type === 'IMAGE' && !obj.is_deleted ? obj.image_data?.url?.trim() : undefined;
    if (url && /^https:\/\//i.test(url)) return { src: url, alt: obj?.image_data?.caption?.trim() || alt };
  }
  return undefined;
}

export interface CategoryOptions {
  locationId: string;
  /** Name of the Square category that flags homepage products (not shown to customers). */
  featuredCategory: string;
}

/** All active categories, ordered as in Square, with unique slugs. `productCount` is filled in later. */
export function mapCategories(objects: SquareCatalogObject[], opts: CategoryOptions): Category[] {
  const byId = new Map<string, SquareCatalogObject>();
  for (const o of objects) byId.set(o.id, o);

  const raw = objects.filter((o) => {
    const d = o.category_data;
    if (o.type !== 'CATEGORY' || !d || !isPresentAt(o, opts.locationId)) return false;
    if (d.category_type && d.category_type !== 'REGULAR_CATEGORY') return false;
    if (d.online_visibility === false) return false;
    const name = (d.name ?? '').trim();
    return !!name && norm(name) !== norm(opts.featuredCategory);
  });

  const active = new Set(raw.map((o) => o.id));
  const ordinalOf = (o: SquareCatalogObject): number => {
    const d = o.category_data!;
    return d.parent_category?.ordinal ?? d.location_overrides?.find((l) => l.location_id === opts.locationId)?.ordinal ?? Number.MAX_SAFE_INTEGER;
  };

  // Sort first so slug de-duplication is deterministic whatever order Square returns the objects in.
  const sorted = [...raw].sort((a, b) => ordinalOf(a) - ordinalOf(b) || (a.category_data!.name ?? '').localeCompare(b.category_data!.name ?? '') || a.id.localeCompare(b.id));
  const usedSlugs = new Set<string>();
  return sorted.map((o): Category => {
    const d = o.category_data!;
    const name = (d.name ?? '').trim();
    let slug = categorySlug(name);
    if (usedSlugs.has(slug)) slug = `${slug}-${o.id.slice(-4).toLowerCase()}`;
    usedSlugs.add(slug);
    const parent = d.parent_category?.id;
    const image = imageFor(byId, d.image_ids, name);
    return {
      id: o.id,
      slug,
      name,
      ...(parent && active.has(parent) ? { parentId: parent } : {}),
      order: ordinalOf(o),
      ...(image ? { image } : {}),
      productCount: 0,
    };
  });
}
