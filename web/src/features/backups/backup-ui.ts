import { ApiError } from "@/api/client";
import type { BackupStatus, Role } from "@/api/types";

import { currentLocale, i18nT } from "@/i18n";
export type BackupTab = "backups" | "schedules" | "repositories";
export type BackupNotice = { tone: "success" | "error"; text: string };

export const backupPageSize = 25;

export const backupStatusMeta: Record<BackupStatus, { label: string; tone: "success" | "warning" | "destructive" | "secondary" | "default" }> = {
  running: { label: i18nT("common.m-9581738b"), tone: "warning" },
  completed: { label: i18nT("common.m-e99b48a2"), tone: "success" },
  failed: { label: i18nT("common.m-3e3c8068"), tone: "destructive" },
  interrupted: { label: i18nT("common.m-8dd5ad76"), tone: "secondary" },
  deleting: { label: i18nT("common.m-ba46be97"), tone: "warning" },
  delete_failed: { label: i18nT("common.m-72250c59"), tone: "destructive" },
};

export const verifyMeta = {
  unknown: { label: i18nT("common.m-dd9429c8"), tone: "secondary" as const },
  verified: { label: i18nT("backups.m-7035f86d"), tone: "success" as const },
  failed: { label: i18nT("backups.m-2da7449d"), tone: "destructive" as const },
};

const dateTime = new Intl.DateTimeFormat(currentLocale(), {
  year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hour12: false,
});

export function formatTime(value?: string) {
  if (!value) return "-";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : dateTime.format(date);
}

export function formatBytes(value: number) {
  if (!Number.isFinite(value) || value <= 0) return "0 B";
  const units = ["B", "KiB", "MiB", "GiB", "TiB"];
  let size = value;
  let index = 0;
  while (size >= 1024 && index < units.length - 1) {
    size /= 1024;
    index += 1;
  }
  return `${size >= 100 || index === 0 ? size.toFixed(0) : size.toFixed(1)} ${units[index]}`;
}

export function errorText(cause: unknown, fallback: string) {
  return cause instanceof ApiError ? cause.message : fallback;
}

export function backupName(vmName: string) {
  const stamp = new Date().toISOString().replace(/\D/g, "").slice(0, 14);
  return `${vmName}-backup-${stamp}`.slice(0, 64);
}

export function actionReason(role: Role | undefined, readOnly: boolean, action: "create" | "verify" | "restore" | "delete" | "admin") {
  if (readOnly && action !== "verify") return i18nT("common.m-c3efee76");
  if (!role) return i18nT("backups.m-aa9f1d21");
  if (action === "admin" && role !== "admin") return i18nT("backups.m-a640501b");
  if (action === "restore" && role !== "admin") return i18nT("backups.m-2a841813");
  if (action === "delete" && role !== "admin") return i18nT("backups.m-8d0c6f26");
  if ((action === "create" || action === "verify") && role === "viewer") return i18nT("backups.m-bcf16ba5");
  return "";
}
