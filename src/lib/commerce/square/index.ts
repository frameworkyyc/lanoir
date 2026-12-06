/**
 * Square implementation of CommerceProvider. Server-side only.
 * Config is resolved lazily so prerendering static pages (which never call Square)
 * works without credentials.
 */
import { FEATURED_CATEGORY } from '../../../config/collections.ts';
import { findCategory, sortForCategory } from '../categories.ts';
import { assertCheckoutable, parseCartLines, quoteLines } from '../cart.ts';
import type { CommerceProvider, Product, ProductQuery } from '../types.ts';
import { loadCatalog } from './catalog.ts';
import { buildPaymentLinkRequest, createPaymentLink } from './checkout.ts';
import type { FetchLike } from './client.ts';
import type { SquareConfig } from './config.ts';

export interface SquareProviderDeps {
  getConfig: () => SquareConfig;
  fetchImpl?: FetchLike;
  newIdempotencyKey?: () => string;
  now?: () => number;
}

const price = (p: Product) => Math.min(...p.variants.map((v) => v.price.amount));

export function createSquareProvider(deps: SquareProviderDeps): CommerceProvider {
  const mapOptions = { featuredCategory: FEATURED_CATEGORY };
  const catalog = (fresh = false) =>
    loadCatalog(deps.getConfig(), { fetchImpl: deps.fetchImpl, mapOptions, fresh, now: deps.now });
  const products = async (fresh = false) => (await catalog(fresh)).products;

  return {
    name: 'square',

    // Square is the source of truth: names, hierarchy, order and artwork all come from the catalogue.
    async getCategories() {
      return (await catalog()).categories;
    },
    async getCategory(idOrSlug) {
      return findCategory((await catalog()).categories, idOrSlug);
    },

    async getProducts(query: ProductQuery = {}) {
      const snapshot = await catalog();
      let list = snapshot.products.filter((p) => {
        if (query.collection && !p.collections.includes(query.collection)) return false;
        if (query.featured && !p.featured) return false;
        if (query.excludeSlug && p.slug === query.excludeSlug) return false;
        return true;
      });
      const category = query.collection ? snapshot.categories.find((c) => c.slug === query.collection) : undefined;
      if (category && !query.sort) list = sortForCategory(list, category.id);
      switch (query.sort) {
        case 'price-asc': list = [...list].sort((a, b) => price(a) - price(b)); break;
        case 'price-desc': list = [...list].sort((a, b) => price(b) - price(a)); break;
        case 'name': list = [...list].sort((a, b) => a.name.localeCompare(b.name)); break;
        default: break;
      }
      return query.limit ? list.slice(0, query.limit) : list;
    },

    async getProduct(slug) {
      return (await products()).find((p) => p.slug === slug);
    },

    async quoteCart(lines) {
      return quoteLines(lines, await products());
    },

    async createCheckout(request, { origin }) {
      const config = deps.getConfig();
      const lines = parseCartLines(request.lines);
      // Re-validate against FRESH catalogue + inventory; never trust what the browser displayed.
      const quote = quoteLines(lines, await products(true));
      assertCheckoutable(quote, request.expectedSubtotal);

      const body = buildPaymentLinkRequest({
        config,
        lines,
        fulfillment: request.fulfillment,
        origin,
        idempotencyKey: (deps.newIdempotencyKey ?? (() => crypto.randomUUID()))(),
      });
      return { url: await createPaymentLink(config, body, deps.fetchImpl) };
    },
  };
}
