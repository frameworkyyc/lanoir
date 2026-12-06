/**
 * Site-wide configuration. Anything the client hasn't supplied is `null` or an
 * empty list with a TODO — components render nothing (or a neutral fallback)
 * rather than inventing information.
 */

export const siteConfig = {
  name: 'LaNoir',
  descriptor: 'Bad Ass Witchery',
  tagline: 'Wear your power. Not their expectations.',
  description:
    'LaNoir is an attitude-based brand with dark feminine energy and an inclusive, rebellious edge. Shop the signature collections: Pretty Poison, After Dark and Mystic Minis.',
  locale: 'en_CA', // TODO(client): confirm locale

  /** Announcement / utility bar. Set `enabled: false` to remove it everywhere. */
  announcement: {
    enabled: true,
    // Brand line only — no offers, shipping or launch claims until supplied.
    text: 'Collections first. Attitude always.',
    href: '/collections' as string | null,
  },

  /** TODO(client): confirmed social handles/URLs. Empty = no social links rendered. */
  social: [] as { label: string; href: string }[],

  /** TODO(client): contact email / form endpoint. */
  contact: { email: null as string | null },

  /** TODO(client): newsletter provider endpoint. `null` = form shows a polite "opening soon" message. */
  newsletter: { action: null as string | null },
};

export interface NavItem {
  label: string;
  href: string;
  /** Highlight in pink (used for the other side of the brand). */
  accent?: boolean;
  /** This item opens the Collections menu, whose entries come live from Square's category tree. */
  menu?: boolean;
}

/**
 * Static top-level navigation. Merchandise categories are NOT listed here: the Collections menu is built
 * at request time from Square (see lib/nav.ts), so adding, renaming or reordering a category in Square
 * changes the site without a code change.
 */
export const primaryNav: NavItem[] = [
  { label: 'Shop All', href: '/shop' },
  { label: 'Collections', href: '/collections', menu: true },
  { label: 'About LaNoir', href: '/about' },
  { label: 'Spiritual Services', href: '/spiritual-services', accent: true },
];

export const footerPolicies: NavItem[] = [
  { label: 'Shipping', href: '/policies/shipping' },
  { label: 'Returns', href: '/policies/returns' },
  { label: 'Privacy', href: '/policies/privacy' },
  { label: 'Terms', href: '/policies/terms' },
];
