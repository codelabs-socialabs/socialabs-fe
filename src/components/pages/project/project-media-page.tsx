import {
  ExternalLink,
  Image as ImageIcon,
  Layers,
  LoaderCircle,
  Play,
  RefreshCw,
  Search,
  ShieldAlert,
  Sparkles,
  X,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { useParams } from 'react-router';
import { toast } from 'sonner';

import { useMediaSearch } from '@/hooks/use-media-search';
import { useProjectMedia } from '@/hooks/use-project-media';
import { useVisualClusters } from '@/hooks/use-visual-clusters';
import { projectApi } from '@/lib/api/project-api';
import type {
  AssetDetail,
  MediaSearchItem,
  MultimodalMediaItem,
  MultimodalSimilarMode,
  MultimodalSimilarResult,
  VisualClusterDetail,
} from '@/types/project';

interface ProjectRouteParams {
  workspaceId: string;
  projectId: string;
  [key: string]: string | undefined;
}

type MediaTab = 'clusters' | 'explorer' | 'search' | 'similar';

const TABS: Array<{ id: MediaTab; label: string }> = [
  { id: 'clusters', label: 'Clusters' },
  { id: 'explorer', label: 'Explorer' },
  { id: 'search', label: 'Search' },
  { id: 'similar', label: 'Similar' },
];

const SIMILAR_MODES: Array<{ value: MultimodalSimilarMode; label: string }> = [
  { value: 'analysis', label: 'Analysis (text + OCR + caption)' },
  { value: 'multimodal', label: 'Fused z' },
  { value: 'text', label: 'Text only' },
  { value: 'image', label: 'Image (CLIP)' },
];

const STATUS_META: Record<string, { label: string; className: string }> = {
  encoded: {
    label: 'Encoded',
    className: 'border-emerald-200 bg-emerald-50 text-emerald-700',
  },
  duplicate: {
    label: 'Duplicate',
    className: 'border-sky-200 bg-sky-50 text-sky-700',
  },
  near_duplicate: {
    label: 'Near-dup',
    className: 'border-indigo-200 bg-indigo-50 text-indigo-700',
  },
  filtered: {
    label: 'Filtered',
    className: 'border-amber-200 bg-amber-50 text-amber-700',
  },
  failed: {
    label: 'Failed',
    className: 'border-red-200 bg-red-50 text-red-700',
  },
  skipped_video_thumb: {
    label: 'Video thumb skipped',
    className: 'border-slate-200 bg-slate-100 text-slate-600',
  },
  skipped_non_photo: {
    label: 'Non-photo skipped',
    className: 'border-slate-200 bg-slate-100 text-slate-600',
  },
  skipped_limit: {
    label: 'Over limit',
    className: 'border-slate-200 bg-slate-100 text-slate-600',
  },
  stored: {
    label: 'Stored (pending encode)',
    className: 'border-amber-200 bg-amber-50 text-amber-700',
  },
  pending: {
    label: 'Pending',
    className: 'border-slate-200 bg-slate-100 text-slate-600',
  },
};

const FILTER_OPTIONS: Array<{ value: string; label: string }> = [
  { value: '', label: 'All statuses' },
  { value: 'encoded', label: 'Encoded' },
  { value: 'duplicate', label: 'Duplicate' },
  { value: 'near_duplicate', label: 'Near-duplicate' },
  { value: 'filtered', label: 'Filtered' },
  { value: 'failed', label: 'Failed' },
  { value: 'skipped_video_thumb', label: 'Video thumb skipped' },
];

const USABLE_STATUSES = ['encoded', 'duplicate', 'near_duplicate'];

const SEARCH_FIELDS: Array<{
  value: 'all' | 'ocr' | 'caption' | 'visual';
  label: string;
}> = [
  { value: 'all', label: 'OCR + caption' },
  { value: 'ocr', label: 'OCR text' },
  { value: 'caption', label: 'VLM caption' },
  { value: 'visual', label: 'Visual text' },
];

function formatDate(value: string | null | undefined): string {
  if (!value) return '—';
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return String(value);
  return parsed.toLocaleDateString('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

const MetricCard = ({
  label,
  value,
  hint,
}: {
  label: string;
  value: string | number;
  hint?: string;
}) => (
  <div className="rounded-2xl border border-black/[0.07] bg-white p-4">
    <p className="text-xs font-medium uppercase tracking-wide text-slate-400">
      {label}
    </p>
    <p className="mt-1.5 text-2xl font-semibold tracking-tight text-slate-950">
      {value}
    </p>
    {hint && (
      <p className="mt-1 text-xs leading-relaxed text-slate-500">{hint}</p>
    )}
  </div>
);

const statusCount = (counts: Record<string, number> | undefined, key: string) =>
  counts?.[key] ?? 0;

const ProjectMediaPage = () => {
  const { workspaceId, projectId } = useParams<ProjectRouteParams>();
  const wid = workspaceId ?? '';
  const pid = projectId ?? '';

  const [tab, setTab] = useState<MediaTab>('clusters');
  const [statusFilter, setStatusFilter] = useState('');
  const { status, media, isLoading, error, refetch } = useProjectMedia(
    wid,
    pid,
    { limit: 60, status: statusFilter || undefined },
  );
  const {
    clusters,
    isLoading: clustersLoading,
    refetch: refetchClusters,
  } = useVisualClusters(wid, pid, 30, Boolean(status));
  const {
    results: searchResults,
    isSearching,
    error: searchError,
    search,
    clear: clearSearch,
  } = useMediaSearch(wid, pid);

  const [isTriggering, setIsTriggering] = useState(false);
  const [isCaptioning, setIsCaptioning] = useState(false);
  const [pollUntil, setPollUntil] = useState(0);

  const [similar, setSimilar] = useState<MultimodalSimilarResult | null>(null);
  const [similarLoading, setSimilarLoading] = useState(false);
  const [similarMode, setSimilarMode] =
    useState<MultimodalSimilarMode>('analysis');
  const [similarTweetId, setSimilarTweetId] = useState('');
  const [similarTopK, setSimilarTopK] = useState(5);

  const [selectedCluster, setSelectedCluster] =
    useState<VisualClusterDetail | null>(null);
  const [clusterLoadingId, setClusterLoadingId] = useState<string | null>(null);

  const [assetDetail, setAssetDetail] = useState<AssetDetail | null>(null);
  const [assetLoading, setAssetLoading] = useState(false);

  const [searchQuery, setSearchQuery] = useState('');
  const [searchField, setSearchField] = useState<
    'all' | 'ocr' | 'caption' | 'visual'
  >('all');

  const refetchAll = () => {
    void refetch();
    void refetchClusters();
  };

  useEffect(() => {
    if (!pollUntil) return;
    const timer = window.setInterval(() => {
      if (Date.now() >= pollUntil) {
        window.clearInterval(timer);
        setPollUntil(0);
      }
      void refetch();
      void refetchClusters();
    }, 5000);
    return () => window.clearInterval(timer);
  }, [pollUntil, refetch, refetchClusters]);

  const mediaUrl = (sha256: string | null | undefined): string | null => {
    if (!sha256 || !wid || !pid) return null;
    return projectApi.getMultimodalFileUrl(wid, pid, sha256);
  };

  const handleRun = async (force = false) => {
    if (!wid || !pid) return;
    setIsTriggering(true);
    try {
      await projectApi.processMultimodal(wid, pid, {
        force: force || undefined,
      });
      toast.success('Visual analysis queued.', {
        description:
          'Download, dedup, filter, CLIP, OCR, embedding_analysis, dan clustering berjalan di worker terpisah. Data refresh otomatis.',
      });
      setPollUntil(Date.now() + 10 * 60 * 1000);
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : 'Failed to start visual analysis.',
      );
    } finally {
      setIsTriggering(false);
    }
  };

  const handleEnrichCaptions = async () => {
    if (!wid || !pid) return;
    setIsCaptioning(true);
    try {
      await projectApi.processMultimodalCaptions(wid, pid, {});
      toast.success('VLM caption enrichment queued.', {
        description:
          'Gambar publik tweet dikirim ke penyedia VLM API. Caption baru otomatis memperbarui analysis_text & embedding_analysis.',
      });
      setPollUntil(Date.now() + 10 * 60 * 1000);
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : 'Failed to queue captions.',
      );
    } finally {
      setIsCaptioning(false);
    }
  };

  const handleFindSimilar = async (
    tweetId: string,
    mode: MultimodalSimilarMode = similarMode,
    topK = similarTopK,
  ) => {
    if (!wid || !pid || !tweetId.trim()) return;
    setSimilarLoading(true);
    setTab('similar');
    try {
      const response = await projectApi.getMultimodalSimilar(
        wid,
        pid,
        tweetId.trim(),
        topK,
        mode,
      );
      setSimilar(response.data);
    } catch (err) {
      toast.error(
        err instanceof Error
          ? err.message
          : 'Unable to compute similar tweets.',
      );
    } finally {
      setSimilarLoading(false);
    }
  };

  const openAsset = async (item: {
    sha256?: string | null;
    occurrence_id?: string;
  }) => {
    if (!wid || !pid || !item.sha256) return;
    setAssetLoading(true);
    setAssetDetail(null);
    try {
      const response = await projectApi.getMultimodalAsset(
        wid,
        pid,
        item.sha256,
      );
      setAssetDetail(response.data);
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : 'Unable to load asset detail.',
      );
    } finally {
      setAssetLoading(false);
    }
  };

  const openCluster = async (clusterId: string) => {
    if (!wid || !pid) return;
    setClusterLoadingId(clusterId);
    try {
      const response = await projectApi.getMultimodalClusterDetail(
        wid,
        pid,
        clusterId,
      );
      setSelectedCluster(response.data);
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : 'Unable to load cluster detail.',
      );
    } finally {
      setClusterLoadingId(null);
    }
  };

  const counts = status?.occurrences_by_status ?? {};
  const lastRun = status?.last_run ?? null;
  const ocrDone = statusCount(status?.ocr, 'done');
  const ocrPending = statusCount(status?.ocr, 'pending');
  const captionDone = statusCount(status?.caption, 'done');
  const captionPending = statusCount(status?.caption, 'pending');

  const renderMediaCard = (
    item: MultimodalMediaItem,
    options?: { snippet?: string; compact?: boolean },
  ) => {
    const meta = STATUS_META[item.status] ?? {
      label: item.status,
      className: 'border-slate-200 bg-slate-100 text-slate-600',
    };
    const imageUrl = mediaUrl(item.sha256);
    const isSkipped = item.status.startsWith('skipped_');
    const canShowImage =
      Boolean(imageUrl) && !isSkipped && item.status !== 'failed';
    const isUsable = USABLE_STATUSES.includes(item.status);
    return (
      <article
        key={`${item.occurrence_id}-${options?.snippet ? 's' : 'e'}`}
        className="overflow-hidden rounded-2xl border border-black/[0.07] bg-white"
      >
        <button
          type="button"
          onClick={() => void openAsset(item)}
          className="relative block aspect-[4/3] w-full bg-slate-100 text-left"
          title="Lihat detail aset"
        >
          {canShowImage ? (
            <img
              src={imageUrl ?? undefined}
              alt={item.alt_text ?? item.full_text}
              loading="lazy"
              className={`size-full object-cover ${
                item.status === 'filtered' ? 'opacity-60 grayscale' : ''
              }`}
            />
          ) : (
            <div className="flex size-full flex-col items-center justify-center gap-2 text-slate-400">
              <ImageIcon size={22} />
              <span className="px-4 text-center text-xs">
                {item.type === 'video'
                  ? 'Video / GIF thumbnail (skip)'
                  : 'Tidak ada preview'}
              </span>
            </div>
          )}
          <span
            className={`absolute left-2 top-2 rounded-full border px-2 py-0.5 text-[11px] font-medium ${meta.className}`}
          >
            {meta.label}
          </span>
          {item.ocr_status === 'done' && (
            <span className="absolute right-2 top-2 rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10px] font-medium text-emerald-700">
              OCR
            </span>
          )}
          {item.caption_status === 'done' && (
            <span className="absolute right-2 top-8 rounded-full border border-violet-200 bg-violet-50 px-2 py-0.5 text-[10px] font-medium text-violet-700">
              VLM
            </span>
          )}
        </button>
        <div className="space-y-2 p-3.5">
          {options?.snippet ? (
            <p className="rounded-lg bg-amber-50 px-2 py-1.5 text-xs text-amber-900">
              {options.snippet}
            </p>
          ) : null}
          <p className="line-clamp-2 text-sm text-slate-700">
            {item.full_text || '(tanpa teks)'}
          </p>
          {item.ocr_text ? (
            <p className="line-clamp-2 text-xs text-slate-600">
              <span className="font-semibold text-slate-500">OCR: </span>
              {item.ocr_text}
            </p>
          ) : null}
          {item.caption ? (
            <p className="line-clamp-2 text-xs text-slate-600">
              <span className="font-semibold text-slate-500">Caption: </span>
              {item.caption}
            </p>
          ) : null}
          {!options?.compact && (
            <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-500">
              {item.width && item.height ? (
                <span>
                  {item.width}×{item.height}
                </span>
              ) : null}
              {item.sha256 ? (
                <span className="font-mono">{item.sha256.slice(0, 10)}…</span>
              ) : null}
              {item.username ? <span>@{item.username}</span> : null}
              {item.cluster_id ? (
                <span className="rounded-full bg-slate-100 px-1.5 py-0.5 font-mono">
                  {item.cluster_id}
                </span>
              ) : null}
            </div>
          )}
          {item.filter_reasons.length > 0 && (
            <p className="text-[11px] text-amber-700">
              Filter: {item.filter_reasons.join(', ')}
            </p>
          )}
          {item.error && (
            <p className="line-clamp-2 text-[11px] text-red-600">
              {item.error}
            </p>
          )}
          <div className="flex items-center justify-between gap-2 pt-1">
            {item.tweet_url ? (
              <a
                href={item.tweet_url}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 transition hover:text-slate-950"
              >
                Post <ExternalLink size={12} />
              </a>
            ) : (
              <span />
            )}
            <button
              type="button"
              onClick={() =>
                void handleFindSimilar(item.tweet_id, similarMode, similarTopK)
              }
              disabled={!isUsable && item.status !== 'pending'}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Sparkles size={12} />
              Similar
            </button>
          </div>
        </div>
      </article>
    );
  };

  return (
    <div className="mx-auto w-full max-w-7xl px-6 py-8 lg:px-8">
      <div className="space-y-6 pb-10">
        <header className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-slate-950">
              Media Insights
            </h1>
            <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-slate-500">
              Pipeline visual v2: dedup + filter teknis, CLIP untuk clustering
              visual, OCR (RapidOCR/PP-OCR) untuk teks poster, caption VLM API,
              lalu analysis_text gabungan di-embed ke embedding_analysis. Vektor
              lama (z, text, image) tetap dipertahankan.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={refetchAll}
              disabled={isLoading}
              className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
            >
              <RefreshCw
                size={14}
                className={isLoading ? 'animate-spin' : undefined}
              />
              Refresh
            </button>
            {status?.caption_enabled && (
              <button
                type="button"
                onClick={() => void handleEnrichCaptions()}
                disabled={isCaptioning}
                title="Gambar tweet publik akan dikirim ke penyedia VLM API (privasi: jangan pakai untuk data privat)."
                className="inline-flex items-center gap-2 rounded-xl border border-violet-200 bg-violet-50 px-4 py-2 text-sm font-semibold text-violet-700 transition hover:bg-violet-100 disabled:opacity-50"
              >
                {isCaptioning ? (
                  <LoaderCircle size={14} className="animate-spin" />
                ) : (
                  <Sparkles size={14} />
                )}
                Enrich Captions (VLM)
              </button>
            )}
            <button
              type="button"
              onClick={() => void handleRun(false)}
              disabled={isTriggering}
              className="inline-flex items-center gap-2 rounded-xl bg-red-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-red-700 disabled:opacity-50"
            >
              {isTriggering ? (
                <LoaderCircle size={14} className="animate-spin" />
              ) : (
                <Play size={14} />
              )}
              Run Visual Analysis
            </button>
          </div>
        </header>

        {status?.caption_enabled && (
          <div className="flex items-start gap-2 rounded-xl border border-violet-200 bg-violet-50/60 px-4 py-3 text-xs text-violet-900">
            <ShieldAlert size={15} className="mt-0.5 shrink-0" />
            <p>
              <span className="font-semibold">Catatan privasi:</span> Enrich
              Captions mengirim gambar tweet publik ke penyedia VLM API (
              {status.vlm_model ?? 'model VLM'}). Free tier dapat memakai data
              untuk peningkatan layanan. Jangan aktifkan untuk data privat;
              pipeline OCR + CLIP tetap berjalan tanpa VLM.
            </p>
          </div>
        )}

        {error && !status && (
          <div className="rounded-xl border border-red-200 bg-red-50 p-6">
            <p className="text-sm font-medium text-red-800">
              Unable to load media insights
            </p>
            <p className="mt-1 text-sm text-red-700">{error}</p>
            <button
              type="button"
              onClick={() => void refetch()}
              className="mt-3 rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-red-700"
            >
              Try again
            </button>
          </div>
        )}

        {!status && isLoading && (
          <div className="rounded-2xl border border-black/[0.07] bg-white p-12 text-center text-sm text-slate-500">
            Loading media insights…
          </div>
        )}

        {status && (
          <>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <MetricCard
                label="Tweets with analysis"
                value={`${status.tweets_with_embedding_analysis ?? 0}/${status.tweets_total}`}
                hint={`Z vector ${status.tweets_with_multimodal}/${status.tweets_total} · teks+gambar ${status.modalities.text_image} · gambar ${status.modalities.image_only} · teks ${status.modalities.text_only}`}
              />
              <MetricCard
                label="OCR status"
                value={`${ocrDone} done`}
                hint={
                  status.ocr_enabled
                    ? `pending ${ocrPending} · failed ${statusCount(status.ocr, 'failed')} · model ${status.ocr_model ?? '—'}`
                    : 'OCR dimatikan (OCR_ENABLED=false)'
                }
              />
              <MetricCard
                label="Caption VLM"
                value={
                  status.caption_enabled ? `${captionDone} done` : 'VLM off'
                }
                hint={
                  status.caption_enabled
                    ? `pending ${captionPending} · failed ${statusCount(status.caption, 'failed')} · model ${status.vlm_model ?? '—'}`
                    : 'Aktifkan VLM_ENABLED + API key untuk caption'
                }
              />
              <MetricCard
                label="Visual clusters"
                value={status.clusters_total ?? 0}
                hint={
                  lastRun
                    ? `Cache CLIP ${lastRun.cache_hits ?? 0} · OCR baru ${lastRun.ocr_new ?? 0} · analysis baru ${lastRun.analysis_embedded_new ?? 0} · ${lastRun.duration_seconds ?? 0}s`
                    : 'Belum ada run'
                }
              />
            </div>

            <div className="flex flex-col gap-3 rounded-2xl border border-black/[0.07] bg-white p-4 md:flex-row md:items-center md:justify-between">
              <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600">
                <span className="font-medium text-slate-700">
                  Status media:
                </span>
                {Object.entries(counts).length === 0 ? (
                  <span className="text-slate-400">belum ada occurrence</span>
                ) : (
                  Object.entries(counts)
                    .sort((a, b) => b[1] - a[1])
                    .map(([key, value]) => {
                      const meta = STATUS_META[key];
                      return (
                        <span
                          key={key}
                          className={`rounded-full border px-2 py-0.5 text-[11px] font-medium ${
                            meta?.className ??
                            'border-slate-200 bg-slate-100 text-slate-600'
                          }`}
                        >
                          {meta?.label ?? key}: {value}
                        </span>
                      );
                    })
                )}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <div className="flex rounded-xl border border-slate-200 bg-slate-50 p-1">
                  {TABS.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setTab(item.id)}
                      className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                        tab === item.id
                          ? 'bg-white text-slate-950 shadow-sm'
                          : 'text-slate-500 hover:text-slate-950'
                      }`}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>
                {tab === 'explorer' && (
                  <select
                    aria-label="Filter status"
                    value={statusFilter}
                    onChange={(event) => setStatusFilter(event.target.value)}
                    className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 outline-none focus:border-red-600"
                  >
                    {FILTER_OPTIONS.map((option) => (
                      <option key={option.value} value={option.value}>
                        {option.label}
                      </option>
                    ))}
                  </select>
                )}
              </div>
            </div>

            {tab === 'clusters' && (
              <section className="space-y-4">
                {clustersLoading && clusters.length === 0 ? (
                  <div className="rounded-2xl border border-black/[0.07] bg-white p-10 text-center text-sm text-slate-500">
                    Loading clusters…
                  </div>
                ) : clusters.length === 0 ? (
                  <div className="rounded-2xl border border-black/[0.07] bg-white p-10 text-center">
                    <Layers size={24} className="mx-auto text-slate-300" />
                    <p className="mt-3 text-sm text-slate-500">
                      Belum ada cluster visual. Jalankan Run Visual Analysis
                      untuk encode CLIP + clustering.
                    </p>
                  </div>
                ) : (
                  <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                    {clusters.map((cluster) => {
                      const thumb = mediaUrl(cluster.canonical_sha256);
                      const active =
                        selectedCluster?.cluster_id === cluster.cluster_id;
                      return (
                        <button
                          key={cluster.cluster_id}
                          type="button"
                          onClick={() => void openCluster(cluster.cluster_id)}
                          className={`flex gap-3 rounded-2xl border bg-white p-3 text-left transition ${
                            active
                              ? 'border-red-600 shadow-sm'
                              : 'border-black/[0.07] hover:border-slate-300'
                          }`}
                        >
                          <div className="size-24 shrink-0 overflow-hidden rounded-xl bg-slate-100">
                            {thumb ? (
                              <img
                                src={thumb}
                                alt=""
                                loading="lazy"
                                className="size-full object-cover"
                              />
                            ) : (
                              <div className="flex size-full items-center justify-center text-slate-400">
                                <ImageIcon size={18} />
                              </div>
                            )}
                          </div>
                          <div className="min-w-0 flex-1">
                            <p className="truncate font-mono text-[11px] text-slate-400">
                              {cluster.cluster_id}
                            </p>
                            <p className="mt-0.5 text-sm font-semibold text-slate-950">
                              {cluster.tweet_count} tweet · {cluster.user_count}{' '}
                              akun
                            </p>
                            <p className="mt-0.5 text-xs text-slate-500">
                              {cluster.size} aset unik · cosine ≥{' '}
                              {cluster.clip_threshold}
                            </p>
                            <p className="mt-1 text-[11px] text-slate-400">
                              {formatDate(cluster.first_seen_at)} –{' '}
                              {formatDate(cluster.last_seen_at)}
                            </p>
                            {clusterLoadingId === cluster.cluster_id ? (
                              <LoaderCircle
                                size={13}
                                className="mt-1 animate-spin text-slate-400"
                              />
                            ) : (
                              <p className="mt-1 text-[11px] font-medium text-red-600">
                                Lihat detail →
                              </p>
                            )}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}

                {selectedCluster && (
                  <section className="rounded-2xl border border-black/[0.07] bg-white p-5">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <h2 className="text-sm font-semibold text-slate-950">
                          Cluster {selectedCluster.cluster_id}
                        </h2>
                        <p className="mt-1 text-xs text-slate-500">
                          {selectedCluster.tweet_count} tweet ·{' '}
                          {selectedCluster.user_count} akun · metode{' '}
                          {selectedCluster.method} ·{' '}
                          {selectedCluster.clip_model}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setSelectedCluster(null)}
                        className="rounded-lg p-1 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
                        aria-label="Close cluster detail"
                      >
                        <X size={16} />
                      </button>
                    </div>

                    {selectedCluster.member_assets.length > 0 && (
                      <div className="mt-4 flex flex-wrap gap-3">
                        {selectedCluster.member_assets.map((asset) => {
                          const url = mediaUrl(asset.sha256);
                          return (
                            <button
                              key={asset.sha256}
                              type="button"
                              onClick={() =>
                                void openAsset({ sha256: asset.sha256 })
                              }
                              className="w-40 overflow-hidden rounded-xl border border-black/[0.07] bg-white text-left"
                              title="Lihat detail aset"
                            >
                              <div className="aspect-[4/3] bg-slate-100">
                                {url ? (
                                  <img
                                    src={url}
                                    alt=""
                                    loading="lazy"
                                    className="size-full object-cover"
                                  />
                                ) : null}
                              </div>
                              <div className="space-y-1 p-2">
                                <p className="line-clamp-2 text-[11px] text-slate-600">
                                  {asset.caption ||
                                    asset.ocr_text ||
                                    '(tanpa teks)'}
                                </p>
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    )}

                    {selectedCluster.accounts.length > 0 && (
                      <div className="mt-4">
                        <p className="text-xs font-semibold text-slate-500">
                          Akun penyebar
                        </p>
                        <div className="mt-2 flex flex-wrap gap-2">
                          {selectedCluster.accounts.map((account) => (
                            <span
                              key={account.username}
                              className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs text-slate-700"
                            >
                              @{account.username} · {account.tweet_count}
                            </span>
                          ))}
                        </div>
                      </div>
                    )}

                    {selectedCluster.tweets.length > 0 && (
                      <ul className="mt-4 divide-y divide-black/[0.05]">
                        {selectedCluster.tweets.slice(0, 30).map((tweet) => (
                          <li
                            key={tweet.occurrence_id}
                            className="flex items-start justify-between gap-3 py-2.5"
                          >
                            <div className="min-w-0">
                              <p className="line-clamp-2 text-xs text-slate-700">
                                {tweet.full_text || '(tanpa teks)'}
                              </p>
                              <p className="mt-0.5 text-[11px] text-slate-400">
                                @{tweet.username ?? '—'} ·{' '}
                                {formatDate(tweet.created_at)}
                              </p>
                            </div>
                            <div className="flex shrink-0 items-center gap-2">
                              {tweet.tweet_url ? (
                                <a
                                  href={tweet.tweet_url}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="text-[11px] text-slate-500 underline hover:text-slate-950"
                                >
                                  Post
                                </a>
                              ) : null}
                              <button
                                type="button"
                                onClick={() =>
                                  void handleFindSimilar(
                                    tweet.tweet_id,
                                    similarMode,
                                    similarTopK,
                                  )
                                }
                                className="rounded-lg border border-slate-200 px-2 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-50"
                              >
                                Similar
                              </button>
                            </div>
                          </li>
                        ))}
                      </ul>
                    )}
                  </section>
                )}
              </section>
            )}

            {tab === 'explorer' && (
              <section>
                {status.occurrences_total === 0 ? (
                  <div className="rounded-2xl border border-black/[0.07] bg-white p-12 text-center">
                    <div className="mx-auto flex size-12 items-center justify-center rounded-xl bg-slate-100 text-slate-400">
                      <ImageIcon size={24} />
                    </div>
                    <h3 className="mt-4 text-sm font-semibold text-slate-900">
                      Belum ada media yang dianalisis
                    </h3>
                    <p className="mx-auto mt-1 max-w-md text-sm leading-relaxed text-slate-500">
                      Klik Run Visual Analysis untuk memproses tweet project
                      ini: download, dedup, filter, CLIP, OCR, embedding
                      analysis, dan clustering visual.
                    </p>
                    <button
                      type="button"
                      onClick={() => void handleRun(false)}
                      disabled={isTriggering}
                      className="mt-4 inline-flex items-center gap-2 rounded-xl bg-red-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-red-700 disabled:opacity-50"
                    >
                      {isTriggering ? (
                        <LoaderCircle size={14} className="animate-spin" />
                      ) : (
                        <Play size={14} />
                      )}
                      Run Visual Analysis
                    </button>
                  </div>
                ) : media.length === 0 ? (
                  <div className="rounded-2xl border border-black/[0.07] bg-white p-10 text-center text-sm text-slate-500">
                    Tidak ada media untuk filter ini.
                  </div>
                ) : (
                  <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                    {media.map((item) => renderMediaCard(item))}
                  </div>
                )}
              </section>
            )}

            {tab === 'search' && (
              <section className="space-y-4">
                <form
                  onSubmit={(event) => {
                    event.preventDefault();
                    void search(searchQuery, searchField);
                  }}
                  className="flex flex-col gap-2 rounded-2xl border border-black/[0.07] bg-white p-4 sm:flex-row sm:items-center"
                >
                  <div className="relative flex-1">
                    <Search
                      size={14}
                      className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                    />
                    <input
                      value={searchQuery}
                      onChange={(event) => setSearchQuery(event.target.value)}
                      placeholder="Cari teks OCR / caption, mis. 'makan bergizi'"
                      className="w-full rounded-xl border border-slate-200 bg-white py-2 pl-9 pr-3 text-sm outline-none focus:border-red-600"
                    />
                  </div>
                  <select
                    value={searchField}
                    onChange={(event) =>
                      setSearchField(
                        event.target.value as
                          | 'all'
                          | 'ocr'
                          | 'caption'
                          | 'visual',
                      )
                    }
                    className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 outline-none focus:border-red-600"
                  >
                    {SEARCH_FIELDS.map((field) => (
                      <option key={field.value} value={field.value}>
                        {field.label}
                      </option>
                    ))}
                  </select>
                  <button
                    type="submit"
                    disabled={isSearching || !searchQuery.trim()}
                    className="inline-flex items-center gap-2 rounded-xl bg-red-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-red-700 disabled:opacity-50"
                  >
                    {isSearching ? (
                      <LoaderCircle size={14} className="animate-spin" />
                    ) : (
                      <Search size={14} />
                    )}
                    Search
                  </button>
                </form>

                {searchError && (
                  <p className="text-sm text-red-600">{searchError}</p>
                )}
                {searchResults.length === 0 ? (
                  <div className="rounded-2xl border border-black/[0.07] bg-white p-10 text-center text-sm text-slate-500">
                    {isSearching
                      ? 'Mencari…'
                      : 'Belum ada hasil. Cari kata yang muncul di poster (OCR) atau caption VLM.'}
                  </div>
                ) : (
                  <>
                    <div className="flex items-center justify-between">
                      <p className="text-xs text-slate-500">
                        {searchResults.length} hasil untuk “{searchQuery}”
                      </p>
                      <button
                        type="button"
                        onClick={() => {
                          setSearchQuery('');
                          clearSearch();
                        }}
                        className="text-xs text-slate-500 underline hover:text-slate-950"
                      >
                        Bersihkan
                      </button>
                    </div>
                    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                      {searchResults.map((item: MediaSearchItem) =>
                        renderMediaCard(item, { snippet: item.snippet }),
                      )}
                    </div>
                  </>
                )}
              </section>
            )}

            {tab === 'similar' && (
              <section className="space-y-4">
                <form
                  onSubmit={(event) => {
                    event.preventDefault();
                    void handleFindSimilar(
                      similarTweetId,
                      similarMode,
                      similarTopK,
                    );
                  }}
                  className="flex flex-col gap-2 rounded-2xl border border-black/[0.07] bg-white p-4 sm:flex-row sm:items-center"
                >
                  <input
                    value={similarTweetId}
                    onChange={(event) => setSimilarTweetId(event.target.value)}
                    placeholder="Tweet ID (dari kartu Explorer atau detail cluster)"
                    className="min-w-0 flex-1 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-red-600"
                  />
                  <select
                    value={similarMode}
                    onChange={(event) =>
                      setSimilarMode(
                        event.target.value as MultimodalSimilarMode,
                      )
                    }
                    className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 outline-none focus:border-red-600"
                  >
                    {SIMILAR_MODES.map((item) => (
                      <option key={item.value} value={item.value}>
                        {item.label}
                      </option>
                    ))}
                  </select>
                  <select
                    value={similarTopK}
                    onChange={(event) =>
                      setSimilarTopK(Number(event.target.value) || 5)
                    }
                    className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 outline-none focus:border-red-600"
                  >
                    {[5, 10, 20].map((value) => (
                      <option key={value} value={value}>
                        Top {value}
                      </option>
                    ))}
                  </select>
                  <button
                    type="submit"
                    disabled={similarLoading || !similarTweetId.trim()}
                    className="inline-flex items-center gap-2 rounded-xl bg-red-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-red-700 disabled:opacity-50"
                  >
                    {similarLoading ? (
                      <LoaderCircle size={14} className="animate-spin" />
                    ) : (
                      <Sparkles size={14} />
                    )}
                    Find Similar
                  </button>
                </form>

                {similar && (
                  <div className="rounded-2xl border border-black/[0.07] bg-white p-5">
                    <div className="flex items-start justify-between gap-4">
                      <div className="min-w-0">
                        <h2 className="text-sm font-semibold text-slate-950">
                          Nearest neighbors · mode {similar.mode}
                        </h2>
                        <p className="mt-1 truncate text-xs text-slate-500">
                          Query: {similar.query.full_text || '(no text)'} ·
                          modalities: {similar.query.modalities ?? '—'}
                        </p>
                        {similar.query.analysis_text ? (
                          <p className="mt-1 line-clamp-3 rounded-lg bg-slate-50 p-2 text-[11px] text-slate-600">
                            <span className="font-semibold text-slate-500">
                              analysis_text:{' '}
                            </span>
                            {similar.query.analysis_text}
                          </p>
                        ) : null}
                      </div>
                      <button
                        type="button"
                        onClick={() => setSimilar(null)}
                        className="rounded-lg p-1 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
                        aria-label="Close similar results"
                      >
                        <X size={16} />
                      </button>
                    </div>
                    {similar.neighbors.length === 0 ? (
                      <p className="mt-4 text-sm text-slate-500">
                        No neighbors found.
                      </p>
                    ) : (
                      <ul className="mt-4 grid gap-3 md:grid-cols-2 xl:grid-cols-3">
                        {similar.neighbors.map((neighbor, index) => {
                          const previewUrl = mediaUrl(
                            neighbor.image_asset_shas[0] ?? null,
                          );
                          return (
                            <li
                              key={neighbor.tweet_db_id}
                              className="flex gap-3 rounded-xl border border-black/[0.06] p-3"
                            >
                              <div className="size-16 shrink-0 overflow-hidden rounded-lg bg-slate-100">
                                {previewUrl ? (
                                  <img
                                    src={previewUrl}
                                    alt=""
                                    loading="lazy"
                                    className="size-full object-cover"
                                  />
                                ) : (
                                  <div className="flex size-full items-center justify-center text-slate-400">
                                    <ImageIcon size={18} />
                                  </div>
                                )}
                              </div>
                              <div className="min-w-0">
                                <p className="text-xs font-semibold text-red-600">
                                  #{index + 1} · cosine{' '}
                                  {neighbor.score.toFixed(3)}
                                </p>
                                <p className="mt-0.5 line-clamp-2 text-xs text-slate-700">
                                  {neighbor.full_text || '(no text)'}
                                </p>
                                {neighbor.analysis_text ? (
                                  <p className="mt-0.5 line-clamp-2 text-[11px] text-slate-500">
                                    {neighbor.analysis_text}
                                  </p>
                                ) : null}
                                <p className="mt-1 text-[11px] text-slate-400">
                                  {neighbor.modalities ?? '—'}
                                  {neighbor.tweet_url ? (
                                    <>
                                      {' · '}
                                      <a
                                        href={neighbor.tweet_url}
                                        target="_blank"
                                        rel="noreferrer"
                                        className="underline hover:text-slate-950"
                                      >
                                        post
                                      </a>
                                    </>
                                  ) : null}
                                </p>
                              </div>
                            </li>
                          );
                        })}
                      </ul>
                    )}
                  </div>
                )}
              </section>
            )}
          </>
        )}

        {(assetDetail || assetLoading) && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
            role="dialog"
            aria-modal="true"
            onClick={() => {
              setAssetDetail(null);
              setAssetLoading(false);
            }}
          >
            <div
              className="max-h-[85vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white p-5 shadow-xl"
              onClick={(event) => event.stopPropagation()}
            >
              {assetLoading || !assetDetail ? (
                <div className="flex items-center gap-2 p-6 text-sm text-slate-500">
                  <LoaderCircle size={16} className="animate-spin" /> Memuat
                  detail aset…
                </div>
              ) : (
                <>
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <h2 className="text-sm font-semibold text-slate-950">
                        Asset detail
                      </h2>
                      <p className="truncate font-mono text-[11px] text-slate-400">
                        {assetDetail.sha256}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setAssetDetail(null)}
                      className="rounded-lg p-1 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
                      aria-label="Close asset detail"
                    >
                      <X size={16} />
                    </button>
                  </div>
                  <div className="mt-4 grid gap-4 md:grid-cols-2">
                    <div className="overflow-hidden rounded-xl bg-slate-100">
                      {mediaUrl(assetDetail.sha256) ? (
                        <img
                          src={mediaUrl(assetDetail.sha256) ?? undefined}
                          alt=""
                          className="max-h-80 w-full object-contain"
                        />
                      ) : (
                        <div className="flex h-48 items-center justify-center text-slate-400">
                          <ImageIcon size={22} />
                        </div>
                      )}
                    </div>
                    <div className="space-y-3 text-xs text-slate-600">
                      <div>
                        <p className="font-semibold text-slate-500">Metadata</p>
                        <p className="mt-1">
                          {assetDetail.width ?? '—'}×{assetDetail.height ?? '—'}{' '}
                          · {assetDetail.mime ?? assetDetail.format ?? '—'} ·{' '}
                          {assetDetail.bytes ?? '—'} bytes
                        </p>
                        <p className="mt-1 break-all font-mono text-[11px] text-slate-400">
                          {assetDetail.near_dup_of
                            ? `near-dup of ${assetDetail.near_dup_of}`
                            : 'canonical asset'}
                        </p>
                        {assetDetail.cluster_id ? (
                          <p className="mt-1">
                            Cluster:{' '}
                            <span className="font-mono">
                              {assetDetail.cluster_id}
                            </span>
                          </p>
                        ) : null}
                      </div>
                      <div>
                        <p className="font-semibold text-slate-500">
                          OCR{' '}
                          <span className="font-normal text-slate-400">
                            ({assetDetail.ocr_status ?? 'pending'}
                            {assetDetail.ocr_model
                              ? ` · ${assetDetail.ocr_model}`
                              : ''}
                            {assetDetail.ocr_confidence != null
                              ? ` · conf ${assetDetail.ocr_confidence.toFixed(2)}`
                              : ''}
                            )
                          </span>
                        </p>
                        <p className="mt-1 whitespace-pre-wrap rounded-lg bg-slate-50 p-2 text-slate-700">
                          {assetDetail.ocr_text || '(kosong)'}
                        </p>
                      </div>
                      <div>
                        <p className="font-semibold text-slate-500">
                          Caption VLM{' '}
                          <span className="font-normal text-slate-400">
                            ({assetDetail.caption_status ?? 'pending'}
                            {assetDetail.caption_model
                              ? ` · ${assetDetail.caption_model}`
                              : ''}
                            )
                          </span>
                        </p>
                        <p className="mt-1 whitespace-pre-wrap rounded-lg bg-violet-50 p-2 text-slate-700">
                          {assetDetail.caption || '(kosong)'}
                        </p>
                        {assetDetail.caption_tags &&
                          Object.keys(assetDetail.caption_tags).length > 0 && (
                            <pre className="mt-2 overflow-x-auto rounded-lg bg-slate-50 p-2 text-[11px] text-slate-600">
                              {JSON.stringify(
                                assetDetail.caption_tags,
                                null,
                                2,
                              )}
                            </pre>
                          )}
                      </div>
                    </div>
                  </div>
                </>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default ProjectMediaPage;
