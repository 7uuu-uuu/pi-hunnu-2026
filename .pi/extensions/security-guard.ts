// @ts-nocheck
import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";
import { isToolCallEventType } from "@earendil-works/pi-coding-agent";

export default function securityGuard(pi: ExtensionAPI) {
  // ✅ 正确：pi.on("tool_call", ...)，不是 pi.onToolCall
  pi.on("tool_call", async (event, ctx) => {
    // 只关注可能写入文件或执行命令的工具
    if (!["write", "edit", "bash"].includes(event.toolName)) return;

    let targetPath = "";
    let content = "";

    // 按工具类型取字段，避免字段名不匹配
    if (isToolCallEventType("bash", event)) {
      content = event.input.command || "";
    } else if (isToolCallEventType("write", event)) {
      targetPath = event.input.path || "";
      content = event.input.content || "";
    } else if (isToolCallEventType("edit", event)) {
      targetPath = event.input.path || "";
      content = event.input.new_string || event.input.content || "";
    }

    // ---------- 策略一：敏感路径黑名单 ----------
    const sensitivePaths = [".env", ".git/", "id_rsa", "credentials"];
    if (sensitivePaths.some((p) => targetPath.includes(p))) {
      return {
        block: true,
        reason: `[🛡️ Pi-Guardian] 拦截！禁止触碰敏感路径：${targetPath}`,
      };
    }

    // ---------- 策略二：敏感内容正则 ----------
    const patterns: { label: string; regex: RegExp }[] = [
      { label: "OpenAI/DeepSeek Key", regex: /sk-[a-zA-Z0-9]{20,}/ },
      { label: "密码硬编码", regex: /(password|passwd|pwd)\s*[:=]\s*['"][^'"]{6,}['"]/i },
      { label: "AWS Access Key", regex: /AKIA[0-9A-Z]{16}/ },
    ];

    for (const { label, regex } of patterns) {
      if (regex.test(content) || regex.test(targetPath)) {
        return {
          block: true,
          reason: `[🛡️ Pi-Guardian] 拦截！检测到疑似【${label}】，已阻断操作。`,
        };
      }
    }

    // 未命中任何规则，放行
    return;
  });
}