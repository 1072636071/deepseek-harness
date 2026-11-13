// @vitest-environment jsdom
/** Sidebar launcher pins persist per panel id, ignore legacy values, and validate stored content. */
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createPanelPins } from '../src/client/panel-pins.ts'

const KEY = 'dsh.slot.manual-order.sidebar.panellist.v2'
const LEGACY_KEY = 'dsh.slot.manual-order.sidebar.panellist.v1'
afterEach(() => { localStorage.clear(); vi.restoreAllMocks() })

describe('sidebar panel pins', () => {
  it('persists pinned panel ids and restores them in a new instance', () => {
    const pins = createPanelPins()
    const listener = vi.fn()
    pins.pinned.subscribe(listener)
    const initial = pins.pinned.getSnapshot()
    expect(initial).toEqual([])
    expect(pins.pinned.getSnapshot()).toBe(initial)
    pins.setPinned('notes', true)
    pins.setPinned('tasks', true)
    expect(pins.pinned.getSnapshot()).toEqual(['notes', 'tasks'])
    expect(JSON.parse(localStorage.getItem(KEY) ?? 'null')).toEqual({ pinned: ['notes', 'tasks'] })
    expect(listener).toHaveBeenCalledTimes(2)
    expect(createPanelPins().pinned.getSnapshot()).toEqual(['notes', 'tasks'])
    pins.setPinned('notes', false)
    expect(pins.pinned.getSnapshot()).toEqual(['tasks'])
    expect(JSON.parse(localStorage.getItem(KEY) ?? 'null')).toEqual({ pinned: ['tasks'] })
  })

  it('ignores repeated choices without republishing', () => {
    const pins = createPanelPins()
    pins.setPinned('notes', true)
    const snapshot = pins.pinned.getSnapshot()
    const listener = vi.fn()
    pins.pinned.subscribe(listener)
    pins.setPinned('notes', true)
    pins.setPinned('absent', false)
    expect(pins.pinned.getSnapshot()).toBe(snapshot)
    expect(listener).not.toHaveBeenCalled()
  })

  it('keeps ids of panels that are not registered', () => {
    localStorage.setItem(KEY, JSON.stringify({ pinned: ['removed-plugin'] }))
    const pins = createPanelPins()
    pins.setPinned('notes', true)
    expect(pins.pinned.getSnapshot()).toEqual(['removed-plugin', 'notes'])
  })

  it('pins Plugins like every other panel', () => {
    const pins = createPanelPins()
    pins.setPinned('plugins', true)
    expect(pins.pinned.getSnapshot()).toEqual(['plugins'])
  })

  it('ignores the legacy unpinned list instead of restoring it', () => {
    localStorage.setItem(LEGACY_KEY, JSON.stringify({ unpinned: ['notes'] }))
    const pins = createPanelPins()
    expect(pins.pinned.getSnapshot()).toEqual([])
    expect(localStorage.getItem(KEY)).toBeNull()
    pins.setPinned('notes', true)
    expect(pins.pinned.getSnapshot()).toEqual(['notes'])
  })

  it.each([
    ['a non-array list', { pinned: 'notes' }],
    ['non-string ids', { pinned: ['notes', 1] }],
    ['a missing list', { unpinned: ['notes'] }],
    ['null', null],
    ['a string', 'notes'],
  ])('reads %s as no pinned panels with a stable snapshot', (_name, stored) => {
    localStorage.setItem(KEY, JSON.stringify(stored))
    const pins = createPanelPins()
    const snapshot = pins.pinned.getSnapshot()
    expect(snapshot).toEqual([])
    expect(pins.pinned.getSnapshot()).toBe(snapshot)
    pins.setPinned('notes', true)
    expect(pins.pinned.getSnapshot()).toEqual(['notes'])
  })

  it('reads malformed JSON as no pinned panels', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})
    localStorage.setItem(KEY, '{')
    const pins = createPanelPins()
    expect(pins.pinned.getSnapshot()).toEqual([])
    expect(error).toHaveBeenCalled()
  })
})
