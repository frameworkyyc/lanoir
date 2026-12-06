/**
 * Provider-neutral commerce types.
 *
 * UI components import ONLY from these types and from `~/lib/commerce`.
 * A provider adapter (mock, Square) maps its own data into these shapes.
 * Never import provider-specific structures into components.
 *
 * NOTE: imported directly by node:test unit tests (Node type-stripping): keep it free of
 * Astro/Vite-only imports. Only `import type` from 'astro' is allowed (erased at runtime).
 */

import type { ImageMetadata } from 'astro';

/** Amount in MINOR units (cents) so no floating point maths is needed. */
export interface Money {
  amount: number;
  currency: string; // ISO 4217
}

export interface Media {
  /** Local ImageMetadata (imported asset) or a remote URL (e.g. Square CDN). Omit to render the neutral placeholder. */
  src?: ImageMetadata | string;
  alt: string;
  width?: number;
  height?: number;
  /** CSS object-position for deliberate crops, e.g. "50% 20%". */
  focal?: string;
}

/**
 * - available   can be added to cart and purchased
 * - sold-out    tracked inventory says none left (or the merchant marked it sold out)
 * - unavailable cannot be bought online (e.g. no fixed price, not sellable)
 */
export type Availability = 'available' | 'sold-out' | 'unavailable';

export interface Variant {
  /** Provider id of the purchasable unit. For Square this IS the catalog variation ID used on orders. */
  id: string;
  title: string;
  sku?: string;
  price: Money;
  availability: Availability;
  /** Convenience: `availability === 'available'`. */
  available: boolean;
  /** Only present when the provider tracks stock for this variant. `quantity` = units on hand. */
  inventory?: { tracked: boolean; quantity?: number };
  /** e.g. { Size: 'M', Colour: 'Black' }. Empty for products without variations. */
  options: Record<string, string>;
}

/** A selectable option (Size, Colour…) and its values, in merchant order. */
export interface OptionGroup {
  name: string;
  values: { value: string; /** CSS hex colour if the provider supplies one (Square colour options). */ swatch?: string }[];
}

/** A Square modifier such as a colour, finish or add-on. */
export interface ModifierChoice {
  id: string;
  name: string;
  price: Money;
  image?: Media;
  selectedByDefault?: boolean;
}

export interface ModifierGroup {
  id: string;
  name: string;
  minSelected: number;
  /** 0 means Square allows any number. */
  maxSelected: number;
  choices: ModifierChoice[];
  /** Images attached to the list itself rather than to one specific choice. */
  images: Media[];
}

export interface Product {
  id: string;
  slug: string;
  name: string;
  /** Free-form product type if the provider has one. Not used for navigation. */
  category?: string;
  /**
   * Slugs of every Square category this product belongs to, including the ancestors of each category
   * (a product in "Poisoned Petals" is also in its parent "After Dark"). Square owns this membership.
   */
  collections: string[];
  /** Ids of the categories the product is DIRECTLY assigned to in Square, with Square's per-category ordinal. */
  categoryRefs?: { id: string; ordinal: number }[];
  summary?: string;
  description?: string;
  /** Free-form spec rows (materials, dimensions…). Optional per product. */
  details?: { label: string; value: string }[];
  /** Zero images is valid — the UI shows a neutral placeholder. */
  images: Media[];
  variants: Variant[];
  /** Ordered option groups derived from the variants. Empty when there are no options. */
  optionGroups: OptionGroup[];
  /** Square modifier lists applied to this item, in merchant order. */
  modifierGroups: ModifierGroup[];
  featured?: boolean;
}

/**
 * A Square category. Square is the source of truth for the name, hierarchy, ordering, artwork and
 * membership; nothing here is hand-maintained. `id` is Square's stable catalogue id; `slug` is derived
 * from the current name (legacy slugs are redirected in config/legacy-routes.ts).
 */
export interface Category {
  id: string;
  slug: string;
  name: string;
  parentId?: string;
  /** Position among siblings, from Square's own ordering (lower first). */
  order: number;
  /** Square's category artwork (first resolvable image), if any. */
  image?: Media;
  /** Eligible products in this category and all of its descendants (each product counted once). */
  productCount: number;
}

