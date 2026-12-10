// @vitest-environment jsdom
import { createSnapshotStore } from '@deepseek-ai/dsh-client-store'
/** Global panel rows, their pin choices, and DOM focus through the production slot renderer. */
import type { Context } from '@deepseek-ai/cordis'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, fireEvent, waitFor, within } from '@testing-library/react'
import type { RenderResult } from '@testing-library/react'
import { SlotTestRuntime } from '@deepseek-ai/dsh-client-test-runtime'
import { LocaleRuntime } from '@deepseek-ai/dsh-client-locale/client'
import { en as commonEn } from '@deepseek-ai/dsh-client-locale/src/locales/en.ts'
import { zh as commonZh } from '@deepseek-ai/dsh-client-locale/src/locales/zh.ts'
import { IconGlobeOutlineRegular } from '@deepseek-ai/dsh-client-ui-primitives/client'
import type { ILayout, MainPanelId } from '@deepseek-ai/dsh-client-ui-layout/client'
import type { PropsRenderSlots, PropsRuntime, SlotLabel } from '@deepseek-ai/dsh-client-ui-slots/client'
import type { TrackProductEvent } from '@deepseek-ai/dsh-client-product-analytics/client'
import { apply, inject } from '../src/client/index.ts'
import { zh as sidebarZh } from '../src/client/locales.ts'

declare module '@deepseek-ai/dsh-client-ui-slots/client' {
  interface LocaleNamespaceMap {
    'sidebar-panel-test': 'alpha'
  }
}

const ALPHA = 'sidebar-test-alpha' as MainPanelId
const BETA = 'sidebar-test-beta' as MainPanelId
const PLUGINS = 'plugins' as MainPanelId
const SCHEDULES = 'schedules' as MainPanelId
const runtimes = new Set<SlotTestRuntime>()

afterEach(async () => {
  try {
    for (const runtime of runtimes) await runtime.dispose()
  } finally {
    runtimes.clear()
    cleanup()
    localStorage.clear()
  }
})

async function bench(collapsed = false, track?: TrackProductEvent) {
  const runtime = await SlotTestRuntime.create()
  runtimes.add(runtime)
  const locale = new LocaleRuntime(runtime.ctx)
  locale.setLocale('en')
  const layout = {
    panelInfo: runtime.panelInfo,
    beginNavigation: vi.fn(() => new AbortController().signal),
    toggleSidebar: vi.fn(),
    selectPanel: vi.fn((activePanelId: MainPanelId | null) => { runtime.panelInfo.set({ activePanelId }) }),
    openRightbar: vi.fn(),
    closeRightbar: vi.fn(),
  } satisfies ILayout
  await runtime.mount({
    inject: ['slots'],
    apply(ctx: Context) {
      ctx.provide('shortcuts', { catalog: createSnapshotStore([]) } as never)
      ctx.provide('layout', layout)
      ctx.provide('uiWorkspace', { startSession: vi.fn() } as never)
      ctx.provide('locale', locale)
      if (track !== undefined) ctx.provide('productAnalytics', { track } as never)
      ctx.effect(() => locale.register('common', { zh: commonZh, en: commonEn }), 'panel test: common locale')
      ctx.effect(() => locale.register('sidebar-panel-test', {
        zh: { alpha: '甲面板' }, en: { alpha: 'Alpha panel' },
      }), 'panel test: panel locale')
      ctx.slots.installLocale(locale)
      ctx.slots.inject('main', () => ctx.slots.register({ name: 'main', key: 'conversation' }, () => (
        <p>Conversation content</p>
      )))
    },
  })
  function Frame({ usePanelInfo, renderSlot }: PropsRuntime<'root'> & PropsRenderSlots<'sidebar' | 'main'>) {
    const activePanelId = usePanelInfo(info => info.activePanelId)
    return (
      <>
        <aside>{renderSlot('sidebar', { collapsed, width: collapsed ? 56 : 300, drawer: false, animating: false })}</aside>
        <main>{renderSlot('main', {}, { entryKey: activePanelId ?? 'conversation' })}</main>
      </>
    )
  }
  await runtime.root.declare({
    sidebar: { kind: 'single', scope: 'root' },
    main: { kind: 'keyed', scope: 'root' },
  }, Frame)
  const sidebar = await runtime.mount({ inject: [...inject], apply })
  const view = runtime.renderRoot()
  return { runtime, locale, layout, sidebar, view }
}

