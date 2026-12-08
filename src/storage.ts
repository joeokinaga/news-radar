import { useEffect, useState } from 'react';

// localStorage は使えない環境があるので try で囲む
export function useStored<T>(key: string, initial: T) {
  const [value, setValue] = useState<T>(() => {
    try {
      const raw = localStorage.getItem(key);
      const parsed = raw === null ? initial : JSON.parse(raw);
      return Array.isArray(initial) && !Array.isArray(parsed) ? initial : (parsed as T);
    } catch {
      return initial;
    }
  });
  useEffect(() => {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {
      /* 保存できなくても表示は続ける */
    }
  }, [key, value]);
  return [value, setValue] as const;
}
