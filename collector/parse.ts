import { XMLParser } from 'fast-xml-parser';

export interface RawEntry {
  title: string;
  url: string;
  publishedAt: string;
  points?: number;
  comments?: number;
}

const parser = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: '@',
  parseTagValue: false,
  htmlEntities: true,
});

const asArray = <T>(v: T | T[] | undefined): T[] => (v === undefined ? [] : Array.isArray(v) ? v : [v]);

function text(v: any): string {
  if (typeof v === 'string') return v;
  if (v && typeof v === 'object') return text(v['#text']);
  return '';
}

export function safeUrl(v: string): string | null {
  try {
    const u = new URL(v.trim());
    return u.protocol === 'http:' || u.protocol === 'https:' ? u.href : null;
  } catch {
    return null;
  }
}

function toIso(v: string, fallback: Date): string {
  const d = new Date(v);
  // 日付がない・壊れている・未来の場合は取得時刻にする
  return Number.isNaN(d.getTime()) || d > fallback ? fallback.toISOString() : d.toISOString();
}

/** RSS 2.0 / Atom / RSS 1.0(RDF) に対応 */
export function parseFeed(xml: string, now: Date): RawEntry[] {
  const doc = parser.parse(xml);
  const nodes: any[] = asArray(doc?.rss?.channel?.item ?? doc?.feed?.entry ?? doc?.['rdf:RDF']?.item);
  return nodes.flatMap((n) => {
    const links = asArray<any>(n.link);
    const alternate = links.find((l) => typeof l === 'object' && (l['@rel'] ?? 'alternate') === 'alternate');
    const url = safeUrl(alternate?.['@href'] ?? text(links[0]));
    const title = text(n.title).replace(/\s+/g, ' ').trim();
    if (!url || !title) return [];
    return [{ title, url, publishedAt: toIso(text(n.pubDate ?? n.published ?? n.updated ?? n['dc:date']), now) }];
  });
}

export function parseHackerNews(json: string, now: Date): RawEntry[] {
  const hits: any[] = JSON.parse(json)?.hits ?? [];
  return hits.flatMap((h) => {
    const url = safeUrl(h.url || `https://news.ycombinator.com/item?id=${h.objectID}`);
    if (!url || !h.title) return [];
    return [{
      title: String(h.title),
      url,
      publishedAt: toIso(h.created_at ?? '', now),
      points: Number(h.points) || 0,
      comments: Number(h.num_comments) || 0,
    }];
  });
}
