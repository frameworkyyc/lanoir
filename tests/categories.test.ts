import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, it } from 'node:test';
import { collectionCopy, copyFor, FEATURED_CATEGORY, variantFor, withCopy } from '../src/config/collections.ts';
import { DEFAULT_FEATURED_COLLECTIONS, featuredSelection, pickFeatured } from '../src/config/featured-collections.ts';
import { legacyAliases, resolveLegacy } from '../src/config/legacy-routes.ts';
import { buildTree, categorySlug, childrenOf, sortForCategory, toNav, topLevel, withProductCounts } from '../src/lib/commerce/categories.ts';
import { mapCategories } from '../src/lib/commerce/square/categories.ts';
import { mapCatalog } from '../src/lib/commerce/square/mapper.ts';
import type { SquareCatalogObject } from '../src/lib/commerce/square/types.ts';

/** A compact copy of the real LaNoir catalogue SHAPE (ids and names are the real ones; ordinals are Square's). */
const LOC = 'LE2GKGAWZDBE9';
const O = (n: number) => -2251799813685248 + n * 16777216;
const img = (id: string, url = `https://cdn.example/${id}.jpg`): SquareCatalogObject => ({ type: 'IMAGE', id, present_at_all_locations: true, image_data: { url } });
const cat = (id: string, name: string, extra: Record<string, unknown> = {}): SquareCatalogObject => ({
  type: 'CATEGORY', id, present_at_all_locations: true,
  category_data: { name, category_type: 'REGULAR_CATEGORY', is_top_level: true, online_visibility: true, ...extra },
});
const top = (id: string, name: string, n: number, extra: Record<string, unknown> = {}) => cat(id, name, { parent_category: { ordinal: O(n) }, ...extra });
const sub = (id: string, name: string, parent: string, n: number, extra: Record<string, unknown> = {}) =>
  cat(id, name, { is_top_level: false, parent_category: { id: parent, ordinal: O(n) }, ...extra });
const variation = (id: string, itemId: string): SquareCatalogObject => ({
  type: 'ITEM_VARIATION', id, present_at_all_locations: true,
  item_variation_data: { item_id: itemId, name: 'Regular', ordinal: 1, pricing_type: 'FIXED_PRICING', price_money: { amount: 2500, currency: 'CAD' }, track_inventory: false },
});
const item = (id: string, name: string, categories: { id: string; ordinal: number }[], extra: Record<string, unknown> = {}): SquareCatalogObject => ({
  type: 'ITEM', id, present_at_all_locations: true, created_at: '2026-01-01T00:00:00Z',
  item_data: { name, product_type: 'REGULAR', categories, variations: [variation(`V_${id}`, id)], ...extra },
});

const objects: SquareCatalogObject[] = [
  img('IMG_AD'), img('IMG_MM'), img('IMG_JEW'),
  // Top level, in Square's order: After Dark, Mystic Minis, Pretty Poison, Pride Exclusive, Road Magic, Jewelry
  top('AD', 'After Dark', 0, { image_ids: ['IMG_AD'] }),
  top('MM', 'Mystic Minis', 1, { image_ids: ['IMG_MM'] }),
  top('PP', 'Pretty Poison', 2),
  top('PRIDE', 'Pride Exclusive', 3),
  top('RM', 'Road Magic', 5),
  top('JEW', 'Wear Your Expression - LaNoir Jewelry', 8, { image_ids: ['IMG_JEW'] }),
  sub('AD_PETALS', 'Poisoned Petals', 'AD', 0),
  sub('AD_HEAR', 'After Dark Hear No Evil Skull Set', 'AD', 4), // no products yet
  sub('JEW_NA', "Nature's Alchemy", 'JEW', 0),
  sub('JEW_FF', 'Frost & Flare', 'JEW', 2),
  sub('MM_GHOST', 'Mystic Ghost', 'MM', 2),
  // Not shown: hidden online, wrong location, deleted, the Featured flag
  top('HIDDEN', 'Hidden Online', 9, { online_visibility: false }),
  { ...top('ELSEWHERE', 'Other Location', 10), present_at_all_locations: false, present_at_location_ids: ['LOTHER'] },
  { ...top('GONE', 'Deleted', 11), is_deleted: true },
  top('FEAT', 'Featured', 12),
  // Items (an item can sit in a sub-category AND its parent, or only the parent)
  item('I_PETALS', 'Poisoned Petals', [{ id: 'AD_PETALS', ordinal: 5 }, { id: 'AD', ordinal: 20 }]),
  item('I_DECADENCE', 'Dark Decadence', [{ id: 'AD', ordinal: 10 }]),
  item('I_GHOST', 'Mystic Ghost', [{ id: 'MM_GHOST', ordinal: 1 }, { id: 'MM', ordinal: 1 }]),
  item('I_NA', 'Sand & Skull', [{ id: 'JEW_NA', ordinal: 1 }, { id: 'JEW', ordinal: 1 }]),
  item('I_FF', 'Clear Glow', [{ id: 'JEW_FF', ordinal: 1 }]), // only in the sub-category: still in Jewelry via its parent
  item('I_PP', 'Pretty Poison Collection', [{ id: 'PP', ordinal: 0 }, { id: 'FEAT', ordinal: 0 }]),
  item('I_RM', 'The Wayfinder', [{ id: 'RM', ordinal: 0 }]),
  item('I_NONE', 'Uncategorised Thing', []),
  item('I_HIDDEN', 'Hidden In Store', [{ id: 'PRIDE', ordinal: 0 }], { ecom_visibility: 'HIDDEN' }),
];

