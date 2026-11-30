import { existsSync } from 'node:fs';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';

export type ConflictAction = 'skip' | 'overwrite' | 'append';
export type WriteOutcome = 'created' | 'overwritten' | 'appended' | 'skipped';
export type ConflictResolver = (relPath: string) => Promise<ConflictAction>;

export interface WriteWithConflictOptions {
  force?: boolean;
  skip?: boolean;
  resolveConflict?: ConflictResolver;
}

export function assertConflictFlags(options: { force?: boolean; skip?: boolean }): void {
  if (options.force && options.skip) {
    throw new Error('--force 与 --skip 不能同时使用，请二选一。');
  }
}

export async function writeFileWithConflict(
  targetPath: string,
  relPath: string,
  content: string,
  options: WriteWithConflictOptions = {},
): Promise<WriteOutcome> {
  assertConflictFlags(options);
  await mkdir(path.dirname(targetPath), { recursive: true });

  if (!existsSync(targetPath)) {
    await writeFile(targetPath, content, 'utf8');
    return 'created';
  }

  // .gitkeep 仅用于占空目录，已存在时静默跳过，不打扰用户交互
  if (path.basename(targetPath) === '.gitkeep') {
    return 'skipped';
  }

  let action: ConflictAction;
  if (options.force) {
    action = 'overwrite';
  } else if (options.skip) {
    action = 'skip';
  } else if (options.resolveConflict) {
    action = await options.resolveConflict(relPath);
  } else {
    action = 'skip';
  }

  if (action === 'skip') {
    return 'skipped';
  }

  if (action === 'overwrite') {
    await writeFile(targetPath, content, 'utf8');
    return 'overwritten';
  }

  const existing = await readFile(targetPath, 'utf8');
  const merged = existing.trim().length > 0 ? `${existing.trimEnd()}\n\n---\n\n${content}` : content;
  await writeFile(targetPath, merged, 'utf8');
  return 'appended';
}
