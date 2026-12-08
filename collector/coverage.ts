// 「日本でも報道されているか」の推定。後で Python に置き換える場合はこのファイルの役割を差し替える。
// 英語と日本語の見出しは、固有名詞・製品名・CVE番号などの共通する語でしか比べられない。

const KATAKANA: [RegExp, string][] = [
  [/グーグル/g, ' google '], [/アップル/g, ' apple '], [/マイクロソフト/g, ' microsoft '],
  [/アマゾン/g, ' amazon '], [/エヌビディア/g, ' nvidia '], [/テスラ/g, ' tesla '],
  [/サムスン/g, ' samsung '], [/メタ(?![ァ-ヶー])/g, ' meta '], [/クロード/g, ' claude '],
  [/クローム/g, ' chrome '], [/アンドロイド/g, ' android '], [/ウィンドウズ/g, ' windows '],
  [/リナックス/g, ' linux '],
];

const STOPWORDS = new Set(
  ('the and for with from that this your you are was will can could how why what when who its it is in on of to a an ' +
   'new now more most first just says said after over into out up off all not but has have had get gets may might ' +
   'about than their they his her our one two three year years day week today using use used make makes made ' +
   'launch launches launched announces announced release released update updates adds back like show ask').split(' '),
);

export function tokens(title: string): Set<string> {
  let s = title.normalize('NFKC');
  for (const [re, en] of KATAKANA) s = s.replace(re, en);
  const words = s.toLowerCase().match(/cve-\d{4}-\d+|[a-z][a-z0-9+#]*(?:[.-][a-z0-9+#]+)*|\d+(?:\.\d+)+/g) ?? [];
  return new Set(words.filter((w) => w.length >= 2 && !STOPWORDS.has(w)));
}

/** CVE番号が一致するか、共通する語が2つ以上あれば「似ている」とみなす */
export function similarity(a: Set<string>, b: Set<string>): number {
  const shared = [...a].filter((t) => b.has(t));
  if (shared.some((t) => t.startsWith('cve-'))) return 100;
  return shared.length >= 2 ? shared.length : 0;
}

export function findMatch<T extends { title: string }>(title: string, candidates: T[]): T | null {
  const own = tokens(title);
  let best: T | null = null;
  let bestScore = 0;
  for (const c of candidates) {
    const s = similarity(own, tokens(c.title));
    if (s > bestScore) [best, bestScore] = [c, s];
  }
  return best;
}
