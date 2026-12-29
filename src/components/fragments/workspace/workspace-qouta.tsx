import { useCallback, useRef, useState } from 'react';

import { useDismiss } from '@/hooks/use-dismiss';
import {
  formatCompactNumber,
  getPercentage,
  getWorkspaceUsage,
} from '@/lib/usage/workspace-usage';
import type { Project } from '@/types/project';
import type { UsageMetric, Workspace } from '@/types/workspace';

interface WorkspaceQuotaProps {
  workspace: Workspace;
  projects: Project[];
  isCollapsed: boolean;
}

interface UsageMeterProps {
  label: string;
  usage: UsageMetric;
  barClassName: string;
}

const RING_LENGTH = 2 * Math.PI * 10;

const UsageMeter = ({ label, usage, barClassName }: UsageMeterProps) => (
  <div>
    <div className="flex justify-between whitespace-nowrap text-xs">
      <span className="text-slate-600">{label}</span>
      <span className="font-semibold tabular-nums text-slate-900">
        {formatCompactNumber(usage.used)}{' '}
        <span className="font-normal text-slate-500">
          / {formatCompactNumber(usage.limit)}
        </span>
      </span>
    </div>

    <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-slate-100">
      <div
        className={`h-full rounded-full transition-[width] ${barClassName}`}
        style={{ width: `${getPercentage(usage)}%` }}
      />
    </div>
  </div>
);

const WorkspaceQuota = ({
  workspace,
  projects,
  isCollapsed,
}: WorkspaceQuotaProps) => {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const close = useCallback(() => setIsOpen(false), []);

  useDismiss(containerRef, isOpen, close);

  const usage = getWorkspaceUsage(workspace, projects);

  const meters = (
    <>
      <UsageMeter
        label="Data used"
        usage={usage.data}
        barClassName="bg-red-600"
      />
      <UsageMeter
        label="Projects"
        usage={usage.projects}
        barClassName="bg-slate-700"
      />
    </>
  );

  if (!isCollapsed) {
    return (
      <section
        aria-label="Usage"
        className="shrink-0 space-y-3.5 border-t border-slate-100 px-7 pb-5 pt-4"
      >
        {meters}
      </section>
    );
  }

  return (
    <div
      ref={containerRef}
      className="relative flex h-[72px] shrink-0 items-center justify-center border-t border-slate-100"
    >
      <button
        type="button"
        onClick={() => setIsOpen((current) => !current)}
        aria-label="Show usage"
        aria-expanded={isOpen}
        title="Usage"
        className={`flex size-11 cursor-pointer items-center justify-center rounded-lg ${
          isOpen ? 'bg-slate-100' : 'hover:bg-slate-50'
        }`}
      >
        <svg
          aria-hidden="true"
          viewBox="0 0 24 24"
          fill="none"
          strokeWidth="3"
          className="size-6 -rotate-90"
        >
          <circle cx="12" cy="12" r="10" className="stroke-slate-200" />
          <circle
            cx="12"
            cy="12"
            r="10"
            className="stroke-red-600"
            strokeDasharray={`${(getPercentage(usage.data) / 100) * RING_LENGTH} ${RING_LENGTH}`}
          />
        </svg>
      </button>

      {isOpen && (
        <section
          aria-label="Usage"
          className="absolute bottom-3 left-full ml-2 w-62 space-y-3.5 rounded-xl border border-slate-200 bg-white px-4 pb-4 pt-3.5 shadow-lg"
        >
          <h2 className="text-sm font-semibold text-slate-900">Usage</h2>
          {meters}
        </section>
      )}
    </div>
  );
};

export default WorkspaceQuota;
