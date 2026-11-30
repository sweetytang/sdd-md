import { existsSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import * as p from '@clack/prompts';
import {
  assertConflictFlags,
  writeFileWithConflict,
  type ConflictResolver,
  type WriteOutcome,
} from '../utils/fs.js';
import { getTemplatesDir } from '../utils/paths.js';
import { promptConflictAction, promptText } from '../utils/prompts.js';
import { registerCustomSpec, type RegisterStatus } from '../utils/registry.js';

export interface AddOptions {
  cwd?: string;
  trigger?: string;
  desc?: string;
  force?: boolean;
  skip?: boolean;
  silent?: boolean;
  interactive?: boolean;
  resolveConflict?: ConflictResolver;
  promptInput?: typeof promptText;
}

export interface AddResult {
  fileName: string;
  relPath: string;
  outcome: WriteOutcome;
  registerStatus: RegisterStatus | 'skipped';
}

const DEFAULT_TRIGGER = '<填写触发条件，如：新增或重构对应模块时>';
const DEFAULT_SUMMARY = '<填写该规范的一句话摘要>';

export function normalizeSpecName(raw: string): { baseName: string; fileName: string } {
  const trimmed = raw.trim().replace(/\.md$/i, '');
  if (!trimmed) {
    throw new Error('规范名称不能为空。');
  }
  if (
    trimmed === '.' ||
    trimmed === '..' ||
    trimmed.includes('/') ||
    trimmed.includes('\\') ||
    trimmed.includes('..')
  ) {
    throw new Error(`非法的规范名称「${raw}」：请勿包含路径分隔符或 ".."。`);
  }
  return { baseName: trimmed, fileName: `${trimmed}.md` };
}

export async function runAdd(rawName?: string, options: AddOptions = {}): Promise<AddResult> {
  assertConflictFlags(options);
  const cwd = options.cwd ?? process.cwd();
  const customDir = path.join(cwd, 'specs', 'custom');
  const registryPath = path.join(customDir, 'README.md');

  if (!existsSync(registryPath)) {
    throw new Error('当前目录尚未初始化 sdd-md（未找到 specs/custom/README.md），请先运行 `sdd-md init`。');
  }

  if (!options.silent) {
    p.intro('sdd-md add — 新增自定义专项规范');
  }

  const askText = options.promptInput ?? promptText;
  const isTTY = Boolean(process.stdin.isTTY);
  const interactive = options.interactive ?? (!options.silent && isTTY);

  let nameInput = rawName;
  if (nameInput === undefined) {
    if (!interactive) {
      throw new Error('请提供规范名称，例如：sdd-md add project-arch');
    }
    nameInput = await askText({
      message: '请输入新规范名称（如 project-arch、frontend-react）',
      placeholder: 'project-arch',
      validate: (value) => {
        try {
          normalizeSpecName(value);
          return undefined;
        } catch (err) {
          return err instanceof Error ? err.message : '规范名称不合法';
        }
      },
    });
  }

  const { baseName, fileName } = normalizeSpecName(nameInput);

  let trigger = options.trigger?.trim();
  let summary = options.desc?.trim();
  let hasExplicitTrigger = Boolean(trigger);
  let hasExplicitSummary = Boolean(summary);

  if (interactive && options.trigger === undefined) {
    const input = await askText({
      message: '触发条件（何时要求 Agent 必读，直接回车留空使用占位符）',
      placeholder: '如：新增或重构前后端目录与业务模块时',
    });
    if (input) {
      trigger = input;
      hasExplicitTrigger = true;
    } else {
      trigger = DEFAULT_TRIGGER;
    }
  } else if (!trigger) {
    trigger = DEFAULT_TRIGGER;
  }

  if (interactive && options.desc === undefined) {
    const input = await askText({
      message: '摘要说明（直接回车留空使用占位符）',
      placeholder: '如：前后端标准目录树、模块分层与导入约定',
    });
    if (input) {
      summary = input;
      hasExplicitSummary = true;
    } else {
      summary = DEFAULT_SUMMARY;
    }
  } else if (!summary) {
    summary = DEFAULT_SUMMARY;
  }

  // 优先读取项目本地 specs/custom/_template.md，缺失时回退到内置模板
  const localTemplatePath = path.join(customDir, '_template.md');
  const fallbackTemplatePath = path.join(getTemplatesDir(), 'specs', 'custom', '_template.md');
  const templatePath = existsSync(localTemplatePath) ? localTemplatePath : fallbackTemplatePath;
  const templateRaw = await readFile(templatePath, 'utf8');

  let content = templateRaw.replace('<规范名称>', baseName);
  if (trigger !== DEFAULT_TRIGGER) {
    content = content.replace(
      '<如：新增业务模块、重构目录结构、修改检索索引配置时必须先阅读本文件>',
      trigger,
    );
  }

  const relPath = path.join('specs', 'custom', fileName);
  const targetPath = path.join(customDir, fileName);
  // 非 TTY 环境下未显式传入 resolver 时回退为跳过，避免交互提示挂起
  const resolveConflict =
    options.resolveConflict ?? (isTTY ? promptConflictAction : undefined);

  const outcome = await writeFileWithConflict(targetPath, relPath, content, {
    force: options.force,
    skip: options.skip,
    resolveConflict,
  });

  let registerStatus: RegisterStatus | 'skipped' = 'skipped';
  if (outcome !== 'skipped') {
    registerStatus = await registerCustomSpec(
      registryPath,
      {
        fileName,
        trigger,
        summary,
      },
      {
        updateIfExists: outcome === 'overwritten',
        updateTrigger: hasExplicitTrigger,
        updateSummary: hasExplicitSummary,
      },
    );
  }

  if (!options.silent) {
    const statusText =
      outcome === 'created'
        ? `已创建：${relPath}`
        : outcome === 'overwritten'
          ? `已覆盖：${relPath}`
          : outcome === 'appended'
            ? `已追加：${relPath}`
            : `已跳过：${relPath}`;

    const regText =
      registerStatus === 'registered'
        ? '已自动登记到：specs/custom/README.md'
        : registerStatus === 'updated'
          ? '已更新注册表条目：specs/custom/README.md'
          : registerStatus === 'already_exists'
            ? '注册表中已存在该条目：specs/custom/README.md（未重复添加）'
            : '未更新注册表';

    p.note(`${statusText}\n${regText}`, '自定义规范创建结果');
    p.outro(`请前往修改 ${relPath} 补充具体规范内容（可同步微调 specs/custom/README.md 中的触发条件与摘要）。`);
  }

  return { fileName, relPath, outcome, registerStatus };
}
