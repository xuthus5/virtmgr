import type { SnapshotPolicy, SnapshotPolicyInput } from "@/api/types";

import { currentLocale, i18nT } from "@/i18n";
export const snapshotPolicyNamePattern = /^[A-Za-z0-9][A-Za-z0-9_.-]{0,31}$/;
export const minSnapshotPolicyInterval = 5;
export const maxSnapshotPolicyInterval = 60 * 24 * 7;
export const minSnapshotPolicyRetention = 1;
export const maxSnapshotPolicyRetention = 50;

export type SnapshotPolicyFormValues = {
  name: string;
  scheduleMode: "interval" | "daily";
  intervalMinutes: string;
  dailyTime: string;
  retention: string;
  enabled: boolean;
};

export function initialSnapshotPolicyForm(): SnapshotPolicyFormValues {
  return { name: "", scheduleMode: "interval", intervalMinutes: "60", dailyTime: "02:00", retention: "3", enabled: true };
}

export function snapshotPolicyFormFromPolicy(policy: SnapshotPolicy): SnapshotPolicyFormValues {
  return {
    name: policy.name,
    scheduleMode: policy.scheduleMode ?? "interval",
    intervalMinutes: String(policy.intervalMinutes),
    dailyTime: policy.dailyTime || "02:00",
    retention: String(policy.retention),
    enabled: policy.enabled,
  };
}

export function snapshotPolicyInputFromForm(values: SnapshotPolicyFormValues): { input?: SnapshotPolicyInput; error: string } {
  const name = values.name.trim();
  if (!snapshotPolicyNamePattern.test(name)) {
    return {
      error: i18nT("vms.m-0632b3f2"),
    };
  }
  const scheduleMode = values.scheduleMode === "daily" ? "daily" : "interval";
  const printTimePattern = /^([01]\d|2[0-3]):[0-5]\d$/;
  const dailyTime = values.dailyTime.trim() || "02:00";
  if (scheduleMode === "daily" && !printTimePattern.test(dailyTime)) {
    return { error: i18nT("vms.m-b1b0704e") };
  }
  const intervalMinutes = scheduleMode === "daily" ? 24 * 60 : Number(values.intervalMinutes);
  if (!Number.isInteger(intervalMinutes) || intervalMinutes < minSnapshotPolicyInterval || intervalMinutes > maxSnapshotPolicyInterval) {
    return { error: i18nT("vms.m-118e9e66", { p0: (minSnapshotPolicyInterval), p1: (maxSnapshotPolicyInterval) }) };
  }
  const retention = Number(values.retention);
  if (!Number.isInteger(retention) || retention < minSnapshotPolicyRetention || retention > maxSnapshotPolicyRetention) {
    return { error: i18nT("vms.m-75d5d8ad", { p0: (minSnapshotPolicyRetention), p1: (maxSnapshotPolicyRetention) }) };
  }
  return { input: { name, intervalMinutes, scheduleMode, dailyTime, retention, enabled: values.enabled }, error: "" };
}

export function formatSnapshotPolicyTime(value?: string) {
  if (!value) return "-";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "-";
  return new Intl.DateTimeFormat(currentLocale(), {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(date);
}
