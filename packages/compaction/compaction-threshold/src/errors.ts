/**
 * Load-time failures for the compaction threshold policy.
 *
 * @module @deepseek-ai/dsh-compaction-threshold/errors
 */

import { HarnessError } from '@deepseek-ai/dsh-error'

/** `HarnessError` code for a `thresholdRatio` outside `(0, 1]`. */
export const INVALID_THRESHOLD_RATIO = 'INVALID_THRESHOLD_RATIO'

/** `HarnessError` code for a `maxThresholdTokens` that is not a positive integer. */
export const INVALID_MAX_THRESHOLD_TOKENS = 'INVALID_MAX_THRESHOLD_TOKENS'

/** A `thresholdRatio` that would leave no room to trigger, or that is not a fraction. */
export class ThresholdRatioError extends HarnessError {
  /**
   * @param value - the rejected value as the deployment wrote it.
   */
  constructor(value: number) {
    super(
      `compaction-threshold: thresholdRatio (${String(value)}) must be a number in (0, 1]`,
      INVALID_THRESHOLD_RATIO,
    )
  }
}

/** A `maxThresholdTokens` that is not a positive whole number of tokens. */
export class MaxThresholdTokensError extends HarnessError {
  /**
   * @param value - the rejected value as the deployment wrote it.
   */
  constructor(value: number) {
    super(
      `compaction-threshold: maxThresholdTokens (${String(value)}) must be a positive integer`,
      INVALID_MAX_THRESHOLD_TOKENS,
    )
  }
}
