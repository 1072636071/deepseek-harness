---
description: "The General settings row for the user-level compaction ratio and absolute token cap of the compaction-threshold namespace."
kind: "package-reference"
---

# @deepseek-ai/dsh-client-ui-settings-compaction-threshold

English | [中文](README.zh.md)

## Summary

Open **Settings** and find **Compaction threshold** in the General section's display group to set how early a long conversation is condensed. The row stages what is typed and writes it only on save, marks a value the user overrode, offers to reset it to unset, and refuses a draft the field cannot accept. The row exists while the Host serves the `compaction-threshold` namespace.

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

Two fields carry the policy. **Window ratio** is the fraction of the model window that may fill before compaction triggers; **maximum tokens** is an absolute trigger point, so a large window starts compacting sooner. Both accept an empty field, and an empty field saves as a reset to unset, which is not an error.

Nothing is written until **Save**. A draft that is not a value the field accepts blocks the save and says why under the field: the ratio must be greater than 0 and at most 1, and the cap must be a positive whole number. A field that currently carries a user value shows an **Overridden** badge with **Reset to unset** beside it; after the reset, saving sends the unset instead of a value.

The row appears only while the Host serves the `compaction-threshold` namespace, which the `@deepseek-ai/dsh-compaction-threshold` policy service registers.

-----

<a id="understand-the-implementation"></a>
## Understand the implementation

<details>
<summary>Implementation internals — click to expand</summary>

The Host half is an empty `apply`, present only so the package holds a Loader row the client module system serves the browser half for; the web-app bundle patch carries that row and its manifest declares the package. The browser half binds the `compaction-threshold` namespace through `ctx.configForms.get`, keeps the staged form in `ThresholdRowController` over the shared `SettingsFormModel` of `ui-primitives`, and registers `ThresholdRow` into `settings.general.group.display.item` through `ctx.configForms.whileServed`. The row's copy lives in this package's `compaction-threshold` dictionary.

Both fields state their own `parse` rules rather than reusing `settingsNumberField`, which only rejects non-numbers: the ratio is range-checked against `(0, 1]`, and the cap is checked for a positive safe integer so `1.5` is refused here instead of at the Host.

</details>

-----

<a id="further-exploration"></a>
## Further Exploration

- [ui-settings](../ui-settings/README.md) — the settings scope and the served-namespace watch the row rides.
- [ui-settings-general](../ui-settings-general/README.md) — the General section and the display group the row registers into.
- [ui-primitives](../ui-primitives/README.md) — the settings form model and fields the row renders.
- [compaction-threshold](../../compaction/compaction-threshold/README.md) — the Host policy service that registers the namespace.

-----

<a id="model-experience"></a>
## Model Experience

None, as the package is a browser-side settings surface that registers no model surface.

#### KV Cache effect

None; this package neither assembles nor sends a provider request.

## Known Limitations and Deferred Work

<a id="known-limitations-and-deferred-work"></a>

- **One global policy** — both fields apply to every route; per-model user overrides are deferred to the Host policy service's `policyFor` target.
- **The row writes the only profile layer the page sees** — a value a deployment wrote into the profile patch also reads as an override, so resetting it clears the deployment's value too.
- **The cap only lowers the trigger** — the Host combines it with the model window fraction by taking the smaller value, so a value above that limit changes nothing; on a 262144-token window with the shipped defaults the row's maximum has no effect at all.
- **A deployment can pin a route with no signal here** — when the deployment's `modelPolicies` names the active route with its own `thresholdRatio`, that value outranks whatever this row saves. The row still shows the value as overridden because the profile really does hold it; it does not yet report that the pinned route ignores it.

<a id="dev-note"></a>
### Dev Note

<details>
<summary>Working context for maintainers — click to expand</summary>

None.

</details>
