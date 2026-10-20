import type { APIRoute } from 'astro';
import { actList, acts, labelOf, type ActId } from '../../lib/data';

// The left rail's chapter lists (see scripts/nav.ts): only the current chapter is in the page HTML.
export function getStaticPaths() {
  return actList.map((act) => ({ params: { act: act.id } }));
}

export const GET: APIRoute = ({ params }) => {
  const act = acts[params.act as ActId];
  const chapters = act.chapters.map((chapter) => ({
    number: chapter.number,
    sections: chapter.sections.map((n) => {
      const section = act.sections.get(n);
      return { n, l: labelOf(act.id, n), t: section?.title_hi ?? 'पाठ अभी अपलोड नहीं हुआ', a: Boolean(section) };
    }),
  }));
  return new Response(JSON.stringify(chapters), { headers: { 'Content-Type': 'application/json; charset=utf-8' } });
};
