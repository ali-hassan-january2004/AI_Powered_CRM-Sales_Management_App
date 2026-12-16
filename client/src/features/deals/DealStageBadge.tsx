import type { DealStage } from '../../types';
import { formatDealStage } from './deals.api';

const stageClasses: Record<DealStage, string> = {
  NEW_OPPORTUNITY: 'bg-blue-100 text-blue-700',
  IN_DISCUSSION: 'bg-sky-100 text-sky-700',
  PROPOSAL: 'bg-amber-100 text-amber-800',
  NEGOTIATION: 'bg-purple-100 text-purple-700',
  WON: 'bg-green-100 text-green-700',
  LOST: 'bg-slate-200 text-slate-600',
};

export function DealStageBadge({ stage }: { stage: DealStage }) {
  return (
    <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${stageClasses[stage]}`}>
      {formatDealStage(stage)}
    </span>
  );
}
