// robots.txt の解釈(RFC 9309)。外部ライブラリを使わず、必要な部分だけ実装する。

interface Rule { allow: boolean; path: string }
interface Group { agents: string[]; rules: Rule[] }

export function parseRobots(txt: string): Group[] {
  const groups: Group[] = [];
  let current: Group | null = null;
  let lastWasAgent = false;
  for (const raw of txt.split(/\r?\n/)) {
    const line = raw.replace(/#.*/, '').trim();
    const m = /^([A-Za-z-]+)\s*:\s*(.*)$/.exec(line);
    if (!m) continue;
    const key = m[1]!.toLowerCase();
    const value = m[2]!.trim();
    if (key === 'user-agent') {
      // 連続する User-agent 行は同じグループにまとめる
      if (!current || !lastWasAgent) groups.push((current = { agents: [], rules: [] }));
      current.agents.push(value.toLowerCase());
      lastWasAgent = true;
    } else if ((key === 'allow' || key === 'disallow') && current) {
      if (value) current.rules.push({ allow: key === 'allow', path: value });
      lastWasAgent = false;
    } else {
      lastWasAgent = false;
    }
  }
  return groups;
}

function matches(pattern: string, path: string): boolean {
  const anchored = pattern.endsWith('$');
  const body = (anchored ? pattern.slice(0, -1) : pattern)
    .split('*')
    .map((s) => s.replace(/[.+?^${}()|[\]\\]/g, '\\$&'))
    .join('.*');
  return new RegExp(`^${body}${anchored ? '$' : ''}`).test(path);
}

/** agent に当てはまるグループの規則で、path を取得してよいか。最長一致、同じ長さなら Allow を優先 */
export function isAllowed(groups: Group[], agent: string, path: string): boolean {
  const name = agent.toLowerCase();
  let selected = groups.filter((g) => g.agents.includes(name));
  if (!selected.length) selected = groups.filter((g) => g.agents.includes('*'));
  if (path === '/robots.txt') return true;
  let best: Rule | null = null;
  for (const rule of selected.flatMap((g) => g.rules)) {
    if (!matches(rule.path, path)) continue;
    if (!best || rule.path.length > best.path.length || (rule.path.length === best.path.length && rule.allow)) best = rule;
  }
  return best ? best.allow : true;
}
