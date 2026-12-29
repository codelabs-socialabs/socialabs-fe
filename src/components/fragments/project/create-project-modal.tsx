import { X } from 'lucide-react';
import { type ChangeEvent, type FormEvent, useState } from 'react';
import { useNavigate } from 'react-router';
import { toast } from 'sonner';

import { useProjectStore } from '@/stores/project-store';
import {
  ProjectCategory,
  ProjectLanguage,
  type CreateProjectInput,
  type NewProjectForm,
} from '@/types/project';

interface CreateProjectModalProps {
  isOpen: boolean;
  workspaceId: string;
  onClose: () => void;
}

interface CreateProjectModalContentProps {
  workspaceId: string;
  onClose: () => void;
}

const initialForm: NewProjectForm = {
  name: '',
  description: '',

  category: ProjectCategory.MARKETING,
  language: ProjectLanguage.ID,

  keyword: '',
  startDate: '',
  endDate: '',
};

const labelClassName = 'mb-1.5 block text-sm font-medium text-slate-900';
const fieldClassName =
  'h-10.5 w-full rounded-lg border border-slate-300 bg-white px-2 text-sm text-slate-900 outline-none transition placeholder:text-slate-500 focus:border-red-500 focus:ring-2 focus:ring-red-500/20 disabled:opacity-60';