/** A category plus the editorial copy Square cannot hold (tagline, description). */
export interface Collection extends Category {
  tagline: string;
  description: string;
}

export type ProductSort = 'featured' | 'price-asc' | 'price-desc' | 'name';

export interface ProductQuery {
  /** Category slug. Includes products in any descendant category. */
  collection?: string;
  featured?: boolean;
  limit?: number;
  sort?: ProductSort;
  /** Exclude a product (e.g. on "related products"). */
  excludeSlug?: string;
}

// ---- Cart + checkout (provider-neutral) --------------------------------------

/** What the browser is allowed to send: ids and quantities only — NEVER prices. */
export interface CartLineInput {
  variantId: string;
  /** CatalogModifier ids selected for this exact line. */
  modifierIds?: string[];
  quantity: number;
}

export type LineIssue =
  | { code: 'not-found' }
  | { code: 'sold-out' }
  | { code: 'unavailable' }
  | { code: 'invalid-modifiers' }
  | { code: 'insufficient-stock'; available: number };

/** A cart line as validated by the server against the catalogue. */
export interface QuotedLine {
  variantId: string;
  productSlug: string;
  productName: string;
  variantTitle: string;
  options: Record<string, string>;
  modifiers: { id: string; name: string; price: Money }[];
  image?: Media;
  quantity: number;
  unitPrice: Money;
  lineTotal: Money;
  /** Max the customer may buy right now (stock-limited or the global per-line cap). */
  maxQuantity: number;
  issue?: LineIssue;
}

export interface CartQuote {
  lines: QuotedLine[];
  /** Sum of purchasable lines only. Shipping and tax are added by the checkout, not computed here. */
  subtotal: Money | null;
  /** True when every line is purchasable and the cart is non-empty. */
  canCheckout: boolean;
}

export type FulfillmentMethod = 'shipping' | 'pickup';

export interface CheckoutRequest {
  lines: CartLineInput[];
  /** Defaults to 'shipping'. 'pickup' is wired end-to-end but disabled until enabled in config. */
  fulfillment?: FulfillmentMethod;
  /** Optional: subtotal the customer saw (minor units). A mismatch returns PRICE_CHANGED instead of charging a different price silently. */
  expectedSubtotal?: number;
}

export interface CheckoutResult {
  /** Provider-hosted checkout URL to redirect the customer to. */
  url: string;
}

export type CommerceErrorCode =
  | 'not_configured' // credentials/config missing or invalid
  | 'upstream_error' // provider unreachable / returned an error
  | 'invalid_request' // malformed cart or checkout body
  | 'cart_invalid' // a line is unavailable / out of stock / unknown
  | 'price_changed'
  | 'fulfillment_disabled'
  | 'checkout_unavailable'; // provider doesn't support checkout (mock)

/** Safe to show to customers: `message` never contains provider details or secrets. */
export class CommerceError extends Error {
  readonly code: CommerceErrorCode;
  readonly status: number;
  readonly detail?: unknown;
  constructor(code: CommerceErrorCode, message: string, status = 500, detail?: unknown) {
    super(message);
    this.name = 'CommerceError';
    this.code = code;
    this.status = status;
    this.detail = detail;
  }
}

/**
 * The seam between the presentation layer and whichever commerce platform is in use.
 * All price / inventory / checkout validation happens behind this interface, server-side.
 */
export interface CommerceProvider {
  readonly name: string;
  /** Active Square categories (any depth), in Square's order. Empty categories are omitted. */
  getCategories(): Promise<Category[]>;
  /** Looks up by Square id or by current slug. */
  getCategory(idOrSlug: string): Promise<Category | undefined>;
  getProducts(query?: ProductQuery): Promise<Product[]>;
  getProduct(slug: string): Promise<Product | undefined>;
  /** Validates + prices cart lines with current data. Never throws for bad lines; flags them. */
  quoteCart(lines: CartLineInput[]): Promise<CartQuote>;
  /** Re-validates with FRESH data and returns the provider-hosted checkout URL. Throws CommerceError. */
  createCheckout(request: CheckoutRequest, context: { origin: string }): Promise<CheckoutResult>;
}
