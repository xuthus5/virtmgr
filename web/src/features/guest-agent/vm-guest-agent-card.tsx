import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Clock,
  HardDrive,
  Info,
  LoaderCircle,
  Maximize2,
  Network,
  Power,
  RefreshCw,
  RotateCcw,
  Scissors,
  Stethoscope,
} from "lucide-react";
import { ApiError, api } from "@/api/client";
import type {
  GuestAgentAction,
  GuestAgentActionInput,
  GuestAgentFilesystem,
  GuestAgentInfo,
  GuestAgentState,
  VM,
} from "@/api/types";
import { ErrorState, LoadingState } from "@/components/feedback/states";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Modal } from "@/components/ui/modal";
import { guestAgentQueryKey, useGuestAgentQuery } from "@/features/guest-agent/use-guest-agent-query";
import { guestAgentActionUnavailableReason, guestAgentCanAddChannel } from "@/features/guest-agent/guest-agent-model";
import { GuestAgentControls } from "@/features/guest-agent/guest-agent-controls";
import { GuestAgentPackages } from "@/features/guest-agent/guest-agent-packages";
import { vmQueryKey } from "@/features/vms/use-vm-query";
import { queryKeys } from "@/lib/query-keys";
import { cn, formatBytes, percent } from "@/lib/utils";

import { currentLocale, i18nT, punctuation, i18nTN } from "@/i18n";
const stateMeta: Record<GuestAgentState, { label: string; variant: "success" | "warning" | "destructive" | "secondary" }> = {
  connected: { label: i18nT("common.m-65fe35c4"), variant: "success" },
  not_configured: { label: i18nT("guest-agent.m-c48ff70a"), variant: "secondary" },
  disconnected: { label: i18nT("common.m-f2f3e980"), variant: "warning" },
  unresponsive: { label: i18nT("guest-agent.m-585c2574"), variant: "destructive" },
  error: { label: i18nT("guest-agent.m-9aa5289e"), variant: "destructive" },
  unknown: { label: i18nT("guest-agent.m-95abdc4e"), variant: "secondary" },
};

const actionMeta: Record<GuestAgentAction, { label: string; icon: typeof Power; destructive?: boolean; confirm?: boolean }> = {
  shutdown: { label: i18nT("guest-agent.m-c6f76f28"), icon: Power, confirm: true },
  reboot: { label: i18nT("guest-agent.m-068c0377"), icon: RotateCcw, confirm: true },
  "sync-time": { label: i18nT("guest-agent.m-6decd8ba"), icon: Clock },
  trim: { label: i18nT("guest-agent.m-de3f1910"), icon: Scissors, confirm: true },
};

const dateTimeFormatter = new Intl.DateTimeFormat(currentLocale(), {
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  hour12: false,
});

function formatDateTime(value?: string) {
  if (!value) return "-";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "-" : dateTimeFormatter.format(date);
}

function capabilityBadges(info: GuestAgentInfo) {
  const capabilities = [
    [i18nT("common.m-981e968f"), info.capabilities.hostname],
    [i18nT("common.m-0cbda6b5"), info.capabilities.network],
    [i18nT("guest-agent.m-5995b612"), info.capabilities.osInfo],
    [i18nT("guest-agent.m-42949b7f"), info.capabilities.fsInfo],
    [i18nT("guest-agent.m-f96455d5"), info.capabilities.shutdown],
    [i18nT("common.m-385c272e"), info.capabilities.reboot],
    [i18nT("guest-agent.m-c56a4fb7"), info.capabilities.timeSync],
    ["TRIM", info.capabilities.trim],
    [i18nT("guest-agent.m-0218e59a"), info.capabilities.quiesce],
    [i18nT("guest-agent.m-9deb0c5c"), info.capabilities.fileAccess],
    [i18nT("guest-agent.m-ba140334"), info.capabilities.passwordReset],
    ["SSH Key", info.capabilities.sshKeys],
    [i18nT("guest-agent.m-ddaa0fd3"), info.capabilities.processes],
    [i18nT("guest-agent.m-6c9eb551"), info.capabilities.users],
    [i18nT("guest-agent.m-ccffdbf9"), info.capabilities.filesystemResize],
    [i18nT("guest-agent.m-e71277e8"), info.capabilities.packages],
    [i18nT("guest-agent.m-d6a49796"), info.capabilities.timezone || info.capabilities.networkRoutes],
  ] as const;
  return capabilities.map(([label, enabled]) => (
    <Badge key={label} variant={enabled ? "success" : "secondary"}>{label}</Badge>
  ));
}

