import type { APIRoute } from 'astro';
import { canonicalProductSlug, productUrl } from '~/lib/routes';

export const prerender = false;

export const GET: APIRoute = ({ params, redirect, url }) => {
  const slug = params.slug ?? '';
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) return new Response(null, { status: 404 });
  return redirect(productUrl(canonicalProductSlug(slug)) + url.search, 301);
};
