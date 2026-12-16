import { DealStage } from '@prisma/client';
import { AppError } from '../../src/utils/AppError';
import {
  assertValidStageTransition,
  canTransitionStage,
  computeClosedAt,
  getAllowedNextStages,
  isClosedStage,
} from '../../src/modules/deals/deals.stageRules';

describe('deal stage rules', () => {
  it('allows stepping forward and backward between adjacent open stages', () => {
    expect(canTransitionStage(DealStage.NEW_OPPORTUNITY, DealStage.IN_DISCUSSION)).toBe(true);
    expect(canTransitionStage(DealStage.IN_DISCUSSION, DealStage.PROPOSAL)).toBe(true);
    expect(canTransitionStage(DealStage.PROPOSAL, DealStage.NEGOTIATION)).toBe(true);
    expect(canTransitionStage(DealStage.NEGOTIATION, DealStage.PROPOSAL)).toBe(true);
    expect(canTransitionStage(DealStage.IN_DISCUSSION, DealStage.NEW_OPPORTUNITY)).toBe(true);
  });

  it('prevents skipping open stages forward', () => {
    expect(canTransitionStage(DealStage.NEW_OPPORTUNITY, DealStage.PROPOSAL)).toBe(false);
    expect(canTransitionStage(DealStage.NEW_OPPORTUNITY, DealStage.NEGOTIATION)).toBe(false);
    expect(canTransitionStage(DealStage.NEW_OPPORTUNITY, DealStage.WON)).toBe(false);
  });

  it('allows closing from discussion, proposal or negotiation, and LOST from any open stage', () => {
    expect(canTransitionStage(DealStage.NEW_OPPORTUNITY, DealStage.LOST)).toBe(true);
    expect(canTransitionStage(DealStage.IN_DISCUSSION, DealStage.WON)).toBe(true);
    expect(canTransitionStage(DealStage.PROPOSAL, DealStage.WON)).toBe(true);
    expect(canTransitionStage(DealStage.NEGOTIATION, DealStage.WON)).toBe(true);
    expect(canTransitionStage(DealStage.PROPOSAL, DealStage.LOST)).toBe(true);
  });

  it('treats WON and LOST as terminal closed stages', () => {
    expect(isClosedStage(DealStage.WON)).toBe(true);
    expect(isClosedStage(DealStage.LOST)).toBe(true);
    expect(isClosedStage(DealStage.NEGOTIATION)).toBe(false);
    expect(getAllowedNextStages(DealStage.WON)).toEqual([]);
    expect(getAllowedNextStages(DealStage.LOST)).toEqual([]);

    expect(() => assertValidStageTransition(DealStage.WON, DealStage.LOST)).toThrow(AppError);
    expect(() => assertValidStageTransition(DealStage.LOST, DealStage.NEW_OPPORTUNITY)).toThrow(
      AppError,
    );
  });

  it('rejects transitioning to the same stage', () => {
    expect(() =>
      assertValidStageTransition(DealStage.IN_DISCUSSION, DealStage.IN_DISCUSSION),
    ).toThrow(AppError);
  });

  it('sets closedAt only for WON and LOST', () => {
    const now = new Date('2026-12-16T10:00:00Z');
    expect(computeClosedAt(DealStage.WON, now)).toEqual(now);
    expect(computeClosedAt(DealStage.LOST, now)).toEqual(now);
    expect(computeClosedAt(DealStage.NEGOTIATION, now)).toBeNull();
  });
});
