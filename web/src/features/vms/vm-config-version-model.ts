import type { Role, VMConfigVersionSource } from "@/api/types";

import { i18nT } from "@/i18n";
export const vmConfigVersionSourceLabels: Record<VMConfigVersionSource, string> = {
  manual_xml: i18nT("vms.m-373401d9"),
  resources: i18nT("vms.m-7061cc4e"),
  passthrough: i18nT("vms.m-5b1d573d"),
  snapshot_revert: i18nT("common.m-b9f1334c"),
  external: i18nT("vms.m-a6f55573"),
  create: i18nT("common.m-c89b297b"),
  clone: i18nT("common.m-c450d275"),
  import: i18nT("common.m-4db5eeac"),
  backup_restore: i18nT("vms.m-8233960b"),
  rollback: i18nT("vms.m-bd1076a7"),
  pre_rollback: i18nT("vms.m-d9f7ea87"),
  disk_resize: i18nT("vms.m-5abfa873"),
  iso_eject: i18nT("vms.m-f71cf534"),
  baseline: i18nT("vms.m-ffb515ca"),
};

export function configVersionSourceLabel(source: VMConfigVersionSource) {
  return vmConfigVersionSourceLabels[source] ?? source;
}

export function shortConfigVersionSHA(value: string) {
  if (!value) return "-";
  return value.length > 16 ? `${value.slice(0, 12)}…${value.slice(-4)}` : value;
}

export function configVersionRollbackReason(input: {
  role: Role | undefined;
  readOnly: boolean;
  isCurrent: boolean;
  protected?: boolean;
}) {
  if (input.role !== "admin") return i18nT("vms.m-91d751d4");
  if (input.readOnly) return i18nT("common.m-c3efee76");
  if (input.isCurrent) return i18nT("vms.m-2b81b02e");
  return "";
}

export function configVersionFilename(vmName: string, versionNo: number) {
  const safeName = vmName.replace(/[^A-Za-z0-9_.-]+/g, "_").replace(/^[._-]+|[._-]+$/g, "") || "vm";
  return `${safeName}-config-v${versionNo}.xml`;
}
