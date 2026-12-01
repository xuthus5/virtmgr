import type { Role, VM, VMResourcesInput, VMState } from "@/api/types";

import { i18nT } from "@/i18n";
export const minResourceMemoryMiB = 128;
export const maxResourceMemoryMiB = 1024 * 1024;
export const maxResourceVCPUs = 255;

export function isVMActiveResources(state: VMState) {
  return state === "running" || state === "blocked" || state === "paused" || state === "suspended";
}

export function vmResourcesDisabledReason(role: Role | undefined, readOnly: boolean, vm: VM) {
  if (readOnly) return i18nT("common.m-c3efee76");
  if (role !== "operator" && role !== "admin") return i18nT("vms.m-8707807b");
  if (!vm.persistent) return i18nT("vms.m-2da94eab");
  if (vm.state === "shutting-down" || vm.state === "unknown") return i18nT("vms.m-6b909f9f");
  return "";
}

export function activeResourceLimits(vm: VM) {
  return {
    vcpus: Math.max(1, vm.maxVcpus || vm.vcpus),
    memoryMiB: Math.max(1, Math.floor((vm.maxMemoryBytes || vm.memoryBytes) / (1024 * 1024))),
  };
}

export function validateVMResources(vm: VM, vcpusText: string, memoryMiBText: string): { input?: VMResourcesInput; error?: string } {
  const vcpusRaw = vcpusText.trim();
  const memoryRaw = memoryMiBText.trim();
  if (!/^\d+$/.test(vcpusRaw)) return { error: i18nT("vms.m-b5886c78") };
  if (!/^\d+$/.test(memoryRaw)) return { error: i18nT("vms.m-0e09c1d2") };
  const vcpus = Number(vcpusRaw);
  const memoryMiB = Number(memoryRaw);
  if (!Number.isSafeInteger(vcpus) || vcpus < 1 || vcpus > maxResourceVCPUs) {
    return { error: i18nT("vms.m-e4c8862f", { p0: (maxResourceVCPUs) }) };
  }
  if (!Number.isSafeInteger(memoryMiB) || memoryMiB < minResourceMemoryMiB || memoryMiB > maxResourceMemoryMiB) {
    return { error: i18nT("vms.m-ca35baab", { p0: (minResourceMemoryMiB), p1: (maxResourceMemoryMiB) }) };
  }
  if (isVMActiveResources(vm.state)) {
    const limits = activeResourceLimits(vm);
    if (vcpus > limits.vcpus) return { error: i18nT("vms.m-71feebe2", { p0: (limits.vcpus) }) };
    if (memoryMiB > limits.memoryMiB) return { error: i18nT("vms.m-5568c151", { p0: (limits.memoryMiB) }) };
  }
  return { input: { vcpus, memoryMiB } };
}
