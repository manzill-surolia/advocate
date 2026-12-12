import type { APIRoute } from 'astro';
import {
  actList,
  actOf,
  appendixSerial,
  formPath,
  formSerial,
  labelOf,
  orderName,
  orderPath,
  rulePath,
  rulesOf,
  ruleSerial,
  type ActId,
} from '../../lib/data';
import * as special from '../../lib/special/data';

// The left rail's chapter lists (see scripts/nav.ts): only the current chapter is in the page HTML.
export function getStaticPaths() {
  return [...actList, ...special.actList].map((act) => ({ params: { act: act.id } }));
}

export const GET: APIRoute = ({ params }) => {
  // A special Act (acts/*.json): its chapters' sections only, as advocate1 served them.
  if (special.isSpecial(params.act!)) {
    const act = special.actOf(params.act!);
    const chapters = act.chapters.map((chapter) => ({
      number: chapter.number,
      sections: chapter.sections.map((n) => {
        const section = act.sections.get(n);
        return { n, l: special.labelOf(act.id, n), t: section?.title_hi ?? 'पाठ अभी अपलोड नहीं हुआ', a: Boolean(section) };
      }),
    }));
    return new Response(JSON.stringify(chapters), { headers: { 'Content-Type': 'application/json; charset=utf-8' } });
  }
  const act = actOf(params.act as ActId);
  const chapters = act.chapters.map((chapter) => ({
    number: chapter.number,
    sections: chapter.sections.map((n) => {
      const section = act.sections.get(n);
      return { n, l: labelOf(act.id, n), t: section?.title_hi ?? 'पाठ अभी अपलोड नहीं हुआ', a: Boolean(section) };
    }),
  }));
  // The Second Schedule's forms, as one more group: each with its own link and label.
  if (act.forms.length && !act.appendices.length) {
    chapters.push({
      number: 'forms',
      sections: act.forms.map((form) => ({
        n: `f${form.number}`,
        l: formSerial(act.id, form),
        t: form.title_hi,
        a: true,
        h: formPath(act.id, form.number),
        s: formSerial(act.id, form),
      })),
    });
  }
  // The CPC's Orders, one group each: a rule has its own link and label. An Order with no rules printed (Order 15) links its own page.
  for (const order of act.orders) {
    const rules = rulesOf(act, order);
    chapters.push({
      number: `order-${order.number}`,
      sections: rules.length
        ? rules.map((rule) => ({
            n: `r${rule.number}`,
            l: '',
            t: rule.title_hi,
            a: true,
            h: rulePath(act.id, order.number, rule.rule),
            s: ruleSerial(rule),
          }))
        : [{ n: `o${order.number}`, l: '', t: 'इस प्रति में नहीं छपा', a: true, h: orderPath(act.id, order.number), s: orderName(order) }],
    });
  }
  // The CPC's Appendices, a group each.
  for (const appendix of act.appendices) {
    chapters.push({
      number: `appendix-${appendix.number}`,
      sections: appendix.forms.flatMap((n) => act.forms.find((f) => f.number === n) ?? []).map((form) => ({
        n: `f${form.number}`,
        l: '',
        t: form.title_hi,
        a: true,
        h: formPath(act.id, form.number),
        s: appendixSerial(form),
      })),
    });
  }
  return new Response(JSON.stringify(chapters), { headers: { 'Content-Type': 'application/json; charset=utf-8' } });
};
