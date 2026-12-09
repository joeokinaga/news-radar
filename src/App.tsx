import { useEffect, useState } from 'react';
import {
  CATEGORIES, CATEGORY_LABELS, SIGNAL_THRESHOLD, SKIP_REASON_LABELS, type ArticleSummary, type Category, type NewsData, type NewsItem, type SummaryText,
} from '../shared/types.ts';
import { filterItems, japaneseSearchUrl, scriptPrompt, signalScore, type Sort, type View } from './logic.ts';
import { useStored } from './storage.ts';

const VIEWS: [View, string][] = [
  ['all', 'すべて'],
  ['ai_impact', 'AI利用者への影響'],
  ['video', '動画ネタ'],
  ['unconfirmed', '日本で未確認'],
  ['covered', '日本でも報道'],
  ['japan', '日本の記事'],
  ['saved', '保存'],
];
const PAGE = 50;

const timeFormat = new Intl.DateTimeFormat('ja-JP', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' });
const formatTime = (iso: string) => timeFormat.format(new Date(iso));

function SummaryBody({ text }: { text: SummaryText }) {
  return (
    <>
      <ul className="points">{text.points.map((p, k) => <li key={k}>{p}</li>)}</ul>
      <p><b>なぜ大事か:</b> {text.whyItMatters}</p>
    </>
  );
}

/** 一覧には結論だけを出し、タップで要点などを開く */
function Summary({ item, summary }: { item: NewsItem; summary: ArticleSummary }) {
  if (summary.status === 'none') return <p className="summary-none">要約なし（{SKIP_REASON_LABELS[summary.reason]}）</p>;
  return (
    <details className="summary">
      <summary>
        <span className="ai-label">AI要約（誤りの可能性あり）</span>
        <span className="conclusion">{summary.ja.conclusion}</span>
      </summary>
      <SummaryBody text={summary.ja} />
      {summary.aiImpact && summary.aiImpact.score >= SIGNAL_THRESHOLD && (
        <p><b>AI利用者への影響:</b> {summary.aiImpact.reason}</p>
      )}
      {summary.video && summary.video.score >= SIGNAL_THRESHOLD && (
        <p><b>動画ネタ:</b> {summary.video.reason}<br /><b>冒頭の一言（案）:</b> {summary.video.hook}</p>
      )}
      {summary.en && (
        <details className="summary-en" lang="en">
          <summary>English summary</summary>
          <p>{summary.en.conclusion}</p>
          <SummaryBody text={summary.en} />
        </details>
      )}
      <p><a href={item.url} target="_blank" rel="noreferrer">元記事を読む（{item.source}）</a></p>
    </details>
  );
}

function Card({ item, saved, onToggle }: { item: NewsItem; saved: boolean; onToggle: () => void }) {
  const [copy, setCopy] = useState<'idle' | 'done' | 'failed'>('idle');
  const copyPrompt = async () => {
    try {
      await navigator.clipboard.writeText(scriptPrompt(item));
      setCopy('done');
    } catch {
      setCopy('failed');
    }
    setTimeout(() => setCopy('idle'), 2000);
  };

  const titleJa = item.summary?.status === 'ok' ? item.summary.titleJa : undefined;

  return (
    <li className="card">
      <p className="meta">
        <span>{item.source}</span>
        <span>{formatTime(item.publishedAt)}</span>
        {item.points !== undefined && <span>▲{item.points} 💬{item.comments}</span>}
      </p>
      <a className="title" href={item.url} target="_blank" rel="noreferrer">{titleJa ?? item.title}</a>
      {titleJa && <p className="original" lang="en">{item.title}</p>}
      {item.summary && <Summary item={item} summary={item.summary} />}
      <p className="tags">
        {item.region === 'global' && (
          <span className={item.japanMatch ? 'badge covered' : 'badge unconfirmed'}>
            {item.japanMatch ? '日本でも報道？' : '日本で未確認'}
          </span>
        )}
        {signalScore(item, 'aiImpact') >= SIGNAL_THRESHOLD && <span className="badge signal">AI利用者に影響</span>}
        {signalScore(item, 'video') >= SIGNAL_THRESHOLD && <span className="badge signal">動画ネタ</span>}
        {item.categories.map((c) => <span className="badge" key={c}>{CATEGORY_LABELS[c]}</span>)}
      </p>
      {item.japanMatch && (
        <p className="match">
          似た記事: <a href={item.japanMatch.url} target="_blank" rel="noreferrer">{item.japanMatch.title}</a>（{item.japanMatch.source}）
        </p>
      )}
      <div className="actions">
        <button aria-pressed={saved} onClick={onToggle}>{saved ? '★ 保存済み' : '☆ 保存'}</button>
        <button onClick={copyPrompt}>{copy === 'done' ? 'コピーしました' : copy === 'failed' ? 'コピーできません' : '台本プロンプト'}</button>
        {item.region === 'global' && (
          <a href={japaneseSearchUrl(item.title)} target="_blank" rel="noreferrer">日本語で検索</a>
        )}
      </div>
    </li>
  );
}

export function App() {
  const [data, setData] = useState<NewsData | null>(null);
  const [error, setError] = useState(false);
  const [view, setView] = useState<View>('all');
  const [limit, setLimit] = useState(PAGE);
  const [categories, setCategories] = useStored<Category[]>('categories', []);
  const [sort, setSort] = useStored<Sort>('sort', 'hot');
  const [saved, setSaved] = useStored<NewsItem[]>('saved', []);

  useEffect(() => {
    const load = () =>
      fetch('./data.json', { cache: 'no-cache' })
        .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
        .then((d: NewsData) => { setData(d); setError(false); })
        .catch(() => setError(true));
    load();
    // ホーム画面から開き直したときに読み直す
    const onVisible = () => { if (document.visibilityState === 'visible') load(); };
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, []);

  useEffect(() => setLimit(PAGE), [view, categories, sort]);

  const savedIds = new Set(saved.map((s) => s.id));
  const items = filterItems(view === 'saved' ? saved : data?.items ?? [], view, categories, sort);
  const failed = data?.sources.filter((s) => !s.ok).map((s) => s.name) ?? [];

  const toggleSaved = (item: NewsItem) =>
    setSaved((list) => (list.some((s) => s.id === item.id) ? list.filter((s) => s.id !== item.id) : [item, ...list]));
  const toggleCategory = (c: Category) =>
    setCategories((list) => (list.includes(c) ? list.filter((x) => x !== c) : [...list, c]));

  return (
    <main>
      <header>
        <h1>News Radar</h1>
        <p className="meta">{data ? `最終更新 ${formatTime(data.generatedAt)}` : error ? '' : '読み込み中…'}</p>
      </header>

      <nav className="row" aria-label="表示">
        {VIEWS.map(([v, label]) => (
          <button key={v} aria-pressed={view === v} onClick={() => setView(v)}>
            {label}{v === 'saved' ? ` ${saved.length}` : ''}
          </button>
        ))}
      </nav>
      <div className="row" role="group" aria-label="分野">
        {CATEGORIES.map((c) => (
          <button key={c} className="chip" aria-pressed={categories.includes(c)} onClick={() => toggleCategory(c)}>
            {CATEGORY_LABELS[c]}
          </button>
        ))}
      </div>
      <div className="row">
        <button aria-pressed={sort === 'hot'} onClick={() => setSort('hot')}>話題順</button>
        <button aria-pressed={sort === 'new'} onClick={() => setSort('new')}>新着順</button>
      </div>

      {error && <p className="notice">ニュースを読み込めませんでした。通信を確認して開き直してください。</p>}
      {failed.length > 0 && <p className="notice">今回取得できなかった情報源: {failed.join('、')}</p>}
      {(view === 'ai_impact' || view === 'video') && (
        <p className="notice">AIによる判定です（誤りの可能性あり）。AI要約が付いた記事だけが対象です。</p>
      )}
      {view === 'unconfirmed' && <p className="notice">「未確認」は見出しの照合による推定です。投稿前に日本語で検索してください。</p>}

      <ul>
        {items.slice(0, limit).map((i) => (
          <Card key={i.id} item={i} saved={savedIds.has(i.id)} onToggle={() => toggleSaved(i)} />
        ))}
      </ul>
      {(data || view === 'saved') && !items.length && <p className="notice">該当するニュースはありません。</p>}
      {items.length > limit && <button className="more" onClick={() => setLimit(limit + PAGE)}>もっと見る</button>}
    </main>
  );
}
