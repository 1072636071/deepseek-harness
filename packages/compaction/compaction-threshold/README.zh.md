---
description: "面向部署与插件作者的上下文压缩比例与绝对 token 上限：配置自动压缩何时开始。"
kind: "package-reference"
---

# @deepseek-ai/dsh-compaction-threshold

[English](README.md) | 中文

## 概述

`dsh-compaction-threshold` 发布用户设置一次、每个压缩后端逐请求读取的阈值覆盖值。它提供可选服务 `ctx.compactionThreshold`，其唯一方法 `policyFor(target)` 返回冻结对象，只包含用户设置过的字段——字段缺席表示「用户未设置」，绝不是零。两个字段都没有默认值，因此从不写它们的部署与改动前逐字一致。读取每次都采样活配置引用、不缓存，所以已保存的改动在下次读取时生效，无需重挂插件。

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

在消费它的压缩后端旁挂载本包；单独挂载时它只回答问题。从不挂载它的部署与包出现前完全一致，这也是 base bundle 不放该行的原因。

### 最小可用组合

```yaml
- id: compaction-threshold
  name: '@deepseek-ai/dsh-compaction-threshold'
```

已交付的 Web bundle 中该行不带 `config`：这两个值属于使用该部署的人，随后经设置写入并保存在 profile 补丁里。

### 设置两项限制

两个设置都可选，且都没有默认值。生成的[配置目录](../../../docs/config-catalog.zh.md#deepseek-aidsh-compaction-threshold)是涵盖所有配置字段的真源。

| 字段 | 默认值 | 含义 |
|---|---|---|
| `thresholdRatio` | 无 | 触发压缩的窗口比例，须在 `(0, 1]` 内。 |
| `maxThresholdTokens` | 无 | 以 token 计的绝对触发点，须为正整数。 |

未设置的字段不会出现在 `policyFor` 的返回值里，因此消费方回退到它自己的值，而不是回退到零或猜测的默认值。比例在 `(0, 1]` 之外被拒绝，因为零会让每个请求都压缩，而没有任何机制保证压缩能取得进展；上限不是正整数时同样被拒绝。越界值会在加载期以含字段名与越界值的错误消息拒绝该插件。

### 读取策略

`policyFor({ provider, model })` 返回适用于某条路由的覆盖值。目标参数目前不参与判定；它是将来按模型覆盖的挂载点。

```text
const policy = ctx.compactionThreshold.policyFor({ provider: 'llm-pi-ai', model: 'k3' })
// { maxThresholdTokens: 400000 } when only the cap is set
```

返回值是冻结的，保存它的消费方看到的是调用当时采样的值。请在下次检查时重新读取而不是缓存，否则已保存的改动不会生效。

### 上限在哪里真正生效

两个字段都要与后端自身的容量限制竞争，因此同一个值在不同窗口上效果差别很大。在已交付的 `headroomTokens: 32768` 与 `thresholdRatio: 0.9` 下，262144 token 的窗口在 `229376` 处压缩，`maxThresholdTokens: 400000` 不改变任何行为；1048576 token 的窗口原本在 `943718` 处压缩，同一个上限把它移到 `400000`。后端取两者中较小的一个、绝不取较大者，所以本包只能让压缩比部署原本的选择更早开始。

即使读取它的后端通常挂在 agent 预设的 `isolate: { compaction: true }` 组里，本服务也应挂在根平面。`ctx.get('compactionThreshold')` 能跨越该隔离解析到根平面实例，因此一条行就服务所有预设，两个名字都不需要写进 `isolate`。

-----

<a id="understand-the-implementation"></a>
## 理解实现

<details>
<summary>实现细节——点击展开</summary>

本节解释服务如何实现上述行为；可观察契约已在[使用本包](#use-this-package)中完整说明。

### 设计决策

- **两个独立可选字段。** 任一字段都不隐含另一字段：用户可以只给大窗口封顶而不动比例，也可以只降低比例而不封顶。「未设置」以字段缺席传达，而不是哨兵值。
- **加载期校验放在构造函数里。** Schemastery 的 `min` 是闭区间，因此 `thresholdRatio: 0` 能通过 schema；构造函数读取两个活值，拒绝 `(0, 1]` 之外的比例与不是正整数的上限。误配置因此在读取组合处失败，而不是等到第一次压缩。
- **不缓存。** `policyFor` 每次调用都采样 Volatile 引用，因此更新后的值在下次检查时生效，而 fiber 保持挂载。

### 源码地图

| 文件 | 职责 |
|---|---|
| [`src/index.ts`](src/index.ts) | 插件入口：`CompactionThreshold` 服务、`policyFor`、加载期校验 |
| [`src/types.ts`](src/types.ts) | `CompactionThresholdPolicy`、`CompactionThresholdTarget`、`Config` |

</details>

-----

<a id="further-exploration"></a>
## 进一步探索

当包级约定不够用时阅读以下页面。

- [压缩子系统参考](../../../docs/subsystems/compaction.zh.md)——压缩词汇与后端契约。
- [压缩基础后端](../compaction-basic/README.zh.md)——从本策略解析阈值的后端。
- [生成配置目录](../../../docs/config-catalog.zh.md#deepseek-aidsh-compaction-threshold)——每个受支持配置字段及其源声明。

-----

<a id="model-experience"></a>
## 模型体验

### 压缩触发

#### 模型看到的内容

策略本身不新增任何消息、提示词片段或工具。它只改变后端何时用摘要替换更早的历史：更低的 `thresholdRatio` 或更早生效的 `maxThresholdTokens` 会让模型更早看到压缩后的表层，而未设置或未变化的策略不会改动请求。

#### Token 影响

本包不给请求增加 token。策略限制的是压缩运行前下一次请求可携带的 token 数，因此它的效果是请求所包含历史的上限，而不是内容变化。

#### KV Cache 影响

设置或修改策略不会使可复用的前缀失效；它改变的是后端改写历史的时机。改写后的表层落地时，从第一个被替换的 token 起复用失效，与任何压缩相同。

## 已知限制与延期工作

<a id="known-limitations-and-deferred-work"></a>


这些限制说明本包当前的适用范围。

- **一份全局策略**——`policyFor` 接受路由参数但不按它变化；按模型的用户覆盖已延期，需要它的部署继续使用自己的 `modelPolicies`。声明了 `thresholdRatio` 的 `modelPolicies` 行优先于用户比例，即使该值与部署默认值相同，因此固定了某路由的部署会继续固定它。
- **上限只能降低触发点**——它与后端的窗口比例与容量限制合并时取较小值，因此高于该限制的值不产生任何变化，也没有任何用户设置能把压缩推迟到部署自身选择之后。
- **本包不持久化取值**——包只读取 profile 提供的内容；写入属于设置界面与 profile 补丁。该补丁只有一层，因此部署写入的值与页面写入的值无法区分，页面上恢复也会一并清掉部署值。

<a id="dev-note"></a>
### 开发备注

<details>
<summary>维护者的工作上下文——点击展开</summary>

本开发备注是维护者的工作上下文，明确不具权威性；已交付行为以上文与包代码为准。

- **目标参数为何存在**——现在接受 `{ provider, model }` 可让按模型覆盖在不产生第二次破坏性变更的前提下复用同一方法签名。

</details>
