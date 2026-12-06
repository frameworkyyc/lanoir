/**
 * Provider-neutral helpers for the Square category hierarchy. Pure: no network, no globals, no Astro imports
 * (imported directly by node:test).
 */
import type { Category, Product } from './types.ts';

/** URL slug for a category name. Apostrophes are dropped (not turned into hyphens) so "Nature's Alchemy" → "natures-alchemy". */
export function categorySlug(name: string): string {
  const s = name
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/['’‘`]/g, '')
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60)
    .replace(/-+$/g, '');
  return s || 'category';
}

export const categoryUrl = (c: Pick<Category, 'slug'>): string => `/collections/${c.slug}`;

export interface CategoryNode extends Category {
  children: CategoryNode[];
}

/** Direct children, in Square's order. */
export function childrenOf(categories: Category[], parentId: string | undefined): Category[] {
  return categories.filter((c) => c.parentId === parentId).sort(byOrder);
}

/** Top-level categories (including any whose parent is not active, so a hidden parent never hides its children). */
export function topLevel(categories: Category[]): Category[] {
  const ids = new Set(categories.map((c) => c.id));
  return categories.filter((c) => !c.parentId || !ids.has(c.parentId)).sort(byOrder);
}

export function buildTree(categories: Category[]): CategoryNode[] {
  const nodes = new Map<string, CategoryNode>(categories.map((c) => [c.id, { ...c, children: [] }]));
  const roots: CategoryNode[] = [];
  for (const c of [...categories].sort(byOrder)) {
    const node = nodes.get(c.id)!;
    const parent = c.parentId ? nodes.get(c.parentId) : undefined;
    if (parent) parent.children.push(node); else roots.push(node);
  }
  return roots;
}

/** The category's ancestors, nearest parent first. */
export function ancestorsOf(categories: Category[], id: string): Category[] {
  const byId = new Map(categories.map((c) => [c.id, c]));
  const out: Category[] = [];
  const seen = new Set<string>([id]);
  let cur = byId.get(id);
  while (cur?.parentId && !seen.has(cur.parentId)) {
    seen.add(cur.parentId);
    const parent = byId.get(cur.parentId);
    if (!parent) break;
    out.push(parent);
    cur = parent;
  }
  return out;
}

export function findCategory(categories: Category[], idOrSlug: string): Category | undefined {
  return categories.find((c) => c.id === idOrSlug) ?? categories.find((c) => c.slug === idOrSlug);
}

/** Counts each product once per category AND once per ancestor; returns only categories that contain products. */
export function withProductCounts(categories: Category[], products: Product[]): Category[] {
  const counts = new Map<string, number>();
  const bySlug = new Map(categories.map((c) => [c.slug, c]));
  for (const p of products) {
    for (const slug of new Set(p.collections)) {
      const c = bySlug.get(slug);
      if (c) counts.set(c.id, (counts.get(c.id) ?? 0) + 1);
    }
  }
  return categories.map((c) => ({ ...c, productCount: counts.get(c.id) ?? 0 })).filter((c) => c.productCount > 0);
}

/** Orders products inside one category by Square's per-category item ordinal (items without one keep their order, after). */
export function sortForCategory(products: Product[], categoryId: string): Product[] {
  const ordinal = (p: Product) => p.categoryRefs?.find((r) => r.id === categoryId)?.ordinal;
  return products
    .map((p, i) => ({ p, i, o: ordinal(p) }))
    .sort((a, b) => (a.o === undefined ? 1 : 0) - (b.o === undefined ? 1 : 0) || (a.o ?? 0) - (b.o ?? 0) || a.i - b.i)
    .map((x) => x.p);
}

const byOrder = (a: Category, b: Category) => a.order - b.order || a.name.localeCompare(b.name);

export interface NavCategory {
  name: string;
  href: string;
  children: { name: string; href: string }[];
}

/** Top-level Square categories with their direct sub-categories: what the site navigation shows. */
export function toNav(categories: Category[]): NavCategory[] {
  return buildTree(categories).map((c) => ({
    name: c.name,
    href: categoryUrl(c),
    children: c.children.map((child) => ({ name: child.name, href: categoryUrl(child) })),
  }));
}
