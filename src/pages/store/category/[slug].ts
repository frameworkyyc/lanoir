import type { APIRoute } from 'astro';
import { commerce } from '~/lib/commerce';
import { collectionUrl } from '~/lib/routes';

export const prerender = false;

export const GET: APIRoute = async ({ params, redirect, url }) => {
  const slug = params.slug === 'frost-and-flare' ? 'frost-flare' : params.slug;
  const collection = await commerce.getCollection(slug ?? '');
  if (!collection) return new Response(null, { status: 404 });
  return redirect(collectionUrl(collection) + url.search, 301);
};
