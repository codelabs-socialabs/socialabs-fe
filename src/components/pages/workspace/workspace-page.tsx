import {
  Clock3,
  Database,
  Folder,
  LoaderCircle,
  Plus,
  Users,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, Navigate, useParams } from 'react-router';

import CreateProjectModal from '@/components/fragments/project/create-project-modal';
import {
  formatCompactNumber,
  getWorkspaceUsage,
} from '@/lib/usage/workspace-usage';
import { useProjectStore } from '@/stores/project-store';
import { useWorkspaceStore } from '@/stores/workspace-store';
import type { Project, ProjectStatus } from '@/types/project';
import { WorkspaceRole } from '@/types/workspace';
import { useWorkspaceMembers } from '@/hooks/use-member-workspace';

interface WorkspaceRouteParams extends Record<string, string | undefined> {
  workspaceId: string;
}

interface StatusAppearance {
  label: string;
  textClassName: string;
  dotClassName: string;
}

const EMPTY_PROJECTS: Project[] = [];
const RECENT_PROJECTS_LIMIT = 5;
const PROGRESS_REFRESH_MS = 10_000;

const statusAppearance: Record<ProjectStatus, StatusAppearance> = {
  CREATED: {
    label: 'Created',
    textClassName: 'text-slate-600',
    dotClassName: 'bg-slate-400',
  },
  CRAWLING: {
    label: 'Crawling',
    textClassName: 'text-blue-700',
    dotClassName: 'bg-blue-500',
  },
  MODELING: {
    label: 'Modeling',
    textClassName: 'text-purple-700',
    dotClassName: 'bg-purple-500',
  },
  COMPLETED: {
    label: 'Completed',
    textClassName: 'text-emerald-700',
    dotClassName: 'bg-emerald-600',
  },
  FAILED: {
    label: 'Failed',
    textClassName: 'text-red-700',
    dotClassName: 'bg-red-500',
  },
};

const projectCreatorRoles: WorkspaceRole[] = [
  WorkspaceRole.OWNER,
  WorkspaceRole.ADMIN,
  WorkspaceRole.ANALYST,
];

const memberManagerRoles: WorkspaceRole[] = [
  WorkspaceRole.OWNER,
  WorkspaceRole.ADMIN,
];

const formatDate = (value: string): string =>
  new Date(value).toLocaleDateString('en-US', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });

const isProcessing = (project: Project): boolean =>
  project.status === 'CRAWLING' || project.status === 'MODELING';

const getProjectPath = (project: Project): string =>
  `/workspaces/${project.workspaceId}/projects/${project.id}/${
    project.status === 'COMPLETED' ? 'overview' : 'processing'
  }`;

