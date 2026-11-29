import { readFile, writeFile } from 'node:fs/promises';

export interface RegistryEntry {
  fileName: string;
  trigger: string;
  summary: string;
}

export type RegisterStatus = 'registered' | 'already_exists';

function escapeCell(value: string): string {
  return value.replace(/\|/g, '\\|').trim();
}

export function insertRegistryRow(
  markdown: string,
  entry: RegistryEntry,
): { content: string; status: RegisterStatus } {
  const linkToken = `[${entry.fileName}](./${entry.fileName})`;
  const lines = markdown.split(/\r?\n/);

  // 仅在非 HTML 注释的表格行中检查是否已登记
  let inComment = false;
  const alreadyExists = lines.some((line) => {
    const trimmed = line.trim();
    if (trimmed.includes('<!--')) inComment = true;
    const matched = !inComment && trimmed.startsWith('|') && trimmed.includes(linkToken);
    if (trimmed.includes('-->')) inComment = false;
    return matched;
  });

  if (alreadyExists) {
    return { content: markdown, status: 'already_exists' };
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
): Promise<RegisterStatus> {
  const raw = await readFile(registryPath, 'utf8');
  const { content, status } = insertRegistryRow(raw, entry);
  if (status === 'registered') {
    await writeFile(registryPath, content, 'utf8');
  }
  return status;
}
