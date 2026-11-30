# sdd-md

开箱即用、零厂商绑定的纯 Markdown 规范驱动开发（Spec-Driven Development, SDD）CLI 工具。

在任意项目根目录执行一条命令，即可让 **Cursor、Claude Code、Codex、OpenCode、Cline、Roo Code、Antigravity** 等主流 AI 编程助手按同一套工程规范协作，并随时跨工具无缝交接。

## 核心特性

- **零工具锁死**：目标项目仅包含纯 Markdown、`AGENTS.md` 与 1 行 `CLAUDE.md`（`@AGENTS.md`），不依赖私有运行时或特定 IDE。
- **三层上下文，按需加载**：通用规则（`AGENTS.md`）→ 项目宪章（`specs/constitution.md`）→ 专项规范注册表（`specs/custom/`），避免主入口上下文膨胀。
- **防过度设计 + 自动门禁**：收到新需求时自动判定复杂度——小改动直接修，中大需求自动先落盘 `spec.md` 与 `plan.md` 并停下等确认，无需背诵触发口令。
- **低摩擦 Git 协作**：需求文档随功能分支推进，验收通过、PR 合入前归档至 `specs/archive/`，无需二次归档 PR。

---

## 快速开始

> 环境要求：Node.js >= 18

### 1. 初始化项目规范

在目标项目根目录运行（支持免安装直接运行或全局安装）：

```bash
# 方式一：直接使用 npx
npx sdd-md init

# 方式二：全局安装后使用
npm i -g sdd-md
sdd-md init
```

### 2. 让 AI 自动补全项目宪章

初始化完成后，将对应提示词发给任意 AI 编程助手即可：

**接入现有项目**

```text
请扫描当前仓库的目录结构、依赖配置与核心业务代码，完成三件事：
1. 补全根目录 AGENTS.md 第 1 节中的真实 Lint、类型检查和测试命令（暂未配置的标明「无」）。
2. 根据项目真实架构与代码风格填满 specs/constitution.md。
3. 检查 specs/custom/ 下除 README.md 与 _template.md 外的自定义规范，补全或核对 specs/custom/README.md 中的触发条件与摘要。
要求：只写项目中真实存在的事实和约定，不要编造；完成后列出不确定项让我确认。
```

**启动全新项目**

```text
这是一个新项目，目标用于 <一句话描述项目>，计划采用的技术栈是 <技术栈>。
请先帮我起草 specs/constitution.md 与 AGENTS.md 的验证门禁命令，确认后再规划第一个核心需求的 Spec。
```

---

## CLI 命令参考

### `sdd-md init`

在当前目录生成 `AGENTS.md`、`CLAUDE.md` 及完整的 `specs/` 目录。若目标文件已存在，默认交互式询问 **跳过（Skip）/ 覆盖（Overwrite）/ 追加（Append）**。

| 选项 | 说明 |
| :--- | :--- |
| `-f, --force` | 直接覆盖已存在文件，不交互询问 |
| `-s, --skip` | 直接跳过已存在文件，不交互询问 |

### `sdd-md add [name]`

当项目需要沉淀特定领域的长篇约定（如 Monorepo 目录规范、前后端分层约定、中间件升级手册等）时，创建专项规范并自动登记到 `specs/custom/README.md`（无需修改 `AGENTS.md`）。

```bash
# 交互式创建
sdd-md add project-arch

# 非交互式传参
sdd-md add project-arch \
  --trigger "新增或重构业务模块时" \
  --desc "前后端目录结构与分层约定"
```

| 选项 | 说明 |
| :--- | :--- |
| `-t, --trigger <text>` | 触发条件（何时要求 Agent 必读） |
| `-d, --desc <text>` | 规范摘要说明 |
| `-f, --force` | 若文件已存在直接覆盖 |
| `-s, --skip` | 若文件已存在直接跳过 |

---

## 生成的目录结构

```text
your-repo/
├── AGENTS.md                   # 唯一入口：硬门禁、验证命令、通用准则与 SDD 状态机
├── CLAUDE.md                   # 1 行兼容入口（@AGENTS.md，供 Claude Code 自动加载）
└── specs/
    ├── constitution.md         # 项目宪章：全局技术栈、架构约束、编码规范与红线
    ├── custom/                 # 专项规范扩展目录（按触发条件按需读取）
    │   ├── README.md           # 专项规范注册表
    │   └── _template.md        # 专项规范模板
    ├── templates/              # 需求文档模板
    │   ├── spec.md             # 需求背景、接口契约、Non-Goals 与验收标准
    │   └── plan.md             # 技术方案、调研取舍、原子任务清单与 Handoff
    ├── changes/                # 活跃需求目录（<YYYY-MM-DD-feature-name>/）
    └── archive/                # 已验收需求的归档目录
```

> 根目录仅保留 `AGENTS.md` 与 `CLAUDE.md` 以维持极简。若团队仍使用仅识别旧路径的工具（如 `.cursorrules`），可按需添加指向 `AGENTS.md` 的薄垫片文件。

---

## 日常工作流

直接用自然语言提出需求即可，Agent 会按 `AGENTS.md` 自动分流：

1. **自动判定**：`[小改动]`（≤ 3 个文件、明确 Bug/文案微调）直接修改并验证；`[中大需求]` 自动进入规划阶段。
2. **规划确认**：在 `specs/changes/<日期-需求名>/` 生成 `spec.md` 与 `plan.md` 后停下，等待你确认。
3. **原子实现**：确认后按 `plan.md` 逐项勾选 `- [x]`，每步跑通最小验证；中途需求变更先同步文档再改代码。
4. **验收与防遗忘收尾**：跑通全部验证门禁、勾选验收标准，提出归档（PR 合入前移至 `specs/archive/`）与规范沉淀确认；若未直接回复而继续提其他要求，Agent 会在回复末尾持续附带简明待收尾列表，防止归档与规范沉淀被搁置。

### 常用协同话术

| 场景 | 推荐话术 |
| :--- | :--- |
| 提出新需求 | 直接描述需求即可（中大需求会自动先出 Spec 与 Plan） |
| 临时跳过规划 | `跳过 Spec 直接改：<需求描述>` |
| 确认方案动工 | `方案确认，开始实现` |
| 暂停 / 切换工具前 | `暂停交接，更新当前 plan.md 的进度和 Handoff` |
| 换新工具后接盘 | `读 AGENTS.md 和 specs/changes/ 下当前活跃任务，继续实现` |
| 验收并归档 | `按 AGENTS.md 验收当前需求，通过后归档` |
| 处理待收尾提醒 | `确认收尾`（执行归档与规范落盘）或 `暂不处理`（关闭提醒） |

---

## License

MIT
