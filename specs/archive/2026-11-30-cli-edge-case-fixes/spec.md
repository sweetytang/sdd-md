# Spec: CLI 边界用例与非交互健壮性修复

## 1. 背景与目标

- 真实项目端到端测试暴露了 `sdd-md` 在非交互终端（CI/脚本/Agent Shell）、重复覆盖元数据同步及互斥参数校验上的 3 处缺陷。
- 本次需求旨在补齐这些边界保护，确保 `sdd-md init` 与 `sdd-md add` 在交互与非交互环境下均行为可预期、不挂起、状态一致。

## 2. 核心行为与接口契约

1. **空名称拦截与非 TTY 防挂起（`sdd-md add` / `sdd-md init`）**
   - `runAdd(rawName, options)`：
     - 当 `rawName !== undefined`（包含空字符串 `""` 或纯空白）时，直接调用 `normalizeSpecName(rawName)` 校验，不再误转入交互输入。
     - 默认 `interactive = options.interactive ?? (!options.silent && Boolean(process.stdin.isTTY))`。
     - 非交互模式下：未传 `rawName` 直接抛错退出；未传 `--trigger` / `--desc` 时自动回退为默认占位符，不等待 stdin。
   - `runInit` / `runAdd` 冲突处理：
     - 当未传 `options.resolveConflict` 且处于非 TTY 环境（`!process.stdin.isTTY`）且未指定 `--force` / `--skip` 时，已存在文件默认按 `skip` 处理，避免 `@clack/prompts` 挂起。

2. **覆盖已有规范时同步更新注册表元数据（`sdd-md add` + `registry.ts`）**
   - `RegisterStatus` 扩展为 `'registered' | 'updated' | 'already_exists'`。
   - 当 `runAdd` 的写入结果为 `'overwritten'` 且用户显式提供了非空的 `trigger` 或 `desc` 时，更新 `specs/custom/README.md` 中对应行的触发条件 / 摘要列（未显式提供的列保留原值）：
     - 若行内容发生变化，写回文件并返回 `'updated'`，CLI 输出 `已更新注册表条目：specs/custom/README.md`。
     - 若未提供新元数据或内容未变化，保持原行不变并返回 `'already_exists'`。

3. **`--force` 与 `--skip` 互斥校验（`sdd-md init` / `sdd-md add`）**
   - 当 `options.force && options.skip` 同时为 `true` 时，在执行任何文件读写前立即抛出错误：`--force 与 --skip 不能同时使用，请二选一。`（CLI 以退出码 1 退出）。

## 3. 明确不做（Non-Goals）

- 不自研终端框线绘制器或引入新第三方依赖来绕过 `@clack/prompts` 的 `p.note` 中文字符宽度对齐瑕疵（遵循项目宪章“运行时依赖极简”原则）。
- 不改动现有 `templates/` 目录下的 SDD 模板内容。

## 4. 验收标准（可测试）

- [x] 正常场景：非 TTY 环境下执行 `sdd-md add my-spec`（不带 `-t`/`-d`）可立即完成创建并使用占位符，不挂起。
- [x] 边界/异常场景：传入空字符串 `sdd-md add ""` 或 `"   "` 时，立即报错“规范名称不能为空”并以非零退出码退出，不进入交互提示。
- [x] 正常场景：对已存在的规范执行 `sdd-md add api-design --force -t "新触发" -d "新摘要"` 时，文件被覆盖且 `specs/custom/README.md` 对应行同步更新（不产生重复行，返回 `updated`）；仅传 `-t` 时保留原摘要列。
- [x] 正常场景：对已存在的规范执行 `sdd-md add api-design --force`（未传 `-t`/`-d`）时，文件被覆盖但注册表保留原有触发条件与摘要，不被占位符覆盖。
- [x] 边界/异常场景：`sdd-md init --force --skip` 与 `sdd-md add foo --force --skip` 均立即报错并退出码 1，不修改任何文件。
- [x] 边界/异常场景：非 TTY 环境下重复执行 `sdd-md init`（不带 `-f`/`-s`）时，已存在文件安全跳过，不挂起。