/** A More menu occupant that exposes each owner callback as a plain button. */
function ProbeActions({ entries, onOpen, onPinnedChange, onDismiss }: PropsRuntime<'sidebar.panellist.actions'>) {
  return (
    <>
      {entries.map(entry => (
        <span key={entry.id}>
          <button type="button" role="menuitem" aria-current={entry.active ? 'page' : undefined}
            onClick={() => { onOpen(entry.id) }}>Open {entry.label}</button>
          <button type="button" role="menuitem" onClick={() => { onPinnedChange(entry.id, !entry.pinned) }}>
            {entry.pinned ? 'Unpin' : 'Pin'} {entry.label}
          </button>
        </span>
      ))}
      <button type="button" role="menuitem" onClick={onDismiss}>Dismiss</button>
    </>
  )
}

/** Requests a panel id that the test unregisters while the menu is open. */
function StaleOpen({ onOpen }: PropsRuntime<'sidebar.panellist.actions'>) {
  return <button type="button" role="menuitem" onClick={() => { onOpen(ALPHA) }}>Open removed panel</button>
}

/** Requests the official panels by id, including Plugins. */
function OfficialOpen({ onOpen }: PropsRuntime<'sidebar.panellist.actions'>) {
  return (
    <>
      <button type="button" role="menuitem" onClick={() => { onOpen(PLUGINS) }}>Open Plugins by id</button>
      <button type="button" role="menuitem" onClick={() => { onOpen(SCHEDULES) }}>Open Automation by id</button>
    </>
  )
}

async function mountProbeActions(runtime: SlotTestRuntime, id = 'probe', component = ProbeActions) {
  return runtime.mount({
    inject: ['slots'],
    apply(ctx: Context) {
      ctx.slots.inject('sidebar.panellist.actions', () => ctx.slots.register(
        { name: 'sidebar.panellist.actions', id }, component,
      ))
    },
  })
}

interface TestPanel {
  id: MainPanelId
  heading: string
  order?: number
  label?: SlotLabel
}

async function mountPanel(runtime: SlotTestRuntime, { heading, ...metadata }: TestPanel) {
  function Icon({ size, active }: PropsRuntime<'sidebar.panellist'>) {
    return (
      <span data-testid={`${metadata.id}-icon`} data-active={active}>
        <IconGlobeOutlineRegular size={size} />
      </span>
    )
  }
  function Body() {
    return (
      <section>
        <h1>{heading}</h1>
        <input aria-label={`${heading} input`} />
        <button type="button">{heading} action</button>
      </section>
    )
  }
  return runtime.mount({
    inject: ['slots'],
    apply(ctx: Context) {
      ctx.slots.inject('main', () => ctx.slots.register({ name: 'main', key: metadata.id }, Body))
      ctx.slots.inject('sidebar.panellist', () => ctx.slots.register({ name: 'sidebar.panellist', ...metadata }, Icon))
    },
  })
}

async function mountPanels(runtime: SlotTestRuntime, locale: LocaleRuntime, betaOrder = 10) {
  const t = locale.bind('sidebar-panel-test')
  const alpha = await mountPanel(runtime, { id: ALPHA, heading: 'Alpha content', label: () => t('alpha'), order: 20 })
  const beta = await mountPanel(runtime, { id: BETA, heading: 'Beta content', label: 'Beta panel', order: betaOrder })
  return { alpha, beta }
}

/** Open the More menu. */
function openMore(view: RenderResult, moreLabel = 'More') {
  fireEvent.click(view.getByRole('button', { name: moreLabel }))
  return within(view.getByRole('menu'))
}

/** Toggle one panel's pin from the open More menu. */
function togglePin(view: RenderResult, menuState: 'Pin' | 'Unpin', label: string) {
  fireEvent.click(within(view.getByRole('menu')).getByRole('menuitem', { name: `${menuState} ${label}` }))
}

/** Pin the named panels through the More menu so their rows join the navigation. */
function pinPanels(view: RenderResult, labels: readonly string[], moreLabel = 'More') {
  openMore(view, moreLabel)
  for (const label of labels) togglePin(view, 'Pin', label)
  fireEvent.click(within(view.getByRole('menu')).getByRole('menuitem', { name: 'Dismiss' }))
}

/** Unpin action names, which name their panel and so resemble row names in either locale. */
const UNPIN_PREFIXES = ['Unpin ', sidebarZh['panels.unpin'].replace('{name}', '')]

/** Accessible names of the navigation's rows, in render order, without each row's pin toggle. */
function rowNames(navigation: HTMLElement): (string | null)[] {
  return within(navigation).getAllByRole('button')
    .map(row => row.getAttribute('aria-label'))
    .filter(label => !UNPIN_PREFIXES.some(prefix => label?.startsWith(prefix)))
}

