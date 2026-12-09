import React from 'react';
import { Mic2, Repeat2, MessageCircle, Network } from 'lucide-react';
import type { InfluencerBuzzer } from '@/types/project';

interface InfluencerRankingTableProps {
  data?: InfluencerBuzzer[];
}

const InfluencerRankingTable: React.FC<InfluencerRankingTableProps> = ({
  data = [],
}) => {
  const getRoleBadge = (role: string) => {
    switch (role) {
      case 'Originator':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-bold bg-rose-50 text-rose-600 border border-rose-100">
            <Mic2 size={12} /> Originator
          </span>
        );
      case 'Amplifier':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-bold bg-blue-50 text-blue-600 border border-blue-100">
            <Repeat2 size={12} /> Amplifier
          </span>
        );
      case 'Engager':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-bold bg-amber-50 text-amber-600 border border-amber-100">
            <MessageCircle size={12} /> Engager
          </span>
        );
      case 'Bridge':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-bold bg-purple-50 text-purple-600 border border-purple-100">
            <Network size={12} /> Bridge
          </span>
        );
      default:
        return null;
    }
  };

  return (
    <div className="bg-white rounded-3xl border border-slate-100 shadow-[0_8px_30px_rgb(0,0,0,0.03)] overflow-hidden">
      <div className="p-8 border-b border-slate-100 flex justify-between items-center">
        <div>
          <h3 className="text-xl font-bold text-slate-900 tracking-tight mb-1">
            Top Structural Influencers
          </h3>
          <p className="text-sm font-medium text-slate-500">
            Ranking based on network impact, not just raw follower count.
          </p>
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="bg-slate-50/50 border-b border-slate-100 text-[11px] font-bold text-slate-400 uppercase tracking-widest">
              <th className="p-4 pl-8">Account</th>
              <th className="p-4">Influence Score</th>
              <th className="p-4">Role Classification</th>
              <th className="p-4">Tweets</th>
              <th className="p-4">Avg. Engagement</th>
              <th className="p-4 pr-8">Dominant Topic</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-50">
            {data.length === 0 ? (
              <tr>
                <td
                  colSpan={6}
                  className="p-8 text-center text-sm font-medium text-slate-500"
                >
                  No influencer data available.
                </td>
              </tr>
            ) : (
              data.map((inf, index) => {
                const username = inf.username.startsWith('@')
                  ? inf.username
                  : `@${inf.username}`;

                return (
                  <tr
                    key={inf.id || inf.username || index}
                    className="hover:bg-slate-50/50 transition-colors group cursor-pointer"
                  >
                    <td className="p-4 pl-8">
                      <div className="flex items-center gap-3">
                        <div className="text-sm font-bold text-slate-400 w-4">
                          {inf.rank || index + 1}
                        </div>
                        <div className="flex w-9 h-9 shrink-0 items-center justify-center rounded-full border border-slate-200 bg-slate-100 text-sm font-semibold text-slate-600">
                          {username.charAt(1).toUpperCase()}
                        </div>
                        <span className="font-bold text-slate-900 text-sm group-hover:text-blue-600 transition-colors">
                          {username}
                        </span>
                      </div>
                    </td>
                    <td className="p-4">
                      <div className="flex items-center gap-2">
                        <div className="w-10 h-10 rounded-xl bg-slate-900 flex items-center justify-center shadow-md">
                          <span className="font-black text-white">
                            {inf.influenceScore}
                          </span>
                        </div>
                      </div>
                    </td>
                    <td className="p-4">{getRoleBadge(inf.role)}</td>
                    <td className="p-4 font-semibold text-slate-600 text-sm">
                      {inf.tweetCount ?? 0}
                    </td>
                    <td className="p-4 font-semibold text-slate-600 text-sm">
                      {(inf.avgEngagement ?? 0).toFixed(1)}
                    </td>
                    <td className="p-4 pr-8">
                      <span className="px-2.5 py-1 bg-slate-100 text-slate-600 rounded-md text-xs font-semibold">
                        {inf.dominantTopic === undefined
                          ? '-'
                          : `Topic ${inf.dominantTopic}`}
                      </span>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export default InfluencerRankingTable;
