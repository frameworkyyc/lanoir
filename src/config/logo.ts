/**
 * THE ONLY FILE THAT KNOWS HOW THE LOGO ASSETS ARE BUILT.
 *
 * Masters (never modified) live in src/assets/brand/ and were supplied by the owner as black artwork on a
 * transparent ground (PNG fallbacks of MAIN LOGO.svg / LOGO NO_B.A.W.svg / MONOGRAM.svg):
 *   logo-main.png       monogram + LA NOIR + BADASS WITCHERY
 *   logo-monogram.png   the LN monogram
 * `npm run brand-images` cuts plain rectangles out of them (see scripts/brand-images.mjs) into static WebP files in
 * public/brand/, so server-rendered pages never need runtime image transformation.
 *
 * Which lockup where:
 *   full   MAIN LOGO, the default. Footer, digital card, any placement with room for the Badass Witchery line.
 *   short  the lockup without the Badass Witchery line, where the full one would shrink the wording to nothing
 *          (the site headers). Stand-in cut from MAIN LOGO until LOGO NO_B.A.W.svg is supplied.
 *   icon   the monogram, only for genuinely compact placements (landing seal, product fallback).
 *
 * The artwork is BLACK, so it always sits on a light plate (see Logo.astro) on the site's dark surfaces. It is never
 * recoloured, redrawn or retyped. When the SVG masters arrive: point `variants` at them (one entry, no widths needed),
 * keep the `ratio`s, and delete the derivatives step.
 */

export interface LogoVariant { w: number; url: string }
export interface LogoAsset {
  variants: LogoVariant[];
  /** Intrinsic pixel size of the largest variant (sets the aspect ratio, so there is no layout shift). */
  width: number;
  height: number;
  alt: string;
}

const make = (name: string, widths: number[], width: number, height: number): LogoAsset => ({
  variants: widths.map((w) => ({ w, url: `/brand/${name}-${w}.webp` })),
  width,
  height,
  alt: 'LaNoir — Badass Witchery',
});

export const logos = {
  full: make('logo-main', [360, 720, 1080, 1260], 1260, 1118),
  short: make('logo-short', [360, 720, 1080, 1260], 1260, 1013),
  icon: make('logo-monogram', [112, 224, 448, 672], 672, 467),
} as const;

export type LogoKind = keyof typeof logos;

/** Brand System minimum for the full lockup on screen. */
export const FULL_LOGO_MIN_PX = 160;
