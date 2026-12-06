import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';
import { about } from '../src/config/about.ts';

const plain = (s: string) => s.replace(/[’‘]/g, "'").replace(/\s+/g, ' ').trim();

describe('About page copy (Cindy\'s wording from LaNoir_About_Page_Copy.pdf)', () => {
  it('has "Meet LaNoir" then "The Inspiration Behind LaNoir", in that order', () => {
    assert.deepEqual(about.sections.map((s) => s.heading), ['Meet LaNoir', 'The Inspiration Behind LaNoir']);
  });

  it('uses the supplied wording word for word', () => {
    assert.equal(plain(about.sections[0].paragraphs.join(' ')), plain(
      "The name LaNoir has been with me since childhood. Growing up in a bilingual French-English family, I was given the nickname LaNoir because I was born with naturally jet-black hair and blue eyes — a combination my family thought was unusual. It was a little name my family used for me that stuck through the years and eventually became something entirely my own."));
    assert.equal(plain(about.sections[1].paragraphs.join(' ')), plain(
      "LaNoir came from this belief that you don't have to pick just one version of yourself. I'm not just witchy or just feminine or just loud. I'm all of it, and the pink and black say that out loud."));
    assert.equal(plain(about.sections[1].pull ?? ''), plain("Bold by nature is me saying I'm not toning it down."));
  });

  it('keeps the existing "Bold by nature." heading and intro, and the sections come right after them', () => {
    const page = readFileSync('src/pages/about.astro', 'utf8');
    assert.match(page, /Bold\.<br \/><span class="text-pink">By nature\.<\/span>/);
    assert.ok(page.indexOf('about.intro') < page.indexOf('about.sections.map'));
  });

  it('shows no portrait (and no empty frame) until an approved one is supplied', () => {
    assert.equal(about.portrait, undefined);
  });
});
