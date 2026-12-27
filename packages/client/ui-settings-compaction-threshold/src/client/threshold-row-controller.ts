/**
 * The compaction threshold row's staged form over the `compaction-threshold`
 * settings namespace.
 *
 * A draft that is not a value the field accepts blocks the save instead of
 * being dropped, so a typo never becomes a silent unset. An empty draft is not
 * an error: it stages a clear, which saving writes as an unset path operation.
 */

import type { SnapshotStore } from '@deepseek-ai/dsh-client-store'
import {
  SettingsFormModel,
  type SettingsFieldSpec, type SettingsFieldState, type SettingsFormActions, type SettingsFormScope,
  type SettingsFormShell,
} from '@deepseek-ai/dsh-client-ui-primitives/client'

/**
 * Namespace of the threshold policy's user-owned settings. Spelled here rather
 * than imported: a client package must not depend on a Host package.
 */
export const COMPACTION_THRESHOLD_NS = 'compaction-threshold'

/** The threshold fields this row edits; both are optional, and absent means unset. */
export interface CompactionThresholdSettings {
  /** Fraction of the model window at which compaction triggers. */
  thresholdRatio?: number
  /** Absolute trigger point in tokens. */
  maxThresholdTokens?: number
}

/** What the row renders. */
export interface ThresholdRowState extends SettingsFormShell {
  /** Window ratio field. */
  thresholdRatio: SettingsFieldState
  /** Absolute token cap field. */
  maxThresholdTokens: SettingsFieldState
}

/** The registration-side face the row's slot entry injects. */
export interface ThresholdRowFace extends SettingsFormActions {
  hooks: {
    /** Row snapshot bound by the renderer as useThresholdRow. */
    thresholdRow: SnapshotStore<ThresholdRowState>
  }
}

/**
 * A ratio field accepting drafts in `(0, 1]`.
 * `settingsNumberField` only rejects non-numbers, so the range is stated here.
 * @param field - field name inside the namespace section.
 * @returns the field's conversion spec.
 */
function ratioField(field: keyof CompactionThresholdSettings): SettingsFieldSpec {
  return {
    field,
    format: value => typeof value === 'number' ? String(value) : '',
    parse: (text) => {
      const trimmed = text.trim()
      if (trimmed === '') return { kind: 'clear' }
      const parsed = Number(trimmed)
      return Number.isFinite(parsed) && parsed > 0 && parsed <= 1 ? { kind: 'set', value: parsed } : undefined
    },
  }
}

/**
 * A token-cap field accepting positive integer drafts.
 * `settingsNumberField` admits `1.5`, which the Host rejects, so the integer
 * rule is stated here where the user can still see why the draft is refused.
 * @param field - field name inside the namespace section.
 * @returns the field's conversion spec.
 */
function tokenCapField(field: keyof CompactionThresholdSettings): SettingsFieldSpec {
  return {
    field,
    format: value => typeof value === 'number' ? String(value) : '',
    parse: (text) => {
      const trimmed = text.trim()
      if (trimmed === '') return { kind: 'clear' }
      const parsed = Number(trimmed)
      return Number.isSafeInteger(parsed) && parsed > 0 && !Object.is(parsed, -0) ? { kind: 'set', value: parsed } : undefined
    },
  }
}

/** Bridges the `compaction-threshold` scope onto the row's staged form. */
export class ThresholdRowController {
  private readonly form: SettingsFormModel<CompactionThresholdSettings>
  private readonly store: SnapshotStore<ThresholdRowState>

  /** @param scope - the bound settings scope for the `compaction-threshold` namespace. */
  constructor(scope: SettingsFormScope<CompactionThresholdSettings>) {
    this.form = new SettingsFormModel(scope, [ratioField('thresholdRatio'), tokenCapField('maxThresholdTokens')])
    this.store = this.form.bind(() => this.projection())
  }

  private projection(): ThresholdRowState {
    return {
      ...this.form.shell(),
      thresholdRatio: this.form.field('thresholdRatio'),
      maxThresholdTokens: this.form.field('maxThresholdTokens'),
    }
  }

  /**
   * Build the face the row's slot registration injects.
   * @returns the row's snapshot and its form actions.
   */
  inject(): ThresholdRowFace {
    return { hooks: { thresholdRow: this.store }, ...this.form.actions() }
  }

  /** Release accepted-value subscriptions. */
  dispose(): void { this.form.dispose() }
}
