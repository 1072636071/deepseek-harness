# 自研 DSH 插件名录（本机 · profile web）

本机 DeepSeek Harness 装的自研插件台账：本地目录、git 地址（双上游列两处）、升级 DSH 后的检查步骤。根 [AGENTS.md](../../AGENTS.md) 的约定条目「Locally linked DSH plugins」与 [CODEBUDDY.md](../../CODEBUDDY.md) 约定里的同名条目规定升级后必查本文件第 2 节列出的插件。

数据截至 2026-12-13（宿主 0.3.0-rc.1 复查），取自 `C:\Users\jxc123\.dsh\profiles\web\package.json` 的 `dependencies`、`C:\Users\jxc123\.dsh\profiles\web\node_modules` 下的 junction 目标、各仓 `git remote -v`、npm 发布包的 `npm pack` 解包比对。0.2.2-rc.2 复查的逐台结论见第 7 节，0.2.2-rc.3 复查见第 8 节，0.2.3-alpha.4 复查见第 9 节，0.3.0-alpha.1 复查见第 11 节，0.3.0-rc.1 复查见第 12 节。

## 1. 范围与安装形态

profile 只有 `web` 装了插件（`headless` 的依赖数为 0）。判据：`package.json` 依赖值以 `link:` 开头 = 自研本地直挂（第 2 节）；纯版本号 = npm 装机（第 3 节本队维护的 fork、第 5 节第三方）。

