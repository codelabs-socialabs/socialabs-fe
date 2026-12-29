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
  WorkspaceMember,
  WorkspaceMemberRole,
} from '@/types/workspace-member';
import { useWorkspaceMembers } from '@/hooks/use-member-workspace';

interface WorkspaceRouteParams extends Record<string, string | undefined> {
  workspaceId: string;
}

type RoleFilter = 'ALL' | WorkspaceMemberRole;

const ROLES: { id: WorkspaceMemberRole; label: string; access: string }[] = [
  {
    id: 'OWNER',
    label: 'Owner',
    access: 'Full control, including billing and deleting the workspace.',
  },
  {
    id: 'ADMIN',
    label: 'Admin',
    access: 'Manages members, projects, and workspace settings.',
  },
  {
    id: 'ANALYST',
    label: 'Analyst',
    access: 'Creates projects and explores the results.',
  },
  {
    id: 'VIEWER',
    label: 'Viewer',
    access: 'Views results without changing anything.',
  },
];

const memberManagerRoles: WorkspaceRole[] = [
  WorkspaceRole.OWNER,
  WorkspaceRole.ADMIN,
];

const pluralize = (count: number, noun: string): string =>
  `${count} ${noun}${count === 1 ? '' : 's'}`;

const formatDate = (value?: string): string =>
  value
    ? new Date(value).toLocaleDateString('en-US', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      })
    : '-';

const getDateLabel = (member: WorkspaceMember): string =>
  member.status === 'PENDING'
    ? `Invited ${formatDate(member.invitedAt)}`
    : formatDate(member.joinedAt);

const WorkspaceMembersPage = () => {
  const { workspaceId = '' } = useParams<WorkspaceRouteParams>();
  const [searchQuery, setSearchQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState<RoleFilter>('ALL');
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

  const pendingCount = members.filter(
    (member) => member.status === 'PENDING',
  ).length;
  const activeCount = members.length - pendingCount;

  const search = searchQuery.trim().toLowerCase();
  const visibleMembers = members.filter(
    (member) =>
      (roleFilter === 'ALL' || member.role === roleFilter) &&
      `${member.name ?? ''} ${member.email}`.toLowerCase().includes(search),
  );

  return (
    <div className="mx-auto w-full max-w-[1184px] space-y-7 px-6 py-9 lg:px-8">
      <header className="flex flex-wrap items-end justify-between gap-5">
        <div>
          <h1 className="text-[28px] font-semibold leading-tight tracking-tight text-slate-950">
            Team members
          </h1>
          {!workspace.isPersonal && (
            <p className="mt-1.5 text-sm text-slate-600">
              {pluralize(activeCount, 'member')}
              {pendingCount > 0 &&
                `, ${pluralize(pendingCount, 'pending invite')}`}
            </p>
          )}
        </div>

        {!workspace.isPersonal && canManageMembers && (
          <button
            type="button"
            onClick={() => setIsInviteOpen(true)}
            className="inline-flex h-10 items-center gap-2 rounded-lg bg-red-600 pl-3.5 pr-4 text-sm font-medium text-white transition-colors hover:bg-red-700"
          >
            <UserPlus size={16} />
            Invite member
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
          <section className="rounded-xl border border-slate-200 bg-white">
            {members.length > 1 && (
              <div className="flex flex-col gap-3 border-b border-slate-100 p-4 sm:flex-row">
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
                    className="h-10 w-full rounded-lg border border-slate-300 bg-white pl-10 pr-3.5 text-sm text-slate-900 outline-none transition placeholder:text-slate-500 focus:border-red-500 focus:ring-2 focus:ring-red-500/20"
                  />
                </div>

                <select
                  value={roleFilter}
                  onChange={(event) =>
                    setRoleFilter(event.target.value as RoleFilter)
                  }
                  aria-label="Filter by role"
                  className="h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-700 outline-none transition focus:border-red-500 focus:ring-2 focus:ring-red-500/20"
                >
                  <option value="ALL">All roles</option>
                  {ROLES.map(({ id, label }) => (
                    <option key={id} value={id}>
                      {label}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {visibleMembers.length === 0 ? (
              <p className="px-6 py-14 text-center text-sm text-slate-600">
                No members match your search.
              </p>
            ) : (
              <table className="w-full table-fixed text-left text-sm">
                <thead className="border-b border-slate-100 text-xs text-slate-500">
                  <tr>
                    <th scope="col" className="py-2.5 pl-6 pr-3 font-medium">
                      Member
                    </th>
                    <th scope="col" className="w-28 px-3 py-2.5 font-medium">
                      Role
                    </th>
                    <th
                      scope="col"
                      className="hidden w-32 px-3 py-2.5 font-medium sm:table-cell"
                    >
                      Status
                    </th>
                    <th
                      scope="col"
                      className="hidden w-48 px-3 py-2.5 font-medium lg:table-cell"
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
                    <tr key={member.id}>
                      <th scope="row" className="py-3.5 pl-6 pr-3 font-normal">
                        <span className="flex items-center gap-3">
                          <span
                            aria-hidden="true"
                            className="flex size-9 shrink-0 items-center justify-center rounded-full bg-slate-100 text-xs font-semibold text-slate-700"
                          >
                            {member.initials}
                          </span>
                          <span className="min-w-0">
                            <span className="block truncate font-medium text-slate-900">
                              {member.name ?? member.email}
                            </span>
                            {member.name && (
                              <span className="mt-0.5 block truncate text-[13px] text-slate-500">
                                {member.email}
                              </span>
                            )}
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
                        {getDateLabel(member)}
                      </td>
                      <td className="py-3.5 pr-4 text-right">
                        {canManageMembers && member.role !== 'OWNER' && (
                          <MemberActionMenu member={member} />
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </section>

          <section>
            <h2 className="font-semibold text-slate-950">
              What each role can do
            </h2>
            <dl className="mt-3 grid gap-x-10 gap-y-4 sm:grid-cols-2">
              {ROLES.map(({ id, label, access }) => (
                <div key={id} className="text-sm">
                  <dt className="font-medium text-slate-900">{label}</dt>
                  <dd className="mt-0.5 leading-relaxed text-slate-600">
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
