import { ApiError } from "@/api/client";
import type { DHCPLease, NetworkAddress, NetworkDHCPHost, NetworkDNSHost, VirtualNetwork, VirtualNetworkCreateInput } from "@/api/types";

import { currentLocale, i18nT } from "@/i18n";
export type CreateFormState = {
  name: string;
  mode: VirtualNetworkCreateInput["mode"];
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
  start: boolean;
};

export type HostFormState = {
  mac: string;
  id: string;
  ip: string;
  name: string;
};

export type DNSHostFormState = {
  ip: string;
  hostnames: string;
};

export const initialCreateForm: CreateFormState = {
  name: "",
  mode: "nat",
  subnet: "10.0.0.0/24",
  dhcpStart: "",
  dhcpEnd: "",
  ipv6Subnet: "",
  ipv6Mode: "dhcpv6",
  ipv6DhcpStart: "",
  ipv6DhcpEnd: "",
  natIpv6: true,
  dnsDomain: "",
  dnsServers: "",
  bridge: "",
  mtu: "",
  autostart: false,
  start: false,
};

export const initialHostForm: HostFormState = { mac: "", id: "", ip: "", name: "" };
export const initialDNSHostForm: DNSHostFormState = { ip: "", hostnames: "" };

export function splitDNSServers(value: string): string[] {
  return value.split(/[\s,]+/).map((item) => item.trim()).filter(Boolean);
}

export function splitDNSHostnames(value: string): string[] {
  return splitDNSServers(value);
}

export function hostIdentity(host: NetworkDHCPHost): string {
  return host.id || host.mac || host.ip || host.name || "";
}

export function hostIsIPv6(host: Pick<NetworkDHCPHost, "ip">): boolean {
  return host.ip.includes(":");
}

export function createNetworkInput(form: CreateFormState): VirtualNetworkCreateInput {
  if (form.mode === "bridge") {
    return { name: form.name.trim(), mode: "bridge", bridge: form.bridge.trim(), autostart: form.autostart, start: form.start };
  }
  const ipv6Subnet = form.ipv6Subnet.trim();
  return {
    name: form.name.trim(),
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
    mtu: parseMTU(form.mtu),
    autostart: form.autostart,
    start: form.start,
  };
}

export function addressLabel(address: NetworkAddress) {
  return `${address.address}/${address.prefix}`;
}

export function actionError(cause: unknown, fallback: string) {
  return cause instanceof ApiError ? cause.message : fallback;
}

export function staticHosts(network?: VirtualNetwork): NetworkDHCPHost[] {
  if (!network) return [];
  return network.addresses
    .flatMap((address) => address.hosts ?? [])
    .sort((left, right) => left.ip.localeCompare(right.ip, undefined, { numeric: true }));
}

export function staticHostCount(network: VirtualNetwork) {
  return network.addresses.reduce((total, address) => total + (address.hosts?.length ?? 0), 0);
}

export function staticDNSHosts(network?: VirtualNetwork): NetworkDNSHost[] {
  return [...(network?.dnsHosts ?? [])].sort((left, right) => left.ip.localeCompare(right.ip, undefined, { numeric: true }));
}

export function parseMTU(value: string): number | undefined {
  const trimmed = value.trim();
  if (!trimmed || !/^\d+$/.test(trimmed)) return undefined;
  const parsed = Number(trimmed);
  return Number.isInteger(parsed) ? parsed : undefined;
}

export function mtuInputError(value: string, hasIPv6: boolean): string {
  const trimmed = value.trim();
  if (!trimmed) return "";
  const parsed = parseMTU(trimmed);
  if (parsed === undefined) return i18nT("networks.m-7fa91cea");
  if (parsed !== 0 && (parsed < 576 || parsed > 9000)) return i18nT("networks.m-b4b10ba0");
  if (hasIPv6 && parsed !== 0 && parsed < 1280) return i18nT("networks.m-545ad2e1");
  return "";
}

export function networkHasIPv6(network?: VirtualNetwork): boolean {
  return Boolean(network?.addresses.some((address) => address.family === "ipv6"));
}

export function networkHasIPv4(network?: VirtualNetwork): boolean {
  return Boolean(network?.addresses.some((address) => !address.family || address.family === "ipv4"));
}

const leaseTimeFormatter = new Intl.DateTimeFormat(currentLocale(), {
  year: "numeric", month: "2-digit", day: "2-digit",
  hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false,
});

export function leaseExpiry(value?: string) {
  if (!value) return "-";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : leaseTimeFormatter.format(date);
}

export function leaseIsExpired(lease: DHCPLease, now = Date.now()) {
  if (!lease.expiresAt) return false;
  const expiresAt = new Date(lease.expiresAt).getTime();
  return !Number.isNaN(expiresAt) && expiresAt <= now;
}

export function leaseReservationIssue(lease: DHCPLease): string {
  const ipv6 = lease.family === "ipv6" || lease.ipAddress.includes(":");
  if (ipv6) {
    if (!lease.clientId?.trim() && !lease.hostname?.trim()) return i18nT("networks.m-40677982");
    return "";
  }
  if (!lease.mac?.trim()) return i18nT("networks.m-dd6d3074");
  return "";
}
