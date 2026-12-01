import { useState, type FormEvent } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { AlertTriangle, CheckCircle2, Gauge, LoaderCircle, Network, Pencil, RefreshCw, Unplug } from "lucide-react";
import { ApiError, api } from "@/api/client";
import type { NetworkInterface, VM, VMNetworkQoSInput, VMNICModel } from "@/api/types";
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
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useNetworksQuery } from "@/features/networks/use-networks-query";
import { overviewQueryKey } from "@/features/overview/use-overview-query";
import { vmQueryKey } from "@/features/vms/use-vm-query";
import { queryKeys } from "@/lib/query-keys";

import { i18nT, i18nTN } from "@/i18n";
export function VMNetworkInterfacesCard({ vm, canMutate, disabledReason }: {
  vm: VM;
  canMutate: boolean;
  disabledReason: string;
}) {
  const queryClient = useQueryClient();
  const networksQuery = useNetworksQuery();
  const networks = (networksQuery.data?.items ?? []).filter((network) => network.active);
  const [network, setNetwork] = useState("");
  const [model, setModel] = useState<VMNICModel>("virtio");
  const [detachMAC, setDetachMAC] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ tone: "success" | "error"; text: string } | null>(null);
  const [qosInterface, setQosInterface] = useState<NetworkInterface | null>(null);
  const [qosInbound, setQosInbound] = useState("");
  const [qosInboundPeak, setQosInboundPeak] = useState("");
  const [qosInboundBurst, setQosInboundBurst] = useState("");
  const [qosOutbound, setQosOutbound] = useState("");
  const [qosOutboundPeak, setQosOutboundPeak] = useState("");
  const [qosOutboundBurst, setQosOutboundBurst] = useState("");
  const [qosError, setQosError] = useState("");
  const [modelInterface, setModelInterface] = useState<NetworkInterface | null>(null);
  const [modelEditValue, setModelEditValue] = useState<VMNICModel>("virtio");
  const [modelError, setModelError] = useState("");

  const selectedNetwork = network || networks[0]?.name || "";

  function invalidate(updated: VM) {
    queryClient.setQueryData(vmQueryKey(vm.uuid), updated);
    void queryClient.invalidateQueries({ queryKey: queryKeys.vms.root });
    void queryClient.invalidateQueries({ queryKey: overviewQueryKey });
    void queryClient.invalidateQueries({ queryKey: queryKeys.vm(vm.uuid).xmlRoot });
  }

  const attachMutation = useMutation({
    mutationFn: () => api.attachVMNetwork(vm.uuid, { network: selectedNetwork, model }),
    onSuccess: (updated) => {
      invalidate(updated);
      setNotice({ tone: "success", text: i18nT("vms.m-219540fd", { p0: (selectedNetwork) }) });
    },
    onError: (cause) => setNotice({ tone: "error", text: cause instanceof ApiError ? cause.message : i18nT("vms.m-c463d01b") }),
  });

  const detachMutation = useMutation({
    mutationFn: (mac: string) => api.detachVMNetwork(vm.uuid, mac),
    onSuccess: (updated, mac) => {
      invalidate(updated);
      setDetachMAC(null);
      setNotice({ tone: "success", text: i18nT("vms.m-c102f5ba", { p0: (mac) }) });
    },
    onError: (cause) => setNotice({ tone: "error", text: cause instanceof ApiError ? cause.message : i18nT("vms.m-41d4ef4b") }),
  });

  const qosMutation = useMutation({
    mutationFn: ({ mac, input }: { mac: string; input: VMNetworkQoSInput }) => api.updateVMNetworkQoS(vm.uuid, mac, input),
    onSuccess: (updated, variables) => {
      invalidate(updated);
      void queryClient.invalidateQueries({ queryKey: queryKeys.vm(vm.uuid).configVersions });
      setQosInterface(null);
      setNotice({ tone: "success", text: i18nT("vms.m-56c3da08", { p0: (variables.mac) }) });
    },
    onError: (cause) => setQosError(cause instanceof ApiError ? cause.message : i18nT("vms.m-9a9db9af")),
  });

  const modelMutation = useMutation({
    mutationFn: ({ mac, nextModel }: { mac: string; nextModel: VMNICModel }) => api.updateVMNetworkModel(vm.uuid, mac, { model: nextModel }),
    onSuccess: (updated, variables) => {
      invalidate(updated);
      void queryClient.invalidateQueries({ queryKey: queryKeys.vm(vm.uuid).configVersions });
      setModelInterface(null);
      setNotice({ tone: "success", text: i18nT("vms.m-e6f9c851", { p0: (variables.mac), p1: (variables.nextModel) }) });
    },
    onError: (cause) => setModelError(cause instanceof ApiError ? cause.message : i18nT("vms.m-fbb412fd")),
  });

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedNetwork) return;
    setNotice(null);
    attachMutation.mutate();
  }

  function openQoS(networkInterface: NetworkInterface) {
    setQosInterface(networkInterface);
    setQosInbound(qosBytesToMiB(networkInterface.qos?.inboundAverageBytes));
    setQosInboundPeak(qosBytesToMiB(networkInterface.qos?.inboundPeakBytes));
    setQosInboundBurst(qosBytesToMiB(networkInterface.qos?.inboundBurstBytes));
    setQosOutbound(qosBytesToMiB(networkInterface.qos?.outboundAverageBytes));
    setQosOutboundPeak(qosBytesToMiB(networkInterface.qos?.outboundPeakBytes));
    setQosOutboundBurst(qosBytesToMiB(networkInterface.qos?.outboundBurstBytes));
    setQosError("");
    setNotice(null);
  }

  function submitQoS() {
    if (!qosInterface?.mac) return;
    const inbound = parseQosMiB(qosInbound);
    const inboundPeak = parseQosMiB(qosInboundPeak);
    const inboundBurst = parseQosMiB(qosInboundBurst);
    const outbound = parseQosMiB(qosOutbound);
    const outboundPeak = parseQosMiB(qosOutboundPeak);
    const outboundBurst = parseQosMiB(qosOutboundBurst);
    if ([inbound, inboundPeak, inboundBurst, outbound, outboundPeak, outboundBurst].some((value) => value === null)) {
      setQosError(i18nT("vms.m-72106840"));
      return;
    }
    if (((inboundPeak ?? 0) > 0 || (inboundBurst ?? 0) > 0) && (inbound ?? 0) === 0) {
      setQosError(i18nT("vms.m-971de0fb"));
      return;
    }
    if (((outboundPeak ?? 0) > 0 || (outboundBurst ?? 0) > 0) && (outbound ?? 0) === 0) {
      setQosError(i18nT("vms.m-e3c6c929"));
      return;
    }
    if ((inboundPeak ?? 0) > 0 && (inboundPeak ?? 0) < (inbound ?? 0)) {
      setQosError(i18nT("vms.m-5ff06a2b"));
      return;
    }
    if ((outboundPeak ?? 0) > 0 && (outboundPeak ?? 0) < (outbound ?? 0)) {
      setQosError(i18nT("vms.m-de8229c2"));
      return;
    }
    setQosError("");
    qosMutation.mutate({ mac: qosInterface.mac, input: {
      inboundAverageBytes: inbound ?? 0, inboundPeakBytes: inboundPeak ?? 0, inboundBurstBytes: inboundBurst ?? 0,
      outboundAverageBytes: outbound ?? 0, outboundPeakBytes: outboundPeak ?? 0, outboundBurstBytes: outboundBurst ?? 0,
    } });
  }

  function openModel(networkInterface: NetworkInterface) {
    setModelInterface(networkInterface);
    setModelEditValue((networkInterface.model as VMNICModel | undefined) ?? "virtio");
    setModelError("");
    setNotice(null);
  }

  function submitModel() {
    if (!modelInterface?.mac) return;
    setModelError("");
    modelMutation.mutate({ mac: modelInterface.mac, nextModel: modelEditValue });
  }

  const modelEditAllowed = vm.persistent && (vm.state === "shutoff" || vm.state === "crashed");

  return (
    <Card className="mt-4" data-testid="vm-network-interfaces-card">
      <CardHeader>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <CardTitle className="flex items-center gap-2"><Network className="h-4 w-4 text-primary" />{i18nT("common.m-481ce9b7")}</CardTitle>
            <CardDescription>{i18nT("vms.m-ebd9c619")}</CardDescription>
          </div>
          <Badge variant="outline">{i18nT("vms.m-28635ad9", { p0: (vm.interfaces.length) })}</Badge>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {canMutate ? (
          <form className="flex flex-col gap-3 rounded-lg border bg-muted/20 p-4 md:flex-row md:items-end" onSubmit={submit} data-testid="vm-network-attach-form">
            <div className="min-w-0 flex-1 space-y-2">
              <label htmlFor="vm-network-attach-network" className="text-sm font-medium">{i18nT("common.m-e462953b")}</label>
              <select id="vm-network-attach-network" data-testid="vm-network-attach-network" value={selectedNetwork} onChange={(event) => setNetwork(event.target.value)} className="h-9 w-full rounded-md border border-input bg-card px-3 text-sm">
                {networks.map((item) => <option key={item.name} value={item.name}>{item.name} · {item.forwardMode || "isolated"}</option>)}
              </select>
            </div>
            <div className="space-y-2">
              <label htmlFor="vm-network-attach-model" className="text-sm font-medium">{i18nT("vms.m-c4ef334e")}</label>
              <select id="vm-network-attach-model" data-testid="vm-network-attach-model" value={model} onChange={(event) => setModel(event.target.value as VMNICModel)} className="h-9 w-full rounded-md border border-input bg-card px-3 text-sm">
                <option value="virtio">virtio</option>
                <option value="e1000">e1000</option>
              </select>
            </div>
            <Button type="submit" size="sm" data-testid="vm-network-attach-submit" disabled={attachMutation.isPending || !selectedNetwork}>
              {attachMutation.isPending ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Network className="h-4 w-4" />}
              {attachMutation.isPending ? i18nT("vms.m-516a6806") : i18nT("vms.m-8e33f1aa")}
            </Button>
            <Button type="button" variant="ghost" size="icon-sm" aria-label={i18nT("vms.m-597ddeaf")} title={i18nT("vms.m-597ddeaf")} disabled={networksQuery.isFetching} onClick={() => void networksQuery.refetch()}>
              <RefreshCw className={networksQuery.isFetching ? "h-4 w-4 animate-spin" : "h-4 w-4"} />
            </Button>
          </form>
        ) : <p className="rounded-md border bg-muted/25 px-3 py-2 text-xs text-muted-foreground">{disabledReason}</p>}

        {notice ? (
          <p role="status" className={notice.tone === "success" ? "flex items-center gap-2 rounded-md border border-success/30 bg-success/10 px-3 py-2 text-xs text-success" : "flex items-center gap-2 rounded-md border border-destructive/30 bg-destructive/5 px-3 py-2 text-xs text-destructive"}>
            {notice.tone === "success" ? <CheckCircle2 className="h-3.5 w-3.5" /> : <AlertTriangle className="h-3.5 w-3.5" />}{notice.text}
          </p>
        ) : null}

        {vm.interfaces.length ? (
          <Table className="min-w-[760px]">
            <TableHeader><TableRow><TableHead>{i18nT("common.m-e4e46c72")}</TableHead><TableHead>{i18nT("common.m-c63f79e6")}</TableHead><TableHead>MAC</TableHead><TableHead>{i18nT("vms.m-98fd0cbd")}</TableHead><TableHead>{i18nT("vms.m-b840c58a")}</TableHead><TableHead className="text-right">{i18nT("common.m-f3ea6d34")}</TableHead></TableRow></TableHeader>
            <TableBody>{vm.interfaces.map((item, index) => (
              <TableRow key={`${item.mac || "nic"}-${index}`} data-testid={`vm-network-row-${item.mac || index}`}>
                <TableCell>{item.type || "-"}</TableCell>
                <TableCell className="font-mono text-xs">{item.source || "-"}</TableCell>
                <TableCell className="font-mono text-xs">{item.mac || "-"}</TableCell>
                <TableCell>{item.model || "-"}</TableCell>
                <TableCell className="font-mono text-xs text-muted-foreground">{item.address || "-"}</TableCell>
                <TableCell className="text-right">
                  <div className="flex justify-end gap-1">
                    <Button type="button" variant={item.qos ? "outline" : "ghost"} size="sm" aria-label={i18nT("vms.m-b09e4102", { p0: (item.mac || index) })} data-testid={`vm-network-qos-${item.mac || index}`} disabled={!canMutate || !item.mac || qosMutation.isPending} title={!item.mac ? i18nT("vms.m-9e66e1e0") : disabledReason || i18nT("vms.m-fee501e7")} onClick={() => openQoS(item)}>
                      <Gauge className="h-3.5 w-3.5" />{i18nT("vms.m-ae436c28")} </Button>
                    <Button type="button" variant="ghost" size="icon-sm" aria-label={i18nT("vms.m-7994f79e", { p0: (item.mac || index) })} data-testid={`vm-network-model-${item.mac || index}`} disabled={!canMutate || !modelEditAllowed || !item.mac || modelMutation.isPending} title={!modelEditAllowed ? i18nT("vms.m-ced69489") : !item.mac ? i18nT("vms.m-9e66e1e0") : disabledReason || i18nT("vms.m-0034d34c")} onClick={() => openModel(item)}>
                      <Pencil className="h-4 w-4" />
                    </Button>
                    <Button type="button" variant="ghost" size="icon-sm" aria-label={i18nT("vms.m-d17c76c8", { p0: (item.mac || index) })} data-testid={`vm-network-detach-${item.mac || index}`} disabled={!canMutate || !item.mac || vm.interfaces.length <= 1 || detachMutation.isPending} title={vm.interfaces.length <= 1 ? i18nT("vms.m-41427d27") : !item.mac ? i18nT("vms.m-9e66e1e0") : disabledReason || i18nT("vms.m-54d94e6a")} onClick={() => setDetachMAC(item.mac || null)}>
                      <Unplug className="h-4 w-4" />
                    </Button>
                  </div>
                </TableCell>
              </TableRow>
            ))}</TableBody>
          </Table>
        ) : <p className="text-sm text-muted-foreground">{i18nT("vms.m-c07c266d")}</p>}
      </CardContent>

      <AlertDialog open={detachMAC !== null} onOpenChange={(open) => { if (!open) setDetachMAC(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{i18nT("vms.m-3c3abd40")}</AlertDialogTitle>
            <AlertDialogDescription>{i18nT("common.m-822bf46b")} <span className="font-medium text-foreground">{vm.name}</span> {i18nT("vms.m-ed8bfbc9")} <span className="font-mono text-foreground">{detachMAC}</span> {i18nT("vms.m-9b4a499c")}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{i18nT("common.m-4d0b4688")}</AlertDialogCancel>
            <Button variant="destructive" disabled={detachMutation.isPending} onClick={() => { if (detachMAC) detachMutation.mutate(detachMAC); }}>
              {i18nTN("common.m-5f7c1714", { p0: (detachMutation.isPending ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Unplug className="h-4 w-4" />) })} </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <Modal open={qosInterface !== null} onClose={() => { if (!qosMutation.isPending) setQosInterface(null); }} title={i18nT("vms.m-de2d31b0", { p0: (qosInterface?.mac || "") })} description={i18nT("vms.m-881941d5")} testId="vm-network-qos-modal" footer={<><Button variant="ghost" disabled={qosMutation.isPending} onClick={() => setQosInterface(null)}>{i18nT("common.m-4d0b4688")}</Button><Button data-testid="vm-network-qos-submit" disabled={qosMutation.isPending} onClick={submitQoS}>{qosMutation.isPending ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Gauge className="h-4 w-4" />}{qosMutation.isPending ? i18nT("vms.m-d8d9e214") : i18nT("vms.m-33f8ffea")}</Button></>}>
        <div className="space-y-4">
          <section className="space-y-3"><p className="text-sm font-medium">{i18nT("vms.m-1057bbf4")}</p><div className="grid gap-3 sm:grid-cols-3">
            <div className="space-y-2"><Label htmlFor="vm-network-qos-in">{i18nT("vms.m-8f91c19c")}</Label><Input id="vm-network-qos-in" data-testid="vm-network-qos-in" type="number" min={0} step="any" value={qosInbound} onChange={(event) => setQosInbound(event.target.value)} disabled={qosMutation.isPending} /></div>
            <div className="space-y-2"><Label htmlFor="vm-network-qos-in-peak">{i18nT("vms.m-abbf19ff")}</Label><Input id="vm-network-qos-in-peak" data-testid="vm-network-qos-in-peak" type="number" min={0} step="any" value={qosInboundPeak} onChange={(event) => setQosInboundPeak(event.target.value)} disabled={qosMutation.isPending} /></div>
            <div className="space-y-2"><Label htmlFor="vm-network-qos-in-burst">{i18nT("vms.m-877b2222")}</Label><Input id="vm-network-qos-in-burst" data-testid="vm-network-qos-in-burst" type="number" min={0} step="any" value={qosInboundBurst} onChange={(event) => setQosInboundBurst(event.target.value)} disabled={qosMutation.isPending} /></div>
          </div></section>
          <section className="space-y-3 border-t pt-4"><p className="text-sm font-medium">{i18nT("vms.m-c9b439d7")}</p><div className="grid gap-3 sm:grid-cols-3">
            <div className="space-y-2"><Label htmlFor="vm-network-qos-out">{i18nT("vms.m-8f91c19c")}</Label><Input id="vm-network-qos-out" data-testid="vm-network-qos-out" type="number" min={0} step="any" value={qosOutbound} onChange={(event) => setQosOutbound(event.target.value)} disabled={qosMutation.isPending} /></div>
            <div className="space-y-2"><Label htmlFor="vm-network-qos-out-peak">{i18nT("vms.m-abbf19ff")}</Label><Input id="vm-network-qos-out-peak" data-testid="vm-network-qos-out-peak" type="number" min={0} step="any" value={qosOutboundPeak} onChange={(event) => setQosOutboundPeak(event.target.value)} disabled={qosMutation.isPending} /></div>
            <div className="space-y-2"><Label htmlFor="vm-network-qos-out-burst">{i18nT("vms.m-877b2222")}</Label><Input id="vm-network-qos-out-burst" data-testid="vm-network-qos-out-burst" type="number" min={0} step="any" value={qosOutboundBurst} onChange={(event) => setQosOutboundBurst(event.target.value)} disabled={qosMutation.isPending} /></div>
          </div></section>
          {qosError ? <p role="alert" className="rounded-md border border-destructive/30 bg-destructive/5 px-3 py-2 text-xs text-destructive">{qosError}</p> : null}
        </div>
      </Modal>

      <Modal open={modelInterface !== null} onClose={() => { if (!modelMutation.isPending) setModelInterface(null); }} title={i18nT("vms.m-094ec226", { p0: (modelInterface?.mac || "") })} description={i18nT("vms.m-c51e6992")} testId="vm-network-model-modal" footer={<><Button variant="ghost" disabled={modelMutation.isPending} onClick={() => setModelInterface(null)}>{i18nT("common.m-4d0b4688")}</Button><Button data-testid="vm-network-model-submit" disabled={modelMutation.isPending || !modelInterface?.mac} onClick={submitModel}>{modelMutation.isPending ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Pencil className="h-4 w-4" />}{modelMutation.isPending ? i18nT("vms.m-d8d9e214") : i18nT("vms.m-5696677c")}</Button></>}>
        <div className="space-y-4">
          <div className="rounded-md border bg-muted/20 px-3 py-2 text-sm"><span className="text-muted-foreground">{i18nT("vms.m-2e01e4a4")}</span><span className="font-mono">{modelInterface?.model || "virtio"}</span></div>
          <div className="space-y-2">
            <Label htmlFor="vm-network-model-value">{i18nT("vms.m-c2c84d1f")}</Label>
            <select id="vm-network-model-value" data-testid="vm-network-model-value" value={modelEditValue} onChange={(event) => setModelEditValue(event.target.value as VMNICModel)} disabled={modelMutation.isPending} className="h-9 w-full rounded-md border border-input bg-card px-3 text-sm">
              <option value="virtio">{i18nT("vms.m-9c2d8b4a")}</option>
              <option value="e1000">{i18nT("vms.m-5b9845b5")}</option>
            </select>
          </div>
          {modelError ? <p role="alert" className="rounded-md border border-destructive/30 bg-destructive/5 px-3 py-2 text-xs text-destructive">{modelError}</p> : null}
        </div>
      </Modal>
    </Card>
  );
}

function qosBytesToMiB(value?: number) {
  if (!value) return "";
  return String(Number((value / 1024 / 1024).toFixed(3)));
}

function parseQosMiB(value: string): number | null {
  const trimmed = value.trim();
  if (!trimmed) return 0;
  const parsed = Number(trimmed);
  if (!Number.isFinite(parsed) || parsed < 0 || !Number.isSafeInteger(Math.round(parsed * 1024 * 1024))) return null;
  return Math.round(parsed * 1024 * 1024);
}
