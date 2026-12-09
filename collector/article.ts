// 記事本文の取得。robots.txt に従い、本文はメモリ上で要約に使うだけで保存しない。
import { isAllowed, parseRobots } from './robots.ts';

export const USER_AGENT = 'news-radar/1.0 (personal news reader)';
const AGENT_TOKEN = 'news-radar';
const MAX_BYTES = 3_000_000;
const MAX_REDIRECTS = 5;
export const MIN_TEXT = 400;
export const MAX_TEXT = 15_000;

export type FetchFailure = 'robots' | 'fetch' | 'not_article' | 'too_short';
export type ArticleResult = { ok: true; text: string } | { ok: false; reason: FetchFailure };

/** news-radar(または *)宛ての指示で取得してよいか */
type RobotsVerdict = (url: URL) => Promise<'ok' | 'robots'>;

/** オリジンごとに robots.txt を1回だけ読む */
export function robotsChecker(fetchImpl: typeof fetch = fetch): RobotsVerdict {
  const cache = new Map<string, Promise<ReturnType<typeof parseRobots> | 'allow-all' | 'deny-all'>>();
  const load = async (origin: string) => {
    try {
      const res = await fetchImpl(`${origin}/robots.txt`, {
        signal: AbortSignal.timeout(10_000),
        headers: { 'user-agent': USER_AGENT },
      });
      // RFC 9309: 4xx は「制限なし」、5xx や通信エラーは「すべて不可」とみなす
      if (res.status >= 400 && res.status < 500) return 'allow-all' as const;
      if (!res.ok) return 'deny-all' as const;
      return parseRobots((await res.text()).slice(0, 500_000));
    } catch {
      return 'deny-all' as const;
    }
  };
  return async (url) => {
    let entry = cache.get(url.origin);
    if (!entry) cache.set(url.origin, (entry = load(url.origin)));
    const rules = await entry;
    if (rules === 'allow-all') return 'ok';
    if (rules === 'deny-all') return 'robots';
    const path = url.pathname + url.search;
    return isAllowed(rules, AGENT_TOKEN, path) ? 'ok' : 'robots';
  };
}

const ENTITIES: Record<string, string> = {
  amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', hellip: '…', mdash: '—', ndash: '–',
  lsquo: '‘', rsquo: '’', ldquo: '“', rdquo: '”', laquo: '«', raquo: '»', copy: '©', reg: '®', trade: '™',
};

function decodeEntities(s: string): string {
  return s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (all, e: string) => {
    if (e[0] === '#') {
      const code = e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
      return code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : '';
    }
    return ENTITIES[e.toLowerCase()] ?? all;
  });
}

const clean = (html: string) => decodeEntities(html.replace(/<[^>]*>/g, ' ')).replace(/\s+/g, ' ').trim();

/** HTML から本文らしい段落だけを取り出す(article → main → body の順に探す) */
export function extractText(html: string): string {
  const stripped = html
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/<(script|style|noscript|svg|template|iframe|nav|header|footer|aside|form|button|figure)\b[\s\S]*?<\/\1\s*>/gi, ' ');
  const scope =
    /<article\b[\s\S]*<\/article>/i.exec(stripped)?.[0] ?? /<main\b[\s\S]*?<\/main>/i.exec(stripped)?.[0] ?? stripped;
  const paragraphs = [...scope.matchAll(/<p\b[^>]*>([\s\S]*?)<\/p>/gi)]
    .map((m) => clean(m[1]!))
    .filter((t) => t.length >= 20);
  return [...new Set(paragraphs)].join('\n').slice(0, MAX_TEXT);
}

/** Content-Type か <meta charset> から文字コードを決める(日本のサイトは Shift_JIS や EUC-JP がある) */
export function decodeHtml(bytes: Uint8Array, contentType: string): string {
  const head = new TextDecoder('latin1').decode(bytes.subarray(0, 4096));
  const label =
    /charset=["']?([\w-]+)/i.exec(contentType)?.[1] ?? /<meta[^>]+charset=["']?([\w-]+)/i.exec(head)?.[1] ?? 'utf-8';
  try {
    return new TextDecoder(label).decode(bytes);
  } catch {
    return new TextDecoder('utf-8').decode(bytes);
  }
}

export async function fetchArticle(
  url: string,
  allowed: RobotsVerdict,
  fetchImpl: typeof fetch = fetch,
): Promise<ArticleResult> {
  let current = new URL(url);
  if (current.hostname === 'news.ycombinator.com') return { ok: false, reason: 'not_article' };
  try {
    for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
      if (current.protocol !== 'https:' && current.protocol !== 'http:') return { ok: false, reason: 'fetch' };
      // リダイレクト先のサイトの robots.txt にも従う
      const verdict = await allowed(current);
      if (verdict !== 'ok') return { ok: false, reason: verdict };
      const res = await fetchImpl(current.href, {
        redirect: 'manual',
        signal: AbortSignal.timeout(15_000),
        headers: { 'user-agent': USER_AGENT, accept: 'text/html' },
      });
      const location = res.headers.get('location');
      if (res.status >= 300 && res.status < 400 && location) {
        current = new URL(location, current);
        continue;
      }
      if (!res.ok) return { ok: false, reason: 'fetch' };
      const type = res.headers.get('content-type') ?? '';
      if (!/html/i.test(type)) return { ok: false, reason: 'not_article' };
      const bytes = new Uint8Array(await res.arrayBuffer());
      if (bytes.length > MAX_BYTES) return { ok: false, reason: 'fetch' };
      const text = extractText(decodeHtml(bytes, type));
      return text.length >= MIN_TEXT ? { ok: true, text } : { ok: false, reason: 'too_short' };
    }
    return { ok: false, reason: 'fetch' };
  } catch {
    return { ok: false, reason: 'fetch' };
  }
}
