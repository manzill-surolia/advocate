// The sections a question is answered from, all read through the MCP connector: the sections of the
// everyday situations it matches (src/topics.ts: "पुलिस ने शिकायत नहीं लिखी" → BNSS 173), the page
// the reader is on (on an Act's home page, a question about the Act's reach reads its section 1), the
// entries the site's own suggestions found for the question (they know the English glossary and
// Hinglish), then the connector's search: in the statute's words when a topic matched, else kept to the
// Act whose home page the reader is on.
// When a topic matched, the section page the reader is on and the suggestions' entries are left out,
// unless the question is about that page ("इस धारा में …"): a question about an attack asked on BNSS 14
// is about the attack, not about BNSS 14.
// A follow-up reads the conversation: the sections the last answer cited and the earlier topic's.
// - One that points back ("इसमें सज़ा कितनी है?" after "मेरे भाई ने मुझे सिर पर मारा") reads them first,
//   and not the page or the suggestions' entries, as for a topic.
// - One with no topic of its own that doesn't point back ("कौन-से कागज़ संभालकर रखूं?") reads its page
//   and entries first, then the conversation.
// - A question with a topic of its own starts afresh ("दहेज मांग रहे हैं"), unless it opens by pointing
//   back ("इस मामले में क्या मेरे पड़ोसी को जमानत मिल सकती है या नहीं?"), or is short and points back
//   ("क्या उसे जमानत मिलेगी?"): then its topic's sections come first, and the conversation's after them.
import { callTool, type FetchedItem, type Fetcher, type SearchHit } from './mcp.ts';
import { homeAct, scopeIds } from './acts.ts';
import type { Turn } from './prompt.ts';
import { fold, scoredTopics, topicIds } from './topics.ts';

export interface Source {
  /** The connector's id: "bns/80", "cpc/order-39/rule-1", "ndps/37". */
  id: string;
  /** "बीएनएस धारा 80 — दहेज मृत्यु" */
  title: string;
  /** "बीएनएस धारा 80": what a link in the answer reads. */
  label: string;
  /** Its page on the site: "/bns/80/". */
  path: string;
  /** The connector's text: the section, its counterpart and what changed. */
  text: string;
}

export interface Question {
  q: string;
  /** The reader's page: "/bns/80/". */
  page?: string;
  /** Pages the site's suggestions found for the question. */
  hints?: string[];
  /** The conversation's last turns, the reader's and the answers' (with their [[id]] markers). */
  history?: Turn[];
}

/** At most this many sections go to the model, each cut to PER_SOURCE characters; a topic's section
 * to PER_TOPIC_SOURCE, so its later clauses stay (BNSS 173(4), the complaint to the SP, starts
 * about 2,700 characters in). */
export const MAX_SOURCES = 6;
/** Of them, at most this many from the question's topics. */
export const MAX_TOPIC_SOURCES = 3;
export const PER_SOURCE = 3000;
export const PER_TOPIC_SOURCE = 6000;
const SEARCH_LIMIT = 6;
/** Of a follow-up's sources, at most this many from the conversation: the last answer's, then the
 * earlier topic's. */
export const MAX_HISTORY_SOURCES = 4;

/** An item page ("/bns/80/", "/cpc/order-39/rule-1/"), not an Act's home page or another page. */
const isItemPath = (path: string) => /^\/[a-z0-9-]+\/[^/]+/.test(path);

/** A question about the page it is asked on: "इस धारा में", "यह नियम", "is dhara", "this section". */
const ABOUT_PAGE = /(^|[^\p{L}\p{M}])(इस|यह|ये|is|yah|yeh|ye|this)\s+(धारा|नियम|आदेश|प्ररूप|अनुसूची|कानून|अधिनियम|dhara|dhaara|niyam|section|rule|order|form|schedule|act|law)(?![\p{L}\p{M}])/iu;

/** An id as the connector writes it: "bns/80", "cpc/order-39/rule-1", "ipc/498A". */
const ID = /^[a-z0-9-]+(\/[\p{L}\p{N}-]+){1,3}$/u;
const MARKER = /\[\[([^\]]+)\]\]/g;
/** Words that point back at the conversation's matter: "इसमें", "इस मामले में", "isme", "in this case".
 * Not "use", the English verb now that English is left as typed. */
