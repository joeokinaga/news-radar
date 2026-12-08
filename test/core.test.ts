import { describe, expect, it } from 'vitest';
import { buildItems, type Collected } from '../collector/build.ts';
import { classify } from '../collector/classify.ts';
import { findMatch } from '../collector/coverage.ts';
import { parseFeed, parseHackerNews } from '../collector/parse.ts';
import { filterItems } from '../src/logic.ts';

const now = new Date('2026-12-08T12:00:00Z');
const entry = (over: Partial<Collected>): Collected => ({
  title: 'x', url: 'https://example.com/x', source: 's', region: 'global', publishedAt: '2026-12-08T11:00:00.000Z', ...over,
});

describe('parseFeed', () => {
  it('RSS 2.0 / Atom / RDF を読める', () => {
    const rss = `<rss><channel><item><title><![CDATA[A &amp; B]]></title><link>https://a.example/1</link><pubDate>Mon, 07 Dec 2026 10:00:00 GMT</pubDate></item></channel></rss>`;
    const atom = `<feed><entry><title type="html">It&#8217;s here</title><link rel="alternate" href="https://a.example/2"/><updated>2026-12-07T10:00:00Z</updated></entry></feed>`;
    const rdf = `<rdf:RDF><item><title>日本語の記事</title><link>https://a.example/3</link><dc:date>2026-12-07T19:00:00+09:00</dc:date></item></rdf:RDF>`;
    expect(parseFeed(rss, now)[0]?.url).toBe('https://a.example/1');
    expect(parseFeed(atom, now)[0]?.title).toBe('It’s here');
    expect(parseFeed(rdf, now)[0]?.publishedAt).toBe('2026-12-07T10:00:00.000Z');
  });
  it('http(s) 以外のリンクは捨てる', () => {
    expect(parseFeed('<rss><channel><item><title>t</title><link>javascript:alert(1)</link></item></channel></rss>', now)).toEqual([]);
    expect(parseHackerNews('{"hits":[{"title":"t","url":"data:text/html,x","objectID":"1"}]}', now)).toEqual([]);
  });
});

describe('classify', () => {
  it('単語の一部には反応しない', () => {
    expect(classify('He said the maintainers paid')).toEqual(['other']);
  });
  it('複数の分野を付ける', () => {
    expect(classify('Microsoft patches zero-day')).toEqual(['security', 'bigtech']);
  });
});

describe('findMatch', () => {
  const japan = [{ title: 'グーグル、Gemini 3の新機能を発表' }, { title: 'CVE-2026-12345の脆弱性が悪用' }];
  it('英語と日本語を固有名詞で照合する', () => {
    expect(findMatch('Google ships Gemini features', japan)).toBe(japan[0]);
    expect(findMatch('Attackers exploit CVE-2026-12345', japan)).toBe(japan[1]);
  });
  it('社名1つだけでは一致にしない', () => {
    expect(findMatch('Google opens a new office', japan)).toBeNull();
  });
});

describe('buildItems / filterItems', () => {
  const previous = buildItems([entry({ url: 'https://example.com/old', publishedAt: '2026-12-03T00:00:00.000Z' })], [], now);
  const items = buildItems(
    [
      entry({ url: 'https://example.com/g', title: 'OpenAI Codex update' }),
      entry({ url: 'https://example.com/j', title: 'OpenAI、Codexを更新', region: 'japan' }),
      entry({ url: 'https://example.com/n', title: 'Something else' }),
      entry({ url: 'https://example.com/expired', publishedAt: '2026-11-01T00:00:00.000Z' }),
    ],
    previous,
    now,
  );
  it('前回分を引き継ぎ、7日より古いものは消す', () => {
    expect(items.map((i) => i.url).sort()).toEqual(['g', 'j', 'n', 'old'].map((p) => `https://example.com/${p}`));
  });
  it('報道状況で絞り込める', () => {
    expect(filterItems(items, 'covered', [], 'hot').map((i) => i.url)).toEqual(['https://example.com/g']);
    expect(filterItems(items, 'unconfirmed', [], 'new').every((i) => !i.japanMatch)).toBe(true);
    expect(filterItems(items, 'all', ['ai'], 'hot')).toHaveLength(2);
  });
});
