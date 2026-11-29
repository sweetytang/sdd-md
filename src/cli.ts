import { Command } from 'commander';
import pkg from '../package.json';
import { runAdd } from './commands/add.js';
import { runInit } from './commands/init.js';
import { UserCancelledError } from './utils/prompts.js';

const program = new Command();

program
  .name('agent-spec')
  .description('开箱即用、零厂商绑定的纯 Markdown 规范驱动开发（SDD）CLI 工具')
  .version(pkg.version);

program
  .command('init')
  .description('在当前项目根目录初始化 AGENTS.md、CLAUDE.md 与 specs/ 规范模板')
  .option('-f, --force', '直接覆盖已存在文件，不交互询问')
  .option('-s, --skip', '直接跳过已存在文件，不交互询问')
  .action(async (opts: { force?: boolean; skip?: boolean }) => {
    await runInit({ force: opts.force, skip: opts.skip });
  });

program
  .command('add [name]')
  .description('在 specs/custom/ 下创建新的自定义规范并自动登记到注册表')
  .option('-t, --trigger <text>', '触发条件（何时要求 Agent 必读）')
  .option('-d, --desc <text>', '规范摘要说明')
  .option('-f, --force', '若文件已存在直接覆盖')
  .option('-s, --skip', '若文件已存在直接跳过')
  .action(
    async (
      name: string | undefined,
      opts: { trigger?: string; desc?: string; force?: boolean; skip?: boolean },
    ) => {
      await runAdd(name, {
        trigger: opts.trigger,
        desc: opts.desc,
        force: opts.force,
        skip: opts.skip,
      });
    },
  );

program.parseAsync(process.argv).catch((err: unknown) => {
  if (err instanceof UserCancelledError) {
    process.exit(0);
  }
  const message = err instanceof Error ? err.message : String(err);
  console.error(`错误：${message}`);
  process.exit(1);
});