describe('sidebar global panels', () => {
  it('adds late registrations, removes each plugin contribution, and leaves no empty panel-list DOM', async () => {
    const { runtime, locale, view } = await bench()
    await mountProbeActions(runtime)
    expect(runtime.slots.entries('sidebar.panellist')).toEqual([])
    expect(view.queryByRole('navigation')).toBeNull()
    expect(view.container.querySelector('[data-slot="sidebar.panellist"]')).toBeNull()
    expect(view.getByText('Conversation content')).toBeTruthy()

    const { alpha, beta } = await mountPanels(runtime, locale)
    const navigation = await view.findByRole('navigation', { name: 'Global panels' })
    expect(rowNames(navigation)).toEqual(['More'])
    pinPanels(view, ['Beta panel', 'Alpha panel'])
    expect(rowNames(navigation)).toEqual(['Beta panel', 'Alpha panel', 'More'])
    fireEvent.click(within(navigation).getByRole('button', { name: 'Alpha panel' }))
    expect(view.getByRole('heading', { name: 'Alpha content' })).toBeTruthy()

    await alpha.dispose()
    await waitFor(() => {
      expect(within(navigation).queryByRole('button', { name: 'Alpha panel' })).toBeNull()
      expect(view.queryByRole('heading', { name: 'Alpha content' })).toBeNull()
    })
    expect(runtime.slots.entries('main').map(entry => entry.options.key)).toEqual(['conversation', BETA])
    fireEvent.click(within(navigation).getByRole('button', { name: 'Beta panel' }))
    expect(view.getByRole('heading', { name: 'Beta content' })).toBeTruthy()

    await beta.dispose()
    await waitFor(() => { expect(view.queryByRole('navigation')).toBeNull() })
    expect(view.queryByRole('heading', { name: 'Beta content' })).toBeNull()
    expect(view.container.querySelector('[data-slot="sidebar.panellist"]')).toBeNull()
    expect(runtime.slots.entries('sidebar.panellist')).toEqual([])
    expect(runtime.slots.entries('main').map(entry => entry.options.key)).toEqual(['conversation'])
  })

  it.each([false, true])('renders ordered rows, icon sizes, and tooltip labels with collapsed=%s', async (collapsed) => {
    const { runtime, locale, view } = await bench(collapsed)
    await mountProbeActions(runtime)
    await mountPanels(runtime, locale)
    const navigation = await view.findByRole('navigation', { name: 'Global panels' })
    pinPanels(view, ['Beta panel', 'Alpha panel'])
    expect(rowNames(navigation)).toEqual(['Beta panel', 'Alpha panel', 'More'])
    for (const [id, label] of [[BETA, 'Beta panel'], [ALPHA, 'Alpha panel']] as const) {
      const row = within(navigation).getByRole('button', { name: label })
      expect(row.getAttribute('aria-current')).toBeNull()
      expect(row.textContent).toBe(collapsed ? '' : label)
      expect(row.querySelectorAll('svg')).toHaveLength(1)
      const icon = within(row).getByTestId(`${id}-icon`)
      expect(icon.getAttribute('data-active')).toBe('false')
      expect(icon.querySelector('svg')?.getAttribute('width')).toBe(collapsed ? '18' : '16')
      expect(icon.querySelector('svg')?.getAttribute('height')).toBe(collapsed ? '18' : '16')
      act(() => { row.focus() })
      expect(document.activeElement).toBe(row)
      if (collapsed) expect(view.getByRole('tooltip').textContent).toBe(label)
      else expect(view.queryByRole('tooltip')).toBeNull()
      act(() => { row.blur() })
      expect(document.activeElement).not.toBe(row)
      expect(view.queryByRole('tooltip')).toBeNull()
    }
  })

  it('keeps registration order when panel rows have equal order', async () => {
    const { runtime, locale, view } = await bench()
    await mountProbeActions(runtime)
    await mountPanels(runtime, locale, 20)
    const navigation = await view.findByRole('navigation', { name: 'Global panels' })
    pinPanels(view, ['Beta panel', 'Alpha panel'])
    expect(rowNames(navigation)).toEqual(['Alpha panel', 'Beta panel', 'More'])
  })

  it('selects registered main content and keeps a repeated selection active', async () => {
    const { runtime, locale, layout, view } = await bench()
    await mountProbeActions(runtime)
    await mountPanels(runtime, locale)
    const navigation = await view.findByRole('navigation', { name: 'Global panels' })
    pinPanels(view, ['Beta panel', 'Alpha panel'])
    const alpha = within(navigation).getByRole('button', { name: 'Alpha panel' })
    const beta = within(navigation).getByRole('button', { name: 'Beta panel' })
    fireEvent.click(alpha)
    expect(layout.selectPanel).toHaveBeenLastCalledWith(ALPHA)
    expect(runtime.panelInfo.getSnapshot()).toEqual({ activePanelId: ALPHA })
    expect(alpha.getAttribute('aria-current')).toBe('page')
    expect(beta.getAttribute('aria-current')).toBeNull()
    expect(within(alpha).getByTestId(`${ALPHA}-icon`).getAttribute('data-active')).toBe('true')
    expect(view.getByRole('heading', { name: 'Alpha content' })).toBeTruthy()
    expect(view.queryByRole('heading', { name: 'Beta content' })).toBeNull()

    fireEvent.click(alpha)
    expect(layout.selectPanel).toHaveBeenLastCalledWith(ALPHA)
    expect(alpha.getAttribute('aria-current')).toBe('page')
    expect(view.getByRole('heading', { name: 'Alpha content' })).toBeTruthy()

    fireEvent.click(beta)
    expect(layout.selectPanel).toHaveBeenLastCalledWith(BETA)
    expect(runtime.panelInfo.getSnapshot()).toEqual({ activePanelId: BETA })
    expect(alpha.getAttribute('aria-current')).toBeNull()
    expect(beta.getAttribute('aria-current')).toBe('page')
    expect(within(alpha).getByTestId(`${ALPHA}-icon`).getAttribute('data-active')).toBe('false')
    expect(within(beta).getByTestId(`${BETA}-icon`).getAttribute('data-active')).toBe('true')
    expect(view.queryByRole('heading', { name: 'Alpha content' })).toBeNull()
    expect(view.getByRole('heading', { name: 'Beta content' })).toBeTruthy()
  })

  it('refreshes locale labels without re-registering icons or changing plain labels', async () => {
    const { runtime, locale, view } = await bench()
    await mountProbeActions(runtime)
    await mountPanels(runtime, locale)
    const navigation = await view.findByRole('navigation', { name: 'Global panels' })
    pinPanels(view, ['Alpha panel', 'Beta panel'])
    const entries = runtime.slots.entries('sidebar.panellist')
    act(() => { locale.setLocale('zh') })
    await waitFor(() => {
      expect(within(navigation).getByRole('button', { name: '甲面板' }).textContent).toBe('甲面板')
    })
    expect(within(navigation).getByRole('button', { name: 'Beta panel' }).textContent).toBe('Beta panel')
    expect(runtime.slots.entries('sidebar.panellist')).toBe(entries)
    fireEvent.click(within(navigation).getByRole('button', { name: '更多' }))
    expect(within(view.getByRole('menu')).getByRole('menuitem', { name: 'Unpin 甲面板' })).toBeTruthy()
  })

  it('uses an omitted label and order as the panel id and order zero', async () => {
    const { runtime, view } = await bench()
    await mountProbeActions(runtime)
    await mountPanel(runtime, { id: ALPHA, heading: 'Alpha content', label: 'Alpha panel', order: 20 })
    await mountPanel(runtime, { id: BETA, heading: 'Beta content' })
    const navigation = await view.findByRole('navigation', { name: 'Global panels' })
    pinPanels(view, ['Alpha panel', BETA])
    expect(rowNames(navigation)).toEqual([BETA, 'Alpha panel', 'More'])
    fireEvent.click(within(navigation).getByRole('button', { name: BETA }))
    expect(view.getByRole('heading', { name: 'Beta content' })).toBeTruthy()
  })

  it.each([false, true])('keeps main selection while DOM focus moves between controls with collapsed=%s', async (collapsed) => {
    const { runtime, locale, layout, view } = await bench(collapsed)
    await mountProbeActions(runtime)
    await mountPanels(runtime, locale)
    const navigation = await view.findByRole('navigation', { name: 'Global panels' })
    pinPanels(view, ['Beta panel', 'Alpha panel'])
    const alpha = within(navigation).getByRole('button', { name: 'Alpha panel' })
    const beta = within(navigation).getByRole('button', { name: 'Beta panel' })
    act(() => { alpha.focus() })
    expect(document.activeElement).toBe(alpha)
    expect(runtime.panelInfo.getSnapshot()).toEqual({ activePanelId: null })
    expect(alpha.getAttribute('aria-current')).toBeNull()
    expect(layout.selectPanel).not.toHaveBeenCalled()
    fireEvent.click(alpha)
    const selected = runtime.panelInfo.getSnapshot()
    const textbox = view.getByRole('textbox', { name: 'Alpha content input' })
    const action = view.getByRole('button', { name: 'Alpha content action' })
    for (const target of [textbox, action, beta, alpha]) {
      act(() => { target.focus() })
      expect(document.activeElement).toBe(target)
      expect(runtime.panelInfo.getSnapshot()).toBe(selected)
      expect(alpha.getAttribute('aria-current')).toBe('page')
      expect(beta.getAttribute('aria-current')).toBeNull()
      expect(view.getByRole('heading', { name: 'Alpha content' })).toBeTruthy()
      expect(view.queryByRole('heading', { name: 'Beta content' })).toBeNull()
    }
    expect(layout.selectPanel).toHaveBeenCalledExactlyOnceWith(ALPHA)
  })

  it('disposes the sidebar while retaining independently owned main panel bodies', async () => {
    const { runtime, locale, sidebar, view } = await bench()
    await mountProbeActions(runtime)
    await mountPanels(runtime, locale)
    pinPanels(view, ['Alpha panel'])
    fireEvent.click(await view.findByRole('button', { name: 'Alpha panel' }))
    await sidebar.dispose()
    expect(view.queryByRole('navigation')).toBeNull()
    expect(runtime.slots.spec('sidebar.panellist')).toBeUndefined()
    expect(runtime.slots.entries('sidebar.panellist')).toEqual([])
    expect(view.getByRole('heading', { name: 'Alpha content' })).toBeTruthy()
    act(() => { locale.setLocale('zh') })
    expect(view.queryByRole('navigation')).toBeNull()
    await runtime.mount({ inject: [...inject], apply })
    const navigation = await view.findByRole('navigation', { name: '全局面板' })
    // The pinned id survives the sidebar reload through localStorage.
    expect(rowNames(navigation)).toEqual(['甲面板', '更多'])
    const restored = await view.findByRole('button', { name: '甲面板' })
    expect(restored.getAttribute('aria-current')).toBe('page')
    const icon = within(restored).getByTestId(`${ALPHA}-icon`)
    expect(icon.getAttribute('data-active')).toBe('true')
    expect(icon.querySelector('svg')?.getAttribute('width')).toBe('16')
    expect(runtime.slots.entries('sidebar.panellist').map(entry => entry.options.id)).toEqual([BETA, ALPHA])
  })
})

