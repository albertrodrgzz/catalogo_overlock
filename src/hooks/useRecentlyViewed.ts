import { useCallback, useEffect, useState } from 'react';

const RECENT_STORAGE_KEY = 'overlock_recent_v1';
const MAX_RECENT_ITEMS = 4;

function readRecentIds(): string[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(RECENT_STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((id): id is string => typeof id === 'string' && id.length > 0)
      .slice(0, MAX_RECENT_ITEMS);
  } catch {
    return [];
  }
}

export function useRecentlyViewed() {
  const [recentIds, setRecentIds] = useState<string[]>(readRecentIds);

  useEffect(() => {
    try {
      window.localStorage.setItem(
        RECENT_STORAGE_KEY,
        JSON.stringify(recentIds)
      );
    } catch {
      // Silencioso si localStorage está restringido
    }
  }, [recentIds]);

  const recordProductView = useCallback((productId: string) => {
    if (!productId) return;
    setRecentIds((prev) => {
      const filtered = prev.filter((id) => id !== productId);
      return [productId, ...filtered].slice(0, MAX_RECENT_ITEMS);
    });
  }, []);

  return { recentIds, recordProductView };
}
