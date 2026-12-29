import {
  BarChart3,
  MessageSquareText,
  Network,
  Smile,
  Users,
  type LucideIcon,
} from 'lucide-react';

import type { Topic } from '@/types/project';

interface SmartSuggestionGridProps {
  onSelectPrompt: (prompt: string) => void;
  topics?: Topic[] | null;
}

interface Suggestion {
  icon: LucideIcon;
  title: string;
  prompt: string;
}

const SUGGESTIONS: Suggestion[] = [
  {
    icon: Smile,
    title: 'Sentiment summary',
    prompt:
      'Summarize the overall sentiment and what drives the negative tweets.',
  },
  {
    icon: Users,
    title: 'Key influencers',
    prompt: 'Who are the most influential accounts and what are they saying?',
  },
  {
    icon: BarChart3,
    title: 'Main topics',
    prompt: 'What are the main topics discussed in this dataset?',
  },
  {
    icon: Network,
    title: 'Communities',
    prompt: 'Compare the largest communities and how they differ.',
  },
];

const STOP_WORDS = new Set(
  'with for that was its this you more the and are have from not but all yang dan di ke dari ini itu untuk dengan ada tidak juga aja sih'.split(
    ' ',
  ),
);

const getTopicKeywords = (words: string[]): string[] =>
  words
    .filter((word) => word.length > 2 && !STOP_WORDS.has(word.toLowerCase()))
    .slice(0, 3);

const SmartSuggestionGrid = ({
  onSelectPrompt,
  topics,
}: SmartSuggestionGridProps) => {
  const topicChips = (topics ?? [])
    .slice(0, 4)
    .map((topic) => ({
      id: topic.topicId,
      keywords: getTopicKeywords(topic.words),
    }))
    .filter((chip) => chip.keywords.length > 0);

  return (
    <div className="mx-auto mb-8 mt-2 w-full max-w-3xl">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {SUGGESTIONS.map(({ icon: Icon, title, prompt }) => (
          <button
            key={title}
            type="button"
            onClick={() => onSelectPrompt(prompt)}
            className="group flex items-start gap-3 rounded-xl border border-slate-200 bg-white p-4 text-left transition hover:border-red-200 hover:bg-red-50/40"
          >
            <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-600 group-hover:bg-red-100 group-hover:text-red-600">
              <Icon size={16} />
            </span>

            <span className="flex flex-col gap-0.5">
              <span className="text-sm font-semibold text-slate-900">
                {title}
              </span>
              <span className="text-[13px] leading-snug text-slate-500">
                {prompt}
              </span>
            </span>
          </button>
        ))}
      </div>

      {topicChips.length > 0 && (
        <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
          <span className="flex items-center gap-1 text-xs font-medium text-slate-400">
            <MessageSquareText size={13} />
            Ask about a topic:
          </span>

          {topicChips.map(({ id, keywords }) => (
            <button
              key={id}
              type="button"
              onClick={() =>
                onSelectPrompt(
                  `What is the main narrative about ${keywords.join(', ')}?`,
                )
              }
              className="rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-medium text-slate-700 transition hover:border-slate-300 hover:bg-slate-100"
            >
              {keywords.join(' · ')}
            </button>
          ))}
        </div>
      )}
    </div>
  );
};

export default SmartSuggestionGrid;
