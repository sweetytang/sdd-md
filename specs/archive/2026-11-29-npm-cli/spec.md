# Spec: agent-spec npm CLI 工具（init / add）

## 1. 背景与目标

- 将当前纯 Markdown SDD 规范模板包封装为可全局安装的 npm CLI 工具（`agent-spec`）。
- 开发者通过 `npm i -g agent-spec`（或本地 `npm i -g .`）安装后，可在任意项目根目录一键运行 `agent-spec init` 初始化规范，并通过 `agent-spec add` 快速创建并登记自定义规范。

## 2. 核心行为与接口契约

### 2.1 包与命令入口

- 包名：`agent-spec`，提供全局命令 `agent-spec`（`bin: { "agent-spec": "./dist/cli.js" }`）。
- 模板隔离：面向用户的空白初始化模板统一存放在 `templates/` 目录（内含 `AGENTS.md`、`CLAUDE.md` 与 `specs/` 全套模板及 `.gitkeep`），`package.json` 仅打包 `dist/` 与 `templates/`（加 `README.md`、`LICENSE`）。仓库根目录的 `AGENTS.md` 与 `specs/` 专供 `agent-spec` 项目自身开发使用，互不干扰。

### 2.2 `agent-spec init`

- 将完整 SDD 模板文件初始化到当前工作目录（`process.cwd()`）。
- **冲突处理**：
  - 当目标文件（非 `.gitkeep`）已存在时，交互式询问用户选择：`跳过 (skip)` / `覆盖 (overwrite)` / `追加 (append)`。
  - `追加` 模式下，在原文件内容末尾附加 `\n\n---\n\n` 后写入模板内容。
  - `.gitkeep` 若已存在则静默跳过，不打扰用户。
  - 支持非交互参数：`--force`（全部覆盖）、`--skip`（全部跳过），便于脚本/CI 调用。
- **输出**：结束后汇总打印「已创建 / 已覆盖 / 已追加 / 已跳过」文件列表及下一步提示。

### 2.3 `agent-spec add [name]`

- 在当前项目的 `specs/custom/` 下创建新的自定义规范文件，并自动登记到 `specs/custom/README.md` 注册表。
- **前置检查**：若当前目录不存在 `specs/custom/README.md`，提示用户先运行 `agent-spec init` 并以非零状态码退出。
- **参数与交互**：
  - 支持直接传参 `agent-spec add <name>`；未传 `<name>` 时交互式输入规范名。
  - 自动规范化文件名（去掉重复 `.md` 后缀，校验禁止路径穿越如 `..`、`/`、`\`）。
  - 支持可选参数 `--trigger <触发条件>`、`--desc <摘要>`；交互模式下可提示输入（留空则使用占位符）。
  - 若 `specs/custom/<name>.md` 已存在，同样交互式询问 `跳过 / 覆盖 / 追加`。
- **模板填充与注册表更新**：
  - 基于 `specs/custom/_template.md`（若本地缺失则回退到内置模板）生成 `specs/custom/<name>.md`，替换标题 `<规范名称>`（及用户填写的 `<触发条件>`）。
  - 在 `specs/custom/README.md` 表格中插入新行 `| [<name>.md](./<name>.md) | <触发条件> | <摘要> |`；若表格中存在初始占位行 `_（当前暂无已注册项，按下方步骤添加）_` 则自动移除；若该文件名已在表中则不重复插入。
- **输出**：明确提示新文件路径与注册表路径，引导用户在 `specs/custom/<name>.md` 中补充具体规范内容。

## 3. 明确不做（Non-Goals）

- 不做远程模板拉取、在线更新检查或版本升级迁移（如 `agent-spec upgrade`）。
- 不做自动扫描项目代码生成 `constitution.md`（该能力继续由 AI Agent 通过 README 提示词完成）。
- 不自动发布到公共 npm registry（仅完成本地构建、打包校验与本地全局安装验证）。

## 4. 验收标准（可测试）

- [x] 正常场景：在空目录执行 `agent-spec init`，应完整创建 `AGENTS.md`、`CLAUDE.md` 与 `specs/` 下全部模板文件及 `.gitkeep`。
- [x] 冲突场景：在已存在 `AGENTS.md` 的目录执行 `agent-spec init`，选择 `跳过` / `覆盖` / `追加` 时，文件内容分别保持不变 / 被模板替换 / 在原内容后追加分隔线与模板。
- [x] 正常场景：已初始化目录下执行 `agent-spec add project-arch`，应创建 `specs/custom/project-arch.md`，并在 `specs/custom/README.md` 表格中移除占位行并写入新登记行，终端提示用户前往编辑。
- [x] 重复添加与异常场景：重复执行 `agent-spec add project-arch` 不在注册表产生重复行；传入非法名称（如 `../evil`）报错退出；在未初始化目录执行 `agent-spec add` 提示先执行 `agent-spec init`。
- [x] 打包校验：`npm pack --dry-run` 输出的包内文件仅包含 `dist/`、`templates/`、`README.md`、`LICENSE`、`package.json`，不包含 `src/`、`tests/`、`历史规范/` 及仓库根目录的 `AGENTS.md` / `specs/`。
- [x] 全局安装验证：本地执行 `npm i -g .` 后，在临时目录直接运行 `agent-spec init` 与 `agent-spec add` 均正常生效。
