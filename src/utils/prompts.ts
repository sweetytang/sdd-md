import * as p from '@clack/prompts';
import type { ConflictAction } from './fs.js';

export class UserCancelledError extends Error {
  constructor() {
    super('操作已取消');
    this.name = 'UserCancelledError';
  }
}

export function assertNotCancelled<T>(value: T | symbol): T {
  if (p.isCancel(value)) {
    p.cancel('操作已取消。');
    throw new UserCancelledError();
  }
  return value;
}

export async function promptConflictAction(relPath: string): Promise<ConflictAction> {
  const result = await p.select({
    message: `文件已存在：${relPath}，请选择处理方式`,
    options: [
      { value: 'skip', label: '跳过 (Skip)', hint: '保留现有内容' },
      { value: 'overwrite', label: '覆盖 (Overwrite)', hint: '用模板替换' },
      { value: 'append', label: '追加 (Append)', hint: '在原文件末尾追加模板' },
    ],
  });
  return assertNotCancelled(result) as ConflictAction;
}

export async function promptText(options: {
  message: string;
  placeholder?: string;
  validate?: (value: string) => string | undefined;
}): Promise<string> {
  const result = await p.text({
    message: options.message,
    placeholder: options.placeholder,
    validate: options.validate,
  });
  return assertNotCancelled(result).trim();
}
