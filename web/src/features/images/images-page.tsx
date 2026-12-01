import { useEffect, useState, type FormEvent } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { AlertTriangle, CheckCircle2, Database, HardDrive, Image as ImageIcon, Layers3, LoaderCircle, Plus, RefreshCw, ShieldCheck, Trash2, Upload } from "lucide-react";
import { api } from "@/api/client";
import type { VMImage, VMImageInput } from "@/api/types";
import { ErrorState, LoadingState } from "@/components/feedback/states";
import { PageHeader } from "@/components/layout/page-header";
import { AlertDialog, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useSessionQuery } from "@/features/auth/use-session";
import { imagesQueryKey, useImagesQuery } from "@/features/images/use-images-query";
import { useStoragePoolsQuery, useStorageVolumesQuery } from "@/features/storage/use-storage-query";
import { queryKeys } from "@/lib/query-keys";
import { formatBytes } from "@/lib/utils";

import { currentLocale, i18nT, i18nTN } from "@/i18n";
const timeFormatter = new Intl.DateTimeFormat(currentLocale(), {
  year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hour12: false,
});

type ImageForm = {
  name: string;
  description: string;
  pool: string;
  volume: string;
  osFamily: string;
  osName: string;
  architecture: string;
};

const initialForm: ImageForm = {
  name: "", description: "", pool: "", volume: "", osFamily: "linux", osName: "", architecture: "x86_64",
};

const minImageBytes = 1 << 20;
const maxImageBytes = 256 * 1024 ** 3;

type ImageFormMode = "register" | "upload";

function formatTime(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : timeFormatter.format(date);
}

function imageError(cause: unknown, fallback: string) {
  return cause instanceof Error && cause.message ? cause.message : fallback;
}

