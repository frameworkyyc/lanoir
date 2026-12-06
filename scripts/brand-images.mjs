// Generates optimised, transparent WebP derivatives of the supplied brand artwork into public/brand/.
// The MASTER files in src/assets/brand/ are never modified. Run after replacing a master:
//   npm run brand-images
//
// Masters (supplied by the owner, black artwork on transparent, 2000×2000 PNG fallbacks):
//   logo-main.png       MAIN LOGO: monogram + LA NOIR + BADASS WITCHERY
//   logo-monogram.png   MONOGRAM
// When the owner's SVGs ("MAIN LOGO.svg", "LOGO NO_B.A.W.svg", "MONOGRAM.svg") arrive, point `variants` in
// src/config/logo.ts at them and delete this step: SVGs need no derivatives.
//
// Three placements, so every crop is a plain rectangle cut out of a master (no redrawing, no recolouring):
//   main     the whole lockup, for placements with room (footer, card)
//   short    the same lockup WITHOUT the Badass Witchery line (rows above it only), for narrower placements
//            (headers). This is a stand-in cut from MAIN LOGO until the owner's LOGO NO_B.A.W artwork arrives.
//   monogram the LN monogram alone, for genuinely compact placements
// Crop boxes are the measured ink bounds of each master plus a small margin, in source pixels.
import sharp from 'sharp';
import { mkdir } from 'node:fs/promises';

const MAIN = 'src/assets/brand/logo-main.png';
const MONOGRAM = 'src/assets/brand/logo-monogram.png';
const PAD = 26;
// ink bounds measured on the masters: main x 413–1623, y 591–1659 (tagline starts at y 1597); monogram x 530–1668, y 647–1422
const box = (x0, y0, x1, y1) => ({ left: x0 - PAD, top: y0 - PAD, width: x1 - x0 + 1 + PAD * 2, height: y1 - y0 + 1 + PAD * 2 });

const jobs = [
  { src: MAIN, name: 'logo-main', crop: box(413, 591, 1623, 1659), widths: [360, 720, 1080, 1260] },
  { src: MAIN, name: 'logo-short', crop: box(413, 591, 1623, 1553), widths: [360, 720, 1080, 1260] },
  { src: MONOGRAM, name: 'logo-monogram', crop: box(530, 647, 1668, 1422), widths: [112, 224, 448, 672] },
];

await mkdir('public/brand', { recursive: true });
for (const { src, name, crop, widths } of jobs) {
  console.log(`${name}: crop ${crop.width}x${crop.height} from ${src}`);
  for (const w of widths) {
    const out = `public/brand/${name}-${w}.webp`;
    const info = await sharp(src).extract(crop).resize({ width: Math.min(w, crop.width), withoutEnlargement: true }).webp({ quality: 92, alphaQuality: 100, effort: 6 }).toFile(out);
    console.log(' ', out, `${info.width}x${info.height}`, `${Math.round(info.size / 1024)}kB`);
  }
}
