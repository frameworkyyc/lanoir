import type { Collection, Product } from './commerce/types.ts';

export function withCollectionImage(collection: Collection, products: Product[]): Collection {
  if (collection.image?.src) return collection;
  const product = products.find((item) => item.collections.includes(collection.slug) && item.images[0]?.src);
  return product ? { ...collection, image: { ...product.images[0], alt: collection.image?.alt ?? collection.name } } : collection;
}
