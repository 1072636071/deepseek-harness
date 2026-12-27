// @vitest-environment jsdom
/**
 * The compaction threshold settings row: when it registers, what it writes, and
 * how a refused draft or a refused save reaches the user.
 *
 * The registration half mounts the real browser plugin on a slot-test runtime
 * and drives the served namespaces the Host describes. The form half drives the
 * controller directly over a stub scope, so the exact mutation a save sends is
 * the assertion rather than a rendered side effect.
 */

import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { LocaleRuntime } from '@deepseek-ai/dsh-client-locale/client'
import { createSnapshotStore } from '@deepseek-ai/dsh-client-store'
import {
  bindSnapshotSelector, SlotTestRuntime, stubConfigForm, type StubConfigForm,
} from '@deepseek-ai/dsh-client-test-runtime'
import type { SettingsPathOpView } from '@deepseek-ai/dsh-api-remotes/client'
import type { SettingsFieldState, SettingsFormShell } from '@deepseek-ai/dsh-client-ui-primitives/client'
import { apply, inject, NS } from '../src/client/index.ts'
import { en } from '../src/client/locales.ts'
import { ThresholdRow, type ThresholdRowProps } from '../src/client/ThresholdRow.tsx'
import {
  COMPACTION_THRESHOLD_NS, ThresholdRowController,
  type CompactionThresholdSettings, type ThresholdRowState,
} from '../src/client/threshold-row-controller.ts'
import { apply as hostApply } from '../src/index.ts'

const ROW = 'settings.general.group.display.item'
const t = (key: keyof typeof en) => en[key]

afterEach(cleanup)

/**
 * The shared configuration forms service, scripted down to the two members the
 * row reaches: the per-namespace form and the served-namespace watch.
 * @param served - namespaces the Host currently describes.
 */
function configFormsService(served: string[]) {
  let current = served
  const watches = new Set<() => void>()
  const form = stubConfigForm<CompactionThresholdSettings>()
  const service = {
    get: vi.fn((_namespace: string) => form.scope),
    whileServed: vi.fn((namespaces: readonly string[], register: (served: ReadonlySet<string>) => () => void) => {
      let off: (() => void) | undefined
      const sync = (): void => {
        const watched = namespaces.some(namespace => current.includes(namespace))
        if (watched && off === undefined) off = register(new Set(current))
        else if (!watched && off !== undefined) {
          off()
          off = undefined
        }
      }
      sync()
      watches.add(sync)
      return () => {
        watches.delete(sync)
        off?.()
        off = undefined
      }
    }),
  }
  return {
    service,
    form,
    /** Replace the described namespaces, as a Host settings document change does. */
    setServed: (next: string[]): void => {
      current = next
      for (const sync of [...watches]) sync()
    },
  }
}

/**
 * Mount the browser plugin on a slot-test runtime whose root declares the
 * General settings display group.
 * @param served - namespaces the Host currently describes.
 */
async function bench(served: string[]) {
  const runtime = await SlotTestRuntime.create()
  const locale = new LocaleRuntime(runtime.ctx)
  locale.setLocale('en')
  runtime.ctx.provide('locale', locale)
  runtime.slots.installLocale(locale)
  const configForms = configFormsService(served)
  runtime.ctx.provide('configForms', configForms.service as never)
  await runtime.declare({ [ROW]: { kind: 'list', scope: 'root' } })
  const plugin = await runtime.mount({ inject: [...inject], apply })
  return { runtime, locale, configForms, plugin, rows: () => runtime.slots.entries(ROW) }
}

/** Publish an accepted settings section, as the Host write answer would. */
function publish(host: StubConfigForm<CompactionThresholdSettings>, section: CompactionThresholdSettings, user: unknown = {}): void {
  host.publish({ status: 'ready', writable: true, revision: 1, value: section, base: section, user })
}

