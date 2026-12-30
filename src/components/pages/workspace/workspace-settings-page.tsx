import {
  AlertTriangle,
  Check,
  ChevronDown,
  ChevronUp,
  Minus,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import {
  type ChangeEvent,
  type FormEvent,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  Navigate,
  useNavigate,
  useParams,
  useSearchParams,
} from 'react-router';
import { toast } from 'sonner';

import {
  type BillingCycle,
  PLAN_COMPARISON_ROWS,
  WORKSPACE_PLANS,
} from '@/config/plans';

import { getProjectsByWorkspaceId } from '@/data/mocks/projects';
import { useWorkspaceStore } from '@/stores/workspace-store';
import {
  WorkspacePlan,
  WorkspaceRole,
  type WorkspaceUsage,
} from '@/types/workspace';

type SettingsTab = 'general' | 'usage';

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

const WORKSPACE_NAME_MIN_LENGTH = 2;
const WORKSPACE_NAME_MAX_LENGTH = 80;
const WORKSPACE_DESCRIPTION_MAX_LENGTH = 300;

const workspaceProjectLimits: Record<WorkspacePlan, number> = {
  [WorkspacePlan.FREE]: 2,
  [WorkspacePlan.PRO]: 5,
  [WorkspacePlan.ENTERPRISE]: 25,
};

const workspaceUsageFallback: Record<WorkspacePlan, WorkspaceUsage> = {
  [WorkspacePlan.FREE]: {
    used: 0,
    limit: 10_000,
  },
  [WorkspacePlan.PRO]: {
    used: 0,
    limit: 50_000,
  },
  [WorkspacePlan.ENTERPRISE]: {
    used: 0,
    limit: 250_000,
  },
};

const workspaceManagerRoles: WorkspaceRole[] = [
  WorkspaceRole.OWNER,
  WorkspaceRole.ADMIN,
];

const formatCompactNumber = (value: number): string => {
  return new Intl.NumberFormat('en-US', {
    notation: 'compact',
    maximumFractionDigits: 1,
  }).format(value);
};

const normalizeWorkspaceUsage = (
  usage: WorkspaceUsage | undefined,
  plan: WorkspacePlan,
): WorkspaceUsage => {
  const fallback = workspaceUsageFallback[plan];

  if (!usage) {
    return fallback;
  }

  const used = Number.isFinite(usage.used)
    ? Math.max(usage.used, 0)
    : fallback.used;

  const limit = Number.isFinite(usage.limit)
    ? Math.max(usage.limit, 0)
    : fallback.limit;

  return {
    used,
    limit,
  };
};

const WorkspaceSettingsContent = ({
  workspace,
}: WorkspaceSettingsContentProps) => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const savedStatusTimerRef = useRef<number | null>(null);

  const [billingCycle, setBillingCycle] = useState<BillingCycle>('monthly');
  const [showComparison, setShowComparison] = useState<boolean>(false);

  const activeTab: SettingsTab =
    searchParams.get('tab') === 'usage' ? 'usage' : 'general';

  const [isSaved, setIsSaved] = useState<boolean>(false);

  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState<boolean>(false);

  const [deleteConfirmation, setDeleteConfirmation] = useState<string>('');

  const [form, setForm] = useState<WorkspaceFormState>(() => ({
    name: workspace.name,
    description: workspace.description ?? '',
  }));

  const workspaces = useWorkspaceStore((state) => state.workspaces);

  const isUpdating = useWorkspaceStore((state) => state.isUpdating);

  const isDeleting = useWorkspaceStore((state) => state.isDeleting);

  const updateWorkspace = useWorkspaceStore((state) => state.updateWorkspace);
  const replaceWorkspace = useWorkspaceStore((state) => state.replaceWorkspace);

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

  const projects = getProjectsByWorkspaceId(workspace.id);

  const projectsLimit = workspaceProjectLimits[workspace.plan];

  const workspaceUsage = normalizeWorkspaceUsage(
    workspace.usage,
    workspace.plan,
  );

  const projectsUsed = projects.length;

  const projectPercentage =
    projectsLimit > 0
      ? Math.min(Math.max((projectsUsed / projectsLimit) * 100, 0), 100)
      : 0;

  const dataPercentage =
    workspaceUsage.limit > 0
      ? Math.min(
          Math.max((workspaceUsage.used / workspaceUsage.limit) * 100, 0),
          100,
        )
      : 0;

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
      <div className="mx-auto w-full max-w-6xl px-6 py-8 lg:px-8">
        <div className="flex flex-col gap-8 lg:flex-row lg:gap-12">
          {/* Settings Navigation */}
          <aside className="w-full shrink-0 lg:w-52">
            <div className="lg:sticky lg:top-8">
              <div className="mb-5">
                <h1 className="text-sm font-semibold text-slate-900">
                  Workspace Settings
                </h1>

                <p className="mt-1 text-xs leading-relaxed text-slate-500">
                  Manage workspace preferences and usage.
                </p>
              </div>

              <nav className="flex gap-1 overflow-x-auto border-b border-slate-200 pb-3 lg:flex-col lg:border-b-0 lg:pb-0">
                <button
                  type="button"
                  onClick={() => setActiveTab('general')}
                  className={`shrink-0 rounded-md px-3 py-2 text-left text-sm font-medium transition lg:w-full ${
                    activeTab === 'general'
                      ? 'bg-slate-100 text-slate-950'
                      : 'text-slate-500 hover:bg-slate-50 hover:text-slate-900'
                  }`}
                >
                  General
                </button>

                <button
                  type="button"
                  onClick={() => setActiveTab('usage')}
                  className={`shrink-0 rounded-md px-3 py-2 text-left text-sm font-medium transition lg:w-full ${
                    activeTab === 'usage'
                      ? 'bg-slate-100 text-slate-950'
                      : 'text-slate-500 hover:bg-slate-50 hover:text-slate-900'
                  }`}
                >
                  Plan & Usage
                </button>
              </nav>
            </div>
          </aside>

          {/* Settings Content */}
          <div className="min-w-0 flex-1 lg:border-l lg:border-slate-200 lg:pl-12">
            {activeTab === 'general' && (
              <section className="max-w-3xl">
                <header className="mb-9">
                  <h2 className="text-xl font-semibold tracking-tight text-slate-950">
                    General Settings
                  </h2>

                  <p className="mt-1.5 text-sm leading-relaxed text-slate-500">
                    Manage the name, description, and lifecycle of this
                    workspace.
                  </p>
                </header>

                <form onSubmit={handleSubmit}>
                  <div className="space-y-7">
                    <div>
                      <label
                        htmlFor="workspace-name"
                        className="mb-2 block text-sm font-medium text-slate-700"
                      >
                        Workspace Name
                      </label>

                      <input
                        id="workspace-name"
                        type="text"
                        value={form.name}
                        onChange={handleNameChange}
                        placeholder="Workspace name"
                        maxLength={WORKSPACE_NAME_MAX_LENGTH}
                        disabled={isUpdating}
                        className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-red-500 focus:ring-2 focus:ring-red-500/15"
                      />

                      <p className="mt-1.5 text-xs leading-relaxed text-slate-500">
                        This name appears in the workspace switcher and project
                        navigation.
                      </p>
                    </div>

                    <div>
                      <label
                        htmlFor="workspace-description"
                        className="mb-2 block text-sm font-medium text-slate-700"
                      >
                        Description
                      </label>

                      <textarea
                        id="workspace-description"
                        rows={4}
                        value={form.description}
                        onChange={handleDescriptionChange}
                        placeholder="Briefly describe this workspace"
                        maxLength={WORKSPACE_DESCRIPTION_MAX_LENGTH}
                        disabled={isUpdating}
                        className="w-full resize-none rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-red-500 focus:ring-2 focus:ring-red-500/15"
                      />
                    </div>
                  </div>

                  <div className="mt-8 flex items-center justify-between border-t border-slate-200 pt-5">
                    <div className="min-h-5">
                      {isSaved && (
                        <span className="flex items-center gap-1.5 text-sm font-medium text-emerald-600">
                          <Check size={15} />
                          Changes saved
                        </span>
                      )}
                    </div>

                    <button
                      type="submit"
                      disabled={isUpdating || !isFormValid || !hasChanges}
                      className="rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      Save Changes
                    </button>
                  </div>
                </form>

                {/* Danger Zone */}
                <section className="mt-14 border-t border-slate-200 pt-9">
                  <div className="mb-5">
                    <h2 className="text-base font-semibold text-slate-950">
                      Danger Zone
                    </h2>

                    <p className="mt-1 text-sm text-slate-500">
                      Destructive actions related to this workspace.
                    </p>
                  </div>

                  <div className="rounded-xl border border-red-200 bg-red-50/40 p-5">
                    <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-center">
                      <div className="min-w-0">
                        <h3 className="text-sm font-semibold text-slate-900">
                          Delete Workspace
                        </h3>

                        {workspace.isPersonal ? (
                          <p className="mt-1 max-w-xl text-sm leading-relaxed text-slate-600">
                            Personal Workspace is the primary workspace for your
                            account and cannot be deleted.
                          </p>
                        ) : (
                          <p className="mt-1 max-w-xl text-sm leading-relaxed text-slate-600">
                            Permanently delete this workspace, its projects, and
                            all analyzed data. This action cannot be undone.
                          </p>
                        )}
                      </div>

                      <button
                        type="button"
                        disabled={!canDeleteWorkspace || isDeleting}
                        onClick={handleOpenDeleteModal}
                        className="inline-flex shrink-0 items-center justify-center gap-2 rounded-lg border border-red-200 bg-white px-4 py-2.5 text-sm font-medium text-red-600 transition hover:bg-red-50 disabled:cursor-not-allowed disabled:border-slate-200 disabled:text-slate-400 disabled:hover:bg-white"
                      >
                        <Trash2 size={15} />
                        Delete Workspace
                      </button>
                    </div>
                  </div>
                </section>
              </section>
            )}

            {activeTab === 'usage' && (
              <section className="max-w-5xl space-y-10">
                <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
                  <div>
                    <h2 className="text-xl font-semibold tracking-tight text-slate-950">
                      Plan & Usage
                    </h2>

                    <p className="mt-1.5 text-sm leading-relaxed text-slate-500">
                      Monitor workspace resource usage and upgrade your plan
                      directly without leaving this workspace.
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 self-start">
                    <span className="inline-flex items-center gap-2 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700">
                      Current Plan: {workspace.plan}
                    </span>

                    {workspace.plan !== WorkspacePlan.FREE && (
                      <button
                        type="button"
                        onClick={() => {
                          replaceWorkspace({
                            ...workspace,
                            plan: WorkspacePlan.FREE,
                            usage: {
                              used: workspace.usage?.used ?? 0,
                              limit:
                                workspaceUsageFallback[WorkspacePlan.FREE]
                                  .limit,
                            },
                          });
                          toast.success('Plan di-reset ke Starter (FREE).');
                        }}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-600 transition hover:bg-slate-50 hover:text-slate-900"
                      >
                        <RotateCcw size={12} />
                        <span>Reset Plan</span>
                      </button>
                    )}
                  </div>
                </header>

                {/* Current Usage (Miller's Law: 2 focused metrics at the top) */}
                <section className="rounded-xl border border-slate-200 bg-white p-6">
                  <div className="mb-5">
                    <h3 className="text-sm font-semibold text-slate-950">
                      Current Workspace Usage
                    </h3>
                    <p className="mt-0.5 text-xs text-slate-500">
                      Resource limits automatically scale when you upgrade.
                    </p>
                  </div>

                  <div className="grid gap-6 sm:grid-cols-2">
                    <div>
                      <div className="mb-2 flex items-end justify-between gap-4">
                        <div>
                          <h4 className="text-sm font-medium text-slate-800">
                            Active Projects
                          </h4>
                          <p className="text-xs text-slate-500">
                            Projects in this workspace
                          </p>
                        </div>
                        <span className="shrink-0 text-sm font-semibold text-slate-800">
                          {projectsUsed}{' '}
                          <span className="font-normal text-slate-400">
                            / {projectsLimit}
                          </span>
                        </span>
                      </div>
                      <div className="h-2 overflow-hidden rounded-full bg-slate-100">
                        <div
                          className="h-full rounded-full bg-slate-800 transition-all"
                          style={{ width: `${projectPercentage}%` }}
                        />
                      </div>
                    </div>

                    <div>
                      <div className="mb-2 flex items-end justify-between gap-4">
                        <div>
                          <h4 className="text-sm font-medium text-slate-800">
                            Data Extracted
                          </h4>
                          <p className="text-xs text-slate-500">
                            Posts processed this cycle
                          </p>
                        </div>
                        <span className="shrink-0 text-sm font-semibold text-slate-800">
                          {formatCompactNumber(workspaceUsage.used)}{' '}
                          <span className="font-normal text-slate-400">
                            / {formatCompactNumber(workspaceUsage.limit)}
                          </span>
                        </span>
                      </div>
                      <div className="h-2 overflow-hidden rounded-full bg-slate-100">
                        <div
                          className="h-full rounded-full bg-red-500 transition-all"
                          style={{ width: `${dataPercentage}%` }}
                        />
                      </div>
                    </div>
                  </div>
                </section>

                {/* In-place Plan Cards (Jakob's Law + Hick's Law + Von Restorff + Fitts's Law) */}
                <section className="space-y-5">
                  <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                    <div>
                      <h3 className="text-base font-semibold text-slate-950">
                        Available Plans
                      </h3>
                      <p className="mt-0.5 text-xs text-slate-500">
                        Choose a plan to configure payment on the checkout page.
                      </p>
                    </div>

                    <div className="inline-flex self-start rounded-xl border border-slate-200 bg-slate-50 p-1">
                      <button
                        type="button"
                        onClick={() => setBillingCycle('monthly')}
                        className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                          billingCycle === 'monthly'
                            ? 'bg-white text-slate-950 shadow-sm'
                            : 'text-slate-500 hover:text-slate-900'
                        }`}
                      >
                        Monthly
                      </button>
                      <button
                        type="button"
                        onClick={() => setBillingCycle('annual')}
                        className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                          billingCycle === 'annual'
                            ? 'bg-white text-slate-950 shadow-sm'
                            : 'text-slate-500 hover:text-slate-900'
                        }`}
                      >
                        Annual{' '}
                        <span className="ml-1 text-emerald-600">-20%</span>
                      </button>
                    </div>
                  </div>

                  <div className="grid gap-5 md:grid-cols-3">
                    {WORKSPACE_PLANS.map((plan) => {
                      const isCurrent = workspace.plan === plan.id;
                      const price =
                        billingCycle === 'annual'
                          ? plan.annualUsd
                          : plan.monthlyUsd;
                      const isHighlight =
                        Boolean(plan.highlighted) && !isCurrent;

                      return (
                        <div
                          key={plan.id}
                          className={`relative flex flex-col justify-between rounded-2xl border bg-white p-5 transition ${
                            isHighlight
                              ? 'border-2 border-red-600 shadow-sm'
                              : isCurrent
                                ? 'border-slate-300 bg-slate-50/40'
                                : 'border-slate-200'
                          }`}
                        >
                          {plan.badge && (
                            <span className="absolute -top-2.5 right-4 rounded-full bg-red-600 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-white">
                              {plan.badge}
                            </span>
                          )}

                          <div>
                            <div className="flex items-center justify-between gap-2">
                              <h4 className="text-base font-semibold text-slate-950">
                                {plan.name}
                              </h4>
                              {isCurrent && (
                                <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-semibold uppercase text-emerald-700">
                                  Current
                                </span>
                              )}
                            </div>

                            <p className="mt-1 text-xs text-slate-500">
                              {plan.tagline}
                            </p>

                            <div className="mt-4 flex items-baseline gap-1">
                              <span className="text-3xl font-bold tracking-tight text-slate-950">
                                ${price}
                              </span>
                              <span className="text-xs text-slate-500">
                                USD / mo
                              </span>
                            </div>

                            <ul className="mt-4 space-y-2 text-xs text-slate-600">
                              {plan.features.map((feature) => (
                                <li
                                  key={feature}
                                  className="flex items-start gap-2"
                                >
                                  <Check
                                    size={14}
                                    className={`mt-0.5 shrink-0 ${
                                      isHighlight
                                        ? 'text-red-600'
                                        : 'text-emerald-600'
                                    }`}
                                  />
                                  <span>{feature}</span>
                                </li>
                              ))}
                            </ul>
                          </div>

                          <div className="mt-6">
                            {isCurrent ? (
                              <button
                                type="button"
                                disabled
                                className="w-full cursor-not-allowed rounded-xl border border-slate-200 bg-slate-100 py-2.5 text-xs font-semibold text-slate-500"
                              >
                                Current Plan
                              </button>
                            ) : plan.id === WorkspacePlan.FREE ? (
                              <button
                                type="button"
                                disabled
                                className="w-full cursor-not-allowed rounded-xl border border-slate-200 bg-white py-2.5 text-xs font-semibold text-slate-400"
                              >
                                Included Base Tier
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() =>
                                  navigate(
                                    `/workspaces/${workspace.id}/checkout?plan=${plan.id}&cycle=${billingCycle}`,
                                  )
                                }
                                className={`w-full rounded-xl py-2.5 text-xs font-semibold transition ${
                                  isHighlight
                                    ? 'bg-red-600 text-white hover:bg-red-700'
                                    : 'border border-slate-300 bg-white text-slate-800 hover:bg-slate-50'
                                }`}
                              >
                                Upgrade to {plan.name} →
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Progressive Disclosure: In-place Feature Comparison */}
                  <div className="pt-1">
                    <button
                      type="button"
                      onClick={() => setShowComparison((prev) => !prev)}
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 transition hover:text-slate-950"
                    >
                      {showComparison ? (
                        <ChevronUp size={15} />
                      ) : (
                        <ChevronDown size={15} />
                      )}
                      <span>
                        {showComparison
                          ? 'Hide feature comparison'
                          : 'Compare all plan features'}
                      </span>
                    </button>

                    {showComparison && (
                      <div className="mt-4 overflow-x-auto rounded-xl border border-slate-200 bg-white">
                        <table className="w-full text-left text-xs">
                          <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
                            <tr>
                              <th className="px-4 py-3 font-semibold">
                                Feature
                              </th>
                              <th className="px-4 py-3 font-semibold">
                                Starter
                              </th>
                              <th className="px-4 py-3 font-semibold text-red-600">
                                Pro
                              </th>
                              <th className="px-4 py-3 font-semibold">
                                Enterprise
                              </th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100">
                            {PLAN_COMPARISON_ROWS.map((row) => (
                              <tr key={row.feature}>
                                <td className="px-4 py-2.5 font-medium text-slate-700">
                                  {row.feature}
                                </td>
                                {[row.free, row.pro, row.enterprise].map(
                                  (val, i) => (
                                    <td
                                      key={i}
                                      className="px-4 py-2.5 text-slate-600"
                                    >
                                      {typeof val === 'string' ? (
                                        val
                                      ) : val ? (
                                        <Check
                                          size={14}
                                          className="text-emerald-600"
                                        />
                                      ) : (
                                        <Minus
                                          size={14}
                                          className="text-slate-300"
                                        />
                                      )}
                                    </td>
                                  ),
                                )}
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                </section>
              </section>
            )}
          </div>
        </div>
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
