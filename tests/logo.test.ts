import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';
import { LOGO_SHA256, logos } from '../src/config/logo.ts';

const sha = (path: string) => createHash('sha256').update(readFileSync(path)).digest('hex');

describe('logo assets are the owner\'s original SVGs, untouched', () => {
  it('the served files are byte-identical to the supplied originals', () => {
    for (const [file, hash] of Object.entries(LOGO_SHA256)) assert.equal(sha(`public/brand/${file}`), hash, file);
  });

  it('the originals kept in src/assets/brand are the same files', () => {
    assert.equal(sha('src/assets/brand/MAIN LOGO.svg'), LOGO_SHA256['logo-main.svg']);
    assert.equal(sha('src/assets/brand/LOGO NO_B.A.W.svg'), LOGO_SHA256['logo-short.svg']);
    assert.equal(sha('src/assets/brand/MONOGRAM.svg'), LOGO_SHA256['logo-monogram.svg']);
  });

  it('are plain vector artwork: no scripts, no external references', () => {
    for (const file of Object.keys(LOGO_SHA256)) {
      const svg = readFileSync(`public/brand/${file}`, 'utf8');
      assert.doesNotMatch(svg, /<script|onload=|onclick=|foreignObject|href="https?:/i, file);
    }
  });

  it('every crop window sits inside the 1500-unit canvas', () => {
    for (const [name, l] of Object.entries(logos)) {
      assert.ok(l.crop.x >= 0 && l.crop.y >= 0 && l.crop.x + l.crop.w <= l.canvas && l.crop.y + l.crop.h <= l.canvas, name);
      assert.equal(l.alt, 'LaNoir — Badass Witchery');
    }
  });
});
