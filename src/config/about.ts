/**
 * Copy for /about. The two sections are Cindy's own wording, supplied in LaNoir_About_Page_Copy.pdf; the heading
 * ("Bold by nature.") and the intro are the existing page treatment and are unchanged.
 *
 * `portrait`: leave undefined until the owner supplies a portrait she has approved for this page. The layout is
 * complete without one (no empty frame is shown); setting it adds the photograph beside the text.
 */
import type { Media } from '../lib/commerce/types.ts';

export interface AboutSection { heading: string; paragraphs: string[]; pull?: string }

export const about = {
  intro: 'An attitude-based brand with dark feminine energy and an inclusive, rebellious edge.',
  sections: [
    {
      heading: 'Meet LaNoir',
      paragraphs: [
        'The name LaNoir has been with me since childhood. Growing up in a bilingual French-English family, I was given the nickname LaNoir because I was born with naturally jet-black hair and blue eyes — a combination my family thought was unusual. It was a little name my family used for me that stuck through the years and eventually became something entirely my own.',
      ],
    },
    {
      heading: 'The Inspiration Behind LaNoir',
      paragraphs: [
        'LaNoir came from this belief that you don’t have to pick just one version of yourself. I’m not just witchy or just feminine or just loud. I’m all of it, and the pink and black say that out loud.',
      ],
      pull: 'Bold by nature is me saying I’m not toning it down.',
    },
  ] satisfies AboutSection[],
  portrait: undefined as Media | undefined,
};
