import type { APIRoute } from 'astro';

export const prerender = false;

// Square generates a payment link for the shopper's cart when they continue to checkout.
export const GET: APIRoute = ({ redirect }) => redirect('/cart', 302);
