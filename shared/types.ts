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
  /** AI要約。未処理の記事には付かない */
  summary?: ArticleSummary;
}

/** 要約の型: 結論(1文)、要点(最大3つ)、なぜ大事か(1文) */
export interface SummaryText {
  conclusion: string;
  points: string[];
  whyItMatters: string;
}

/** AIによる判定(0: なし 〜 3: 非常に大きい)。2以上をグループに入れる */
export type SignalScore = 0 | 1 | 2 | 3;
export const SIGNAL_THRESHOLD = 2;

export interface SummarySignals {
  /** AIのモデル・ツール・APIを使って仕事や開発をする人への影響 */
  aiImpact: { score: SignalScore; reason: string };
  /** 短い解説動画のネタとしての価値。hook は冒頭の一言の案 */
  video: { score: SignalScore; reason: string; hook: string };
}

/** 要約しなかった理由。本文を取れない記事は、見出しから推測して要約しない */
export type SummarySkipReason = 'robots' | 'fetch' | 'not_article' | 'too_short' | 'invalid';

/** 「要約なし」の理由として画面に出す文言 */
export const SKIP_REASON_LABELS: Record<SummarySkipReason, string> = {
  robots: 'サイトが自動取得を断っているため',
  fetch: '記事を取得できなかったため',
  not_article: '本文のある記事ではないため',
  too_short: '本文を十分に読み取れなかったため',
  invalid: 'AIの出力が条件を満たさなかったため',
};

export type ArticleSummary =
  | {
      status: 'ok';
      model: string;
      generatedAt: string;
      /** 海外の記事のみ */
      titleJa?: string;
      ja: SummaryText;
      /** 海外の記事のみ */
      en?: SummaryText;
    } & Partial<SummarySignals> // 判定を追加する前に作った要約には付かない
  | { status: 'none'; reason: SummarySkipReason; checkedAt: string };

export interface SourceStatus {
  name: string;
  ok: boolean;
  count: number;
}

export interface NewsData {
  generatedAt: string;
  sources: SourceStatus[];
  items: NewsItem[];
  /** 要約APIの1日あたりの使用数。日付は Gemini の上限がリセットされる太平洋時間 */
  summaryUsage?: { date: string; count: number };
}