const requiredMark = (
  <span aria-hidden="true" className="ml-0.5 text-red-600">
    *
  </span>
);
const CreateProjectModalContent = ({
  workspaceId,
  onClose,
}: CreateProjectModalContentProps) => {
  const navigate = useNavigate();

  const [form, setForm] = useState<NewProjectForm>(initialForm);

  const createProject = useProjectStore((state) => state.createProject);

  const creatingWorkspaceIds = useProjectStore(
    (state) => state.creatingWorkspaceIds,
  );

  const isCreating = creatingWorkspaceIds.includes(workspaceId);

  const handleInputChange = (
    event: ChangeEvent<
      HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement
    >,
  ): void => {
    const { name, value } = event.target;

    setForm((current) => ({
      ...current,
      [name]: value,
    }));
  };

  const handleCategoryChange = (
    event: ChangeEvent<HTMLSelectElement>,
  ): void => {
    setForm((current) => ({
      ...current,
      category: event.target.value as ProjectCategory,
    }));
  };

  const handleLanguageChange = (
    event: ChangeEvent<HTMLSelectElement>,
  ): void => {
    setForm((current) => ({
      ...current,
      language: event.target.value as ProjectLanguage,
    }));
  };

  const handleClose = (): void => {
    if (isCreating) {
      return;
    }

    onClose();
  };

  const normalizedName = form.name.trim();

  const normalizedDescription = form.description.trim();

  const normalizedKeyword = form.keyword.trim();

  const startDateTimestamp =
    form.startDate.length > 0 ? new Date(form.startDate).getTime() : Number.NaN;

  const endDateTimestamp =
    form.endDate.length > 0 ? new Date(form.endDate).getTime() : Number.NaN;

  const isDateRangeValid =
    Number.isFinite(startDateTimestamp) &&
    Number.isFinite(endDateTimestamp) &&
    endDateTimestamp >= startDateTimestamp;

  const isFormValid =
    normalizedName.length >= 1 &&
    normalizedKeyword.length >= 1 &&
    isDateRangeValid;

  const handleSubmit = async (
    event: FormEvent<HTMLFormElement>,
  ): Promise<void> => {
    event.preventDefault();

    if (!isFormValid || isCreating) {
      return;
    }

    const payload: CreateProjectInput = {
      name: normalizedName,

      category: form.category,

      keyword: normalizedKeyword,

      startDate: form.startDate,
      endDate: form.endDate,

      language: form.language,

      ...(normalizedDescription
        ? {
            description: normalizedDescription,
          }
        : {}),
    };

    try {
      const createdProject = await createProject(workspaceId, payload);

      if (!createdProject) {
        return;
      }

      onClose();

      toast.success('Project created successfully.');

      navigate(
        `/workspaces/${workspaceId}/projects/${createdProject.id}/processing`,
      );
    } catch (error) {
      toast.error('Project could not be created.', {
        description:
          error instanceof Error ? error.message : 'Please try again.',
      });
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/45 p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="create-project-title"
        className="flex max-h-[90vh] w-full max-w-[640px] flex-col overflow-hidden rounded-2xl bg-white shadow-xl"
      >
        <div className="flex shrink-0 items-start justify-between px-7 pt-6">
          <div>
            <h2
              id="create-project-title"
              className="text-xl font-semibold tracking-tight text-slate-950"
            >
              New project
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              Choose a topic and period. We collect the tweets for you.
            </p>
          </div>

          <button
            type="button"
            onClick={handleClose}
            disabled={isCreating}
            aria-label="Close"
            className="-mr-2 -mt-1 rounded-lg p-2 text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900"
          >
            <X size={18} />
          </button>
        </div>

        <form
          id="create-project-form"
          onSubmit={handleSubmit}
          className="min-h-0 flex-1 space-y-5 overflow-y-auto px-7 py-6"
        >
          <div>
            <label htmlFor="name" className={labelClassName}>
              Project name {requiredMark}
            </label>
            <input
              id="name"
              name="name"
              type="text"
              required
              value={form.name}
              onChange={handleInputChange}
              disabled={isCreating}
              placeholder="Public Sentiment Analysis"
              className={fieldClassName}
            />
          </div>

          <div>
            <label htmlFor="keyword" className={labelClassName}>
              Search topic {requiredMark}
            </label>
            <input
              id="keyword"
              name="keyword"
              type="text"
              required
              value={form.keyword}
              onChange={handleInputChange}
              disabled={isCreating}
              placeholder="Artificial intelligence Indonesia"
              className={fieldClassName}
            />
            <p className="mt-1.5 text-[13px] text-slate-500">
              Tweets that mention this topic will be collected.
            </p>
          </div>

          <div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="startDate" className={labelClassName}>
                  Start date {requiredMark}
                </label>
                <input
                  id="startDate"
                  name="startDate"
                  type="date"
                  required
                  value={form.startDate}
                  onChange={handleInputChange}
                  disabled={isCreating}
                  className={fieldClassName}
                />
              </div>

              <div>
                <label htmlFor="endDate" className={labelClassName}>
                  End date {requiredMark}
                </label>
                <input
                  id="endDate"
                  name="endDate"
                  type="date"
                  required
                  min={form.startDate || undefined}
                  value={form.endDate}
                  onChange={handleInputChange}
                  disabled={isCreating}
                  className={fieldClassName}
                />
              </div>
            </div>

            {form.startDate && form.endDate && !isDateRangeValid && (
              <p role="alert" className="mt-1.5 text-[13px] text-red-700">
                End date must be the same as or after the start date.
              </p>
            )}
          </div>

          <div className="grid grid-cols-1 gap-4 border-t border-slate-100 pt-5 sm:grid-cols-2">
            <div>
              <label htmlFor="category" className={labelClassName}>
                Category
              </label>
              <select
                id="category"
                name="category"
                value={form.category}
                onChange={handleCategoryChange}
                disabled={isCreating}
                className={fieldClassName}
              >
                <option value={ProjectCategory.MARKETING}>Marketing</option>
                <option value={ProjectCategory.EDUCATION}>Education</option>
                <option value={ProjectCategory.HEALTH}>Health</option>
                <option value={ProjectCategory.OTHER}>Other</option>
              </select>
            </div>

            <div>
              <label htmlFor="language" className={labelClassName}>
                Language
              </label>
              <select
                id="language"
                name="language"
                value={form.language}
                onChange={handleLanguageChange}
                disabled={isCreating}
                className={fieldClassName}
              >
                <option value={ProjectLanguage.ID}>Indonesian</option>
                <option value={ProjectLanguage.EN}>English</option>
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="description" className={labelClassName}>
              Description{' '}
              <span className="font-normal text-slate-500">(optional)</span>
            </label>
            <textarea
              id="description"
              name="description"
              rows={3}
              value={form.description}
              onChange={handleInputChange}
              disabled={isCreating}
              placeholder="What do you want to find out?"
              className={`${fieldClassName} h-auto resize-none py-2.5`}
            />
          </div>
        </form>

        <div className="flex shrink-0 justify-end gap-2.5 border-t border-slate-200 bg-slate-50 px-7 py-4">
          <button
            type="button"
            onClick={handleClose}
            disabled={isCreating}
            className="h-10 rounded-lg border border-slate-300 bg-white px-4 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50"
          >
            Cancel
          </button>

          <button
            type="submit"
            form="create-project-form"
            disabled={!isFormValid || isCreating}
            className="h-10 rounded-lg bg-red-600 px-4.5 text-sm font-medium text-white transition-colors hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {isCreating ? 'Starting...' : 'Start analysis'}
          </button>
        </div>
      </div>
    </div>
  );
};

const CreateProjectModal = ({
  isOpen,
  workspaceId,
  onClose,
}: CreateProjectModalProps) => {
  if (!isOpen) {
    return null;
  }

  return (
    <CreateProjectModalContent
      key={workspaceId}
      workspaceId={workspaceId}
      onClose={onClose}
    />
  );
};

export default CreateProjectModal;
