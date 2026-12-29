import { Search, UserPlus, Users } from 'lucide-react';
import { useState } from 'react';
import { Link, Navigate, useParams } from 'react-router';

import InviteMemberModal from '@/components/fragments/workspace/invite-member-modal';
import MemberActionMenu from '@/components/fragments/workspace/member-action-menu';
import MemberRoleBadge from '@/components/fragments/workspace/member-role-badge';
import MemberStatusBadge from '@/components/fragments/workspace/member-status-badge';
import { useWorkspaceStore } from '@/stores/workspace-store';
import { WorkspaceRole } from '@/types/workspace';
import type {
  WorkspaceMemberRole,
  WorkspaceMemberStatus,
} from '@/types/workspace-member';
import { useWorkspaceMembers } from '@/hooks/use-member-workspace';

interface WorkspaceRouteParams extends Record<string, string | undefined> {
  workspaceId: string;
}

type RoleFilter = 'ALL' | WorkspaceMemberRole;
type StatusFilter = 'ALL' | WorkspaceMemberStatus;

const ROLES: {
  id: WorkspaceMemberRole;
  label: string;
  access: string;
  dotClassName: string;
}[] = [
  {
    id: 'OWNER',
    label: 'Owner',
    access:
      'Full control over members, projects, workspace settings, billing, and workspace deletion.',
    dotClassName: 'bg-violet-500',
  },
  {
    id: 'ADMIN',
    label: 'Admin',
    access:
      'Manage workspace members and projects without ownership or billing access.',
    dotClassName: 'bg-blue-500',
  },
  {
    id: 'ANALYST',
    label: 'Analyst',
    access:
      'Create research projects, process data, and explore analysis results.',
    dotClassName: 'bg-emerald-500',
  },
  {
    id: 'VIEWER',
    label: 'Viewer',
    access:
      'View project insights without editing data or changing workspace configuration.',
    dotClassName: 'bg-slate-400',
  },
];

const selectClassName =
  'h-10 min-w-32 flex-1 rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-700 outline-none transition hover:border-slate-300 focus:border-red-500 focus:ring-2 focus:ring-red-500/20 sm:flex-none';

const memberManagerRoles: WorkspaceRole[] = [
  WorkspaceRole.OWNER,
  WorkspaceRole.ADMIN,
];

const formatDate = (value?: string): string =>
  value
    ? new Date(value).toLocaleDateString('en-US', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      })
    : '-';

