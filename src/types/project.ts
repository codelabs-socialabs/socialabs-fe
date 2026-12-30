export const ProjectLanguage = {
  ID: 'ID',
  EN: 'EN',
} as const;
export type ProjectLanguage =
  (typeof ProjectLanguage)[keyof typeof ProjectLanguage];

export const ProjectCategory = {
  MARKETING: 'MARKETING',
  EDUCATION: 'EDUCATION',
  HEALTH: 'HEALTH',
  OTHER: 'OTHER',
} as const;
export type ProjectCategory =
  (typeof ProjectCategory)[keyof typeof ProjectCategory];

export type ProjectStatus =
  | 'CREATED'
  | 'CRAWLING'
  | 'MODELING'
  | 'COMPLETED'
  | 'FAILED';

export type ProjectStage = 'CRAWLING' | 'MODELING';

export interface ProjectProcessingError {
  stage: string;
  message: string;
}

export interface ProjectProcessing {
  status: ProjectStatus;
  stage?: ProjectStage | null;
  progress: number;
  error?: ProjectProcessingError | null;
  jobId?: string | null;
}

export interface Project {
  id: string;
  _id?: string;
  workspaceId: string;

  name: string;
  description: string;
  category: ProjectCategory;
  keyword: string;

  startDate: string;
  endDate: string;
  language: ProjectLanguage;

  /*
   * Data asli backend.
   */
  processing: ProjectProcessing;

  totalTweets?: number;
  crawledTweets?: number;
  topicCounte?: number;

  createdAt: string;
  updatedAt?: string;

  /*
   * Compatibility fields untuk UI lama.
   * Untuk sementara dihasilkan oleh normalizeProject.
   */
  status?: ProjectStatus;
  isArchived?: boolean;
  dataLimit?: number;
  tweetsRetrieved?: number;
  topicsCount?: number;
}

export interface CreateProjectInput {
  name: string;
  description?: string;
  category: ProjectCategory;
  keyword: string;
  startDate: string;
  endDate: string;
  language: ProjectLanguage;
}

export interface UpdateProjectInput {
  name?: string;
  description?: string;
  category?: ProjectCategory;
  keyword?: string;
  startDate?: string;
  endDate?: string;
  language?: ProjectLanguage;
  isArchived?: boolean;
}

export interface NewProjectForm {
  name: string;
  description: string;
  category: ProjectCategory;
  language: ProjectLanguage;
  keyword: string;
  startDate: string;
  endDate: string;
}

export interface AnalyticsTweetsOverTime {
  date: string;
  count: number;
}

export interface AnalyticsEngagement {
  date: string;
  likes: number;
  retweets: number;
  replies: number;
}

export interface AnalyticsLanguage {
  lang: string;
  count: number;
}

export interface AnalyticsTopUser {
  userId: string;
  count: number;
}

export interface AnalyticsTopKeyword {
  keyword: string;
  count: number;
}

export interface ProjectAnalytics {
  tweetsOverTime: AnalyticsTweetsOverTime[];
  engagement: AnalyticsEngagement[];
  languages: AnalyticsLanguage[];
  topUsers: AnalyticsTopUser[];
  topKeywords: AnalyticsTopKeyword[];
}

export interface Tweet {
  id: string;
  tweetId: string;
  fullText: string;
  createdAtTwitter: string | null;
  quoteCount: number;
  replyCount: number;
  retweetCount: number;
  favoriteCount: number;
  lang: string;
  userIdStr: string;
  conversationIdStr: string;
  tweetUrl: string;
  imageUrl: string | null;
  location: string | null;
}

