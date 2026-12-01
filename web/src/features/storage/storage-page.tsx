import { useEffect, useState, type FormEvent } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { AlertTriangle, CheckCircle2, Database, Download, FolderOpen, HardDrive, Layers3, LoaderCircle, Plus, Repeat2, Trash2, Upload } from "lucide-react";
import { ApiError, api } from "@/api/client";
import type { StoragePoolState, StorageVolume, StorageVolumeCreateInput, StorageVolumeFormat } from "@/api/types";
import { MetricCard } from "@/components/data/metric-card";
import { ErrorState, LoadingState } from "@/components/feedback/states";
import { PageHeader } from "@/components/layout/page-header";
import { AlertDialog, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Modal } from "@/components/ui/modal";
import { Progress } from "@/components/ui/progress";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useSessionQuery } from "@/features/auth/use-session";
import { StoragePoolsCard } from "@/features/storage/storage-pools-card";
import { storagePoolsQueryKey, useStoragePoolsQuery, useStorageVolumesQuery } from "@/features/storage/use-storage-query";
import { useTaskQuery } from "@/features/tasks/use-tasks-query";
import { queryKeys } from "@/lib/query-keys";
import { formatBytes, percent } from "@/lib/utils";

import { i18nT, parenthesize, punctuation, i18nTN } from "@/i18n";
type CreateFormState = {
  name: string;
  format: StorageVolumeFormat;
  capacityGiB: string;
};

const initialCreateForm: CreateFormState = { name: "", format: "qcow2", capacityGiB: "20" };

const poolStateLabel: Record<StoragePoolState, string> = {
  active: i18nT("common.m-8c0daf7f"),
  inactive: i18nT("common.m-f1ebc7ee"),
  degraded: i18nT("common.m-d8518883"),
  inaccessible: i18nT("common.m-3db8a983"),
  unknown: i18nT("common.m-d9c32a4c"),
};

function poolStateVariant(state: StoragePoolState): "success" | "secondary" | "warning" | "destructive" | "default" {
  switch (state) {
    case "active":
      return "success";
    case "inactive":
      return "secondary";
    case "degraded":
      return "warning";
    case "inaccessible":
      return "destructive";
    default:
      return "default";
  }
}