export function ImagesPage() {
  const session = useSessionQuery();
  const queryClient = useQueryClient();
  const query = useImagesQuery();
  const poolsQuery = useStoragePoolsQuery();
  const [formOpen, setFormOpen] = useState(false);
  const [formMode, setFormMode] = useState<ImageFormMode>("register");
  const [form, setForm] = useState<ImageForm>(initialForm);
  const [uploadFile, setUploadFile] = useState<File | null>(null);
  const [notice, setNotice] = useState<{ tone: "success" | "error"; text: string } | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<VMImage | null>(null);
  const activePools = (poolsQuery.data?.items ?? []).filter((pool) => pool.state === "active");
  const volumesQuery = useStorageVolumesQuery(form.pool || activePools[0]?.name || "");
  const volumes = (volumesQuery.data?.items ?? []).filter((volume) => {
    const format = (volume.format || "").toLowerCase();
    return format === "qcow2" || format === "raw" || /\.(qcow2|raw|img)$/i.test(volume.name);
  });
  const images = query.data?.items ?? [];
  const readOnly = Boolean(session.data?.readOnly);
  const viewer = session.data?.user.role === "viewer";
  const canManage = Boolean(session.data) && !readOnly && !viewer;
  const disabledReason = readOnly ? i18nT("common.m-c3efee76") : viewer ? i18nT("images.m-ba526955") : "";

  useEffect(() => {
    if (form.pool || !activePools.length) return;
    const preferred = activePools.find((pool) => pool.name === "default") ?? activePools[0];
    setForm((current) => ({ ...current, pool: preferred.name }));
  }, [activePools, form.pool]);

  const registerMutation = useMutation({
    mutationFn: (input: VMImageInput) => api.registerImage(input),
    onSuccess: (image) => {
      setNotice({ tone: "success", text: i18nT("images.m-7bd787ce", { p0: (image.name) }) });
      setForm(initialForm);
      setFormOpen(false);
      void queryClient.invalidateQueries({ queryKey: imagesQueryKey });
    },
    onError: (cause) => setNotice({ tone: "error", text: imageError(cause, i18nT("images.m-5ec3e704")) }),
  });

  const uploadMutation = useMutation({
    mutationFn: async () => {
      if (!uploadFile) throw new Error(i18nT("images.m-c09da489"));
      if (!/\.(qcow2|raw)$/i.test(uploadFile.name)) throw new Error(i18nT("images.m-88389842"));
      if (uploadFile.size < minImageBytes || uploadFile.size > maxImageBytes) {
        throw new Error(i18nT("images.m-ed066940", { p0: (formatBytes(minImageBytes)), p1: (formatBytes(maxImageBytes)) }));
      }
      const uploaded = await api.uploadStorageVolume(form.pool, uploadFile);
      try {
        return await api.registerImage({
          name: form.name.trim(), description: form.description.trim(), pool: form.pool,
          volume: uploaded.name, osFamily: form.osFamily.trim(), osName: form.osName.trim(), architecture: form.architecture.trim(),
        });
      } catch (cause) {
        try {
          await api.deleteStorageVolume(form.pool, uploaded.name);
          throw cause;
        } catch (cleanupCause) {
          if (cleanupCause === cause) throw cause;
          throw new Error(i18nT("images.m-62ee9d31", { p0: (imageError(cause, i18nT("common.m-5d8b41ec"))), p1: (uploaded.name) }));
        }
      }
    },
    onSuccess: (image) => {
      setNotice({ tone: "success", text: i18nT("images.m-d9989d20", { p0: (image.name) }) });
      setForm(initialForm);
      setUploadFile(null);
      setFormOpen(false);
      void queryClient.invalidateQueries({ queryKey: imagesQueryKey });
      void queryClient.invalidateQueries({ queryKey: queryKeys.storage.root });
    },
    onError: (cause) => setNotice({ tone: "error", text: imageError(cause, i18nT("images.m-3158224b")) }),
  });

  const refreshMutation = useMutation({
    mutationFn: (image: VMImage) => api.refreshImage(image.id),
    onSuccess: (image) => {
      setNotice({ tone: "success", text: i18nT("images.m-a32743a9", { p0: (image.name) }) });
      void queryClient.invalidateQueries({ queryKey: imagesQueryKey });
    },
    onError: (cause) => setNotice({ tone: "error", text: imageError(cause, i18nT("images.m-3f941ae1")) }),
  });

  const deleteMutation = useMutation({
    mutationFn: (image: VMImage) => api.deleteImage(image.id),
    onSuccess: (_, image) => {
      setDeleteTarget(null);
      setNotice({ tone: "success", text: i18nT("images.m-03fab5a4", { p0: (image.name) }) });
      void queryClient.invalidateQueries({ queryKey: imagesQueryKey });
    },
    onError: (cause) => setNotice({ tone: "error", text: imageError(cause, i18nT("images.m-039a4df2")) }),
  });

  function update<K extends keyof ImageForm>(key: K, value: ImageForm[K]) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  function selectVolume(name: string) {
    const volume = volumes.find((item) => item.name === name);
    setForm((current) => ({
      ...current,
      volume: name,
      name: current.name || name.replace(/\.(qcow2|raw|img)$/i, ""),
      osName: current.osName,
      description: current.description,
      ...(volume?.format ? { description: current.description } : {}),
    }));
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setNotice(null);
    if (formMode === "upload") {
      uploadMutation.mutate();
      return;
    }
    registerMutation.mutate({
      name: form.name.trim(), description: form.description.trim(), pool: form.pool,
      volume: form.volume, osFamily: form.osFamily.trim(), osName: form.osName.trim(), architecture: form.architecture.trim(),
    });
  }

  function openCreate(mode: ImageFormMode) {
    setFormMode(mode);
    setForm({ ...initialForm, pool: activePools[0]?.name ?? "" });
    setUploadFile(null);
    setFormOpen(true);
    setNotice(null);
  }

  return (
    <div data-testid="images-page">
      <PageHeader
        title={i18nT("common.m-3349c876")}
        breadcrumb={i18nT("images.m-0e359a50")}
        description={i18nT("images.m-b5d0e3a7")}
        actions={<div className="flex flex-wrap gap-2"><Button variant="outline" data-testid="image-upload-toggle" onClick={() => openCreate("upload")} disabled={!canManage} title={canManage ? undefined : disabledReason}><Upload className="h-4 w-4" />{i18nT("images.m-db010a9f")}</Button><Button data-testid="image-create-toggle" onClick={() => openCreate("register")} disabled={!canManage} title={canManage ? undefined : disabledReason}><Plus className="h-4 w-4" />{i18nT("images.m-a51d4c22")}</Button></div>}
      />

      <div className="mb-4 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
        <Badge variant="outline"><Layers3 className="h-3 w-3" />{i18nT("common.m-3b6ef811")} <span data-testid="image-total">{images.length}</span> {i18nT("images.m-3ab694c8")}</Badge>
        <Badge variant="outline">{i18nT("images.m-e6dfdc18")}</Badge>
        <Badge variant="outline">{i18nT("images.m-29b40771")}</Badge>
        {readOnly || viewer ? <span className="text-warning" data-testid="image-read-only-notice">{i18nT("images.m-354c88f8", { p0: (disabledReason) })}</span> : null}
      </div>

      {notice ? <p role="status" data-testid="image-notice" className={notice.tone === "success" ? "mb-4 flex items-center gap-2 rounded-md border border-success/30 bg-success/5 px-3 py-2 text-sm text-success" : "mb-4 rounded-md border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive"}>{notice.tone === "success" ? <CheckCircle2 className="h-4 w-4" /> : null}{notice.text}</p> : null}

      {formOpen ? (
        <Card className="mb-4" data-testid="image-form-card">
          <CardHeader>
            <CardTitle className="flex items-center gap-2"><ImageIcon className="h-4 w-4 text-primary" />{formMode === "upload" ? i18nT("images.m-c9a87dc3") : i18nT("images.m-36a73f2f")}</CardTitle>
            <CardDescription>{formMode === "upload" ? i18nT("images.m-3be149e6") : i18nT("images.m-a64b7536")}</CardDescription>
          </CardHeader>
          <CardContent>
            <form className="space-y-4" onSubmit={submit} data-testid="image-form">
              <div className="grid gap-4 md:grid-cols-2">
                <div className="space-y-2"><Label htmlFor="image-name">{i18nT("images.m-61baed84")}</Label><Input id="image-name" data-testid="image-name" value={form.name} onChange={(event) => update("name", event.target.value)} placeholder="ubuntu-24.04-cloud" required maxLength={64} /></div>
                <div className="space-y-2"><Label htmlFor="image-pool">{i18nT("common.m-6440c615")}</Label><select id="image-pool" data-testid="image-pool" value={form.pool} onChange={(event) => { update("pool", event.target.value); update("volume", ""); }} className="h-9 w-full rounded-md border border-input bg-card px-3 text-sm">{!activePools.length ? <option value="">{poolsQuery.isLoading ? i18nT("common.m-b7684fcb") : i18nT("common.m-8d3c11cd")}</option> : null}{activePools.map((pool) => <option key={pool.uuid || pool.name} value={pool.name}>{pool.name} · {pool.targetPath || i18nT("common.m-d7f5c050")}</option>)}</select></div>
                {formMode === "upload" ? (
                  <div className="space-y-2">
                    <Label htmlFor="image-upload-file">{i18nT("images.m-5608bdd3")}</Label>
                    <Input id="image-upload-file" data-testid="image-upload-file" type="file" accept=".qcow2,.raw" required onChange={(event) => {
                      const file = event.target.files?.[0] ?? null;
                      setUploadFile(file);
                      if (file) {
                        setForm((current) => ({
                          ...current,
                          volume: file.name,
                          name: current.name.trim() || file.name.replace(/\.(qcow2|raw)$/i, ""),
                        }));
                      }
                    }} className="h-9 py-1 text-xs" />
                    <p className="text-xs text-muted-foreground">{uploadFile ? `${uploadFile.name} · ${formatBytes(uploadFile.size)}` : i18nT("images.m-87616ef9")}</p>
                  </div>
                ) : (
                  <div className="space-y-2"><Label htmlFor="image-volume">{i18nT("images.m-bc75fc7f")}</Label><select id="image-volume" data-testid="image-volume" value={form.volume} onChange={(event) => selectVolume(event.target.value)} required className="h-9 w-full rounded-md border border-input bg-card px-3 text-sm"><option value="">{volumesQuery.isLoading ? i18nT("common.m-5dbf2308") : i18nT("images.m-07be1db4")}</option>{volumes.map((volume) => <option key={volume.path || volume.name} value={volume.name}>{volume.name} · {formatBytes(volume.capacityBytes)}</option>)}</select></div>
                )}
                <div className="space-y-2"><Label htmlFor="image-description">{i18nT("common.m-412f54dc")}</Label><Input id="image-description" value={form.description} onChange={(event) => update("description", event.target.value)} placeholder="Ubuntu 24.04 LTS Cloud Image" maxLength={512} /></div>
                <div className="space-y-2"><Label htmlFor="image-os-family">{i18nT("images.m-8fdfc080")}</Label><Input id="image-os-family" value={form.osFamily} onChange={(event) => update("osFamily", event.target.value)} placeholder="linux" maxLength={32} /></div>
                <div className="space-y-2"><Label htmlFor="image-os-name">{i18nT("images.m-7f6c6925")}</Label><Input id="image-os-name" value={form.osName} onChange={(event) => update("osName", event.target.value)} placeholder="Ubuntu 24.04 LTS" maxLength={64} /></div>
                <div className="space-y-2"><Label htmlFor="image-architecture">{i18nT("common.m-ad929e51")}</Label><Input id="image-architecture" value={form.architecture} onChange={(event) => update("architecture", event.target.value)} placeholder="x86_64" maxLength={32} /></div>
              </div>
              <div className="flex flex-wrap gap-2"><Button type="submit" data-testid="image-submit" disabled={(formMode === "upload" ? uploadMutation.isPending : registerMutation.isPending) || !form.name.trim() || !form.pool || (formMode === "upload" ? !uploadFile : !form.volume)}>{formMode === "upload" ? (uploadMutation.isPending ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />) : (registerMutation.isPending ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />)}{formMode === "upload" ? (uploadMutation.isPending ? i18nT("images.m-4730d8c0") : i18nT("images.m-e3c20e75")) : i18nT("common.m-8883f8b1")}</Button><Button type="button" variant="outline" onClick={() => setFormOpen(false)} disabled={uploadMutation.isPending || registerMutation.isPending}>{i18nT("common.m-4d0b4688")}</Button></div>
            </form>
          </CardContent>
        </Card>
      ) : null}

      <Card>
        <CardHeader><CardTitle className="flex items-center gap-2"><Database className="h-4 w-4 text-primary" />{i18nT("images.m-877f98ef")}</CardTitle><CardDescription>{i18nT("images.m-817f3fa5")}</CardDescription></CardHeader>
        <CardContent className="p-0">
          {query.isLoading ? <LoadingState label={i18nT("images.m-a4fb49ad")} /> : null}
          {query.isError ? <ErrorState message={query.error instanceof Error ? query.error.message : i18nT("images.m-378e2256")} onRetry={() => void query.refetch()} className="m-4" /> : null}
          {!query.isLoading && !query.isError && images.length === 0 ? <div className="px-5 py-16 text-center" data-testid="image-empty"><ImageIcon className="mx-auto h-7 w-7 text-muted-foreground" /><p className="mt-3 text-sm font-medium">{i18nT("common.m-d7c684f0")}</p><p className="mt-1 text-xs text-muted-foreground">{i18nT("images.m-adda7ac1")}</p></div> : null}
          {images.length ? <Table className="min-w-[1080px]">
            <TableHeader><TableRow><TableHead>{i18nT("common.m-e64cd655")}</TableHead><TableHead>{i18nT("common.m-c63f79e6")}</TableHead><TableHead>{i18nT("common.m-9d2601c8")}</TableHead><TableHead>{i18nT("common.m-5ca390fc")}</TableHead><TableHead>{i18nT("common.m-7c30099b")}</TableHead><TableHead>SHA-256</TableHead><TableHead>{i18nT("common.m-093dea88")}</TableHead><TableHead className="text-right">{i18nT("common.m-f3ea6d34")}</TableHead></TableRow></TableHeader>
            <TableBody>{images.map((image) => (
              <TableRow key={image.id} data-testid={`image-row-${image.id}`}>
                <TableCell><p className="font-medium">{image.name}</p><p className="max-w-64 truncate text-xs text-muted-foreground">{image.description || i18nT("common.m-2070d97c")}</p></TableCell>
                <TableCell className="text-xs"><p className="flex items-center gap-1"><HardDrive className="h-3 w-3" />{image.pool}</p><p className="max-w-48 truncate font-mono text-[10px] text-muted-foreground" title={image.volume}>{image.volume}</p></TableCell>
                <TableCell><Badge variant="outline">{image.format}</Badge></TableCell>
                <TableCell className="whitespace-nowrap text-xs"><p>{formatBytes(image.capacityBytes)}</p><p className="text-muted-foreground">{i18nT("images.m-c4fd8007", { p0: (formatBytes(image.allocationBytes)) })}</p></TableCell>
                <TableCell className="text-xs"><p>{image.osName || "-"}</p><p className="text-muted-foreground">{image.osFamily || "unknown"} · {image.architecture || "-"}</p></TableCell>
                <TableCell><p className="max-w-40 truncate font-mono text-[10px]" title={image.sha256 || i18nT("images.m-8ef272bb")}>{image.sha256 ? `${image.sha256.slice(0, 16)}…` : i18nT("images.m-0141035a")}</p><p className="text-[10px] text-muted-foreground">{image.sha256 ? <span className="inline-flex items-center gap-1"><ShieldCheck className="h-3 w-3" />{i18nT("images.m-2611508a")}</span> : i18nT("images.m-b9a299e7")}</p></TableCell>
                <TableCell className="whitespace-nowrap text-xs text-muted-foreground">{formatTime(image.updatedAt)}</TableCell>
                <TableCell><div className="flex justify-end gap-1"><Button variant="outline" size="sm" data-testid={`image-refresh-${image.id}`} disabled={!canManage || refreshMutation.isPending} title={canManage ? i18nT("images.m-22163cad") : disabledReason} onClick={() => refreshMutation.mutate(image)}>{i18nTN("common.m-71b7678f", { p0: (refreshMutation.isPending && refreshMutation.variables?.id === image.id ? <LoaderCircle className="h-3.5 w-3.5 animate-spin" /> : <RefreshCw className="h-3.5 w-3.5" />) })}</Button><Button variant="outline" size="sm" data-testid={`image-delete-${image.id}`} disabled={!canManage || deleteMutation.isPending} title={canManage ? i18nT("images.m-8c715da1") : disabledReason} onClick={() => setDeleteTarget(image)}><Trash2 className="h-3.5 w-3.5" />{i18nT("images.m-2f752c00")}</Button></div></TableCell>
              </TableRow>
            ))}</TableBody>
          </Table> : null}
        </CardContent>
      </Card>

      <div className="mt-4 flex items-start gap-2 rounded-md border bg-muted/25 px-3 py-2 text-xs text-muted-foreground"><AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" /><p>{i18nT("images.m-d7dece1c")}</p></div>

      <AlertDialog open={Boolean(deleteTarget)} onOpenChange={(open) => { if (!open) setDeleteTarget(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader><AlertDialogTitle>{i18nT("images.m-33db6903")}</AlertDialogTitle><AlertDialogDescription>{i18nT("images.m-6117a969", { p0: (deleteTarget?.name), p1: (deleteTarget?.volume) })}</AlertDialogDescription></AlertDialogHeader>
          <AlertDialogFooter><AlertDialogCancel>{i18nT("common.m-4d0b4688")}</AlertDialogCancel><Button variant="destructive" data-testid="confirm-delete-image" disabled={!deleteTarget || deleteMutation.isPending} onClick={() => { if (deleteTarget) deleteMutation.mutate(deleteTarget); }}>{i18nTN("common.m-5f7c1714", { p0: (deleteMutation.isPending ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />) })}</Button></AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