const WorkspaceOverviewPage = () => {
  const { workspaceId = '' } = useParams<WorkspaceRouteParams>();
  const [isModalOpen, setIsModalOpen] = useState(false);

  const workspace = useWorkspaceStore((state) =>
    state.workspaces.find((item) => item.id === workspaceId),
  );

  const projects = useProjectStore(
    (state) => state.projectsByWorkspace[workspaceId] ?? EMPTY_PROJECTS,
  );
  const isInitialized = useProjectStore((state) =>
    state.initializedWorkspaceIds.includes(workspaceId),
  );
  const isLoading = useProjectStore((state) =>
    state.loadingWorkspaceIds.includes(workspaceId),
  );
  const error = useProjectStore((state) => state.error);
  const fetchProjects = useProjectStore((state) => state.fetchProjects);
  const activeMembers = useWorkspaceMembers(workspaceId).filter(
    (member) => member.status === 'ACTIVE',
  );

  const processingProjects = projects.filter(isProcessing);
  const hasProcessingProjects = processingProjects.length > 0;

  useEffect(() => {
    if (workspaceId) {
      void fetchProjects(workspaceId);
    }
  }, [fetchProjects, workspaceId]);

  // Keep the progress bars up to date while an analysis is running.
  useEffect(() => {
    if (!hasProcessingProjects) return;

    const intervalId = window.setInterval(() => {
      void fetchProjects(workspaceId, true);
    }, PROGRESS_REFRESH_MS);

    return () => window.clearInterval(intervalId);
  }, [fetchProjects, hasProcessingProjects, workspaceId]);

  if (!workspace) {
    return <Navigate to="/workspaces" replace />;
  }

  if (!isInitialized) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center text-sm text-slate-600">
        {error && !isLoading ? (
          <div className="text-center">
            <p>Projects could not be loaded.</p>
            <button
              type="button"
              onClick={() => void fetchProjects(workspaceId)}
              className="mt-3 h-10 rounded-lg border border-slate-300 bg-white px-4 font-medium text-slate-700 transition-colors hover:bg-slate-50"
            >
              Try again
            </button>
          </div>
        ) : (
          <div className="flex items-center gap-3">
            <LoaderCircle className="size-5 animate-spin text-red-600" />
            Loading projects...
          </div>
        )}
      </div>
    );
  }

  const role = workspace.role ?? WorkspaceRole.OWNER;
  const canCreateProject = projectCreatorRoles.includes(role);
  const canInviteMember =
    !workspace.isPersonal && memberManagerRoles.includes(role);

  const recentProjects = [...projects]
    .sort(
      (first, second) =>
        new Date(second.createdAt).getTime() -
        new Date(first.createdAt).getTime(),
    )
    .slice(0, RECENT_PROJECTS_LIMIT);

  const summary = [
    {
      label: 'Total Projects',
      value: projects.length,
      caption: 'All research projects',
      icon: Folder,
      iconClassName: 'bg-slate-100 text-slate-600',
    },
    {
      label: 'Processing',
      value: processingProjects.length,
      caption: 'Active analysis processes',
      icon: Clock3,
      iconClassName: 'bg-blue-50 text-blue-600',
    },
    {
      label: 'Data Used',
      value: formatCompactNumber(
        getWorkspaceUsage(workspace, projects).data.used,
      ),
      caption: 'Public conversations processed',
      icon: Database,
      iconClassName: 'bg-red-50 text-red-600',
    },
    {
      label: 'Members',
      value: activeMembers.length,
      caption: 'Workspace collaborators',
      icon: Users,
      iconClassName: 'bg-emerald-50 text-emerald-600',
    },
  ];

  const newProjectButton = canCreateProject && (
    <button
      type="button"
      onClick={() => setIsModalOpen(true)}
      className="inline-flex h-10 items-center gap-2 rounded-lg bg-red-600 pl-3 pr-4 text-sm font-medium text-white transition-colors hover:bg-red-700"
    >
      <Plus size={17} />
      New project
    </button>
  );

  return (
    <div className="mx-auto w-full max-w-[1184px] space-y-7 px-6 py-9 lg:px-8">
      <header className="flex flex-wrap items-end justify-between gap-5">
        <div className="min-w-0">
          <h1 className="text-[28px] font-semibold leading-tight tracking-tight text-slate-950">
            {workspace.name}
          </h1>
          {workspace.description && (
            <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-slate-600">
              {workspace.description}
            </p>
          )}
        </div>

        <div className="flex flex-wrap gap-2.5">
          {canInviteMember && (
            <Link
              to={`/workspaces/${workspace.id}/members`}
              className="inline-flex h-10 items-center rounded-lg border border-slate-300 bg-white px-4 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50"
            >
              Invite member
            </Link>
          )}
          {newProjectButton}
        </div>
      </header>

      <section
        aria-label="Summary"
        className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4"
      >
        {summary.map(({ label, value, caption, icon: Icon, iconClassName }) => (
          <div
            key={label}
            className="rounded-xl border border-slate-200 bg-white p-5"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-sm font-medium text-slate-600">{label}</p>
                <p className="mt-2 text-3xl font-semibold tracking-tight text-slate-950">
                  {value}
                </p>
              </div>

              <span
                className={`flex size-9 shrink-0 items-center justify-center rounded-lg ${iconClassName}`}
              >
                <Icon size={18} />
              </span>
            </div>

            <div className="mt-2 flex min-h-6 items-center gap-2">
              {label === 'Members' && (
                <div aria-hidden="true" className="flex shrink-0 -space-x-2">
                  {activeMembers.slice(0, 3).map((member) => (
                    <span
                      key={member.id}
                      className="flex size-6 items-center justify-center rounded-full bg-slate-700 text-[11px] font-semibold text-white ring-2 ring-white"
                    >
                      {(member.name || member.email).charAt(0).toUpperCase()}
                    </span>
                  ))}

                  {activeMembers.length > 3 && (
                    <span className="flex size-6 items-center justify-center rounded-full bg-slate-100 text-[11px] font-semibold text-slate-600 ring-2 ring-white">
                      +{activeMembers.length - 3}
                    </span>
                  )}
                </div>
              )}

              <p className="text-xs text-slate-500">{caption}</p>
            </div>
          </div>
        ))}
      </section>

      <div className="flex flex-col items-start gap-6 lg:flex-row">
        <section className="w-full min-w-0 flex-1 overflow-hidden rounded-xl border border-slate-200 bg-white">
          <div className="flex items-center justify-between px-6 pb-3 pt-4.5">
            <h2 className="font-semibold text-slate-950">Recent projects</h2>
            {projects.length > 0 && (
              <Link
                to={`/workspaces/${workspace.id}/projects`}
                className="text-[13px] font-medium text-red-700 hover:text-red-900"
              >
                View all
              </Link>
            )}
          </div>

          {recentProjects.length === 0 ? (
            <div className="border-t border-slate-100 px-6 py-14 text-center">
              <Folder size={24} className="mx-auto text-slate-400" />
              <h3 className="mt-3 text-sm font-semibold text-slate-900">
                No projects yet
              </h3>
              <p className="mx-auto mb-5 mt-1 max-w-sm text-sm text-slate-600">
                Create a project to start analyzing public conversations.
              </p>
              {newProjectButton}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[520px] text-left text-sm">
                <thead className="border-b border-slate-100 text-xs text-slate-500">
                  <tr>
                    <th scope="col" className="py-2 pl-6 pr-3 font-medium">
                      Project
                    </th>
                    <th scope="col" className="px-3 py-2 font-medium">
                      Status
                    </th>
                    <th
                      scope="col"
                      className="px-3 py-2 text-right font-medium"
                    >
                      Tweets
                    </th>
                    <th
                      scope="col"
                      className="py-2 pl-3 pr-6 text-right font-medium"
                    >
                      Created
                    </th>
                  </tr>
                </thead>

                <tbody className="divide-y divide-slate-100">
                  {recentProjects.map((project) => {
                    const status =
                      statusAppearance[project.status ?? 'CREATED'];

                    return (
                      <tr
                        key={project.id}
                        className="relative transition-colors hover:bg-slate-50"
                      >
                        <th
                          scope="row"
                          className="max-w-64 py-3.5 pl-6 pr-3 font-medium"
                        >
                          <Link
                            to={getProjectPath(project)}
                            className="block truncate text-slate-900 after:absolute after:inset-0"
                          >
                            {project.name}
                          </Link>
                          <span className="mt-0.5 block truncate text-[13px] font-normal text-slate-500">
                            {project.keyword}
                          </span>
                        </th>
                        <td className="px-3 py-3.5">
                          <span
                            className={`flex items-center gap-2 ${status.textClassName}`}
                          >
                            <span
                              className={`size-1.5 rounded-full ${status.dotClassName}`}
                            />
                            {status.label}
                          </span>
                        </td>
                        <td className="px-3 py-3.5 text-right tabular-nums">
                          {(project.crawledTweets ?? 0).toLocaleString('en-US')}
                        </td>
                        <td className="whitespace-nowrap py-3.5 pl-3 pr-6 text-right text-slate-600">
                          {formatDate(project.createdAt)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {hasProcessingProjects && (
          <section className="w-full rounded-xl border border-slate-200 bg-white px-6 pb-5.5 pt-4.5 lg:w-80 lg:shrink-0">
            <h2 className="font-semibold text-slate-950">
              Analysis in progress
            </h2>

            <div className="mt-4 space-y-5">
              {processingProjects.map((project) => {
                const status = statusAppearance[project.status ?? 'CREATED'];
                const progress = Math.round(project.processing.progress);

                return (
                  <Link
                    key={project.id}
                    to={getProjectPath(project)}
                    className="group block text-sm"
                  >
                    <span className="flex justify-between gap-3">
                      <span className="truncate font-medium text-slate-900 group-hover:text-red-700">
                        {project.name}
                      </span>
                      <span className="font-semibold tabular-nums">
                        {progress}%
                      </span>
                    </span>
                    <span className="mt-2.5 block h-1.5 overflow-hidden rounded-full bg-slate-100">
                      <span
                        className={`block h-full rounded-full transition-[width] ${status.dotClassName}`}
                        style={{ width: `${progress}%` }}
                      />
                    </span>
                    <span className="mt-2 block text-[13px] text-slate-600">
                      {project.status === 'CRAWLING'
                        ? 'Collecting tweets'
                        : 'Analyzing topics'}
                    </span>
                  </Link>
                );
              })}
            </div>
          </section>
        )}
      </div>

      <CreateProjectModal
        isOpen={isModalOpen}
        workspaceId={workspace.id}
        onClose={() => setIsModalOpen(false)}
      />
    </div>
  );
};

export default WorkspaceOverviewPage;
