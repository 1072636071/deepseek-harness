/**
 * Derives the workspace browser tree from caller-projected Workspace and
 * Session order. Unassigned Sessions trail under Ungrouped; only the selected
 * blank Session remains visible.
 */
import {
  type SessionListState, type SessionSearchItem, type SessionSummary,
} from '@deepseek-ai/dsh-api-session-controller/client'
import type { WorkspaceId, WorkspaceView } from '@deepseek-ai/dsh-api-workspace-controller/client'
import type {
  SessionStatusSnapshot,
} from '@deepseek-ai/dsh-client-ui-session-status/client'
import type { SessionId } from '@deepseek-ai/dsh-session/types'
import { foldText, TextSearchIndex, type SearchKeys } from '@deepseek-ai/dsh-util-text-search'
import { assertNever } from '@deepseek-ai/dsh-util-values'
import { listedWorkingDirectory, workspaceTitleOf } from '@deepseek-ai/dsh-util-workspace-path'

/** Group key for Sessions outside every Workspace. */
export const UNGROUPED_KEY = ''

/**
 * Resolve the Workspace browser group that owns one Session.
 * @param workspaces - authoritative Workspace membership.
 * @param sessionId - Session whose browser group is required.
 * @returns owning Workspace id, or {@link UNGROUPED_KEY} when no Workspace accounts for it.
 */
export function owningGroupKey(
  workspaces: readonly WorkspaceView[],
  sessionId: SessionId,
): string {
  return (workspaces.find(workspace => workspace.sessionIds.includes(sessionId))
    ?.workspaceId as string | undefined) ?? UNGROUPED_KEY
}

/** Pending interaction kinds with dedicated Workspace-row presentation. */
export type SessionPendingInteractionStatus = 'approval' | 'plan-review' | 'question'
type SessionStatuses = SessionStatusSnapshot

/**
 * Resolve the browser row that represents the main view's Session.
 * @param list - sessions list snapshot; `mainView` retention marks the viewed Session.
 * @returns the viewed Session, or, for a subagent or side Session, the first ancestor of neither origin reached
 *   through `list`; a missing parent or a lineage cycle stops at the last such Session reached.
 */
export function currentRowSessionId(list: SessionListState): SessionId | undefined {
  let session = Object.values(list.byId).find(row => (row.retainedBy.mainView ?? 0) > 0)
  const seen = new Set<SessionId>()
  while ((session?.origin === 'subagent' || session?.origin === 'side') && session.parentId !== undefined && !seen.has(session.id)) {
    seen.add(session.id)
    const parent: SessionSummary | undefined = list.byId[session.parentId]
    if (parent === undefined) break
    session = parent
  }
  return session?.id
}

/** One top-level session row in a group or the flat list. */
export interface SessionNode {
  id: SessionId
  /** Stored title, or empty; the renderer localizes blank and unnamed row labels. */
  title: string
  /** The provisional blank session (renderer shows the localized New Session title). */
  blank: boolean
  /** A Session-scoped UI consumer is awaiting this user. */
  pendingInteraction?: SessionPendingInteractionStatus
  running: boolean
  /** Running direct children in the loaded subagent catalog. */
  runningSubagentCount: number
  /** Host-confirmed unread completion or explicit unread mark. */
  completed: boolean
  /** Latest unread completion ended with an execution error. */
  failed: boolean
  /** In the registry-global pin set: leads its section, reorderable only among pinned rows. */
  pinned: boolean
  /** In the registry-global archive set: shown grayed in place and not openable. */
  archived: boolean
  updatedAt: number
  /** Workspace root the Session works in; absent when the Host reports none or an empty path. */
  cwd?: string
}

/** Session order selected by the Workspace browser. */
export type SessionOrderBy = 'manual' | 'updated'

/** One workspace group section: header row facts + visible top-level session rows. */
export interface GroupNode {
  /** Group key: the workspace id, {@link UNGROUPED_KEY}, or a folder id. */
  key: string
  /** Backing Workspace id; absent for the ungrouped bucket and folder headers. */
  workspaceId: WorkspaceId | undefined
  /**
   * Folder membership for this node. A folder header carries its own id and no
   * `workspaceId`; a Workspace nested under a folder carries both.
   */
  folder?: FolderHeaderNode | undefined
  cwd: string | undefined
  /** Workspace creation time (epoch ms); absent only for the ungrouped bucket. */
  createdAt: number | undefined
  label: string
  /** Total visible sessions in the group. */
  sessionCount: number
  /** Aggregate status over the group's unarchived sessions; derived regardless of expansion. */
  status: WorkspaceRowStatus
  expanded: boolean
  /** The group contains the selected session (active folder tint; supplied here so the renderer never scans). */
  containsCurrent: boolean
  /** Visible session rows (empty while the group is folded). */
  sessions: readonly SessionNode[]
}

