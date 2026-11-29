# Plan: agent-spec npm CLI 工具（init / add）

## 1. 技术方案与改动清单

- **核心实现思路**：
  - 使用 TypeScript + `tsup`（打包为单文件 ESM 可执行入口 `dist/cli.js`，带 `#!/usr/bin/env node`）+ `commander`（子命令与参数解析）+ `@clack/prompts`（交互式选择/输入）。
  - 测试使用 `vitest`，将文件系统交互与提示回调函数解耦（依赖注入 prompt handler），使 `skip / overwrite / append` 交互分支均可 100% 自动化单测覆盖。
  - 模板目录统一存放在 `templates/`，运行时通过 `import.meta.url` 相对 `dist/cli.js` 定位到包内 `templates/` 目录；`package.json` 的 `files` 仅声明 `["dist", "templates"]`，彻底隔离仓库自身开发文档与分发模板。
- **开源/参考方案取舍**：
  - 参数解析选用 `commander`（生态最成熟、零学习成本），交互选用 `@clack/prompts`（体积极小、原生支持方向键单选，比 `inquirer` 更轻量）；构建选用 `tsup`（零配置支持 TS → ESM + shebang）。
- **预计新增/修改的文件路径**：
  - `templates/`（复制当前空白版 `AGENTS.md`、`CLAUDE.md`、`specs/` 作为 npm 分发模板）
  - `AGENTS.md`、`specs/constitution.md`（更新为 `agent-spec` 项目自身的真实门禁命令与架构宪章）
  - `package.json`（包元信息、`bin`、`files: ["dist", "templates"]`、scripts）
  - `tsconfig.json`、`tsup.config.ts`
  - `src/cli.ts`（CLI 入口与命令注册）
  - `src/utils/paths.ts`（定位包内 `templates/` 目录与模板文件清单）
  - `src/utils/fs.ts`（文件写入与 `skip / overwrite / append` 冲突处理）
  - `src/utils/registry.ts`（`specs/custom/README.md` 注册表解析与更新）
  - `src/commands/init.ts`（`agent-spec init` 核心逻辑）
  - `src/commands/add.ts`（`agent-spec add` 核心逻辑）
  - `tests/init.test.ts`、`tests/add.test.ts`
  - `.gitignore`（补充 `node_modules/`、`dist/`）
  - `README.md`（补充 npm 安装与 `agent-spec init` / `agent-spec add` 使用说明）

## 2. 原子任务清单

- [x] Task 1: 建立 `templates/` 干净模板目录，初始化 `package.json`、`tsconfig.json`、`tsup.config.ts` 与 `.gitignore`，安装依赖并更新根目录 `AGENTS.md` 与 `specs/constitution.md`（验证：`pnpm typecheck`）
- [x] Task 2: 实现工具层 `src/utils/paths.ts`、`src/utils/fs.ts`、`src/utils/registry.ts`（验证：`pnpm typecheck`）
- [x] Task 3: 实现 `src/commands/init.ts`、`src/commands/add.ts` 与 `src/cli.ts` 入口（验证：`pnpm build`）
- [x] Task 4: 编写 `tests/init.test.ts` 与 `tests/add.test.ts`，覆盖空目录、冲突（skip/overwrite/append）、注册表更新与异常边界（验证：`pnpm test`）
- [x] Task 5: 更新 `README.md`，执行全量验证（`pnpm typecheck && pnpm build && pnpm test && npm pack --dry-run`）以及本地 `npm i -g .` 冒烟测试

## 3. Handoff（交接与验证记录）

- **当前状态**：已完成全部实现与验证，待用户确认后归档并提交
- **已完成**：Task 1 ~ Task 5 全部完成，`templates/` 与仓库自身 SDD 文档完全隔离
- **验证结果**：
  - `pnpm typecheck`：通过（0 errors）
  - `pnpm build`：通过（生成 `dist/cli.js` 14.77 KB）
  - `pnpm test`：通过（2 个测试文件，7 条用例全绿）
  - `npm pack --dry-run`：通过（仅 13 个文件 / 13.7 kB，无源码或开发期文件泄漏）
  - `npm i -g .` 本地全局安装冒烟：在临时目录运行 `agent-spec init` 与 `agent-spec add demo-rule` 全部正常
- **关键决策 / 踩坑记录**：
  - pnpm v12 需在 `pnpm-workspace.yaml` 中配置 `allowBuilds: { esbuild: true }` 以允许 `esbuild` 运行 postinstall。
  - `src/utils/registry.ts` 查重时显式忽略 `<!-- ... -->` HTML 注释块，避免注释示例中的 `project-arch.md` 被误判为已注册。
- **下一步指令**：确认验收后可将 `specs/changes/2026-11-29-npm-cli/` 归档至 `specs/archive/` 并提交推送到 `origin/master`。
