/**
 * THE ONLY FILE THAT KNOWS HOW THE LOGO ASSETS ARE BUILT.
 *
 * The owner's original SVGs are used unmodified (byte-identical; SHA-256 pinned in tests/logo.test.ts):
 *   MAIN LOGO.svg        monogram + LA NOIR + BADASS WITCHERY       → public/brand/logo-main.svg
 *   LOGO NO_B.A.W.svg    the shorter lockup, no Badass Witchery     → public/brand/logo-short.svg
 *   MONOGRAM.svg         the LN monogram                            → public/brand/logo-monogram.svg
 * The originals (with their real names) are kept in src/assets/brand/. Each SVG is a 1500×1500 canvas with the artwork
 * in the middle, so the component shows only the artwork's window (`crop`, in SVG units) with CSS: the files themselves
 * are never edited, redrawn or recoloured.
 *
 * Which lockup where:
 *   full   MAIN LOGO, the default. Footer, digital card, any placement with room for the Badass Witchery line.
 *   short  LOGO NO_B.A.W, where the full one would shrink the wording to nothing (the site headers).
 *   icon   MONOGRAM, only for genuinely compact placements (landing seal, product fallback).
 *
 * The artwork is BLACK (with a thin white keyline), so on the site's dark surfaces it sits on a light plate (Logo.astro).
 */

export interface LogoAsset {
  src: string;
  /** The visible artwork inside the SVG canvas, with a small margin: x, y, width, height in SVG units. */
  crop: { x: number; y: number; w: number; h: number };
  /** The SVG canvas size the crop is measured in. */
  canvas: number;
  alt: string;
}

const alt = 'LaNoir — Badass Witchery';
const canvas = 1500;

// crop = measured visible bounds of each SVG (rendered, any alpha) + 20 units of margin
export const logos = {
  full: { src: '/brand/logo-main.svg', crop: { x: 290, y: 421, w: 952, h: 844 }, canvas, alt },
  short: { src: '/brand/logo-short.svg', crop: { x: 322, y: 450, w: 904, h: 739 }, canvas, alt },
  icon: { src: '/brand/logo-monogram.svg', crop: { x: 371, y: 463, w: 907, h: 622 }, canvas, alt },
} as const satisfies Record<string, LogoAsset>;

export type LogoKind = keyof typeof logos;

/** Pinned hashes of the supplied originals (the public/ copies must stay byte-identical). */
export const LOGO_SHA256 = {
  'logo-main.svg': '9c81cf6878939af8cae67247b0043780d45baa95bbdf047ff2fb5a508024a30e',
  'logo-short.svg': '56002f470e2a05864ef31333e268d0cc69e8a8f4ae3a80df76246dbba03f1429',
  'logo-monogram.svg': '89f1e6206dbbb0299787140e01cbf91ae24b95e3edd3d3af96ff843045df115b',
} as const;
