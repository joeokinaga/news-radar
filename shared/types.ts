// 収集側と画面で共有する型。形を変えるときは schema/news.schema.json も直す。
export const CATEGORIES = ['ai', 'devtools', 'security', 'bigtech', 'other'] as const;
export type Category = (typeof CATEGORIES)[number];

export const CATEGORY_LABELS: Record<Category, string> = {
  ai: 'AI',
  devtools: '開発ツール・OSS',
  security: 'セキュリティ・障害',
  bigtech: '大手IT企業',
  other: 'その他',
};

export type Region = 'global' | 'japan';

export interface NewsItem {
  id: string;
  title: string;
  url: string;
  source: string;
  region: Region;
  publishedAt: string; // ISO 8601
  categories: Category[];
  score: number;
  points?: number; // Hacker News のみ
  comments?: number;
  /** 海外の記事に似た日本の見出し。null は「日本で未確認」 */
  japanMatch: { title: string; url: string; source: string } | null;
}

export interface SourceStatus {
  name: string;
  ok: boolean;
  count: number;
}

export interface NewsData {
  generatedAt: string;
  sources: SourceStatus[];
  items: NewsItem[];
}