/**
 * Aggregate status of one Workspace row, listed from most to least urgent:
 * `attention` needs a human, `running` is still working, `unread` finished with
 * news the user has not opened, `present` merely holds Sessions, and `inactive`
 * holds no unarchived Session. The renderer maps each to a dot state.
 */
export type WorkspaceRowStatus = 'attention' | 'running' | 'unread' | 'present' | 'inactive'

/** One user-defined folder header: identity, title, and the Workspaces it holds. */
export interface FolderHeaderNode {
  /** Folder identity. */
  folderId: string
  /** Folder display title. */
  title: string
  /** Workspaces held by this folder, in the browser's Workspace order. */
  workspaceIds: readonly WorkspaceId[]
  /** Whether the folder's section is expanded. */
  expanded: boolean
}

/** One flat search row: the Session's list row facts, its Workspace label, and an optional content match. */
export interface SearchResultNode extends SessionNode {
  workspace: string
  /** Session text the Host content match is in; a `title` match marks the title instead of showing an excerpt. */
  field?: SessionSearchItem['field']
  /** Host content-search excerpt for this Session. */
  snippet?: string
  /** Matched UTF-16 `[start, end)` intervals of `snippet`, ascending. */
  highlights?: SessionSearchItem['highlights']
}

/** Bounded merged search projection plus the refine-query hint bit. */
export interface SearchResultSet {
  items: readonly SearchResultNode[]
  hasMore: boolean
}

/** Viewing state consumed by the derivation. */
export interface TreeView {
  expandedGroups: readonly string[]
  /** Browser-local order for Sessions without a backing Workspace account. */
  ungroupedOrder?: readonly string[]
}

interface Group {
  key: string
  workspaceId: WorkspaceId | undefined
  cwd: string | undefined
  createdAt: number | undefined
  label: string
  sessions: SessionSummary[]
  /** Complete unarchived account membership; the row status folds here, not over the filtered view. */
  owned: SessionSummary[]
}

/**
 * Directory display label: basename of the path (both separators accepted).
 * Ungrouped-bucket fallback for surfaces without a workspace title.
 * @param cwd - directory path, or undefined for the ungrouped bucket.
 * @returns basename, the raw cwd when it has no basename, or an empty ungrouped marker.
 */
export function workspaceLabel(cwd: string | undefined): string {
  if (cwd === undefined || cwd === '') return ''
  const base = workspaceTitleOf(cwd)
  return base !== '' ? base : cwd
}

/**
 * Project known account members by current Session recency.
 * @param sessionIds - authoritative account membership.
 * @param summaries - current Session summaries; members without a summary are omitted until it arrives.
 * @returns known members newest first, with Session identity as the deterministic tie-break.
 */
export function orderByRecency(
  sessionIds: readonly SessionId[],
  summaries: SessionListState['byId'],
): SessionId[] {
  return sessionIds.flatMap((id) => {
    const summary = summaries[id]
    if (summary === undefined) return []
    return [{ id, rank: summary.updatedAt }]
  })
    .sort((a, b) => {
      if (a.rank !== b.rank) return b.rank - a.rank
      return a.id < b.id ? -1 : 1
    })
    .map(member => member.id)
}

/**
 * Reconcile a browser-local manual order with current account membership.
 * Saved entries retain their relative order; new ordinary members follow them by recency.
 * @param memberIds - authoritative account membership.
 * @param savedOrder - previously saved browser-local order.
 * @param summaries - current Session metadata; unknown new members wait for their summaries.
 * @param rowState - global pin and archive membership; only account members can supplement the order.
 * @returns saved relative positions plus missing members ordered by pin, recency, and archive status.
 */
export function reconcileManualOrder(
  memberIds: readonly SessionId[],
  savedOrder: readonly string[] | undefined,
  summaries: SessionListState['byId'],
  rowState?: Pick<SessionRowState, 'pinnedSessionIds' | 'archivedSessionIds'>,
): SessionId[] {
  const members = new Map(memberIds.map(id => [id as string, id]))
  const included = new Set<string>()
  const ordered: SessionId[] = []
  for (const key of savedOrder ?? []) {
    const id = members.get(key)
    if (id === undefined || included.has(key)) continue
    ordered.push(id)
    included.add(key)
  }
  const archived = new Set(rowState?.archivedSessionIds)
  const pins: SessionId[] = []
  for (const sessionId of rowState?.pinnedSessionIds ?? []) {
    const id = members.get(sessionId)
    if (id === undefined || included.has(id) || archived.has(id) || summaries[id] === undefined) continue
    pins.push(id)
    included.add(id)
  }
  const ordinary: SessionId[] = []
  const archives: SessionId[] = []
  for (const id of orderByRecency([...members.values()].filter(id => !included.has(id)), summaries)) {
    if (archived.has(id)) archives.push(id)
    else ordinary.push(id)
  }
  return [...pins, ...ordered, ...ordinary, ...archives]
}

