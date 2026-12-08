import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { Ajv } from 'ajv';
import addFormatsModule from 'ajv-formats';
import type { NewsData, NewsItem, SourceStatus } from '../shared/types.ts';
import { buildItems, type Collected } from './build.ts';
import { parseFeed, parseHackerNews } from './parse.ts';
import { SOURCES, type Source } from './sources.ts';

const addFormats = addFormatsModule as unknown as (ajv: Ajv) => void;
const MAX_BYTES = 10_000_000;

async function get(url: string): Promise<string> {
  const res = await fetch(url, {
    signal: AbortSignal.timeout(20_000),
    headers: { 'user-agent': 'news-radar/1.0 (personal RSS reader)' },
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const body = await res.text();
  if (body.length > MAX_BYTES) throw new Error('response too large');
  return body;
}

async function fetchSource(s: Source, now: Date): Promise<Collected[]> {
  const body = await get(s.url);
  const entries = s.kind === 'hackernews' ? parseHackerNews(body, now) : parseFeed(body, now);
  if (!entries.length) throw new Error('no entries');
  return entries.map((e) => ({ ...e, source: s.name, region: s.region }));
}

/** 公開中の data.json を読んで、7日分を引き継ぐ(DBの代わり) */
async function loadPrevious(url: string | undefined): Promise<NewsItem[]> {
  if (!url) return [];
  try {
    return (JSON.parse(await get(url)) as NewsData).items ?? [];
  } catch (e) {
    console.warn(`previous data not loaded: ${(e as Error).message}`);
    return [];
  }
}

const now = new Date();
const results = await Promise.allSettled(SOURCES.map((s) => fetchSource(s, now)));
const fresh: Collected[] = [];
const sources: SourceStatus[] = results.map((r, i) => {
  const { name } = SOURCES[i]!;
  if (r.status === 'fulfilled') {
    fresh.push(...r.value);
    return { name, ok: true, count: r.value.length };
  }
  console.warn(`${name}: ${r.reason?.message ?? r.reason}`);
  return { name, ok: false, count: 0 };
});

// 全部失敗したら公開中のサイトを空で上書きしない
if (!fresh.length) throw new Error('all sources failed');

const data: NewsData = {
  generatedAt: now.toISOString(),
  sources,
  items: buildItems(fresh, await loadPrevious(process.env.PREVIOUS_DATA_URL), now),
};

const ajv = new Ajv();
addFormats(ajv);
const validate = ajv.compile(JSON.parse(await readFile('schema/news.schema.json', 'utf8')));
if (!validate(data)) throw new Error(`schema error: ${ajv.errorsText(validate.errors)}`);

await mkdir('public', { recursive: true });
await writeFile('public/data.json', JSON.stringify(data));
console.table(sources);
console.log(`${data.items.length} items written`);
