import type { APIRoute } from 'astro';
import { commerce } from '~/lib/commerce';
import { findCategory } from '~/lib/commerce/categories';
import { collectionUrl } from '~/lib/routes';
import { resolveLegacy } from '~/config/legacy-routes';

export const prerender = false;

export const GET: APIRoute = async ({ params, redirect, url }) => {
  const slug = params.slug ?? '';
  const categories = await commerce.getCategories();
  const category = findCategory(categories, slug);
  const to = category ? collectionUrl(category) : resolveLegacy(slug, categories);
  if (!to) return new Response(null, { status: 404 });
  return redirect(to + url.search, 301);
};
