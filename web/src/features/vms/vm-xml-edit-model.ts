import type { Role, VMXMLFormat } from "@/api/types";

import { i18nT } from "@/i18n";
export const maxVMXMLBytes = 512 * 1024;

export function canEditVMConfigXML(role: Role | undefined, readOnly: boolean, persistent: boolean, format: VMXMLFormat) {
  return role === "admin" && !readOnly && persistent && format === "config";
}

export function validateVMXMLDraft(xmlText: string) {
  if (!xmlText.trim()) return i18nT("vms.m-d8a27a6c");
  if (new TextEncoder().encode(xmlText).length > maxVMXMLBytes) return i18nT("vms.m-eb3b35ec");
  return "";
}
