import { useEffect, useMemo, useState, type FormEvent } from "react";
import { Link } from "@tanstack/react-router";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { AlertTriangle, ArrowLeft, CheckCircle2, HardDrive, LoaderCircle, Server, Upload } from "lucide-react";
import { ApiError, api } from "@/api/client";
import type { Task, VMDiskBus, VMFirmware, VMNICModel, StorageVolume } from "@/api/types";
import { PageHeader } from "@/components/layout/page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useSessionQuery } from "@/features/auth/use-session";
import { useHostQuery } from "@/features/host/use-host-query";
import { useNetworksQuery } from "@/features/networks/use-networks-query";
import { useStoragePoolsQuery, useStorageVolumesQuery } from "@/features/storage/use-storage-query";
import { buildVMImportInput, importDiskCapacityError, importFilenameError, importVolumeFormat, isSupportedImportVolume, vmImportTargetDiskName, type VMImportFormValues } from "@/features/vms/vm-import-model";
import { buildVMHardware, emptyHardwareForm, hardwareSummary, type HardwareFormState } from "@/features/vms/vm-hardware-model";
import { emptyQuotaForm, quotaHasValues, quotaSummary, validateVMQuota, type QuotaFormState } from "@/features/vms/vm-quota-model";
import { queryKeys } from "@/lib/query-keys";
import { formatBytes } from "@/lib/utils";

import { i18nT } from "@/i18n";
import { localizeServerText } from "@/i18n/server-text";
const initialForm: VMImportFormValues = {
  name: "",
  architecture: "",
  machine: "",
  sourcePool: "",
  sourceVolume: "",
  targetPool: "",
  vcpus: "2",
  memoryMiB: "2048",
  diskCapacityGiB: "20",
  diskBus: "virtio",
  network: "",
  nicModel: "virtio",
  firmware: "bios",
  secureBoot: false,
  tpm: false,
  guestAgent: true,
  autostart: false,
  start: false,
};

