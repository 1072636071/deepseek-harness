/** The compaction threshold settings row: the window ratio and the absolute token cap. */

import { useCallback } from 'react'
import { SettingsForm, SettingsValueField } from '@deepseek-ai/dsh-client-ui-primitives/client'
import type { InjectFace, PropsLocale, PropsRuntime } from '@deepseek-ai/dsh-client-ui-slots/client'
import { formLabels, type CompactionThresholdLocaleKey } from './locales.ts'
import type { CompactionThresholdSettings, ThresholdRowFace, ThresholdRowState } from './threshold-row-controller.ts'
import css from './ThresholdRow.module.css'

/** Props the renderer binds for the threshold row. */
export type ThresholdRowProps =
  PropsRuntime<'settings.general.group.display.item'>
  & PropsLocale<'compaction-threshold'>
  & InjectFace<ThresholdRowFace>

type FieldName = keyof CompactionThresholdSettings

/** Per-field dictionary keys and input identifier, in render order. */
const FIELDS: readonly {
  readonly field: FieldName
  readonly id: string
  readonly labelKey: CompactionThresholdLocaleKey
  readonly hintKey: CompactionThresholdLocaleKey
  readonly placeholderKey: CompactionThresholdLocaleKey
  readonly invalidKey: CompactionThresholdLocaleKey
}[] = [
  {
    field: 'thresholdRatio',
    id: 'plugin-config-compaction-threshold-ratio',
    labelKey: 'ratio',
    hintKey: 'ratioHint',
    placeholderKey: 'ratioPlaceholder',
    invalidKey: 'ratioInvalid',
  },
  {
    field: 'maxThresholdTokens',
    id: 'plugin-config-compaction-threshold-tokens',
    labelKey: 'maxTokens',
    hintKey: 'maxTokensHint',
    placeholderKey: 'maxTokensPlaceholder',
    invalidKey: 'maxTokensInvalid',
  },
]

/**
 * Render the threshold row: its heading, the two staged fields, and one save.
 * @param props - locale copy, the form snapshot, and its actions.
 * @returns the General settings row.
 */
export function ThresholdRow(props: ThresholdRowProps) {
  const { t, edit, resetField } = props
  const state: ThresholdRowState = props.useThresholdRow(snapshot => snapshot)
  const onEditRatio = useCallback((text: string): void => { edit('thresholdRatio', text) }, [edit])
  const onResetRatio = useCallback((): void => { resetField('thresholdRatio') }, [resetField])
  const onEditMaxTokens = useCallback((text: string): void => { edit('maxThresholdTokens', text) }, [edit])
  const onResetMaxTokens = useCallback((): void => { resetField('maxThresholdTokens') }, [resetField])
  const edits: Record<FieldName, { onEdit: (text: string) => void; onReset: () => void }> = {
    thresholdRatio: { onEdit: onEditRatio, onReset: onResetRatio },
    maxThresholdTokens: { onEdit: onEditMaxTokens, onReset: onResetMaxTokens },
  }
  const disabled = !state.writable
  return (
    <div className={css.row}>
      <div className={css.title}>{t('title')}</div>
      <div className={css.description}>{t('description')}</div>
      <SettingsForm labels={formLabels(t)} state={state} onSave={props.save} onDiscard={props.discard}>
        {FIELDS.map(entry => (
          <SettingsValueField
            key={entry.field}
            id={entry.id}
            label={t(entry.labelKey)}
            hint={t(entry.hintKey)}
            placeholder={t(entry.placeholderKey)}
            overriddenLabel={t('overridden')}
            resetLabel={t('reset')}
            invalidLabel={t(entry.invalidKey)}
            numeric
            disabled={disabled}
            {...state[entry.field]}
            onEdit={edits[entry.field].onEdit}
            onReset={edits[entry.field].onReset}
          />
        ))}
      </SettingsForm>
    </div>
  )
}
