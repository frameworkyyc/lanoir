/**
 * Cart validation — provider-neutral and PURE. Every decision about price, stock and
 * whether a line may be bought is made here, on the server, from catalogue data.
 * The browser only ever supplies variant ids and quantities.
 */
import { CommerceError } from './types.ts';
import type { CartLineInput, CartQuote, CheckoutRequest, Money, Product, QuotedLine, Variant } from './types.ts';

export const CART_LIMITS = {
  maxLines: 30,
  /** Hard ceiling for any single line. TODO(client): confirm the per-item purchase limit. */
  maxQuantityPerLine: 10,
  /** Absolute parse limit so absurd numbers are rejected outright. */
  maxParsedQuantity: 99,
} as const;

// Square catalog ids are opaque strings. Temporary ids beginning with # never reach production.
const ID = /^[A-Za-z0-9_-]{6,192}$/;
const MAX_MODIFIERS_PER_LINE = 20;

/** Parses untrusted input into clean lines. Duplicate variant ids are merged. Throws invalid_request. */
export function parseCartLines(raw: unknown, opts: { allowEmpty?: boolean } = {}): CartLineInput[] {
  const bad = (msg: string) => new CommerceError('invalid_request', msg, 400);
  if (!Array.isArray(raw)) throw bad('Cart lines must be a list.');
  if (raw.length === 0 && !opts.allowEmpty) throw bad('Your cart is empty.');
  if (raw.length > CART_LIMITS.maxLines) throw bad('Too many items in the cart.');

  const merged = new Map<string, CartLineInput>();
  for (const line of raw) {
    if (typeof line !== 'object' || line === null) throw bad('Invalid cart line.');
    const { variantId, quantity, modifierIds } = line as Record<string, unknown>;
    if (typeof variantId !== 'string' || !ID.test(variantId)) throw bad('Invalid item.');
    if (typeof quantity !== 'number' || !Number.isInteger(quantity) || quantity < 1 || quantity > CART_LIMITS.maxParsedQuantity) {
      throw bad('Invalid quantity.');
    }
    if (modifierIds !== undefined && !Array.isArray(modifierIds)) throw bad('Invalid options.');
    const modifiers = [...new Set((modifierIds ?? []) as unknown[])];
    if (modifiers.length > MAX_MODIFIERS_PER_LINE || modifiers.some((id) => typeof id !== 'string' || !ID.test(id))) throw bad('Invalid options.');
    const sorted = (modifiers as string[]).sort();
    const key = `${variantId}\u0000${sorted.join('\u0000')}`;
    const previous = merged.get(key);
    merged.set(key, {
      variantId,
      ...(sorted.length ? { modifierIds: sorted } : {}),
      quantity: Math.min((previous?.quantity ?? 0) + quantity, CART_LIMITS.maxParsedQuantity),
    });
  }
  return [...merged.values()];
}

const times = (m: Money, q: number): Money => ({ amount: m.amount * q, currency: m.currency });