export function VMImportPage() {
  const session = useSessionQuery();
  const poolsQuery = useStoragePoolsQuery();
  const networksQuery = useNetworksQuery();
  const queryClient = useQueryClient();
  const hostQuery = useHostQuery();
  const [form, setForm] = useState<VMImportFormValues>(initialForm);
  const [sourceMode, setSourceMode] = useState<"existing" | "upload">("existing");
  const [uploadFile, setUploadFile] = useState<File | null>(null);
  const [uploadError, setUploadError] = useState("");
  const [quotaForm, setQuotaForm] = useState<QuotaFormState>(emptyQuotaForm);
  const [hardwareForm, setHardwareForm] = useState<HardwareFormState>(emptyHardwareForm);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [task, setTask] = useState<Task | null>(null);
  const activePools = useMemo(() => (poolsQuery.data?.items ?? []).filter((pool) => pool.state === "active"), [poolsQuery.data]);
  const activeNetworks = useMemo(() => (networksQuery.data?.items ?? []).filter((network) => network.active), [networksQuery.data]);
  const sourceVolumesQuery = useStorageVolumesQuery(form.sourcePool);
  const sourceVolumes = useMemo(() => (sourceVolumesQuery.data?.items ?? []).filter(isSupportedImportVolume), [sourceVolumesQuery.data]);
  const selectedVolume = sourceVolumes.find((volume) => volume.name === form.sourceVolume);
  const selectedFormat = selectedVolume ? importVolumeFormat(selectedVolume) : null;
  const selectedISO = selectedFormat === "iso";
  const readOnly = Boolean(session.data?.readOnly);
  const canImport = Boolean(session.data) && !readOnly && session.data?.user.role !== "viewer";
  const disabledReason = readOnly ? i18nT("common.m-c3efee76") : i18nT("vms.m-471bd1db");
  const host = hostQuery.data?.host;
  const architectureOptions = host?.architectures?.length ? host.architectures : host?.architecture ? [host.architecture] : [];
  const machineOptions = host?.machineTypes ?? [];

  useEffect(() => {
    if (!host?.architecture) return;
    setForm((current) => current.architecture ? current : { ...current, architecture: host.architecture });
  }, [host?.architecture]);

  useEffect(() => {
    if (!activePools.length) return;
    const preferred = activePools.find((pool) => pool.name === "default") ?? activePools[0];
    setForm((current) => {
      const sourcePool = activePools.some((pool) => pool.name === current.sourcePool) ? current.sourcePool : preferred.name;
      const targetPool = activePools.some((pool) => pool.name === current.targetPool) ? current.targetPool : sourcePool;
      if (sourcePool === current.sourcePool && targetPool === current.targetPool) return current;
      return { ...current, sourcePool, targetPool };
    });
  }, [activePools]);

  useEffect(() => {
    if (!activeNetworks.length) return;
    setForm((current) => {
      if (activeNetworks.some((network) => network.name === current.network)) return current;
      const preferred = activeNetworks.find((network) => network.name === "default") ?? activeNetworks[0];
      return { ...current, network: preferred.name };
    });
  }, [activeNetworks]);

  const uploadMutation = useMutation({
    mutationFn: async () => {
      if (!uploadFile) throw new Error(i18nT("vms.m-800efe96"));
      const fileError = importFilenameError(uploadFile.name);
      if (fileError) throw new Error(fileError);
      return api.uploadStorageVolume(form.targetPool, uploadFile);
    },
    onSuccess: (volume) => {
      setUploadError("");
      setNotice(i18nT("vms.m-69917393", { p0: (volume.name) }));
      setForm((current) => ({ ...current, sourcePool: current.targetPool, sourceVolume: volume.name }));
      setSourceMode("existing");
      setUploadFile(null);
      void queryClient.invalidateQueries({ queryKey: queryKeys.storage.volumes(form.targetPool) });
    },
    onError: (cause) => {
      setNotice("");
      setUploadError(cause instanceof ApiError ? cause.message : cause instanceof Error ? cause.message : i18nT("vms.m-7485f013"));
    },
  });

  const importMutation = useMutation({
    mutationFn: api.importVM,
    onSuccess: (result) => {
      setError("");
      setTask(result);
      void queryClient.invalidateQueries({ queryKey: queryKeys.tasks.root });
      void queryClient.invalidateQueries({ queryKey: queryKeys.vms.root });
    },
    onError: (cause) => {
      setTask(null);
      setError(cause instanceof ApiError ? cause.message : i18nT("vms.m-648de703"));
    },
  });

  function update<K extends keyof VMImportFormValues>(key: K, value: VMImportFormValues[K]) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setTask(null);
    if (!canImport) {
      setError(disabledReason);
      return;
    }
    if (!selectedVolume || !selectedFormat) {
      setError(i18nT("vms.m-a26219aa"));
      return;
    }
    if (selectedISO) {
      const capacityError = importDiskCapacityError(form.diskCapacityGiB);
      if (capacityError) {
        setError(capacityError);
        return;
      }
    }
    const quota = quotaHasValues(quotaForm) ? validateVMQuota(quotaForm, Number(form.memoryMiB)) : { input: undefined };
    if (quota.error) {
      setError(quota.error);
      return;
    }
    const hardware = buildVMHardware(hardwareForm);
    importMutation.mutate({
      ...buildVMImportInput(form),
      ...(quota.input ? { resourceQuota: quota.input } : {}),
      rng: hardware.rng,
      ...(hardware.watchdog ? { watchdog: hardware.watchdog } : {}),
    });
  }

  return (
    <div className="min-w-0" data-testid="vm-import-page">
      <PageHeader
        title={i18nT("common.m-4db5eeac")}
        breadcrumb={i18nT("vms.m-848fe852")}
        description={i18nT("vms.m-eb70309e")}
        actions={<Button asChild variant="outline"><Link to="/vms"><ArrowLeft className="h-4 w-4" />{i18nT("vms.m-adfdf5f5")}</Link></Button>}
      />

      {!canImport ? (
        <div className="mb-4 flex items-start gap-3 rounded-lg border border-warning/35 bg-warning/10 px-4 py-3 text-sm text-warning" role="status" data-testid="vm-import-disabled">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <p>{i18nT("vms.m-401f1621", { p0: (disabledReason) })}</p>
        </div>
      ) : null}

      <form onSubmit={submit} className="grid gap-4 xl:grid-cols-[1.15fr_0.85fr]">
        <div className="min-w-0 space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2"><HardDrive className="h-4 w-4 text-primary" />{i18nT("vms.m-9c8e0494")}</CardTitle>
              <CardDescription>{i18nT("vms.m-dd924b87")}</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-2 sm:grid-cols-2" role="radiogroup" aria-label={i18nT("vms.m-0eac17d6")}>
                <label className={`flex cursor-pointer items-start gap-3 rounded-lg border p-3 text-sm ${sourceMode === "existing" ? "border-primary bg-primary/5" : ""}`}>
                  <input type="radio" name="vm-import-mode" value="existing" checked={sourceMode === "existing"} onChange={() => setSourceMode("existing")} disabled={!canImport} className="mt-0.5 h-4 w-4" />
                  <span><span className="block font-medium">{i18nT("vms.m-ea1b3a9c")}</span><span className="mt-0.5 block text-xs text-muted-foreground">{i18nT("vms.m-f1916eaf")}</span></span>
                </label>
                <label className={`flex cursor-pointer items-start gap-3 rounded-lg border p-3 text-sm ${sourceMode === "upload" ? "border-primary bg-primary/5" : ""}`}>
                  <input type="radio" name="vm-import-mode" value="upload" data-testid="vm-import-source-upload" checked={sourceMode === "upload"} onChange={() => setSourceMode("upload")} disabled={!canImport} className="mt-0.5 h-4 w-4" />
                  <span><span className="block font-medium">{i18nT("vms.m-3db7ff7c")}</span><span className="mt-0.5 block text-xs text-muted-foreground">{i18nT("vms.m-481a5ffa")}</span></span>
                </label>
              </div>

              {sourceMode === "existing" ? (
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="min-w-0 space-y-2">
                    <Label htmlFor="vm-import-source-pool">{i18nT("vms.m-6dc0dc78")}</Label>
                    <select id="vm-import-source-pool" value={form.sourcePool} onChange={(event) => setForm((current) => ({ ...current, sourcePool: event.target.value, sourceVolume: "" }))} disabled={!canImport || !activePools.length} className="h-9 w-full rounded-md border border-input bg-card px-3 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50">
                      {!activePools.length ? <option value="">{i18nT("common.m-8d3c11cd")}</option> : null}
                      {activePools.map((pool) => <option key={pool.name} value={pool.name}>{i18nT("vms.m-2ea24a32", { p0: (pool.name), p1: (formatBytes(pool.availableBytes)) })}</option>)}
                    </select>
                  </div>
                  <div className="min-w-0 space-y-2">
                    <Label htmlFor="vm-import-source-volume">{i18nT("vms.m-eaa83778")}</Label>
                    <select id="vm-import-source-volume" value={form.sourceVolume} onChange={(event) => update("sourceVolume", event.target.value)} disabled={!canImport || !form.sourcePool || sourceVolumesQuery.isLoading} className="h-9 w-full rounded-md border border-input bg-card px-3 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50">
                      <option value="">{sourceVolumesQuery.isLoading ? i18nT("common.m-5dbf2308") : sourceVolumes.length ? i18nT("vms.m-2668f376") : i18nT("vms.m-44600db7")}</option>
                      {sourceVolumes.map((volume: StorageVolume) => <option key={volume.name} value={volume.name}>{volume.name} · {volume.format} · {formatBytes(volume.capacityBytes)}</option>)}
                    </select>
                    {sourceVolumesQuery.isError ? <p className="text-xs text-destructive">{i18nT("vms.m-cf28df8b")}</p> : null}
                  </div>
                </div>
              ) : (
                <div className="space-y-3 rounded-lg border bg-muted/20 p-4">
                  <div className="space-y-2">
                    <Label htmlFor="vm-import-file">{i18nT("vms.m-0c4d9ed3")}</Label>
                    <Input id="vm-import-file" type="file" accept=".qcow2,.raw,.iso" disabled={!canImport || uploadMutation.isPending} onChange={(event) => { setUploadFile(event.target.files?.[0] ?? null); setUploadError(event.target.files?.[0] ? importFilenameError(event.target.files[0].name) : ""); setNotice(""); }} />
                    <p className="text-xs text-muted-foreground">{i18nT("vms.m-2c6496bc")}</p>
                  </div>
                  {uploadFile ? <p className="break-all text-xs text-muted-foreground">{uploadFile.name} · {formatBytes(uploadFile.size)}</p> : null}
                  {uploadError ? <p className="text-xs text-destructive" role="alert">{uploadError}</p> : null}
                  {notice ? <p className="text-xs text-success" role="status">{notice}</p> : null}
                  <Button type="button" size="sm" variant="outline" data-testid="vm-import-upload" disabled={!canImport || !uploadFile || Boolean(importFilenameError(uploadFile.name)) || uploadMutation.isPending || !form.targetPool} onClick={() => { setUploadError(""); setNotice(""); uploadMutation.mutate(); }}>
                    {uploadMutation.isPending ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
                    {uploadMutation.isPending ? i18nT("vms.m-f8d6e4c7") : i18nT("vms.m-484a03ac")}
                  </Button>
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2"><Server className="h-4 w-4 text-primary" />{i18nT("vms.m-a4b64c79")}</CardTitle>
              <CardDescription>{i18nT("vms.m-3d5fb805")}</CardDescription>
            </CardHeader>
            <CardContent className="grid gap-4 sm:grid-cols-2">
              <div className="min-w-0 space-y-2 sm:col-span-2">
                <Label htmlFor="vm-import-name">{i18nT("common.m-1be7ae4f")}</Label>
                <Input id="vm-import-name" value={form.name} onChange={(event) => update("name", event.target.value)} placeholder={i18nT("vms.m-33dcae52")} required disabled={!canImport} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="vm-import-vcpus">vCPU</Label>
                <Input id="vm-import-vcpus" type="number" min={1} max={255} value={form.vcpus} onChange={(event) => update("vcpus", event.target.value)} required disabled={!canImport} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="vm-import-architecture">{i18nT("common.m-ad929e51")}</Label>
                <select id="vm-import-architecture" value={form.architecture} onChange={(event) => update("architecture", event.target.value)} disabled={!canImport || !architectureOptions.length} className="h-9 w-full rounded-md border border-input bg-card px-3 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50">
                  {!architectureOptions.length ? <option value="">{i18nT("vms.m-79529e83")}</option> : null}
                  {architectureOptions.map((architecture) => <option key={architecture} value={architecture}>{architecture}</option>)}
                </select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="vm-import-machine">{i18nT("vms.m-bf09d36f")}</Label>
                <select id="vm-import-machine" value={form.machine} onChange={(event) => update("machine", event.target.value)} disabled={!canImport || !machineOptions.length} className="h-9 w-full rounded-md border border-input bg-card px-3 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50">
                  <option value="">{i18nT("vms.m-cbc2b2f3")}</option>
                  {machineOptions.map((machine) => <option key={machine} value={machine}>{machine}</option>)}
                </select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="vm-import-memory">{i18nT("common.m-418272f2")}</Label>
                <Input id="vm-import-memory" type="number" min={128} value={form.memoryMiB} onChange={(event) => update("memoryMiB", event.target.value)} required disabled={!canImport} />
              </div>
              {selectedISO ? (
                <div className="min-w-0 space-y-2 sm:col-span-2" data-testid="vm-import-iso-disk-capacity">
                  <Label htmlFor="vm-import-disk-capacity">{i18nT("vms.m-9fda5518")}</Label>
                  <Input id="vm-import-disk-capacity" type="number" min={1} max={16384} value={form.diskCapacityGiB} onChange={(event) => update("diskCapacityGiB", event.target.value)} required disabled={!canImport} />
                  <p className="text-xs text-muted-foreground">{i18nT("vms.m-4da63543")}</p>
                </div>
              ) : null}
              <div className="space-y-2">
                <Label htmlFor="vm-import-disk-bus">{i18nT("vms.m-56faea26")}</Label>
                <select id="vm-import-disk-bus" value={form.diskBus} onChange={(event) => update("diskBus", event.target.value as VMDiskBus)} disabled={!canImport} className="h-9 w-full rounded-md border border-input bg-card px-3 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50">
                  <option value="virtio">{i18nT("vms.m-87796283")}</option>
                  <option value="sata">SATA</option>
                  <option value="scsi">SCSI</option>
                </select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="vm-import-nic-model">{i18nT("vms.m-c4ef334e")}</Label>
                <select id="vm-import-nic-model" value={form.nicModel} onChange={(event) => update("nicModel", event.target.value as VMNICModel)} disabled={!canImport} className="h-9 w-full rounded-md border border-input bg-card px-3 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50">
                  <option value="virtio">{i18nT("vms.m-87796283")}</option>
                  <option value="e1000">e1000</option>
                </select>
              </div>
              <div className="min-w-0 space-y-2">
                <Label htmlFor="vm-import-network">{i18nT("common.m-e462953b")}</Label>
                <select id="vm-import-network" value={form.network} onChange={(event) => update("network", event.target.value)} required disabled={!canImport || !activeNetworks.length} className="h-9 w-full rounded-md border border-input bg-card px-3 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50">
                  {!activeNetworks.length ? <option value="">{i18nT("vms.m-4e1667ff")}</option> : null}
                  {activeNetworks.map((network) => <option key={network.uuid || network.name} value={network.name}>{network.name}{network.bridge ? ` · ${network.bridge}` : ""}</option>)}
                </select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="vm-import-firmware">{i18nT("common.m-77cbfc01")}</Label>
                <select id="vm-import-firmware" value={form.firmware} onChange={(event) => { const firmware = event.target.value as VMFirmware; setForm((current) => ({ ...current, firmware, secureBoot: firmware === "uefi" ? current.secureBoot : false })); }} disabled={!canImport} className="h-9 w-full rounded-md border border-input bg-card px-3 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50">
                  <option value="bios">BIOS</option>
                  <option value="uefi">UEFI</option>
                </select>
              </div>
              <div className="space-y-3 border-t pt-4 sm:col-span-2">
                <label className="flex items-start gap-3 text-sm">
                  <input aria-label={i18nT("vms.m-d7dd9b87")} type="checkbox" className="mt-0.5 h-4 w-4" checked={form.secureBoot} onChange={(event) => update("secureBoot", event.target.checked)} disabled={!canImport || form.firmware !== "uefi"} />
                  <span><span className="block font-medium">Secure Boot</span><span className="mt-0.5 block text-xs text-muted-foreground">{i18nT("vms.m-c04ac82f")}</span></span>
                </label>
                <label className="flex items-start gap-3 text-sm">
                  <input aria-label={i18nT("vms.m-a8ef270e")} type="checkbox" className="mt-0.5 h-4 w-4" checked={form.tpm} onChange={(event) => update("tpm", event.target.checked)} disabled={!canImport || Boolean(host && !host.tpm)} />
                  <span><span className="block font-medium">vTPM 2.0</span><span className="mt-0.5 block text-xs text-muted-foreground">{i18nT("vms.m-f80fbef9")}</span></span>
                </label>
                <label className="flex items-start gap-3 text-sm">
                  <input aria-label={i18nT("vms.m-b3bd349c")} type="checkbox" className="mt-0.5 h-4 w-4" checked={form.guestAgent} onChange={(event) => update("guestAgent", event.target.checked)} disabled={!canImport} />
                  <span><span className="block font-medium">{i18nT("vms.m-603342ce")}</span><span className="mt-0.5 block text-xs text-muted-foreground">{i18nT("vms.m-9e64ccdb")}</span></span>
                </label>
                <label className="flex items-start gap-3 text-sm">
                  <input aria-label={i18nT("common.m-8cbccd92")} type="checkbox" className="mt-0.5 h-4 w-4" checked={form.autostart} onChange={(event) => update("autostart", event.target.checked)} disabled={!canImport} />
                  <span className="font-medium">{i18nT("common.m-8cbccd92")}</span>
                </label>
                <label className="flex items-start gap-3 text-sm">
                  <input aria-label={i18nT("vms.m-06460108")} type="checkbox" className="mt-0.5 h-4 w-4" checked={form.start} onChange={(event) => update("start", event.target.checked)} disabled={!canImport} />
                  <span className="font-medium">{i18nT("vms.m-06460108")}</span>
                </label>
              </div>
            </CardContent>
          </Card>

          <Card data-testid="vm-import-hardware-quota-card">
            <CardHeader>
              <CardTitle>{i18nT("vms.m-9bf2dd5c")}</CardTitle>
              <CardDescription>{i18nT("vms.m-1388fc9d")}</CardDescription>
            </CardHeader>
            <CardContent className="space-y-5">
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {[
                  { key: "cpuShares", label: "CPU shares", testId: "vm-import-quota-shares" },
                  { key: "cpuQuota", label: i18nT("vms.m-271d01be"), testId: "vm-import-quota-quota" },
                  { key: "cpuPeriod", label: i18nT("vms.m-2d29ae80"), testId: "vm-import-quota-period" },
                  { key: "memoryHardLimitMiB", label: i18nT("vms.m-b5ef390a"), testId: "vm-import-quota-memory-hard" },
                  { key: "memorySoftLimitMiB", label: i18nT("vms.m-49258a00"), testId: "vm-import-quota-memory-soft" },
                ].map((field) => (
                  <div key={field.key} className="space-y-2"><Label htmlFor={field.testId}>{field.label}</Label><Input id={field.testId} data-testid={field.testId} type="number" min={0} step={1} value={quotaForm[field.key as keyof QuotaFormState]} placeholder={i18nT("common.m-c8d09cf9")} onChange={(event) => setQuotaForm((current) => ({ ...current, [field.key]: event.target.value }))} disabled={!canImport} /></div>
                ))}
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="flex items-start gap-3 rounded-lg border p-3 text-sm"><input aria-label={i18nT("vms.m-90cd769a")} type="checkbox" className="mt-0.5 h-4 w-4" checked={hardwareForm.rng} onChange={(event) => setHardwareForm((current) => ({ ...current, rng: event.target.checked }))} disabled={!canImport} /><span><span className="block font-medium">RNG</span><span className="mt-0.5 block text-xs text-muted-foreground">{i18nT("vms.m-f2ca19be")}</span></span></label>
                <label className="flex items-start gap-3 rounded-lg border p-3 text-sm"><input aria-label={i18nT("vms.m-8ece5e34")} type="checkbox" className="mt-0.5 h-4 w-4" checked={hardwareForm.watchdogEnabled} onChange={(event) => setHardwareForm((current) => ({ ...current, watchdogEnabled: event.target.checked }))} disabled={!canImport} /><span><span className="block font-medium">Watchdog</span><span className="mt-0.5 block text-xs text-muted-foreground">{i18nT("vms.m-71b34c39")}</span></span></label>
              </div>
              {hardwareForm.watchdogEnabled ? <div className="grid gap-3 sm:grid-cols-2"><div className="space-y-2"><Label htmlFor="vm-import-watchdog-model">{i18nT("vms.m-f90dfc5c")}</Label><select id="vm-import-watchdog-model" data-testid="vm-import-watchdog-model" value={hardwareForm.watchdogModel} onChange={(event) => setHardwareForm((current) => ({ ...current, watchdogModel: event.target.value as HardwareFormState["watchdogModel"] }))} disabled={!canImport} className="h-9 w-full rounded-md border border-input bg-card px-3 text-sm"><option value="i6300esb">i6300esb (PCI)</option><option value="ib700">ib700 (ISA)</option></select></div><div className="space-y-2"><Label htmlFor="vm-import-watchdog-action">{i18nT("vms.m-bf889adc")}</Label><select id="vm-import-watchdog-action" data-testid="vm-import-watchdog-action" value={hardwareForm.watchdogAction} onChange={(event) => setHardwareForm((current) => ({ ...current, watchdogAction: event.target.value as HardwareFormState["watchdogAction"] }))} disabled={!canImport} className="h-9 w-full rounded-md border border-input bg-card px-3 text-sm"><option value="reset">reset</option><option value="shutdown">shutdown</option><option value="poweroff">poweroff</option><option value="pause">pause</option><option value="dump">dump</option></select></div></div> : null}
              <p className="text-xs text-muted-foreground">{i18nT("vms.m-b62667c7")}{quotaHasValues(quotaForm) ? quotaSummary(validateVMQuota(quotaForm, Number(form.memoryMiB)).input) : i18nT("vms.m-55a04b58")} {i18nT("vms.m-4cb2cbf1", { p0: (hardwareSummary(buildVMHardware(hardwareForm))) })}</p>
            </CardContent>
          </Card>
        </div>

        <div className="min-w-0 space-y-4">
          <Card className="xl:sticky xl:top-4">
            <CardHeader>
              <CardTitle>{i18nT("vms.m-f13b01c3")}</CardTitle>
              <CardDescription>{selectedISO ? i18nT("vms.m-20ed7496") : i18nT("vms.m-d429207a")}</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="vm-import-target-pool">{i18nT("common.m-676c5fcf")}</Label>
                <select id="vm-import-target-pool" value={form.targetPool} onChange={(event) => update("targetPool", event.target.value)} disabled={!canImport || !activePools.length} className="h-9 w-full rounded-md border border-input bg-card px-3 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50">
                  {!activePools.length ? <option value="">{i18nT("common.m-8d3c11cd")}</option> : null}
                  {activePools.map((pool) => <option key={pool.name} value={pool.name}>{pool.name}</option>)}
                </select>
              </div>
              <dl className="space-y-3 text-sm">
                <div className="flex items-start justify-between gap-3"><dt className="text-muted-foreground">{i18nT("common.m-9524a5b7")}</dt><dd className="min-w-0 break-all text-right font-mono text-xs">{form.sourceVolume || "-"}</dd></div>
                <div className="flex items-start justify-between gap-3"><dt className="text-muted-foreground">{i18nT("common.m-9d2601c8")}</dt><dd>{selectedFormat ? <Badge variant="outline">{selectedFormat}</Badge> : "-"}</dd></div>
                <div className="flex items-start justify-between gap-3"><dt className="text-muted-foreground">{i18nT("common.m-5ca390fc")}</dt><dd>{selectedVolume ? formatBytes(selectedVolume.capacityBytes) : "-"}</dd></div>
                {selectedISO ? <div className="flex items-start justify-between gap-3"><dt className="text-muted-foreground">{i18nT("vms.m-69e29915")}</dt><dd>{form.diskCapacityGiB || "0"} GiB · QCOW2</dd></div> : null}
                <div className="flex items-start justify-between gap-3"><dt className="text-muted-foreground">{i18nT("vms.m-f54eddab")}</dt><dd className="min-w-0 break-all text-right font-mono text-xs">{selectedFormat ? `${form.targetPool}/${vmImportTargetDiskName(form.name, selectedFormat)}` : "-"}</dd></div>
              </dl>
              <div className="rounded-md border border-primary/25 bg-primary/5 px-3 py-2 text-xs text-muted-foreground" data-testid="vm-import-copy-notice">
                {selectedISO ? i18nT("vms.m-3d3c7849") : i18nT("vms.m-7520d557")}
              </div>
              {error ? <p className="text-sm text-destructive" role="alert" data-testid="vm-import-error">{error}</p> : null}
              <Button type="submit" className="w-full" data-testid="vm-import-submit" disabled={!canImport || importMutation.isPending || !selectedVolume || !form.name.trim()}>
                {importMutation.isPending ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
                {importMutation.isPending ? i18nT("vms.m-9e1f681f") : i18nT("vms.m-3d048808")}
              </Button>
            </CardContent>
          </Card>

          {task ? (
            <Card className="border-success/35" data-testid="vm-import-result">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-success"><CheckCircle2 className="h-4 w-4" />{i18nT("vms.m-d9246d0c")}</CardTitle>
                <CardDescription>{selectedISO ? i18nT("vms.m-45f0b647") : i18nT("vms.m-8502819c")}</CardDescription>
              </CardHeader>
              <CardContent className="space-y-3 text-sm">
                <p className="break-all font-mono text-xs">{task.id}</p>
                <p className="text-muted-foreground">{localizeServerText(task.step, i18nT("common.m-539830fd"))}</p>
                <div className="flex flex-col gap-2 sm:flex-row">
                  <Button asChild size="sm"><Link to="/tasks">{i18nT("vms.m-265711e9")}</Link></Button>
                  <Button asChild size="sm" variant="outline"><Link to="/vms">{i18nT("vms.m-8e98a049")}</Link></Button>
                </div>
              </CardContent>
            </Card>
          ) : null}
        </div>
      </form>
    </div>
  );
}
