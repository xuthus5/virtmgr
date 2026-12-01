import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { AlertTriangle, CheckCircle2, CircuitBoard, LoaderCircle, RefreshCw, Unplug } from "lucide-react";
import { ApiError, api } from "@/api/client";
import type { PassthroughDevice, VM } from "@/api/types";
import { ErrorState } from "@/components/feedback/states";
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
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { hostDevicesQueryKey, useHostDevicesQuery } from "@/features/host/use-host-devices-query";
import { overviewQueryKey } from "@/features/overview/use-overview-query";
import { vmQueryKey } from "@/features/vms/use-vm-query";
import {
  attachableHostDevices,
  hostDeviceLabel,
  passthroughDeviceName,
  passthroughTypeLabels,
} from "@/features/vms/vm-passthrough-model";
import { queryKeys } from "@/lib/query-keys";

import { i18nT, i18nTN } from "@/i18n";
export function VMPassthroughCard({ vm, canMutate, disabledReason }: {
  vm: VM;
  canMutate: boolean;
  disabledReason: string;
}) {
  const queryClient = useQueryClient();
  const devicesQuery = useHostDevicesQuery();
  const [selected, setSelected] = useState("");
  const [detachTarget, setDetachTarget] = useState<PassthroughDevice | null>(null);
  const [notice, setNotice] = useState<{ tone: "success" | "error"; text: string } | null>(null);
  const attached = vm.passthrough ?? [];
  const available = attachableHostDevices(devicesQuery.data?.items ?? [], attached);

  function invalidateAfterMutation(updated: VM) {
    queryClient.setQueryData(vmQueryKey(vm.uuid), updated);
    void queryClient.invalidateQueries({ queryKey: queryKeys.vms.root });
    void queryClient.invalidateQueries({ queryKey: overviewQueryKey });
    void queryClient.invalidateQueries({ queryKey: queryKeys.vm(vm.uuid).xmlRoot });
    void queryClient.invalidateQueries({ queryKey: hostDevicesQueryKey });
  }

  const attachMutation = useMutation({
    mutationFn: (device: string) => api.attachVMDevice(vm.uuid, { device }),
    onSuccess: (updated, device) => {
      invalidateAfterMutation(updated);
      setSelected("");
      setNotice({ tone: "success", text: i18nT("vms.m-9758f870", { p0: (device) }) });
    },
    onError: (cause) => {
      setNotice({ tone: "error", text: cause instanceof ApiError ? cause.message : i18nT("vms.m-0e0a3dc2") });
    },
  });

  const detachMutation = useMutation({
    mutationFn: (device: string) => api.detachVMDevice(vm.uuid, device),
    onSuccess: (updated, device) => {
      invalidateAfterMutation(updated);
      setDetachTarget(null);
      setNotice({ tone: "success", text: i18nT("vms.m-be1af53f", { p0: (device) }) });
    },
    onError: (cause) => {
      setNotice({ tone: "error", text: cause instanceof ApiError ? cause.message : i18nT("vms.m-9e24c776") });
    },
  });

  return (
    <Card className="mt-4" data-testid="vm-passthrough-card">
      <CardHeader>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <CardTitle className="flex items-center gap-2"><CircuitBoard className="h-4 w-4 text-primary" />{i18nT("vms.m-5b1d573d")}</CardTitle>
            <CardDescription>{i18nT("vms.m-89069ae3")}</CardDescription>
          </div>
          <Badge variant="outline" data-testid="vm-passthrough-total">{i18nT("vms.m-19f890d7", { p0: (attached.length) })}</Badge>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {canMutate ? (
          <form
            className="flex flex-col gap-3 rounded-lg border bg-muted/20 p-4 md:flex-row md:items-end"
            data-testid="vm-passthrough-form"
            onSubmit={(event) => {
              event.preventDefault();
              if (!selected) return;
              setNotice(null);
              attachMutation.mutate(selected);
            }}
          >
            <div className="min-w-0 flex-1 space-y-2">
              <label htmlFor="vm-passthrough-device" className="text-xs font-medium text-muted-foreground">{i18nT("vms.m-ee296896")}</label>
              <select
                id="vm-passthrough-device"
                data-testid="vm-passthrough-select"
                value={selected}
                onChange={(event) => setSelected(event.target.value)}
                disabled={attachMutation.isPending || devicesQuery.isLoading || available.length === 0}
                className="h-9 w-full rounded-md border border-input bg-card px-3 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <option value="">{devicesQuery.isLoading ? i18nT("vms.m-5ce517d0") : available.length ? i18nT("vms.m-11b1ed90") : i18nT("vms.m-00ea5f44")}</option>
                {available.map((device) => <option key={device.name} value={device.name}>{hostDeviceLabel(device)}</option>)}
              </select>
            </div>
            <Button type="submit" size="sm" data-testid="vm-passthrough-attach" disabled={!selected || attachMutation.isPending} title={!selected ? i18nT("vms.m-308599ef") : attachMutation.isPending ? i18nT("vms.m-a3e54e05") : i18nT("vms.m-3d4f868b")}>
              {attachMutation.isPending ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <CircuitBoard className="h-4 w-4" />}
              {attachMutation.isPending ? i18nT("vms.m-2f754382") : i18nT("vms.m-ca54154f")}
            </Button>
            <Button type="button" variant="ghost" size="icon-sm" aria-label={i18nT("vms.m-ce64286b")} title={devicesQuery.isFetching ? i18nT("vms.m-3dca3d49") : i18nT("vms.m-4dd8f123")} data-testid="vm-passthrough-refresh" disabled={devicesQuery.isFetching} onClick={() => void devicesQuery.refetch()}>
              <RefreshCw className={devicesQuery.isFetching ? "h-4 w-4 animate-spin" : "h-4 w-4"} />
            </Button>
          </form>
        ) : (
          <p className="rounded-md border bg-muted/25 px-3 py-2 text-xs text-muted-foreground" data-testid="vm-passthrough-readonly">{disabledReason}</p>
        )}

        {devicesQuery.isError ? (
          <ErrorState message={devicesQuery.error instanceof Error ? devicesQuery.error.message : i18nT("common.m-7e6eb06d")} onRetry={() => void devicesQuery.refetch()} />
        ) : null}

        {notice ? (
          <p className={notice.tone === "success" ? "rounded-md border border-success/30 bg-success/10 px-3 py-2 text-xs text-success" : "rounded-md border border-destructive/30 bg-destructive/5 px-3 py-2 text-xs text-destructive"} role="status" data-testid="vm-passthrough-notice">
            <span className="inline-flex items-center gap-2">{notice.tone === "success" ? <CheckCircle2 className="h-3.5 w-3.5" /> : <AlertTriangle className="h-3.5 w-3.5" />}{notice.text}</span>
          </p>
        ) : null}

        {attached.length ? (
          <div className="rounded-lg border">
            <Table className="min-w-[880px]">
              <TableHeader><TableRow><TableHead>{i18nT("common.m-e4e46c72")}</TableHead><TableHead>{i18nT("common.m-01f2c16c")}</TableHead><TableHead>{i18nT("vms.m-989846d6")}</TableHead><TableHead>{i18nT("common.m-67d2d797")}</TableHead><TableHead>{i18nT("common.m-307ca13f")}</TableHead><TableHead>{i18nT("common.m-f3ea6d34")}</TableHead></TableRow></TableHeader>
              <TableBody>
                {attached.map((device) => (
                  <TableRow key={device.name} data-testid={`vm-passthrough-row-${device.name}`}>
                    <TableCell><Badge variant="outline">{passthroughTypeLabels[device.type] ?? device.type}</Badge></TableCell>
                    <TableCell>
                      <p className="font-medium">{passthroughDeviceName(device)}</p>
                      <p className="font-mono text-[11px] text-muted-foreground">{device.name}</p>
                    </TableCell>
                    <TableCell className="text-xs">
                      <p>{device.vendor || device.vendorId || "-"}</p>
                      <p className="font-mono text-muted-foreground">{[device.vendorId, device.productId].filter(Boolean).join(" / ") || "-"}</p>
                    </TableCell>
                    <TableCell className="font-mono text-xs">{device.address || "-"}</TableCell>
                    <TableCell className="font-mono text-xs">{device.driver || "-"}</TableCell>
                    <TableCell>
                      <Button type="button" variant="ghost" size="icon-sm" data-testid={`vm-passthrough-detach-${device.name}`} aria-label={i18nT("vms.m-12bd4c80", { p0: (device.name) })} disabled={!canMutate || detachMutation.isPending} title={canMutate ? i18nT("vms.m-f6ec143c") : disabledReason} onClick={() => { setNotice(null); setDetachTarget(device); }}>
                        <Unplug className="h-4 w-4" />
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        ) : <p className="text-sm text-muted-foreground" data-testid="vm-passthrough-empty">{i18nT("vms.m-64dbebb8")}</p>}
      </CardContent>

      <AlertDialog open={detachTarget !== null} onOpenChange={(open) => { if (!open) setDetachTarget(null); }}>
        <AlertDialogContent data-testid="vm-passthrough-detach-dialog">
          <AlertDialogHeader>
            <AlertDialogTitle>{i18nT("vms.m-97c0240c")}</AlertDialogTitle>
            <AlertDialogDescription>
              {i18nT("common.m-822bf46b")} <span className="font-medium text-foreground">{vm.name}</span> {i18nT("vms.m-9064c223")} <span className="font-mono text-foreground">{detachTarget?.name}</span>{i18nT("vms.m-5c2238bb")} </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{i18nT("common.m-4d0b4688")}</AlertDialogCancel>
            <Button variant="destructive" data-testid="vm-passthrough-confirm-detach" disabled={detachMutation.isPending} onClick={() => { if (detachTarget) detachMutation.mutate(detachTarget.name); }}>
              {i18nTN("common.m-5f7c1714", { p0: (detachMutation.isPending ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Unplug className="h-4 w-4" />) })} </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Card>
  );
}
