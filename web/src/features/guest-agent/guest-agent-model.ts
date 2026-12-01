import type { GuestAgentAction, GuestAgentInfo, VMState } from "@/api/types";

import { i18nT } from "@/i18n";
export function guestAgentActionAvailable(info: GuestAgentInfo, action: GuestAgentAction) {
  switch (action) {
    case "shutdown": return info.capabilities.shutdown;
    case "reboot": return info.capabilities.reboot;
    case "sync-time": return info.capabilities.timeSync;
    case "trim": return info.capabilities.trim;
  }
}

export function guestAgentActionUnavailableReason(info: GuestAgentInfo, action: GuestAgentAction) {
  if (info.state !== "connected") return i18nT("guest-agent.m-5af1644e");
  if (!guestAgentActionAvailable(info, action)) return i18nT("guest-agent.m-bdaa12c0");
  return "";
}

export function guestAgentCanAddChannel(state: VMState) {
  return state === "shutoff" || state === "crashed";
}

