import { SIGNAL_THRESHOLD, type Category, type NewsItem } from '../shared/types.ts';
import { tokens } from '../collector/coverage.ts';

export type View = 'all' | 'ai_impact' | 'video' | 'unconfirmed' | 'covered' | 'japan' | 'saved';
export type Sort = 'hot' | 'new';

/** AIの判定の点数(要約がない・判定前の要約なら -1) */
export function signalScore(i: NewsItem, kind: 'aiImpact' | 'video'): number {
  return i.summary?.status === 'ok' ? (i.summary[kind]?.score ?? -1) : -1;
}

const SIGNAL_VIEWS = { ai_impact: 'aiImpact', video: 'video' } as const;

export function filterItems(items: NewsItem[], view: View, categories: Category[], sort: Sort): NewsItem[] {
  const signal = view === 'ai_impact' || view === 'video' ? SIGNAL_VIEWS[view] : null;
  return items
    .filter((i) => {
      if (signal) return signalScore(i, signal) >= SIGNAL_THRESHOLD;
      if (view === 'unconfirmed') return i.region === 'global' && !i.japanMatch;
      if (view === 'covered') return i.region === 'global' && !!i.japanMatch;
      if (view === 'japan') return i.region === 'japan';
      return true;
    })
    .filter((i) => !categories.length || i.categories.some((c) => categories.includes(c)))
    .sort((a, b) => {
      // グループの中では判定の点数が高い順。同点なら選んだ並び順
      const bySignal = signal ? signalScore(b, signal) - signalScore(a, signal) : 0;
      if (bySignal) return bySignal;
      return sort === 'hot' ? b.score - a.score : b.publishedAt.localeCompare(a.publishedAt);
    });
}

export function scriptPrompt(i: NewsItem): string {
  const hook = i.summary?.status === 'ok' ? i.summary.video?.hook : undefined;
  return `YouTubeショート（60秒以内・日本語）の台本を作ってください。

ニュース: ${i.title}
出典: ${i.source}
URL: ${i.url}
${hook ? `冒頭の一言の案（AIが作成。記事と照らして使うか判断する）: ${hook}\n` : ''}
条件:
- まずURLの記事を読み、書かれている事実だけを使う（読めない場合はそう伝える）
- 1本で1ニュース。最初の1秒で続きが気になる一言
- 「で、エンジニアに何が関係あるの？」の解説を入れる
- 記事の文章はそのまま使わず、自分の言葉で説明する
- 画面に出す図解の案も付ける
- 日本のメディアで既に報じられているかも確認する`;
}

export function japaneseSearchUrl(title: string): string {
  const q = [...tokens(title)].slice(0, 4).join(' ') || title;
  return `https://news.google.com/search?${new URLSearchParams({ q, hl: 'ja', gl: 'JP', ceid: 'JP:ja' })}`;
}
