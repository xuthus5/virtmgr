import { useEffect, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { AlertTriangle, CheckCircle2, Disc3, Gauge, HardDrive, LoaderCircle, Maximize2, MoveRight, Plus, Unplug } from "lucide-react";
import { ApiError, api } from "@/api/client";
import type { Disk, Role, VM, VMDiskMigrateInput, VMDiskQoSInput } from "@/api/types";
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
import {
  defaultDiskCapacityGiB,
  validateDiskCapacity,
  vmDiskDetachDisabledReason,
  vmDiskQoSDisabledReason,
  vmDiskResizeDisabledReason,
} from "@/features/vms/vm-disk-resize-model";
import { vmQueryKey } from "@/features/vms/use-vm-query";
import { overviewQueryKey } from "@/features/overview/use-overview-query";
import { formatBytes } from "@/lib/utils";
import { useStoragePoolsQuery, useStorageVolumesQuery } from "@/features/storage/use-storage-query";
import { useTaskQuery } from "@/features/tasks/use-tasks-query";
import { queryKeys } from "@/lib/query-keys";

import { i18nT, i18nTN } from "@/i18n";
import { localizeServerText } from "@/i18n/server-text";
export function VMDisksCard({ vm, role, readOnly }: {
  vm: VM;
  role: Role | undefined;
  readOnly: boolean;
}) {
  const queryClient = useQueryClient();
  const [selected, setSelected] = useState<Disk | null>(null);
  const [capacityGiB, setCapacityGiB] = useState("");
  const [formError, setFormError] = useState("");
  const [notice, setNotice] = useState<{ tone: "success" | "error"; text: string } | null>(null);
  const [attachOpen, setAttachOpen] = useState(false);
  const [pool, setPool] = useState("");
  const [volume, setVolume] = useState("");
  const [bus, setBus] = useState("virtio");
  const [target, setTarget] = useState("");
  const [attachError, setAttachError] = useState("");
  const [isoOpen, setIsoOpen] = useState(false);
  const [isoPool, setIsoPool] = useState("");
  const [isoVolume, setIsoVolume] = useState("");
  const [isoError, setIsoError] = useState("");
  const [detachTarget, setDetachTarget] = useState<string | null>(null);
  const [ejectTarget, setEjectTarget] = useState<Disk | null>(null);
  const [qosDisk, setQosDisk] = useState<Disk | null>(null);
  const [qosTotal, setQosTotal] = useState("");
  const [qosRead, setQosRead] = useState("");
  const [qosWrite, setQosWrite] = useState("");
  const [qosTotalIOPS, setQosTotalIOPS] = useState("");
  const [qosReadIOPS, setQosReadIOPS] = useState("");
  const [qosWriteIOPS, setQosWriteIOPS] = useState("");
  const [qosError, setQosError] = useState("");
  const [migrateDisk, setMigrateDisk] = useState<Disk | null>(null);
  const [migratePool, setMigratePool] = useState("");
  const [migrateName, setMigrateName] = useState("");
  const [migrateFormat, setMigrateFormat] = useState<"qcow2" | "raw">("qcow2");
  const [migrateError, setMigrateError] = useState("");
  const [migrateTaskID, setMigrateTaskID] = useState<string | null>(null);
  const migrateTaskQuery = useTaskQuery(migrateTaskID);
  const poolsQuery = useStoragePoolsQuery(attachOpen);
  const activePools = (poolsQuery.data?.items ?? []).filter((item) => item.state === "active");
  const selectedPool = pool || activePools[0]?.name || "";
  const volumesQuery = useStorageVolumesQuery(selectedPool);
  const eligibleVolumes = (volumesQuery.data?.items ?? []).filter((item) => item.format === "qcow2" || item.format === "raw");
  const selectedVolume = eligibleVolumes.some((item) => item.name === volume) ? volume : eligibleVolumes[0]?.name || "";
  const rootTarget = vm.disks.find((disk) => disk.device === "disk" && !disk.readOnly && disk.source)?.target || "";
  const isoPoolsQuery = useStoragePoolsQuery(isoOpen);
  const isoActivePools = (isoPoolsQuery.data?.items ?? []).filter((item) => item.state === "active");
  const selectedISOPool = isoPool || isoActivePools[0]?.name || "";
  const isoVolumesQuery = useStorageVolumesQuery(selectedISOPool);
  const isoVolumes = (isoVolumesQuery.data?.items ?? []).filter((item) => /\.iso$/i.test(item.name) && item.path?.startsWith("/"));
  const selectedISOVolume = isoVolumes.some((item) => item.name === isoVolume) ? isoVolume : isoVolumes[0]?.name || "";
  const migrationPoolsQuery = useStoragePoolsQuery(Boolean(migrateDisk));
  const migrationPools = (migrationPoolsQuery.data?.items ?? []).filter((item) => item.state === "active");
  const selectedMigratePool = migrationPools.some((item) => item.name === migratePool) ? migratePool : migrationPools[0]?.name || "";
  const isoDisabledReason = readOnly
    ? i18nT("common.m-c3efee76")
    : !role || role === "viewer"
      ? i18nT("vms.m-8707807b")
      : !vm.persistent
        ? i18nT("vms.m-177852af")
        : vm.state !== "shutoff" && vm.state !== "crashed"
          ? i18nT("vms.m-381d3c6d")
          : "";
  const migrateDisabledReason = readOnly
    ? i18nT("common.m-c3efee76")
    : !role || role === "viewer"
      ? i18nT("vms.m-8707807b")
      : !vm.persistent
        ? i18nT("vms.m-f4ff816a")
        : vm.state !== "shutoff" && vm.state !== "crashed"
          ? i18nT("vms.m-e816cdeb")
          : "";

  useEffect(() => {
    const task = migrateTaskQuery.data;
    if (!task || !["succeeded", "failed", "interrupted"].includes(task.status)) return;
    setMigrateTaskID(null);
    if (task.status === "succeeded") {
      setMigrateDisk(null);
      setNotice({ tone: "success", text: i18nT("vms.m-fe992622") });
      void queryClient.invalidateQueries({ queryKey: queryKeys.vm(vm.uuid).root });
      void queryClient.invalidateQueries({ queryKey: queryKeys.vms.root });
      void queryClient.invalidateQueries({ queryKey: overviewQueryKey });
      void queryClient.invalidateQueries({ queryKey: queryKeys.vm(vm.uuid).xmlRoot });
      void queryClient.invalidateQueries({ queryKey: queryKeys.vm(vm.uuid).configVersions });
      void queryClient.invalidateQueries({ queryKey: queryKeys.storage.pools });
    } else {
      setMigrateError(task.error || i18nT("vms.m-b5b8e893"));
    }
  }, [migrateTaskQuery.data, queryClient, vm.uuid]);

  const mutation = useMutation({
    mutationFn: (input: { target: string; capacityBytes: number }) => api.resizeVMDisk(vm.uuid, input.target, { capacityBytes: input.capacityBytes }),
    onSuccess: (updated, input) => {
      queryClient.setQueryData(vmQueryKey(vm.uuid), updated);
      void queryClient.invalidateQueries({ queryKey: queryKeys.vms.root });
      void queryClient.invalidateQueries({ queryKey: overviewQueryKey });
      void queryClient.invalidateQueries({ queryKey: queryKeys.vm(vm.uuid).xmlRoot });
      setSelected(null);
      setFormError("");
      setNotice({ tone: "success", text: i18nT("vms.m-0fd96718", { p0: (input.target), p1: (formatBytes(input.capacityBytes)) }) });
    },
    onError: (error) => {
      setFormError(error instanceof ApiError ? error.message : i18nT("vms.m-86f4116b"));
    },
  });

  const attachMutation = useMutation({
    mutationFn: () => api.attachVMDisk(vm.uuid, { pool: selectedPool, volume: selectedVolume, bus: bus as "virtio" | "sata" | "scsi", ...(target.trim() ? { target: target.trim() } : {}) }),
    onSuccess: (updated) => {
      queryClient.setQueryData(vmQueryKey(vm.uuid), updated);
      void queryClient.invalidateQueries({ queryKey: queryKeys.vms.root });
      void queryClient.invalidateQueries({ queryKey: overviewQueryKey });
      void queryClient.invalidateQueries({ queryKey: queryKeys.vm(vm.uuid).xmlRoot });
      setAttachOpen(false);
      setVolume("");
      setTarget("");
      setAttachError("");
      setNotice({ tone: "success", text: i18nT("vms.m-0ac4e9ec", { p0: (selectedPool), p1: (selectedVolume) }) });
    },
    onError: (cause) => setAttachError(cause instanceof ApiError ? cause.message : i18nT("vms.m-46ae835a")),
  });

  const attachISOMutation = useMutation({
    mutationFn: () => api.attachVMISO(vm.uuid, { pool: selectedISOPool, volume: selectedISOVolume }),
    onSuccess: (updated) => {
      queryClient.setQueryData(vmQueryKey(vm.uuid), updated);
      void queryClient.invalidateQueries({ queryKey: queryKeys.vms.root });
      void queryClient.invalidateQueries({ queryKey: overviewQueryKey });
      void queryClient.invalidateQueries({ queryKey: queryKeys.vm(vm.uuid).xmlRoot });
      setIsoOpen(false);
      setIsoVolume("");
      setIsoError("");
      setNotice({ tone: "success", text: i18nT("vms.m-68704e06", { p0: (selectedISOVolume) }) });
    },
    onError: (cause) => setIsoError(cause instanceof ApiError ? cause.message : i18nT("vms.m-7b951f0f")),
  });

  const detachMutation = useMutation({
    mutationFn: (diskTarget: string) => api.detachVMDisk(vm.uuid, diskTarget),
    onSuccess: (updated, diskTarget) => {
      queryClient.setQueryData(vmQueryKey(vm.uuid), updated);
      void queryClient.invalidateQueries({ queryKey: queryKeys.vms.root });
      void queryClient.invalidateQueries({ queryKey: overviewQueryKey });
      void queryClient.invalidateQueries({ queryKey: queryKeys.vm(vm.uuid).xmlRoot });
      setDetachTarget(null);
      setNotice({ tone: "success", text: i18nT("vms.m-3666e3c3", { p0: (diskTarget) }) });
    },
    onError: (cause) => setNotice({ tone: "error", text: cause instanceof ApiError ? cause.message : i18nT("vms.m-f5f41d92") }),
  });

  const ejectISOMutation = useMutation({
    mutationFn: () => api.ejectVMISO(vm.uuid),
    onSuccess: (updated) => {
      queryClient.setQueryData(vmQueryKey(vm.uuid), updated);
      void queryClient.invalidateQueries({ queryKey: queryKeys.vms.root });
      void queryClient.invalidateQueries({ queryKey: overviewQueryKey });
      void queryClient.invalidateQueries({ queryKey: queryKeys.vm(vm.uuid).xmlRoot });
      void queryClient.invalidateQueries({ queryKey: queryKeys.vm(vm.uuid).configVersions });
      setEjectTarget(null);
      setNotice({ tone: "success", text: i18nT("vms.m-6a786081") });
    },
    onError: (cause) => {
      setEjectTarget(null);
      setNotice({ tone: "error", text: cause instanceof ApiError ? cause.message : i18nT("vms.m-a41e91d8") });
    },
  });

  const qosMutation = useMutation({
    mutationFn: ({ target, input }: { target: string; input: VMDiskQoSInput }) => api.updateVMDiskQoS(vm.uuid, target, input),
    onSuccess: (updated, variables) => {
      queryClient.setQueryData(vmQueryKey(vm.uuid), updated);
      void queryClient.invalidateQueries({ queryKey: queryKeys.vms.root });
      void queryClient.invalidateQueries({ queryKey: queryKeys.vm(vm.uuid).xmlRoot });
      void queryClient.invalidateQueries({ queryKey: queryKeys.vm(vm.uuid).configVersions });
      setQosDisk(null);
      setNotice({ tone: "success", text: i18nT("vms.m-60959add", { p0: (variables.target) }) });
    },
    onError: (cause) => setQosError(cause instanceof ApiError ? cause.message : i18nT("vms.m-1a6b8b65")),
  });

  const migrateMutation = useMutation({
    mutationFn: ({ target, input }: { target: string; input: VMDiskMigrateInput }) => api.migrateVMDisk(vm.uuid, target, input),
    onSuccess: (task) => {
      setMigrateError("");
      setMigrateTaskID(task.id);
    },
    onError: (cause) => setMigrateError(cause instanceof ApiError ? cause.message : i18nT("vms.m-50ef19d6")),
  });

  function openResize(disk: Disk) {
    setSelected(disk);
    setCapacityGiB(String(defaultDiskCapacityGiB(disk)));
    setFormError("");
    setNotice(null);
  }

  function submitResize() {
    if (!selected) return;
    const result = validateDiskCapacity(selected, capacityGiB);
    if (!result.input) {
      setFormError(result.error ?? i18nT("common.m-d9e18710"));
      return;
    }
    setFormError("");
    mutation.mutate({ target: selected.target, capacityBytes: result.input.capacityBytes });
  }

  function openMigrate(disk: Disk) {
    const format: "qcow2" | "raw" = disk.format === "raw" ? "raw" : "qcow2";
    setMigrateDisk(disk);
    setMigrateFormat(format);
    setMigratePool("");
    setMigrateName(`${vm.name}-${disk.target}-migrated.${format}`);
    setMigrateError("");
    setMigrateTaskID(null);
    setNotice(null);
  }

  function submitMigrate() {
    if (!migrateDisk || !selectedMigratePool || !migrateName.trim()) {
      setMigrateError(i18nT("common.m-b7538fda"));
      return;
    }
    if (!migrateName.trim().toLowerCase().endsWith(`.${migrateFormat}`)) {
      setMigrateError(i18nT("vms.m-fcf8fc7c", { p0: (migrateFormat) }));
      return;
    }
    setMigrateError("");
    migrateMutation.mutate({
      target: migrateDisk.target,
      input: { targetPool: selectedMigratePool, targetName: migrateName.trim(), targetFormat: migrateFormat },
    });
  }

  function openQoS(disk: Disk) {
    setQosDisk(disk);
    setQosTotal(qosBytesToMiB(disk.qos?.totalBytesSec));
    setQosRead(qosBytesToMiB(disk.qos?.readBytesSec));
    setQosWrite(qosBytesToMiB(disk.qos?.writeBytesSec));
    setQosTotalIOPS(disk.qos?.totalIops ? String(disk.qos.totalIops) : "");
    setQosReadIOPS(disk.qos?.readIops ? String(disk.qos.readIops) : "");
    setQosWriteIOPS(disk.qos?.writeIops ? String(disk.qos.writeIops) : "");
    setQosError("");
    setNotice(null);
  }

  function submitQoS() {
    if (!qosDisk) return;
    const total = parseQoSMiB(qosTotal);
    const read = parseQoSMiB(qosRead);
    const write = parseQoSMiB(qosWrite);
    const totalIops = parseQoSIops(qosTotalIOPS);
    const readIops = parseQoSIops(qosReadIOPS);
    const writeIops = parseQoSIops(qosWriteIOPS);
    if ([total, read, write, totalIops, readIops, writeIops].some((value) => value === null)) {
      setQosError(i18nT("vms.m-f80e809d"));
      return;
    }
    setQosError("");
    qosMutation.mutate({ target: qosDisk.target, input: { totalBytesSec: total ?? 0, readBytesSec: read ?? 0, writeBytesSec: write ?? 0, totalIops: totalIops ?? 0, readIops: readIops ?? 0, writeIops: writeIops ?? 0 } });
  }

  return (
    <Card className="mt-4" data-testid="vm-disks-card">
      <CardHeader>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <CardTitle className="flex items-center gap-2"><HardDrive className="h-4 w-4 text-primary" />{i18nT("vms.m-e3b854f6")}</CardTitle>
            <CardDescription>{i18nT("vms.m-ca26c467")}</CardDescription>
          </div>
          <div className="flex items-center gap-2">
            <Badge variant="outline">{i18nT("vms.m-804811cc")}</Badge>
            <Button size="sm" variant="outline" data-testid="vm-iso-attach-open" disabled={Boolean(isoDisabledReason) || attachISOMutation.isPending} title={isoDisabledReason || i18nT("vms.m-249dcf7e")} onClick={() => { setIsoError(""); setNotice(null); setIsoOpen(true); }}>
              <Disc3 className="h-4 w-4" />{i18nT("vms.m-3580d8ac")} </Button>
            <Button size="sm" variant="outline" data-testid="vm-disk-attach-open" disabled={!role || role === "viewer" || readOnly} title={readOnly ? i18nT("common.m-c3efee76") : role === "viewer" ? i18nT("vms.m-80044def") : i18nT("vms.m-15f5cc84")} onClick={() => { setAttachError(""); setNotice(null); setAttachOpen(true); }}>
              <Plus className="h-4 w-4" />{i18nT("vms.m-7489d6cf")} </Button>
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-3 p-0">
        {vm.disks.length ? (
          <Table className="min-w-[1080px]">
            <TableHeader>
              <TableRow>
                <TableHead>{i18nT("common.m-941f0831")}</TableHead>
                <TableHead>{i18nT("common.m-01f2c16c")}</TableHead>
                <TableHead>{i18nT("vms.m-0e473d93")}</TableHead>
                <TableHead>{i18nT("common.m-9d2601c8")}</TableHead>
                <TableHead>{i18nT("common.m-5ca390fc")}</TableHead>
                <TableHead>{i18nT("common.m-e2d4d60f")}</TableHead>
                <TableHead className="min-w-[22rem]">{i18nT("common.m-a3ccf702")}</TableHead>
                <TableHead>{i18nT("vms.m-7f5641f6")}</TableHead>
                <TableHead className="text-right">{i18nT("common.m-f3ea6d34")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {vm.disks.map((disk, index) => {
                const resizeDisabledReason = vmDiskResizeDisabledReason(role, readOnly, vm, disk);
                const qosDisabledReason = vmDiskQoSDisabledReason(role, readOnly, vm, disk);
                const detachDisabledReason = vmDiskDetachDisabledReason(role, readOnly, vm, disk);
                const installerISO = disk.device === "cdrom" && /\.iso$/i.test(disk.source || "") && !/-cidata\.iso$/i.test(disk.source || "");
                const ejectDisabledReason = readOnly
                  ? i18nT("common.m-c3efee76")
                  : !role || role === "viewer"
                    ? i18nT("vms.m-8707807b")
                    : !vm.persistent
                      ? i18nT("vms.m-3b6f1871")
                      : vm.state !== "shutoff" && vm.state !== "crashed"
                        ? i18nT("vms.m-861ac749")
                        : "";
                return (
                  <TableRow key={`${disk.target}-${index}`} data-testid={`vm-disk-row-${disk.target || index}`}>
                    <TableCell className="font-mono text-xs">{disk.target || "-"}</TableCell>
                    <TableCell>{disk.device || "-"}</TableCell>
                    <TableCell className="font-mono text-xs">{disk.bus || "-"}</TableCell>
                    <TableCell>{disk.format || "-"}</TableCell>
                    <TableCell className="whitespace-nowrap font-medium tabular-nums" data-testid={`vm-disk-capacity-${disk.target || index}`}>
                      {disk.capacityBytes > 0 ? formatBytes(disk.capacityBytes) : "-"}
                    </TableCell>
                    <TableCell className="whitespace-nowrap text-muted-foreground tabular-nums">
                      {disk.allocationBytes > 0 ? formatBytes(disk.allocationBytes) : "-"}
                    </TableCell>
                    <TableCell>
                      <span
                        data-testid="vm-disk-source"
                        title={disk.source || "-"}
                        className="block w-[20rem] max-w-[28rem] truncate whitespace-nowrap font-mono text-xs text-muted-foreground"
                      >
                        {disk.source || "-"}
                      </span>
                    </TableCell>
                    <TableCell><Badge variant={disk.readOnly ? "secondary" : "outline"}>{disk.readOnly ? i18nT("common.m-ffc1d065") : i18nT("vms.m-9400a0af")}</Badge></TableCell>
                    <TableCell className="text-right">
                      {installerISO ? (
                        <Button
                          variant="outline"
                          size="sm"
                          data-testid={`vm-iso-eject-${disk.target || index}`}
                          disabled={Boolean(ejectDisabledReason) || ejectISOMutation.isPending}
                          title={ejectDisabledReason || i18nT("vms.m-e50aa82b")}
                          onClick={() => { setNotice(null); setEjectTarget(disk); }}
                        >
                          {i18nTN("vms.m-31168f4f", { p0: (ejectISOMutation.isPending ? <LoaderCircle className="h-3.5 w-3.5 animate-spin" /> : <Disc3 className="h-3.5 w-3.5" />) })} </Button>
                      ) : disk.device === "disk" ? (
                        <div className="flex justify-end gap-1">
                          <Button
                            variant="outline"
                            size="sm"
                            data-testid={`vm-disk-migrate-${disk.target}`}
                            disabled={Boolean(migrateDisabledReason) || migrateMutation.isPending}
                            title={migrateDisabledReason || i18nT("vms.m-abc0b047", { p0: (disk.target) })}
                            onClick={() => openMigrate(disk)}
                          >
                            <MoveRight className="h-3.5 w-3.5" />{i18nT("vms.m-bdf1cab1")} </Button>
                          <Button
                            variant="outline"
                            size="sm"
                            data-testid={`vm-disk-resize-${disk.target}`}
                            disabled={Boolean(resizeDisabledReason) || mutation.isPending}
                            title={resizeDisabledReason || i18nT("vms.m-e57be9f8", { p0: (disk.target) })}
                            onClick={() => openResize(disk)}
                          >
                            <Maximize2 className="h-3.5 w-3.5" />{i18nT("vms.m-9978b543")} </Button>
                          <Button
                            variant={disk.qos ? "outline" : "ghost"}
                            size="sm"
                            data-testid={`vm-disk-qos-${disk.target}`}
                            disabled={Boolean(qosDisabledReason) || qosMutation.isPending}
                            title={qosDisabledReason || i18nT("vms.m-9ad82f0c", { p0: (disk.target) })}
                            onClick={() => openQoS(disk)}
                          >
                            <Gauge className="h-3.5 w-3.5" />{i18nT("vms.m-f84dd4ac")} </Button>
                          <Button
                            variant="ghost"
                            size="icon-sm"
                            data-testid={`vm-disk-detach-${disk.target}`}
                            disabled={Boolean(detachDisabledReason) || detachMutation.isPending || disk.target === rootTarget}
                            title={disk.target === rootTarget ? i18nT("vms.m-7317d8dc") : detachDisabledReason || i18nT("vms.m-3de72179")}
                            aria-label={i18nT("vms.m-3db1cd6a", { p0: (disk.target) })}
                            onClick={() => { setNotice(null); setDetachTarget(disk.target); }}
                          >
                            <Unplug className="h-4 w-4" />
                          </Button>
                        </div>
                      ) : <span className="text-muted-foreground">-</span>}
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        ) : <p className="p-5 text-sm text-muted-foreground">{i18nT("vms.m-34c55d8d")}</p>}

        <div className="mx-4 mb-4 flex items-start gap-2 rounded-md border border-warning/30 bg-warning/10 px-3 py-2 text-xs text-warning" data-testid="vm-disk-resize-hint">
          <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          <p>{i18nT("vms.m-64a84440")}</p>
        </div>

        {notice ? (
          <p
            className={notice.tone === "success" ? "mx-4 mb-4 rounded-md border border-success/30 bg-success/10 px-3 py-2 text-xs text-success" : "mx-4 mb-4 rounded-md border border-destructive/30 bg-destructive/5 px-3 py-2 text-xs text-destructive"}
            role="status"
            data-testid="vm-disk-resize-notice"
          >
            <span className="inline-flex items-center gap-2">
              {notice.tone === "success" ? <CheckCircle2 className="h-3.5 w-3.5" /> : <AlertTriangle className="h-3.5 w-3.5" />}
              {notice.text}
            </span>
          </p>
        ) : null}
      </CardContent>

      <AlertDialog open={selected !== null} onOpenChange={(open) => { if (!open && !mutation.isPending) { setSelected(null); setFormError(""); } }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{i18nT("vms.m-5cc457d0", { p0: (selected?.target) })}</AlertDialogTitle>
            <AlertDialogDescription>
              {i18nT("vms.m-cc6b3f10", { p0: (selected ? formatBytes(selected.capacityBytes) : "-") })} {vm.state === "running" || vm.state === "paused" || vm.state === "blocked" || vm.state === "suspended" ? i18nT("vms.m-166fd97a") : i18nT("vms.m-25088de1")}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <div className="space-y-2">
            <Label htmlFor="vm-disk-resize-capacity">{i18nT("vms.m-965bec6e")}</Label>
            <Input
              id="vm-disk-resize-capacity"
              data-testid="vm-disk-resize-input"
              type="number"
              min={0.001}
              step={0.001}
              value={capacityGiB}
              onChange={(event) => { setCapacityGiB(event.target.value); setFormError(""); }}
              disabled={mutation.isPending}
              autoFocus
            />
            {selected ? <p className="text-xs text-muted-foreground">{i18nT("vms.m-ce35d860", { p0: (formatBytes(selected.capacityBytes)), p1: (formatBytes(selected.allocationBytes)) })}</p> : null}
          </div>
          {formError ? <p className="rounded-md border border-destructive/30 bg-destructive/5 px-3 py-2 text-xs text-destructive" role="alert" data-testid="vm-disk-resize-error">{formError}</p> : null}
          <AlertDialogFooter>
            <AlertDialogCancel disabled={mutation.isPending}>{i18nT("common.m-4d0b4688")}</AlertDialogCancel>
            <Button data-testid="vm-disk-resize-submit" disabled={mutation.isPending || !capacityGiB.trim()} onClick={submitResize}>
              {mutation.isPending ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Maximize2 className="h-4 w-4" />}
              {mutation.isPending ? i18nT("common.m-6add9387") : i18nT("vms.m-a31f9f5a")}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <Modal open={qosDisk !== null} onClose={() => { if (!qosMutation.isPending) setQosDisk(null); }} title={i18nT("vms.m-4e2b7c30", { p0: (qosDisk?.target || "") })} description={i18nT("vms.m-42c9f586")} testId="vm-disk-qos-modal" footer={<><Button variant="ghost" disabled={qosMutation.isPending} onClick={() => setQosDisk(null)}>{i18nT("common.m-4d0b4688")}</Button><Button data-testid="vm-disk-qos-submit" disabled={qosMutation.isPending} onClick={submitQoS}>{qosMutation.isPending ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Gauge className="h-4 w-4" />}{qosMutation.isPending ? i18nT("vms.m-d8d9e214") : i18nT("vms.m-33f8ffea")}</Button></>}>
        <div className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-2"><Label htmlFor="vm-disk-qos-total">{i18nT("vms.m-2f195f21")}</Label><Input id="vm-disk-qos-total" data-testid="vm-disk-qos-total" type="number" min={0} step="any" value={qosTotal} onChange={(event) => setQosTotal(event.target.value)} disabled={qosMutation.isPending} /></div>
            <div className="space-y-2"><Label htmlFor="vm-disk-qos-read">{i18nT("vms.m-84b46323")}</Label><Input id="vm-disk-qos-read" data-testid="vm-disk-qos-read" type="number" min={0} step="any" value={qosRead} onChange={(event) => setQosRead(event.target.value)} disabled={qosMutation.isPending} /></div>
            <div className="space-y-2"><Label htmlFor="vm-disk-qos-write">{i18nT("vms.m-c7e3f755")}</Label><Input id="vm-disk-qos-write" data-testid="vm-disk-qos-write" type="number" min={0} step="any" value={qosWrite} onChange={(event) => setQosWrite(event.target.value)} disabled={qosMutation.isPending} /></div>
            <div className="space-y-2"><Label htmlFor="vm-disk-qos-total-iops">{i18nT("vms.m-62e8f3b6")}</Label><Input id="vm-disk-qos-total-iops" data-testid="vm-disk-qos-total-iops" type="number" min={0} step={1} value={qosTotalIOPS} onChange={(event) => setQosTotalIOPS(event.target.value)} disabled={qosMutation.isPending} /></div>
            <div className="space-y-2"><Label htmlFor="vm-disk-qos-read-iops">{i18nT("vms.m-692d9814")}</Label><Input id="vm-disk-qos-read-iops" data-testid="vm-disk-qos-read-iops" type="number" min={0} step={1} value={qosReadIOPS} onChange={(event) => setQosReadIOPS(event.target.value)} disabled={qosMutation.isPending} /></div>
            <div className="space-y-2"><Label htmlFor="vm-disk-qos-write-iops">{i18nT("vms.m-a6f879da")}</Label><Input id="vm-disk-qos-write-iops" data-testid="vm-disk-qos-write-iops" type="number" min={0} step={1} value={qosWriteIOPS} onChange={(event) => setQosWriteIOPS(event.target.value)} disabled={qosMutation.isPending} /></div>
          </div>
          {qosError ? <p role="alert" className="rounded-md border border-destructive/30 bg-destructive/5 px-3 py-2 text-xs text-destructive">{qosError}</p> : null}
          <p className="text-xs text-muted-foreground">{i18nT("vms.m-65882be7")}</p>
        </div>
      </Modal>

      <Modal
        open={migrateDisk !== null}
        onClose={() => { if (!migrateMutation.isPending && !migrateTaskID) setMigrateDisk(null); }}
        title={i18nT("vms.m-c5edf2cc", { p0: (migrateDisk?.target || "") })}
        description={i18nT("vms.m-7e4fabcb")}
        testId="vm-disk-migrate-modal"
        footer={<>
          <Button variant="ghost" disabled={migrateMutation.isPending || Boolean(migrateTaskID)} onClick={() => setMigrateDisk(null)}>{i18nT("common.m-4d0b4688")}</Button>
          <Button data-testid="vm-disk-migrate-submit" disabled={migrateMutation.isPending || Boolean(migrateTaskID) || !selectedMigratePool || !migrateName.trim()} onClick={submitMigrate}>
            {migrateMutation.isPending || migrateTaskID ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <MoveRight className="h-4 w-4" />}
            {migrateTaskID ? i18nT("vms.m-777b126d") : migrateMutation.isPending ? i18nT("common.m-f9a5e64f") : i18nT("vms.m-10d132b0")}
          </Button>
        </>}
      >
        <div className="space-y-4">
          <div className="rounded-md border bg-muted/20 p-3 text-xs">
            <p className="font-medium text-foreground">{migrateDisk?.source || "-"}</p>
            <p className="mt-1 text-muted-foreground">{i18nT("vms.m-fffde53a")} {migrateDisk?.format || i18nT("common.m-d9c32a4c")} {i18nT("vms.m-d3d3aa9f", { p0: (migrateDisk ? formatBytes(migrateDisk.capacityBytes) : "-") })}</p>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="vm-disk-migrate-pool">{i18nT("common.m-676c5fcf")}</Label>
              <select id="vm-disk-migrate-pool" data-testid="vm-disk-migrate-pool" value={selectedMigratePool} onChange={(event) => setMigratePool(event.target.value)} disabled={Boolean(migrateTaskID)} className="h-9 w-full rounded-md border border-input bg-card px-3 text-sm">
                {migrationPools.map((item) => <option key={item.name} value={item.name}>{i18nT("vms.m-2ea24a32", { p0: (item.name), p1: (formatBytes(item.availableBytes)) })}</option>)}
              </select>
              {!migrationPools.length && !migrationPoolsQuery.isLoading ? <p className="text-xs text-destructive">{i18nT("vms.m-aa1c991d")}</p> : null}
            </div>
            <div className="space-y-2">
              <Label htmlFor="vm-disk-migrate-format">{i18nT("common.m-2b569a9f")}</Label>
              <select id="vm-disk-migrate-format" data-testid="vm-disk-migrate-format" value={migrateFormat} onChange={(event) => { const format = event.target.value as "qcow2" | "raw"; setMigrateFormat(format); setMigrateName((current) => current.replace(/\.(qcow2|raw)$/i, `.${format}`)); }} disabled={Boolean(migrateTaskID)} className="h-9 w-full rounded-md border border-input bg-card px-3 text-sm">
                <option value="qcow2">qcow2</option>
                <option value="raw">raw</option>
              </select>
            </div>
          </div>
          <div className="space-y-2">
            <Label htmlFor="vm-disk-migrate-name">{i18nT("common.m-385fd014")}</Label>
            <Input id="vm-disk-migrate-name" data-testid="vm-disk-migrate-name" value={migrateName} maxLength={127} onChange={(event) => setMigrateName(event.target.value)} disabled={Boolean(migrateTaskID)} />
          </div>
          {migrateTaskQuery.data ? <p role="status" className="rounded-md border border-primary/30 bg-primary/5 px-3 py-2 text-xs text-primary">{localizeServerText(migrateTaskQuery.data.step, i18nT("common.m-539830fd"))} · {migrateTaskQuery.data.progress}%</p> : null}
          {migrateError ? <p role="alert" className="rounded-md border border-destructive/30 bg-destructive/5 px-3 py-2 text-xs text-destructive">{migrateError}</p> : null}
          <p className="text-xs text-muted-foreground">{i18nT("vms.m-edae55f5")}</p>
        </div>
      </Modal>

      <Modal open={attachOpen} onClose={() => { if (!attachMutation.isPending) setAttachOpen(false); }} title={i18nT("vms.m-15f5cc84")} description={i18nT("vms.m-f26e875a")} testId="vm-disk-attach-modal" footer={<><Button variant="ghost" disabled={attachMutation.isPending} onClick={() => setAttachOpen(false)}>{i18nT("common.m-4d0b4688")}</Button><Button data-testid="vm-disk-attach-submit" disabled={attachMutation.isPending || !selectedPool || !selectedVolume} onClick={() => attachMutation.mutate()}>{attachMutation.isPending ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}{attachMutation.isPending ? i18nT("vms.m-516a6806") : i18nT("vms.m-a047ec4a")}</Button></>}>
        <div className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="vm-disk-attach-pool">{i18nT("common.m-6440c615")}</Label>
            <select id="vm-disk-attach-pool" data-testid="vm-disk-attach-pool" value={selectedPool} onChange={(event) => setPool(event.target.value)} className="h-9 w-full rounded-md border border-input bg-card px-3 text-sm">
              {activePools.map((item) => <option key={item.name} value={item.name}>{i18nT("vms.m-2ea24a32", { p0: (item.name), p1: (formatBytes(item.availableBytes)) })}</option>)}
            </select>
            {!activePools.length && !poolsQuery.isLoading ? <p className="text-xs text-destructive">{i18nT("vms.m-aa1c991d")}</p> : null}
          </div>
          <div className="space-y-2">
            <Label htmlFor="vm-disk-attach-volume">{i18nT("common.m-72dfc136")}</Label>
            <select id="vm-disk-attach-volume" data-testid="vm-disk-attach-volume" value={selectedVolume} onChange={(event) => setVolume(event.target.value)} className="h-9 w-full rounded-md border border-input bg-card px-3 text-sm">
              {eligibleVolumes.map((item) => <option key={item.name} value={item.name}>{item.name} · {item.format} · {formatBytes(item.capacityBytes)}</option>)}
            </select>
            {!eligibleVolumes.length && selectedPool && !volumesQuery.isLoading ? <p className="text-xs text-muted-foreground">{i18nT("vms.m-7be77822")}</p> : null}
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-2"><Label htmlFor="vm-disk-attach-bus">{i18nT("vms.m-56faea26")}</Label><select id="vm-disk-attach-bus" data-testid="vm-disk-attach-bus" value={bus} onChange={(event) => setBus(event.target.value)} className="h-9 w-full rounded-md border border-input bg-card px-3 text-sm"><option value="virtio">virtio</option><option value="sata">sata</option><option value="scsi">scsi</option></select></div>
            <div className="space-y-2"><Label htmlFor="vm-disk-attach-target">{i18nT("vms.m-81a09071")}</Label><Input id="vm-disk-attach-target" data-testid="vm-disk-attach-target" value={target} onChange={(event) => setTarget(event.target.value)} placeholder={i18nT("vms.m-3a383ee9")} /></div>
          </div>
          {attachError ? <p role="alert" className="rounded-md border border-destructive/30 bg-destructive/5 px-3 py-2 text-xs text-destructive">{attachError}</p> : null}
        </div>
      </Modal>

      <Modal open={isoOpen} onClose={() => { if (!attachISOMutation.isPending) setIsoOpen(false); }} title={i18nT("vms.m-522f7e09")} description={i18nT("vms.m-679c5ad3")} testId="vm-iso-attach-modal" footer={<><Button variant="ghost" disabled={attachISOMutation.isPending} onClick={() => setIsoOpen(false)}>{i18nT("common.m-4d0b4688")}</Button><Button data-testid="vm-iso-attach-submit" disabled={attachISOMutation.isPending || !selectedISOPool || !selectedISOVolume} onClick={() => attachISOMutation.mutate()}>{attachISOMutation.isPending ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Disc3 className="h-4 w-4" />}{attachISOMutation.isPending ? i18nT("vms.m-a5eee18d") : i18nT("vms.m-4024b978")}</Button></>}>
        <div className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="vm-iso-attach-pool">{i18nT("common.m-6440c615")}</Label>
            <select id="vm-iso-attach-pool" data-testid="vm-iso-attach-pool" value={selectedISOPool} onChange={(event) => { setIsoPool(event.target.value); setIsoVolume(""); }} className="h-9 w-full rounded-md border border-input bg-card px-3 text-sm">
              {isoActivePools.map((item) => <option key={item.name} value={item.name}>{item.name}</option>)}
            </select>
            {!isoActivePools.length && !isoPoolsQuery.isLoading ? <p className="text-xs text-destructive">{i18nT("vms.m-aa1c991d")}</p> : null}
          </div>
          <div className="space-y-2">
            <Label htmlFor="vm-iso-attach-volume">{i18nT("vms.m-dcc8e133")}</Label>
            <select id="vm-iso-attach-volume" data-testid="vm-iso-attach-volume" value={selectedISOVolume} onChange={(event) => setIsoVolume(event.target.value)} className="h-9 w-full rounded-md border border-input bg-card px-3 text-sm">
              {isoVolumes.map((item) => <option key={item.name} value={item.name}>{item.name} · {formatBytes(item.capacityBytes)}</option>)}
            </select>
            {!isoVolumes.length && selectedISOPool && !isoVolumesQuery.isLoading ? <p className="text-xs text-muted-foreground">{i18nT("vms.m-0d3022d7")}</p> : null}
          </div>
          {isoError ? <p role="alert" className="rounded-md border border-destructive/30 bg-destructive/5 px-3 py-2 text-xs text-destructive">{isoError}</p> : null}
        </div>
      </Modal>

      <AlertDialog open={detachTarget !== null} onOpenChange={(open) => { if (!open && !detachMutation.isPending) setDetachTarget(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{i18nT("vms.m-b4d6bad8", { p0: (detachTarget) })}</AlertDialogTitle>
            <AlertDialogDescription>{i18nT("common.m-822bf46b")} <span className="font-medium text-foreground">{vm.name}</span> {i18nT("vms.m-960cada3")}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={detachMutation.isPending}>{i18nT("common.m-4d0b4688")}</AlertDialogCancel>
            <Button variant="destructive" data-testid="vm-disk-detach-submit" disabled={detachMutation.isPending} onClick={() => { if (detachTarget) detachMutation.mutate(detachTarget); }}>
              {i18nTN("common.m-5f7c1714", { p0: (detachMutation.isPending ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Unplug className="h-4 w-4" />) })} </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={ejectTarget !== null} onOpenChange={(open) => { if (!open && !ejectISOMutation.isPending) setEjectTarget(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{i18nT("vms.m-ec9860a9")}</AlertDialogTitle>
            <AlertDialogDescription>{i18nT("common.m-822bf46b")} <span className="font-medium text-foreground">{vm.name}</span> {i18nT("vms.m-4db30880")} <span className="font-mono text-xs">{ejectTarget?.source}</span>{i18nT("vms.m-049033f5")}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={ejectISOMutation.isPending}>{i18nT("common.m-4d0b4688")}</AlertDialogCancel>
            <Button data-testid="vm-iso-eject-submit" disabled={ejectISOMutation.isPending} onClick={() => ejectISOMutation.mutate()}>
              {i18nTN("vms.m-9e0b3c38", { p0: (ejectISOMutation.isPending ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Disc3 className="h-4 w-4" />) })} </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Card>
  );
}

function qosBytesToMiB(value?: number) {
  if (!value) return "";
  return String(Number((value / 1024 / 1024).toFixed(3)));
}

function parseQoSMiB(value: string): number | null {
  const trimmed = value.trim();
  if (!trimmed) return 0;
  const parsed = Number(trimmed);
  if (!Number.isFinite(parsed) || parsed < 0 || !Number.isSafeInteger(Math.round(parsed * 1024 * 1024))) return null;
  return Math.round(parsed * 1024 * 1024);
}

function parseQoSIops(value: string): number | null {
  const trimmed = value.trim();
  if (!trimmed) return 0;
  const parsed = Number(trimmed);
  return Number.isSafeInteger(parsed) && parsed >= 0 ? parsed : null;
}