/**
 * Keep the selected provisional New Session ahead of either base order.
 * @param order - recency or reconciled manual order.
 * @param currentBlank - selected blank Session in this account, when present.
 * @returns a copy with the selected blank first and no duplicate slot.
 */
export function pinCurrentBlank(
  order: readonly SessionId[],
  currentBlank: SessionId | undefined,
): SessionId[] {
  if (currentBlank === undefined) return [...order]
  return [currentBlank, ...order.filter(id => id !== currentBlank)]
}

/**
 * Archived-row visibility choice: the default hides archived rows, `show`
 * mixes them into their kept slots, and `only` restricts the view (and
 * search) to archived rows.
 */
export type ArchivedFilter = 'default' | 'show' | 'only'

/**
 * Ordinary sessions are visible; among blank sessions, only the current one
 * is visible. Subagent children use their parent header catalog, and side
 * conversations open from their source Session's right Sidebar; archived
 * sessions follow the archived filter, while their accounting slots remain
 * either way so unarchiving restores position.
 */
function sessionVisible(
  session: SessionSummary,
  current: SessionId | undefined,
  archived: ReadonlySet<SessionId>,
  archivedFilter: ArchivedFilter,
): boolean {
  if (session.origin === 'subagent' || session.origin === 'side') return false
  if (session.blank && session.id !== current) return false
  switch (archivedFilter) {
    case 'default':
      return !archived.has(session.id)
    case 'show':
      return true
    case 'only':
      return archived.has(session.id)
    /* v8 ignore next 2 -- closed-union backstop; only reached if the filter is forged */
    default:
      return assertNever(archivedFilter)
  }
}

/** Registry-global row state consumed by every tree derivation. */
export interface SessionRowState {
  /** Registry-global pin ids; pinned rows lead their section in the local order. */
  pinnedSessionIds: readonly SessionId[]
  /** Archive set; members keep their slots and show grayed while visible. */
  archivedSessionIds: readonly SessionId[]
  /** Archived-row visibility choice applied to lists and search alike. */
  archivedFilter: ArchivedFilter
}

/**
 * Keep the visible New Session placeholder first, then partition pinned and
 * ordinary rows without changing either partition's caller order.
 */
function sectionMembers(
  members: readonly SessionSummary[],
  pinned: ReadonlySet<SessionId>,
  archived: ReadonlySet<SessionId>,
): SessionSummary[] {
  const placeholders: SessionSummary[] = []
  const leading: SessionSummary[] = []
  const rest: SessionSummary[] = []
  for (const member of members) {
    if (member.blank) placeholders.push(member)
    else if (!archived.has(member.id) && pinned.has(member.id)) leading.push(member)
    else rest.push(member)
  }
  return [...placeholders, ...leading, ...rest]
}

/**
 * A blank session is the selected Workspace's provisional New Session row;
 * its canonical title never enters search (blank rows are query-excluded)
 * and the renderer localizes its display label. Unnamed history also yields an
 * empty title for localization and does not match a directory-name title search.
 */
function sessionTitle(session: SessionSummary): string {
  return session.blank ? '' : (session.title?.trim() ?? '')
}

/** Build one group without projecting session lineage into presentation. */
function buildGroup(
  key: string,
  workspaceId: WorkspaceId | undefined,
  cwd: string | undefined,
  createdAt: number | undefined,
  label: string,
  members: readonly SessionSummary[],
  owned: readonly SessionSummary[],
): Group {
  return { key, workspaceId, cwd, createdAt, label, sessions: [...members], owned: [...owned] }
}

/** Apply a stored Ungrouped order and append newly loose Sessions by recency. */
function orderedUngrouped(
  members: readonly SessionSummary[],
  stored: readonly string[] | undefined,
  summaries: SessionListState['byId'],
): SessionSummary[] {
  const byId = new Map(members.map(session => [session.id as string, session]))
  const ids = stored === undefined
    ? orderByRecency(members.map(session => session.id), summaries)
    : reconcileManualOrder(members.map(session => session.id), stored, summaries)
  return ids.flatMap((id) => {
    const session = byId.get(id)
    /* v8 ignore next -- ids are projected exclusively from the members used to build byId. */
    return session === undefined ? [] : [session]
  })
}

/**
 * Group Sessions by Workspace: one group per caller-ordered entity, with
 * members resolved from caller-ordered sessionIds. Sessions outside every
 * Workspace trail in the browser-local Ungrouped order, which falls back to
 * recency before that order is initialized.
 */