describe('sidebar launcher pins', () => {
  const PINS_KEY = 'dsh.slot.manual-order.sidebar.panellist.v2'
  const LEGACY_KEY = 'dsh.slot.manual-order.sidebar.panellist.v1'

  it('restores pinned rows from the v2 key and keeps toggles in sync', async () => {
    localStorage.setItem(PINS_KEY, JSON.stringify({ pinned: [PLUGINS] }))
    const { runtime, locale, view } = await bench()
    await mountProbeActions(runtime)
    await mountPanels(runtime, locale)
    await mountPanel(runtime, { id: PLUGINS, heading: 'Plugins content', label: 'Plugins', order: 0 })
    const navigation = await view.findByRole('navigation', { name: 'Global panels' })
    expect(rowNames(navigation)).toEqual(['Plugins', 'More'])
    const menu = openMore(view)
    expect(menu.getAllByRole('menuitem').map(row => row.textContent)).toEqual([
      'Open Plugins', 'Unpin Plugins', 'Open Beta panel', 'Pin Beta panel', 'Open Alpha panel', 'Pin Alpha panel', 'Dismiss',
    ])
    for (const label of ['Beta panel', 'Alpha panel']) togglePin(view, 'Pin', label)
    fireEvent.click(within(view.getByRole('menu')).getByRole('menuitem', { name: 'Dismiss' }))
    expect(rowNames(navigation)).toEqual(['Plugins', 'Beta panel', 'Alpha panel', 'More'])
    expect(localStorage.getItem(PINS_KEY)).toBe(JSON.stringify({ pinned: [PLUGINS, BETA, ALPHA] }))
    expect(runtime.slots.entries('main').map(entry => entry.options.key)).toEqual(['conversation', ALPHA, BETA, PLUGINS])
  })

  it('ignores the legacy v1 unpinned list without writing the v2 key', async () => {
    localStorage.setItem(LEGACY_KEY, JSON.stringify({ unpinned: [ALPHA, BETA, PLUGINS, 'removed-plugin'] }))
    const { runtime, locale, view } = await bench()
    await mountProbeActions(runtime)
    await mountPanels(runtime, locale)
    await mountPanel(runtime, { id: PLUGINS, heading: 'Plugins content', label: 'Plugins', order: 0 })
    const navigation = await view.findByRole('navigation', { name: 'Global panels' })
    expect(rowNames(navigation)).toEqual(['More'])
    expect(localStorage.getItem(PINS_KEY)).toBeNull()
  })

  it('keeps pinned rows when the actions list empties', async () => {
    const { runtime, locale, view } = await bench()
    const probe = await mountProbeActions(runtime)
    await mountPanels(runtime, locale)
    const navigation = await view.findByRole('navigation', { name: 'Global panels' })
    pinPanels(view, ['Beta panel'])
    expect(rowNames(navigation)).toEqual(['Beta panel', 'More'])
    // The row's own pin toggle leaves with More; every panel then shows again.
    await probe.dispose()
    await waitFor(() => { expect(rowNames(navigation)).toEqual(['Beta panel', 'Alpha panel']) })
  })

  it('shows More and pinned rows only while the actions list has registrations', async () => {
    const { runtime, locale, view } = await bench()
    const probe = await mountProbeActions(runtime)
    expect(view.queryByRole('navigation')).toBeNull()
    await mountPanels(runtime, locale)
    const navigation = await view.findByRole('navigation', { name: 'Global panels' })
    expect(rowNames(navigation)).toEqual(['More'])
    pinPanels(view, ['Beta panel'])
    expect(within(navigation).getAllByRole('button').map(row => row.getAttribute('aria-label')))
      .toEqual(['Beta panel', 'Unpin Beta panel from sidebar', 'More'])
    fireEvent.click(within(navigation).getByRole('button', { name: 'Unpin Beta panel from sidebar' }))
    expect(within(navigation).queryByRole('button', { name: 'Beta panel' })).toBeNull()
    expect(document.activeElement).toBe(within(navigation).getByRole('button', { name: 'More' }))
    // Without a More occupant nothing could pin a panel, so every row shows again.
    await probe.dispose()
    await waitFor(() => { expect(within(navigation).queryByRole('button', { name: 'More' })).toBeNull() })
    expect(within(navigation).getAllByRole('button').map(row => row.getAttribute('aria-label'))).toEqual(['Beta panel', 'Alpha panel'])
    await mountProbeActions(runtime)
    await waitFor(() => { expect(within(navigation).queryByRole('button', { name: 'Alpha panel' })).toBeNull() })
    expect(within(navigation).getByRole('button', { name: 'More' })).toBeTruthy()
  })

  it.each([false, true])('opens, pins, and dismisses through the More menu with collapsed=%s', async (collapsed) => {
    const { runtime, locale, layout, view } = await bench(collapsed)
    await mountProbeActions(runtime)
    await mountPanels(runtime, locale)
    await mountPanel(runtime, { id: PLUGINS, heading: 'Plugins content', label: 'Plugins', order: 0 })
    const navigation = await view.findByRole('navigation', { name: 'Global panels' })
    const more = await within(navigation).findByRole('button', { name: 'More' })
    expect(more.textContent).toBe(collapsed ? '' : 'More')
    expect(more.getAttribute('aria-haspopup')).toBe('menu')
    fireEvent.click(more)
    expect(more.getAttribute('aria-expanded')).toBe('true')
    const menu = within(view.getByRole('menu'))
    expect(menu.getAllByRole('menuitem').map(row => row.textContent))
      .toEqual(['Open Plugins', 'Pin Plugins', 'Open Beta panel', 'Pin Beta panel', 'Open Alpha panel', 'Pin Alpha panel', 'Dismiss'])
    expect(within(navigation).queryByRole('button', { name: 'Alpha panel' })).toBeNull()

    fireEvent.click(menu.getByRole('menuitem', { name: 'Open Alpha panel' }))
    expect(layout.selectPanel).toHaveBeenLastCalledWith(ALPHA)
    expect(view.getByRole('heading', { name: 'Alpha content' })).toBeTruthy()
    expect(menu.getByRole('menuitem', { name: 'Open Alpha panel' }).getAttribute('aria-current')).toBe('page')
    act(() => { layout.selectPanel(BETA) })
    await waitFor(() => {
      expect(menu.getByRole('menuitem', { name: 'Open Alpha panel' }).hasAttribute('aria-current')).toBe(false)
      expect(menu.getByRole('menuitem', { name: 'Open Beta panel' }).getAttribute('aria-current')).toBe('page')
    })

    fireEvent.click(menu.getByRole('menuitem', { name: 'Pin Alpha panel' }))
    const alphaRow = await within(navigation).findByRole('button', { name: 'Alpha panel' })
    expect(alphaRow.getAttribute('aria-current')).toBeNull()
    expect(localStorage.getItem(PINS_KEY)).toBe(JSON.stringify({ pinned: [ALPHA] }))
    expect(localStorage.getItem(LEGACY_KEY)).toBeNull()
    // Re-pinning keeps each row in panel order: the pin list only decides membership.
    fireEvent.click(menu.getByRole('menuitem', { name: 'Pin Beta panel' }))
    await within(navigation).findByRole('button', { name: 'Beta panel' })
    expect(rowNames(navigation)).toEqual(['Beta panel', 'Alpha panel', 'More'])
    fireEvent.click(menu.getByRole('menuitem', { name: 'Unpin Beta panel' }))
    fireEvent.click(menu.getByRole('menuitem', { name: 'Pin Beta panel' }))
    await waitFor(() => {
      expect(rowNames(navigation)).toEqual(['Beta panel', 'Alpha panel', 'More'])
    })
    expect(localStorage.getItem(PINS_KEY)).toBe(JSON.stringify({ pinned: [ALPHA, BETA] }))
    fireEvent.click(menu.getByRole('menuitem', { name: 'Unpin Beta panel' }))
    await waitFor(() => {
      expect(within(navigation).queryByRole('button', { name: 'Beta panel' })).toBeNull()
    })
    expect(localStorage.getItem(PINS_KEY)).toBe(JSON.stringify({ pinned: [ALPHA] }))
    fireEvent.click(menu.getByRole('menuitem', { name: 'Unpin Alpha panel' }))
    await waitFor(() => { expect(within(navigation).queryByRole('button', { name: 'Alpha panel' })).toBeNull() })
    expect(localStorage.getItem(PINS_KEY)).toBe(JSON.stringify({ pinned: [] }))
    expect(view.getByRole('heading', { name: 'Beta content' })).toBeTruthy()

    fireEvent.click(menu.getByRole('menuitem', { name: 'Pin Alpha panel' }))
    await waitFor(() => { expect(within(navigation).getByRole('button', { name: 'Alpha panel' })).toBeTruthy() })
    fireEvent.click(menu.getByRole('menuitem', { name: 'Dismiss' }))
    expect(view.queryByRole('menu')).toBeNull()
    expect(more.getAttribute('aria-expanded')).toBe('false')
  })

  it('ignores an open request for a panel that is no longer registered', async () => {
    const { runtime, locale, layout, view } = await bench()
    await mountProbeActions(runtime)
    const { alpha } = await mountPanels(runtime, locale)
    await runtime.mount({
      inject: ['slots'],
      apply(ctx: Context) {
        ctx.slots.inject('sidebar.panellist.actions', () => ctx.slots.register(
          { name: 'sidebar.panellist.actions', id: 'stale' }, StaleOpen,
        ))
      },
    })
    fireEvent.click(await view.findByRole('button', { name: 'More' }))
    await alpha.dispose()
    fireEvent.click(view.getByRole('menuitem', { name: 'Open removed panel' }))
    expect(layout.selectPanel).not.toHaveBeenCalled()
  })
})

