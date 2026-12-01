import type { Disk, Role, VM, VMDiskResizeInput } from "@/api/types";

import { i18nT } from "@/i18n";
const bytesPerGiB = 1024 ** 3;

export const minDiskCapacityBytes = 1024 ** 2;
export const maxDiskCapacityBytes = 1024 ** 5;

export function vmDiskResizeDisabledReason(role: Role | undefined, readOnly: boolean, vm: VM, disk: Disk) {
  if (disk.device !== "disk") return i18nT("vms.m-ab4d4ac6");
  if (readOnly) return i18nT("common.m-c3efee76");
  if (role !== "operator" && role !== "admin") return i18nT("vms.m-8707807b");
  if (!vm.persistent) return i18nT("vms.m-ac20aa00");
  if (vm.state === "shutting-down" || vm.state === "unknown") return i18nT("vms.m-12f48094");
  if (disk.readOnly) return i18nT("vms.m-d30a93ac");
  if (!disk.source) return i18nT("vms.m-e0541a3d");
  if (!Number.isFinite(disk.capacityBytes) || disk.capacityBytes <= 0) return i18nT("vms.m-48b73c92");
  return "";
}

export function vmDiskQoSDisabledReason(role: Role | undefined, readOnly: boolean, vm: VM, disk: Disk) {
  if (disk.device !== "disk") return i18nT("vms.m-6631b806");
  if (readOnly) return i18nT("common.m-c3efee76");
  if (role !== "operator" && role !== "admin") return i18nT("vms.m-8707807b");
  if (!vm.persistent) return i18nT("vms.m-80897065");
  if (vm.state === "shutting-down" || vm.state === "unknown") return i18nT("vms.m-6377e04e");
  if (disk.readOnly) return i18nT("vms.m-1e098314");
  if (!disk.target) return i18nT("vms.m-b560ac29");
  return "";
}

export function vmDiskDetachDisabledReason(role: Role | undefined, readOnly: boolean, vm: VM, disk: Disk) {
  if (disk.device !== "disk") return i18nT("vms.m-e5ee5071");
  if (readOnly) return i18nT("common.m-c3efee76");
  if (role !== "operator" && role !== "admin") return i18nT("vms.m-8707807b");
  if (!vm.persistent) return i18nT("vms.m-8b94aba2");
  if (vm.state === "shutting-down" || vm.state === "unknown") return i18nT("vms.m-a38c32bc");
  if (disk.readOnly) return i18nT("vms.m-ed593e38");
  if (!disk.source) return i18nT("vms.m-e0541a3d");
  if (!disk.target) return i18nT("vms.m-7a649a56");
  return "";
}

export function defaultDiskCapacityGiB(disk: Disk) {
  return Math.max(Math.ceil(disk.capacityBytes / bytesPerGiB) + 10, 1);
}

export function validateDiskCapacity(disk: Disk, capacityGiBText: string): { input?: VMDiskResizeInput; error?: string } {
  const raw = capacityGiBText.trim();
  if (!/^\d+(?:\.\d{1,3})?$/.test(raw)) return { error: i18nT("vms.m-a8f7019b") };
  const capacityGiB = Number(raw);
  const capacityBytes = Math.round(capacityGiB * bytesPerGiB);
  if (!Number.isSafeInteger(capacityBytes) || capacityBytes < minDiskCapacityBytes) {
    return { error: i18nT("vms.m-d00318b3") };
  }
  if (capacityBytes <= disk.capacityBytes) {
    return { error: i18nT("vms.m-4b4069b5") };
  }
  if (capacityBytes > maxDiskCapacityBytes) {
    return { error: i18nT("vms.m-f672f436") };
  }
  return { input: { capacityBytes } };
}
