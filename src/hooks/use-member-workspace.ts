import { useMemo } from 'react';

import { useAuthStore } from '@/stores/auth-store';
import { useWorkspaceMemberStore } from '@/stores/workspace-member-store';
import type { WorkspaceMember } from '@/types/workspace-member';

const getInitials = (name: string): string =>
  name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join('');

// The only place that reads workspace members. When the backend has a members
// endpoint, replace the content of this hook; the pages can stay the same.
export const useWorkspaceMembers = (workspaceId: string): WorkspaceMember[] => {
  const user = useAuthStore((state) => state.user);
  const storedMembers = useWorkspaceMemberStore((state) => state.members);

  return useMemo(() => {
    const members = storedMembers.filter(
      (member) => member.workspaceId === workspaceId,
    );

    if (!user || members.some((member) => member.role === 'OWNER')) {
      return members;
    }

    // For now only the owner can open a workspace, so the signed-in user is it.
    const owner: WorkspaceMember = {
      id: user.id,
      workspaceId,
      userId: user.id,
      name: user.fullname,
      email: user.email,
      initials: getInitials(user.fullname || user.email),
      role: 'OWNER',
      status: 'ACTIVE',
    };

    return [owner, ...members];
  }, [storedMembers, user, workspaceId]);
};