describe('sidebar entry click analytics', () => {
  const MORE_CLICK = ['sidebar_menu_click', { menu_name: 'more', position: 'sidebar' }]

  async function analyticsBench() {
    const track = vi.fn<TrackProductEvent>()
    const b = await bench(false, track)
    await mountProbeActions(b.runtime)
    await mountPanels(b.runtime, b.locale)
    await mountPanel(b.runtime, { id: PLUGINS, heading: 'Plugins content', label: 'Plugins', order: 0 })
    const schedules = await mountPanel(b.runtime, { id: SCHEDULES, heading: 'Automation content', label: 'Automation', order: 5 })
    const navigation = await b.view.findByRole('navigation', { name: 'Global panels' })
    return { ...b, track, schedules, navigation }
  }

  it('reports the Plugins and Automation rows and leaves other panel rows unreported', async () => {
    const { view, layout, track, navigation } = await analyticsBench()
    pinPanels(view, ['Plugins', 'Automation', 'Alpha panel', 'Beta panel'])
    track.mockClear()
    for (const name of ['Plugins', 'Automation', 'Alpha panel', 'Beta panel']) {
      fireEvent.click(within(navigation).getByRole('button', { name }))
    }
    expect(track.mock.calls).toEqual([
      ['sidebar_menu_click', { menu_name: 'plugin', position: 'sidebar' }],
      ['sidebar_menu_click', { menu_name: 'cron', position: 'sidebar' }],
    ])
    expect(layout.selectPanel.mock.calls).toEqual([[PLUGINS], [SCHEDULES], [ALPHA], [BETA]])
    expect(track.mock.invocationCallOrder[0]).toBeLessThan(layout.selectPanel.mock.invocationCallOrder[0]!)
  })

  it('reports every More button click, whether it opens or closes the menu', async () => {
    const { track, navigation } = await analyticsBench()
    const more = await within(navigation).findByRole('button', { name: 'More' })
    fireEvent.click(more)
    expect(more.getAttribute('aria-expanded')).toBe('true')
    fireEvent.click(more)
    expect(more.getAttribute('aria-expanded')).toBe('false')
    fireEvent.click(more)
    expect(track.mock.calls).toEqual([MORE_CLICK, MORE_CLICK, MORE_CLICK])
  })

  it('reports official panels opened from the More menu at the sidebar_more position', async () => {
    const { runtime, layout, track, navigation, view } = await analyticsBench()
    await mountProbeActions(runtime, 'official', OfficialOpen)
    fireEvent.click(await within(navigation).findByRole('button', { name: 'More' }))
    const menu = within(view.getByRole('menu'))
    fireEvent.click(menu.getByRole('menuitem', { name: 'Open Automation' }))
    fireEvent.click(menu.getByRole('menuitem', { name: 'Open Alpha panel' }))
    fireEvent.click(menu.getByRole('menuitem', { name: 'Open Plugins by id' }))
    expect(track.mock.calls).toEqual([
      MORE_CLICK,
      ['sidebar_menu_click', { menu_name: 'cron', position: 'sidebar_more' }],
      ['sidebar_menu_click', { menu_name: 'plugin', position: 'sidebar_more' }],
    ])
    expect(layout.selectPanel.mock.calls).toEqual([[SCHEDULES], [ALPHA], [PLUGINS]])
  })

  it('reports an official menu request whose panel unregistered without selecting it', async () => {
    const { runtime, layout, track, schedules, navigation, view } = await analyticsBench()
    await mountProbeActions(runtime, 'official', OfficialOpen)
    fireEvent.click(await within(navigation).findByRole('button', { name: 'More' }))
    await schedules.dispose()
    await waitFor(() => { expect(within(view.getByRole('menu')).queryByText('Open Automation')).toBeNull() })
    fireEvent.click(view.getByRole('menuitem', { name: 'Open Automation by id' }))
    expect(track).toHaveBeenLastCalledWith('sidebar_menu_click', { menu_name: 'cron', position: 'sidebar_more' })
    expect(layout.selectPanel).not.toHaveBeenCalled()
  })
})

