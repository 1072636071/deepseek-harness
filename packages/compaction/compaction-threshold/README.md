---
description: "The user-level compaction ratio and absolute token cap for deployments or plugin authors configuring when automatic compression starts."
kind: "package-reference"
---

# @deepseek-ai/dsh-compaction-threshold

English | [中文](README.zh.md)

## Summary

`dsh-compaction-threshold` publishes the threshold overrides a person sets once and every compaction backend reads per request. It provides the optional `ctx.compactionThreshold` service with one method, `policyFor(target)`, returning a frozen object that carries only the fields the user set — an absent field means "no user value", never zero. Neither field has a default, so a deployment that never writes them keeps the backend's own thresholds exactly as before. Reads sample the live Config references and never cache, so a saved change applies to the next read without remounting the plugin.

## Table of Contents

- [Use this package](#use-this-package)
- [Understand the implementation](#understand-the-implementation)
- [Further Exploration](#further-exploration)
- [Model Experience](#model-experience)
- [Known Limitations and Deferred Work](#known-limitations-and-deferred-work)
- [Dev Note](#dev-note)

-----

<a id="use-this-package"></a>
## Use this package

Mount this package beside the compaction backend that consumes it; on its own it only answers questions. A deployment that never mounts it behaves exactly as it did before the package existed, which is why the base bundle leaves the row out.

### Smallest working composition

```yaml
- id: compaction-threshold
  name: '@deepseek-ai/dsh-compaction-threshold'
```

The row carries no `config` in the shipped Web bundle: the values belong to the person using the deployment, written later through Settings and stored in the profile patch.

### Setting the two limits

Both settings are optional and neither has a default. The generated [configuration catalog](../../../docs/config-catalog.md#deepseek-aidsh-compaction-threshold) is the exhaustive source.

| Field | Default | Meaning |
|---|---|---|
| `thresholdRatio` | none | Fraction of the model window at which compaction triggers; must be in `(0, 1]`. |
| `maxThresholdTokens` | none | Absolute trigger point in tokens; must be a positive integer. |

An unset field is omitted from `policyFor`, so the consumer falls back to its own value rather than to a zero or a guessed default. The ratio is rejected outside `(0, 1]` because zero would compact every request while nothing guarantees a compaction can make progress; the cap is rejected when it is not a positive integer. An out-of-range value rejects the plugin at load with the field name and the offending value in the message.

### Reading the policy

`policyFor({ provider, model })` returns the overrides that apply to one route. The target does not participate in the current decision; it is the place per-model overrides will attach.

```text
const policy = ctx.compactionThreshold.policyFor({ provider: 'llm-pi-ai', model: 'k3' })
// { maxThresholdTokens: 400000 } when only the cap is set
```

The returned object is frozen, and a consumer that stores it observes the values sampled at that call. Read it again on the next check rather than caching it, or a saved change will not apply.

### Where the cap actually binds

Both fields compete with the backend's own capacity limit, so the same value has very different effects per window. With the shipped `headroomTokens: 32768` and `thresholdRatio: 0.9`, a 262144-token window compacts at `229376` and a `maxThresholdTokens: 400000` changes nothing; a 1048576-token window otherwise compacts at `943718`, and the same cap moves the trigger to `400000`. The backend takes the smaller of the two, never the larger, so this package can only make compaction start earlier than the deployment already chose.

The service belongs on the root plane even though the backend that reads it is usually mounted inside an agent preset's `isolate: { compaction: true }` group. `ctx.get('compactionThreshold')` resolves the root-plane instance across that isolation, so one row serves every preset and neither name needs an `isolate` entry.

-----

<a id="understand-the-implementation"></a>
## Understand the implementation

<details>
<summary>Implementation internals — click to expand</summary>

This section explains how the service realizes the behavior above; the observable contract is covered in [Use this package](#use-this-package).

### Design decisions

- **Two independent optional fields.** Neither field implies the other: a user may cap a large window without touching the ratio, or lower the ratio without capping. Omission, not a sentinel value, is how "unset" travels.
- **Validation at load, in the constructor.** Schemastery's `min` is inclusive, so a `thresholdRatio: 0` passes the schema; the constructor reads both live values and rejects a ratio outside `(0, 1]` and a cap that is not a positive integer. Misconfiguration therefore fails where the composition is read, not at the first compaction.
- **No caching.** `policyFor` samples the Volatile references on every call, so an updated value applies to the next check while the fiber stays mounted.

### Source map

| File | Role |
|---|---|
| [`src/index.ts`](src/index.ts) | Plugin entry: `CompactionThreshold` service, `policyFor`, load-time validation |
| [`src/types.ts`](src/types.ts) | `CompactionThresholdPolicy`, `CompactionThresholdTarget`, `Config` |

</details>

-----

<a id="further-exploration"></a>
## Further Exploration

Read these pages when the package-level contract is not enough.

- [Compaction subsystem reference](../../../docs/subsystems/compaction.md) — the condensation vocabulary and the backend contract.
- [Compaction basic backend](../compaction-basic/README.md) — the backend that resolves thresholds from this policy.
- [Generated configuration catalog](../../../docs/config-catalog.md#deepseek-aidsh-compaction-threshold) — every accepted config field and its source declaration.

-----

<a id="model-experience"></a>
## Model Experience

### Compaction trigger

#### What the model sees

The policy itself adds no message, prompt section, or tool. It changes only when the backend replaces earlier history with a summary: a lower `thresholdRatio` or a `maxThresholdTokens` that binds earlier makes the model see the condensed surface sooner, and an unset or unchanged policy leaves the request untouched.

#### Token effect

The package adds no tokens to a request. The policy caps the number of tokens the next request may carry before compaction runs, so its effect is a ceiling on the history a request includes, not a change to its content.

#### KV Cache effect

Setting or changing a policy does not invalidate a reusable prefix; it changes when the backend rewrites history. When the rewritten surface lands, reuse is lost from the first replaced token, exactly as with any compaction.

## Known Limitations and Deferred Work

<a id="known-limitations-and-deferred-work"></a>


These limits define the package's current scope.

- **One global policy** — `policyFor` accepts a route but does not vary by it; per-model user overrides are deferred, and a deployment that needs them keeps using its own `modelPolicies`. A `modelPolicies` row that declares `thresholdRatio` outranks the user ratio even when it repeats the deployment default, so a deployment that pins a route keeps pinning it.
- **The cap only lowers the trigger** — it is combined with the backend's window fraction and capacity limit by taking the smaller value, so a value above that limit changes nothing and no user setting can defer compaction past the deployment's own choice.
- **Values are not persisted here** — the package reads whatever the profile supplies; writing them belongs to the Settings surface and the profile patch. That patch is one layer, so a value the deployment wrote and a value the page writes are indistinguishable, and a page reset clears the deployment's value too.

<a id="dev-note"></a>
### Dev Note

<details>
<summary>Working context for maintainers — click to expand</summary>

This Dev Note is working context for maintainers and is explicitly non-authoritative; shipped behavior lives in the sections above and the package code.

- **Why the target parameter exists** — accepting `{ provider, model }` now keeps the method signature stable for per-model overrides without a second breaking change.

</details>
