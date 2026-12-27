---
description: "General 设置里 compaction-threshold 命名空间的用户级压缩比例与绝对 token 上限设置行。"
kind: "package-reference"
---

# @deepseek-ai/dsh-client-ui-settings-compaction-threshold

[English](README.md) | 中文

## 概述

在**设置**中找到 General 区块 display 分组里的**压缩阈值**，即可设置长会话多早开始被压缩。该行暂存输入、只在保存时写入，标明用户覆盖过的值，提供恢复为未设置的控件，并拒绝字段无法接受的草稿。行只在 Host 服务 `compaction-threshold` 命名空间期间存在。

## 目录

- [使用本包](#use-this-package)
- [理解实现](#understand-the-implementation)
- [进一步探索](#further-exploration)
- [模型体验](#model-experience)
- [已知限制与延期工作](#known-limitations-and-deferred-work)
- [开发备注](#dev-note)

-----

<a id="use-this-package"></a>
## 使用本包

两个字段承载这份策略。**窗口比例**是在触发压缩之前允许占满模型窗口的比例；**最大 token 数**是绝对触发点，让大窗口更早开始压缩。两者都接受空值，空字段保存即等于恢复为未设置，这并不是错误。

点击**保存**之前不会写入任何内容。字段无法接受的草稿会阻止保存，并在字段下方说明原因：比例必须大于 0 且不超过 1，上限必须是正整数。当前带有用户值的字段会显示**已覆盖**标签，旁边是**恢复未设置**；恢复后保存发送的是 unset 而不是某个值。

行只在 Host 服务 `compaction-threshold` 命名空间期间出现，该命名空间由 `@deepseek-ai/dsh-compaction-threshold` 策略服务注册。

-----

<a id="understand-the-implementation"></a>
## 理解实现

<details>
<summary>实现细节——点击展开</summary>

宿主半侧是一个空的 `apply`，只为让本包占一条 Loader 行，客户端模块系统据此送出浏览器半侧；web-app bundle 补丁携带该行，其清单声明本包。浏览器半侧通过 `ctx.configForms.get` 绑定 `compaction-threshold` 命名空间，用 `ui-primitives` 的共享 `SettingsFormModel` 在 `ThresholdRowController` 里维护暂存表单，并通过 `ctx.configForms.whileServed` 把 `ThresholdRow` 注册进 `settings.general.group.display.item`。行内文案在本包的 `compaction-threshold` 字典里。

两个字段各自声明 `parse`，没有复用只拒绝非数字的 `settingsNumberField`：比例按 `(0, 1]` 做范围校验，上限按正整数校验，因此 `1.5` 在这里就被拒绝，而不是等到 Host。

</details>

-----

<a id="further-exploration"></a>
## 进一步探索

- [ui-settings](../ui-settings/README.zh.md)——本行依赖的设置 scope 与"命名空间被服务期间"的监视。
- [ui-settings-general](../ui-settings-general/README.zh.md)——本行注册进去的 General 区块与 display 分组。
- [ui-primitives](../ui-primitives/README.zh.md)——本行渲染的设置表单模型与字段。
- [compaction-threshold](../../compaction/compaction-threshold/README.zh.md)——注册该命名空间的宿主策略服务。

-----

<a id="model-experience"></a>
## 模型体验

无，本包是浏览器侧的设置界面，不注册任何模型面。

#### KV 缓存影响

无；本包既不组装也不发送提供方请求。

## 已知限制与延期工作

<a id="known-limitations-and-deferred-work"></a>

- **只有一份全局策略**——两个字段对所有路由生效；按模型的用户级覆盖留待宿主策略服务的 `policyFor` 目标参数。
- **行只写页面看得到的那一层 profile**——部署写进 profile 补丁的值同样读作"已覆盖"，因此恢复它也会清掉部署值。
- **上限只能降低触发点**——宿主把它与模型窗口比例合并时取较小值，因此高于该限制的值不产生任何变化；在已交付默认值下的 262144 token 窗口上，该行的上限完全不起作用。
- **部署可以固定某条路由，而这里没有任何信号**——当部署的 `modelPolicies` 以自带的 `thresholdRatio` 命名当前路由时，该值优先于本行保存的任何值。行内仍把该值显示为已覆盖，因为 profile 里确实存了它；但本行尚未报告该固定路由会忽略它。

<a id="dev-note"></a>
### 开发备注

<details>
<summary>维护者工作上下文——点击展开</summary>

无。

</details>