export function quoteLines(lines: CartLineInput[], products: Product[]): CartQuote {
  const index = new Map<string, { product: Product; variant: Variant }>();
  for (const product of products) for (const variant of product.variants) index.set(variant.id, { product, variant });

  const currency = lines.map((l) => index.get(l.variantId)?.variant.price.currency).find(Boolean) ?? 'USD';
  // Units of a variant are shared by EVERY cart line of it (e.g. the same candle with two different modifier choices),
  // so stock is allocated to lines in cart order: later lines only get what the earlier ones left.
  const taken = new Map<string, number>();
  const quoted: QuotedLine[] = lines.map((line) => {
    const hit = index.get(line.variantId);
    if (!hit) {
      const zero = { amount: 0, currency };
      return {
        variantId: line.variantId, productSlug: '', productName: 'Item no longer available', variantTitle: '', options: {},
        modifiers: [], quantity: line.quantity, unitPrice: zero, lineTotal: zero, maxQuantity: 0, issue: { code: 'not-found' },
      };
    }
    const { product, variant } = hit;
    const stockCap = variant.inventory?.tracked ? (variant.inventory.quantity ?? 0) : Infinity;
    const alreadyTaken = taken.get(variant.id) ?? 0;
    const maxQuantity = variant.available ? Math.max(0, Math.min(CART_LIMITS.maxQuantityPerLine, stockCap - alreadyTaken)) : 0;
    taken.set(variant.id, alreadyTaken + line.quantity);

    const selectedIds = new Set(line.modifierIds ?? []);
    const selectedModifiers = product.modifierGroups.flatMap((group) => group.choices.filter((choice) => selectedIds.has(choice.id)));
    const knownIds = new Set(product.modifierGroups.flatMap((group) => group.choices.map((choice) => choice.id)));
    const invalidModifiers = [...selectedIds].some((id) => !knownIds.has(id)) || product.modifierGroups.some((group) => {
      const count = group.choices.filter((choice) => selectedIds.has(choice.id)).length;
      return count < group.minSelected || (group.maxSelected > 0 && count > group.maxSelected);
    }) || selectedModifiers.some((modifier) => modifier.price.currency !== variant.price.currency);

    const modifierTotal = invalidModifiers ? 0 : selectedModifiers.reduce((sum, modifier) => sum + modifier.price.amount, 0);
    const unitPrice = { amount: variant.price.amount + modifierTotal, currency: variant.price.currency };

    let issue: QuotedLine['issue'];
    if (variant.availability === 'sold-out') issue = { code: 'sold-out' };
    else if (variant.availability === 'unavailable' || variant.price.currency !== currency) issue = { code: 'unavailable' };
    else if (invalidModifiers) issue = { code: 'invalid-modifiers' };
    else if (line.quantity > maxQuantity) issue = { code: 'insufficient-stock', available: maxQuantity };

    return {
      variantId: variant.id,
      productSlug: product.slug,
      productName: product.name,
      variantTitle: variant.title,
      options: variant.options,
      modifiers: selectedModifiers.map((modifier) => ({ id: modifier.id, name: modifier.name, price: modifier.price })),
      image: selectedModifiers.find((modifier) => modifier.image)?.image ?? product.images[0],
      quantity: line.quantity,
      unitPrice,
      lineTotal: times(unitPrice, line.quantity),
      maxQuantity,
      ...(issue ? { issue } : {}),
    };
  });

  const ok = quoted.filter((l) => !l.issue);
  const subtotal = ok.length ? { amount: ok.reduce((s, l) => s + l.lineTotal.amount, 0), currency } : null;
  return { lines: quoted, subtotal, canCheckout: quoted.length > 0 && ok.length === quoted.length };
}

/** Throws unless every line can be bought right now (and, optionally, the price is what the customer saw). */
export function assertCheckoutable(quote: CartQuote, expectedSubtotal?: number): void {
  if (!quote.canCheckout) {
    throw new CommerceError('cart_invalid', 'Some items in your cart are no longer available as shown.', 409, {
      issues: quote.lines.filter((l) => l.issue).map((l) => ({ variantId: l.variantId, issue: l.issue })),
    });
  }
  if (expectedSubtotal !== undefined && quote.subtotal && quote.subtotal.amount !== expectedSubtotal) {
    throw new CommerceError('price_changed', 'Prices in your cart have changed. Please review your cart.', 409);
  }
}

/** Parses an untrusted checkout body. Throws invalid_request. */
export function parseCheckoutRequest(raw: unknown): CheckoutRequest {
  const bad = (msg: string) => new CommerceError('invalid_request', msg, 400);
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) throw bad('Invalid request.');
  const { lines, fulfillment, expectedSubtotal } = raw as Record<string, unknown>;

  if (fulfillment !== undefined && fulfillment !== 'shipping' && fulfillment !== 'pickup') throw bad('Invalid delivery option.');
  if (expectedSubtotal !== undefined && (typeof expectedSubtotal !== 'number' || !Number.isInteger(expectedSubtotal) || expectedSubtotal < 0)) {
    throw bad('Invalid subtotal.');
  }
  return {
    lines: parseCartLines(lines),
    ...(fulfillment ? { fulfillment } : {}),
    ...(expectedSubtotal !== undefined ? { expectedSubtotal } : {}),
  };
}
