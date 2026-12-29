import logo from '@/assets/socialabs-logo.png';
import {
  Folder,
  LayoutDashboard,
  PanelLeftClose,
  Settings,
  Users,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, NavLink, useParams } from 'react-router';

import { useProjectStore } from '@/stores/project-store';
import { useWorkspaceStore } from '@/stores/workspace-store';
import type { Project, ProjectStatus } from '@/types/project';
import { WorkspaceRole } from '@/types/workspace';

import WorkspaceQuota from './workspace-qouta';
import WorkspaceSwitcher from './workspace-switcher';

interface WorkspaceRouteParams extends Record<string, string | undefined> {
  workspaceId: string;
}

interface NavigationItem {
  label: string;
  path: string;
  icon: typeof Folder;
}

const EMPTY_PROJECTS: Project[] = [];
const RECENT_PROJECTS_LIMIT = 3;

const workspaceManagerRoles: WorkspaceRole[] = [
  WorkspaceRole.OWNER,
  WorkspaceRole.ADMIN,
];

const statusDotClassNames: Record<ProjectStatus, string> = {
  CREATED: 'bg-slate-400',
  CRAWLING: 'bg-blue-500',
  MODELING: 'bg-purple-500',
  COMPLETED: 'bg-emerald-600',
  FAILED: 'bg-red-500',
};

const WorkspaceSidebar = () => {
  const { workspaceId } = useParams<WorkspaceRouteParams>();
  const [isCollapsed, setIsCollapsed] = useState(false);

  const workspaces = useWorkspaceStore((state) => state.workspaces);
  const activeWorkspaceId = useWorkspaceStore(
    (state) => state.activeWorkspaceId,
  );

  // The URL is the main source; activeWorkspaceId is only a fallback.
  const currentWorkspaceId = workspaceId || activeWorkspaceId;
  const workspace = workspaces.find((item) => item.id === currentWorkspaceId);

  const projects = useProjectStore(
    (state) =>
      state.projectsByWorkspace[currentWorkspaceId ?? ''] ?? EMPTY_PROJECTS,
  );
  const fetchProjects = useProjectStore((state) => state.fetchProjects);

  useEffect(() => {
    if (currentWorkspaceId) {
      void fetchProjects(currentWorkspaceId);
    }
  }, [currentWorkspaceId, fetchProjects]);

  if (!workspace) {
    return null;
  }

  const basePath = `/workspaces/${workspace.id}`;
  const canManageWorkspace = workspaceManagerRoles.includes(
    workspace.role ?? WorkspaceRole.OWNER,
  );

  const mainNavigation: NavigationItem[] = [
    { label: 'Overview', path: `${basePath}/overview`, icon: LayoutDashboard },
    { label: 'Research Projects', path: `${basePath}/projects`, icon: Folder },
    ...(workspace.isPersonal
      ? []
      : [{ label: 'Team Members', path: `${basePath}/members`, icon: Users }]),
  ];

  const recentProjects = [...projects]
    .sort(
      (first, second) =>
        new Date(second.createdAt).getTime() -
        new Date(first.createdAt).getTime(),
    )
    .slice(0, RECENT_PROJECTS_LIMIT);

  const renderNavigationItem = ({
    label,
    path,
    icon: Icon,
  }: NavigationItem) => (
    <NavLink
      key={path}
      to={path}
      aria-label={label}
      title={isCollapsed ? label : undefined}
      className={({ isActive }) =>
        [
          'flex h-10 items-center gap-3 rounded-lg px-4 text-sm font-medium transition-colors',
          isActive
            ? 'bg-red-50 text-red-700'
            : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900',
        ].join(' ')
      }
    >
      <Icon size={16} className="shrink-0" />
      {!isCollapsed && <span className="whitespace-nowrap">{label}</span>}
    </NavLink>
  );

  return (
    <aside
      className={`relative z-20 flex h-screen shrink-0 flex-col border-r border-slate-200 bg-white transition-[width] duration-300 ease-in-out ${
        isCollapsed ? 'w-[72px]' : 'w-64 overflow-hidden'
      }`}
    >
      <div className="flex h-16 shrink-0 items-center border-b border-slate-100 px-4">
        <button
          type="button"
          onClick={() => setIsCollapsed(false)}
          disabled={!isCollapsed}
          aria-label={isCollapsed ? 'Expand sidebar' : 'SociaLabs'}
          title={isCollapsed ? 'Expand sidebar' : undefined}
          className="flex size-10 shrink-0 items-center justify-center rounded-lg enabled:cursor-pointer"
        >
          <img src={logo} alt="" className="size-7 object-contain" />
        </button>

        {!isCollapsed && (
          <>
            <span className="ml-1 text-xl font-semibold tracking-tight text-slate-950">
              SociaLabs
            </span>

            <button
              type="button"
              onClick={() => setIsCollapsed(true)}
              aria-label="Collapse sidebar"
              title="Collapse sidebar"
              className="ml-auto flex size-8 shrink-0 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-900"
            >
              <PanelLeftClose size={18} />
            </button>
          </>
        )}
      </div>

      <div className="shrink-0 p-3">
        <WorkspaceSwitcher isCollapsed={isCollapsed} />
      </div>

      <nav
        aria-label="Workspace"
        className="min-h-0 flex-1 overflow-y-auto overflow-x-hidden px-3 pb-3"
      >
        <div className="space-y-1">
          {mainNavigation.map(renderNavigationItem)}
        </div>

        {!isCollapsed && recentProjects.length > 0 && (
          <div className="mt-6">
            <p className="mb-1 px-4 text-xs font-medium text-slate-500">
              Recent projects
            </p>

            {recentProjects.map((project) => (
              <Link
                key={project.id}
                to={`${basePath}/projects/${project.id}/${
                  project.status === 'COMPLETED' ? 'overview' : 'processing'
                }`}
                title={project.name}
                className="flex h-9 items-center gap-3 rounded-lg px-4 text-[13px] text-slate-600 transition-colors hover:bg-slate-50 hover:text-slate-900"
              >
                <span className="flex size-4 shrink-0 items-center justify-center">
                  <span
                    className={`size-1.5 rounded-full ${
                      statusDotClassNames[project.status ?? 'CREATED']
                    }`}
                  />
                </span>
                <span className="truncate">{project.name}</span>
              </Link>
            ))}
          </div>
        )}
      </nav>

      {canManageWorkspace && (
        <div className="shrink-0 px-3 pb-2">
          {renderNavigationItem({
            label: 'Workspace Settings',
            path: `${basePath}/settings`,
            icon: Settings,
          })}
        </div>
      )}

      <WorkspaceQuota
        workspace={workspace}
        projects={projects}
        isCollapsed={isCollapsed}
      />
    </aside>
  );
};

export default WorkspaceSidebar;
