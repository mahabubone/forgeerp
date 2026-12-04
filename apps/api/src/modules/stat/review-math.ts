import { netTaxAmount, type TaxLine } from './statutory-math';

export type FilingStatus = 'DRAFT' | 'REVIEWED';
export type ReviewDecision = 'REVIEWED' | 'DRAFT';

export function canReview(
  current: string,
  decision: string,
  generatorId: string | undefined,
  actorId: string,
): current is FilingStatus {
  return (decision === 'REVIEWED' || decision === 'DRAFT') && current === 'DRAFT' && Boolean(generatorId) && generatorId !== actorId;
}

export function evidenceMatches(lines: TaxLine[], total: string): boolean {
  return netTaxAmount(lines) === total;
}
