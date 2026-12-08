import { createHash } from 'node:crypto';
import type { NewsItem, Region } from '../shared/types.ts';
import { classify } from './classify.ts';
import { findMatch } from './coverage.ts';
import type { RawEntry } from './parse.ts';

export const RETENTION_DAYS = 7;
const HOUR = 3_600_000;

export type Collected = RawEntry & { source: string; region: Region };

function score(e: Collected, now: Date): number {
  const age = Math.max(0, now.getTime() - Date.parse(e.publishedAt)) / HOUR;
  const popularity = Math.log10(1 + (e.points ?? 0) + (e.comments ?? 0));
  return Math.round((1 + 2 * popularity) * Math.exp(-age / 36) * 1000) / 1000;
}

/** 前回分と今回分を合わせ、重複と期限切れを除いて、点数と報道状況を計算し直す */
export function buildItems(fresh: Collected[], previous: NewsItem[], now: Date): NewsItem[] {
  const byUrl = new Map<string, Collected>();
  for (const p of previous) byUrl.set(p.url, p);
  for (const f of fresh) {
    const old = byUrl.get(f.url);
    // 日付のない記事が毎回「新着」にならないよう、古い方の日時を残す
    const publishedAt = old && old.publishedAt < f.publishedAt ? old.publishedAt : f.publishedAt;
    byUrl.set(f.url, { ...old, ...f, publishedAt });
  }

  const cutoff = now.getTime() - RETENTION_DAYS * 24 * HOUR;
  const entries = [...byUrl.values()].filter((e) => Date.parse(e.publishedAt) >= cutoff);
  const japan = entries.filter((e) => e.region === 'japan');

  return entries
    .map((e): NewsItem => {
      const match = e.region === 'global' ? findMatch(e.title, japan) : null;
      return {
        id: createHash('sha1').update(e.url).digest('hex').slice(0, 12),
        title: e.title,
        url: e.url,
        source: e.source,
        region: e.region,
        publishedAt: e.publishedAt,
        categories: classify(e.title),
        score: score(e, now),
        ...(e.points === undefined ? {} : { points: e.points, comments: e.comments ?? 0 }),
        japanMatch: match ? { title: match.title, url: match.url, source: match.source } : null,
      };
    })
    .sort((a, b) => b.score - a.score);
}
