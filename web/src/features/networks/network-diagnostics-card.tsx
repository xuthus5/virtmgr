import { AlertTriangle, CheckCircle2, Info, RefreshCw, ShieldCheck } from "lucide-react";
import type { NetworkCheckStatus, NetworkDiagnostics } from "@/api/types";
import { ErrorState, LoadingState } from "@/components/feedback/states";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

import { currentLocale, i18nT } from "@/i18n";
import { localizeServerText } from "@/i18n/server-text";
const statusMeta: Record<NetworkCheckStatus, { label: string; variant: "success" | "warning" | "destructive"; icon: typeof CheckCircle2 }> = {
  ok: { label: i18nT("common.m-f78d037a"), variant: "success", icon: CheckCircle2 },
  warning: { label: i18nT("common.m-5521e368"), variant: "warning", icon: Info },
  error: { label: i18nT("common.m-5caf2793"), variant: "destructive", icon: AlertTriangle },
};

export function NetworkDiagnosticsCard({ network, diagnostics, loading, error, fetching, onRefresh }: {
  network: string;
  diagnostics?: NetworkDiagnostics;
  loading: boolean;
  error: Error | null;
  fetching: boolean;
  onRefresh: () => void;
}) {
  return <Card className="mt-4" data-testid="network-diagnostics-card">
    <CardHeader>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <CardTitle className="flex items-center gap-2"><ShieldCheck className="h-4 w-4" />{i18nT("networks.m-e5465d91", { p0: (network) })}</CardTitle>
          <CardDescription>{i18nT("networks.m-36d9c373")}</CardDescription>
        </div>
        <Button variant="outline" size="sm" data-testid="network-diagnostics-refresh" onClick={onRefresh} disabled={fetching}>
          <RefreshCw className={fetching ? "h-4 w-4 animate-spin" : "h-4 w-4"} />{i18nT("networks.m-4fab9865")} </Button>
      </div>
    </CardHeader>
    <CardContent className="space-y-4">
      {loading ? <LoadingState label={i18nT("networks.m-f0660628")} /> : null}
      {error ? <ErrorState message={error.message || i18nT("networks.m-ab702e4b")} onRetry={onRefresh} /> : null}
      {diagnostics ? (
        <>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4" data-testid="network-diagnostics-summary">
            <div className="rounded-md border bg-muted/20 p-3"><p className="text-[11px] text-muted-foreground">{i18nT("networks.m-6bd556d7")}</p><p className="mt-1 text-sm font-medium">{diagnostics.active ? i18nT("common.m-8c0daf7f") : i18nT("common.m-f1ebc7ee")}</p></div>
            <div className="rounded-md border bg-muted/20 p-3"><p className="text-[11px] text-muted-foreground">{i18nT("networks.m-776e8b73")}</p><p className="mt-1 font-mono text-sm">{diagnostics.bridge || "-"}{diagnostics.bridgeReady ? i18nT("networks.m-bfedc916") : i18nT("networks.m-9d3208c3")}{diagnostics.bridgeMtu ? ` · ${diagnostics.bridgeMtu}` : ""}</p></div>
            <div className="rounded-md border bg-muted/20 p-3"><p className="text-[11px] text-muted-foreground">{i18nT("networks.m-2380adc6")}</p><p className="mt-1 text-sm">IPv4 {diagnostics.ipv4Forwarding ? i18nT("networks.m-d78cde07") : i18nT("networks.m-b9004e6f")} · IPv6 {diagnostics.ipv6Forwarding ? i18nT("networks.m-d78cde07") : i18nT("networks.m-b9004e6f")}</p></div>
            <div className="rounded-md border bg-muted/20 p-3"><p className="text-[11px] text-muted-foreground">{i18nT("networks.m-6e9cead1")}</p><p className="mt-1 text-sm">{diagnostics.natIpv6 ? i18nT("networks.m-7717826d") : i18nT("networks.m-cb7a8d9c")} · {diagnostics.firewallBackend || i18nT("networks.m-dd196d84")} · {diagnostics.nat66Firewall ? i18nT("networks.m-f7ecbf22") : i18nT("networks.m-313be424")}</p></div>
            <div className="rounded-md border bg-muted/20 p-3"><p className="text-[11px] text-muted-foreground">{i18nT("networks.m-ecc482e0")}</p><p className="mt-1 text-sm">{diagnostics.portForwardReady ? i18nT("networks.m-f7ecbf22") : i18nT("networks.m-313be424")} {i18nT("networks.m-26e7ee3c", { p0: (diagnostics.portForwardRules), p1: (diagnostics.portForwardError ? ` · ${diagnostics.portForwardError}` : "") })}</p></div>
            <div className="rounded-md border bg-muted/20 p-3"><p className="text-[11px] text-muted-foreground">DHCPv6 / RA / DNS</p><p className="mt-1 text-sm">{diagnostics.ipv6Configured ? `DHCPv6 ${diagnostics.dhcpv6Service ? i18nT("common.m-0c3acd44") : i18nT("networks.m-0642fa29")} · RA ${diagnostics.raService ? i18nT("common.m-0c3acd44") : i18nT("networks.m-0642fa29")}` : i18nT("networks.m-8abbe4f6")} · DNS {diagnostics.dnsResolution ? i18nT("networks.m-1cd39469") : i18nT("networks.m-0642fa29")} {i18nT("networks.m-741b5bca", { p0: (diagnostics.dnsHostCount) })}</p></div>
            <div className="rounded-md border bg-muted/20 p-3"><p className="text-[11px] text-muted-foreground">{i18nT("networks.m-c116b04e")}</p><p className="mt-1 text-sm">{diagnostics.ipv6Configured ? i18nT("networks.m-0ce8a326", { p0: (diagnostics.gatewayReachable ? i18nT("common.m-3705c6f3") : i18nT("networks.m-0642fa29")), p1: (diagnostics.outboundReachable ? i18nT("common.m-3705c6f3") : i18nT("networks.m-0642fa29")) }) : i18nT("networks.m-8abbe4f6")}</p></div>
            <div className="rounded-md border bg-muted/20 p-3"><p className="text-[11px] text-muted-foreground">{i18nT("networks.m-193b0012")}</p><p className="mt-1 text-sm">{diagnostics.runtimeDrift ? i18nT("networks.m-217ca9ef") : i18nT("networks.m-5ab754e5")} {i18nT("networks.m-9dda3e01", { p0: (diagnostics.leaseCount) })}</p></div>
          </div>
          <div className="divide-y rounded-md border" data-testid="network-diagnostics-checks">
            {diagnostics.checks.map((check) => {
              const meta = statusMeta[check.status] ?? statusMeta.warning;
              const Icon = meta.icon;
              return <div key={check.id} className="flex items-start gap-3 p-3" data-testid={`network-diagnostic-${check.id}`}>
                <Icon className="mt-0.5 h-4 w-4 shrink-0" />
                <div className="min-w-0 flex-1"><div className="flex flex-wrap items-center gap-2"><p className="text-sm font-medium">{localizeServerText(check.title, check.id)}</p><Badge variant={meta.variant}>{meta.label}</Badge></div><p className="mt-1 text-xs leading-relaxed text-muted-foreground">{localizeServerText(check.detail, i18nT("common.m-539830fd"))}</p></div>
              </div>;
            })}
          </div>
          <p className="text-[11px] text-muted-foreground">{i18nT("networks.m-ea15945d", { p0: (new Date(diagnostics.checkedAt).toLocaleString(currentLocale())), p1: (diagnostics.libvirtVersion ? ` · libvirt ${diagnostics.libvirtVersion}` : ""), p2: (diagnostics.dnsmasqVersion ? ` · ${diagnostics.dnsmasqVersion}` : "") })}</p>
        </>
      ) : null}
    </CardContent>
  </Card>;
}
