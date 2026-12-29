import { AlertTriangle, Check } from 'lucide-react';
import {
  type ChangeEvent,
  type FormEvent,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { Link, Navigate, useNavigate, useParams } from 'react-router';
import { toast } from 'sonner';

import {
  formatCompactNumber,
  getPercentage,
  PLAN_LABELS,
  getWorkspaceUsage,
} from '@/lib/usage/workspace-usage';
import { useProjectStore } from '@/stores/project-store';
import { useWorkspaceStore } from '@/stores/workspace-store';
import type { Project } from '@/types/project';
import { WorkspaceRole } from '@/types/workspace';

type SettingsTab = 'general' | 'usage';

const SETTINGS_TABS: { id: SettingsTab; label: string }[] = [
  { id: 'general', label: 'General' },
  { id: 'usage', label: 'Plan & usage' },
];

type WorkspaceItem = ReturnType<
  typeof useWorkspaceStore.getState
>['workspaces'][number];

interface WorkspaceRouteParams extends Record<string, string | undefined> {
  workspaceId: string;
}

interface WorkspaceFormState {
  name: string;
  description: string;
}

interface WorkspaceSettingsContentProps {
  workspace: WorkspaceItem;
}

const EMPTY_PROJECTS: Project[] = [];

const WORKSPACE_NAME_MIN_LENGTH = 2;
const WORKSPACE_NAME_MAX_LENGTH = 80;
const WORKSPACE_DESCRIPTION_MAX_LENGTH = 300;

const workspaceManagerRoles: WorkspaceRole[] = [
  WorkspaceRole.OWNER,
  WorkspaceRole.ADMIN,
];

const fieldClassName =
  'w-full rounded-lg border border-slate-300 bg-white px-3.5 text-sm text-slate-900 outline-none transition placeholder:text-slate-500 focus:border-red-500 focus:ring-2 focus:ring-red-500/20 disabled:opacity-60';

const WorkspaceSettingsContent = ({
  workspace,
}: WorkspaceSettingsContentProps) => {
  const navigate = useNavigate();

  const savedStatusTimerRef = useRef<number | null>(null);

  const [activeTab, setActiveTab] = useState<SettingsTab>('general');

  const [isSaved, setIsSaved] = useState<boolean>(false);

  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState<boolean>(false);

  const [deleteConfirmation, setDeleteConfirmation] = useState<string>('');

  const [form, setForm] = useState<WorkspaceFormState>(() => ({
    name: workspace.name,
    description: workspace.description ?? '',
  }));

  const workspaces = useWorkspaceStore((state) => state.workspaces);

  const projects = useProjectStore(
    (state) => state.projectsByWorkspace[workspace.id] ?? EMPTY_PROJECTS,
  );

  const isUpdating = useWorkspaceStore((state) => state.isUpdating);

  const isDeleting = useWorkspaceStore((state) => state.isDeleting);

  const updateWorkspace = useWorkspaceStore((state) => state.updateWorkspace);

  const deleteWorkspace = useWorkspaceStore((state) => state.deleteWorkspace);

  const personalWorkspace = useMemo(
    () => workspaces.find((item) => item.isPersonal),
    [workspaces],
  );

  useEffect(() => {
    return () => {
      if (savedStatusTimerRef.current !== null) {
        window.clearTimeout(savedStatusTimerRef.current);
      }
    };
  }, []);

  /*
   * Fallback OWNER hanya digunakan sementara jika backend
   * belum mengirim role user pada workspace.
   */
  const workspaceRole = workspace.role ?? WorkspaceRole.OWNER;

  const canManageWorkspace = workspaceManagerRoles.includes(workspaceRole);

  const canDeleteWorkspace =
    workspaceRole === WorkspaceRole.OWNER && !workspace.isPersonal;

  /*
   * Route settings seharusnya sudah disembunyikan dari sidebar
   * untuk role yang tidak memiliki izin. Guard ini mencegah
   * akses langsung melalui URL.
   */
  if (!canManageWorkspace) {
    return <Navigate to={`/workspaces/${workspace.id}/overview`} replace />;
  }

  const usage = getWorkspaceUsage(workspace, projects);

  const usageMeters = [
    {
      label: 'Data used',
      usage: usage.data,
      unit: 'tweets',
      barClassName: 'bg-red-600',
    },
    {
      label: 'Active projects',
      usage: usage.projects,
      unit: 'projects',
      barClassName: 'bg-slate-700',
    },
  ];

  const normalizedFormName = form.name.trim();

  const normalizedFormDescription = form.description.trim();

  const currentWorkspaceDescription = workspace.description?.trim() ?? '';

  const hasChanges =
    normalizedFormName !== workspace.name.trim() ||
    normalizedFormDescription !== currentWorkspaceDescription;

  const isFormValid =
    normalizedFormName.length >= WORKSPACE_NAME_MIN_LENGTH &&
    normalizedFormName.length <= WORKSPACE_NAME_MAX_LENGTH &&
    normalizedFormDescription.length <= WORKSPACE_DESCRIPTION_MAX_LENGTH;

  const isDeleteConfirmationValid = deleteConfirmation === workspace.name;

  const handleNameChange = (event: ChangeEvent<HTMLInputElement>): void => {
    setForm((current) => ({
      ...current,
      name: event.target.value,
    }));

    setIsSaved(false);
  };

  const handleDescriptionChange = (
    event: ChangeEvent<HTMLTextAreaElement>,
  ): void => {
    setForm((current) => ({
      ...current,
      description: event.target.value,
    }));

    setIsSaved(false);
  };

  const handleSubmit = async (
    event: FormEvent<HTMLFormElement>,
  ): Promise<void> => {
    event.preventDefault();

    if (isUpdating || !isFormValid || !hasChanges || !canManageWorkspace) {
      return;
    }

    try {
      const updatedWorkspace = await updateWorkspace(workspace.id, {
        name: normalizedFormName,
        description: normalizedFormDescription,
      });

      if (!updatedWorkspace) {
        return;
      }

      setForm({
        name: updatedWorkspace.name,
        description: updatedWorkspace.description ?? '',
      });

      setIsSaved(true);

      if (savedStatusTimerRef.current !== null) {
        window.clearTimeout(savedStatusTimerRef.current);
      }

      savedStatusTimerRef.current = window.setTimeout(() => {
        setIsSaved(false);
        savedStatusTimerRef.current = null;
      }, 2000);
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : 'Unable to save workspace changes.';

      toast.error('Workspace could not be updated.', {
        description: message,
      });
    }
  };

  const handleOpenDeleteModal = (): void => {
    if (!canDeleteWorkspace || isDeleting) {
      return;
    }

    setDeleteConfirmation('');
    setIsDeleteModalOpen(true);
  };

  const handleCloseDeleteModal = (): void => {
    if (isDeleting) {
      return;
    }

    setIsDeleteModalOpen(false);
    setDeleteConfirmation('');
  };

  const handleDeleteWorkspace = async (): Promise<void> => {
    if (!canDeleteWorkspace || isDeleting || !isDeleteConfirmationValid) {
      return;
    }

    try {
      const success = await deleteWorkspace(workspace.id);

      if (!success) {
        return;
      }

      setIsDeleteModalOpen(false);
      setDeleteConfirmation('');

      toast.success('Workspace deleted successfully.');

      const nextWorkspace =
        personalWorkspace && personalWorkspace.id !== workspace.id
          ? personalWorkspace
          : workspaces.find((item) => item.id !== workspace.id);

      if (nextWorkspace) {
        navigate(`/workspaces/${nextWorkspace.id}/overview`, {
          replace: true,
        });

        return;
      }

      navigate('/workspace', {
        replace: true,
      });
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : 'Unable to delete this workspace.';

      toast.error('Workspace could not be deleted.', {
        description: message,
      });
    }
  };

  return (
    <>
      <div className="mx-auto w-full max-w-[824px] px-6 py-9 lg:px-8">
        <h1 className="text-[28px] font-semibold leading-tight tracking-tight text-slate-950">
          Workspace settings
        </h1>

        <div className="mb-7 mt-5 flex gap-7 border-b border-slate-200">
          {SETTINGS_TABS.map(({ id, label }) => {
            const isActive = activeTab === id;

            return (
              <button
                key={id}
                type="button"
                aria-pressed={isActive}
                onClick={() => setActiveTab(id)}
                className={`-mb-px h-11 cursor-pointer border-b-2 text-sm font-medium transition-colors ${
                  isActive
                    ? 'border-red-600 text-slate-950'
                    : 'border-transparent text-slate-600 hover:text-slate-950'
                }`}
              >
                {label}
              </button>
            );
          })}
        </div>

        {activeTab === 'general' && (
          <div className="space-y-6">
            <form
              onSubmit={handleSubmit}
              className="overflow-hidden rounded-xl border border-slate-200 bg-white"
            >
              <div className="space-y-5 p-6">
                <div>
                  <label
                    htmlFor="workspace-name"
                    className="mb-1.5 block text-sm font-medium text-slate-900"
                  >
                    Workspace name
                  </label>
                  <input
                    id="workspace-name"
                    type="text"
                    value={form.name}
                    onChange={handleNameChange}
                    maxLength={WORKSPACE_NAME_MAX_LENGTH}
                    disabled={isUpdating}
                    className={`h-10.5 ${fieldClassName}`}
                  />
                </div>

                <div>
                  <label
                    htmlFor="workspace-description"
                    className="mb-1.5 block text-sm font-medium text-slate-900"
                  >
                    Description
                  </label>
                  <textarea
                    id="workspace-description"
                    rows={3}
                    value={form.description}
                    onChange={handleDescriptionChange}
                    placeholder="Briefly describe this workspace"
                    maxLength={WORKSPACE_DESCRIPTION_MAX_LENGTH}
                    disabled={isUpdating}
                    className={`resize-none py-2.5 ${fieldClassName}`}
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-4 border-t border-slate-200 bg-slate-50 px-6 py-3.5">
                <span
                  role="status"
                  className="flex items-center gap-1.5 text-sm font-medium text-emerald-700"
                >
                  {isSaved && (
                    <>
                      <Check size={15} />
                      Changes saved
                    </>
                  )}
                </span>

                <button
                  type="submit"
                  disabled={isUpdating || !isFormValid || !hasChanges}
                  className="h-10 rounded-lg bg-slate-900 px-4.5 text-sm font-medium text-white transition-colors hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {isUpdating ? 'Saving...' : 'Save changes'}
                </button>
              </div>
            </form>

            <section className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-red-200 bg-white px-6 py-5.5">
              <div className="min-w-0 flex-1 basis-80">
                <h2 className="text-[15px] font-semibold text-slate-950">
                  Delete workspace
                </h2>
                <p className="mt-1 text-sm leading-relaxed text-slate-600">
                  {workspace.isPersonal
                    ? 'Your personal workspace is the main one for your account and cannot be deleted.'
                    : 'Removes every project and its analyzed data. This cannot be undone.'}
                </p>
              </div>

              {!workspace.isPersonal && (
                <button
                  type="button"
                  disabled={!canDeleteWorkspace || isDeleting}
                  onClick={handleOpenDeleteModal}
                  className="h-10 rounded-lg border border-red-300 bg-white px-4 text-sm font-medium text-red-700 transition-colors hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  Delete workspace
                </button>
              )}
            </section>
          </div>
        )}

        {activeTab === 'usage' && (
          <div className="space-y-6">
            <section className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white p-6">
              <div className="min-w-0 flex-1 basis-80">
                <h2 className="text-xl font-semibold tracking-tight text-slate-950">
                  {PLAN_LABELS[workspace.plan]}
                </h2>
                <p className="mt-1 text-sm leading-relaxed text-slate-600">
                  Up to {formatCompactNumber(usage.projects.limit)} projects and{' '}
                  {formatCompactNumber(usage.data.limit)} tweets. Billing is
                  managed in{' '}
                  <Link
                    to="/settings/account"
                    className="font-medium text-red-700 underline underline-offset-2 hover:text-red-900"
                  >
                    account settings
                  </Link>
                  .
                </p>
              </div>

              <Link
                to="/pricing"
                className="inline-flex h-10 items-center rounded-lg border border-slate-300 bg-white px-4 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50"
              >
                Compare plans
              </Link>
            </section>

            <section className="space-y-7 rounded-xl border border-slate-200 bg-white p-6">
              {usageMeters.map(
                ({ label, usage: meter, unit, barClassName }) => (
                  <div key={label}>
                    <div className="flex items-baseline justify-between gap-4 text-sm">
                      <h2 className="text-[15px] font-semibold text-slate-950">
                        {label}
                      </h2>
                      <span className="font-semibold tabular-nums text-slate-900">
                        {formatCompactNumber(meter.used)}{' '}
                        <span className="font-normal text-slate-500">
                          / {formatCompactNumber(meter.limit)} {unit}
                        </span>
                      </span>
                    </div>

                    <div className="mt-3 h-2 overflow-hidden rounded-full bg-slate-100">
                      <div
                        className={`h-full rounded-full transition-[width] ${barClassName}`}
                        style={{ width: `${getPercentage(meter)}%` }}
                      />
                    </div>

                    <p className="mt-2.5 text-[13px] text-slate-600">
                      {formatCompactNumber(
                        Math.max(meter.limit - meter.used, 0),
                      )}{' '}
                      {unit} left
                    </p>
                  </div>
                ),
              )}
            </section>
          </div>
        )}
      </div>

      {isDeleteModalOpen && canDeleteWorkspace && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white shadow-xl">
            <div className="border-b border-slate-100 p-5">
              <div className="mb-4 flex size-10 items-center justify-center rounded-full bg-red-50 text-red-600">
                <AlertTriangle size={20} />
              </div>

              <h2 className="text-lg font-semibold text-slate-900">
                Delete workspace
              </h2>

              <p className="mt-2 text-sm leading-relaxed text-slate-500">
                This will permanently delete{' '}
                <strong className="text-slate-700">{workspace.name}</strong>,
                all of its projects, and its analyzed data.
              </p>
            </div>

            <div className="p-5">
              <label
                htmlFor="delete-confirmation"
                className="mb-2 block text-sm font-medium text-slate-700"
              >
                Type <strong>{workspace.name}</strong> to confirm
              </label>

              <input
                id="delete-confirmation"
                type="text"
                value={deleteConfirmation}
                onChange={(event) => setDeleteConfirmation(event.target.value)}
                disabled={isDeleting}
                className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 outline-none transition focus:border-red-500 focus:ring-2 focus:ring-red-500/20"
                autoFocus
              />
            </div>

            <div className="flex justify-end gap-2.5 border-t border-slate-100 p-5">
              <button
                type="button"
                disabled={isDeleting}
                onClick={handleCloseDeleteModal}
                className="rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
              >
                Cancel
              </button>

              <button
                type="button"
                disabled={isDeleting || !isDeleteConfirmationValid}
                onClick={handleDeleteWorkspace}
                className="rounded-lg bg-red-600 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-40"
              >
                Delete Workspace
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};

const WorkspaceSettingsPage = () => {
  const { workspaceId } = useParams<WorkspaceRouteParams>();

  const workspaces = useWorkspaceStore((state) => state.workspaces);

  const isInitialized = useWorkspaceStore((state) => state.isInitialized);

  const isLoading = useWorkspaceStore((state) => state.isLoading);

  const workspace = useMemo(
    () => workspaces.find((item) => item.id === workspaceId),
    [workspaceId, workspaces],
  );

  if (!workspaceId) {
    return <Navigate to="/workspaces" replace />;
  }

  if (!isInitialized || isLoading) {
    return null;
  }

  if (!workspace) {
    return <Navigate to="/workspaces" replace />;
  }

  return <WorkspaceSettingsContent key={workspace.id} workspace={workspace} />;
};

export default WorkspaceSettingsPage;
