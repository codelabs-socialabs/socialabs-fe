import logo from '@/assets/socialabs-logo.png';
import {
  ArrowLeft,
  BrainCircuit,
  Database,
  LayoutDashboard,
  MessageSquare,
  Network,
  PanelLeftClose,
  Settings,
  Smile,
  TrendingUp,
  UserRoundSearch,
} from 'lucide-react';
import { useState } from 'react';
import { NavLink, useLocation } from 'react-router';

import type { Project } from '@/types/project';
import type { Workspace } from '@/types/workspace';

interface ProjectSidebarProps {
  workspace: Workspace;
  project: Project;
}

interface NavigationItem {
  label: string;
  path: string;
  icon: typeof LayoutDashboard;
}

interface NavigationGroup {
  label: string;
  items: NavigationItem[];
}

const ProjectSidebar = ({ workspace, project }: ProjectSidebarProps) => {
  const projectBasePath =
    `/workspaces/${workspace.id}` + `/projects/${project.id}`;
  const chatPath = `${projectBasePath}/chat`;
  const isChatPage = useLocation().pathname === chatPath;

  // SociaChat has its own sidebar, so this one starts collapsed there. The two
  // states are separate so leaving SociaChat restores the previous choice.
  const [isCollapsedElsewhere, setIsCollapsedElsewhere] = useState(false);
  const [isCollapsedInChat, setIsCollapsedInChat] = useState(true);
  const [wasChatPage, setWasChatPage] = useState(isChatPage);

  if (wasChatPage !== isChatPage) {
    setWasChatPage(isChatPage);
    setIsCollapsedInChat(true);
  }

  const isCollapsed = isChatPage ? isCollapsedInChat : isCollapsedElsewhere;
  const toggleLabel = isCollapsed ? 'Expand sidebar' : 'Collapse sidebar';

  const handleToggle = (): void => {
    if (isChatPage) {
      setIsCollapsedInChat(!isCollapsed);
    } else {
      setIsCollapsedElsewhere(!isCollapsed);
    }
  };

  const navigationGroups: NavigationGroup[] = [
    {
      label: 'Dashboard',
      items: [
        {
          label: 'Overview',
          path: `${projectBasePath}/overview`,
          icon: LayoutDashboard,
        },
      ],
    },
    {
      label: 'AI Analytics',
      items: [
        {
          label: 'Topic Modeling',
          path: `${projectBasePath}/topics`,
          icon: BrainCircuit,
        },
        {
          label: 'Sentiment Trend',
          path: `${projectBasePath}/sentiment`,
          icon: TrendingUp,
        },
        {
          label: 'Emotion Analysis',
          path: `${projectBasePath}/emotion`,
          icon: Smile,
        },
      ],
    },
    {
      label: 'Network & Actors',
      items: [
        {
          label: 'Influencers',
          path: `${projectBasePath}/influencers`,
          icon: UserRoundSearch,
        },
        {
          label: 'Communities',
          path: `${projectBasePath}/communities`,
          icon: Network,
        },
      ],
    },
    {
      label: 'Assistant',
      items: [
        {
          label: 'SociaChat',
          path: chatPath,
          icon: MessageSquare,
        },
      ],
    },
    {
      label: 'Project',
      items: [
        {
          label: 'Dataset',
          path: `${projectBasePath}/dataset`,
          icon: Database,
        },
        {
          label: 'Project Settings',
          path: `${projectBasePath}/settings`,
          icon: Settings,
        },
      ],
    },
  ];

  return (
    <aside
      className={`relative z-20 flex h-screen shrink-0 flex-col overflow-hidden border-r border-slate-200 bg-white transition-[width] duration-300 ease-in-out ${
        isCollapsed ? 'w-[72px]' : 'w-64'
      }`}
    >
      <div className="flex h-16 shrink-0 items-center border-b border-slate-100 px-4">
        <button
          type="button"
          onClick={handleToggle}
          disabled={!isCollapsed}
          aria-label={isCollapsed ? toggleLabel : 'SociaLabs'}
          title={isCollapsed ? toggleLabel : undefined}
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
              onClick={handleToggle}
              aria-label={toggleLabel}
              title={toggleLabel}
              className="ml-auto flex size-8 shrink-0 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-900"
            >
              <PanelLeftClose size={18} />
            </button>
          </>
        )}
      </div>

      {!isCollapsed && (
        <div className="shrink-0 border-b border-slate-100 px-4 py-4">
          <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-400">
            Current Project
          </p>

          <h2
            title={project.name}
            className="mt-1.5 line-clamp-2 text-sm font-semibold leading-snug text-slate-900"
          >
            {project.name}
          </h2>

          <p className="mt-1 truncate text-xs text-slate-500">
            {workspace.name}
          </p>
        </div>
      )}

      <nav className="min-h-0 flex-1 overflow-y-auto overflow-x-hidden px-3 py-4">
        <div className={isCollapsed ? 'space-y-3' : 'space-y-6'}>
          {navigationGroups.map((group) => (
            <section key={group.label}>
              {!isCollapsed && (
                <p className="mb-2 whitespace-nowrap px-3 text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-400">
                  {group.label}
                </p>
              )}

              <div className="space-y-1">
                {group.items.map((item) => {
                  const Icon = item.icon;

                  return (
                    <NavLink
                      key={item.path}
                      to={item.path}
                      title={isCollapsed ? item.label : undefined}
                      aria-label={item.label}
                      className={({ isActive }) =>
                        [
                          'flex min-h-10 items-center gap-3 rounded-lg px-4 py-2.5 text-sm font-medium transition-colors',
                          isActive
                            ? 'bg-red-50 text-red-700'
                            : 'text-slate-500 hover:bg-slate-50 hover:text-slate-900',
                        ].join(' ')
                      }
                    >
                      {({ isActive }) => (
                        <>
                          <Icon
                            size={16}
                            className={`shrink-0 ${
                              isActive ? 'text-red-600' : 'text-slate-400'
                            }`}
                          />

                          {!isCollapsed && (
                            <span className="whitespace-nowrap">
                              {item.label}
                            </span>
                          )}
                        </>
                      )}
                    </NavLink>
                  );
                })}
              </div>
            </section>
          ))}
        </div>
      </nav>

      <div
        className={`shrink-0 border-t border-slate-200 ${isCollapsed ? 'p-3' : 'p-4'}`}
      >
        <NavLink
          to={`/workspaces/${workspace.id}/projects`}
          title={isCollapsed ? 'Back to Projects' : undefined}
          aria-label="Back to Projects"
          className="group flex min-h-10 w-full items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm font-medium text-slate-600 transition hover:border-slate-300 hover:bg-slate-50 hover:text-slate-900"
        >
          <ArrowLeft
            size={16}
            className="shrink-0 text-slate-400 transition-transform group-hover:-translate-x-0.5 group-hover:text-slate-600"
          />
          {!isCollapsed && (
            <span className="whitespace-nowrap">Back to Projects</span>
          )}
        </NavLink>
      </div>
    </aside>
  );
};

export default ProjectSidebar;
