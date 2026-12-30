import { useCallback, useEffect, useState } from 'react';

import { projectApi } from '@/lib/api/project-api';
import type { VisualCluster } from '@/types/project';

interface UseVisualClustersResult {
  clusters: VisualCluster[];
  isLoading: boolean;
  error: string | null;
  refetch: (limit?: number) => Promise<void>;
}

export const useVisualClusters = (
  workspaceId: string,
  projectId: string,
  limit = 30,
  enabled = true,
): UseVisualClustersResult => {
  const [clusters, setClusters] = useState<VisualCluster[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const refetch = useCallback(
    async (nextLimit?: number): Promise<void> => {
      if (!workspaceId || !projectId) return;
      setIsLoading(true);
      setError(null);
      try {
        const response = await projectApi.getMultimodalClusters(
          workspaceId,
          projectId,
          nextLimit ?? limit,
        );
        setClusters(response.data ?? []);
      } catch (err) {
        setError(
          err instanceof Error
            ? err.message
            : 'Unable to load visual clusters.',
        );
      } finally {
        setIsLoading(false);
      }
    },
    [workspaceId, projectId, limit],
  );

  useEffect(() => {
    if (!enabled) return;
    void refetch();
  }, [enabled, refetch]);

  return { clusters, isLoading, error, refetch };
};
