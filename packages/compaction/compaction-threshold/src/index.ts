/**
 * User-level compaction threshold policy service.
 *
 * @module @deepseek-ai/dsh-compaction-threshold
 */

import { Context, Service } from '@deepseek-ai/cordis'
import z from '@deepseek-ai/schemastery'
import { MaxThresholdTokensError, ThresholdRatioError } from './errors.ts'
import type { CompactionThresholdPolicy, CompactionThresholdTarget, Config } from './types.ts'

export { MaxThresholdTokensError, ThresholdRatioError } from './errors.ts'
export type { CompactionThresholdPolicy, CompactionThresholdTarget, Config } from './types.ts'

declare module '@deepseek-ai/cordis' {
  interface Context {
    /** User-level compaction threshold overrides read by compaction backends. */
    compactionThreshold: CompactionThreshold
  }
}

/**
 * Supplies the user's threshold overrides to whichever compaction backend asks.
 * Both fields are optional and unset by default, so a deployment that never
 * writes them keeps the backend's own thresholds. Reads sample the live Config
 * references and never cache, so a Settings write applies to the next read.
 */
export class CompactionThreshold extends Service {
  static Config = z.object({
    thresholdRatio: z.number().min(0).max(1).volatile(),
    maxThresholdTokens: z.number().step(1).min(1).volatile(),
  })

  private readonly config: Config

  /**
   * Reject out-of-range values at load, where the deployment can still be fixed.
   * @param ctx - owning context; the service registers as `ctx.compactionThreshold`.
   * @param config - schema-validated Config whose two fields stay live references.
   * @throws {@link ThresholdRatioError} or {@link MaxThresholdTokensError}.
   */
  constructor(ctx: Context, config: Config) {
    super(ctx, 'compactionThreshold')
    const thresholdRatio = config.thresholdRatio.get()
    if (thresholdRatio !== undefined && !(Number.isFinite(thresholdRatio) && thresholdRatio > 0 && thresholdRatio <= 1)) {
      throw new ThresholdRatioError(thresholdRatio)
    }
    const maxThresholdTokens = config.maxThresholdTokens.get()
    if (maxThresholdTokens !== undefined && !(Number.isInteger(maxThresholdTokens) && maxThresholdTokens > 0)) {
      throw new MaxThresholdTokensError(maxThresholdTokens)
    }
    this.config = config
  }

  /**
   * Report the overrides in force for one route.
   * @param _target - route being measured; reserved for per-model overrides and unused today.
   * @returns a frozen policy holding only the fields the user set, empty when neither is set.
   */
  policyFor(_target: CompactionThresholdTarget): CompactionThresholdPolicy {
    const thresholdRatio = this.config.thresholdRatio.get()
    const maxThresholdTokens = this.config.maxThresholdTokens.get()
    return Object.freeze({
      ...thresholdRatio === undefined ? {} : { thresholdRatio },
      ...maxThresholdTokens === undefined ? {} : { maxThresholdTokens },
    })
  }
}

export default CompactionThreshold
