import { DealStage } from '@prisma/client';
import { AppError } from '../../utils/AppError';

export const ALLOWED_STAGE_TRANSITIONS: Record<DealStage, readonly DealStage[]> = {
  [DealStage.NEW_OPPORTUNITY]: [DealStage.IN_DISCUSSION, DealStage.LOST],
  [DealStage.IN_DISCUSSION]: [
    DealStage.NEW_OPPORTUNITY,
    DealStage.PROPOSAL,
    DealStage.WON,
    DealStage.LOST,
  ],
  [DealStage.PROPOSAL]: [
    DealStage.IN_DISCUSSION,
    DealStage.NEGOTIATION,
    DealStage.WON,
    DealStage.LOST,
  ],
  [DealStage.NEGOTIATION]: [DealStage.PROPOSAL, DealStage.WON, DealStage.LOST],
  [DealStage.WON]: [],
  [DealStage.LOST]: [],
};

export const OPEN_DEAL_STAGES: readonly DealStage[] = [
  DealStage.NEW_OPPORTUNITY,
  DealStage.IN_DISCUSSION,
  DealStage.PROPOSAL,
  DealStage.NEGOTIATION,
];

export function isClosedStage(stage: DealStage): boolean {
  return stage === DealStage.WON || stage === DealStage.LOST;
}

export function getAllowedNextStages(stage: DealStage): readonly DealStage[] {
  return ALLOWED_STAGE_TRANSITIONS[stage];
}

export function canTransitionStage(from: DealStage, to: DealStage): boolean {
  return ALLOWED_STAGE_TRANSITIONS[from].includes(to);
}

export function assertValidStageTransition(from: DealStage, to: DealStage): void {
  if (from === to) {
    throw AppError.badRequest(`Deal is already in stage ${to}`);
  }
  if (isClosedStage(from)) {
    throw AppError.badRequest(`Closed deal (${from}) cannot move to ${to}`);
  }
  if (!canTransitionStage(from, to)) {
    const allowed = ALLOWED_STAGE_TRANSITIONS[from].join(', ');
    throw AppError.badRequest(`Cannot transition deal from ${from} to ${to}. Allowed: ${allowed}`);
  }
}

export function computeClosedAt(stage: DealStage, now: Date = new Date()): Date | null {
  return isClosedStage(stage) ? now : null;
}
