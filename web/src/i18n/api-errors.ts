import { getLanguage } from "@/i18n";

type LocalizedMessage = { en: string; "zh-CN": string };

const HAN_RE = /\p{Script=Han}/u;

const messages: Record<string, LocalizedMessage> = {
  UNAUTHORIZED: { en: "Invalid username or password", "zh-CN": "用户名或密码错误" },
  TOO_MANY_ATTEMPTS: { en: "Too many login attempts. Try again later.", "zh-CN": "登录尝试过于频繁，请稍后再试" },
  FORBIDDEN: { en: "You do not have permission to perform this action.", "zh-CN": "没有执行该操作的权限" },
  READ_ONLY: { en: "The system is currently in read-only mode.", "zh-CN": "系统当前处于只读模式" },
  CSRF_INVALID: { en: "Security validation failed. Refresh the page and try again.", "zh-CN": "安全校验失败，请刷新页面后重试" },
  ACTION_NOT_ALLOWED: { en: "The virtual machine is in a state that does not allow this action.", "zh-CN": "当前虚拟机状态不允许执行该操作" },
  OPERATION_CONFLICT: { en: "Another data plane operation is already running for this resource.", "zh-CN": "该资源已有数据面操作正在执行，请等待当前任务完成" },
  DISK_RESIZE_UNSUPPORTED: { en: "This disk is not a growable file-backed qcow2/raw volume, or the storage backend does not support resizing.", "zh-CN": "该磁盘不是可扩容的文件型 qcow2/raw 卷，或当前存储后端不支持扩容" },
  VOLUME_IN_USE: { en: "The storage volume is still in use by a virtual machine.", "zh-CN": "存储卷仍被虚拟机使用" },
  SNAPSHOT_REVERT_RISKY: { en: "Reverting this snapshot may lose the current state. Shut down the virtual machine and try again.", "zh-CN": "回滚该快照可能丢失当前状态，请先关闭虚拟机后重试" },
  CONSOLE_UNAVAILABLE: { en: "No console is available for this virtual machine.", "zh-CN": "当前虚拟机没有可用的控制台" },
  CONSOLE_TOKEN_INVALID: { en: "The console credential is invalid or expired. Reopen the console.", "zh-CN": "控制台凭证无效或已过期，请重新打开控制台" },
  CONSOLE_BUSY: { en: "The serial console is already in use by another session.", "zh-CN": "该串口控制台正在被其他会话使用，请先断开已有会话" },
  NETWORK_ACTIVE: { en: "The network is running. Stop it before changing the configuration.", "zh-CN": "网络正在运行，请先停止网络再修改配置" },
  NETWORK_UPDATE_UNSUPPORTED: { en: "This network type does not support configuration changes.", "zh-CN": "当前网络类型不支持修改配置" },
  GUEST_AGENT_UNAVAILABLE: { en: "The guest agent is unavailable, or this agent version does not support the operation.", "zh-CN": "客户机代理不可用，或当前代理版本不支持该操作" },
  SELF_MODIFICATION: { en: "You cannot change the role or status of the current account.", "zh-CN": "不能修改当前登录账号的角色或状态" },
  CURRENT_PASSWORD_INVALID: { en: "The current password is incorrect.", "zh-CN": "当前密码不正确" },
  NOT_FOUND: { en: "The requested resource does not exist.", "zh-CN": "请求的资源不存在" },
  CONFLICT: { en: "The resource state has changed.", "zh-CN": "资源状态已发生变化" },
  STORAGE_INSUFFICIENT: { en: "The target storage pool does not have enough free capacity.", "zh-CN": "目标存储池剩余容量不足" },
  INVALID_INPUT: { en: "The request parameters are invalid.", "zh-CN": "请求参数不合法" },
  TOO_LARGE: { en: "The upload exceeds the maximum allowed size.", "zh-CN": "上传内容超过允许的最大大小" },
  UNAVAILABLE: { en: "The backend service is temporarily unavailable.", "zh-CN": "后端服务暂不可用" },
  INTERNAL_ERROR: { en: "Internal server error.", "zh-CN": "服务内部错误" },
  SOURCE_NOT_ALLOWED: { en: "The current source address is outside the management network range.", "zh-CN": "当前来源地址不在管理面允许访问的网络范围内" },
};

export function apiErrorMessage(code: string, fallback: string): string {
  const message = messages[code];
  const language = getLanguage();
  if (language === "zh-CN") return fallback || message?.["zh-CN"] || "请求失败";
  if (message) return message.en;
  if (HAN_RE.test(fallback)) return "Request failed";
  return fallback || "Request failed";
}
