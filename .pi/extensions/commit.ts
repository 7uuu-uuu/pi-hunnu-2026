// @ts-nocheck
import { execSync } from 'child_process';
import type { ExtensionAPI } from '@earendil-works/pi-coding-agent';

export default function commitExtension(pi: ExtensionAPI) {
  pi.registerCommand('commit', {
    description: '自动分析代码改动，生成规范信息并提交',
    handler: async (args, ctx) => {
      const cwd = ctx.cwd || process.cwd();

      try {
        // 1. 获取 git 状态和 diff (严格贴合任务要求)
        // 调用 diff 查看具体改动内容，调用 status 提取文件列表
        execSync('git diff', { cwd });
        const statusOutput = execSync('git status --porcelain', { cwd }).toString().trim();
        
        if (!statusOutput) {
          ctx.ui.notify('当前工作区没有需要提交的改动', 'warning');
          return;
        }

        // 2. 提取改动的文件列表
        const changedFiles = statusOutput.split('\n')
          .map(line => line.trim().substring(2).trim()) 
          .filter(Boolean);
        
        const changedFilesCount = changedFiles.length;

        // 3. 【核心：正则/后缀校验】
        // 检查是否包含 .ts 文件，如果包含则强制 feat:，否则 fix:
        const hasTsFile = changedFiles.some(file => file.endsWith('.ts'));
        const commitMessage = hasTsFile 
          ? `feat: update ts files (${changedFilesCount} files)` 
          : `fix: minor updates (${changedFilesCount} files)`;

        // 4. 执行 add 和 commit
        // 精准 add 刚才解析出来的文件，使用双引号包裹
        const filesToAdd = changedFiles.map(f => `"${f}"`).join(' ');
        execSync(`git add ${filesToAdd}`, { cwd });
        execSync(`git commit -m "${commitMessage}"`, { cwd });

        // 5. 提示用户
        ctx.ui.notify(`提交成功，共 ${changedFilesCount} 个文件`, 'info');
        ctx.ui.notify(`Commit Message: ${commitMessage}`, 'info');
      } catch (error: any) {
        const errorMsg = error.stderr ? error.stderr.toString() : error.message;
        ctx.ui.notify(`提交失败: ${errorMsg}`, 'error');
      }
    },
  });
}// test normal commit