const BACK =
  /(^|[^\p{L}\p{M}])(इसमें|इसकी|इसके|इसका|इसे|इसको|इस पर|इस मामले|इस केस|ऐसे में|उसमें|isme|ismein|iski|iske|iska|ise|isko|is case|is mamle|usme|usmein|in this|in that case|this case|for this|for it)(?![\p{L}\p{M}])/iu;
/** Pronouns that point back at a person of the conversation: "उसे", "उनको", "him". They are as common
 * in a new story ("my neighbour stole my bike, how do I report him?"). */
const PRONOUN =
  /(^|[^\p{L}\p{M}])(उसकी|उसके|उसका|उसे|उसको|उन्हें|उनको|उनकी|उनके|uski|uske|uska|usko|unhe|unko|him|her|them)(?![\p{L}\p{M}])/iu;
/** The conversation's matter named outright: "इस मामले", "इस केस", "in this case". A question of up to
 * MATTER_WORDS words that names it points back wherever the words stand ("क्या मेरे भाई को इस मामले में
 * जमानत मिल सकती है?"): Hindi puts them after the subject. */
const MATTER =
  /(^|[^\p{L}\p{M}])(इस मामले|इस केस|इस मुकदमे|इस मसले|is case|is mamle|is maamle|is mamale|in this case|in that case|this case|this matter|is matter)(?![\p{L}\p{M}])/iu;
const MATTER_WORDS = 14;
/** A question with a topic of its own points back when it opens with BACK's words, however long ("इस
 * मामले में क्या मेरे पड़ोसी को जमानत मिल सकती है या नहीं?"), or when it is short, as follow-ups are: up
 * to SHORT words with BACK's words, up to SHORT_PRONOUN with a pronoun ("क्या उसे जमानत मिलेगी?"). A
 * longer one tells its own story, where the same words point inside it ("… ने पहले मुझे गाली दी, इसके
 * बाद लाठी से हमला किया …", "… उसके घर पर …", "… how do I report him?"). */
const SHORT = 10;
const SHORT_PRONOUN = 6;
/** BACK's words open the question: within its first OPENING words ("क्या इस मामले में …"). */
const OPENING = 4;

/** What a follow-up reads from the conversation: the ids the last answer cited, in its order, then the
 * sections of the reader's latest earlier question that matched a topic. Empty when the history has
 * neither. An id the connector doesn't know is dropped when it is read, as every other. */
export function fromHistory(history: Turn[] = []): string[] {
  const lastAnswer = [...history].reverse().find((t) => t.role === 'bot');
  const cited = [...(lastAnswer?.text.matchAll(MARKER) ?? [])].map((m) => m[1]!.trim()).filter((id) => ID.test(id));
  const earlier = [...history]
    .reverse()
    .filter((t) => t.role === 'user')
    .map((t) => scoredTopics(t.text))
    .find((scored) => scored.length);
  const fromTopic = earlier ? topicIds(earlier.map((s) => s.topic), MAX_TOPIC_SOURCES, earlier.map((s) => s.score)) : [];
  return [...cited, ...fromTopic].filter((id, i, all) => all.indexOf(id) === i).slice(0, MAX_HISTORY_SOURCES);
}

/** The sections a question names, as the connector's search reads a reference: "498A" → "IPC 498A",
 * "बीएनएस 85" → "BNS 85", "406 ipc" → "IPC 406". A bare number counts only with a section word, or with
 * three digits or a letter after it ("420", "498A"); not an age, a year, a sum or a count of days ("10
 * साल", "2023", "50000", "500 रुपये", "₹500", "100 दिन"). With no Act named: a lettered number or a bare
 * one is the IPC's (readers name offences by their old numbers, "498A", "323, 504, 506"; the BNS has no
 * lettered sections); "धारा N" may be either, so both are read, the BNS's first ("धारा 85": the BNS's
 * cruelty, or the IPC's intoxication), unless the BNS has no such section (it ends at 358). */
