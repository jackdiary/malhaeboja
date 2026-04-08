import { ValidationError } from '../../utils/validation';

export type EnrichmentFailureReason =
  | 'quota_exceeded'
  | 'rate_limited'
  | 'service_unavailable'
  | 'unknown';

export class EnrichmentError extends ValidationError {
  constructor(
    issues: string[],
    public readonly reason: EnrichmentFailureReason = 'unknown',
  ) {
    super(issues);
    this.name = 'EnrichmentError';
  }
}

export function supportsManualFallback(reason: EnrichmentFailureReason): boolean {
  return true;
}