const WorkspaceMembersPage = () => {
  const { workspaceId = '' } = useParams<WorkspaceRouteParams>();
  const [searchQuery, setSearchQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState<RoleFilter>('ALL');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('ALL');
  const [isInviteOpen, setIsInviteOpen] = useState(false);

  const workspace = useWorkspaceStore((state) =>
    state.workspaces.find((item) => item.id === workspaceId),
  );
  const members = useWorkspaceMembers(workspaceId);

  if (!workspace) {
    return <Navigate to="/workspaces" replace />;
  }

  const canManageMembers = memberManagerRoles.includes(
    workspace.role ?? WorkspaceRole.OWNER,
  );

  const stats = [
    {
      label: 'Active members',
      value: members.filter((member) => member.status === 'ACTIVE').length,
    },
    {
      label: 'Owners',
      value: members.filter((member) => member.role === 'OWNER').length,
    },
    {
      label: 'Administrators',
      value: members.filter((member) => member.role === 'ADMIN').length,
    },
    {
      label: 'Pending invites',
      value: members.filter((member) => member.status === 'PENDING').length,
    },
  ];

  const search = searchQuery.trim().toLowerCase();
  const visibleMembers = members.filter(
    (member) =>
      (roleFilter === 'ALL' || member.role === roleFilter) &&
      (statusFilter === 'ALL' || member.status === statusFilter) &&
      `${member.name ?? ''} ${member.email}`.toLowerCase().includes(search),
  );

  return (
    <div className="mx-auto w-full max-w-[1184px] space-y-7 px-6 py-9 lg:px-8">
      <header className="flex flex-wrap items-start justify-between gap-5">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-slate-500">
            Workspace
          </p>
          <h1 className="mt-2 text-[28px] font-semibold leading-tight tracking-tight text-slate-950">
            Team Members
          </h1>
          <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
            Manage members, workspace roles, and collaboration access for{' '}
            <span className="font-medium text-slate-900">{workspace.name}</span>
            .
          </p>
        </div>

        {!workspace.isPersonal && canManageMembers && (
          <button
            type="button"
            onClick={() => setIsInviteOpen(true)}
            className="inline-flex h-10 items-center gap-2 rounded-lg bg-red-600 pl-3.5 pr-4 text-sm font-medium text-white transition-colors hover:bg-red-700"
          >
            <UserPlus size={16} />
            Invite Member
          </button>
        )}
      </header>

      {workspace.isPersonal ? (
        <section className="rounded-xl border border-slate-200 bg-white px-6 py-16 text-center">
          <Users size={24} className="mx-auto text-slate-400" />
          <h2 className="mt-3 text-sm font-semibold text-slate-900">
            This is your personal workspace
          </h2>
          <p className="mx-auto mb-5 mt-1 max-w-sm text-sm leading-relaxed text-slate-600">
            To work with other people, create a team workspace.
          </p>
          <Link
            to="/workspaces/new"
            className="inline-flex h-10 items-center rounded-lg border border-slate-300 bg-white px-4 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50"
          >
            Create workspace
          </Link>
        </section>
      ) : (
        <>
          <dl className="flex flex-wrap gap-x-9 gap-y-4">
            {stats.map(({ label, value }) => (
              <div key={label}>
                <dt className="text-xs font-medium text-slate-500">{label}</dt>
                <dd className="mt-1 text-xl font-semibold tracking-tight text-slate-950">
                  {value}
                </dd>
              </div>
            ))}
          </dl>

          <section className="rounded-xl border border-slate-200 bg-white">
            <div className="flex flex-col gap-3 border-b border-slate-100 p-4 md:flex-row">
              <div className="relative flex-1">
                <Search
                  size={16}
                  className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500"
                />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(event) => setSearchQuery(event.target.value)}
                  aria-label="Search members"
                  placeholder="Search by name or email"
                  className="h-10 w-full rounded-lg border border-slate-200 bg-slate-50 pl-10 pr-3.5 text-sm text-slate-900 outline-none transition placeholder:text-slate-500 hover:border-slate-300 focus:border-red-500 focus:bg-white focus:ring-2 focus:ring-red-500/20"
                />
              </div>

              <div className="flex gap-2">
                <select
                  value={roleFilter}
                  onChange={(event) =>
                    setRoleFilter(event.target.value as RoleFilter)
                  }
                  aria-label="Filter by role"
                  className={selectClassName}
                >
                  <option value="ALL">All roles</option>
                  {ROLES.map(({ id, label }) => (
                    <option key={id} value={id}>
                      {label}
                    </option>
                  ))}
                </select>

                <select
                  value={statusFilter}
                  onChange={(event) =>
                    setStatusFilter(event.target.value as StatusFilter)
                  }
                  aria-label="Filter by status"
                  className={selectClassName}
                >
                  <option value="ALL">All status</option>
                  <option value="ACTIVE">Active</option>
                  <option value="PENDING">Pending</option>
                </select>
              </div>
            </div>

            {visibleMembers.length === 0 ? (
              <p className="px-6 py-14 text-center text-sm text-slate-600">
                No members match your search or filters.
              </p>
            ) : (
              <table className="w-full table-fixed text-left text-sm">
                <thead className="border-b border-slate-100 bg-slate-50/60 text-[11px] uppercase tracking-wider text-slate-500">
                  <tr>
                    <th scope="col" className="py-3 pl-6 pr-3 font-semibold">
                      Member
                    </th>
                    <th
                      scope="col"
                      className="w-28 px-3 py-3 font-semibold lg:w-44"
                    >
                      Role
                    </th>
                    <th
                      scope="col"
                      className="hidden w-32 px-3 py-3 font-semibold sm:table-cell lg:w-44"
                    >
                      Status
                    </th>
                    <th
                      scope="col"
                      className="hidden w-48 px-3 py-3 font-semibold lg:table-cell"
                    >
                      Joined
                    </th>
                    <th scope="col" className="w-16 py-2.5 pr-4">
                      <span className="sr-only">Actions</span>
                    </th>
                  </tr>
                </thead>

                <tbody className="divide-y divide-slate-100">
                  {visibleMembers.map((member) => (
                    <tr
                      key={member.id}
                      className="transition-colors hover:bg-slate-50/60"
                    >
                      <th scope="row" className="py-3.5 pl-6 pr-3 font-normal">
                        <span className="flex items-center gap-3">
                          <span
                            aria-hidden="true"
                            className="flex size-9 shrink-0 items-center justify-center rounded-full border border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600"
                          >
                            {member.initials}
                          </span>
                          <span className="min-w-0">
                            <span className="block truncate font-medium text-slate-900">
                              {member.name ?? member.email}
                            </span>
                            <span className="mt-0.5 block truncate text-xs text-slate-500">
                              {member.email}
                            </span>
                          </span>
                        </span>
                      </th>
                      <td className="px-3 py-3.5">
                        <MemberRoleBadge role={member.role} />
                      </td>
                      <td className="hidden px-3 py-3.5 sm:table-cell">
                        <MemberStatusBadge status={member.status} />
                      </td>
                      <td className="hidden px-3 py-3.5 text-slate-600 lg:table-cell">
                        {member.status === 'PENDING' ? (
                          <>
                            {formatDate(member.invitedAt)}
                            <span className="mt-0.5 block text-xs text-slate-500">
                              Invitation sent
                            </span>
                          </>
                        ) : (
                          formatDate(member.joinedAt)
                        )}
                      </td>
                      <td className="py-3.5 pr-4 text-right">
                        {canManageMembers && (
                          <MemberActionMenu member={member} />
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}

            <p className="border-t border-slate-100 px-6 py-3.5 text-xs text-slate-500">
              Showing {visibleMembers.length} of {members.length}{' '}
              {members.length === 1 ? 'member' : 'members'}
            </p>
          </section>

          <section className="pt-5">
            <h2 className="font-semibold text-slate-950">Workspace Roles</h2>
            <p className="mt-1 text-sm text-slate-600">
              Roles control the level of access each member has in this
              workspace.
            </p>

            <dl className="mt-6 grid gap-x-12 gap-y-6 border-t border-slate-200 pt-6 md:grid-cols-2">
              {ROLES.map(({ id, label, access, dotClassName }) => (
                <div key={id} className="relative pl-[22px] text-sm">
                  <dt className="font-semibold text-slate-900">
                    <span
                      aria-hidden="true"
                      className={`absolute left-0 top-1.5 size-2 rounded-full ${dotClassName}`}
                    />
                    {label}
                  </dt>
                  <dd className="mt-1 leading-relaxed text-slate-600">
                    {access}
                  </dd>
                </div>
              ))}
            </dl>
          </section>
        </>
      )}

      <InviteMemberModal
        isOpen={isInviteOpen}
        workspaceId={workspace.id}
        onClose={() => setIsInviteOpen(false)}
      />
    </div>
  );
};

export default WorkspaceMembersPage;