function groupByWorkspace(
  list: SessionListState,
  workspaces: readonly WorkspaceView[],
  archived: ReadonlySet<SessionId>,
  archivedFilter: ArchivedFilter,
  ungroupedOrder: readonly string[] | undefined,
): Group[] {
  const current = currentRowSessionId(list)
  const groups: Group[] = []
  const accounted = new Set<SessionId>()
  for (const workspace of workspaces) {
    const members: SessionSummary[] = []
    const owned: SessionSummary[] = []
    for (const id of workspace.sessionIds) {
      const summary = list.byId[id]
      if (summary === undefined) continue // account may lead the list pull; the row appears when the summary lands
      accounted.add(id)
      // The status fold reads ownership, so it collects before the visibility
      // filter: an archived-only or search-narrowed view still reports the
      // Workspace's real aggregate. Archived Sessions drop out — the archive is
      // already the user's own dismissal — and so does the provisional blank
      // placeholder, which is not yet a Session with anything to report.
      if (!archived.has(id) && !summary.blank) owned.push(summary)
      if (!sessionVisible(summary, current, archived, archivedFilter)) continue
      members.push(summary)
    }
    // The archived-only view lists archives, not the Workspace inventory, so
    // a Workspace without archived Sessions contributes no group.
    if (archivedFilter === 'only' && members.length === 0) continue
    groups.push(buildGroup(
      workspace.workspaceId, workspace.workspaceId, workspace.path,
      Date.parse(workspace.createdAt), workspace.title, members, owned,
    ))
  }
  const stray = list.ids
    .map(id => list.byId[id])
    .filter((s): s is SessionSummary =>
      s !== undefined && !accounted.has(s.id) && sessionVisible(s, current, archived, archivedFilter))
  if (stray.length > 0) {
    groups.push(buildGroup(
      UNGROUPED_KEY,
      undefined,
      undefined,
      undefined,
      '',
      orderedUngrouped(stray, ungroupedOrder, list.byId),
      stray.filter(session => !archived.has(session.id) && !session.blank),
    ))
  }
  return groups
}

/** Keep navigation presentation independent from domain-owned interaction objects. */
function visiblePendingKind(kind: string | undefined): SessionPendingInteractionStatus | undefined {
  switch (kind) {
    case 'approval':
    case 'plan-review':
    case 'question':
      return kind
    default:
      return undefined
  }
}

function runningChildCount(list: SessionListState, parentId: SessionId, statuses: SessionStatuses): number {
  return list.projectionsBySession[parentId]?.values.subagentCatalog?.reduce(
    (count, child) => count + ((statuses.get(child.id)?.running ?? list.byId[child.id]?.running) === true ? 1 : 0),
    0,
  ) ?? 0
}

function sessionNode(
  s: SessionSummary,
  list: SessionListState,
  statuses: SessionStatuses,
  pinned: ReadonlySet<SessionId>,
  archived: ReadonlySet<SessionId>,
): SessionNode {
  const status = statuses.get(s.id)
  const pendingInteraction = visiblePendingKind(status?.pendingInteraction?.kind)
  // Rows show the checkout the Session works in; grouping stays with the header's original project.
  const root = listedWorkingDirectory(list, s.id)
  return {
    id: s.id,
    title: sessionTitle(s),
    blank: s.blank,
    running: status?.running ?? s.running,
    runningSubagentCount: runningChildCount(list, s.id, statuses),
    completed: status?.completionUnread === true,
    failed: status?.completionFailed === true,
    pinned: !archived.has(s.id) && pinned.has(s.id),
    archived: archived.has(s.id),
    updatedAt: s.updatedAt,
    ...(root === undefined || root === '' ? {} : { cwd: root }),
    ...(pendingInteraction === undefined ? {} : { pendingInteraction }),
  }
}

/**
 * Derive the workspace browser groups with every session as a top-level row.
 *
 * Every group shows, except that the archived-only filter drops groups
 * without visible members; sessions populate under expanded groups with
 * pinned rows leading in the selected local order. Blank sessions are
 * excluded except for the selected provisional New Session row; archived
 * sessions keep their slots and appear per the archived filter. Content
 * search lives outside this derivation (see {@link deriveSearchResults}).
 * @param list - sessions list snapshot (`mainView` retention feeds containsCurrent).
 * @param workspaces - real Workspaces in Host group order with caller-projected Session order.
 * @param rowState - registry-global pin and archive sets plus the archived filter.
 * @param statuses - unified UI status by Session.
 * @param view - local expansion arrays.
 * @returns group sections in render order.
 */
