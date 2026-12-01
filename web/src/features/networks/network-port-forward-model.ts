import type { PortForward, PortForwardInput } from "@/api/types";

import { i18nT } from "@/i18n";
export type PortForwardFormState = {
  name: string;
  family: "ipv4" | "ipv6";
  protocol: "tcp" | "udp";
  hostAddress: string;
  hostPort: string;
  guestAddress: string;
  guestPort: string;
  enabled: boolean;
};

export const emptyPortForwardForm: PortForwardFormState = {
  name: "",
  family: "ipv4",
  protocol: "tcp",
  hostAddress: "",
  hostPort: "",
  guestAddress: "",
  guestPort: "",
  enabled: true,
};

export function portForwardForm(item: PortForward): PortForwardFormState {
  return {
    name: item.name,
    family: item.family,
    protocol: item.protocol,
    hostAddress: item.hostAddress ?? "",
    hostPort: String(item.hostPort),
    guestAddress: item.guestAddress,
    guestPort: String(item.guestPort),
    enabled: item.enabled,
  };
}

export function buildPortForwardInput(form: PortForwardFormState): { input?: PortForwardInput; error?: string } {
  const name = form.name.trim();
  if (name.length < 2 || name.length > 64) return { error: i18nT("networks.m-450e2154") };
  const hostRaw = form.hostPort.trim();
  const guestRaw = form.guestPort.trim();
  if (!/^\d+$/.test(hostRaw) || !/^\d+$/.test(guestRaw)) return { error: i18nT("networks.m-4bd8ee1c") };
  const hostPort = Number(hostRaw);
  const guestPort = Number(guestRaw);
  if (hostPort < 1 || hostPort > 65535 || guestPort < 1 || guestPort > 65535) return { error: i18nT("networks.m-99f5a400") };
  const guestAddress = form.guestAddress.trim();
  if (!guestAddress) return { error: i18nT("networks.m-627d8180") };
  const hostAddress = form.hostAddress.trim();
  return {
    input: {
      name,
      family: form.family,
      protocol: form.protocol,
      hostAddress: hostAddress || undefined,
      hostPort,
      guestAddress,
      guestPort,
      enabled: form.enabled,
    },
  };
}
