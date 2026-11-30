import { existsSync } from 'node:fs';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { runInit } from '../src/commands/init.js';

const tempDirs: string[] = [];

async function makeTempDir(): Promise<string> {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'sdd-md-init-'));
  tempDirs.push(dir);
  return dir;
}

afterEach(async () => {
  await Promise.all(tempDirs.splice(0).map((dir) => rm(dir, { recursive: true, force: true })));
});

describe('sdd-md init', () => {
  it('在空目录完整创建所有 SDD 模板文件与 .gitkeep', async () => {
    const cwd = await makeTempDir();
    const res = await runInit({ cwd, silent: true });

    expect(res.created).toEqual(
      expect.arrayContaining([
        'AGENTS.md',
        'CLAUDE.md',
        path.join('specs', 'constitution.md'),
        path.join('specs', 'custom', 'README.md'),
        path.join('specs', 'custom', '_template.md'),
        path.join('specs', 'templates', 'spec.md'),
        path.join('specs', 'templates', 'plan.md'),
        path.join('specs', 'changes', '.gitkeep'),
        path.join('specs', 'archive', '.gitkeep'),
      ]),
    );
    expect(existsSync(path.join(cwd, 'AGENTS.md'))).toBe(true);
    expect(existsSync(path.join(cwd, 'specs', 'changes', '.gitkeep'))).toBe(true);
  });

  it('冲突处理支持 skip / overwrite / append，且 .gitkeep 静默跳过', async () => {
    const cwd = await makeTempDir();
    await writeFile(path.join(cwd, 'AGENTS.md'), '# Existing Agents\n', 'utf8');
    await writeFile(path.join(cwd, 'CLAUDE.md'), '# Existing Claude\n', 'utf8');

    const prompted: string[] = [];
    const res = await runInit({
      cwd,
      silent: true,
      resolveConflict: async (relPath) => {
        prompted.push(relPath);
        if (relPath === 'AGENTS.md') return 'append';
        if (relPath === 'CLAUDE.md') return 'overwrite';
        return 'skip';
      },
    });

    expect(prompted).toEqual(['AGENTS.md', 'CLAUDE.md']);
    expect(res.appended).toEqual(['AGENTS.md']);
    expect(res.overwritten).toEqual(['CLAUDE.md']);

    const agentsContent = await readFile(path.join(cwd, 'AGENTS.md'), 'utf8');
    expect(agentsContent).toMatch(/^# Existing Agents\n\n---\n\n# AGENTS\.md/);

    const claudeContent = await readFile(path.join(cwd, 'CLAUDE.md'), 'utf8');
    expect(claudeContent.trim()).toBe('@AGENTS.md');

    // 第二次执行时，.gitkeep 不触发交互询问
    const promptedSecond: string[] = [];
    await runInit({
      cwd,
      silent: true,
      resolveConflict: async (relPath) => {
        promptedSecond.push(relPath);
        return 'skip';
      },
    });
    expect(promptedSecond.some((p) => p.endsWith('.gitkeep'))).toBe(false);
  });

  it('支持 --force 与 --skip 非交互模式', async () => {
    const cwd = await makeTempDir();
    await writeFile(path.join(cwd, 'CLAUDE.md'), 'custom\n', 'utf8');

    const skipRes = await runInit({ cwd, skip: true, silent: true });
    expect(skipRes.skipped).toContain('CLAUDE.md');
    expect(await readFile(path.join(cwd, 'CLAUDE.md'), 'utf8')).toBe('custom\n');

    const forceRes = await runInit({ cwd, force: true, silent: true });
    expect(forceRes.overwritten).toContain('CLAUDE.md');
    expect((await readFile(path.join(cwd, 'CLAUDE.md'), 'utf8')).trim()).toBe('@AGENTS.md');
  });

  it('同时传入 --force 与 --skip 时报错且不修改文件', async () => {
    const cwd = await makeTempDir();
    await expect(runInit({ cwd, force: true, skip: true, silent: true })).rejects.toThrow(
      /--force 与 --skip 不能同时使用/,
    );
    expect(existsSync(path.join(cwd, 'AGENTS.md'))).toBe(false);
  });

  it('自动扫描 specs/custom/ 已有规范并补登记到 README.md，且不重复注册', async () => {
    const cwd = await makeTempDir();
    const customDir = path.join(cwd, 'specs', 'custom');
    await mkdir(customDir, { recursive: true });
    await writeFile(
      path.join(customDir, 'api-design.md'),
      '# 自定义规范：api-design\n\n> **触发条件**：新增或修改 HTTP 接口时\n',
      'utf8',
    );
    await writeFile(path.join(customDir, 'legacy-notes.md'), '# 历史说明\n', 'utf8');

    const first = await runInit({ cwd, silent: true });
    expect(first.registered).toEqual([
      path.join('specs', 'custom', 'api-design.md'),
      path.join('specs', 'custom', 'legacy-notes.md'),
    ]);

    const registry = await readFile(path.join(customDir, 'README.md'), 'utf8');
    expect(registry).not.toContain('当前暂无已注册项');
    expect(registry).toContain(
      '| [api-design.md](./api-design.md) | 新增或修改 HTTP 接口时 | <填写该规范的一句话摘要> |',
    );
    expect(registry).toContain(
      '| [legacy-notes.md](./legacy-notes.md) | <填写触发条件，如：新增或重构对应模块时> | <填写该规范的一句话摘要> |',
    );

    // 再次执行 init --skip 不重复登记；执行 init --force 重置 README.md 后能自动恢复登记
    const second = await runInit({ cwd, skip: true, silent: true });
    expect(second.registered).toEqual([]);

    const forced = await runInit({ cwd, force: true, silent: true });
    expect(forced.registered).toEqual([
      path.join('specs', 'custom', 'api-design.md'),
      path.join('specs', 'custom', 'legacy-notes.md'),
    ]);
  });
});
