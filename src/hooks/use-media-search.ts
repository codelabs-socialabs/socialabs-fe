import { useCallback, useState } from 'react';

import { projectApi } from '@/lib/api/project-api';
import type { MediaSearchItem } from '@/types/project';

export type MediaSearchField = 'all' | 'ocr' | 'caption' | 'visual';

interface UseMediaSearchResult {
  results: MediaSearchItem[];
  isSearching: boolean;
  error: string | null;
  search: (q: string, field?: MediaSearchField) => Promise<void>;
  clear: () => void;
}

export const useMediaSearch = (
  workspaceId: string,
  projectId: string,
): UseMediaSearchResult => {
  const [results, setResults] = useState<MediaSearchItem[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const search = useCallback(
    async (q: string, field: MediaSearchField = 'all'): Promise<void> => {
      const query = q.trim();
      if (!workspaceId || !projectId || !query) {
        setResults([]);
        setError(null);
        return;
      }
      setIsSearching(true);
      setError(null);
      try {
        const response = await projectApi.searchMultimodal(
          workspaceId,
          projectId,
          query,
          field,
          120,
        );
        setResults(response.data ?? []);
      } catch (err) {
        setError(
          err instanceof Error ? err.message : 'Unable to search media.',
        );
        setResults([]);
      } finally {
        setIsSearching(false);
      }
    },
    [workspaceId, projectId],
  );

  const clear = useCallback((): void => {
    setResults([]);
    setError(null);
  }, []);

  return { results, isSearching, error, search, clear };
};
