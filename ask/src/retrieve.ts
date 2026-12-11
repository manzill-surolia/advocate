// The sections a question is answered from, all read through the MCP connector: the sections of the
// everyday situations it matches (src/topics.ts: "पुलिस ने शिकायत नहीं लिखी" → BNSS 173), the page
// the reader is on (on an Act's home page, a question about the Act's reach reads its section 1), the
// entries the site's own suggestions found for the question (they know the English glossary and
// Hinglish), then the connector's search: in the statute's words when a topic matched, else kept to the
// Act whose home page the reader is on.
import { callTool, type FetchedItem, type Fetcher, type SearchHit } from './mcp.ts';
import { homeAct, scopeIds } from './acts.ts';
import { fold, topicIds, topicsFor } from './topics.ts';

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

/** An item page ("/bns/80/", "/cpc/order-39/rule-1/"), not an Act's home page or another page. */
const isItemPath = (path: string) => /^\/[a-z0-9-]+\/[^/]+/.test(path);

export async function retrieve(mcp: Fetcher, question: Question, ip: string): Promise<Source[]> {
  const read = (id: string) => callTool<FetchedItem>(mcp, 'fetch', { id }, ip);
  const topics = topicsFor(question.q);
  const fromTopics = topicIds(topics, MAX_TOPIC_SOURCES);
  const asId = (path: string) => path.replace(/^\/|\/$/g, '');
  const act = homeAct(question.page);
  const first = [
    ...fromTopics,
    ...(act ? scopeIds(act, fold(question.q)) : []),
    ...[question.page, ...(question.hints ?? []).slice(0, 2)].filter((p): p is string => !!p && isItemPath(p)).map(asId),
  ].filter((id, i, all) => all.indexOf(id) === i);
  const [fetched, found] = await Promise.all([
    Promise.all(first.map(read)),
    callTool<{ results: SearchHit[] }>(
      mcp,
      'search',
      topics.length ? { query: topics[0]!.search, limit: SEARCH_LIMIT } : { query: question.q, limit: SEARCH_LIMIT, ...(act ? { act } : {}) },
      ip,
    ),
  ]);
  const items: FetchedItem[] = [];
  const add = (item: FetchedItem | undefined) => {
    if (item && items.length < MAX_SOURCES && !items.some((i) => i.id === item.id)) items.push(item);
  };
  fetched.forEach(add);
  const more = (found?.results ?? []).filter((hit) => !items.some((i) => i.id === hit.id)).slice(0, MAX_SOURCES - items.length);
  (await Promise.all(more.map((hit) => read(hit.id)))).forEach(add);
  return items.map((item) => toSource(item, fromTopics.includes(item.id) ? PER_TOPIC_SOURCE : PER_SOURCE));
}

function toSource(item: FetchedItem, limit: number): Source {
  const url = new URL(item.url);
  const cut = item.text.length > limit ? `${item.text.slice(0, limit)} …` : item.text;
  return { id: item.id, title: item.title, label: item.title.split(' — ')[0]!, path: url.pathname + url.hash, text: cut };
}