/** Trailing content that names the row state it receives; its visible count is decorative and its text describes the row. */
function Count({ wide, active }: PropsRuntime<'sidebar.panellist.trailing'>) {
  return (
    <span data-testid="count" data-wide={wide} data-active={active}>
      <span aria-hidden="true">{wide ? '6' : '•'}</span>
      <span>6 waiting</span>
    </span>
  )
}

async function mountCount(runtime: SlotTestRuntime, id: MainPanelId) {
  return runtime.mount({
    inject: ['slots'],
    apply(ctx: Context) {
      ctx.slots.inject('sidebar.panellist.trailing', () => ctx.slots.register({ name: 'sidebar.panellist.trailing', id }, Count))
    },
  })
}

describe('sidebar panel trailing content', () => {
  it('shows a panel registration in its own row only, describing the row button, and follows the selection', async () => {
    const { runtime, locale, view } = await bench()
    await mountPanels(runtime, locale)
    await mountCount(runtime, ALPHA)

    const alpha = await view.findByRole('button', { name: 'Alpha panel' })
    const beta = view.getByRole('button', { name: 'Beta panel' })
    expect(alpha.getAttribute('aria-describedby')).not.toBeNull()
    const described = document.getElementById(alpha.getAttribute('aria-describedby') ?? '')
    expect(described?.textContent).toBe('66 waiting')
    expect(within(described as HTMLElement).getByTestId('count').dataset).toMatchObject({ wide: 'true', active: 'false' })
    expect(document.getElementById(beta.getAttribute('aria-describedby') ?? '')?.textContent).toBe('')
    expect(view.getAllByTestId('count')).toHaveLength(1)
    // The content sits inside the row button after its title; the slot wrappers are inline spans, so nesting stays valid.
    expect(alpha.contains(described)).toBe(true)
    expect(described?.previousElementSibling?.textContent).toBe('Alpha panel')
    const wrappers = [...(described?.querySelectorAll('[data-slot]') ?? [])]
    expect(wrappers.length).toBeGreaterThan(0)
    expect(wrappers.every(wrapper => wrapper.tagName === 'SPAN')).toBe(true)
    expect(described?.querySelector('div')).toBeNull()

    fireEvent.click(alpha)
    await waitFor(() => { expect(view.getByTestId('count').dataset.active).toBe('true') })
  })

  it('tells the collapsed rail it is not wide', async () => {
    const { runtime, locale, view } = await bench(true)
    await mountPanels(runtime, locale)
    await mountCount(runtime, BETA)

    await waitFor(() => { expect(view.getByTestId('count').dataset.wide).toBe('false') })
  })

  it('removes the content when its registering fiber is disposed', async () => {
    const { runtime, locale, view } = await bench()
    await mountPanels(runtime, locale)
    const count = await mountCount(runtime, ALPHA)
    await view.findByTestId('count')

    await act(async () => { await count.dispose() })
    expect(view.queryByTestId('count')).toBeNull()
    expect(view.getByRole('button', { name: 'Alpha panel' })).toBeTruthy()
  })
})
