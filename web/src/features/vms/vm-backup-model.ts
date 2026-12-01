import type { Role, VMState } from "@/api/types";

import { i18nT } from "@/i18n";
const backupNamePattern = /^[A-Za-z0-9][A-Za-z0-9_.-]{0,63}$/;
const targetPoolPattern = /^[A-Za-z0-9][A-Za-z0-9_.-]{1,63}$/;

export function canBackupVM(role: Role | undefined, readOnly: boolean, persistent: boolean, state: VMState) {
  return (role === "operator" || role === "admin")
    && !readOnly
    && persistent
    && (state === "shutoff" || state === "crashed" || state === "running");
}

export function defaultVMBackupName(vmName: string, now = new Date()) {
  const timestamp = now.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}Z$/, "Z");
  const suffix = `-backup-${timestamp}`;
  const base = vmName
    .trim()
    .replace(/[^A-Za-z0-9_.-]+/g, "-")
    .replace(/^[^A-Za-z0-9]+|[^A-Za-z0-9]+$/g, "")
    .slice(0, Math.max(1, 64 - suffix.length)) || "vm";
  return `${base}${suffix}`;
}

export function validateVMBackupDraft(name: string, targetPool: string) {
  const cleanName = name.trim();
  const cleanPool = targetPool.trim();
  if (!backupNamePattern.test(cleanName)) {
    return i18nT("vms.m-147e0002");
  }
  if (!targetPoolPattern.test(cleanPool)) {
    return i18nT("vms.m-6a500145");
  }
  return "";
}
