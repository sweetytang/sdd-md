import { existsSync } from 'node:fs';
import { readdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

/**
 * 向上查找同时包含 package.json 与 templates/ 的包根目录，
 * 兼容打包后的 dist/cli.js 与开发/测试态的 src/utils/paths.ts。
 */
export function getTemplatesDir(): string {
  let current = path.dirname(fileURLToPath(import.meta.url));

  while (true) {
    const candidate = path.join(current, 'templates');
    if (existsSync(candidate) && existsSync(path.join(current, 'package.json'))) {
      return candidate;
    }
    const parent = path.dirname(current);
    if (parent === current) {
      throw new Error('未找到内置 templates/ 目录，请重新安装 agent-spec。');
    }
    current = parent;
  }
}

/**
 * 递归列出模板目录下所有文件的相对路径（按字典序稳定排序）。
 */
export async function listTemplateFiles(templatesDir: string, prefix = ''): Promise<string[]> {
  const entries = await readdir(path.join(templatesDir, prefix), { withFileTypes: true });
  const results: string[] = [];

  for (const entry of entries) {
    const relPath = prefix ? path.join(prefix, entry.name) : entry.name;
    if (entry.isDirectory()) {
      results.push(...(await listTemplateFiles(templatesDir, relPath)));
    } else if (entry.isFile()) {
      results.push(relPath);
    }
  }

  return results.sort();
}
