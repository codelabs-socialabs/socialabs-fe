import type { Project } from '@/types/project';
import {
  WorkspacePlan,
  type UsageMetric,
  type Workspace,
  type WorkspaceUsage,
} from '@/types/workspace';

export const PLAN_LABELS: Record<WorkspacePlan, string> = {
  [WorkspacePlan.FREE]: 'Free plan',
  [WorkspacePlan.PRO]: 'Pro plan',
  [WorkspacePlan.ENTERPRISE]: 'Enterprise plan',
};

// Batas asli harus dikirim backend lewat `workspace.usage`.
const TEMPORARY_LIMITS: Record<
  WorkspacePlan,
  { tweets: number; projects: number }
> = {
  [WorkspacePlan.FREE]: { tweets: 10_000, projects: 2 },
  [WorkspacePlan.PRO]: { tweets: 50_000, projects: 5 },
  [WorkspacePlan.ENTERPRISE]: { tweets: 250_000, projects: 25 },
};

export const getWorkspaceUsage = (
  workspace: Workspace,
  projects: Project[],
): WorkspaceUsage => {
  if (workspace.usage) {
    return workspace.usage;
  }

  const limits = TEMPORARY_LIMITS[workspace.plan];

  return {
    data: {
      used: projects.reduce(
        (total, project) => total + (project.crawledTweets ?? 0),
        0,
      ),
      limit: limits.tweets,
    },
    projects: { used: projects.length, limit: limits.projects },
  };
};

export const getPercentage = ({ used, limit }: UsageMetric): number =>
  limit > 0 ? Math.min(Math.max((used / limit) * 100, 0), 100) : 0;

export const formatCompactNumber = (value: number): string =>
  new Intl.NumberFormat('en-US', {
    notation: 'compact',
    maximumFractionDigits: 1,
  }).format(value);