export interface TweetListResult {
  tweets: Tweet[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface Topic {
  id: string;
  topicId: number;
  projectId: string;
  keyword: string;
  words: string[];
  context: string;
  documentCount?: number;
}

export interface TopicDocument {
  id: string;
  projectId: string;
  fullText: string;
  rawText: string;
  username: string;
  tweetUrl: string;
  topic: number;
  probability: number;
}

export interface SentimentPercentage {
  positive: number;
  negative: number;
}

export interface SentimentDocument {
  id: string;
  projectId: string;
  rawText: string;
  username?: string;
  tweetUrl?: string;
  preprocessedText: string;
  topic: number | null;
  sentimentCnn: string;
  sentimentCnnProbability: number;
  sentimentCnnLstm: string;
  sentimentCnnLstmProbability: number;
}

export interface SentimentResult {
  total: number;
  documents: SentimentDocument[];
  sentimentPercentageCnn: SentimentPercentage;
  sentimentPercentageCnnLstm: SentimentPercentage;
  sentimentByTopicCnn: Record<string, SentimentPercentage & { total: number }>;
  sentimentByTopicCnnLstm: Record<
    string,
    SentimentPercentage & { total: number }
  >;
}

export interface WordFrequencyItem {
  word: string;
  count: number;
}

export interface WordFrequency {
  positive: WordFrequencyItem[];
  negative: WordFrequencyItem[];
}

export interface EmotionPercentage {
  Anger: number;
  Fear: number;
  Joy: number;
  Love: number;
  Sad: number;
  Neutral: number;
}

export interface EmotionDocument {
  id: string;
  projectId: string;
  rawText: string;
  username?: string;
  tweetUrl?: string;
  preprocessedText: string;
  topic: number | null;
  emotionCnn: string;
  emotionCnnProbability: Record<string, number>;
  emotionBilstm: string;
  emotionBilstmProbability: Record<string, number>;
}

export interface EmotionResult {
  total: number;
  documents: EmotionDocument[];
  emotionPercentageCnn: EmotionPercentage;
  emotionPercentageBilstm: EmotionPercentage;
  emotionByTopicCnn: Record<string, EmotionPercentage>;
  emotionByTopicBilstm: Record<string, EmotionPercentage>;
}

export interface SNACommunityNode {
  id: string;
  name: string;
  community: number;
  val?: number;
  color?: string;
}

export interface SNACommunityEdge {
  source: string;
  target: string;
  weight?: number;
  source_community?: number;
  target_community?: number;
  sourceCommunity?: number;
  targetCommunity?: number;
  fullText?: string;
  topic?: string;
  tweetUrl?: string;
}

export interface SNACommunityResult {
  totalCommunities: number;
  totalNodes: number;
  totalEdges: number;
  nodes: SNACommunityNode[];
  edges: SNACommunityEdge[];
}

export type InfluencerRole = 'Originator' | 'Amplifier' | 'Engager' | 'Bridge';

export interface InfluencerBuzzer {
  id: string;
  username: string;
  influenceScore: number;
  role: InfluencerRole;
  betweennessCentrality: number;
  eigenvectorCentrality: number;
  finalMeasure: number;
  rank: number;
  tweetUrl?: string;
  tweetCount?: number;
  avgEngagement?: number;
  dominantTopic?: number;
}

export interface InfluencerResult {
  total: number;
  influencers: InfluencerBuzzer[];
}

export type MultimodalSimilarMode =
  | 'multimodal'
  | 'text'
  | 'image'
  | 'analysis';

export interface MultimodalStatus {
  project_id: string;
  tweets_total: number;
  tweets_with_multimodal: number;
  tweets_with_embedding_analysis?: number;
  occurrences_total?: number;
  modalities: {
    text_image: number;
    image_only: number;
    text_only: number;
  };
  occurrences_by_status?: Record<string, number>;
  ocr?: Record<string, number>;
  caption?: Record<string, number>;
  ocr_enabled?: boolean;
  ocr_model?: string | null;
  caption_enabled?: boolean;
  vlm_model?: string | null;
  clusters_total?: number;
  last_run?: {
    cache_hits?: number;
    ocr_new?: number;
    analysis_embedded_new?: number;
    duration_seconds?: number;
  } | null;
}

export interface MultimodalMediaItem {
  occurrence_id: string;
  tweet_id: string;
  sha256: string | null;
  status: string;
  type?: string | null;
  full_text: string;
  alt_text?: string | null;
  username?: string | null;
  tweet_url?: string | null;
  width?: number | null;
  height?: number | null;
  ocr_status?: string | null;
  ocr_text?: string | null;
  caption_status?: string | null;
  caption?: string | null;
  cluster_id?: string | null;
  filter_reasons: string[];
  error?: string | null;
}

export interface MediaSearchItem extends MultimodalMediaItem {
  snippet?: string;
}

export interface VisualCluster {
  cluster_id: string;
  canonical_sha256: string | null;
  tweet_count: number;
  user_count: number;
  size: number;
  clip_threshold: number;
  first_seen_at: string | null;
  last_seen_at: string | null;
}

export interface VisualClusterDetail extends VisualCluster {
  method: string;
  clip_model: string;
  member_assets: Array<{
    sha256: string;
    caption?: string | null;
    ocr_text?: string | null;
  }>;
  accounts: Array<{
    username: string;
    tweet_count: number;
  }>;
  tweets: Array<{
    occurrence_id: string;
    tweet_id: string;
    full_text: string;
    username?: string | null;
    created_at: string | null;
    tweet_url?: string | null;
  }>;
}

export interface AssetDetail {
  sha256: string;
  width?: number | null;
  height?: number | null;
  mime?: string | null;
  format?: string | null;
  bytes?: number | null;
  near_dup_of?: string | null;
  cluster_id?: string | null;
  ocr_status?: string | null;
  ocr_model?: string | null;
  ocr_confidence?: number | null;
  ocr_text?: string | null;
  caption_status?: string | null;
  caption_model?: string | null;
  caption?: string | null;
  caption_tags?: Record<string, unknown> | null;
}

export interface MultimodalSimilarNeighbor {
  tweet_db_id: string;
  tweet_id?: string;
  score: number;
  full_text: string;
  analysis_text?: string | null;
  modalities?: string | null;
  tweet_url?: string | null;
  image_asset_shas: string[];
}

export interface MultimodalSimilarResult {
  mode: MultimodalSimilarMode;
  query: {
    tweet_id?: string;
    full_text: string;
    modalities?: string | null;
    analysis_text?: string | null;
  };
  neighbors: MultimodalSimilarNeighbor[];
}
