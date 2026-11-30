import { readFile } from 'node:fs/promises';
import path from 'node:path';
import * as p from '@clack/prompts';
import {
  assertConflictFlags,
  writeFileWithConflict,
  type ConflictResolver,
  type WriteOutcome,
} from '../utils/fs.js';
import { getTemplatesDir, listTemplateFiles } from '../utils/paths.js';
import { promptConflictAction } from '../utils/prompts.js';

export interface InitOptions {
  cwd?: string;
  force?: boolean;
  skip?: boolean;
  silent?: boolean;
  resolveConflict?: ConflictResolver;
}

export interface InitResult {
  created: string[];
  overwritten: string[];
  appended: string[];
  skipped: string[];
}

export async function runInit(options: InitOptions = {}): Promise<InitResult> {
  assertConflictFlags(options);
  const cwd = options.cwd ?? process.cwd();
  const templatesDir = getTemplatesDir();
  const files = await listTemplateFiles(templatesDir);

  if (!options.silent) {
    p.intro('sdd-md init — 初始化纯 Markdown SDD 规范');
  }

  const result: InitResult = {
    created: [],
    overwritten: [],
    appended: [],
    skipped: [],
  };

  // 非 TTY 环境下未显式传入 resolver 时回退为跳过，避免交互提示挂起
  const resolveConflict =
    options.resolveConflict ?? (process.stdin.isTTY ? promptConflictAction : undefined);

  for (const relPath of files) {
    const sourcePath = path.join(templatesDir, relPath);
    const targetPath = path.join(cwd, relPath);
    const content = await readFile(sourcePath, 'utf8');

    const outcome: WriteOutcome = await writeFileWithConflict(targetPath, relPath, content, {
      force: options.force,
      skip: options.skip,
      resolveConflict,
    });

    result[outcome].push(relPath);
  }

  if (!options.silent) {
    const summaryLines: string[] = [];
    if (result.created.length > 0) {
      summaryLines.push(`已创建 (${result.created.length})：\n  - ${result.created.join('\n  - ')}`);
    }
    if (result.overwritten.length > 0) {
      summaryLines.push(`已覆盖 (${result.overwritten.length})：\n  - ${result.overwritten.join('\n  - ')}`);
    }
    if (result.appended.length > 0) {
      summaryLines.push(`已追加 (${result.appended.length})：\n  - ${result.appended.join('\n  - ')}`);
    }
    if (result.skipped.length > 0) {
      summaryLines.push(`已跳过 (${result.skipped.length})：\n  - ${result.skipped.join('\n  - ')}`);
    }

    p.note(summaryLines.join('\n\n') || '未发生文件变更。', '初始化结果');
      p.note(
        '请扫描当前仓库的目录结构、依赖配置与核心代码，补全 AGENTS.md 第 1 节的真实门禁命令，并按项目真实事实填满 specs/constitution.md（不要编造，不确定项列出让我确认）。',
        '推荐：复制下方提示词发给 AI 自动完成初始化',
      );
    p.outro('如需挂载项目专项规范，可运行 `sdd-md add <规范名>`。');
  }

  return result;
}