export function VMGuestAgentCard({ vm, canMutate, canReadGuestData = canMutate, disabledReason }: {
  vm: VM;
  canMutate: boolean;
  canReadGuestData?: boolean;
  disabledReason: string;
}) {
  const queryClient = useQueryClient();
  const query = useGuestAgentQuery(vm.uuid);
  const [notice, setNotice] = useState<{ tone: "success" | "error"; text: string } | null>(null);
  const [confirmAction, setConfirmAction] = useState<GuestAgentAction | null>(null);
  const [trimMount, setTrimMount] = useState("/");
  const [trimMinimumBytes, setTrimMinimumBytes] = useState("0");
  const [growFilesystem, setGrowFilesystem] = useState<GuestAgentFilesystem | null>(null);
  const [diagnosticsOpen, setDiagnosticsOpen] = useState(false);

  const refreshMutation = useMutation({
    mutationFn: () => api.guestAgent(vm.uuid, true),
    onSuccess: (info) => {
      queryClient.setQueryData(guestAgentQueryKey(vm.uuid), info);
      setNotice({ tone: "success", text: i18nT("guest-agent.m-3d21abaa") });
    },
    onError: (cause) => {
      setNotice({ tone: "error", text: cause instanceof ApiError ? cause.message : i18nT("guest-agent.m-d05e2684") });
    },
  });

  const actionMutation = useMutation({
    mutationFn: (input: GuestAgentActionInput) => api.performGuestAgentAction(vm.uuid, input),
    onSuccess: (_result, input) => {
      setConfirmAction(null);
      setNotice({ tone: "success", text: i18nT("guest-agent.m-840f367b", { p0: (actionMeta[input.action].label) }) });
      void queryClient.invalidateQueries({ queryKey: guestAgentQueryKey(vm.uuid) });
      void queryClient.invalidateQueries({ queryKey: vmQueryKey(vm.uuid) });
      void queryClient.invalidateQueries({ queryKey: queryKeys.vms.root });
    },
    onError: (cause) => {
      setConfirmAction(null);
      setNotice({ tone: "error", text: cause instanceof ApiError ? cause.message : i18nT("guest-agent.m-664c4d59") });
    },
  });

  const channelMutation = useMutation({
    mutationFn: () => api.ensureGuestAgentChannel(vm.uuid),
    onSuccess: (updated) => {
      queryClient.setQueryData(vmQueryKey(vm.uuid), updated);
      setNotice({ tone: "success", text: i18nT("guest-agent.m-dcc65e6e") });
      void queryClient.invalidateQueries({ queryKey: guestAgentQueryKey(vm.uuid) });
      void queryClient.invalidateQueries({ queryKey: queryKeys.vms.root });
    },
    onError: (cause) => {
      setNotice({ tone: "error", text: cause instanceof ApiError ? cause.message : i18nT("guest-agent.m-858c06f8") });
    },
  });

  const growMutation = useMutation({
    mutationFn: (mountPoint: string) => api.growGuestAgentFilesystem(vm.uuid, { mountPoint }),
    onSuccess: (response) => {
      setGrowFilesystem(null);
      setNotice({ tone: "success", text: i18nT("guest-agent.m-a37a8bda", { p0: (response.result.mountPoint), p1: (formatBytes(response.result.totalBytes)), p2: (formatBytes(response.result.freeBytes)) }) });
      void queryClient.invalidateQueries({ queryKey: guestAgentQueryKey(vm.uuid) });
    },
    onError: (cause) => {
      setNotice({ tone: "error", text: cause instanceof ApiError ? cause.message : i18nT("guest-agent.m-25a97be7") });
    },
  });

  function runAction(action: GuestAgentAction) {
    const meta = actionMeta[action];
    if (meta.confirm) {
      setConfirmAction(action);
      return;
    }
    setNotice(null);
    actionMutation.mutate({ action });
  }

  const info = query.data;
  const state = info ? stateMeta[info.state] : null;
  const canAddChannel = guestAgentCanAddChannel(vm.state);
  const diagnosticsQuery = useQuery({
    queryKey: queryKeys.vm(vm.uuid).guestAgentDiagnostics,
    queryFn: () => api.guestAgentDiagnostics(vm.uuid),
    enabled: diagnosticsOpen && info?.state === "connected" && info.capabilities.processes,
    staleTime: 0,
    retry: 0,
  });

  return (
    <Card className="mt-4 scroll-mt-20" id="vm-guest-agent-card" data-testid="vm-guest-agent-card">
      <CardHeader>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <CardTitle className="flex items-center gap-2"><Activity className="h-4 w-4 text-primary" />Guest Agent</CardTitle>
            <CardDescription>{i18nT("guest-agent.m-5490c683")}</CardDescription>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            data-testid="guest-agent-refresh"
            disabled={query.isFetching || refreshMutation.isPending}
            onClick={() => { setNotice(null); refreshMutation.mutate(); }}
          >
            <RefreshCw className={cn("h-4 w-4", (query.isFetching || refreshMutation.isPending) && "animate-spin")} />{i18nT("common.m-38108eaa")} </Button>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {query.isLoading ? <LoadingState label={i18nT("guest-agent.m-3a3f1649")} /> : null}
        {query.isError ? <ErrorState message={query.error instanceof Error ? query.error.message : i18nT("guest-agent.m-f4f44d20")} onRetry={() => void query.refetch()} /> : null}
        {info && state ? (
          <>
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant={state.variant} data-testid="guest-agent-state">{state.label}</Badge>
              <Badge variant={info.channelConfigured ? "outline" : "secondary"}>{info.channelConfigured ? i18nT("guest-agent.m-95cba211") : i18nT("guest-agent.m-024ba3d8")}</Badge>
              {info.stale ? <Badge variant="warning">{i18nT("guest-agent.m-d7b4881a")}</Badge> : null}
              {info.state === "connected" && info.version ? <span className="text-xs text-muted-foreground">qemu-guest-agent {info.version}</span> : null}
            </div>

            {info.state === "connected" ? (
              <div className="grid gap-3 text-sm sm:grid-cols-2 xl:grid-cols-4">
                <div className="rounded-md border bg-muted/20 p-3"><p className="text-xs text-muted-foreground">{i18nT("common.m-981e968f")}</p><p className="mt-1 truncate font-mono text-xs" data-testid="guest-agent-hostname">{info.hostname || vm.hostname || "-"}</p></div>
                <div className="rounded-md border bg-muted/20 p-3"><p className="text-xs text-muted-foreground">{i18nT("common.m-7c30099b")}</p><p className="mt-1 truncate" title={info.os.prettyName || info.os.name}>{info.os.prettyName || info.os.name || info.os.id || "-"}</p></div>
                <div className="rounded-md border bg-muted/20 p-3"><p className="text-xs text-muted-foreground">{i18nT("guest-agent.m-71008ea7")}</p><p className="mt-1 truncate font-mono text-xs">{info.os.kernelRelease || "-"} · {info.os.arch || "-"}</p></div>
                <div className="rounded-md border bg-muted/20 p-3"><p className="text-xs text-muted-foreground">{i18nT("guest-agent.m-132ea492")}</p><p className="mt-1">{formatDateTime(info.lastSeenAt)}</p></div>
              </div>
            ) : null}

            {info.lastError ? (
              <div className="flex items-start gap-2 rounded-md border border-warning/35 bg-warning/10 px-3 py-2 text-xs text-warning" data-testid="guest-agent-error">
                <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" /><span className="break-all">{info.lastError}{info.diagnosticCode ? ` [${info.diagnosticCode}]` : ""}{info.diagnosticHint ? ` ${info.diagnosticHint}` : ""}</span>
              </div>
            ) : null}

            {info.state !== "connected" ? (
              <div className="rounded-md border border-dashed px-4 py-4 text-sm">
                <p className="font-medium">{i18nT("guest-agent.m-d6438046")}</p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {i18nT("guest-agent.m-8e61edc7")} </p>
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  {!info.channelConfigured ? (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      data-testid="guest-agent-add-channel"
                      disabled={!canMutate || !canAddChannel || channelMutation.isPending}
                      title={!canMutate ? disabledReason : !canAddChannel ? i18nT("common.m-44697508") : i18nT("guest-agent.m-319de4be")}
                      onClick={() => { setNotice(null); channelMutation.mutate(); }}
                    >
                      {i18nTN("guest-agent.m-59b8fd69", { p0: (channelMutation.isPending ? <LoaderCircle className="h-4 w-4 animate-spin" /> : null) })} </Button>
                  ) : null}
                  {!info.channelConfigured && !canAddChannel ? <span className="text-xs text-muted-foreground">{i18nT("guest-agent.m-f087382b")}</span> : null}
                </div>
                <details className="mt-3 rounded-md border bg-muted/20 px-3 py-2 text-xs" data-testid="guest-agent-install-help">
                  <summary className="cursor-pointer font-medium">{i18nT("guest-agent.m-e84dc036")}</summary>
                  <div className="mt-3 space-y-2 text-muted-foreground">
                    <p>Debian / Ubuntu{punctuation("label")}<code className="ml-1 rounded bg-background px-1.5 py-0.5 font-mono text-foreground">sudo apt install qemu-guest-agent && sudo systemctl enable --now qemu-guest-agent</code></p>
                    <p>RHEL / Fedora{punctuation("label")}<code className="ml-1 rounded bg-background px-1.5 py-0.5 font-mono text-foreground">sudo dnf install qemu-guest-agent && sudo systemctl enable --now qemu-guest-agent</code></p>
                    <p>{i18nT("guest-agent.m-6c63551c")} <span className="font-mono text-foreground">guest-agent\qemu-ga-x86_64.msi</span>{i18nT("guest-agent.m-dcded1a2")}</p>
                  </div>
                </details>
              </div>
            ) : null}

            {info.state === "connected" ? (
              <>
                <div>
                  <p className="mb-2 text-xs font-medium text-muted-foreground">{i18nT("guest-agent.m-743337e4")}</p>
                  <div className="flex flex-wrap gap-1.5" data-testid="guest-agent-capabilities">{capabilityBadges(info)}</div>
                </div>

                {info.timezone || info.routes.length ? (
                  <div className="grid gap-3 text-xs sm:grid-cols-2">
                    <div className="rounded-md border bg-muted/20 p-3"><p className="text-muted-foreground">{i18nT("guest-agent.m-99643526")}</p><p className="mt-1 font-mono">{info.timezone || "-"}</p></div>
                    <div className="rounded-md border bg-muted/20 p-3"><p className="text-muted-foreground">{i18nT("guest-agent.m-19da0c94")}</p>{info.routes.length ? info.routes.slice(0, 6).map((route) => <p key={`${route.family}-${route.destination}-${route.gateway}`} className="mt-1 truncate font-mono">{route.destination || "-"}{route.gateway ? ` via ${route.gateway}` : ""} · {route.interface || "-"}</p>) : <p className="mt-1 text-muted-foreground">{i18nT("guest-agent.m-802c570e")}</p>}</div>
                  </div>
                ) : null}

                <div className="grid gap-4 xl:grid-cols-2">
                  <div className="overflow-hidden rounded-md border">
                    <div className="flex items-center gap-2 border-b bg-muted/30 px-3 py-2 text-sm font-medium"><Network className="h-4 w-4" />{i18nT("common.m-481ce9b7")}</div>
                    {info.interfaces.length ? (
                      <div className="divide-y">
                        {info.interfaces.map((networkInterface) => (
                          <div key={`${networkInterface.name}-${networkInterface.mac}`} className="px-3 py-2 text-xs">
                            <div className="flex flex-wrap items-center gap-2"><span className="font-medium">{networkInterface.name || i18nT("guest-agent.m-34d54b0e")}</span>{networkInterface.mac ? <span className="font-mono text-muted-foreground">{networkInterface.mac}</span> : null}</div>
                            <div className="mt-1 flex flex-wrap gap-1.5">
                              {networkInterface.addresses.length ? networkInterface.addresses.map((address) => (
                                <span key={`${address.family}-${address.address}`} className="rounded bg-muted px-1.5 py-0.5 font-mono">{address.address}{address.prefix ? `/${address.prefix}` : ""}</span>
                              )) : <span className="text-muted-foreground">{i18nT("guest-agent.m-327254ef")}</span>}
                            </div>
                          </div>
                        ))}
                      </div>
                    ) : <p className="px-3 py-4 text-xs text-muted-foreground">{i18nT("guest-agent.m-8e77056c")}</p>}
                  </div>

                  <div className="overflow-hidden rounded-md border">
                    <div className="flex items-center gap-2 border-b bg-muted/30 px-3 py-2 text-sm font-medium"><HardDrive className="h-4 w-4" />{i18nT("guest-agent.m-42949b7f")}</div>
                    {info.filesystems.length ? (
                      <div className="divide-y">
                        {info.filesystems.map((filesystem) => (
                          <div key={`${filesystem.mountPoint}-${filesystem.device}`} className="px-3 py-2 text-xs">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <span className="min-w-0 truncate font-mono font-medium">{filesystem.mountPoint || "-"}</span>
                              <div className="flex items-center gap-2">
                                <span className="text-muted-foreground">{filesystem.type || "-"}</span>
                                {filesystem.type === "ext4" || filesystem.type === "xfs" ? (
                                  <Button
                                    type="button"
                                    variant="outline"
                                    size="sm"
                                    className="h-7 px-2 text-[11px]"
                                    data-testid={`guest-filesystem-grow-${filesystem.mountPoint}`}
                                    disabled={!canMutate || !info.capabilities.filesystemResize || growMutation.isPending}
                                    title={!canMutate ? disabledReason : !info.capabilities.filesystemResize ? i18nT("guest-agent.m-492521a3") : i18nT("guest-agent.m-90b63de6", { p0: (filesystem.mountPoint) })}
                                    onClick={() => { setNotice(null); setGrowFilesystem(filesystem); }}
                                  >
                                    <Maximize2 className="h-3 w-3" />{i18nT("guest-agent.m-ccffdbf9")} </Button>
                                ) : null}
                              </div>
                            </div>
                            <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-muted"><div className="h-full bg-primary" style={{ width: `${percent(filesystem.usedBytes ?? 0, filesystem.totalBytes ?? 0)}%` }} /></div>
                            <p className="mt-1 text-muted-foreground">{i18nT("guest-agent.m-93bf434c", { p0: (formatBytes(filesystem.usedBytes ?? 0)), p1: (formatBytes(filesystem.totalBytes ?? 0)), p2: (formatBytes(filesystem.freeBytes ?? 0)) })}</p>
                          </div>
                        ))}
                      </div>
                    ) : <p className="px-3 py-4 text-xs text-muted-foreground">{i18nT("guest-agent.m-51053882")}</p>}
                  </div>
                </div>

                {info.capabilities.packages ? <GuestAgentPackages uuid={vm.uuid} canRead={canReadGuestData} /> : null}

                <div className="rounded-md border" data-testid="guest-agent-diagnostics">
                  <button
                    type="button"
                    className="flex w-full items-center justify-between gap-3 bg-muted/20 px-3 py-2 text-left text-sm font-medium"
                    aria-expanded={diagnosticsOpen}
                    data-testid="guest-agent-diagnostics-toggle"
                    onClick={() => setDiagnosticsOpen((open) => !open)}
                  >
                    <span className="flex items-center gap-2"><Stethoscope className="h-4 w-4" />{i18nT("guest-agent.m-1ba9aef8")}</span>
                    <span className="text-xs font-normal text-muted-foreground">{diagnosticsOpen ? i18nT("common.m-5d581564") : i18nT("guest-agent.m-62681f1c")}</span>
                  </button>
                  {diagnosticsOpen ? (
                    <div className="space-y-3 border-t px-3 py-3 text-xs">
                      {!info.capabilities.processes ? <p className="text-muted-foreground">{i18nT("guest-agent.m-e3ae9a15")}</p> : null}
                      {diagnosticsQuery.isLoading ? <p className="flex items-center gap-2 text-muted-foreground"><LoaderCircle className="h-3.5 w-3.5 animate-spin" />{i18nT("guest-agent.m-9a3e9ba6")}</p> : null}
                      {diagnosticsQuery.isError ? <p role="alert" className="rounded-md border border-destructive/30 bg-destructive/5 px-3 py-2 text-destructive">{diagnosticsQuery.error instanceof ApiError ? diagnosticsQuery.error.message : i18nT("guest-agent.m-16db6eb8")}</p> : null}
                      {diagnosticsQuery.data ? (
                        <>
                          <div className="flex flex-wrap items-center gap-2">
                            <Badge variant={diagnosticsQuery.data.failedServices.length || diagnosticsQuery.data.oomEvents.length ? "warning" : "success"}>
                              {diagnosticsQuery.data.failedServices.length ? i18nT("guest-agent.m-1ba7f971", { p0: (diagnosticsQuery.data.failedServices.length) }) : i18nT("guest-agent.m-4b73cd32")}
                            </Badge>
                            <Badge variant={diagnosticsQuery.data.oomEvents.length ? "destructive" : "secondary"}>{i18nT("guest-agent.m-f027f1ba", { p0: (diagnosticsQuery.data.oomEvents.length) })}</Badge>
                            <span className="text-muted-foreground">{i18nT("guest-agent.m-ddd4efb1", { p0: (formatDateTime(diagnosticsQuery.data.checkedAt)) })}</span>
                          </div>
                          {diagnosticsQuery.data.failedServices.length ? (
                            <div><p className="mb-1 font-medium">{i18nT("guest-agent.m-7b4ccf2f")}</p><div className="flex flex-wrap gap-1.5">{diagnosticsQuery.data.failedServices.map((service) => <Badge key={service.unit} variant="outline" className="font-mono">{service.unit}</Badge>)}</div></div>
                          ) : null}
                          {diagnosticsQuery.data.serviceLogs.length ? (
                            <div className="space-y-2"><p className="font-medium">{i18nT("guest-agent.m-a85bab7f")}</p>{diagnosticsQuery.data.serviceLogs.map((log) => <div key={log.unit} className="rounded-md bg-muted/35 p-2"><p className="font-mono text-muted-foreground">{log.unit}{log.truncated ? i18nT("guest-agent.m-7ee60e18") : ""}</p><pre className="mt-1 max-h-32 overflow-auto whitespace-pre-wrap break-words text-[11px]">{log.content || "-"}</pre></div>)}</div>
                          ) : null}
                          {diagnosticsQuery.data.kernelWarnings.length ? <DiagnosticLines title={i18nT("guest-agent.m-fba151be")} lines={diagnosticsQuery.data.kernelWarnings} /> : null}
                          {diagnosticsQuery.data.systemErrors.length ? <DiagnosticLines title={i18nT("guest-agent.m-eda9b06d")} lines={diagnosticsQuery.data.systemErrors} /> : null}
                          {diagnosticsQuery.data.oomEvents.length ? <DiagnosticLines title={i18nT("guest-agent.m-333d3fa6")} lines={diagnosticsQuery.data.oomEvents} /> : null}
                          {diagnosticsQuery.data.commandErrors.length ? <DiagnosticLines title={i18nT("guest-agent.m-1a278a94")} lines={diagnosticsQuery.data.commandErrors} /> : null}
                          <div><p className="mb-1 font-medium">{i18nT("guest-agent.m-c5134eb1")}</p><ul className="list-disc space-y-1 pl-4 text-muted-foreground">{diagnosticsQuery.data.recommendations.map((item) => <li key={item}>{item}</li>)}</ul></div>
                        </>
                      ) : null}
                    </div>
                  ) : null}
                </div>

                <div className="flex flex-wrap gap-2 border-t pt-4" data-testid="guest-agent-actions">
                  {(Object.keys(actionMeta) as GuestAgentAction[]).map((action) => {
                    const meta = actionMeta[action];
                    const Icon = meta.icon;
                    const reason = guestAgentActionUnavailableReason(info, action);
                    const disabled = !canMutate || Boolean(reason) || actionMutation.isPending;
                    return (
                      <Button
                        key={action}
                        type="button"
                        variant={meta.destructive ? "destructive" : "outline"}
                        size="sm"
                        data-testid={`guest-agent-action-${action}`}
                        disabled={disabled}
                        title={reason || (!canMutate ? disabledReason : meta.label)}
                        onClick={() => runAction(action)}
                      >
                        <Icon className={cn("h-4 w-4", actionMutation.isPending && actionMutation.variables?.action === action && "animate-spin")} />{meta.label}
                      </Button>
                    );
                  })}
                </div>

                <GuestAgentControls
                  uuid={vm.uuid}
                  canMutate={canMutate}
                  disabledReason={disabledReason}
                  notify={(tone, text) => setNotice({ tone, text })}
                />
              </>
            ) : null}
          </>
        ) : null}

        {notice ? (
          <p role="status" className={cn("flex items-start gap-2 rounded-md border px-3 py-2 text-xs", notice.tone === "success" ? "border-success/30 bg-success/10 text-success" : "border-destructive/30 bg-destructive/5 text-destructive")} data-testid="guest-agent-notice">
            {notice.tone === "success" ? <CheckCircle2 className="mt-0.5 h-3.5 w-3.5" /> : <AlertTriangle className="mt-0.5 h-3.5 w-3.5" />}{notice.text}
          </p>
        ) : null}

        <p className="flex items-start gap-2 text-xs text-muted-foreground"><Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />{i18nT("guest-agent.m-be15d338")}</p>
      </CardContent>

      <AlertDialog open={confirmAction !== null} onOpenChange={(open) => { if (!open) setConfirmAction(null); }}>
        <AlertDialogContent data-testid="guest-agent-confirm-dialog">
          <AlertDialogHeader>
            <AlertDialogTitle>{confirmAction ? actionMeta[confirmAction].label : i18nT("guest-agent.m-3161d348")}{punctuation("question")}</AlertDialogTitle>
            <AlertDialogDescription>{i18nT("guest-agent.m-733e6c3c")}</AlertDialogDescription>
            {confirmAction === "trim" ? (
              <div className="space-y-3 text-left">
                <div className="space-y-1"><Label htmlFor="guest-trim-mount">{i18nT("guest-agent.m-bc2a9c56")}</Label><select id="guest-trim-mount" value={trimMount} onChange={(event) => setTrimMount(event.target.value)} className="h-9 w-full rounded-md border border-input bg-card px-3 text-sm"><option value="">{i18nT("guest-agent.m-7b674e13")}</option>{info?.filesystems.map((filesystem) => <option key={filesystem.mountPoint} value={filesystem.mountPoint}>{filesystem.mountPoint} ({filesystem.type || "unknown"})</option>)}</select></div>
                <div className="space-y-1"><Label htmlFor="guest-trim-minimum">{i18nT("guest-agent.m-9b6b634f")}</Label><Input id="guest-trim-minimum" type="number" min={0} value={trimMinimumBytes} onChange={(event) => setTrimMinimumBytes(event.target.value)} /></div>
              </div>
            ) : null}
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={actionMutation.isPending}>{i18nT("common.m-4d0b4688")}</AlertDialogCancel>
            <Button
              data-testid="guest-agent-confirm-action"
              disabled={!confirmAction || actionMutation.isPending}
              onClick={() => { if (confirmAction) actionMutation.mutate({ action: confirmAction, mount: confirmAction === "trim" && trimMount ? trimMount : undefined, minimumBytes: confirmAction === "trim" ? Number(trimMinimumBytes) || undefined : undefined }); }}
            >
              {i18nTN("guest-agent.m-7fde6ad1", { p0: (actionMutation.isPending ? <LoaderCircle className="h-4 w-4 animate-spin" /> : null) })} </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <Modal
        open={growFilesystem !== null}
        onClose={() => { if (!growMutation.isPending) setGrowFilesystem(null); }}
        title={i18nT("guest-agent.m-d885a63b", { p0: (growFilesystem?.mountPoint || "") })}
        description={i18nT("guest-agent.m-69856886")}
        testId="guest-filesystem-grow-modal"
        footer={<><Button variant="ghost" disabled={growMutation.isPending} onClick={() => setGrowFilesystem(null)}>{i18nT("common.m-4d0b4688")}</Button><Button data-testid="guest-filesystem-grow-submit" disabled={growMutation.isPending || !growFilesystem} onClick={() => { if (growFilesystem) growMutation.mutate(growFilesystem.mountPoint); }}>{growMutation.isPending ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Maximize2 className="h-4 w-4" />}{growMutation.isPending ? i18nT("common.m-6add9387") : i18nT("guest-agent.m-744eeca6")}</Button></>}
      >
        <div className="space-y-3 text-sm">
          <div className="grid gap-2 rounded-md border bg-muted/20 p-3 sm:grid-cols-3">
            <div><p className="text-xs text-muted-foreground">{i18nT("guest-agent.m-8517da78")}</p><p className="mt-1 font-mono">{growFilesystem?.mountPoint || "-"}</p></div>
            <div><p className="text-xs text-muted-foreground">{i18nT("guest-agent.m-42949b7f")}</p><p className="mt-1">{growFilesystem?.type || "-"}</p></div>
            <div><p className="text-xs text-muted-foreground">{i18nT("guest-agent.m-596ec325")}</p><p className="mt-1 tabular-nums">{formatBytes(growFilesystem?.totalBytes ?? 0)}</p></div>
          </div>
          <p className="text-xs text-muted-foreground">{i18nT("guest-agent.m-7089dea1")}</p>
        </div>
      </Modal>
    </Card>
  );
}

function DiagnosticLines({ title, lines }: { title: string; lines: string[] }) {
  return <div><p className="mb-1 font-medium">{title}</p><pre className="max-h-36 overflow-auto whitespace-pre-wrap break-words rounded-md bg-muted/35 p-2 text-[11px] text-muted-foreground">{lines.join("\n")}</pre></div>;
}

