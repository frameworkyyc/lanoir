/**
 * Maps Square catalogue objects into provider-neutral Products. Pure: no network, no globals.
 *
 * Handles: products without variations, size/colour item options, untracked inventory,
 * sold-out variations, products without images, Square categories (hierarchy + membership, ancestors
 * included), location presence, archived/hidden/deleted items.
 */
import type { Media, ModifierGroup, OptionGroup, Product, Variant } from '../types.ts';
import { isTracked, resolveStock, toMoney, type InventoryCounts } from './inventory.ts';
import { mapCategories } from './categories.ts';
import { isPresentAt } from './present.ts';
import type { SquareCatalogObject } from './types.ts';

export interface MapOptions {
  locationId: string;
  /** Name of the Square category that flags homepage products. */
  featuredCategory: string;
  now?: () => number;
  /** Called for anything that could not be resolved (ids only: never URLs, names or tokens). */
  onWarn?: (w: MapWarning) => void;
}

export interface MapWarning {
  code: 'image-missing' | 'image-deleted' | 'image-no-url' | 'image-bad-url' | 'item-images-unresolved';
  itemId: string;
  imageId?: string;
}

const norm = (s: string | undefined) => (s ?? '').trim().toLowerCase();

export function slugify(name: string): string {
  const s = name
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60)
    .replace(/-+$/g, '');
  return s || 'item';
}

export { isPresentAt };

/** Plain text only: descriptions are rendered as text, never as HTML. */
const toPlainText = (s: string | undefined) =>
  (s ?? '').replace(/<[^>]*>/g, ' ').replace(/[ \t]+/g, ' ').replace(/\n{3,}/g, '\n\n').trim();

const HEX = /^#[0-9a-f]{6}$/i;

/** ids of tracked variations — the only ones whose inventory we need to fetch. */
export function trackedVariationIds(objects: SquareCatalogObject[], locationId: string): string[] {
  const ids: string[] = [];
  for (const item of objects) {
    if (item.type !== 'ITEM' || !item.item_data || !isPresentAt(item, locationId) || item.item_data.is_archived) continue;
    for (const v of item.item_data.variations ?? []) {
      if (isPresentAt(v, locationId) && isTracked(v, locationId)) ids.push(v.id);
    }
  }
  return ids;
}

