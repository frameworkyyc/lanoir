# Catalogue, navigation and collections

Square is the source of truth for **categories** as well as products. Nothing merchandise-specific is hardcoded
in navigation, the shop pages or the footer.

## What comes from Square

| Thing | Square field | Where it shows |
|---|---|---|
| Category names | `category_data.name` | nav, footer, `/collections`, `/shop`, category pages |
| Hierarchy | `category_data.parent_category.id` | menu columns, sub-collection cards, breadcrumbs ("eyebrow") |
| Order | `parent_category.ordinal` (then name) | everywhere categories are listed |
| Artwork | `category_data.image_ids` | category cards. If none: the first photographed product inside it |
| Membership | each item's `categories` (+ every ancestor) | category pages, counts, related products |
| Order of products inside a category | the item's per-category `ordinal` | category pages |
| Hidden online | `online_visibility=false`, `ecom_visibility` HIDDEN/UNAVAILABLE, not at the location, archived | the category/product is simply not shown |

Empty categories (no products, descendants included) are not shown. A hidden parent never hides its children.
The `Featured` category is a flag for the shop-home "Start here" products, not a collection customers browse.

## URLs

Every category, at any depth, is `/collections/<slug>`; the slug follows the current Square name (apostrophes
dropped: "Nature's Alchemy" → `natures-alchemy`). Mappings use Square's **category id**, not the slug.
Old URLs are permanent redirects, configured in `src/config/legacy-routes.ts` (looked up by id, then name):

| Old URL | Goes to |
|---|---|
| `/collections/frost-flare`, `/store/category/frost-flare` | `/collections/frost-and-flare` |
| `/accessories` | the Square "Wear Your Expression - LaNoir Jewelry" category |
| `/statement-wear` | `/shop` (Statement Wear is not a category in Square) |

A new redirect = one line in `legacyAliases`. Anything else unknown is a 404.

## Pages

- `/shop`: every active top-level category as a card (sub-collections linked underneath), then **all** eligible products.
- `/collections`: the Featured collections, then every other top-level category.
- `/collections/<slug>`: sub-collections (if any), then every product in the category and its descendants.
- `/store`: shop home. Hero, Featured collections, Featured products (Square "Featured" category), all products,
  After Dark and Pride features (looked up by category, skipped if Square has none).

## Featured collections (editable without a code change)

Default: **Pretty Poison, After Dark, Mystic Minis**, in that order (Nature's Alchemy and Frost & Flare are
sub-categories of the jewelry category, not featured).

There is **no admin/CMS** in this project, so the smallest workable control is a Cloudflare variable:
`FEATURED_COLLECTIONS` = comma-separated Square category names or ids, in display order, e.g.
`Pretty Poison, After Dark, Mystic Minis`. Unset/empty = the default. Unknown names are skipped; at most 6.
Set it in Cloudflare → Workers & Pages → `lanoir` → Settings → Variables and Secrets (production) or the Preview
base config (staging). Takes effect within the catalogue cache window (≈30 s), no deploy.
Taglines/descriptions are in `src/config/collections.ts` (code), keyed by Square category id.

Options if the owner should edit this herself (none built; each needs approval):
1. **Cloudflare KV + a small Access-protected admin page** (needs a KV namespace and a Cloudflare Access policy);
2. **A Git-based CMS** such as Decap/Keystatic (needs a GitHub OAuth app and an admin route);
3. **Square-native**: a "Featured collections" convention in Square (e.g. category order) — no new infrastructure,
   but ties the website to how the owner orders categories.

## Taglines

- After Dark: **"Some truths are only revealed after dark."** (the only After Dark tagline anywhere).
- Mystic Minis: **"Pick your spirit. Leave the rest to mystery."** (the only Mystic Minis tagline anywhere).
- The longer See No Evil / Hear No Evil / Speak No Evil copy lives in the Square product descriptions and shows on
  each product page. Square categories have no description field, so category pages carry the tagline only.
A test (`tests/categories.test.ts`) fails if an old tagline variant reappears in `src/`.

## Cart

Lines hold a variation id, its modifier ids and a quantity; prices and stock come from the server. There is no limit on
the number of different products (30 lines) and 10 per line. **Stock is shared by every line of one variation**
(e.g. the same candle with two modifier choices), allocated in cart order, so options cannot oversell it.
A modifier list the owner marked "hidden from customers" in Square is never shown or required online.
Most Square variations currently hold **1** in stock, which is why a second unit of the same piece is refused
("Only 1 available"): that is Square's inventory, not a site limit.

## Logos

The owner's original SVGs are used as supplied (from `LaNoir_SVG_Assets.txt`, each SHA-256 verified): `MAIN LOGO.svg`,
`LOGO NO_B.A.W.svg`, `MONOGRAM.svg`. The originals live in `src/assets/brand/`; byte-identical copies are served from
`public/brand/` (`logo-main.svg`, `logo-short.svg`, `logo-monogram.svg`). Each is a 1500×1500 canvas, so the `<Logo />`
component shows only the artwork's window with CSS (`crop` in `src/config/logo.ts`); the files are never edited.
Full lockup in the footer and digital card, the shorter lockup in the site headers, the monogram on the landing seal and
the product fallback. The artwork is black, so it sits on a Warm White plate on dark surfaces. Favicons, the Apple touch
icon and the default Open Graph image (`public/`) still carry the previous mark and need replacing from the approved artwork.

## Diagnostics

Each catalogue refresh logs counts only (`[catalog] mapped { products, withoutImages, unresolvedImageRefs, categories,
emptyCategories }`) and a short sample of ids for unresolved images. No names, URLs or tokens.
