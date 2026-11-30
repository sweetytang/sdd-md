import { existsSync } from 'node:fs';
import { readdir, readFile } from 'node:fs/promises';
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
import { registerCustomSpec } from '../utils/registry.js';

const DEFAULT_TRIGGER = '<填写触发条件，如：新增或重构对应模块时>';
const DEFAULT_SUMMARY = '<填写该规范的一句话摘要>';
const IGNORED_CUSTOM_FILES = new Set(['readme.md', '_template.md']);

function extractTriggerFromDoc(content: string): string {
  const match = content.match(/\*\*触发条件\*\*\s*[:：]\s*(.+)/);
  const raw = match?.[1]?.trim();
  if (!raw || (raw.startsWith('<') && raw.endsWith('>'))) {
    return DEFAULT_TRIGGER;
  }
  return raw;
}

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
  registered: string[];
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
    registered: [],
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

  // 自动扫描 specs/custom/ 下已存在的自定义规范并补登记到注册表（已登记项保持不动）
  const customDir = path.join(cwd, 'specs', 'custom');
  const registryPath = path.join(customDir, 'README.md');
  if (existsSync(customDir) && existsSync(registryPath)) {
    const entries = await readdir(customDir, { withFileTypes: true });
    const customFiles = entries
      .filter(
        (entry) =>
          entry.isFile() &&
          entry.name.toLowerCase().endsWith('.md') &&
          !IGNORED_CUSTOM_FILES.has(entry.name.toLowerCase()),
      )
      .map((entry) => entry.name)
      .sort();

    for (const fileName of customFiles) {
      const rawDoc = await readFile(path.join(customDir, fileName), 'utf8');
      const status = await registerCustomSpec(registryPath, {
        fileName,
        trigger: extractTriggerFromDoc(rawDoc),
        summary: DEFAULT_SUMMARY,
      });
      if (status === 'registered') {
        result.registered.push(path.join('specs', 'custom', fileName));
      }
    }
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
    if (result.registered.length > 0) {
      summaryLines.push(
        `已自动补登记到 specs/custom/README.md (${result.registered.length})：\n  - ${result.registered.join('\n  - ')}`,
      );
    }

    p.note(summaryLines.join('\n\n') || '未发生文件变更。', '初始化结果');
    p.note(
      '请扫描当前仓库的目录结构、依赖配置与核心代码，完成三件事：1) 补全 AGENTS.md 第 1 节的真实门禁命令；2) 按项目真实事实填满 specs/constitution.md；3) 检查 specs/custom/ 下已有规范并补全/核对 specs/custom/README.md 中的触发条件与摘要（不要编造，不确定项列出让我确认）。',
      '推荐：复制下方提示词发给 AI 自动完成初始化',
    );
    p.outro('如需挂载项目专项规范，可运行 `sdd-md add <规范名>`。');
  }

  return result;
}