export function deriveGroups(
  list: SessionListState,
  workspaces: readonly WorkspaceView[],
  rowState: SessionRowState,
  statuses: SessionStatuses,
  view: TreeView,
): GroupNode[] {
  const archived = new Set(rowState.archivedSessionIds)
  const pinned = new Set(rowState.pinnedSessionIds)
  const expandedGroups = new Set(view.expandedGroups)
  const current = currentRowSessionId(list)
  const currentGroup = current === undefined
    ? undefined
    : owningGroupKey(workspaces, current)
  const groups: GroupNode[] = []
  for (const g of groupByWorkspace(list, workspaces, archived, rowState.archivedFilter, view.ungroupedOrder)) {
    const expanded = expandedGroups.has(g.key)
    groups.push({
      key: g.key,
      workspaceId: g.workspaceId,
      cwd: g.cwd,
      createdAt: g.createdAt,
      label: g.label,
      sessionCount: g.sessions.length,
      status: workspaceRowStatus(g.owned, statuses),
      expanded,
      containsCurrent: g.key === currentGroup,
      sessions: expanded
        ? sectionMembers(g.sessions, pinned, archived)
          .map(session => sessionNode(session, list, statuses, pinned, archived))
        : [],
    })
  }
  return groups
}

/**
 * Latest-turn outcomes that need a human. `TurnEndReasonMap` is merge-extensible,
 * so any other discriminant — including a variant contributed by a plugin this
 * build does not know — is not an attention state.
 */
const ATTENTION_TURN_ENDS: ReadonlySet<string> = new Set(['error', 'blocked'])

/**
 * Fold one Workspace's unarchived Sessions into its row status, most urgent
 * first. Everything folds over the group's complete ownership, not its visible
 * rows, so a collapsed group reports the same status as an expanded one and an
 * archived-only or search-narrowed view cannot change it.
 * @param owned - the group's unarchived Sessions the list currently knows.
 * @param statuses - unified UI status by Session.
 * @returns the aggregate row status.
 */
export function workspaceRowStatus(
  owned: readonly SessionSummary[],
  statuses: SessionStatuses,
): WorkspaceRowStatus {
  let present = false
  let running = false
  let unread = false
  for (const member of owned) {
    present = true
    if (statuses.get(member.id)?.running ?? member.running) running = true
    if (statuses.get(member.id)?.completionUnread === true) unread = true
    const lastTurnEnd = member.projectionValues?.sessionTurnOutcome?.lastTurnEnd
    if (lastTurnEnd !== null && lastTurnEnd !== undefined && ATTENTION_TURN_ENDS.has(lastTurnEnd)) {
      return 'attention'
    }
  }
  if (running) return 'running'
  if (unread) return 'unread'
  return present ? 'present' : 'inactive'
}

/** Row-status precedence, most urgent first; lower rank wins when folding. */
const ROW_STATUS_RANK: Readonly<Record<WorkspaceRowStatus, number>> = {
  attention: 0, running: 1, unread: 2, present: 3, inactive: 4,
}

/**
 * Fold the member Workspace rows of a folder into its row status, most urgent
 * first. A folder owns no Sessions, so this reads the member rows' aggregates
 * only and stays independent of the folder's expansion.
 * @param memberStatuses - aggregate status of every member Workspace row.
 * @returns the most urgent member status, or `inactive` when the folder has no member.
 */
export function folderRowStatus(memberStatuses: readonly WorkspaceRowStatus[]): WorkspaceRowStatus {
  let most: WorkspaceRowStatus = 'inactive'
  for (const status of memberStatuses) {
    if (ROW_STATUS_RANK[status] < ROW_STATUS_RANK[most]) most = status
  }
  return most
}

/**
 * Select complete flat-list membership, independently of archive visibility.
 * @param list - sessions list snapshot.
 * @returns known ordinary Session ids, including archives and only the current blank.
 */
export function sessionMemberIds(list: SessionListState): SessionId[] {
  return visibleSessionIds(list, [], 'show')
}

/**
 * Select visible flat-list members without deriving row presentation or ordering.
 * @param list - sessions list snapshot.
 * @param archivedSessionIds - registry-global archive set.
 * @param archivedFilter - archived-row visibility choice.
 * @returns known visible Session ids in list order, including ordinary forks and only the current blank.
 */
export function visibleSessionIds(
  list: SessionListState,
  archivedSessionIds: readonly SessionId[],
  archivedFilter: ArchivedFilter,
): SessionId[] {
  const archived = new Set(archivedSessionIds)
  const current = currentRowSessionId(list)
  return list.ids.filter((id) => {
    const s = list.byId[id]
    return s !== undefined && sessionVisible(s, current, archived, archivedFilter)
  })
}

/**
 * Member Workspaces of one folder, in the browser's own Workspace order.
 * @param groups - derived Workspace groups in browser order.
 * @param workspaceIds - folder membership; ids absent from `groups` are ignored.
 * @returns the folder's groups in browser order, so a Workspace drag reorders them.
 */
export function folderMemberGroups(
  groups: readonly GroupNode[],
  workspaceIds: readonly WorkspaceId[],
): GroupNode[] {
  const members = new Set<WorkspaceId>(workspaceIds)
  return groups.filter(group => group.workspaceId !== undefined && members.has(group.workspaceId))
}