describe('compaction threshold row registration', () => {
  it('keeps the host Loader entry inert', () => {
    expect(hostApply).not.toThrow()
  })

  it('declares the services it uses', () => {
    expect(inject).toEqual(['slots', 'locale', 'configForms'])
  })

  it('registers the row while the namespace is served', async () => {
    const b = await bench([COMPACTION_THRESHOLD_NS])
    await vi.waitFor(() => { expect(b.rows()).toHaveLength(1) })

    expect(b.configForms.service.get).toHaveBeenCalledWith(COMPACTION_THRESHOLD_NS)
    expect(b.configForms.service.whileServed).toHaveBeenCalledWith([COMPACTION_THRESHOLD_NS], expect.any(Function))
    const entry = b.rows()[0]!
    expect(entry.options).toMatchObject({ id: 'compaction-threshold', order: 50 })
    expect(entry.locale).toBe(NS)
    expect(Object.keys((entry.inject as () => { hooks: object })().hooks)).toEqual(['thresholdRow'])
    await b.runtime.dispose()
  })

  it('registers nothing without the namespace', async () => {
    const b = await bench(['shell'])
    await vi.waitFor(() => { expect(b.configForms.service.whileServed).toHaveBeenCalled() })

    expect(b.rows()).toHaveLength(0)
    await b.runtime.dispose()
  })

  it('withdraws the row when the namespace stops being served', async () => {
    const b = await bench(['shell'])
    expect(b.rows()).toHaveLength(0)

    b.configForms.setServed([COMPACTION_THRESHOLD_NS])
    await vi.waitFor(() => { expect(b.rows()).toHaveLength(1) })

    b.configForms.setServed([])
    await vi.waitFor(() => { expect(b.rows()).toHaveLength(0) })
    await b.runtime.dispose()
  })

  it('collapses the row on teardown', async () => {
    const b = await bench([COMPACTION_THRESHOLD_NS])
    await vi.waitFor(() => { expect(b.rows()).toHaveLength(1) })

    await b.plugin.dispose()

    expect(b.rows()).toHaveLength(0)
    await b.runtime.dispose()
  })
})

