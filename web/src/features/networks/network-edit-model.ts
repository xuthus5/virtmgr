import type { Role, VirtualNetwork, VirtualNetworkUpdateInput } from "@/api/types";
import { parseMTU, splitDNSServers } from "@/features/networks/network-ui";

import { i18nT } from "@/i18n";
export type NetworkEditFormState = {
  mode: VirtualNetworkUpdateInput["mode"];
  subnet: string;
  dhcpStart: string;
  dhcpEnd: string;
  ipv6Subnet: string;
  ipv6Mode: "slaac" | "dhcpv6";
  ipv6DhcpStart: string;
  ipv6DhcpEnd: string;
  natIpv6: boolean;
  dnsDomain: string;
  dnsServers: string;
  bridge: string;
  mtu: string;
  autostart: boolean;
};

export function networkEditForm(network: VirtualNetwork): NetworkEditFormState {
  const ipv4 = network.addresses.find((address) => address.family === "" || address.family === "ipv4");
  const ipv6 = network.addresses.find((address) => address.family === "ipv6");
  return {
    mode: network.forwardMode === "bridge" ? "bridge" : network.forwardMode === "nat" ? "nat" : "isolated",
    subnet: ipv4 ? `${ipv4.address}/${ipv4.prefix}` : "",
    dhcpStart: ipv4?.dhcpStart ?? "",
    dhcpEnd: ipv4?.dhcpEnd ?? "",
    ipv6Subnet: ipv6 ? `${ipv6.address}/${ipv6.prefix}` : "",
    ipv6Mode: ipv6?.ipv6Mode === "dhcpv6" ? "dhcpv6" : "slaac",
    ipv6DhcpStart: ipv6?.dhcpStart ?? "",
    ipv6DhcpEnd: ipv6?.dhcpEnd ?? "",
    natIpv6: network.forwardMode === "nat" ? Boolean(network.natIpv6) : network.forwardMode === "isolated",
    dnsDomain: network.dnsDomain ?? "",
    dnsServers: (network.dnsServers ?? []).join(", "),
    bridge: network.bridge ?? "",
    mtu: network.mtu ? String(network.mtu) : "",
    autostart: network.autostart,
  };
}

export function networkEditDisabledReason(role: Role | undefined, readOnly: boolean, network: VirtualNetwork) {
  if (readOnly) return i18nT("common.m-c3efee76");
  if (role !== "operator" && role !== "admin") return i18nT("networks.m-74c77743");
  if (!network.persistent) return i18nT("networks.m-541f3ef2");
  if (network.forwardMode && network.forwardMode !== "nat" && network.forwardMode !== "isolated" && network.forwardMode !== "bridge") {
    return i18nT("networks.m-f6dd222b");
  }
  if (network.active) return i18nT("networks.m-fe1386f4");
  return "";
}

export function networkActionHint(role: Role | undefined, readOnly: boolean, network: VirtualNetwork) {
  if (readOnly) return i18nT("networks.m-387a0c4e");
  if (role !== "operator" && role !== "admin") return i18nT("networks.m-1bc69582");
  if (network.forwardMode && network.forwardMode !== "nat" && network.forwardMode !== "isolated" && network.forwardMode !== "bridge") {
    return i18nT("networks.m-dd6dfd1f");
  }
  if (network.forwardMode === "bridge") {
    if (network.active) return i18nT("networks.m-1339b271");
    return "";
  }
  if (network.active) return i18nT("networks.m-7280c1bd");
  return "";
}

export function networkUpdateInput(form: NetworkEditFormState): VirtualNetworkUpdateInput {
  if (form.mode === "bridge") {
    return {
      mode: "bridge",
      bridge: form.bridge.trim(),
      autostart: form.autostart,
    };
  }
  const ipv6Subnet = form.ipv6Subnet.trim();
  return {
    mode: form.mode,
    subnet: form.subnet.trim(),
    dhcpStart: form.dhcpStart.trim() || undefined,
    dhcpEnd: form.dhcpEnd.trim() || undefined,
    ipv6Subnet: ipv6Subnet || undefined,
    ipv6Mode: ipv6Subnet ? form.ipv6Mode : undefined,
    ipv6DhcpStart: ipv6Subnet && form.ipv6Mode === "dhcpv6" ? form.ipv6DhcpStart.trim() || undefined : undefined,
    ipv6DhcpEnd: ipv6Subnet && form.ipv6Mode === "dhcpv6" ? form.ipv6DhcpEnd.trim() || undefined : undefined,
    natIpv6: form.mode === "nat" && Boolean(ipv6Subnet) ? form.natIpv6 : undefined,
    dnsDomain: form.dnsDomain.trim() || undefined,
    dnsServers: splitDNSServers(form.dnsServers),
    mtu: parseMTU(form.mtu) ?? 0,
    autostart: form.autostart,
  };
}
