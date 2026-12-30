import { WorkspacePlan } from '@/types/workspace';

export type BillingCycle = 'monthly' | 'annual';

export interface PlanDefinition {
  id: WorkspacePlan;
  name: string;
  tagline: string;
  monthlyUsd: number;
  annualUsd: number;
  maxMembersLabel: string;
  projectsLimit: number;
  dataQuotaLimit: number;
  badge?: string;
  highlighted?: boolean;
  features: string[];
}

export const USD_TO_IDR = 16_000;
export const VAT_RATE = 0.11;

export const WORKSPACE_PLANS: PlanDefinition[] = [
  {
    id: WorkspacePlan.FREE,
    name: 'Starter',
    tagline: 'For individuals exploring social media analytics.',
    monthlyUsd: 0,
    annualUsd: 0,
    maxMembersLabel: '1 member',
    projectsLimit: 2,
    dataQuotaLimit: 10_000,
    features: [
      '1 workspace member',
      'Up to 2 active projects',
      '10,000 collected posts / month',
      'Topic modeling & Sentiment analysis',
    ],
  },
  {
    id: WorkspacePlan.PRO,
    name: 'Pro',
    tagline: 'For teams needing full AI, SNA, and media insights.',
    monthlyUsd: 15,
    annualUsd: 12,
    maxMembersLabel: 'Up to 3 members',
    projectsLimit: 10,
    dataQuotaLimit: 100_000,
    badge: 'Recommended',
    highlighted: true,
    features: [
      'Up to 3 workspace members',
      'Up to 10 active projects',
      '100,000 collected posts / month',
      'Emotion, Influencer & Community SNA, Media Insights & Export',
    ],
  },
  {
    id: WorkspacePlan.ENTERPRISE,
    name: 'Enterprise',
    tagline: 'For organizations with higher volume and access controls.',
    monthlyUsd: 99,
    annualUsd: 79,
    maxMembersLabel: 'Unlimited members',
    projectsLimit: 25,
    dataQuotaLimit: 250_000,
    features: [
      'Unlimited workspace members',
      'Up to 25 active projects',
      '250,000+ collected posts / month',
      'All AI & SNA modules, custom limits & priority SLA',
    ],
  },
];

export const PLAN_BY_ID: Record<WorkspacePlan, PlanDefinition> = {
  [WorkspacePlan.FREE]: WORKSPACE_PLANS[0],
  [WorkspacePlan.PRO]: WORKSPACE_PLANS[1],
  [WorkspacePlan.ENTERPRISE]: WORKSPACE_PLANS[2],
};

export interface PlanComparisonRow {
  feature: string;
  free: string | boolean;
  pro: string | boolean;
  enterprise: string | boolean;
}

export const PLAN_COMPARISON_ROWS: PlanComparisonRow[] = [
  {
    feature: 'Workspace members',
    free: '1',
    pro: 'Up to 3',
    enterprise: 'Unlimited',
  },
  { feature: 'Active projects', free: '2', pro: '10', enterprise: '25' },
  {
    feature: 'Collected posts / month',
    free: '10,000',
    pro: '100,000',
    enterprise: '250,000+',
  },
  {
    feature: 'Topic modeling & Sentiment',
    free: true,
    pro: true,
    enterprise: true,
  },
  { feature: 'Emotion analysis', free: false, pro: true, enterprise: true },
  {
    feature: 'Influencer & Community SNA',
    free: false,
    pro: true,
    enterprise: true,
  },
  {
    feature: 'Dataset export (CSV/Excel)',
    free: false,
    pro: true,
    enterprise: true,
  },
  {
    feature: 'Priority support & SLA',
    free: false,
    pro: true,
    enterprise: true,
  },
];

export function formatIdr(amount: number): string {
  return `IDR ${Math.round(amount).toLocaleString('en-US')}`;
}