const ACT = '(ipc|bns|crpc|bnss|आईपीसी|बीएनएस|सीआरपीसी|बीएनएसएस)';
const REFERENCE = new RegExp(
  String.raw`(?<![\p{L}\p{M}\p{N}/.,])(?:${ACT}\s*(?:की\s+|ki\s+|ka\s+|का\s+)?)?(?:(धारा|dhara|section|sec\.?|u\/s)\s*)?(\d{2,3})(?:([a-z]{1,2}|[कखगघङचछज]|ए|बी)|[\s-]([a-z]|[कखगघङचछज]|ए|बी))?(?![\p{L}\p{M}\p{N}])(?![/,.]\p{N})(?:\s+(?:of\s+(?:the\s+)?)?${ACT}(?![\p{L}\p{M}]))?`,
  'giu',
);
/** A sum or a count after the number ("500 रुपये", "100 दिन", "10 साल"), or a currency before it ("₹500",
 * "Rs. 500"): no section. */
const UNIT_AFTER = /^\s*(?:रुपये|रुपए|रुपया|रुपयों|रु\.?|हज़ार|हजार|लाख|करोड़|करोड|दिन|दिनों|साल|सालों|वर्ष|महीने|महीना|महीनों|घंटे|हफ़्ते|हफ्ते|rs\.?|rupees?|rupaye|rupay|hazaar|hazar|lakh|din|saal|sal|mahine|mahina|ghante|days?|years?|months?|hours?|weeks?|\/-)(?![\p{L}\p{M}])/iu;
const UNIT_BEFORE = /(?:₹|rs\.?|inr|रु\.?)\s*$/iu;
const ACT_NAMES: Record<string, string> = { आईपीसी: 'IPC', बीएनएस: 'BNS', सीआरपीसी: 'CrPC', बीएनएसएस: 'BNSS' };
/** The Hindi letters of lettered sections ("498क" is 498A), and "ए", "बी" as readers write A and B. */
const LETTERS: Record<string, string> = { क: 'A', ख: 'B', ग: 'C', घ: 'D', ङ: 'E', च: 'F', छ: 'G', ज: 'H', ए: 'A', बी: 'B' };
/** The BNS's last section. */
const BNS_LAST = 358;
export function references(q: string): string[] {
  const out: string[] = [];
  const text = q.normalize('NFC');
  for (const m of text.matchAll(REFERENCE)) {
    const [whole, before, word, num, joined, spaced, after] = m;
    const letter = joined ?? spaced;
    if (!before && !word && !letter && num!.length < 3) continue;
    if (UNIT_BEFORE.test(text.slice(0, m.index)) || UNIT_AFTER.test(text.slice(m.index! + whole.length))) continue;
    const act = before ?? after;
    const suffix = letter ? (LETTERS[letter] ?? letter.toUpperCase()) : '';
    const names = act
      ? [ACT_NAMES[act] ?? act.toUpperCase()]
      : word && !letter && Number(num) <= BNS_LAST
        ? ['BNS', 'IPC']
        : ['IPC'];
    for (const name of names) {
      const ref = `${name} ${num}${suffix}`;
      if (!out.includes(ref)) out.push(ref);
    }
  }
  return out;
}
/** Of the sections a reference finds (the section, then its counterpart), at most this many, for the
 * references of at most MAX_REFERENCES numbers ("323, 504, 506"; "धारा 85" is one number, read as the
 * BNS's and the IPC's). Each reference's first section comes before any reference's second. */
const PER_REFERENCE = 2;
const MAX_REFERENCES = 3;
const numberOf = (ref: string) => ref.split(' ')[1]!;