/**
 * Split derived Workspace groups into folder sections plus the loose remainder.
 * A Workspace belongs to at most one folder; the loose remainder is every
 * Workspace no folder claims, in browser order, plus the ungrouped bucket.
 * @param groups - derived Workspace groups in browser order.
 * @param folders - folder projection; empty when the capability is absent.
 * @returns folder sections in folder order and the loose groups after them.
 */
export function layoutFolderSections(
  groups: readonly GroupNode[],
  folders: readonly { folderId: string; title: string; workspaceIds: readonly WorkspaceId[]; expanded: boolean }[],
): { sections: readonly { folder: FolderHeaderNode; groups: readonly GroupNode[] }[]; loose: readonly GroupNode[] } {
  const claimed = new Set<WorkspaceId>(folders.flatMap(folder => folder.workspaceIds))
  return {
    sections: folders.map(folder => ({
      folder: {
        folderId: folder.folderId,
        title: folder.title,
        workspaceIds: folder.workspaceIds,
        expanded: folder.expanded,
      },
      groups: folderMemberGroups(groups, folder.workspaceIds),
    })),
    loose: groups.filter(group => group.workspaceId === undefined || !claimed.has(group.workspaceId)),
  }
}

/**
 * Show the blank row plus the first `watermark` non-blank rows, in list order.
 * @param sessions - group rows in display order.
 * @param watermark - non-blank rows admitted before the tail collapses.
 * @returns the visible rows and how many rows the watermark hides.
 */
export function watermarkRows(sessions: readonly SessionNode[], watermark: number): {
  rows: readonly SessionNode[]
  hiddenCount: number
} {
  let count = 0
  const rows = sessions.filter((session) => {
    if (session.blank) return true
    count += 1
    return count <= watermark
  })
  return { rows, hiddenCount: sessions.length - rows.length }
}

/** Everything {@link treeRowKeys} needs from the tree the Session list renders. */
export interface TreeRowKeysInput {
  /** Rendered groups in Host order; none yields the empty-state row key. */
  groups: readonly GroupNode[]
  /** Groups nested under their nearest rendered ancestor; roots live under the `undefined` key. */
  childrenByParent: ReadonlyMap<string | undefined, readonly GroupNode[]>
  /** Whether folder headers own the top level. */
  folderMode: boolean
  /** Folder sections in render order; used in folder mode only. */
  sections: readonly { folder: FolderHeaderNode; groups: readonly GroupNode[] }[]
  /** Groups no folder claims, after the sections; used in folder mode only. */
  loose: readonly GroupNode[]
  /** Raised watermark for one group key. */
  watermarkOf: (key: string) => number
  /** Watermark the group's own rows reached before the overflow button appeared. */
  baselineOf: (key: string) => number
}

/**
 * Row keys in the exact order the Session list renders them.
 *
 * Keys and rendered rows share these inputs, so the animator can never treat a
 * rendered row as removed. Folder headers lead their section, a folded folder
 * contributes only its own key, and each group contributes its header, its
 * nested Workspaces, its visible Sessions, and its overflow row.
 * @param input - groups, folder sections, and the two watermark accessors.
 * @returns one data-row-key per rendered row, in DOM order.
 */
export function treeRowKeys(input: TreeRowKeysInput): string[] {
  if (input.groups.length === 0) return ['empty']
  const keys: string[] = []
  const pushGroup = (group: GroupNode): void => {
    keys.push(`workspace:${group.key}`)
    if (group.expanded) {
      for (const child of input.childrenByParent.get(group.key) ?? []) pushGroup(child)
    }
    for (const node of watermarkRows(group.sessions, input.watermarkOf(group.key)).rows) {
      keys.push(`session:${node.id}`)
    }
    if (watermarkRows(group.sessions, input.baselineOf(group.key)).hiddenCount > 0) {
      keys.push(`overflow:${group.key}`)
    }
  }
  if (input.folderMode) {
    for (const { folder, groups } of input.sections) {
      keys.push(`folder:${folder.folderId}`)
      if (!folder.expanded) continue
      for (const group of groups) pushGroup(group)
    }
    for (const group of input.loose) pushGroup(group)
  } else {
    for (const group of input.childrenByParent.get(undefined) ?? []) pushGroup(group)
  }
  return keys
}

/**
 * Derive flat rows from the browser's complete ordered Session ids, with
 * pinned rows fronted ahead of the supplied order.
 * @param list - sessions list snapshot used to select the ids.
 * @param sessionIds - complete account members in the selected order, including hidden archives.
 * @param rowState - registry-global pin and archive sets plus the archived filter.
 * @param statuses - unified UI status by Session.
 * @returns flat rows in sectioned order with current status indicators.
 */
