import { existsSync } from 'node:fs';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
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
});
