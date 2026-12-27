---
description: "The workspace group map: the persistent workspace entity family, durable workspace and environment records, and session membership by id, for users and maintainers navigating the group."
kind: "package-group"
---

# packages/workspace

English | [中文](README.zh.md)

## Summary

The workspace family lets a host product keep an ordered list of named projects, each with the sessions it accounts and their working directories. Users can browse those projects and sessions, hide a session from the grouping without deleting it, and remove a project without deleting its folder or history. Hidden or removed sessions remain ungrouped history. Choose this family for a persistent project surface; it requires session storage and a persistence backend. The family also ships one model-facing tool `workspace_list`, which reads the registry; apart from that tool the group exposes no prompts or session events to the model.

## Table of Contents

- [Packages](#packages)
- [Related documentation](#related-documentation)
- [Dev Note](#dev-note)

-----

<a id="packages"></a>
## Packages

| Package | Role | ctx key |
|---|---|---|
| [`workspace`](workspace/README.md) | Provides named, ordered projects, the sessions each accounts, and the saved environment that lists each project's directories | `ctx.workspaceRegistry` |
| [`tool-workspace`](tool-workspace/README.md) | Model-facing `workspace_list` tool: every registered workspace with its title, canonical path, and session count | registers on `ctx.tools` |

-----

<a id="related-documentation"></a>
## Related documentation

- [Workspace subsystem](../../docs/subsystems/workspace.md) — the authoritative feature contract for projects and their sessions.
- [domain KV storage Agent Note](../../.agents/notes/implemented/architecture/2026-07-24-domain-kv-storage-and-workspace.md) — the storage design behind project records.
- [Workspace UI product-flow Agent Note](../../.agents/notes/archived/feature/2026-07-25-workspace-ui-product-flow.md) — how the first start builds projects from session history and how the GUI orders them.
- [historical Workspace registration deletion decision](../../.agents/notes/archived/feature/2026-07-27-workspace-registration-deletion.md) — why removing a project never deletes its folder or sessions.

-----

<a id="dev-note"></a>
## Dev Note

<details>
<summary>Working context for maintainers — click to expand</summary>

None.

</details>