describe('compaction threshold row form', () => {
  /** A controller over a stub scope that has already accepted an empty section. */
  function card(section: CompactionThresholdSettings = {}, user: unknown = {}) {
    const host = stubConfigForm<CompactionThresholdSettings>()
    const controller = new ThresholdRowController(host.scope)
    publish(host, section, user)
    const face = controller.inject()
    return { host, controller, face, state: () => face.hooks.thresholdRow.getSnapshot() }
  }

  /** Make the stub scope answer writes the way each test needs. */
  function acceptWrites(host: StubConfigForm<CompactionThresholdSettings>): void {
    const section = (): Record<string, unknown> => ({ ...host.scope.getSnapshot().value })
    const layer = (): Record<string, unknown> => ({ ...host.scope.getSnapshot().user as object })
    host.mutate.mockImplementation((ops: readonly SettingsPathOpView[]) => {
      const value = { ...section() }
      const user = { ...layer() }
      for (const op of ops) {
        const field = op.path[0]!
        if (op.op === 'set') {
          value[field] = op.value
          user[field] = op.value
        } else {
          Reflect.deleteProperty(user, field)
          value[field] = (host.scope.getSnapshot().base as Record<string, unknown> | undefined)?.[field]
        }
      }
      host.publish({ value: value as CompactionThresholdSettings, user })
      return Promise.resolve(true)
    })
  }

  it('saves the typed ratio as one mutation', async () => {
    const { host, face, state } = card()
    acceptWrites(host)

    face.edit('thresholdRatio', '0.5')
    expect(state()).toMatchObject({ dirty: true, invalid: false })
    face.save()
    await vi.waitFor(() => { expect(state().saving).toBe(false) })

    expect(host.mutate).toHaveBeenCalledOnce()
    expect(host.mutate).toHaveBeenCalledWith([{ op: 'set', path: ['thresholdRatio'], value: 0.5 }], 1)
    expect(host.set).not.toHaveBeenCalled()
    expect(state().dirty).toBe(false)
  })

  it('saves the typed maximum as one mutation', async () => {
    const { host, face, state } = card()
    acceptWrites(host)

    face.edit('maxThresholdTokens', '400000')
    face.save()
    await vi.waitFor(() => { expect(state().saving).toBe(false) })

    expect(host.mutate).toHaveBeenCalledOnce()
    expect(host.mutate).toHaveBeenCalledWith([{ op: 'set', path: ['maxThresholdTokens'], value: 400000 }], 1)
  })

  it('blocks saving a non-numeric ratio', async () => {
    const { host, face, state } = card()

    face.edit('thresholdRatio', 'abc')

    expect(state().thresholdRatio).toMatchObject({ text: 'abc', invalid: true })
    expect(state()).toMatchObject({ dirty: true, invalid: true })
    face.save()
    await Promise.resolve()
    expect(host.mutate).not.toHaveBeenCalled()
  })

  it('blocks saving a fractional maximum', async () => {
    const { host, face, state } = card()

    face.edit('maxThresholdTokens', '1.5')

    expect(state().maxThresholdTokens).toMatchObject({ text: '1.5', invalid: true })
    expect(state()).toMatchObject({ dirty: true, invalid: true })
    face.save()
    await Promise.resolve()
    expect(host.mutate).not.toHaveBeenCalled()
  })

  it('blocks saving a ratio above one', async () => {
    const { host, face, state } = card()

    face.edit('thresholdRatio', '1.2')

    expect(state().thresholdRatio.invalid).toBe(true)
    expect(state().invalid).toBe(true)
    face.save()
    await Promise.resolve()
    expect(host.mutate).not.toHaveBeenCalled()
    // Zero compacts every request, so it is a draft boundary rather than a value.
    face.edit('thresholdRatio', '0')
    expect(state().thresholdRatio.invalid).toBe(true)
  })

  it('resets an overridden field', async () => {
    const { host, face, state } = card({ thresholdRatio: 0.5 }, { thresholdRatio: 0.5 })
    acceptWrites(host)

    expect(state().thresholdRatio).toMatchObject({ text: '0.5', overridden: true })
    face.resetField('thresholdRatio')
    face.save()
    await vi.waitFor(() => { expect(state().saving).toBe(false) })

    expect(host.mutate).toHaveBeenCalledOnce()
    expect(host.mutate).toHaveBeenCalledWith([{ op: 'unset', path: ['thresholdRatio'] }], 1)
    expect(state().thresholdRatio.overridden).toBe(false)
  })

  it('saves both fields in one mutation', async () => {
    const { host, face, state } = card()
    acceptWrites(host)

    face.edit('thresholdRatio', '0.5')
    face.edit('maxThresholdTokens', '400000')
    face.save()
    await vi.waitFor(() => { expect(state().saving).toBe(false) })

    expect(host.mutate).toHaveBeenCalledOnce()
    expect(host.mutate).toHaveBeenCalledWith([
      { op: 'set', path: ['thresholdRatio'], value: 0.5 },
      { op: 'set', path: ['maxThresholdTokens'], value: 400000 },
    ], 1)
  })

  it('keeps the draft when the host refuses the save', async () => {
    const { host, face, state } = card()
    host.mutate.mockResolvedValue(false)

    face.edit('maxThresholdTokens', '400000')
    face.save()
    await vi.waitFor(() => { expect(state().saving).toBe(false) })

    expect(state()).toMatchObject({ failed: true, dirty: true })
    expect(state().maxThresholdTokens).toMatchObject({ text: '400000', invalid: false })
    expect(host.scope.getSnapshot().value).toEqual({})
  })
})