export async function retrieve(mcp: Fetcher, question: Question, ip: string): Promise<Source[]> {
  const read = (id: string) => callTool<FetchedItem>(mcp, 'fetch', { id }, ip);
  const scored = scoredTopics(question.q);
  const topics = scored.map((s) => s.topic);
  // The best topic may bring more than three (the cruelty topic's own four, then BNS 115 or DPA 4).
  const fromTopics = topicIds(topics, Math.max(MAX_TOPIC_SOURCES, topics[0]?.many ?? 0), scored.map((s) => s.score));
  // A follow-up reads the conversation: a question that points back ("इसमें", "उसे"; one with a topic
  // of its own only when short), or one with no topic of its own, after its page and hints. Nothing to
  // point back at (a first question, "इसमें सज़ा क्या है?" on a section's page): the page and hints as
  // for any question.
  const past = fromHistory(question.history);
  const words = question.q.trim().split(/\s+/);
  const opens = BACK.test(words.slice(0, OPENING).join(' '));
  const pointsBack = topics.length
    ? opens ||
      (words.length <= SHORT && BACK.test(question.q)) ||
      (words.length <= MATTER_WORDS && MATTER.test(question.q)) ||
      (words.length <= SHORT_PRONOUN && PRONOUN.test(question.q))
    : BACK.test(question.q) || PRONOUN.test(question.q);
  const back = past.length > 0 && pointsBack;
  const earlier = !topics.length || back ? past : [];
  const asId = (path: string) => path.replace(/^\/|\/$/g, '');
  const act = homeAct(question.page);
  // The page and the hints give way to a topic and to a question pointing back.
  const page = (!topics.length && !back) || ABOUT_PAGE.test(question.q) ? question.page : undefined;
  const hints = topics.length || back ? [] : (question.hints ?? []).slice(0, 2);
  const first = [
    ...fromTopics,
    ...(back ? earlier : []),
    ...(act ? scopeIds(act, fold(question.q)) : []),
    ...[page, ...hints].filter((p): p is string => !!p && isItemPath(p)).map(asId),
    ...(back ? [] : earlier),
  ].filter((id, i, all) => all.indexOf(id) === i);
  // The offence a settlement or a quashing turns on: the sections the question names, through the
  // connector's search ("IPC 498A" → IPC 498A, then BNS 85).
  const all = topics[0]?.refs ? references(question.q) : [];
  const numbers = [...new Set(all.map(numberOf))].slice(0, MAX_REFERENCES);
  const refs = all.filter((ref) => numbers.includes(numberOf(ref)));
  const [fetched, found, named] = await Promise.all([
    Promise.all(first.map(read)),
    callTool<{ results: SearchHit[] }>(
      mcp,
      'search',
      topics.length
        ? { query: topics[0]!.search, limit: SEARCH_LIMIT, ...(topics[0]!.act ? { act: topics[0]!.act } : {}) }
        : { query: question.q, limit: SEARCH_LIMIT, ...(act ? { act } : {}) },
      ip,
    ),
    Promise.all(refs.map((query) => callTool<{ results: SearchHit[] }>(mcp, 'search', { query, limit: PER_REFERENCE }, ip))),
  ]);
  const items: FetchedItem[] = [];
  const add = (item: FetchedItem | undefined) => {
    if (item && items.length < MAX_SOURCES && !items.some((i) => i.id === item.id)) items.push(item);
  };
  // The topics' sections, then the named ones, then the page, the hints and the conversation.
  const namedIds = Array.from({ length: PER_REFERENCE }, (_, k) => named.map((r) => r?.results?.[k]?.id))
    .flat()
    .filter((id, i, all): id is string => !!id && all.indexOf(id) === i && !fromTopics.includes(id));
  const namedItems = await Promise.all(namedIds.map(read));
  fetched.slice(0, fromTopics.length).forEach(add);
  namedItems.forEach(add);
  fetched.slice(fromTopics.length).forEach(add);
  // The search is the first topic's (its words and Act), so only its `skip` applies to what it finds.
  const skip = new Set(topics[0]?.skip ?? []);
  const more = (found?.results ?? []).filter((hit) => !skip.has(hit.id) && !items.some((i) => i.id === hit.id)).slice(0, MAX_SOURCES - items.length);
  (await Promise.all(more.map((hit) => read(hit.id)))).forEach(add);
  const long = new Set([...fromTopics, ...earlier]);
  // A topic's own sections may keep more (BNSS 359's tables of compoundable offences).
  const longer = new Map(topics.flatMap((t) => (t.long ? t.ids.map((id) => [id, t.long!] as const) : [])));
  return items.map((item) => toSource(item, longer.get(item.id) ?? (long.has(item.id) ? PER_TOPIC_SOURCE : PER_SOURCE)));
}

function toSource(item: FetchedItem, limit: number): Source {
  const url = new URL(item.url);
  const cut = item.text.length > limit ? `${item.text.slice(0, limit)} …` : item.text;
  return { id: item.id, title: item.title, label: item.title.split(' — ')[0]!, path: url.pathname + url.hash, text: cut };
}
