/** Persisted pin choices for the global panel launchers. */
import { createSnapshotStore, type ObservableSnapshot } from '@deepseek-ai/dsh-client-store'

/** Root-level key; v2 stores pinned ids and ignores the legacy v1 unpinned list. */
const STORAGE_KEY = 'dsh.slot.manual-order.sidebar.panellist.v2'

const NO_PANELS: readonly string[] = []

/** Pinned panel ids and their only mutation. */
export interface PanelPins {
  /** Pinned panel ids in choice order; every panel starts unpinned, and ids of panels that are not registered stay listed. */
  readonly pinned: ObservableSnapshot<readonly string[]>
  /**
   * Pin or unpin one panel launcher.
   * @param id - Panel id.
   * @param pinned - Whether the panel row joins the sidebar navigation.
   */
  readonly setPinned: (id: string, pinned: boolean) => void
}

/** Stored content is unchecked; anything but a string array leaves every panel unpinned. */
function pinnedPanels(value: unknown): readonly string[] {
  if (typeof value !== 'object' || value === null || !('pinned' in value)) return NO_PANELS
  const { pinned } = value
  return Array.isArray(pinned) && pinned.every((id): id is string => typeof id === 'string') ? pinned : NO_PANELS
}

/**
 * Create the persisted pinned panel list; the snapshot keeps its reference until the list changes.
 * @returns Validated pinned panel ids and the pin mutation.
 */
export function createPanelPins(): PanelPins {
  const store = createSnapshotStore<unknown>({ pinned: NO_PANELS }, { persist: { name: STORAGE_KEY } })
  return {
    pinned: { getSnapshot: () => pinnedPanels(store.getSnapshot()), subscribe: listener => store.subscribe(listener) },
    setPinned: (id, pinned) => {
      const current = pinnedPanels(store.getSnapshot())
      if (pinned === current.includes(id)) return
      store.set({ pinned: pinned ? [...current, id] : current.filter(entry => entry !== id) })
    },
  }
}
