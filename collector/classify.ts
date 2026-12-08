import type { Category } from '../shared/types.ts';

// 英単語は単語境界で判定(例: "ai" が "said" に当たらないように)
const RULES: [Exclude<Category, 'other'>, RegExp][] = [
  ['ai', /\b(ai|a\.i\.|llms?|gpt[-\d.]*|openai|anthropic|claude|gemini|copilot|chatgpt|deepseek|mistral|machine learning|neural)\b|生成AI|人工知能|機械学習/i],
  ['devtools', /\b(github|gitlab|open[- ]source|oss|python|typescript|javascript|rust|golang|java|ruby|linux|kubernetes|docker|compiler|sdk|api|framework|postgres(ql)?|vs ?code)\b|オープンソース|開発者|プログラミング/i],
  ['security', /\b(security|vulnerabilit(y|ies)|exploit(ed|s)?|zero[- ]day|breach(ed)?|hack(ed|ers?)|malware|ransomware|phishing|outage|cve-\d{4}-\d+)\b|脆弱性|不正アクセス|情報漏(洩|えい)|ランサム|障害|セキュリティ|サイバー/i],
  ['bigtech', /\b(google|apple|microsoft|amazon|aws|meta|nvidia|tesla|samsung|openai)\b|グーグル|アップル|マイクロソフト|アマゾン|エヌビディア/i],
];

export function classify(title: string): Category[] {
  const hit = RULES.filter(([, re]) => re.test(title)).map(([c]) => c);
  return hit.length ? hit : ['other'];
}
