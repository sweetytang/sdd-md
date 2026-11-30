# Project Constitution（项目宪章）

> 本文件聚焦 `sdd-md` 项目自身的全局技术栈、架构约束与红线；分发给用户的空白模板位于 `templates/`。

## 1. 项目概述与技术栈

- **核心目标**：将纯 Markdown SDD 规范封装为可全局安装的 npm CLI 工具（`sdd-md init` / `sdd-md add`）。
- **技术栈**：TypeScript + Node.js (>= 18, ESM) + pnpm + `tsup` + `commander` + `@clack/prompts` + `vitest`。
- **目录约定**：
  - `src/cli.ts`：CLI 入口与子命令注册。
  - `src/commands/`：子命令实现（`init.ts`、`add.ts`），编排交互与文件操作。
  - `src/utils/`：可复用无状态工具（路径定位、冲突写入、注册表更新）。
  - `templates/`：随 npm 包分发的纯净 SDD 空白模板，严禁混入本仓库自身开发文档。
  - `tests/`：基于 `vitest` 的单元与集成测试。

## 2. 架构与设计约束

- **分层原则**：`cli.ts` 只做参数解析与错误退出；`commands/` 负责命令编排；`utils/` 负责纯逻辑与文件操作。
- **可测试性**：所有交互式提示通过依赖注入的 handler（默认绑定 `@clack/prompts`）调用，确保测试可直接模拟 `skip / overwrite / append` 分支。
- **非交互安全**：所有交互式提示与默认冲突处理须感知 `process.stdin.isTTY`，确保非 TTY 环境（CI、脚本、AI Shell）下自动走安全默认行为或明确报错退出，绝不挂起。
- **外部依赖**：保持运行时依赖极简（仅 `commander` 与 `@clack/prompts`），新增第三方依赖前必须先征得用户同意。

## 3. 编码与风格规范

- **命名约定**：文件名使用小写 kebab-case / 简洁单词，函数与变量使用 camelCase，类型使用 PascalCase。
- **错误处理**：用户取消交互（Ctrl+C）友好退出不抛堆栈；非法路径或前置条件缺失给出明确中文提示并以非零退出码退出。
- **打包隔离**：`package.json` 的 `files` 仅包含 `["dist", "templates"]`，严禁将本仓库 `specs/changes/`、`src/` 或本地文件打入 npm 包。

## 4. 工程红线（严禁触碰）

- 严禁在代码中硬编码本地绝对路径或用户敏感信息。
- 严禁绕过路径安全校验（如允许 `../` 写到目标目录之外）。
- 严禁通过滥用 `any`、`@ts-ignore` 或删改断言来绕过类型检查与测试。