export function deriveFlat(
  list: SessionListState,
  sessionIds: readonly SessionId[],
  rowState: SessionRowState,
  statuses: SessionStatuses,
): SessionNode[] {
  const archived = new Set(rowState.archivedSessionIds)
  const pinned = new Set(rowState.pinnedSessionIds)
  const current = currentRowSessionId(list)
  const members = sessionIds.flatMap((id) => {
    const session = list.byId[id]
    return session !== undefined && sessionVisible(session, current, archived, rowState.archivedFilter)
      ? [session]
      : []
  })
  return sectionMembers(members, pinned, archived)
    .map(session => sessionNode(session, list, statuses, pinned, archived))
}

/** Display label of each Session's Workspace: its first Workspace's title, else its cwd label. */
function workspaceLabels(workspaces: readonly WorkspaceView[]): (summary: SessionSummary) => string {
  const workspaceBySession = new Map<SessionId, string>()
  for (const workspace of workspaces) {
    for (const sessionId of workspace.sessionIds) {
      if (!workspaceBySession.has(sessionId)) workspaceBySession.set(sessionId, workspace.title)
    }
  }
  return summary => workspaceBySession.get(summary.id) ?? workspaceLabel(summary.cwd)
}

interface SidebarIndex {
  readonly list: SessionListState
  readonly text: TextSearchIndex<SessionSummary>
  readonly labelOf: (summary: SessionSummary) => string
  readonly visible: ReadonlySet<SessionId>
  readonly archived: ReadonlySet<SessionId>
}

/**
 * Search index over the Sessions sidebar search can show, newest first: title
 * and Workspace match fuzzily, the Session id as a substring. Blank placeholders
 * are left out because their canonical title displays localized.
 * @param list - session metadata authority.
 * @param workspaces - Workspace membership and display labels.
 * @param archivedSessionIds - registry-global archive set (members match per the archived filter).
 * @param archivedFilter - archived-row visibility choice; search follows it.
 * @param previous - the index of an earlier list; its prepared titles, labels, and ids are reused.
 * @returns the index and Workspace labels {@link deriveSearchResults} searches.
 */
export function sessionSearchIndex(
  list: SessionListState,
  workspaces: readonly WorkspaceView[],
  archivedSessionIds: readonly SessionId[],
  archivedFilter: ArchivedFilter,
  previous?: SidebarIndex,
): SidebarIndex {
  const archived = new Set(archivedSessionIds)
  const current = currentRowSessionId(list)
  const labelOf = workspaceLabels(workspaces)
  const visible = list.ids.filter((id) => {
    const summary = list.byId[id]
    return summary !== undefined && !summary.blank && sessionVisible(summary, current, archived, archivedFilter)
  })
  const sessions = orderByRecency(visible, list.byId).map(id => list.byId[id] as SessionSummary)
  const keys = (summary: SessionSummary): SearchKeys => ({ fuzzy: [sessionTitle(summary), labelOf(summary)], substring: [summary.id] })
  const text = previous === undefined ? new TextSearchIndex(sessions, keys) : previous.text.update(sessions, keys)
  return { list, text, labelOf, visible: new Set(visible), archived }
}

interface MetadataMatches {
  readonly index: SidebarIndex
  /** Literal matches whose several terms form an in-order phrase, then those whose terms are all whole words; they lead the list. */
  readonly literal: readonly SessionSummary[]
  /** Literal matches with some term only inside a longer word; they follow the Host hits. */
  readonly partial: readonly SessionSummary[]
  readonly fuzzy: readonly SessionSummary[]
}

const WORD_CHAR = /[\p{L}\p{N}\p{M}_]/u

const NO_SESSIONS: ReadonlySet<SessionId> = new Set()

/** Non-word characters allowed between two adjacent phrase terms, as in the Host's ranking. */
export const PHRASE_GAP = 3

function wordAt(text: string, index: number): boolean {
  return index >= 0 && index < text.length && WORD_CHAR.test(text[index] as string)
}

/** Whether one occurrence of `term` neither starts nor ends inside a longer word. */
function wholeWord(key: string, term: string): boolean {
  for (let at = key.indexOf(term); at !== -1; at = key.indexOf(term, at + 1)) {
    const opens = !wordAt(term, 0) || !wordAt(key, at - 1)
    const closes = !wordAt(term, term.length - 1) || !wordAt(key, at + term.length)
    if (opens && closes) return true
  }
  return false
}

/** Whether the terms appear in query order, each separated from the last by at most {@link PHRASE_GAP} non-word characters. */
function phrase(key: string, terms: readonly string[]): boolean {
  const [first, ...rest] = terms as [string, ...string[]]
  for (let at = key.indexOf(first); at !== -1; at = key.indexOf(first, at + 1)) {
    let end = at + first.length
    const joined = rest.every((term) => {
      for (let gap = 0; gap <= PHRASE_GAP; gap += 1) {
        if (gap > 0 && wordAt(key, end + gap - 1)) return false
        if (key.startsWith(term, end + gap)) {
          end += gap + term.length
          return true
        }
      }
      return false
    })
    if (joined) return true
  }
  return false
}

