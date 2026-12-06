import { commerce } from './commerce';
import { toNav, type NavCategory } from './commerce/categories.ts';

export type { NavCategory };

/**
 * The shop navigation, straight from Square's category tree. Never throws and never holds a page up for long:
 * if Square is slow or down the menu simply falls back to a single "All collections" link.
 */
export async function getNavCategories(timeoutMs = 1500): Promise<NavCategory[]> {
  try {
    const timeout = new Promise<never>((_, reject) => setTimeout(() => reject(new Error('nav timeout')), timeoutMs));
    return toNav(await Promise.race([commerce.getCategories(), timeout]));
  } catch {
    return [];
  }
}
