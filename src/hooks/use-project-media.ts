import { useCallback, useEffect, useState } from 'react';

import { projectApi } from '@/lib/api/project-api';
import type { MultimodalMediaItem, MultimodalStatus } from '@/types/project';

interface UseProjectMediaOptions {
  limit?: number;
  status?: string;
}

interface UseProjectMediaResult {
  status: MultimodalStatus | null;
  media: MultimodalMediaItem[];
  isLoading: boolean;
  error: string | null;
  refetch: (options?: UseProjectMediaOptions) => Promise<void>;
}

export const useProjectMedia = (
  workspaceId: string,
  projectId: string,
  options?: UseProjectMediaOptions,
): UseProjectMediaResult => {
  const limit = options?.limit ?? 60;
  const statusFilter = options?.status;

  const [status, setStatus] = useState<MultimodalStatus | null>(null);
  const [media, setMedia] = useState<MultimodalMediaItem[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const refetch = useCallback(
    async (override?: UseProjectMediaOptions): Promise<void> => {
      if (!workspaceId || !projectId) return;
      setIsLoading(true);
      setError(null);
      try {
        const [statusResponse, mediaResponse] = await Promise.all([
          projectApi.getMultimodalStatus(workspaceId, projectId),
          projectApi.getMultimodalMedia(
            workspaceId,
            projectId,
            override?.limit ?? limit,
            override?.status ?? statusFilter,
          ),
        ]);
        setStatus(statusResponse.data);
        setMedia(mediaResponse.data ?? []);
      } catch (err) {
        setError(
          err instanceof Error ? err.message : 'Unable to load media insights.',
        );
      } finally {
        setIsLoading(false);
      }
    },
    [workspaceId, projectId, limit, statusFilter],
  );

  useEffect(() => {
    void refetch();
  }, [refetch]);

  return { status, media, isLoading, error, refetch };
};
