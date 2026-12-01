import type { VMResourceQuota } from "@/api/types";

import { i18nT } from "@/i18n";
export type QuotaFormState = {
  cpuShares: string;
  cpuQuota: string;
  cpuPeriod: string;
  memoryHardLimitMiB: string;
  memorySoftLimitMiB: string;
};

export const emptyQuotaForm: QuotaFormState = {
  cpuShares: "",
  cpuQuota: "",
  cpuPeriod: "",
  memoryHardLimitMiB: "",
  memorySoftLimitMiB: "",
};

export function quotaFormFrom(quota?: VMResourceQuota): QuotaFormState {
  if (!quota) return { ...emptyQuotaForm };
  return {
    cpuShares: quota.cpuShares ? String(quota.cpuShares) : "",
    cpuQuota: quota.cpuQuota ? String(quota.cpuQuota) : "",
    cpuPeriod: quota.cpuPeriod ? String(quota.cpuPeriod) : "",
    memoryHardLimitMiB: quota.memoryHardLimitMiB ? String(quota.memoryHardLimitMiB) : "",
    memorySoftLimitMiB: quota.memorySoftLimitMiB ? String(quota.memorySoftLimitMiB) : "",
  };
}

export function quotaHasValues(form: QuotaFormState) {
  return Object.values(form).some((value) => value.trim() !== "");
}

export function validateVMQuota(form: QuotaFormState, memoryMiB: number): { input?: VMResourceQuota; error?: string } {
  const values = Object.fromEntries(Object.entries(form).map(([key, value]) => [key, value.trim()])) as QuotaFormState;
  for (const [name, value] of Object.entries(values)) {
    if (value && (!/^\d+$/.test(value) || !Number.isSafeInteger(Number(value)))) {
      return { error: i18nT("vms.m-056d0139", { p0: (quotaFieldLabel(name)) }) };
    }
  }
  const cpuShares = numberValue(values.cpuShares);
  const cpuQuota = numberValue(values.cpuQuota);
  let cpuPeriod = numberValue(values.cpuPeriod);
  const hard = numberValue(values.memoryHardLimitMiB);
  const soft = numberValue(values.memorySoftLimitMiB);
  if (cpuShares !== 0 && (cpuShares < 2 || cpuShares > 262_144)) return { error: i18nT("vms.m-6e979e51") };
  if (cpuQuota === 0 && cpuPeriod !== 0) return { error: i18nT("vms.m-dc283fd5") };
  if (cpuQuota > 0 && cpuPeriod === 0) cpuPeriod = 100_000;
  if (cpuPeriod !== 0 && (cpuPeriod < 1_000 || cpuPeriod > 1_000_000)) return { error: i18nT("vms.m-b7725b86") };
  if (hard > 0 && hard < memoryMiB) return { error: i18nT("vms.m-ed79465d", { p0: (memoryMiB) }) };
  if (hard > 0 && soft > hard) return { error: i18nT("vms.m-087e6322") };
  return {
    input: {
      cpuShares,
      cpuQuota,
      cpuPeriod,
      memoryHardLimitMiB: hard,
      memorySoftLimitMiB: soft,
    },
  };
}

export function quotaSummary(quota?: VMResourceQuota) {
  if (!quota) return i18nT("vms.m-55a04b58");
  const parts: string[] = [];
  if (quota.cpuShares) parts.push(`shares ${quota.cpuShares}`);
  if (quota.cpuQuota) parts.push(`${quota.cpuQuota}/${quota.cpuPeriod || 100_000} µs`);
  if (quota.memoryHardLimitMiB) parts.push(i18nT("vms.m-f050e9ca", { p0: (quota.memoryHardLimitMiB) }));
  if (quota.memorySoftLimitMiB) parts.push(i18nT("vms.m-02400744", { p0: (quota.memorySoftLimitMiB) }));
  return parts.length ? parts.join(" · ") : i18nT("vms.m-55a04b58");
}

function numberValue(value: string) {
  return Number(value || "0");
}

function quotaFieldLabel(name: string) {
  switch (name) {
    case "cpuShares": return "CPU shares ";
    case "cpuQuota": return "CPU quota ";
    case "cpuPeriod": return "CPU period ";
    case "memoryHardLimitMiB": return i18nT("vms.m-50b160f0");
    case "memorySoftLimitMiB": return i18nT("vms.m-7de9a775");
    default: return i18nT("vms.m-035e84c1");
  }
}
