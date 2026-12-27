/**
 * The compaction threshold row, browser half: the window ratio and the absolute
 * token cap over the `compaction-threshold` namespace the Host threshold policy
 * service registers. The row registers into General settings' display group
 * while the Host serves that namespace, so a deployment without the policy
 * service shows no trace of it.
 */

// Type-only: pulls the locale plugin's Context merge (ctx.locale).
import type {} from '@deepseek-ai/dsh-client-locale/client'
// Type-only: the ctx.configForms Context merge and the General settings slot
// declarations. Cross-plugin collaboration goes through the service, never a
// value import (client bundle purity gate).
import type {} from '@deepseek-ai/dsh-client-ui-settings/client'
import type {} from '@deepseek-ai/dsh-client-ui-renderer/client'
import type { Context as ClientContext } from '@deepseek-ai/cordis'
import { ThresholdRow } from './ThresholdRow.tsx'
import {
  COMPACTION_THRESHOLD_NS, ThresholdRowController,
  type CompactionThresholdSettings, type ThresholdRowFace,
} from './threshold-row-controller.ts'
import { en, ja, es, fr, de, ru, pt, zh, type CompactionThresholdLocaleKey } from './locales.ts'

export type { ThresholdRowProps } from './ThresholdRow.tsx'
export type { CompactionThresholdSettings, ThresholdRowFace, ThresholdRowState } from './threshold-row-controller.ts'
export type { CompactionThresholdLocaleKey } from './locales.ts'

declare module '@deepseek-ai/dsh-client-ui-slots/client' {
  interface LocaleNamespaceMap {
    /** Compaction threshold settings row copy. */
    'compaction-threshold': CompactionThresholdLocaleKey
  }
}

/** Dictionary namespace owned by this plugin. */
export const NS = 'compaction-threshold'

/** Required services (cordis fiber inject). */
export const inject = ['slots', 'locale', 'configForms']

/**
 * Mount the threshold row while the Host serves its namespace.
 * @param ctx - the browser plugin context.
 */
export function apply(ctx: ClientContext): void {
  ctx.effect(() => ctx.locale.register(NS, { zh, en, ja, es, fr, de, ru, pt }), 'ui-settings-compaction-threshold: dictionaries')
  const controller = new ThresholdRowController(ctx.configForms.get<CompactionThresholdSettings>(COMPACTION_THRESHOLD_NS))
  ctx.effect(() => () => { controller.dispose() }, 'ui-settings-compaction-threshold: form subscription')
  const face = (): ThresholdRowFace => controller.inject()
  ctx.effect(() => ctx.configForms.whileServed([COMPACTION_THRESHOLD_NS], () => ctx.slots.inject('settings.general.group.display.item', () =>
    ctx.slots.register({
      name: 'settings.general.group.display.item',
      id: COMPACTION_THRESHOLD_NS,
      order: 50,
      locale: NS,
      inject: face,
    }, ThresholdRow))), 'ui-settings-compaction-threshold: settings row')
}