describe('compaction threshold row rendering', () => {
  const settled: SettingsFormShell = { available: true, writable: true, dirty: false, invalid: false, saving: false, failed: false }

  function field(text: string, rest: Partial<SettingsFieldState> = {}): SettingsFieldState {
    return { text, overridden: false, invalid: false, ...rest }
  }

  function renderRow(state: Partial<ThresholdRowState> = {}) {
    const store = createSnapshotStore<ThresholdRowState>({
      ...settled,
      thresholdRatio: field(''),
      maxThresholdTokens: field(''),
      ...state,
    })
    const actions = { edit: vi.fn(), resetField: vi.fn(), save: vi.fn(), discard: vi.fn() }
    const props = { ...actions, t, useThresholdRow: bindSnapshotSelector(store) } as ThresholdRowProps
    render(<ThresholdRow {...props} />)
    return { actions, store }
  }

  it('shows the invalid message under the field it refuses', () => {
    renderRow({ dirty: true, invalid: true, thresholdRatio: field('abc', { invalid: true }) })

    const input = screen.getByLabelText(en.ratio)
    const described = input.getAttribute('aria-describedby')
    expect(described).not.toBeNull()
    expect(document.getElementById(described!)?.textContent).toBe(en.ratioInvalid)
    expect(screen.getByRole('button', { name: en.save })).toHaveProperty('disabled', true)
  })

  it('says why a fractional token cap is refused', () => {
    renderRow({ dirty: true, invalid: true, maxThresholdTokens: field('1.5', { invalid: true }) })

    const input = screen.getByLabelText(en.maxTokens)
    const described = input.getAttribute('aria-describedby')
    expect(document.getElementById(described!)?.textContent).toBe(en.maxTokensInvalid)
    expect(screen.getByRole('button', { name: en.save })).toHaveProperty('disabled', true)
  })

  it('marks an overridden field and offers the reset control', () => {
    const { actions } = renderRow({ thresholdRatio: field('0.5', { overridden: true }) })

    expect(screen.getByText(en.overridden)).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: en.reset }))

    expect(actions.resetField).toHaveBeenCalledWith('thresholdRatio')
  })

  it('shows the save-failed copy and keeps the draft editable', () => {
    renderRow({ dirty: true, failed: true, maxThresholdTokens: field('400000') })

    expect(screen.getByRole('status').textContent).toBe(en.saveFailed)
    expect(screen.getByLabelText(en.maxTokens)).toHaveProperty('value', '400000')
  })

  it('disables both fields while the settings document is read-only', () => {
    renderRow({ writable: false })

    expect(screen.getByLabelText(en.ratio)).toHaveProperty('disabled', true)
    expect(screen.getByLabelText(en.maxTokens)).toHaveProperty('disabled', true)
  })

  it('says so while the namespace is not served', () => {
    renderRow({ available: false })

    expect(screen.getByRole('status').textContent).toBe(en.unavailable)
    expect(screen.queryByLabelText(en.ratio)).toBeNull()
  })
})

describe('compaction threshold package wiring', () => {
  const manifest = JSON.parse(readFileSync(resolve(import.meta.dirname, '../package.json'), 'utf8')) as {
    exports: Record<string, unknown>
    files: string[]
    dsh: { client: { platform: string } }
  }

  it('publishes the browser entry and its bundle file', () => {
    expect(manifest.exports['./client']).toBeDefined()
    expect(manifest.files).toContain('lib/client.js')
    expect(manifest.dsh.client.platform).toBe('web')
  })

  it('is declared by the web-app bundle patch and manifest', () => {
    const patch = readFileSync(resolve(import.meta.dirname, '../../../bundle/web-app/cordis.patch.yml'), 'utf8')
    const bundle = JSON.parse(readFileSync(resolve(import.meta.dirname, '../../../bundle/web-app/package.json'), 'utf8')) as {
      dependencies: Record<string, string>
    }
    expect(patch).toContain('@deepseek-ai/dsh-client-ui-settings-compaction-threshold')
    expect(bundle.dependencies).toHaveProperty('@deepseek-ai/dsh-client-ui-settings-compaction-threshold')
  })
})