export function mapCatalog(objects: SquareCatalogObject[], counts: InventoryCounts, opts: MapOptions): Product[] {
  const { locationId } = opts;
  const byId = new Map<string, SquareCatalogObject>();
  const index = (o: SquareCatalogObject) => byId.set(o.id, o);
  for (const o of objects) {
    index(o);
    for (const nested of o.item_option_data?.values ?? []) index(nested); // option values can be nested
    for (const nested of o.modifier_list_data?.modifiers ?? []) index(nested); // modifiers are commonly nested in their list
  }

  // Square's own category tree. Membership comes from each item's `categories`; a product also belongs to
  // every ancestor of its categories (so "After Dark" lists the products of "Poisoned Petals").
  const categories = mapCategories(objects, { locationId, featuredCategory: opts.featuredCategory });
  const categoryById = new Map(categories.map((c) => [c.id, c]));
  const featuredId = norm(opts.featuredCategory);
  const rawCategoryName = (id: string | undefined) => norm(byId.get(id ?? '')?.category_data?.name);

  const items = objects
    .filter((o) => o.type === 'ITEM' && o.item_data && isPresentAt(o, locationId) && !o.item_data.is_archived)
    .filter((o) => !o.item_data!.product_type || o.item_data!.product_type === 'REGULAR')
    // Items the owner hid from the online store in Square stay off the website too.
    .filter((o) => !['HIDDEN', 'UNAVAILABLE'].includes(o.item_data!.ecom_visibility ?? ''))
    // Newest first (Square has no manual sort order); name breaks ties so output is deterministic.
    .sort((a, b) => (b.created_at ?? '').localeCompare(a.created_at ?? '') || (a.item_data!.name ?? '').localeCompare(b.item_data!.name ?? ''));

  const usedSlugs = new Set<string>();
  const products: Product[] = [];

  for (const item of items) {
    const data = item.item_data!;
    const name = (data.name ?? '').trim();
    const variations = (data.variations ?? [])
      .filter((v) => v.type === 'ITEM_VARIATION' && v.item_variation_data && isPresentAt(v, locationId))
      .sort((a, b) => (a.item_variation_data!.ordinal ?? 0) - (b.item_variation_data!.ordinal ?? 0));
    if (!name || variations.length === 0) continue;

    // ---- option groups (Size, Colour…) ----------------------------------------------------
    const itemOptionOrder = data.item_options?.map((o) => o.item_option_id ?? '') ?? [];
    const groups = new Map<string, OptionGroup & { rank: number }>();
    const variantOptions = new Map<string, Record<string, string>>();

    for (const v of variations) {
      const opts2: Record<string, string> = {};
      for (const pair of v.item_variation_data!.item_option_values ?? []) {
        const option = byId.get(pair.item_option_id ?? '');
        const value = byId.get(pair.item_option_value_id ?? '');
        const optName = (option?.item_option_data?.display_name || option?.item_option_data?.name || '').trim();
        const valName = (value?.item_option_value_data?.name ?? '').trim();
        if (!optName || !valName) continue;
        opts2[optName] = valName;
        const group = groups.get(optName) ?? { name: optName, values: [], rank: itemOptionOrder.indexOf(pair.item_option_id ?? '') };
        if (!group.values.some((x) => x.value === valName)) {
          const colour = value?.item_option_value_data?.color;
          group.values.push({ value: valName, ...(colour && HEX.test(colour) ? { swatch: colour } : {}) });
        }
        groups.set(optName, group);
      }
      variantOptions.set(v.id, opts2);
    }

    // Several variations but no item options: expose the variation names as one "Option" group.
    if (groups.size === 0 && variations.length > 1) {
      const group: OptionGroup & { rank: number } = { name: 'Option', values: [], rank: 0 };
      for (const v of variations) {
        const n = (v.item_variation_data!.name ?? '').trim() || 'Default';
        variantOptions.set(v.id, { Option: n });
        if (!group.values.some((x) => x.value === n)) group.values.push({ value: n });
      }
      groups.set('Option', group);
    }
    const optionGroups: OptionGroup[] = [...groups.values()]
      .sort((a, b) => (a.rank < 0 ? 99 : a.rank) - (b.rank < 0 ? 99 : b.rank))
      .map(({ name: gName, values }) => ({ name: gName, values }));

    const fallbackCurrency = variations
      .flatMap((v) => [
        v.item_variation_data!.location_overrides?.find((override) => override.location_id === locationId)?.price_money?.currency,
        v.item_variation_data!.price_money?.currency,
      ])
      .find(Boolean) ?? 'USD';

    // ---- modifier lists (colour/finish/add-ons configured as Square modifiers) -----------
    const modifierGroups: ModifierGroup[] = [];
    const modifierInfos = [...(data.modifier_list_info ?? [])]
      .filter((info) => info.enabled !== false)
      // A modifier list the owner hid from customers is for staff at the till: never show it online and never
      // require it (a required list the customer cannot see would make the product impossible to buy).
      .filter((info) => !(info.hidden_from_customer_override === 'YES' || (info.hidden_from_customer_override !== 'NO' && info.hidden_from_customer === true)))
      .sort((a, b) => (a.ordinal ?? 0) - (b.ordinal ?? 0));

    for (const info of modifierInfos) {
      const list = byId.get(info.modifier_list_id ?? '');
      const listData = list?.modifier_list_data;
      if (!list || list.type !== 'MODIFIER_LIST' || !listData || listData.modifier_type === 'TEXT') continue;

      const overrides = new Map((info.modifier_overrides ?? []).map((o) => [o.modifier_id ?? '', o]));
      const nested = listData.modifiers ?? [];
      const modifierObjects = (nested.length ? nested : [...byId.values()].filter((o) => o.type === 'MODIFIER' && o.modifier_data?.modifier_list_id === list.id))
        .filter((o) => o.type === 'MODIFIER' && !!o.modifier_data)
        .sort((a, b) => (a.modifier_data!.ordinal ?? 0) - (b.modifier_data!.ordinal ?? 0));

      const choices = modifierObjects.flatMap((modifier) => {
        const md = modifier.modifier_data!;
        const override = overrides.get(modifier.id);
        const hidden = override?.hidden_online ?? md.hidden_online ?? false;
        const location = md.location_overrides?.find((o) => o.location_id === locationId);
        if (hidden || location?.sold_out) return [];
        const choiceName = (md.name ?? '').trim();
        if (!choiceName) return [];
        const price = toMoney(override?.price_money) ?? toMoney(location?.price_money) ?? toMoney(md.price_money) ?? { amount: 0, currency: fallbackCurrency };

        let image: Media | undefined;
        if (md.image_id) {
          const imageObject = byId.get(md.image_id);
          const url = imageObject?.type === 'IMAGE' && !imageObject.is_deleted ? imageObject.image_data?.url?.trim() : undefined;
          if (url && /^https:\/\//i.test(url)) image = { src: url, alt: imageObject?.image_data?.caption?.trim() || `${name} — ${choiceName}` };
        }
        return [{
          id: modifier.id,
          name: choiceName,
          price,
          ...(image ? { image } : {}),
          ...((override?.on_by_default ?? md.on_by_default) ? { selectedByDefault: true } : {}),
        }];
      });
      if (choices.length === 0) continue;

      const listImages: Media[] = [];
      for (const imageId of listData.image_ids ?? []) {
        const imageObject = byId.get(imageId);
        const url = imageObject?.type === 'IMAGE' && !imageObject.is_deleted ? imageObject.image_data?.url?.trim() : undefined;
        if (url && /^https:\/\//i.test(url)) listImages.push({ src: url, alt: imageObject?.image_data?.caption?.trim() || `${name} — ${listData.name || 'options'}` });
      }

      const listMin = listData.min_selected_modifiers ?? (listData.selection_type === 'SINGLE' ? 1 : 0);
      const listMax = listData.max_selected_modifiers ?? (listData.selection_type === 'SINGLE' ? 1 : 0);
      const minSelected = info.min_selected_modifiers === undefined || info.min_selected_modifiers === -1 ? listMin : Math.max(0, info.min_selected_modifiers);
      const maxSelected = info.max_selected_modifiers === undefined || info.max_selected_modifiers === -1 ? listMax : Math.max(0, info.max_selected_modifiers);
      modifierGroups.push({
        id: list.id,
        name: (listData.name ?? '').trim() || 'Options',
        minSelected,
        maxSelected,
        choices,
        images: listImages,
      });
    }

    // ---- variants -----------------------------------------------------------------------
    const variants: Variant[] = [];
    for (const v of variations) {
      const stock = resolveStock(v, locationId, counts, opts.now);
      const options = variantOptions.get(v.id) ?? {};
      const variationName = (v.item_variation_data!.name ?? '').trim();
      const title = Object.values(options).join(' / ') || variationName || 'Default';
      variants.push({
        id: v.id,
        title,
        sku: v.item_variation_data!.sku || undefined,
        // A variant with no readable price is forced unavailable and never shown as purchasable.
        price: stock.price ?? { amount: 0, currency: fallbackCurrency },
        availability: stock.price ? stock.availability : 'unavailable',
        available: !!stock.price && stock.availability === 'available',
        inventory: stock.inventory,
        options,
      });
    }

    // ---- images ----------------------------------------------------------------------------
    // Item images first (Square returns them in display order; the first is the primary), then any
    // variation-level images. A reference that cannot be resolved is reported (ids only) and skipped:
    // it never affects price, availability or whether the product is listed.
    const imageRefs = [...(data.image_ids ?? []), ...variations.flatMap((v) => v.item_variation_data!.image_ids ?? [])];
    const resolved: { src: string; caption?: string }[] = [];
    const seenUrls = new Set<string>();
    const addImage = (src: string, caption?: string) => {
      if (seenUrls.has(src)) return;
      seenUrls.add(src);
      resolved.push({ src, caption });
    };
    for (const id of new Set(imageRefs)) {
      const obj = byId.get(id);
      if (!obj || obj.type !== 'IMAGE') { opts.onWarn?.({ code: 'image-missing', itemId: item.id, imageId: id }); continue; }
      if (obj.is_deleted) { opts.onWarn?.({ code: 'image-deleted', itemId: item.id, imageId: id }); continue; }
      const url = obj.image_data?.url?.trim();
      if (!url) { opts.onWarn?.({ code: 'image-no-url', itemId: item.id, imageId: id }); continue; }
      if (!/^https:\/\//i.test(url)) { opts.onWarn?.({ code: 'image-bad-url', itemId: item.id, imageId: id }); continue; }
      addImage(url, obj.image_data?.caption?.trim() || undefined);
    }
    // Square Online image URLs are a valid fallback when no IMAGE object resolved.
    if (resolved.length === 0) for (const uri of data.ecom_image_uris ?? []) if (/^https:\/\//i.test(uri ?? '')) addImage(uri);
    if (resolved.length === 0 && imageRefs.length > 0) opts.onWarn?.({ code: 'item-images-unresolved', itemId: item.id });
    const images: Media[] = resolved.map((r, i) => ({
      src: r.src,
      alt: r.caption || (resolved.length > 1 ? `${name} — photo ${i + 1} of ${resolved.length}` : name),
    }));

    // ---- categories → membership / featured ----------------------------------------------------
    const refs = [
      ...(data.categories ?? []).map((c) => ({ id: c.id ?? '', ordinal: c.ordinal })),
      ...(data.category_id ? [{ id: data.category_id, ordinal: undefined }] : []),
    ].filter((r) => r.id);
    const directIds = [...new Set(refs.map((r) => r.id))];
    const memberSlugs = new Set<string>();
    for (const id of directIds) {
      let cur = categoryById.get(id);
      const seen = new Set<string>();
      while (cur && !seen.has(cur.id)) {
        seen.add(cur.id);
        memberSlugs.add(cur.slug);
        cur = cur.parentId ? categoryById.get(cur.parentId) : undefined;
      }
    }
    const categoryRefs = directIds
      .filter((id) => categoryById.has(id))
      .map((id) => ({ id, ordinal: refs.find((r) => r.id === id)?.ordinal ?? Number.MAX_SAFE_INTEGER }));

    // ---- slug (unique, stable) -----------------------------------------------------------------
    let slug = slugify(name);
    if (usedSlugs.has(slug)) slug = `${slug}-${item.id.slice(-4).toLowerCase()}`;
    usedSlugs.add(slug);

    products.push({
      id: item.id,
      slug,
      name,
      description: toPlainText(data.description_plaintext) || toPlainText(data.description) || undefined,
      collections: [...memberSlugs],
      categoryRefs,
      images,
      variants,
      optionGroups,
      modifierGroups,
      featured: directIds.some((id) => rawCategoryName(id) === featuredId),
    });
  }
  return products;
}