const opts = { locationId: LOC, featuredCategory: FEATURED_CATEGORY };
const categories = withProductCounts(mapCategories(objects, opts), mapCatalog(objects, new Map(), opts));
const products = mapCatalog(objects, new Map(), opts);
const bySlug = (slug: string) => categories.find((c) => c.slug === slug)!;
const product = (name: string) => products.find((p) => p.name === name)!;

describe('Square categories → site categories', () => {
  it('uses Square\'s names, hierarchy and order (no hardcoded list)', () => {
    assert.deepEqual(topLevel(categories).map((c) => c.name), ['After Dark', 'Mystic Minis', 'Pretty Poison', 'Road Magic', 'Wear Your Expression - LaNoir Jewelry']);
    assert.deepEqual(childrenOf(categories, 'AD').map((c) => c.name), ['Poisoned Petals']);
    assert.deepEqual(childrenOf(categories, 'JEW').map((c) => c.name), ["Nature's Alchemy", 'Frost & Flare']);
  });

  it('hides hidden, deleted, other-location, flag and EMPTY categories; keeps a parent whose children have the products', () => {
    const names = categories.map((c) => c.name);
    for (const gone of ['Hidden Online', 'Other Location', 'Deleted', 'Featured', 'After Dark Hear No Evil Skull Set']) assert.ok(!names.includes(gone), gone);
    assert.ok(names.includes('Wear Your Expression - LaNoir Jewelry'));
    assert.ok(!names.includes('Pride Exclusive'), 'its only item is hidden online, so the category is empty');
  });

  it('slugs follow the current Square name and drop apostrophes', () => {
    assert.equal(categorySlug("Nature's Alchemy"), 'natures-alchemy');
    assert.equal(categorySlug('Frost & Flare'), 'frost-and-flare');
    assert.equal(categorySlug('Forbidden Room | +18'), 'forbidden-room-18');
    assert.equal(bySlug('natures-alchemy').id, 'JEW_NA');
  });

  it('carries Square\'s own category artwork; categories without artwork have none (a product photo is used at render time)', () => {
    assert.equal(bySlug('after-dark').image?.src, 'https://cdn.example/IMG_AD.jpg');
    assert.equal(bySlug('road-magic').image, undefined);
  });

  it('a product belongs to its categories AND their ancestors; counts include descendants, once per product', () => {
    assert.deepEqual(product('Poisoned Petals').collections.sort(), ['after-dark', 'poisoned-petals']);
    assert.deepEqual(product('Clear Glow').collections.sort(), ['frost-and-flare', 'wear-your-expression-lanoir-jewelry']);
    assert.equal(bySlug('after-dark').productCount, 2); // Poisoned Petals (in both) + Dark Decadence
    assert.equal(bySlug('wear-your-expression-lanoir-jewelry').productCount, 2);
    assert.equal(bySlug('road-magic').productCount, 1);
  });

  it('keeps uncategorised products (they still appear in Shop All) and drops items hidden online in Square', () => {
    assert.deepEqual(product('Uncategorised Thing').collections, []);
    assert.equal(products.find((p) => p.name === 'Hidden In Store'), undefined);
  });

  it('orders products inside a category by Square\'s item ordinal', () => {
    const inAd = products.filter((p) => p.collections.includes('after-dark'));
    assert.deepEqual(sortForCategory(inAd, 'AD').map((p) => p.name), ['Dark Decadence', 'Poisoned Petals']);
  });

  it('builds the navigation (top level + direct children) from the same tree', () => {
    const nav = toNav(categories);
    assert.equal(nav[0].name, 'After Dark');
    assert.deepEqual(nav[0].children, [{ name: 'Poisoned Petals', href: '/collections/poisoned-petals' }]);
    assert.equal(nav.at(-1)!.href, '/collections/wear-your-expression-lanoir-jewelry');
    assert.equal(buildTree(categories).length, nav.length);
  });

  it('a hidden parent never hides its children (they surface at the top level)', () => {
    const objs = [top('P', 'Parent', 0, { online_visibility: false }), sub('C', 'Child', 'P', 0), item('I', 'Thing', [{ id: 'C', ordinal: 0 }])];
    const cs = withProductCounts(mapCategories(objs, opts), mapCatalog(objs, new Map(), opts));
    assert.deepEqual(cs.map((c) => [c.name, c.parentId]), [['Child', undefined]]);
  });
});

