# agent-spec

一套**开箱即用、零厂商绑定**的纯 Markdown 规范驱动开发（SDD, Spec-Driven Development）CLI 工具与模板包。在任意新项目或老项目根目录运行 `agent-spec init`，即可让所有主流 AI 编程助手（Cursor、Claude Code、Codex、OpenCode、Cline、Roo Code、Antigravity 等）按同一套规则协同工作并无缝交接。

## 设计原则

- **零工具锁死**：生成的目标项目只依赖纯 Markdown 与通用 `AGENTS.md`（外加 1 行 `CLAUDE.md` 兼容），不绑定任何私有运行时或特定 IDE。
- **三层分离，按需加载**：
  1. `AGENTS.md`：跨项目通用的工程行为准则与 SDD 状态机（始终生效）。
  2. `specs/constitution.md`：项目全局技术栈、分层约束与工程红线（编码前必读）。
  3. `specs/custom/`：项目/团队特定专项规范的自定义扩展入口（按注册表触发条件按需读取，避免主入口上下文膨胀）。
- **代码即真相，文档轻量**：`现有代码 + constitution.md + custom/` 是系统现行真相；`specs/archive/` 仅作历史留档，避免维护双份文档导致漂移。
- **防过度设计**：小改动直接改，中大需求走 SDD；中途失控有升级机制，方案漂移有停机请示机制。
- **低摩擦 Git 协作**：需求文档随功能分支提交，在验收通过、PR 合入前即归档至 `specs/archive/`，无需二次归档 PR。

## 安装与 CLI 使用

### 安装

```bash
# 全局安装
npm i -g @sweetang/agent-spec

# 或从本仓库本地构建并全局安装
pnpm install && pnpm build && npm i -g .
```

### 1. 初始化项目规范：`agent-spec init`

在目标项目根目录运行：

```bash
agent-spec init
```

- 自动创建 `AGENTS.md`、`CLAUDE.md` 及完整的 `specs/` 目录。
- 若目标文件已存在，会交互式询问 **跳过 (Skip) / 覆盖 (Overwrite) / 追加 (Append)**。
- 非交互参数：`--force`（全部覆盖）、`--skip`（全部跳过）。

### 2. 新增项目特定规范：`agent-spec add`

当项目有特定的长篇约定（如完整的 Monorepo 目录结构、特定前后端模块拆分规则、中间件升级手册等），在项目根目录运行：

```bash
agent-spec add project-arch
# 或带参数直接指定触发条件与摘要
agent-spec add project-arch --trigger "新增或重构业务模块时" --desc "前后端目录结构与分层约定"
```

- 自动基于 `specs/custom/_template.md` 创建 `specs/custom/<规范名>.md`；
- 自动在 `specs/custom/README.md` 注册表中登记该规范（并移除初始占位行）；
- 终端会提示前往修改新建的规范文件，无需修改 `AGENTS.md`，所有 Agent 在命中触发条件时会自动按需加载。

## 目标项目生成的目录结构

```text
your-repo/
├── AGENTS.md                   # 唯一入口：验证门禁、通用行为准则、路由与 SDD 状态机
├── CLAUDE.md                   # 1 行兼容文件（@AGENTS.md，供 Claude Code 读取）
└── specs/
    ├── constitution.md         # 项目宪章：全局技术栈、架构约束、编码规范与工程红线
    ├── custom/                 # 自定义特定规范入口（按需挂载项目专属专项规范）
    │   ├── README.md           # 自定义规范注册表（登记文件名与触发条件）
    │   └── _template.md        # 新增自定义规范的标准模板
    ├── templates/              # 供 Agent 复制的标准模板
    │   ├── spec.md             # 需求背景、接口契约、Non-Goals 与验收标准
    │   └── plan.md             # 技术方案、调研取舍、原子任务清单与 Handoff 记录
    ├── changes/                # 活跃需求目录（<YYYY-MM-DD-feature-name>/）
    └── archive/                # 已验收需求的归档目录
```

> **跨工具兼容说明**：根目录仅保留 `AGENTS.md` 与 `CLAUDE.md` 以维持极简。若团队仍在使用仅识别旧路径的工具（如旧版 Copilot 或 `.cursorrules`），可按需自行添加指向 `AGENTS.md` 的薄垫片文件。

## 初始化后的 AI 启动提示词

执行 `agent-spec init` 后，将下方对应提示词发送给任意 AI 编程助手即可完成项目宪章填表：

### 场景 A：接入现有老项目（自动扫描填表）

```text
请扫描当前仓库的目录结构、依赖配置文件（如 package.json、pyproject.toml、Makefile 等）以及核心业务代码，帮我完成两件事：
1. 补全根目录 AGENTS.md 第 1 节中的真实 Lint、类型检查和测试命令（若某项暂未配置，按注释说明标注）。
2. 根据现有代码的真实架构和风格，填满 specs/constitution.md。
要求：只写项目中真实存在的事实和约定，不要编造；完成后列出你不确定的项让我确认。
```

### 场景 B：启动全新项目（从 0 到 1）

```text
这是一个新项目，我想用它来做 <一句话描述你的项目>，计划采用的技术栈是 <你的技术栈>。
请先帮我起草 specs/constitution.md 和 AGENTS.md 的验证门禁命令，确认后再按 AGENTS.md 的流程规划第一个核心需求的 Spec。
```

## 日常使用与跨 Agent 交接口令

- **规划新需求**：`按 AGENTS.md 规划需求：<描述需求>`
- **确认后开始写代码**：`方案确认，按 AGENTS.md 开始实现`
- **切换工具或暂停前**：`暂停交接，更新当前 plan.md 的进度和 Handoff`
- **换新工具后接盘**：`读 AGENTS.md 和 specs/changes/ 下当前活跃任务，继续实现`
- **验收并归档**：`按 AGENTS.md 验收当前需求，通过后归档`