/**
 * Rank metadata once per query and index, independent of stream frames and status changes.
 * @param index - current visible Sessions.
 * @param query - sidebar search text.
 * @returns local hits in the tiers surrounding the Host results.
 */
export function matchSessionMetadata(index: SidebarIndex, query: string): MetadataMatches | undefined {
  const phrases: SessionSummary[] = []
  const words: SessionSummary[] = []
  const partial: SessionSummary[] = []
  const fuzzy: SessionSummary[] = []
  const trimmed = query.trim()
  if (!trimmed) return undefined
  // Tiers compare the folded text the index matched, so case, width, and diacritics never demote a literal hit.
  // A term made only of combining marks folds to nothing and constrains nothing, as in the index.
  const terms = trimmed.split(/\s+/u).map(foldText).filter(term => term !== '')
  for (const summary of index.text.search(trimmed)) {
    const keys = [sessionTitle(summary), index.labelOf(summary), summary.id].map(foldText)
    if (terms.length === 0 || !terms.every(term => keys.some(key => key.includes(term)))) fuzzy.push(summary)
    // One term alone is no phrase; it leads only as a whole word.
    else if (terms.length > 1 && keys.some(key => phrase(key, terms))) phrases.push(summary)
    else if (terms.every(term => keys.some(key => wholeWord(key, term)))) words.push(summary)
    else partial.push(summary)
  }
  return { index, literal: [...phrases, ...words], partial, fuzzy }
}

/**
 * Merge literal metadata, Host hits, partial-word metadata and fuzzy-only rows, stopping at the first extra result.
 * A title that holds the query only inside longer words, such as `missingDescription` for `missing script`,
 * follows the Host hits, so a Session that contains the query as a phrase ranks above it.
 * @param local - cached local matches for this query and list snapshot.
 * @param statuses - current Session status indicators.
 * @param content - ranked hits delivered so far.
 * @param limit - number of rows to show.
 * @returns unique visible rows and whether another page exists.
 */
export function deriveSearchResults(
  local: MetadataMatches | undefined,
  statuses: SessionStatuses,
  content: { items: readonly SessionSearchItem[]; hasMore: boolean },
  limit: number,
): SearchResultSet {
  if (!local) return { items: [], hasMore: false }
  const { list, labelOf, archived, visible } = local.index
  const ordered = new Map<SessionId, SessionSummary>()
  for (const summary of local.literal) {
    ordered.set(summary.id, summary)
    if (ordered.size > limit) break
  }
  const contentBySession = new Map<SessionId, SessionSearchItem>()
  for (const item of content.items) {
    if (!visible.has(item.sessionId) || contentBySession.has(item.sessionId)) continue
    contentBySession.set(item.sessionId, item)
    if (ordered.size <= limit) ordered.set(item.sessionId, list.byId[item.sessionId] as SessionSummary)
  }
  for (const summary of [...local.partial, ...local.fuzzy]) {
    if (ordered.size > limit) break
    ordered.set(summary.id, summary)
  }
  return {
    items: [...ordered.values()].slice(0, limit).map((summary) => {
      const match = contentBySession.get(summary.id)
      // Search shows no pinned block, so the row's facts match an unpinned list row.
      const node = sessionNode(summary, list, statuses, NO_SESSIONS, archived)
      return {
        ...node,
        // A Session the list has not read a title for yet shows the title the search index holds.
        title: node.title || (match?.title?.trim() ?? ''),
        workspace: labelOf(summary),
        ...match === undefined ? {} : { field: match.field, snippet: match.snippet, highlights: match.highlights },
      }
    }),
    hasMore: content.hasMore || ordered.size > limit,
  }
}

/** Normalize separators for comparison without interpreting POSIX backslashes as separators. */
function folderPath(path: string): string {
  const windows = /^[A-Za-z]:[/\\]/.test(path) || path.startsWith('\\\\')
  return (windows ? path.replaceAll('\\', '/') : path).replace(/\/+$/, '')
}

/**
 * Find the nearest registered ancestor, excluding the Workspace directory itself.
 * Paths use Host spelling; matching is case-sensitive, like Workspace identity.
 * @param path - Workspace directory.
 * @param parents - registered Workspace directory paths.
 * @returns the owning parent path, or undefined when no parent contains the Workspace.
 */
export function owningParentFolder(path: string, parents: readonly string[]): string | undefined {
  const child = folderPath(path)
  let owner: string | undefined
  let length = -1
  for (const parent of parents) {
    const root = folderPath(parent)
    if (root.length > length && child !== root && child.startsWith(`${root}/`)) {
      owner = parent
      length = root.length
    }
  }
  return owner
}