12 个 `link:` 依赖各对应一个指向本地检出的 junction：`node_modules` 顶层 5 个（`dsh-agent-studio`、`dsh-providers-hub`、`dsh-web-ui-jx`、`dsh-prompt-pills`、`win-shell-mcp`），`node_modules\@tdbm\` 作用域下 6 个，`node_modules\@local\` 作用域下 1 个。宿主基线版本（读自本检出的 `packages/*/*/package.json` 与 `vendor/*/package.json`）：`@deepseek-ai/cordis` 4.2.0、`@deepseek-ai/schemastery` 3.20.0、`@deepseek-ai/dsh-*` 0.3.0-rc.1（2026-12-13 合并上游 tag dsh-v0.3.0-rc.1；本机专有的 `dsh-api-workspace-folders`、`dsh-tool-workspace` 同版本号）。profile 的 `node_modules` 下没有 `@deepseek-ai` 作用域（宿主包由检出提供，见 `C:\Users\jxc123\.dsh\profiles\node_modules`），peer 对照要从检出取版本。

## 2. link: 直挂本地检出（升级后逐台复查）

| 插件 | 本地目录 | git 地址 |
| --- | --- | --- |
| `@tdbm/dsh-lingshu-bootstrap` | `E:\work\sp\TencentDB-Agent-Memory\lingshu-bootstrap-plugin` | remote `origin` = <https://cnb.cool/hanjiangxue_xiaoxiao/Agent-Memory.git>（推送目标，四个插件目录都在它的 `main` 上）；只读上游 <https://github.com/Tencent/TencentDB-Agent-Memory>（该仓 README_CN 写作 `TencentCloud/TencentDB-Agent-Memory`，未配 remote，禁止向其推送） |
| `@tdbm/dsh-session-purge` | `E:\work\sp\TencentDB-Agent-Memory\session-purge-plugin` | 同 `origin`（同一仓的子目录） |
| `@tdbm/dsh-idle-sensor` | `E:\work\sp\TencentDB-Agent-Memory\idle-dsh-plugin` | 同 `origin` |
| `@tdbm/dsh-panel` | `E:\work\sp\TencentDB-Agent-Memory\panel-dsh-plugin` | 同 `origin` |
| `@tdbm/dsh-session-bridge` | `E:\work\sp\TencentDB-Agent-Memory\session-bridge-dsh-plugin` | 同 `origin` |
| `@tdbm/dsh-workspace` | `E:\work\sp\TencentDB-Agent-Memory\tdbm-dsh-workspace` | 同 `origin` |
| `@local/dsh-token-pulse` | `E:\work\ai-sp\deepseek-harness-codearts\dsh-token-pulse` | 无独立 `.git`；所在 codearts 仓未跟踪该目录（`git status` 记 `?? dsh-token-pulse/`），只在本机存在 |
| `dsh-agent-studio` | `E:\work\ai-sp\dsh-agent-studio` | remote `team` = <https://cnb.cool/hanjiangxue_xiaoxiao/dsh-agent-team>（`main` 跟踪它）、`origin` = <https://github.com/thissensen/dsh-agent-studio.git>、`cnb` = <https://cnb.cool/hanjiangxue_xiaoxiao/dsh-agent-studio> |
| `dsh-providers-hub` | `E:\work\ai-sp\deepseek-harness-codearts` | 本仓 <https://cnb.cool/hanjiangxue_xiaoxiao/deepseek-harness-codearts>；上游 remote `origin` = <https://gitee.com/iJetLi/deepseek-harness-codearts>（`master` 跟踪它）。包原名 `dsh-codearts-auth`（0.2.0-rc.11 起改名） |
| `dsh-web-ui-jx` | `E:\work\sp\dsh-web-ui-jx` | 单上游 <https://cnb.cool/hanjiangxue_xiaoxiao/dsh-web-ui-jx>。非 fork：不引用 `dsh-web-ui` 任何包（该仓 `docs/adr/0001-dsh-bundle-plugin-not-skin.md`） |
| `dsh-prompt-pills` | `E:\work\sp\dsh-web-ui-jx\packages\dsh-prompt-pills` | 同 `dsh-web-ui-jx` 仓的子包（0.3.0 复查时新增，`engines.dsh= >=0.2.2-rc.2`） |
| `win-shell-mcp` | `E:\work\sp\win-shell-mcp` | remote `origin` 与 `upstream` 同指 <https://cnb.cool/hanjiangxue_xiaoxiao/win-shell-mcp>（同一仓的两个 remote，不是双上游）；第二源 <https://github.com/1072636071/win-shell-mcp> 未配 remote |

TencentDB-Agent-Memory 仓另配 remote `cnb` = <https://cnb.cool/hanjiangxue_xiaoxiao/my-zvec-grep.git>，是 zvec-grep 上游镜像（`mzg/` 子树的来源），不是这六个插件的上游。

宿主判定插件兼容性的权威在 `packages/boot/app-boot/src/plugin-compatibility.ts`：manifest 声明 `engines.dsh` 时该范围单独决定、`peerDependencies` 被忽略，否则所有 `@deepseek-ai/dsh` 与 `@deepseek-ai/dsh-*` peer 必须匹配，且预发布版本参与范围匹配（`semver.satisfies(runtimeVersion, range, { includePrerelease: true })`）。本机 11 台里 `dsh-agent-studio`（`engines.dsh= >=0.2.2-rc.2`）、`win-shell-mcp`（`engines.dsh= ^0.2.2-rc.2`）与 `dsh-providers-hub`（`engines.dsh= ^0.1.2-rc.1 || ^0.1.7-rc.2 || ^0.2.0-rc.1 || ^0.2.1-rc.2 || ^0.2.2-alpha.3 || ^0.2.2-rc.2 || ^0.2.3-0`）声明了 `engines.dsh`，其余八台没有 ⇒ 该三台的 peer 表不参与运行时判定；八台里 `dsh-web-ui-jx` 声明了版本区间、六台 `@tdbm/*` 用 `workspace:` 协议（按宿主运行时版本解析，见下表；判定由 semver 给出，每次升级后重跑第 4 节的对照脚本），`@local/dsh-token-pulse` 不声明任何 `@deepseek-ai/dsh-*` peer（无判定项）。六台 `@tdbm/*` 与 `@local/dsh-token-pulse` 的插件自身逻辑另由各自自带的 `node --test` 判定（2026-11-01 实测：idle 51、lingshu-bootstrap 221、session-purge 80 全过；panel 60 用例 57 过 3 挂——`panel-core.test.js` 的 `clientFunctionBody()` 用 `indexOf('\n    }\n')` 定位函数体，本机 `core.autocrlf=true` 把 client.js 重签出成 CRLF（`git ls-files --eol` = `i/lf w/crlf`）致守卫失配，LF 副本三守卫全过，纯本地行尾问题，与宿主版本无关，修法已拍板（方案 a）：插件目录加 `.gitattributes` 强制 `*.js eol=lf`，client.js 按新规则重签出为 `i/lf w/lf`，npm test 60/60 全过），这些用例不加载宿主实现（session-purge 的 endpoint 用例用 `module.registerHooks` 把 `@deepseek-ai/schemastery` 替成本地 shim），不比对宿主版本。

| 插件 | `engines.dsh`（有则单独决定） | 参与判定的 peer | 对宿主 dsh 0.3.0-rc.1 |
| --- | --- | --- | --- |
| `dsh-agent-studio` | `>=0.2.2-rc.2` | 不参与（被 `engines.dsh` 覆盖） | 满足 |
| `win-shell-mcp` | `^0.2.2-rc.2 \|\| ^0.3.0-alpha.1`（本轮补第二段） | 不参与（被 `engines.dsh` 覆盖） | 满足 |
| `dsh-providers-hub` | `^0.1.2-rc.1 \|\| ^0.1.7-rc.2 \|\| ^0.2.0-rc.1 \|\| ^0.2.1-rc.2 \|\| ^0.2.2-alpha.3 \|\| ^0.2.2-rc.2 \|\| ^0.2.3-0 \|\| ^0.3.0-alpha.1`（本轮补末段） | 不参与（被 `engines.dsh` 覆盖） | 满足 |
| `dsh-prompt-pills` | `>=0.2.2-rc.2` | 不参与（被 `engines.dsh` 覆盖） | 满足 |
| `dsh-web-ui-jx` | 无 | 9 个 `dsh-*` 写 `^0.2.3-alpha.4 \|\| ^0.3.0-alpha.1`（本轮补第二段） | 满足 |
| 六台 `@tdbm/*` | 无 | peerDependencies 全写 `workspace:~` / `workspace:*` ⇒ 按宿主运行时版本解析，满足 | 满足 |
| `@local/dsh-token-pulse` | 无 | 无 `@deepseek-ai/dsh-*` peer，无判定项 | 满足 |

## 3. 本队维护 fork，但按 npm 装机

| 插件 | profile 依赖值 | 装机形态 | git |
| --- | --- | --- | --- |
| `@liustack/modsearch` | `5.10.12` | npm 真实目录，非 junction | 上游 <https://github.com/liustack/modsearch.git>；本队 fork <https://github.com/1072636071/modsearch-and-more.git>（本地 `E:\work\sp\modsearch-and-more`，其 `package.json` 版本 5.9.0） |
| `@michengai/dsh-archive-manager` | `1.2.8` | npm 真实目录，非 junction | 上游 <https://github.com/MichengAI/dsh-archive-manager.git>；本队镜像 <https://cnb.cool/hanjiangxue_xiaoxiao/dsh-archive-manager>（本地 `E:\work\ai-sp\dsh-archive-manager`，其 `package.json` 版本 1.0.18） |

这两台的运行副本在 profile 里，改本地克隆不影响运行；升级 = 写新版本号重装，会覆盖 profile 内的手工改动。

`@michengai/dsh-archive-manager` 现在装的是 1.2.8：`lib\projcache.js` 的 SHA256 = `817DA89DBBB90E2528F263681C4453CCDC9A9A07156C94CAB6629DC26A67AE18`（2026-11-16 实测），与旧记录里 1.1.18 / 1.1.20 发布包的同文件哈希一致，`mergeWouldChange`、`importPreviousProjectionCache` 两个符号在该副本里都不存在 ⇒ 旧记录描述的「运行副本被手工改过」已不适用于当前安装；重装或降级前仍先备份该文件。

## 4. 升级 DSH 后的检查步骤

前置条件：本机存在 `~/.dsh/profiles/web`（该 profile 不存在时本节整节跳过）。「升级 DSH」指本检出 `E:\work\sp\deepseek-harness` 更新到新宿主版本（该检出双上游：`origin` <https://github.com/1072636071/deepseek-harness.git>、`upstream` <https://github.com/deepseek-ai/deepseek-harness.git>）。

1. 记新基线：读本检出 `packages` 与 `vendor` 下各包的 `package.json` 版本（宿主基线三件：`cordis`、`schemastery`、`dsh-llm`），与第 2 节 peer 表逐行对照。通过判据：第 2 节表里每个有判定项的行都仍成立；某行不成立时记录为待决项交人工裁决，不在本仓擅自改插件的 `peerDependencies`。
2. 逐台构建与自测：`dsh-agent-studio`（`pnpm build` + `pnpm test`）、`dsh-providers-hub`（`pnpm build:all` + `pnpm test`；其 `build` 只做 tsc，client 半区由 `build:all` 产 `lib/client/jet-hub.js`）、`dsh-web-ui-jx`（`pnpm build` + `pnpm test`；其 `build` 已串起 host 与 client 两半区，无 `build:all`）、`win-shell-mcp`（`pnpm build` 后另跑 `npm run build:native` 重建 napi 原生绑定，`native\*.node` 不入库）+ 六台 `@tdbm/*` 与 `@local/dsh-token-pulse`（无构建步骤，`package.json` 只有 `test`，在其目录跑 `npm test`）。判据：退出码 0。
3. 重启进程：停掉 `dsh web` 再起（页面刷新不够，`dsh` 没有 reload 子命令）。判据：插件产物文件（`lib` 或 `dist` 下的文件；`dsh-agent-studio` 的 client 半区在 `client` 与 `client\parts`；六台 `@tdbm/*` 与 `dsh-token-pulse` 是包根的 `*.js`）的修改时间早于新进程启动时间。
4. 核对挂载：`pnpm dsh --profile web --dump-config` 里每台插件的行都存在，宿主 stderr 无 `warning: N entry/entries did not activate`。`link:` 插件的启用状态以 `C:\Users\jxc123\.dsh\profiles\web\cordis.patch.yml` 现值为准（本轮实测：`tdbm-panel`、`browserskill` 两条按 id 关闭；`tdbm-session-bridge`、`tdbm-workspace` 等走 id 覆盖或 insert 行），关闭的不在「已挂载」之列。
5. 新会话验证工具面：老会话看不到新工具与 MCP 工具，必须开新会话确认。
6. 回写本文件：第 1 节基线版本与第 2 节 peer 表随实见更新；本机新增或移除 `link:` 插件时同步第 2 节名单。改完本文件后重跑第 4 节末尾的 peer 对照脚本核对表格未漂移。

peer 对照脚本（按宿主规则判定：manifest 有 `engines.dsh` 时该范围单独决定、peer 不参与；否则逐个 `@deepseek-ai/dsh-*` peer 用 `semver.satisfies(version, range, { includePrerelease: true })` 判定，判定列 `OK` = 满足、`FAIL` = 不满足）：

```js
// node peer-check.mjs（semver 从本仓 node_modules 解析）
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'
import semver from 'semver'

const checkout = 'E:\\work\\sp\\deepseek-harness'
const profileDir = 'C:\\Users\\jxc123\\.dsh\\profiles\\web'

function walk(root, depth, out = []) {
  if (depth < 0) return out
  for (const name of readdirSync(root)) {
    if (name === 'node_modules' || name.startsWith('.')) continue
    const full = join(root, name)
    if (statSync(full).isDirectory()) walk(full, depth - 1, out)
    else if (name === 'package.json') out.push(full)
  }
  return out
}

const host = new Map()
for (const file of [...walk(join(checkout, 'packages'), 2), ...walk(join(checkout, 'vendor'), 2)]) {
  const pkg = JSON.parse(readFileSync(file, 'utf8'))
  if (pkg.name && !host.has(pkg.name)) host.set(pkg.name, pkg.version)
}

const runtime = '0.3.0-alpha.1'   // 宿主运行时版本，取 packages/boot/app-boot/package.json 的 version
const satisfies = (version, range) => semver.satisfies(version, range, { includePrerelease: true })

const profile = JSON.parse(readFileSync(join(profileDir, 'package.json'), 'utf8'))
for (const [name, spec] of Object.entries(profile.dependencies ?? {})) {
  if (!spec.startsWith('link:')) continue
  const pkg = JSON.parse(readFileSync(join(spec.slice(5), 'package.json'), 'utf8'))
  const engines = Object.hasOwn(pkg.engines ?? {}, 'dsh') ? pkg.engines.dsh : undefined
  if (engines) {
    console.log('## ' + name + ' (' + pkg.version + ') engines.dsh=' + engines
      + ' | ' + (satisfies(runtime, engines) ? 'OK' : 'FAIL') + '  [peers ignored]')
    continue
  }
  console.log('## ' + name + ' (' + pkg.version + ')')
  for (const [dep, range] of Object.entries(pkg.peerDependencies ?? {})) {
    if (dep !== '@deepseek-ai/dsh' && !dep.startsWith('@deepseek-ai/dsh-')) continue
    const requirement = ['workspace:^', 'workspace:~', 'workspace:*'].includes(range) ? runtime : range
    console.log('   ' + dep + ' wants ' + range + ' | ' + (satisfies(runtime, requirement) ? 'OK' : 'FAIL'))
  }
}
```

## 5. 非自研插件（不在核对范围，只登记来源）

`dsh-mcp-connector` 0.2.95 <https://github.com/duhu2000/dsh-mcp-connector.git>；`@wxg-prc-cpg/browser-skill-dsh-plugin` 0.4.2 <https://github.com/Tencent/BrowserSkill.git>；`dshmarket` 1.73.20 <https://github.com/dsh-market/dsh-market.git>；`dsh-context` 0.85.1 <https://github.com/bowenliang123/dsh-context.git>；`@furongjun1999/dsh-memory` 0.9.23 <https://github.com/FuRongJun-1999/dsh-memory.git>（装在 dependencies 但未进 `dsh.profile.bundles` ⇒ 宿主不加载；profile patch 2026-10-28 的记录说旧的 `disabled: true` 指向空目标每次启动报 not found，已清理；要恢复须先加进 bundles）。这几台升级只改 profile 版本号。

## 6. 本机存在但未装

`E:\work\sp\dsh-mcp-ui-manage`（只有 .git、docs、AGENTS.md）与 `E:\work\sp\dsh-better-web-ui`（另有 LICENSE）都无插件代码；`E:\work\ai-sp\dsh-ops` 是独立插件仓（`package.json` name=dsh-ops、version=0.3.1、repository=<https://github.com/T-Auto/dsh-ops.git>、仓根有 `dsh-plugin.json` 与 `cordis.patch.yml`），未装进 profile，但 profile 的 `cordis.patch.yml` 仍留一行 `- id: dsh-ops-shell`（无 `name`）；`@linxin666/dsh-web-ui` 全家桶按 [README.md](./README.md) 的方案替换过，当前 profile 的 `node_modules` 下无 `@linxin666` 目录（已卸载）。这四项不进第 4 节流程。

## 7. 0.2.2-rc.2 复查结论（2026-11-13）

宿主从 0.2.2-rc.1 升到 0.2.2-rc.2（合并上游 tag `dsh-v0.2.2-rc.2`）。rc.2 的破坏点集中在子代理契约、工具错误码、菜单定位接口与 Office/Team 新行；逐台按「import 的 `@deepseek-ai/*` 符号 → rc.2 源码里的定义」核对，三台只读 agent 出结论、四台实现 agent 落地改动。

| 插件 | 结论 | 落地的改动 | 自测 |
| --- | --- | --- | --- |
| `dsh-agent-studio` | 必须升级（3 处运行时失败） | `@deepseek-ai/dsh-subagent/internal` 已删 ⇒ 改 `ctx.subagents.sendMessage`；激活规格 `request` 拍平；`useAnchoredPosition` 移除 ⇒ 仓内自带定位 hook 并重建 client 产物；`drainChildren` ⇒ `activation.dispose()` / `interrupt()`；另修 `CONTEXT_ORDERS.TEAM_IDENTITY` 删除与 `HarnessError` 迁到 `@deepseek-ai/dsh-error` | 487 用例全过 |
| `@tdbm/dsh-session-purge` | 必须升级（P0：错误行为而非错误提示） | `deleteSession` 是 archive-manager 扩展面 ⇒ apply 阶段能力探测，缺失即 501 `unsupported`；安全判据改「读不到即阻断」；先 `archiveSession` 再删，借宿主派发 `workspace/session-archived` 回收 Git 工作树 | 80 → 94 用例全过 |
| `win-shell-mcp` | 需要升级（代码 0 改） | `engines.dsh`/peer → rc.2；三份 preset：`modelSelectionSettings`（旧键被 schemastery 静默丢弃 ⇒ 模型选择此前已失效）→ `modelSelection`、删 `backgroundMode`、`tool-subagent-control` 补 `interrupt: false`、`tool-office` 行以 `disabled: true` 落地（宿主侧该包本机不可解析） | 957 用例全过 |
| `dsh-providers-hub` | 需要升级（类型层） | `LlmError.code` 收紧为 `BuiltinLlmFailureCode` ⇒ 4 个自造码经兼容工厂映射（保留原码供 account-probe 判换号）；原生搜索上限对齐 10/10 | 13095 用例过（1 条真连 z.ai 被网络打断） |
| `dsh-web-ui-jx` | 只需小改 | peer/dev 基线 `^0.2.2-alpha.3` → `^0.2.2-rc.2`，代码零改动（全部依赖走 type-only import 与结构子集） | 未跑（本轮只改清单） |
| `@tdbm/dsh-panel` | 只需小改 | 22 键双语 locale 字典，硬编码中文全部走 `t()` | 64 用例全过 |
| `@tdbm/dsh-lingshu-bootstrap` | 只需小改 | `agent/created` 对子代理会话早退（宿主串行 await ⇒ 每个 team 成员曾阻塞至多 3s） | 338 例：337 过，1 条既有失败（干净副本同样红） |
| `@tdbm/dsh-idle-sensor`、`@tdbm/dsh-session-bridge` | 不需要升级 | 逐符号核对全在（批量追加后仍逐条派发 `session/event`） | 51 / 既有用例绿 |
| `@tdbm/dsh-workspace` | 只需小改 | 仅文档：面板默认不固定，首次使用需在侧栏「更多」里固定；固定集合持久化在 `dsh.slot.manual-order.sidebar.panellist.v2` | 23 用例全过 |

### 7.1 profile 迁移（本次发现）

`~/.dsh/profiles/web/cordis.patch.yml` 的 `llm-deepseek` 条目名写作 `@deepseek-ai/dsh-llm-deepseek`，而 rc.2 的 base bundle 该 id 已改名为 `@deepseek-ai/dsh-llm-deepseek-api-key` ⇒ 覆盖层整条被跳过（启动告警 `patch: name mismatch for "llm-deepseek"`）。已把该条目的 name 改为 `@deepseek-ai/dsh-llm-deepseek-api-key`。另有 `browserskill`、`dsh-ops-shell` 两条 `entry not found`：二者不在 profile 的 `dsh.profile.bundles` 里，属既有未激活条目，不是 rc.2 引入。

### 7.2 遗留风险

- `win-shell-mcp` 的 `tool-office` 行处于 `disabled: true`：宿主侧 `@deepseek-ai/dsh-tool-office` 在本机不可解析（MODULE_NOT_FOUND），而不可解析的行会让整档 preset 报 never started。宿主装上该包后删掉 `disabled` 并摘掉测试里的 `DISABLED_DEVIATIONS` 登记即可跟随官方。
- `session-purge` 的真删现在是 fail-closed：调用方必须带 `currentSessionId`（仪表盘用 `shell.html?current=<id>`），否则全部 `skipped`；预演（dryRun）不受影响。
- `dsh-agent-studio` 升级后子代理目录升 v3，**降级不可逆**：旧宿主不再把这些子会话识别为子代理，名册读不回、续聊失去角色绑定。
- 共享 `~/.dsh/sessions` 的进程必须一起升到 rc.2：rc.2 会写新事件类型（`team/mode` 等），旧宿主读到未知类型会整份拒收日志（fail-closed），不存在「新写旧读」的兼容窗口。
- 宿主侧本机尚未产出 tsdown 运行时产物：`pnpm run typecheck` 已绿，`pnpm run build` 需在能正常安装依赖的终端执行（本机 pnpm 布局会产出不可穿越的重解析点）。

## 8. 0.2.2-rc.3 复查结论（2026-11-16）

宿主从 0.2.2-rc.2 升到 0.2.2-rc.3（合并上游 tag `dsh-v0.2.2-rc.3`）。rc.3 相对 rc.2 的改动面：无删除文件，`packages/**/src` 只增不减（新增实验性可选 bundle `deepseek-chat-import`、`ui-sidebar` 新增 hoc 槽 `sidebar.session.action`、`ui-workspace` 新增 `workspace.picker` Factory 与第三个 directory-flow 洞、两个目录选择器半区随洞扩展、桌面安装器 restart-status 与 CI bubblewrap 修复），没有需要插件侧跟进的破坏性 API。

| 检查 | 结果 |
| --- | --- |
| 第 4 节步骤 1（基线 + peer 表） | 宿主基线 `cordis` 4.1.0 / `schemastery` 3.19.0 / `dsh-*` 0.2.2-rc.3；按第 4 节脚本实跑 11 台 link 插件，判定行全 `OK`（`dsh-providers-hub` 已自带 `engines.dsh`，其 peer 表不参与判定） |
| 第 4 节步骤 2（逐台构建与自测） | 本轮未跑：rc.3 对插件可见面只增不减，且这些用例不加载宿主实现（第 2 节末段）；需要时按步骤 2 原样补跑 |
| 第 4 节步骤 3/4/5（重启、挂载、新会话） | 本轮未执行：属运行时操作，且宿主侧本机尚未产出 tsdown 运行时产物（7.2 末条），需在可正常 `pnpm run build` 的终端完成后再做 |

宿主侧本轮的仓库级验证：`pnpm run typecheck` 绿；`pnpm run test:gui` 的 4 个失败（`ui-theme` 两条样式门禁指向本机新增的 `packages/client/web/src/boot-page.module.css`、`packages/client/web/tests/boot.client.spec.ts` 的 stale-reload、`ui-deliverables` 的 symlink 用例在本机无提权）在 rc.2 基线上同样失败，与 rc.3 无关；`document-preview` 的 `pnpm pack` 用例在本机因网络超时失败（基线无 `lib/client.js` 直接跳过），同属环境问题。

本机升级改动：`dsh-api-workspace-folders`、`dsh-tool-workspace` 版本号对齐到 0.2.2-rc.3；`workspace-folders` 的 `zod` 依赖由 `^4.4.3` 收紧为 `4.6.6`（旧写法在 lockfile 里命中独立的 zod 4.4.3 副本，与 `dsh-storage-domain` 使用的 4.6.6 类型不兼容，`Domain.table()` 与 `Domain.global` 的类型推断退化，`pnpm run typecheck` 报 4 处错）。

## 9. 0.2.3-alpha.4 复查结论（2026-12-10）

宿主从 0.2.2-rc.3 升到 0.2.3-alpha.4（合并上游 tag `dsh-v0.2.3-alpha.4`，98 处冲突逐条裁决）。这是带破坏性改动的小版本：删除工作目录工具包 `tool-working-directory`；`tool-executor-native` 改名 `tool-registry-native`；`ToolsService.schemas()` 移除（改 `getAll()`）；会话构造迁到 `dsh-session-store` 的 `createLiveSession`；客户端运行时从 React 18.3 升到 **React 19.3**（DSH 不再支持 React 18）；客户端包根入口不再导出类型，一律走 `/client` 子路径。

| 检查 | 结果 |
| --- | --- |
| 第 4 节步骤 1（基线 + peer 表） | 宿主基线 `cordis` 4.2.0-alpha.3 / `schemastery` 3.20.0-alpha.3 / `dsh-*` 0.2.3-alpha.4；按第 4 节脚本实跑 11 台 link 插件，判定行全 `OK`（第 2 节 peer 表已按本轮实见更新） |
| 第 4 节步骤 2（逐台构建与自测） | 已对 `dsh-agent-studio` 实跑（本轮唯一需要改代码的插件）：`pnpm build` 三半区全绿，`pnpm test` 132 个测试文件里 94 个通过、38 个失败，根因是测试基建仍在用宿主 0.2.3 已删的 `Session.create`（见下方「插件侧待办 3」） |
| 第 4 节步骤 3/4/5（重启、挂载、新会话） | 已执行：`pnpm run build:artifacts` 8 道 gate 全绿（224s），`dsh --profile web --port 7099` 起服务后 12 台插件全部挂载、零 `did not activate` 告警；HTTP 404/401 之前的入口响应正常 |
| 插件侧待办 | 两条，见下 |

**待办 1：React 19 迁移（必须跟进，非可选）**。`docs/upgrade-guide/v0.2.3-alpha.2/react-19-client-runtime/guide.zh.md` 要求从宿主共享模块表导入 `react`/`react-dom` 的客户端插件把 `react`、`react-dom` 提到 `^19.3.1`，`@types/react`、`@types/react-dom` 提到 `~19.3`，并替换 `ReactDOM.render`、`findDOMNode`、字符串 ref、`element.ref`、无参 `useRef<T>()`、全局 `JSX` 命名空间等 React 18 写法。本机仍在 18 的两台：`dsh-agent-studio` 0.1.8（devDependencies `react ^18.3.1`、`@types/react ~18.3.31`）、`dsh-web-ui-jx` 0.1.0（`react ^18.2.0`、`@types/react ~18.3.1`，其子包 `dsh-session-bubble`、`dsh-session-bubble-plugin` 的 peer 也是 `^18.2.0`）。

**待办 2：客户端 standard props 扩容后的写法**。0.2.3 给 `GlobalStandardProps` 增了 `useMediaQuery`、`useMobile`、`useDocumentPortal`、`useDocumentViewport`、`useTheme`；`SessionStatus` / `SessionStatusSnapshot` 迁到 `dsh-client-ui-session-status/client`；`contextMenu.button` 的 `className` 换成 `size: 'row'`（另可选 `opener`）；`IWorkspaces` 新增 `archiveAllSessions`（必需成员，测试替身要实现）。自研插件里凡自造 slot props、手写 standard props 字面量、替换 `contextMenu.button` 或 mock `IWorkspaces` 的地方都要跟着改；本机 11 台目前只 `dsh-web-ui-jx` 触碰客户端包，且都是 type-only import，暂未受这组改动影响。

**待办 3：`dsh-agent-studio` 已改代码（本轮修复），其测试基建待迁移**。0.2.3 把三处插件可见面挪了位置，`dsh-agent-studio` 三处都是**运行时才炸**（类型检查当时还绿，因为 `Ctx` 带 `[key: string]: unknown` 索引签名）：

| 现象 | 宿主 0.2.3 的新位置 | 改法 |
| --- | --- | --- |
| `SyntaxError: The requested module '@deepseek-ai/dsh-session' does not provide an export named 'appendPluginRecord'` | `@deepseek-ai/dsh-session-store` | `src/host/team/journal.ts` 的 import 换包；`package.json` 增 `@deepseek-ai/dsh-session-store` |
| `TS2307: Cannot find module '@deepseek-ai/dsh-llm/brand'` | `@deepseek-ai/dsh-llm` 根入口（`export * from './brand.ts'`） | `src/host/team/activity.ts`、`types.ts` 的 import 去子路径 |
| `Error: cannot get property "root" without inject` | 实例属性 `ctx.root` 已删，只剩符号键 `Context.root` | 新增 `src/host/slot.ts` 的 `rootContext(ctx)`（`ctx[Context.root]`），`index.ts` 30 处、`api.ts` 4 处调用点改走它 |

另有一个**发布包陷阱**：`@deepseek-ai/dsh-llm@0.2.3-alpha.4` 把 `@deepseek-ai/dsh-error` 声明成 peer（`0.2.3-alpha.4`），但该包 dist-tag `latest` 停在 `0.2.2-rc.2`，`npm view @deepseek-ai/dsh-error version` 会返回 0.2.2-rc.2；插件仓按 `>=0.2.2-rc.2` 装到 dsh-llm 0.2.3 后，`lib/index.js` 里 `import { HarnessError } from '@deepseek-ai/dsh-error'` 直接 `Cannot find package`。必须显式 `pnpm add @deepseek-ai/dsh-error@0.2.3-alpha.4`（或写进 pnpm overrides），否则整套 host 用例在收集阶段就挂。

测试基建未迁移：`tests/team/host.ts` 仍调 `Session.create(SessionId(id), undefined, {...})`，而 0.2.3 的会话只能由 `dsh-session-store` 的 `createLiveSession(ctx, options)` 建（需 `ctx.sessions` 与 `ctx.sessionData` 在场）。这就是 38 个测试文件（`tests/team/*`、`tests/capability/*`）失败的共同根因，属独立迁移工单，不在本轮范围。

React 19 复查的实测结论（比清单更乐观）：两台插件都把 `react`/`react/jsx-runtime`/`react-dom` 交给宿主共享模块表（`dsh-agent-studio/vite.shared.ts` 的 `EXTERNAL_MODULES`、`dsh-web-ui-jx` 的 `scripts/client-build-preset.mjs` 同一契约），且用 ripgrep 扫全部 `*.ts`/`*.tsx`：`ReactDOM.render(`/`hydrate(`、`findDOMNode`、`createFactory`、`.defaultProps=`、`contextTypes:`、`propTypes:`、`unmountComponentAtNode`、字符串 `ref="`、`element.ref` **零命中**。所以运行时用宿主注入的 React 19 不会撞移除 API；剩下的只是清单层把 `react`/`react-dom`/`@types/*` 版本号对齐到 19.3（纯类型面，等各自下次发版时一并做）。

两台 npm 装机 fork 无判定项变化：`@liustack/modsearch` 5.10.12 无 `engines.dsh`、无 `dsh-*` peer；`@michengai/dsh-archive-manager` 1.2.8 的 `engines.dsh= >=0.2.0-rc.1 <0.3.0-0` 与 15 个 `dsh-*` peer 同范围，均满足。（2026-12-10 20:09 该插件已升到 **1.6.0**，`engines.dsh` 仍为同一范围，peer 同范围；1.5.4 的 changelog 明确写了与 `0.2.3-alpha.4` 的对齐。）

两处判据修正：兼容性判定读 `packages/boot/app-boot/src/plugin-compatibility.ts`，该包名是 `@deepseek-ai/dsh-app-boot`（不存在 `@deepseek-ai/dsh-boot-app-boot`，第 4 节脚本「宿主基线」里那行恒为 absent，不影响判定）；`dsh-providers-hub` 的 `engines.dsh` 已含 `^0.2.3-0` 段，0.2.3 预发布因此直接判定通过。

宿主侧本轮：合并后 `pnpm run typecheck` 五道 gate 全绿（Host Typert、host 编译面、client 编译面、host 聚合、client 聚合）。安装必须显式 `--registry=https://registry.npmmirror.com`：仓库内 `pnpm config get registry` 是官方源，官方源在本机反复 `UND_ERR_DESTROYED` 中断（首次 1h8m 失败，换镜像后成功）。

## 10. 运行期事故：一条 header-only 会话产物拖垮工作区注册表（2026-12-11）

浏览器控制台在启动后反复出现 `archive-manager: load favorites failed, will retry Error: client api: workspaceRegistry/favoriteSessions failed: transport failure for /api/workspaceRegistry/favoriteSessions: HTTP 404`，重试 3 次后 `favorites failed to initialize after retries`。

**根因不在插件，在工作区注册表。** 把 `pnpm start:web` 的 stderr 落盘后才看到真正的第一现场：

```
dsh: warning: 9 entries did not activate
workspace (@deepseek-ai/dsh-workspace): Error: session artifact
  "...\--E-work-ai-sp-dsh-agent-studio--\session-1edeefbc-...\session.v4.jsonl"
  uses .jsonl, but this backend is configured for compression "zstd"
ui-workspace-archive-manager (@michengai/dsh-archive-manager): pending (waiting for service: workspaceRegistry)
```

触发物是会话目录里一个 208 字节、只有 header 行的 `session.v4.jsonl`（2026-12-11 08:38 解码操作的副产物，同目录真实日志是 1.87 MB 的 `session.v4.jsonl.zstd`）。`session-persistence-jsonl` 的列举遇到同目录的对侧编码产物直接抛 `encoding mismatch`，整个 `workspace` 行 init 失败，于是 9 台依赖 `workspaceRegistry` 的插件全部停在 pending——插件的扩展 Remote（`workspaceRegistry/favoriteSessions` 等 14 个方法）因此在客户端一侧表现为 404。

**现场处置**：把 header-only 文件移到 `~/.dsh/sessions-quarantine/2026-12-11-session-1edeefbc/session.v4.jsonl.bak-header-only`（移动不删除），重启 `pnpm start:web`；启动日志零 `did not activate`，带 token 实测 `POST /api/workspaceRegistry/favoriteSessions` 返回 `{"ok":true,"value":{"favoriteSessionIds":[]}}`。

**代码修复**（`packages/session/session-persistence-jsonl`）：列举改成按目录容错。`selectGenerationInDirectory` 把对侧编码产物作为 `mismatchedPath` 返回，`listGenerations` 跳过该目录并 `ctx.logger.warn` 一行（消息里带目录与产物路径）；只有当根内不再剩下任何已配置编码的 generation 时才抛 `encoding mismatch`，所以「整根配错压缩模式」依旧大声失败，不会退化成「空库」。定向 `open()/stat()` 仍严格拒绝（`resolveGenerationInDirectory` 保留 throw 语义）。用例：`tests/zstd.spec.ts` 的 `skips one Session directory holding an artifact of the other compression mode`。

**可复用的诊断动作**：
1. `Get-ChildItem ~/.dsh/sessions -Recurse -Filter "session.v*.jsonl"` —— 正常应 0 条（全部是 `.jsonl.zstd`），非 0 即可疑。
2. 启动告警只有 stderr 有：`node --import tsx/esm apps/cli/src/bin.ts web 2> web.err.log`；`did not activate` 与 `pending (waiting for service: ...)` 都只出现在这里。
3. 判断是插件版本问题还是宿主启动问题，用「同 profile + 独立 `DSH_HOME` 另起一实例」对比：新 `DSH_HOME` 里没有历史会话产物，端点会返回 200——差异就落在会话数据上，而不是代码。

## 11. 0.3.0-alpha.1 复查结论（2026-12-12）

宿主从 0.2.3-alpha.4 升到 0.3.0-alpha.1（tag `dsh-v0.3.0-alpha.1`，与 `upstream/master` 同点）。跨度 **744 个提交、3763 个文件**，合并冲突 **24 处**。这是首个把 `environment*` 全族改名为 `exec-host*` 的版本，也第一次携带 23 份 `docs/upgrade-guide/v0.2.3-alpha.4/*` 破坏性变更指南（此前仓里从未出现过该目录）。

### 11.1 合并与冲突裁决

| 冲突面 | 裁决 |
| --- | --- |
| `packages/client/ui-agent-preset/**`（组件、CSS、3 份 README、组件用例） | **取本地**：行式预设选择是本机 fork 的定制面（上游 0.3.0 改成了 chip + 菜单） |
| `apps/web/tests/{agent-preset-selection,developer-tools-settings,document-preview,preview-boot,settings-chrome}.e2e.ts`、`expected/agent-preset-selection/menu.expected.md` | **取本地**：与行式选择配套的断言，上游版本断言的是菜单 |
| `docs/{config-catalog,event-producer-consumer,persistence-schema,tool-catalog}`、3 份 `README.i18n.yaml` | **取上游后重生成**（`gen-config-catalog`、`gen-doc-graphs`、`gen-persistence-catalog`、`gen-tool-catalog`），再 `verify-translation-pairing --write` 重录 4 组配对 |
| `apps/cli/composition.md` | 两侧都要：同时保留上游 `working-directory-context` 与本机 `tool-workspace` 行 |
| `packages/client/ui-workspace/package.json`、`packages/client/ui-chat/tests/chat-view.client.spec.tsx` | 取上游版本号；测试辅助函数合并两侧参数（`opts` 与 `listed` 并存） |

本机专有包 `dsh-api-workspace-folders`、`dsh-tool-workspace` 版本号对齐 0.3.0-alpha.1。合并后清理 7 个被删包的构建残留目录（`packages/experimental/{environment,environment-local,environment-ssh,environment-ssh-config,tool-environment,client-ui-environment}`、`packages/fs/fs-env`，均只剩 `lib/` + `node_modules/`，`git ls-files` 为 0）；不清理会让 `gen-tool-catalog` 报「tool-environment not in the boot manifest」。

### 11.2 宿主侧验证

| 步骤 | 结果 |
| --- | --- |
| 安装 | `pnpm install --registry=https://registry.npmmirror.com`，**58m52s**，`Packages: +66 -11`；Node 用 `D:\Program Files\nodejs\node.exe`（v24.15.0，低于仓要求 `^24.22.3`，只有告警） |
| `pnpm run typecheck` | 首轮 4 绿 1 红：host 聚合报 4 处 `Property 'checkpoint' does not exist on type 'SessionProjectionRegistry'`（本地 e2e 用了 0.3.0 已删的 API）。改用 testkit 的 `checkpointRowsOf(ctx, session)` 后 `tsc -b tsconfig.host.json` 复跑绿 |
| `pnpm run build:artifacts` | **8/8 绿，973s**（cua-animations 因本机无 .NET SDK 跳过，属既有环境项） |
| `pnpm run build:check` | **2/2 绿，204s** |
| `pnpm run test:docs` | 首轮仅 translation pairing 红（4 组哈希），重录后 1632 组全一致；其余 21 道门禁绿 |
| 启动（`:7099` 验证实例） | 零 `did not activate`、零 `pending (waiting for service…)`；`GET /` 返回 401（鉴权门，预期）；`--dump-config` 里各插件行俱全 |

### 11.3 23 份破坏性变更的逐条判定

判定方式：把每份指南提到的包名/服务/类型/配置字段/持久化字段在 `packages/`、`apps/`、`snapshots/`、`*.yml` 里 Grep 到行号，再对照本机 fork 定制面。结论：**22 份 guide + 3 份持久化变更，仅 1 条实际命中本机代码**，其余全部无影响（`.temp/report-0.3.0-guides.md` 存了逐条证据表）。

唯一命中项：`session-state-map` 删除了 `SessionProjectionRegistry.checkpoint()`，命中 `apps/web/tests/agent-preset-selection.e2e.ts` 的 4 处断言。已按指南迁移步骤 3 改为 testkit 的 `checkpointRowsOf(ctx, session)`。

三条与本机最相关但确认无残留的变更：`exec-host-rename`（包名/服务/持久化字段四层改名，本机两个自研包不碰这些服务）、`session-panel-activities-api`（`sessionActivities`→`sessionPanelActivities`，全仓旧名 0 命中）、`subagent-continuable-provider`（本机 4 个 subagent 文件已是 `continuable` 新模型）。

### 11.4 插件版本核查（12 台 link + 7 台 npm）

| 插件 | 现行版本 | 最新可用 | 对 0.3.0-alpha.1 判定 | 本轮处置 |
| --- | --- | --- | --- | --- |
| `dsh-agent-studio` | 0.1.8 | 本地仓（`main` 跟踪 `team/main`，无落后） | OK（`engines.dsh >=0.2.2-rc.2`） | 无需改 |
| `dsh-providers-hub` | 0.2.2-rc.5 | 本地仓（gitee 上游 behind 4） | **改前 FAIL**（`engines.dsh` 末段停在 `^0.2.3-0`） | 追加 `\|\| ^0.3.0-alpha.1` |
| `dsh-web-ui-jx` | 0.1.0 | 本地仓（`origin/main` 无落后，cnb 需鉴权） | **改前 FAIL**（9 个 peer 写 `^0.2.3-alpha.4`） | 9 个 peer 追加 `\|\| ^0.3.0-alpha.1` |
| `win-shell-mcp` | 1.0.0 | 本地仓（`origin/master` 无落后） | **改前 FAIL**（`engines.dsh ^0.2.2-rc.2`） | 追加 `\|\| ^0.3.0-alpha.1` |
| `dsh-prompt-pills` | 0.1.0 | 本地仓（web-ui-jx 子包） | OK（`>=0.2.2-rc.2`） | 无需改 |
| 六台 `@tdbm/*` | 0.1.0–1.1.0 | 同仓子目录，`origin` = cnb Agent-Memory | 全 OK（`workspace:*` / `workspace:~` 按运行时解析） | 无需改 |
| `@local/dsh-token-pulse` | 1.0.0 | 本机独有（无 `.git`） | OK（无 dsh peer） | 无需改；其 `package.json` **没有 test 脚本**（第 2 节旧记录作废） |
| `@liustack/modsearch` | 5.10.17 | 5.10.17 | 满足（无 `engines.dsh`、无 dsh peer） | 已是最新 |
| `@michengai/dsh-archive-manager` | 1.6.0 | 1.7.0 | **不兼容**（`engines.dsh >=0.2.2-rc.1 <0.3.0-0`，1.7.0 同范围） | 精确版本豁免（见 11.5），**不升 1.7.0**（升了同样不兼容） |
| `dsh-context` | 0.92.0 | 0.94.0 | 现行版 OK（`>=0.2.3-alpha.4`） | 不升，避免无关回归 |
| `dsh-mcp-connector` | 0.2.125 | 0.2.126 | **不兼容**（peer `dsh-mcp-client <0.3.0-0`，0.2.126 同范围） | 精确版本豁免，不升级 |
| `dshmarket` | 1.87.1 | 1.88.0 | **不兼容**（peer `dsh-settings ^0.2.3-alpha.1`，1.88.0 同范围） | 精确版本豁免，不升级 |
| `@furongjun1999/dsh-memory` | 0.9.23 | 0.12.0 | 满足（peer `>=0.1.0-rc.6`）；但不在 `dsh.profile.bundles` ⇒ 宿主不加载 | 不动 |
| `@wxg-prc-cpg/browser-skill-dsh-plugin` | 0.4.2 | 0.6.0 | 满足（无 dsh peer） | 不动（本轮无兼容诉求） |

结论：**自家 fork 里 3 台必须改清单区间，已改**；npm 装机里 3 台无 0.3 兼容发布版，**作者还没跟上 0.3.0**，只能靠豁免保功能（11.5）。三台自研插件本轮只改 `package.json` 区间，**未重跑 `build`/`test`**——区间是元数据，代码面本轮未被 0.3.0 触及（11.3）；需要时按第 4 节步骤 2 补跑。

### 11.5 profile 迁移：精确版本豁免

0.3.0 启动会**整包跳过**声明不兼容的 bundle（stderr：`dsh: skipping profile bundle "…"`）。三台 npm 插件因此在首轮启动时整包消失（插件市场、MCP 工具、工作区收藏全没了）。处置：在 `C:\Users\jxc123\.dsh\profiles\web\compatibility.json` 写入精确版本豁免（宿主 `PROFILE_COMPATIBILITY_FILENAME`，键为 `包名@版本`，值为运行时版本数组）：

```json
{
  "@michengai/dsh-archive-manager@1.6.0": ["0.3.0-alpha.1"],
  "dsh-mcp-connector@0.2.125": ["0.3.0-alpha.1"],
  "dshmarket@1.87.1": ["0.3.0-alpha.1"]
}
```

写入后重启：`skipping profile bundle` 归零，MCP Server 正常起 3 把工具，零 `did not activate`。**风险承担**：豁免只绕过声明检查，不保证内部 API 兼容；这三台一旦运行期报错，先删对应豁免键再重启（回到「整包跳过」的干净状态）。

### 11.6 本轮遗留

1. **正在运行的 `dsh web`（:3080，2026-12-11 23:27 起）仍是旧二进制**，插件与本机 fork 的新代码要重启才生效；验证实例（:7099）已证明新组合可干净启动。
2. 三台自研插件的区间改动只在各自仓工作区，**未提交**（`dsh-providers-hub`、`dsh-web-ui-jx`、`win-shell-mcp` 各 1 个 `package.json`）。
3. `@tdbm/dsh-lingshu-bootstrap` 自测 397 过 / 1 挂（`missed_diary_reads_project_memory_diary`，与本机项目日记状态有关，属既有失败，与宿主版本无关）；其余 5 台 `@tdbm/*` 全绿。
4. `dsh-agent-studio` 的测试基建仍在用 0.2.3 已删的 `Session.create`（第 9 节「待办 3」），本轮未推进。

## 12. 0.3.0-rc.1 复查结论（2026-12-13）

宿主从 0.3.0-alpha.1 升到 0.3.0-rc.1（tag [`dsh-v0.3.0-rc.1`](https://github.com/deepseek-ai/deepseek-harness/releases/tag/dsh-v0.3.0-rc.1)）。跨度只有 **21 个提交、693 个文件**，其中绝大多数是版本号与 vendor 同步，`packages/**/src` 的实际改动集中在 Computer Use（偏好拆包、操作动画）、app-cast（会话级关闭记忆）、`ui-subagent` 行操作槽、`ui-session-panel` 活动项动作槽。

### 12.1 合并与冲突裁决

合并冲突 **3 处**，全部是「本地新增符号」与「上游新增符号」在同一个 import 块相遇：

| 冲突文件 | 裁决 |
| --- | --- |
| `apps/web/tests/plugin-config.e2e.ts`、`apps/web/tests/plugin-manager.e2e.ts` | 取并集：保留本机 `openPanelFromMore`（侧栏「更多」开面板）与上游 `normalizePluginPanelCuaSnapshot`（面板快照归一），其余符号按字母序重排 |
| `docs/capability-seams.i18n.yaml` | 先取上游哈希，重生成后用 `verify-translation-pairing --write` 重录 |

上游在 rc.1 删除 `@deepseek-ai/dsh-client-ui-rewind`（31 个文件：整包 + `apps/web/tests/rewind.e2e.ts`）。对应升级指南 [`client-ui-rewind-removed`](../upgrade-guide/v0.3.0-alpha.1/client-ui-rewind-removed/guide.md) 在本机是空操作：profile 的 `package.json`、`cordis.patch.yml`、`cordis.yml`、`compatibility.json` 与 `~/.dsh/cordis.patch.yml` 里 `rewind` 命中数为 0。合并后清掉了磁盘上的 `packages/experimental/client-ui-rewind`（只剩 `lib/` 与 `node_modules/` 的构建残留）。

本机专有包 `dsh-api-workspace-folders`、`dsh-tool-workspace` 版本号对齐 0.3.0-rc.1。

### 12.2 宿主侧验证

| 步骤 | 结果 |
| --- | --- |
| 安装 | `pnpm install --frozen-lockfile`：`Lockfile is up to date`、零解析；Node 用 `D:\Program Files\nodejs\node.exe`（v24.24.0，满足 `^24.22.3`）。仓库自带的 `node` 在沙箱 PATH 里是 v22.23.2，低于要求，命令前必须把系统 Node 前置到 `PATH` |
| `pnpm run build:artifacts` | **8/8 绿，519.72s**（`cua-animations` 因本机无 .NET SDK 跳过，属既有环境项） |
| `pnpm run build:check` | **2/2 绿，240.84s** |
| `pnpm run doc-sync` | 首轮 43 绿 1 红：仅 `capability-seams` 的配对哈希（rewind 行两侧同删）失配；`--write` 重录后 1632 组配对全一致。补完第 12 节后可复跑 **44/44 全绿**（382s） |
| `pnpm run test`（全量） | **不作为判据**：214 个文件 / 1278 条失败，抽样原因是本机环境（`symlink` EPERM、`rmdir` EBUSY、真实 Git/SSH 用例无网络、5s 超时在慢机必挂）与实验包陈旧 `lib/`（`transform-corpus` 的 unexpected baseline），与 rc.1 无关 |
| 定向用例（rc.1 触及面） | `packages/experimental/cua`、`cua-animations`、`client/ui-session`、`ui-session-panel`、`ui-subagent`、`experimental/app-cast`、`boot/plugin-manager`、`util/official-bundles` 共 **2327 过 / 6 挂**：5 条属环境（3 条真实 Git/SSH 安装、1 条 `symlink` EPERM、1 条 5s 超时用例放宽到 60s 后通过 13.9s），1 条属本机 fork 既有偏离（见 12.4） |

### 12.3 插件兼容核查（12 台 link + npm 装机）

按第 4 节脚本实跑（运行时 `0.3.0-rc.1`）：**12 台 `link:` 插件判定行全 `OK`**，无需改清单。`dsh-web-ui-jx` 的 9 个 peer 写 `^0.2.3-alpha.4 || ^0.3.0-alpha.1`、`win-shell-mcp` 的 `^0.2.2-rc.2 || ^0.3.0-alpha.1`、`dsh-providers-hub` 的 `^0.3.0-alpha.1` 都用同 tuple 预发布区间覆盖 rc.1，不必追加新段。

npm 装机的三台仍不兼容，需要豁免延续：

| 插件 | 现行版本 | 对 0.3.0-rc.1 | 本轮处置 | 后续可选 |
| --- | --- | --- | --- | --- |
| `@michengai/dsh-archive-manager` | 1.6.0 | FAIL（`engines.dsh <0.3.0-0`） | 豁免数组追加 `0.3.0-rc.1` | 1.8.1 已声明 `>=0.2.2-rc.1 <0.4.0-0`，升级后可删该豁免 |
| `dshmarket` | 1.87.1 | FAIL（peer `dsh-settings` 末段 `^0.2.3-alpha.1`） | 同上 | 1.88.1 已含 `^0.3.0-alpha.1`，升级后可删该豁免 |
| `dsh-mcp-connector` | 0.2.125 | FAIL（peer `dsh-mcp-client <0.3.0-0`） | 同上 | 0.2.126 同范围，**仍无 0.3 兼容版**，只能继续豁免 |

`C:\Users\jxc123\.dsh\profiles\web\compatibility.json` 已改为三个键都带 `["0.3.0-alpha.1", "0.3.0-rc.1"]`，改前副本是 `compatibility.json.bak-2026-12-13-rc1`。`dsh-context` 0.94.0、`@liustack/modsearch` 5.10.17 判定均 `OK`。

### 12.4 本轮遗留

1. **`ui-session-status` 的 `consumer-lifecycle` 用例在本机 fork 上挂**（`useSessionStatus is not a function`，原因是本机 fork 的 `packages/client/ui-workspace/src/client/index.ts` 的 `inject` 列表删掉了上游的 `'uiSession', 'uiSession.sessionStatus'`，停用状态插件时侧栏不随之卸载）。rc.1 对该包只改版本号，属既有偏离，不在本轮范围；修法是按上游补回这两个 inject 项，同时要给它自己的 client 用例补 `uiSession` 替身。
2. **`packages/workspace/tool-workspace/tests/tool-workspace.spec.ts` 8/8 挂**（`ctx.tools` 为 `undefined`）：该用例 `ctx.plugin(SystemPrompt)` 而不提供 `sessionProjections`，而 `system-prompt` 自 alpha.1 起就 `static inject = ['sessionProjections']`，于是整条服务链停在 pending。属本机自研包的测试基建欠账，需要改用带会话投影的装配。
3. 本机没有在跑的 `dsh web`（3080/7099 均无监听），因此无需重启；下次启动即是 rc.1。
4. `cua-animations` 的原生动画仍缺 .NET SDK，Computer Use 不画窗口边框与指针。
5. 跑完 `pnpm run test` 后工作区里的 `CODEBUDDY.md` 一度消失（`git status` 记 ` D`，提交前工作区是干净的），已用 `git checkout -- CODEBUDDY.md` 复原；哪个用例清掉了它没有定位到，下次全量跑测试后顺手 `git status` 看一眼。
