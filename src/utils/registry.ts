import { readFile, writeFile } from 'node:fs/promises';

export interface RegistryEntry {
  fileName: string;
  trigger: string;
  summary: string;
}

export interface RegisterOptions {
  updateIfExists?: boolean;
  updateTrigger?: boolean;
  updateSummary?: boolean;
}

export type RegisterStatus = 'registered' | 'updated' | 'already_exists';

function escapeCell(value: string): string {
  return value.replace(/\|/g, '\\|').trim();
}

export function insertRegistryRow(
  markdown: string,
  entry: RegistryEntry,
  options: RegisterOptions = {},
): { content: string; status: RegisterStatus } {
  const linkToken = `[${entry.fileName}](./${entry.fileName})`;
  const lines = markdown.split(/\r?\n/);

  // 仅在非 HTML 注释的表格行中检查是否已登记
  let inComment = false;
  let existingIdx = -1;
  for (let i = 0; i < lines.length; i += 1) {
    const trimmed = lines[i].trim();
    if (trimmed.includes('<!--')) inComment = true;
    if (!inComment && trimmed.startsWith('|') && trimmed.includes(linkToken)) {
      existingIdx = i;
      break;
    }
    if (trimmed.includes('-->')) inComment = false;
  }

  if (existingIdx !== -1) {
    if (!options.updateIfExists || (!options.updateTrigger && !options.updateSummary)) {
      return { content: markdown, status: 'already_exists' };
    }

    const trimmedRow = lines[existingIdx].trim();
    const inner = trimmedRow.replace(/^\|/, '').replace(/\|$/, '');
    const cells = inner.split(/(?<!\\)\|/).map((c) => c.trim());
    if (cells.length < 3) {
      return { content: markdown, status: 'already_exists' };
    }

    const nextTrigger = options.updateTrigger ? escapeCell(entry.trigger) : cells[1];
    const nextSummary = options.updateSummary ? escapeCell(entry.summary) : cells[2];
    const updatedRow = `| ${cells[0]} | ${nextTrigger} | ${nextSummary} |`;

    if (updatedRow === trimmedRow) {
      return { content: markdown, status: 'already_exists' };
    }

    lines[existingIdx] = updatedRow;
    return { content: lines.join('\n'), status: 'updated' };
  }

  const newRow = `| ${linkToken} | ${escapeCell(entry.trigger)} | ${escapeCell(entry.summary)} |`;

  // 移除初始占位行
  const filteredLines = lines.filter((line) => !line.includes('当前暂无已注册项'));

  // 找到注册表最后一行（连续以 `|` 开头的表格区域）
  let tableHeaderIdx = filteredLines.findIndex(
    (line) => line.trim().startsWith('|') && line.includes('规范文件'),
  );

  if (tableHeaderIdx === -1) {
    // 若用户改动过表头，退化为寻找第一个表格分隔行
    tableHeaderIdx = filteredLines.findIndex((line) => /^\|\s*:?---/.test(line.trim()));
  }

  if (tableHeaderIdx === -1) {
    const appended = `${filteredLines.join('\n').trimEnd()}\n\n| 规范文件 | 触发条件（何时必须读取） | 摘要说明 |\n| :--- | :--- | :--- |\n${newRow}\n`;
    return { content: appended, status: 'registered' };
  }

  let insertAt = tableHeaderIdx + 1;
  while (insertAt < filteredLines.length && filteredLines[insertAt].trim().startsWith('|')) {
    insertAt += 1;
  }

  filteredLines.splice(insertAt, 0, newRow);
  return { content: filteredLines.join('\n'), status: 'registered' };
}

export async function registerCustomSpec(
  registryPath: string,
  entry: RegistryEntry,
  options: RegisterOptions = {},
): Promise<RegisterStatus> {
  const raw = await readFile(registryPath, 'utf8');
  const { content, status } = insertRegistryRow(raw, entry, options);
  if (status === 'registered' || status === 'updated') {
    await writeFile(registryPath, content, 'utf8');
  }
  return status;
}