export function StoragePage() {
  const session = useSessionQuery();
  const queryClient = useQueryClient();
  const poolsQuery = useStoragePoolsQuery();
  const [selectedPool, setSelectedPool] = useState("");
  const [createOpen, setCreateOpen] = useState(false);
  const [createForm, setCreateForm] = useState<CreateFormState>(initialCreateForm);
  const [createError, setCreateError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");
  const [successTestId, setSuccessTestId] = useState("storage-create-success");
  const [uploadOpen, setUploadOpen] = useState(false);
  const [uploadFile, setUploadFile] = useState<File | null>(null);
  const [uploadError, setUploadError] = useState("");
  const [deleteTarget, setDeleteTarget] = useState<StorageVolume | null>(null);
  const [deleteName, setDeleteName] = useState("");
  const [deleteError, setDeleteError] = useState("");
  const [convertTarget, setConvertTarget] = useState<StorageVolume | null>(null);
  const [convertPool, setConvertPool] = useState("");
  const [convertName, setConvertName] = useState("");
  const [convertFormat, setConvertFormat] = useState<StorageVolumeFormat>("qcow2");
  const [convertError, setConvertError] = useState("");
  const [convertTaskID, setConvertTaskID] = useState<string | null>(null);
  const [flattenTarget, setFlattenTarget] = useState<StorageVolume | null>(null);
  const [flattenPool, setFlattenPool] = useState("");
  const [flattenName, setFlattenName] = useState("");
  const [flattenError, setFlattenError] = useState("");
  const [flattenTaskID, setFlattenTaskID] = useState<string | null>(null);
  const pools = poolsQuery.data?.items ?? [];
  const volumesQuery = useStorageVolumesQuery(selectedPool);
  const selected = pools.find((pool) => pool.name === selectedPool);
  const convertTaskQuery = useTaskQuery(convertTaskID);
  const flattenTaskQuery = useTaskQuery(flattenTaskID);

  const createMutation = useMutation({
    mutationFn: ({ pool, input }: { pool: string; input: StorageVolumeCreateInput }) => api.createStorageVolume(pool, input),
    onSuccess: (volume, variables) => {
      setSuccessMessage(i18nT("storage.m-c7ca9e14", { p0: (volume.name) }));
      setSuccessTestId("storage-create-success");
      setCreateError("");
      setCreateOpen(false);
      setCreateForm(initialCreateForm);
      void queryClient.invalidateQueries({ queryKey: queryKeys.storage.volumes(variables.pool) });
      void queryClient.invalidateQueries({ queryKey: storagePoolsQueryKey });
    },
    onError: (cause) => {
      setCreateError(cause instanceof ApiError ? cause.message : i18nT("storage.m-36c720cf"));
    },
  });

  const uploadMutation = useMutation({
    mutationFn: ({ pool, file }: { pool: string; file: File }) => api.uploadStorageVolume(pool, file),
    onSuccess: (volume, variables) => {
      setSuccessMessage(i18nT("storage.m-c9640af7", { p0: (volume.name) }));
      setSuccessTestId("storage-upload-success");
      setUploadError("");
      setUploadOpen(false);
      setUploadFile(null);
      void queryClient.invalidateQueries({ queryKey: queryKeys.storage.volumes(variables.pool) });
      void queryClient.invalidateQueries({ queryKey: storagePoolsQueryKey });
    },
    onError: (cause) => {
      setUploadError(cause instanceof ApiError ? cause.message : i18nT("storage.m-086ef309"));
    },
  });

  const deleteMutation = useMutation({
    mutationFn: ({ pool, name }: { pool: string; name: string }) => api.deleteStorageVolume(pool, name),
    onSuccess: (_, variables) => {
      setSuccessMessage(i18nT("storage.m-69692333", { p0: (variables.name) }));
      setSuccessTestId("storage-create-success");
      setDeleteTarget(null);
      setDeleteName("");
      setDeleteError("");
      void queryClient.invalidateQueries({ queryKey: queryKeys.storage.volumes(variables.pool) });
      void queryClient.invalidateQueries({ queryKey: storagePoolsQueryKey });
    },
    onError: (cause) => {
      setDeleteError(cause instanceof ApiError ? cause.message : i18nT("storage.m-472fb05b"));
    },
  });

  const downloadMutation = useMutation({
    mutationFn: ({ pool, name }: { pool: string; name: string }) => api.downloadStorageVolume(pool, name),
    onSuccess: ({ blob, filename }, variables) => {
      saveBlob(blob, filename);
      setSuccessMessage(i18nT("storage.m-cdfefd7f", { p0: (variables.name) }));
      setSuccessTestId("storage-download-success");
    },
    onError: (cause) => {
      setSuccessMessage(cause instanceof ApiError ? cause.message : i18nT("storage.m-2d5e469a"));
      setSuccessTestId("storage-download-error");
    },
  });

  const convertMutation = useMutation({
    mutationFn: ({ pool, volume, targetPool, targetName, targetFormat }: { pool: string; volume: string; targetPool: string; targetName: string; targetFormat: StorageVolumeFormat }) => api.convertStorageVolume(pool, volume, { targetPool, targetName, targetFormat }),
    onSuccess: (task) => {
      setConvertError("");
      setConvertTaskID(task.id);
      setSuccessMessage(i18nT("storage.m-1ad264ca", { p0: (task.step) }));
      setSuccessTestId("storage-convert-success");
    },
    onError: (cause) => setConvertError(cause instanceof ApiError ? cause.message : i18nT("storage.m-0e1dfefe")),
  });

  const flattenMutation = useMutation({
    mutationFn: ({ pool, volume, targetPool, targetName }: { pool: string; volume: string; targetPool: string; targetName: string }) => api.flattenStorageVolume(pool, volume, { targetPool, targetName }),
    onSuccess: (task) => {
      setFlattenError("");
      setFlattenTaskID(task.id);
      setSuccessMessage(i18nT("storage.m-ab4b8ab2", { p0: (task.step) }));
      setSuccessTestId("storage-flatten-success");
    },
    onError: (cause) => setFlattenError(cause instanceof ApiError ? cause.message : i18nT("storage.m-a4806377")),
  });

  useEffect(() => {
    if (!pools.length) return;
    if (selectedPool && pools.some((pool) => pool.name === selectedPool)) return;
    const preferred = pools.find((pool) => pool.state === "active") ?? pools[0];
    setSelectedPool(preferred.name);
  }, [pools, selectedPool]);

  useEffect(() => {
    if (!convertTaskQuery.data || !convertTarget || !selected) return;
    if (convertTaskQuery.data.status === "succeeded") {
      setSuccessMessage(i18nT("storage.m-464456aa", { p0: (convertTarget.name), p1: (convertTaskQuery.data.step.split(/\s+/).at(-1) ?? "") }));
      setSuccessTestId("storage-convert-success");
      void queryClient.invalidateQueries({ queryKey: queryKeys.storage.volumes(selected.name) });
      void queryClient.invalidateQueries({ queryKey: queryKeys.storage.volumes(convertPool) });
      void queryClient.invalidateQueries({ queryKey: storagePoolsQueryKey });
    } else if (convertTaskQuery.data.status === "failed") {
      setConvertError(convertTaskQuery.data.error || i18nT("storage.m-1c8aed0c"));
    }
  }, [convertTaskQuery.data, convertPool, convertTarget, queryClient, selected]);

  useEffect(() => {
    if (!flattenTaskQuery.data || !flattenTarget || !selected) return;
    if (flattenTaskQuery.data.status === "succeeded") {
      setSuccessMessage(i18nT("storage.m-739e5e39", { p0: (flattenTarget.name) }));
      setSuccessTestId("storage-flatten-success");
      void queryClient.invalidateQueries({ queryKey: queryKeys.storage.volumes(selected.name) });
      void queryClient.invalidateQueries({ queryKey: queryKeys.storage.volumes(flattenPool) });
      void queryClient.invalidateQueries({ queryKey: storagePoolsQueryKey });
    } else if (flattenTaskQuery.data.status === "failed") {
      setFlattenError(flattenTaskQuery.data.error || i18nT("storage.m-fd56c24b"));
    }
  }, [flattenPool, flattenTarget, flattenTaskQuery.data, queryClient, selected]);

  const activePools = pools.filter((pool) => pool.state === "active").length;
  const totalCapacity = pools.reduce((sum, pool) => sum + pool.capacityBytes, 0);
  const totalAllocation = pools.reduce((sum, pool) => sum + pool.allocationBytes, 0);
  const readOnly = Boolean(session.data?.readOnly);
  const viewer = session.data?.user.role === "viewer";
  const canManage = Boolean(session.data) && !readOnly && !viewer;
  const canDownload = Boolean(session.data) && !viewer;
  const selectedActive = selected?.state === "active";
  const manageDisabledReason = !canManage
    ? readOnly ? i18nT("common.m-c3efee76") : i18nT("storage.m-a24559b6")
    : "";
  const createDisabledReason = !canManage
    ? manageDisabledReason
    : !selectedActive ? i18nT("storage.m-e4809929") : "";
  const uploadDisabledReason = !canManage
    ? manageDisabledReason
    : !selectedActive ? i18nT("storage.m-b37caf9e") : selected?.type === "logical" ? i18nT("storage.m-f13a1827") : "";
  const selectedLogical = selected?.type === "logical";
  const volumeFormat: StorageVolumeFormat = selectedLogical ? "raw" : createForm.format;

  function selectPool(name: string) {
    setSelectedPool(name);
    setCreateOpen(false);
    setUploadOpen(false);
    setCreateError("");
    setUploadError("");
    setUploadFile(null);
    setSuccessMessage("");
    setDeleteTarget(null);
    setDeleteError("");
  }

  function openDelete(volume: StorageVolume) {
    setDeleteTarget(volume);
    setDeleteName("");
    setDeleteError("");
  }

  function openConvert(volume: StorageVolume) {
    const format: StorageVolumeFormat = volume.format === "qcow2" ? "raw" : "qcow2";
    setConvertTarget(volume);
    setConvertPool(selected?.name || selectedPool);
    setConvertFormat(format);
    setConvertName(replaceVolumeExtension(volume.name, format));
    setConvertError("");
    setConvertTaskID(null);
  }

  function openFlatten(volume: StorageVolume) {
    const stem = volume.name.replace(/\.qcow2$/i, "");
    setFlattenTarget(volume);
    setFlattenPool(selected?.name || selectedPool);
    setFlattenName(`${stem || "volume"}-flat.qcow2`);
    setFlattenError("");
    setFlattenTaskID(null);
  }

  function submitFlatten() {
    if (!selected || !flattenTarget) return;
    if (!flattenPool || !flattenName.trim()) {
      setFlattenError(i18nT("common.m-b7538fda"));
      return;
    }
    if (!flattenName.trim().toLowerCase().endsWith(".qcow2")) {
      setFlattenError(i18nT("storage.m-d3428e17"));
      return;
    }
    setFlattenError("");
    setFlattenTaskID(null);
    flattenMutation.mutate({ pool: selected.name, volume: flattenTarget.name, targetPool: flattenPool, targetName: flattenName.trim() });
  }

  function submitConvert() {
    if (!selected || !convertTarget) return;
    if (!convertPool || !convertName.trim()) {
      setConvertError(i18nT("common.m-b7538fda"));
      return;
    }
    const extension = convertFormat === "qcow2" ? ".qcow2" : ".raw";
    if (!convertName.trim().toLowerCase().endsWith(extension)) {
      setConvertError(i18nT("storage.m-7cf4b543", { p0: (extension) }));
      return;
    }
    setConvertError("");
    setConvertTaskID(null);
    convertMutation.mutate({ pool: selected.name, volume: convertTarget.name, targetPool: convertPool, targetName: convertName.trim(), targetFormat: convertFormat });
  }

  function handleCreate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selected || !selectedActive || !canManage) return;
    const capacityGiB = Number(createForm.capacityGiB);
    if (!Number.isFinite(capacityGiB) || capacityGiB <= 0) {
      setCreateError(i18nT("storage.m-3a40d86e"));
      return;
    }
    setCreateError("");
    createMutation.mutate({
      pool: selected.name,
      input: {
        name: createForm.name.trim(),
        format: volumeFormat,
        capacityBytes: Math.round(capacityGiB * 1024 ** 3),
      },
    });
  }

  function handleUpload(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selected || !selectedActive || !canManage || !uploadFile) return;
    if (selected.type === "logical") {
      setUploadError(i18nT("storage.m-72c70bd4"));
      return;
    }
    if (!/\.(iso|qcow2|raw)$/i.test(uploadFile.name)) {
      setUploadError(i18nT("storage.m-bf58f979"));
      return;
    }
    if (uploadFile.size < 1024 ** 2 || uploadFile.size > 256 * 1024 ** 3) {
      setUploadError(i18nT("storage.m-856560fb"));
      return;
    }
    setUploadError("");
    uploadMutation.mutate({ pool: selected.name, file: uploadFile });
  }

  return (
    <>
      <PageHeader title={i18nT("common.m-091ca521")} breadcrumb={i18nT("storage.m-6a9ab2a3")} description={i18nT("storage.m-da909c73")} />

      {!canManage ? (
        <div className="mb-4 flex items-start gap-2 rounded-lg border border-warning/35 bg-warning/10 px-4 py-3 text-sm text-warning" role="status" data-testid="storage-manage-disabled-notice">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{readOnly ? i18nT("storage.m-7580b336") : i18nT("storage.m-a6eb7027")}</span>
        </div>
      ) : null}

      {successMessage ? (
        <div className="mb-4 flex items-center gap-2 rounded-lg border border-success/30 bg-success/10 px-4 py-3 text-sm text-success" role="status" data-testid={successTestId}>
          <CheckCircle2 className="h-4 w-4" />{successMessage}
        </div>
      ) : null}

      {poolsQuery.isLoading ? <LoadingState label={i18nT("storage.m-8fcc7739")} /> : null}
      {poolsQuery.isError ? <ErrorState message={poolsQuery.error instanceof Error ? poolsQuery.error.message : i18nT("storage.m-04e76d16")} onRetry={() => void poolsQuery.refetch()} /> : null}

      {poolsQuery.data ? (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <MetricCard label={i18nT("common.m-6440c615")} value={poolsQuery.data.total} hint={i18nT("storage.m-ef71ca8b")} icon={Database} tone="primary" testId="storage-pool-total" />
            <MetricCard label={i18nT("storage.m-360241da")} value={activePools} hint={i18nT("storage.m-aaed1707", { p0: (pools.length - activePools) })} icon={Layers3} tone={activePools ? "success" : "neutral"} testId="storage-pool-active" />
            <MetricCard label={i18nT("storage.m-8b60ba80")} value={formatBytes(totalCapacity)} hint={i18nT("storage.m-352cfab4")} icon={HardDrive} tone="neutral" testId="storage-capacity-total" />
            <MetricCard label={i18nT("common.m-e2d4d60f")} value={formatBytes(totalAllocation)} hint={i18nT("storage.m-013d1493", { p0: (percent(totalAllocation, totalCapacity)) })} icon={FolderOpen} tone="warning" testId="storage-allocation-total" />
          </div>

          <div className="mt-4 space-y-4">
            <StoragePoolsCard
              pools={pools}
              selectedPool={selectedPool}
              canManage={canManage}
              manageDisabledReason={manageDisabledReason}
              onSelect={selectPool}
              onNotice={(message, testId) => { setSuccessMessage(message); setSuccessTestId(testId); }}
            />

            <Card id="storage-volumes" data-testid="storage-volumes-card" className="scroll-mt-20">
              <CardHeader>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <CardTitle>{i18nT("storage.m-13c02b13", { p0: (selected ? `/ ${selected.name}` : "") })}</CardTitle>
                    <CardDescription>{selected?.targetPath || i18nT("storage.m-3d9f838e")}</CardDescription>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {selected ? <Badge variant={poolStateVariant(selected.state)}>{poolStateLabel[selected.state]}</Badge> : null}
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      data-testid="storage-upload-iso"
                      onClick={() => { setUploadOpen((open) => !open); setUploadError(""); }}
                      disabled={!canManage || !selectedActive || selectedLogical || uploadMutation.isPending}
                      title={uploadDisabledReason}
                    >
                      <Upload className="h-4 w-4" />{i18nT("common.m-012f4869")} </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      data-testid="storage-create-volume"
                      onClick={() => { setCreateOpen((open) => !open); setCreateError(""); }}
                      disabled={!canManage || !selectedActive || createMutation.isPending}
                      title={createDisabledReason}
                    >
                      <Plus className="h-4 w-4" />{i18nT("storage.m-ab30bbeb")} </Button>
                  </div>
                </div>
              </CardHeader>
              {uploadOpen && selected ? (
                <form onSubmit={handleUpload} className="border-y bg-muted/20 p-4" data-testid="storage-upload-form">
                  <div className="grid gap-3 sm:grid-cols-[1fr_auto] sm:items-end">
                    <div className="space-y-2">
                      <Label htmlFor="storage-upload-file">{i18nT("storage.m-2db23c1c")}</Label>
                      <input
                        id="storage-upload-file"
                        data-testid="storage-upload-input"
                        type="file"
                        accept=".iso,.qcow2,.raw,application/x-iso9660-image,application/octet-stream"
                        onChange={(event) => { setUploadFile(event.target.files?.[0] ?? null); setUploadError(""); }}
                        className="flex h-9 w-full rounded-md border border-input bg-card px-3 py-1.5 text-sm shadow-sm file:mr-3 file:border-0 file:bg-transparent file:text-sm file:font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1"
                      />
                    </div>
                    <div className="flex items-center gap-2">
                      <Button type="button" variant="ghost" size="sm" onClick={() => { setUploadOpen(false); setUploadFile(null); setUploadError(""); }}>{i18nT("common.m-4d0b4688")}</Button>
                      <Button type="submit" size="sm" data-testid="storage-upload-submit" disabled={!uploadFile || uploadMutation.isPending}>{uploadMutation.isPending ? i18nT("storage.m-ba72be00") : i18nT("storage.m-45656570")}</Button>
                    </div>
                  </div>
                  <p className="mt-3 text-xs text-muted-foreground">{i18nT("storage.m-b54b17a7")} {selected.targetPath || i18nT("common.m-6440c615")}{i18nT("storage.m-820f9853")}</p>
                  {uploadError ? (
                    <p role="alert" className="mt-3 flex items-center gap-2 rounded-md border border-destructive/30 bg-destructive/5 px-3 py-2 text-xs text-destructive">
                      <AlertTriangle className="h-3.5 w-3.5" />{uploadError}
                    </p>
                  ) : null}
                </form>
              ) : null}
              {createOpen && selected ? (
                <form onSubmit={handleCreate} className="border-y bg-muted/20 p-4" data-testid="storage-volume-create-form">
                  <div className="grid gap-3 sm:grid-cols-3">
                    <div className="space-y-2 sm:col-span-1">
                      <Label htmlFor="storage-volume-name">{i18nT("storage.m-38d8f849")}</Label>
                      <Input id="storage-volume-name" value={createForm.name} onChange={(event) => setCreateForm((form) => ({ ...form, name: event.target.value }))} placeholder={i18nT("storage.m-842652ed")} required autoComplete="off" />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="storage-volume-format">{i18nT("storage.m-48558ba1")}</Label>
                      <select
                        id="storage-volume-format"
                        value={volumeFormat}
                        onChange={(event) => setCreateForm((form) => ({ ...form, format: event.target.value as StorageVolumeFormat }))}
                        className="flex h-9 w-full rounded-md border border-input bg-card px-3 py-1 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1"
                      >
                        <option value="qcow2" disabled={selectedLogical}>qcow2</option>
                        <option value="raw">raw</option>
                      </select>
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="storage-volume-capacity">{i18nT("storage.m-d9073b0d")}</Label>
                      <Input id="storage-volume-capacity" type="number" min={0.001} max={16384} step="any" value={createForm.capacityGiB} onChange={(event) => setCreateForm((form) => ({ ...form, capacityGiB: event.target.value }))} required />
                    </div>
                  </div>
                  <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
                    <p className="text-xs text-muted-foreground">{selectedLogical ? i18nT("storage.m-e7e7b093") : i18nT("storage.m-eede9c40", { p0: (selected.targetPath || i18nT("common.m-6440c615")) })}</p>
                    <div className="flex items-center gap-2">
                      <Button type="button" variant="ghost" size="sm" onClick={() => { setCreateOpen(false); setCreateError(""); }}>{i18nT("common.m-4d0b4688")}</Button>
                      <Button type="submit" size="sm" disabled={createMutation.isPending}>{createMutation.isPending ? i18nT("common.m-8c6348dc") : i18nT("common.m-19f07aad")}</Button>
                    </div>
                  </div>
                  {createError ? (
                    <p role="alert" className="mt-3 flex items-center gap-2 rounded-md border border-destructive/30 bg-destructive/5 px-3 py-2 text-xs text-destructive">
                      <AlertTriangle className="h-3.5 w-3.5" />{createError}
                    </p>
                  ) : null}
                </form>
              ) : null}
              <CardContent className="p-0">
                {!selected ? <p className="p-5 text-sm text-muted-foreground">{i18nT("storage.m-f5eab67f")}</p> : null}
                {selected && volumesQuery.isLoading ? <LoadingState label={i18nT("storage.m-199122d0")} /> : null}
                {selected && volumesQuery.isError ? <ErrorState message={volumesQuery.error instanceof Error ? volumesQuery.error.message : i18nT("storage.m-75ea09c0")} onRetry={() => void volumesQuery.refetch()} className="m-4" /> : null}
                {selected && volumesQuery.data ? (
                  <>
                    <div className="flex items-center justify-between border-b px-4 py-2 text-xs text-muted-foreground">
                      <span data-testid="storage-volume-total">{i18nT("storage.m-3f60bf9d", { p0: (volumesQuery.data.total) })}</span>
                      <span>{formatBytes(selected.allocationBytes)} / {formatBytes(selected.capacityBytes)}</span>
                    </div>
                    {(volumesQuery.data.items ?? []).length ? (
                      <Table className="min-w-[1080px]">
                        <TableHeader><TableRow><TableHead>{i18nT("common.m-1be7ae4f")}</TableHead><TableHead>{i18nT("common.m-9d2601c8")}</TableHead><TableHead>{i18nT("common.m-5ca390fc")}</TableHead><TableHead>{i18nT("common.m-e2d4d60f")}</TableHead><TableHead>{i18nT("storage.m-9132e087")}</TableHead><TableHead>{i18nT("storage.m-75d1de2e")}</TableHead><TableHead>{i18nT("common.m-f3ea6d34")}</TableHead></TableRow></TableHeader>
                        <TableBody>
                          {(volumesQuery.data.items ?? []).map((volume) => {
                            const usedBy = volume.usedBy ?? [];
                            const inUse = usedBy.length > 0;
                            return <TableRow key={volume.path || volume.name} data-testid={`storage-volume-row-${volume.name}`}>
                              <TableCell><p className="font-medium">{volume.name}</p><p className="text-[10px] text-muted-foreground">{volume.type}</p></TableCell>
                              <TableCell><div className="flex flex-wrap gap-1"><Badge variant="outline">{volume.format || "-"}</Badge>{volume.linked ? <Badge variant="warning">{i18nT("storage.m-b430fe09")}</Badge> : null}</div></TableCell>
                              <TableCell className="tabular-nums">{formatBytes(volume.capacityBytes)}</TableCell>
                              <TableCell className="tabular-nums">{formatBytes(volume.allocationBytes)}</TableCell>
                              <TableCell><span className="block max-w-72 truncate font-mono text-xs text-muted-foreground" title={volume.path}>{volume.path || "-"}</span></TableCell>
                              <TableCell data-testid={`storage-volume-usage-${volume.name}`}>
                                {inUse ? <div className="space-y-1"><Badge variant="warning">{i18nT("storage.m-e6aa2cbd")}</Badge><p className="max-w-56 text-xs text-muted-foreground">{usedBy.map((usage) => `${usage.vmName} · ${usage.target}${usage.readOnly ? i18nT("common.m-dc3c1843") : ""}`).join(i18nT("common.m-87525fe8"))}</p></div> : <Badge variant="secondary">{i18nT("storage.m-837e7a10")}</Badge>}
                              </TableCell>
                              <TableCell>
                                <div className="flex flex-wrap justify-end gap-1">
                                  {volume.linked && volume.format === "qcow2" ? (
                                    <Button
                                      type="button"
                                      variant="outline"
                                      size="sm"
                                      data-testid={`flatten-volume-${volume.name}`}
                                      aria-label={i18nT("storage.m-0e6b0fc0", { p0: (volume.name) })}
                                      title={inUse ? i18nT("storage.m-58f7cfab", { p0: (usedBy.map((usage) => usage.vmName).join("、")) }) : selectedActive ? i18nT("storage.m-743ae207") : createDisabledReason}
                                      disabled={!canManage || !selectedActive || flattenMutation.isPending || inUse}
                                      onClick={() => openFlatten(volume)}
                                    >
                                      <Layers3 className="h-3.5 w-3.5" />{i18nT("storage.m-7fe3ec92")} </Button>
                                  ) : null}
                                  {(volume.format === "qcow2" || volume.format === "raw") && !/\.iso$/i.test(volume.name) ? (
                                    <Button
                                      type="button"
                                      variant="outline"
                                      size="sm"
                                      data-testid={`convert-volume-${volume.name}`}
                                      aria-label={i18nT("storage.m-e9e08d09", { p0: (volume.name) })}
                                      title={inUse ? i18nT("storage.m-28ab9d8a", { p0: (usedBy.map((usage) => usage.vmName).join("、")) }) : volume.linked ? i18nT("storage.m-85d70994") : selectedActive ? i18nT("storage.m-824e4cf7") : createDisabledReason}
                                      disabled={!canManage || !selectedActive || convertMutation.isPending || inUse || volume.linked}
                                      onClick={() => openConvert(volume)}
                                    >
                                      <Repeat2 className="h-3.5 w-3.5" />{i18nT("storage.m-19053613")} </Button>
                                  ) : null}
                                  <Button
                                    type="button"
                                    variant="outline"
                                    size="sm"
                                    data-testid={`download-volume-${volume.name}`}
                                    aria-label={i18nT("storage.m-0f4ee577", { p0: (volume.name) })}
                                    title={inUse ? i18nT("storage.m-aeda657c", { p0: (usedBy.map((usage) => usage.vmName).join("、")) }) : canDownload ? i18nT("storage.m-d55b9165") : i18nT("storage.m-233086f6")}
                                    disabled={!canDownload || !selectedActive || inUse || (downloadMutation.isPending && downloadMutation.variables?.name === volume.name)}
                                    onClick={() => downloadMutation.mutate({ pool: selected.name, name: volume.name })}
                                  >
                                    {i18nTN("storage.m-281a5464", { p0: (downloadMutation.isPending && downloadMutation.variables?.name === volume.name ? <LoaderCircle className="h-3.5 w-3.5 animate-spin" /> : <Download className="h-3.5 w-3.5" />) })} </Button>
                                  <Button
                                    type="button"
                                    variant="ghost"
                                    size="sm"
                                    data-testid={`delete-volume-${volume.name}`}
                                    aria-label={i18nT("storage.m-71bd2a8d", { p0: (volume.name) })}
                                    title={inUse ? i18nT("storage.m-19923ca7", { p0: (usedBy.map((usage) => usage.vmName).join("、")) }) : canManage ? i18nT("storage.m-3417a4a6") : createDisabledReason}
                                    disabled={!canManage || !selectedActive || deleteMutation.isPending || inUse}
                                    onClick={() => openDelete(volume)}
                                  >
                                    <Trash2 className="h-3.5 w-3.5" />{i18nT("common.m-3755f56f")} </Button>
                                </div>
                              </TableCell>
                            </TableRow>
                          })}
                        </TableBody>
                      </Table>
                    ) : <p className="p-5 text-sm text-muted-foreground">{i18nT("storage.m-a463b8d9")}</p>}
                  </>
                ) : null}
              </CardContent>
            </Card>
          </div>
        </>
      ) : null}

      <AlertDialog open={deleteTarget !== null} onOpenChange={(open) => { if (!open) { setDeleteTarget(null); setDeleteError(""); } }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{i18nT("storage.m-17b375ed")}</AlertDialogTitle>
            <AlertDialogDescription>
              {i18nT("common.m-822bf46b")} <span className="font-medium text-foreground">{selected?.name}</span> {i18nT("storage.m-7af9deef")} <span className="font-medium text-foreground">{deleteTarget?.name}</span>{i18nT("storage.m-7d46ad73")} </AlertDialogDescription>
          </AlertDialogHeader>
          {deleteTarget?.usedBy?.length ? <p role="alert" className="rounded-md border border-warning/30 bg-warning/10 px-3 py-2 text-xs text-warning">{i18nT("storage.m-dbe30d4d", { p0: (deleteTarget.usedBy.map((usage) => `${usage.vmName}${parenthesize(usage.target)}`).join(punctuation("enum"))) })}</p> : null}
          <div className="space-y-2">
            <Label htmlFor="delete-volume-name">{i18nT("storage.m-2abc6d08")}</Label>
            <Input id="delete-volume-name" value={deleteName} onChange={(event) => setDeleteName(event.target.value)} placeholder={deleteTarget?.name} autoComplete="off" />
          </div>
          {deleteError ? <p className="rounded-md border border-destructive/30 bg-destructive/5 px-3 py-2 text-xs text-destructive" role="alert">{deleteError}</p> : null}
          <AlertDialogFooter>
            <AlertDialogCancel>{i18nT("common.m-4d0b4688")}</AlertDialogCancel>
            <Button
              variant="destructive"
              data-testid="confirm-delete-volume"
              disabled={!deleteTarget || deleteName !== deleteTarget.name || deleteMutation.isPending}
              onClick={() => {
                if (!deleteTarget || !selected) return;
                setDeleteError("");
                deleteMutation.mutate({ pool: selected.name, name: deleteTarget.name });
              }}
            >
              {i18nTN("common.m-d70560b3", { p0: (deleteMutation.isPending ? <LoaderCircle className="h-4 w-4 animate-spin" /> : null) })} </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <Modal
        open={convertTarget !== null}
        onClose={() => { if (!convertMutation.isPending) { setConvertTarget(null); setConvertError(""); setConvertTaskID(null); } }}
        title={i18nT("storage.m-33683de9", { p0: (convertTarget?.name || "") })}
        description={i18nT("storage.m-b19e5e8b")}
        testId="storage-convert-modal"
        footer={<><Button variant="ghost" disabled={convertMutation.isPending} onClick={() => { setConvertTarget(null); setConvertError(""); setConvertTaskID(null); }}>{i18nT("common.m-6c14bd7f")}</Button><Button data-testid="storage-convert-submit" disabled={convertMutation.isPending || !convertPool || !convertName.trim()} onClick={submitConvert}>{convertMutation.isPending ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Repeat2 className="h-4 w-4" />}{convertMutation.isPending ? i18nT("common.m-f9a5e64f") : i18nT("storage.m-a7bc31ea")}</Button></>}
      >
        <div className="space-y-4">
          <div className="grid gap-2 rounded-md border bg-muted/20 p-3 text-sm sm:grid-cols-3">
            <div><p className="text-xs text-muted-foreground">{i18nT("storage.m-a9a5c5f6")}</p><p className="mt-1 font-mono">{selected?.name || "-"}</p></div>
            <div><p className="text-xs text-muted-foreground">{i18nT("storage.m-5fc2483a")}</p><p className="mt-1 truncate font-mono">{convertTarget?.name || "-"}</p></div>
            <div><p className="text-xs text-muted-foreground">{i18nT("storage.m-d76f493e")}</p><p className="mt-1">{convertTarget?.format || "-"}</p></div>
          </div>
          <div className="space-y-2"><Label htmlFor="storage-convert-pool">{i18nT("common.m-676c5fcf")}</Label><select id="storage-convert-pool" data-testid="storage-convert-pool" value={convertPool} onChange={(event) => setConvertPool(event.target.value)} disabled={convertMutation.isPending} className="h-9 w-full rounded-md border border-input bg-card px-3 text-sm">{(poolsQuery.data?.items ?? []).filter((pool) => pool.state === "active").map((pool) => <option key={pool.name} value={pool.name}>{pool.name} · {pool.type}</option>)}</select></div>
          <div className="grid gap-3 sm:grid-cols-[1fr_10rem]">
            <div className="space-y-2"><Label htmlFor="storage-convert-name">{i18nT("common.m-385fd014")}</Label><Input id="storage-convert-name" data-testid="storage-convert-name" value={convertName} onChange={(event) => setConvertName(event.target.value)} disabled={convertMutation.isPending} /></div>
            <div className="space-y-2"><Label htmlFor="storage-convert-format">{i18nT("common.m-2b569a9f")}</Label><select id="storage-convert-format" data-testid="storage-convert-format" value={convertFormat} onChange={(event) => { const format = event.target.value as StorageVolumeFormat; setConvertFormat(format); setConvertName((name) => replaceVolumeExtension(name, format)); }} disabled={convertMutation.isPending} className="h-9 w-full rounded-md border border-input bg-card px-3 text-sm"><option value="qcow2">qcow2</option><option value="raw">raw</option></select></div>
          </div>
          {convertTaskQuery.data ? (
            <div className="space-y-2 rounded-md border bg-card px-3 py-2" data-testid="storage-convert-task" data-status={convertTaskQuery.data.status}>
              <div className="flex flex-wrap items-center gap-2"><Badge variant={convertTaskQuery.data.status === "succeeded" ? "success" : convertTaskQuery.data.status === "failed" ? "destructive" : "warning"}>{convertTaskQuery.data.status === "succeeded" ? i18nT("common.m-e99b48a2") : convertTaskQuery.data.status === "failed" ? i18nT("common.m-3e3c8068") : i18nT("common.m-1f425b6b")}</Badge><span className="text-xs">{convertTaskQuery.data.step}</span><span className="ml-auto text-xs tabular-nums text-muted-foreground">{convertTaskQuery.data.progress}%</span></div>
              <Progress value={convertTaskQuery.data.progress} />
              {convertTaskQuery.data.error ? <p className="text-xs text-destructive">{convertTaskQuery.data.error}</p> : null}
            </div>
          ) : null}
          {convertError ? <p role="alert" className="rounded-md border border-destructive/30 bg-destructive/5 px-3 py-2 text-xs text-destructive">{convertError}</p> : null}
          <p className="text-xs text-muted-foreground">{i18nT("storage.m-3d3965df")}</p>
        </div>
      </Modal>

      <Modal
        open={flattenTarget !== null}
        onClose={() => { if (!flattenMutation.isPending) { setFlattenTarget(null); setFlattenError(""); setFlattenTaskID(null); } }}
        title={i18nT("storage.m-475b86dd", { p0: (flattenTarget?.name || "") })}
        description={i18nT("storage.m-a38d57f4")}
        testId="storage-flatten-modal"
        footer={<><Button variant="ghost" disabled={flattenMutation.isPending} onClick={() => { setFlattenTarget(null); setFlattenError(""); setFlattenTaskID(null); }}>{i18nT("common.m-6c14bd7f")}</Button><Button data-testid="storage-flatten-submit" disabled={flattenMutation.isPending || !flattenPool || !flattenName.trim()} onClick={submitFlatten}>{flattenMutation.isPending ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Layers3 className="h-4 w-4" />}{flattenMutation.isPending ? i18nT("common.m-f9a5e64f") : i18nT("storage.m-1ffa7288")}</Button></>}
      >
        <div className="space-y-4">
          <div className="grid gap-2 rounded-md border bg-muted/20 p-3 text-sm sm:grid-cols-3">
            <div><p className="text-xs text-muted-foreground">{i18nT("storage.m-a9a5c5f6")}</p><p className="mt-1 font-mono">{selected?.name || "-"}</p></div>
            <div><p className="text-xs text-muted-foreground">{i18nT("storage.m-5fc2483a")}</p><p className="mt-1 truncate font-mono">{flattenTarget?.name || "-"}</p></div>
            <div><p className="text-xs text-muted-foreground">{i18nT("storage.m-314dda9b")}</p><p className="mt-1">{flattenTarget ? formatBytes(flattenTarget.allocationBytes) : "-"}</p></div>
          </div>
          <div className="space-y-2"><Label htmlFor="storage-flatten-pool">{i18nT("common.m-676c5fcf")}</Label><select id="storage-flatten-pool" data-testid="storage-flatten-pool" value={flattenPool} onChange={(event) => setFlattenPool(event.target.value)} disabled={flattenMutation.isPending} className="h-9 w-full rounded-md border border-input bg-card px-3 text-sm">{(poolsQuery.data?.items ?? []).filter((pool) => pool.state === "active").map((pool) => <option key={pool.name} value={pool.name}>{pool.name} · {pool.type}</option>)}</select></div>
          <div className="space-y-2"><Label htmlFor="storage-flatten-name">{i18nT("common.m-385fd014")}</Label><Input id="storage-flatten-name" data-testid="storage-flatten-name" value={flattenName} onChange={(event) => setFlattenName(event.target.value)} disabled={flattenMutation.isPending} /></div>
          {flattenTaskQuery.data ? (
            <div className="space-y-2 rounded-md border bg-card px-3 py-2" data-testid="storage-flatten-task" data-status={flattenTaskQuery.data.status}>
              <div className="flex flex-wrap items-center gap-2"><Badge variant={flattenTaskQuery.data.status === "succeeded" ? "success" : flattenTaskQuery.data.status === "failed" ? "destructive" : "warning"}>{flattenTaskQuery.data.status === "succeeded" ? i18nT("common.m-e99b48a2") : flattenTaskQuery.data.status === "failed" ? i18nT("common.m-3e3c8068") : i18nT("common.m-1f425b6b")}</Badge><span className="text-xs">{flattenTaskQuery.data.step}</span><span className="ml-auto text-xs tabular-nums text-muted-foreground">{flattenTaskQuery.data.progress}%</span></div>
              <Progress value={flattenTaskQuery.data.progress} />
              {flattenTaskQuery.data.error ? <p className="text-xs text-destructive">{flattenTaskQuery.data.error}</p> : null}
            </div>
          ) : null}
          {flattenError ? <p role="alert" className="rounded-md border border-destructive/30 bg-destructive/5 px-3 py-2 text-xs text-destructive">{flattenError}</p> : null}
          <p className="text-xs text-muted-foreground">{i18nT("storage.m-cb861202")}</p>
        </div>
      </Modal>
    </>
  );
}

function replaceVolumeExtension(name: string, format: StorageVolumeFormat) {
  const stem = name.replace(/\.(qcow2|raw)$/i, "");
  return `${stem || "volume"}.${format}`;
}

function saveBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}
