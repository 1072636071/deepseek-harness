import type { Volatile } from '@deepseek-ai/cordis'

/** Threshold overrides that apply to one route; an absent field means the user set no value. */
export interface CompactionThresholdPolicy {
  /** Window ratio at which compaction triggers, in `(0, 1]`. */
  readonly thresholdRatio?: number
  /** Absolute compaction trigger in tokens, overriding a ratio that would trigger later. */
  readonly maxThresholdTokens?: number
}

/** Route a policy read applies to. */
export interface CompactionThresholdTarget {
  /** Registered provider route of the request being measured. */
  provider: string
  /** Provider-owned model id of the request being measured. */
  model: string
}

/**
 * Plugin configuration: two independent user-level overrides, both live and
 * both without a default, so an unset field reports "no user value".
 */
export interface Config {
  /** User-chosen window ratio, read live; `undefined` means the user set none. */
  thresholdRatio: Volatile<number | undefined>
  /** User-chosen absolute token cap, read live; `undefined` means the user set none. */
  maxThresholdTokens: Volatile<number | undefined>
}
