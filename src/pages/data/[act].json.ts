import type { APIRoute } from 'astro';
import { actList, actOf, formLabel, formPath, labelOf, type ActId } from '../../lib/data';

// The left rail's chapter lists (see scripts/nav.ts): only the current chapter is in the page HTML.
export function getStaticPaths() {
  return actList.map((act) => ({ params: { act: act.id } }));
}

export const GET: APIRoute = ({ params }) => {
  const act = actOf(params.act as ActId);
  const chapters = act.chapters.map((chapter) => ({
    number: chapter.number,
    sections: chapter.sections.map((n) => {
      const section = act.sections.get(n);
      return { n, l: labelOf(act.id, n), t: section?.title_hi ?? 'पाठ अभी अपलोड नहीं हुआ', a: Boolean(section) };
    }),
  }));
  // The Second Schedule's forms, as one more group: each with its own link and label.
  if (act.forms.length) {
    chapters.push({
      number: 'forms',
      sections: act.forms.map((form) => ({
        n: `f${form.number}`,
        l: `प्ररूप ${formLabel(form)}`,
        t: form.title_hi,
        a: true,
        h: formPath(act.id, form.number),
        s: `प्ररूप ${formLabel(form)}`,
      })),
    });
  }
  return new Response(JSON.stringify(chapters), { headers: { 'Content-Type': 'application/json; charset=utf-8' } });
};
