# Plan: CLI 边界用例与非交互健壮性修复

## 1. 技术方案与改动清单

- **核心实现思路**：
  - 在 `src/utils/fs.ts` 提供 `assertConflictFlags(options)` 校验 `--force` 与 `--skip` 互斥，并在 `runInit` / `runAdd` 入口最先调用。
  - 在 `src/commands/add.ts` 区分 `rawName === undefined` 与 `""`；默认 `interactive` 与 `resolveConflict` 感知 `process.stdin.isTTY`（`init.ts` 同理），确保非 TTY 不挂起。
  - 在 `src/utils/registry.ts` 扩展 `insertRegistryRow` / `registerCustomSpec` 支持按需更新已存在行的指定列并返回 `'updated'`，`add.ts` 在 `outcome === 'overwritten'` 时仅将用户显式传入的字段用于更新。
- **预计新增/修改的文件路径**：
  - `src/utils/fs.ts`
  - `src/utils/registry.ts`
  - `src/commands/init.ts`
  - `src/commands/add.ts`
  - `tests/init.test.ts`
  - `tests/add.test.ts`

## 2. 原子任务清单

- [x] Task 1: 在 `src/utils/fs.ts` 新增 `--force` / `--skip` 互斥校验并在 `src/commands/init.ts` 接入互斥校验与非 TTY 默认跳过保护（验证：`pnpm test tests/init.test.ts`）
- [x] Task 2: 在 `src/utils/registry.ts` 扩展注册表按需更新能力（返回 `'updated'`，支持单列部分更新与 `|` 转义）（验证：`pnpm typecheck`）
- [x] Task 3: 在 `src/commands/add.ts` 修复空名称误入交互、非 TTY 防挂起、互斥校验与覆盖时同步更新注册表元数据（验证：`pnpm test tests/add.test.ts`）
- [x] Task 4: 在 `tests/init.test.ts` 与 `tests/add.test.ts` 补充覆盖所有新增验收标准的测试用例，跑通 `pnpm typecheck && pnpm build && pnpm test` 及 CLI 非 TTY 冒烟验证

## 3. Handoff（交接与验证记录）

- **当前状态**：已完成（待确认归档）
- **已完成**：Task 1 ~ Task 4 全部完成，`spec.md` 6 项验收标准全部通过并勾选。
- **验证结果**：
  - `pnpm typecheck`：通过
  - `pnpm build`：通过（`dist/cli.js 18.00 KB`）
  - `pnpm test`：2 个测试文件、11/11 用例通过
  - 非 TTY CLI 冒烟（7 组场景，含 `< /dev/null` 下的 `init` 重复执行、`add ""`、`add` 缺参、`add --force -t/-d` 更新注册表、`init/add --force --skip` 互斥报错）：全部符合预期，无挂起。
- **关键决策 / 踩坑记录**：
  - 问题 #4（`@clack/prompts` 中文 `p.note` 右边框轻微错位）为上游宽字符计算问题，遵循宪章不引入新依赖，暂列为 Non-Goal。
  - `add --force` 未传 `-t`/`-d` 时不应用占位符覆盖注册表中已填写的真实描述。
- **下一步指令**：等待用户确认后将本目录归档至 `specs/archive/2026-11-30-cli-edge-case-fixes/`。
