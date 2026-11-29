import { mkdtemp, readFile, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { normalizeSpecName, runAdd } from '../src/commands/add.js';
import { runInit } from '../src/commands/init.js';

const tempDirs: string[] = [];

async function makeTempDir(): Promise<string> {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'agent-spec-add-'));
  tempDirs.push(dir);
  return dir;
}

afterEach(async () => {
  await Promise.all(tempDirs.splice(0).map((dir) => rm(dir, { recursive: true, force: true })));
});

describe('agent-spec add', () => {
  it('未初始化目录时报错并提示运行 agent-spec init', async () => {
    const cwd = await makeTempDir();
    await expect(runAdd('project-arch', { cwd, silent: true })).rejects.toThrow(
      /请先运行 `agent-spec init`/,
    );
  });

  it('拒绝非法规范名称（路径穿越或空名）', () => {
    expect(() => normalizeSpecName('../evil')).toThrow(/非法/);
    expect(() => normalizeSpecName('a/b')).toThrow(/非法/);
    expect(() => normalizeSpecName('  ')).toThrow(/不能为空/);
    expect(normalizeSpecName('project-arch.md')).toEqual({
      baseName: 'project-arch',
      fileName: 'project-arch.md',
    });
  });

  it('创建新规范并自动登记到 specs/custom/README.md，移除占位行', async () => {
    const cwd = await makeTempDir();
    await runInit({ cwd, silent: true });

    const res = await runAdd('project-arch', {
      cwd,
      trigger: '新增或重构业务模块时',
      desc: '前后端标准目录结构与分层约定',
      silent: true,
    });

    expect(res.outcome).toBe('created');
    expect(res.registerStatus).toBe('registered');

    const specContent = await readFile(path.join(cwd, 'specs', 'custom', 'project-arch.md'), 'utf8');
    expect(specContent).toContain('# 自定义规范：project-arch');
    expect(specContent).toContain('新增或重构业务模块时');

    const registry = await readFile(path.join(cwd, 'specs', 'custom', 'README.md'), 'utf8');
    expect(registry).not.toContain('当前暂无已注册项');
    expect(registry).toContain(
      '| [project-arch.md](./project-arch.md) | 新增或重构业务模块时 | 前后端标准目录结构与分层约定 |',
    );
  });

  it('重复添加同名规范时支持冲突处理且不重复写入注册表', async () => {
    const cwd = await makeTempDir();
    await runInit({ cwd, silent: true });
    await runAdd('project-arch', { cwd, silent: true });

    const second = await runAdd('project-arch', {
      cwd,
      silent: true,
      resolveConflict: async () => 'overwrite',
    });
    expect(second.outcome).toBe('overwritten');
    expect(second.registerStatus).toBe('already_exists');

    const registry = await readFile(path.join(cwd, 'specs', 'custom', 'README.md'), 'utf8');
    const withoutComments = registry.replace(/<!--[\s\S]*?-->/g, '');
    const occurrences = withoutComments.split('[project-arch.md](./project-arch.md)').length - 1;
    expect(occurrences).toBe(1);
  });
});