describe('Featured collections are configurable', () => {
  it('defaults to Pretty Poison, After Dark, Mystic Minis, in that order', () => {
    assert.deepEqual(DEFAULT_FEATURED_COLLECTIONS, ['Pretty Poison', 'After Dark', 'Mystic Minis']);
    assert.deepEqual(pickFeatured(categories, featuredSelection(undefined)).map((c) => c.name), ['Pretty Poison', 'After Dark', 'Mystic Minis']);
    assert.deepEqual(pickFeatured(categories, featuredSelection('  ')).map((c) => c.name), ['Pretty Poison', 'After Dark', 'Mystic Minis']);
  });

  it('Nature\'s Alchemy and Frost & Flare are not featured by default', () => {
    const names = pickFeatured(categories, featuredSelection(undefined)).map((c) => c.name);
    assert.ok(!names.includes("Nature's Alchemy") && !names.includes('Frost & Flare'));
  });

  it('can be changed with the FEATURED_COLLECTIONS variable: by name or id, any order; unknowns and duplicates skipped', () => {
    const picked = pickFeatured(categories, featuredSelection('road magic, MM, Nope, Road Magic, after dark'));
    assert.deepEqual(picked.map((c) => c.name), ['Road Magic', 'Mystic Minis', 'After Dark']);
  });
});

describe('Old URLs keep working', () => {
  it('maps retired slugs onto their Square category, or Shop All when Square has none', () => {
    assert.equal(resolveLegacy('frost-flare', categories), '/collections/frost-and-flare');
    assert.equal(resolveLegacy('accessories', categories), '/collections/wear-your-expression-lanoir-jewelry');
    assert.equal(resolveLegacy('statement-wear', categories), '/shop');
    assert.equal(resolveLegacy('no-such-thing', categories), undefined);
    assert.equal(resolveLegacy('accessories', []), '/shop'); // category gone from Square: never a 404
    assert.ok(legacyAliases.every((a) => a.from === a.from.toLowerCase()));
  });
});

describe('Collection copy: ONE tagline for After Dark and Mystic Minis', () => {
  const find = (name: string) => withCopy(bySlug(categorySlug(name)));
  it('After Dark and Mystic Minis carry exactly the approved taglines', () => {
    assert.equal(find('After Dark').tagline, 'Some truths are only revealed after dark.');
    assert.equal(find('Mystic Minis').tagline, 'Pick your spirit. Leave the rest to mystery.');
    assert.equal(variantFor(bySlug('after-dark')), 'after-dark');
  });

  it('copy is matched by Square id first, then by name (Sandbox/fixtures)', () => {
    assert.equal(copyFor({ id: 'GWPY25V7PBTMPKJZC3HH6RWZ', name: 'Renamed In Square' })?.tagline, 'Some truths are only revealed after dark.');
    assert.equal(copyFor({ id: 'SANDBOX', name: 'after dark' })?.variant, 'after-dark');
    assert.equal(copyFor({ id: 'X', name: 'Road Magic' }), undefined);
    assert.equal(new Set(collectionCopy.map((c) => c.id)).size, collectionCopy.length);
  });

  it('no old tagline variant survives anywhere in the storefront source', () => {
    const banned = ['Dark. Seductive', 'Seductive. Confident', 'Sophisticated darkness', 'seductive and restrained', 'Smaller treasures', 'Accessible pieces'];
    const files: string[] = [];
    const walk = (dir: string) => { for (const f of readdirSync(dir)) { const p = join(dir, f); if (statSync(p).isDirectory()) walk(p); else if (/\.(astro|ts|css)$/.test(f)) files.push(p); } };
    walk('src');
    const hits = files.flatMap((f) => { const text = readFileSync(f, 'utf8'); return banned.filter((b) => text.includes(b)).map((b) => `${f}: ${b}`); });
    assert.deepEqual(hits, []);
  });
});
