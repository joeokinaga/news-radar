import type { Region } from '../shared/types.ts';

export interface Source {
  name: string;
  region: Region;
  kind: 'feed' | 'hackernews';
  url: string;
}

// 情報源の追加・削除はここだけ直せばよい
export const SOURCES: Source[] = [
  { name: 'Hacker News', region: 'global', kind: 'hackernews', url: 'https://hn.algolia.com/api/v1/search?tags=front_page&hitsPerPage=50' },
  { name: 'TechCrunch', region: 'global', kind: 'feed', url: 'https://techcrunch.com/feed/' },
  { name: 'The Verge', region: 'global', kind: 'feed', url: 'https://www.theverge.com/rss/index.xml' },
  { name: 'Ars Technica', region: 'global', kind: 'feed', url: 'https://feeds.arstechnica.com/arstechnica/index' },
  { name: 'BleepingComputer', region: 'global', kind: 'feed', url: 'https://www.bleepingcomputer.com/feed/' },
  { name: 'GitHub Blog', region: 'global', kind: 'feed', url: 'https://github.blog/feed/' },
  { name: 'ITmedia', region: 'japan', kind: 'feed', url: 'https://rss.itmedia.co.jp/rss/2.0/itmedia_all.xml' },
  { name: 'GIGAZINE', region: 'japan', kind: 'feed', url: 'https://gigazine.net/news/rss_2.0/' },
  { name: 'Publickey', region: 'japan', kind: 'feed', url: 'https://www.publickey1.jp/atom.xml' },
  { name: '窓の杜', region: 'japan', kind: 'feed', url: 'https://forest.watch.impress.co.jp/data/rss/1.0/wf/feed.rdf' },
  { name: 'INTERNET Watch', region: 'japan', kind: 'feed', url: 'https://internet.watch.impress.co.jp/data/rss/1.0/iw/feed.rdf' },
];
