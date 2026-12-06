import type { Category, Product } from './commerce/types.ts';

/**
 * A category's picture: Square's own category artwork when it has any, otherwise the first photographed product
 * inside it (descendants included). Never an unrelated image: the picture always belongs to the category it links to.
 */
export function withCollectionImage<T extends Category>(category: T, products: Product[]): T {
  if (category.image?.src) return category;
  const product = products.find((item) => item.collections.includes(category.slug) && item.images[0]?.src);
  return product ? { ...category, image: { ...product.images[0], alt: category.name } } : category;
}
