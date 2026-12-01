import { Activity, ArrowRightLeft, GitBranch, Info, ListPlus, LoaderCircle, Network, Pencil, Play, Router, ScrollText, Square, Stethoscope, Trash2 } from "lucide-react";
import type { Role, VirtualNetwork, VirtualNetworkAction } from "@/api/types";
import { MetricCard } from "@/components/data/metric-card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { networkActionHint, networkEditDisabledReason } from "@/features/networks/network-edit-model";
import { addressLabel, staticHostCount } from "@/features/networks/network-ui";

import { i18nT, i18nTN } from "@/i18n";
export function NetworkTableCard({ networks, total, active, bridges, nat, role, readOnly, canManage, editTargetName, leasesNetwork, hostsNetwork, diagnosticsNetwork, portForwardsNetwork, actionPendingName, actionPendingAction, updatePending, deletePending, onEdit, onAction, onDelete, onLeases, onHosts, onDiagnostics, onPortForwards }: {
  networks: VirtualNetwork[];
  total: number;
  active: number;
  bridges: number;
  nat: number;
  role: Role | undefined;
  readOnly: boolean;
  canManage: boolean;
  editTargetName?: string;
  leasesNetwork: string | null;
  hostsNetwork: string | null;
  diagnosticsNetwork: string | null;
  portForwardsNetwork: string | null;
  actionPendingName?: string;
  actionPendingAction?: VirtualNetworkAction;
  updatePending: boolean;
  deletePending: boolean;
  onEdit: (network: VirtualNetwork) => void;
  onAction: (network: VirtualNetwork, action: VirtualNetworkAction) => void;
  onDelete: (network: VirtualNetwork) => void;
  onLeases: (network: VirtualNetwork) => void;
  onHosts: (network: VirtualNetwork) => void;
  onDiagnostics: (network: VirtualNetwork) => void;
  onPortForwards: (network: VirtualNetwork) => void;
}) {
  return <>
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <MetricCard label={i18nT("common.m-e462953b")} value={total} hint={i18nT("networks.m-c083b2ec")} icon={Network} tone="primary" testId="network-total" />
      <MetricCard label={i18nT("networks.m-a2d421a4")} value={active} hint={i18nT("networks.m-bf9f9565", { p0: (networks.length - active) })} icon={GitBranch} tone={active ? "success" : "neutral"} testId="network-active" />
      <MetricCard label={i18nT("networks.m-079ee23b")} value={bridges} hint={i18nT("networks.m-f20afb5c")} icon={Router} tone="neutral" testId="network-bridges" />
      <MetricCard label={i18nT("networks.m-4ebab425")} value={nat} hint={i18nT("networks.m-bde54f17")} icon={Activity} tone={nat ? "warning" : "neutral"} testId="network-nat" />
    </div>

    <Card className="mt-4">
      <CardHeader>
        <CardTitle>{i18nT("networks.m-214a5eca")}</CardTitle>
        <CardDescription>{i18nT("networks.m-9d02bddf")}</CardDescription>
      </CardHeader>
      <CardContent className="p-0">
        {networks.length ? (
          <Table className="min-w-[1080px]">
            <TableHeader><TableRow><TableHead>{i18nT("common.m-1be7ae4f")}</TableHead><TableHead>{i18nT("common.m-ed0eea8f")}</TableHead><TableHead>{i18nT("common.m-62e951a6")}</TableHead><TableHead>{i18nT("networks.m-a76b6783")}</TableHead><TableHead>{i18nT("networks.m-d6e2a571")}</TableHead><TableHead>{i18nT("common.m-f71ecb0a")}</TableHead><TableHead>{i18nT("common.m-f3ea6d34")}</TableHead></TableRow></TableHeader>
            <TableBody>
              {networks.map((network) => {
                const hint = canManage ? networkActionHint(role, readOnly, network) : "";
                const editReason = networkEditDisabledReason(role, readOnly, network);
                const hintID = `network-action-hint-${network.name}`;
                const actionInFlight = actionPendingName !== undefined;
                return (
                  <TableRow key={network.uuid || network.name} data-testid={`network-row-${network.name}`}>
                    <TableCell>
                      <p className="font-medium">{network.name}</p>
                      <p className="font-mono text-[10px] text-muted-foreground">{network.uuid || "-"}</p>
                    </TableCell>
                    <TableCell><Badge variant="outline">{network.forwardMode || "isolated"}</Badge></TableCell>
                    <TableCell><Badge variant={network.active ? "success" : "secondary"}>{network.active ? i18nT("common.m-8c0daf7f") : i18nT("common.m-f1ebc7ee")}</Badge></TableCell>
                    <TableCell><span className="font-mono text-xs">{network.bridge || "-"}</span></TableCell>
                    <TableCell>
                      {network.addresses.length ? network.addresses.map((address) => (
                        <div key={`${address.family}-${address.address}`} className="py-0.5">
                          <p className="flex items-center gap-1.5 font-mono text-xs"><Badge variant="outline" className="px-1 py-0 text-[9px] uppercase">{address.family || "ipv4"}</Badge>{addressLabel(address)}{address.ipv6Mode ? <Badge variant="secondary" className="px-1 py-0 text-[9px] uppercase">{address.ipv6Mode}</Badge> : null}</p>
                          {address.dhcpStart || address.dhcpEnd ? (
                            <p className="font-mono text-[10px] text-muted-foreground">DHCP {address.dhcpStart || "-"} - {address.dhcpEnd || "-"}</p>
                          ) : null}
                          {address.hosts?.length ? (
                            <p className="text-[10px] text-muted-foreground">{i18nT("networks.m-e6428b14", { p0: (address.hosts.length) })}</p>
                          ) : null}
                        </div>
                      )) : <span className="text-xs text-muted-foreground">{network.forwardMode === "bridge" ? i18nT("networks.m-d5eb9862") : i18nT("networks.m-db4e8d9e")}</span>}
                      {network.natIpv6 ? <p className="mt-1 text-[10px] text-muted-foreground" title={i18nT("networks.m-f20a4590")}>{i18nT("networks.m-e480e5c4")}</p> : null}
                      {network.mtu ? <p className="mt-1 font-mono text-[10px] text-muted-foreground">MTU {network.mtu}</p> : null}
                      {network.dnsDomain || network.dnsServers?.length ? <p className="mt-1 truncate text-[10px] text-muted-foreground" title={[network.dnsDomain, ...(network.dnsServers ?? [])].filter(Boolean).join(" · ")}>DNS {[network.dnsDomain, ...(network.dnsServers ?? [])].filter(Boolean).join(" · ")}</p> : null}
                      {network.dnsHosts?.length ? <p className="text-[10px] text-muted-foreground">{i18nT("networks.m-4157f6b7", { p0: (network.dnsHosts.length) })}</p> : null}
                      {network.warnings?.length ? <p className="mt-1 flex items-start gap-1 text-[10px] text-warning" title={network.warnings.join("\n")}><Info className="mt-0.5 h-3 w-3 shrink-0" />{i18nT("networks.m-17b8d83a", { p0: (network.warnings.length) })}</p> : null}
                    </TableCell>
                    <TableCell>{network.autostart ? i18nT("common.m-30160a21") : i18nT("common.m-8bf5c10a")}</TableCell>
                    <TableCell className="align-top">
                      <div className="flex min-w-[17rem] flex-col gap-2">
                        <div className="flex flex-wrap items-center gap-1.5">
                          {canManage ? (
                            <>
                              <Button type="button" variant={editTargetName === network.name ? "secondary" : "outline"} size="sm" data-testid={`network-edit-${network.name}`} aria-label={i18nT("networks.m-b3f4d7c4", { p0: (network.name) })} aria-describedby={editReason ? hintID : undefined} title={editReason || i18nT("networks.m-830723b2")} disabled={Boolean(editReason) || updatePending} onClick={() => onEdit(network)}>
                                <Pencil className="h-3.5 w-3.5" />{i18nT("common.m-a7f814c0")} </Button>
                              {network.active ? (
                                <Button type="button" variant="outline" size="sm" data-testid={`network-stop-${network.name}`} aria-label={i18nT("networks.m-0c5d8461", { p0: (network.name) })} aria-describedby={hint ? hintID : undefined} title={i18nT("networks.m-18775e98")} disabled={actionInFlight} onClick={() => onAction(network, "stop")}>
                                  {i18nTN("networks.m-d7f4cb90", { p0: (actionPendingName === network.name && actionPendingAction === "stop" ? <LoaderCircle className="h-3.5 w-3.5 animate-spin" /> : <Square className="h-3.5 w-3.5" />) })} </Button>
                              ) : (
                                <Button type="button" variant="outline" size="sm" data-testid={`network-start-${network.name}`} aria-label={i18nT("networks.m-f6849d1a", { p0: (network.name) })} title={i18nT("networks.m-b085fa4b")} disabled={actionInFlight} onClick={() => onAction(network, "start")}>
                                  {i18nTN("networks.m-d16e94cf", { p0: (actionPendingName === network.name && actionPendingAction === "start" ? <LoaderCircle className="h-3.5 w-3.5 animate-spin" /> : <Play className="h-3.5 w-3.5" />) })} </Button>
                              )}
                              <Button type="button" variant="ghost" size="sm" className="text-destructive hover:bg-destructive/10 hover:text-destructive" data-testid={`network-delete-${network.name}`} aria-label={i18nT("networks.m-b4c0ebaf", { p0: (network.name) })} aria-describedby={network.active ? hintID : undefined} title={network.active ? i18nT("networks.m-7ddf5b80") : i18nT("networks.m-99a05e2e")} disabled={network.active || deletePending} onClick={() => onDelete(network)}>
                                <Trash2 className="h-3.5 w-3.5" />{i18nT("common.m-3755f56f")} </Button>
                            </>
                          ) : null}
                          <Button type="button" variant={leasesNetwork === network.name ? "secondary" : "outline"} size="sm" data-testid={`network-leases-${network.name}`} aria-label={i18nT("networks.m-60840555", { p0: (network.name) })} title={network.forwardMode === "bridge" ? i18nT("networks.m-1368f2cd") : i18nT("networks.m-20ef9f3a")} disabled={network.forwardMode === "bridge"} onClick={() => onLeases(network)}>
                            <ScrollText className="h-3.5 w-3.5" />{i18nT("common.m-308cac1b")} </Button>
                          <Button type="button" variant={hostsNetwork === network.name ? "secondary" : "outline"} size="sm" data-testid={`network-hosts-${network.name}`} aria-label={i18nT("networks.m-b234601d", { p0: (network.name) })} title={network.forwardMode === "bridge" ? i18nT("networks.m-2ee1f046") : staticHostCount(network) || network.dnsHosts?.length ? i18nT("networks.m-80862651", { p0: (staticHostCount(network)), p1: (network.dnsHosts?.length ?? 0) }) : i18nT("networks.m-1116a14c")} disabled={network.forwardMode === "bridge"} onClick={() => onHosts(network)}>
                            <ListPlus className="h-3.5 w-3.5" />{i18nT("networks.m-2ab4644c")} </Button>
                          <Button type="button" variant={diagnosticsNetwork === network.name ? "secondary" : "outline"} size="sm" data-testid={`network-diagnostics-${network.name}`} aria-label={i18nT("networks.m-dcbea372", { p0: (network.name) })} title={i18nT("networks.m-e707eb5b")} onClick={() => onDiagnostics(network)}>
                            <Stethoscope className="h-3.5 w-3.5" />{i18nT("networks.m-e0b47894")} </Button>
                          <Button type="button" variant={portForwardsNetwork === network.name ? "secondary" : "outline"} size="sm" data-testid={`network-port-forwards-${network.name}`} aria-label={i18nT("networks.m-8243e354", { p0: (network.name) })} title={network.forwardMode === "nat" ? i18nT("networks.m-af5c702a") : i18nT("networks.m-957dc8d9")} disabled={network.forwardMode !== "nat"} onClick={() => onPortForwards(network)}>
                            <ArrowRightLeft className="h-3.5 w-3.5" />{i18nT("networks.m-d62b07c9")} </Button>
                        </div>
                        {hint ? (
                          <p id={hintID} data-testid={`network-action-hint-${network.name}`} className="flex items-start gap-1.5 text-[11px] leading-relaxed text-muted-foreground">
                            <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />{hint}
                          </p>
                        ) : null}
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        ) : <p className="p-5 text-sm text-muted-foreground">{i18nT("networks.m-3f36b503")}</p>}
      </CardContent>
    </Card>
  </>;
}
