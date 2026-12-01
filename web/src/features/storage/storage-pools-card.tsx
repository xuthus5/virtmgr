import { useState, type FormEvent } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { AlertTriangle, Info, LoaderCircle, Play, Plus, RotateCw, Square, Trash2 } from "lucide-react";
import { ApiError, api } from "@/api/client";
import type { StoragePool, StoragePoolAction, StoragePoolCreateInput, StoragePoolState } from "@/api/types";
import { AlertDialog, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { storagePoolsQueryKey } from "@/features/storage/use-storage-query";
import { queryKeys } from "@/lib/query-keys";
import { cn } from "@/lib/utils";

import { i18nT, parenthesize, i18nTN } from "@/i18n";
type CreatePoolFormState = {
  name: string;
  type: "dir" | "netfs" | "logical";
  targetPath: string;
  sourceHost: string;
  sourcePath: string;
  volumeGroup: string;
  autostart: boolean;
  start: boolean;
};

const initialCreatePoolForm: CreatePoolFormState = { name: "", type: "dir", targetPath: "", sourceHost: "", sourcePath: "", volumeGroup: "", autostart: false, start: true };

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

const actionLabels: Record<StoragePoolAction, { noun: string; done: string }> = {
  start: { noun: i18nT("common.m-ebd26da4"), done: i18nT("storage.m-0eeffdd7") },
  stop: { noun: i18nT("common.m-a17f70a8"), done: i18nT("storage.m-75dddf52") },
  refresh: { noun: i18nT("common.m-38108eaa"), done: i18nT("storage.m-58b4af27") },
};

function poolActionHint(canManage: boolean, manageDisabledReason: string, pool: StoragePool) {
  if (!canManage) return manageDisabledReason;
  if (pool.state === "active") return i18nT("storage.m-0fe2dc36");
  if (pool.state === "inactive") return i18nT("storage.m-e24de4d8");
  return i18nT("storage.m-7202240c");
}

export function StoragePoolsCard({
  pools,
  selectedPool,
  canManage,
  manageDisabledReason,
  onSelect,
  onNotice,
}: {
  pools: StoragePool[];
  selectedPool: string;
  canManage: boolean;
  manageDisabledReason: string;
  onSelect: (name: string) => void;
  onNotice: (message: string, testId: string) => void;
}) {
  const queryClient = useQueryClient();
  const [createOpen, setCreateOpen] = useState(false);
  const [createForm, setCreateForm] = useState<CreatePoolFormState>(initialCreatePoolForm);
  const [createError, setCreateError] = useState("");
  const [actionError, setActionError] = useState("");
  const [deleteTarget, setDeleteTarget] = useState<StoragePool | null>(null);
  const [deleteName, setDeleteName] = useState("");
  const [deleteError, setDeleteError] = useState("");

  async function refreshPoolViews(name?: string) {
    await queryClient.invalidateQueries({ queryKey: storagePoolsQueryKey });
    if (name) await queryClient.invalidateQueries({ queryKey: queryKeys.storage.volumes(name) });
  }

  const createMutation = useMutation({
    mutationFn: (input: StoragePoolCreateInput) => api.createStoragePool(input),
    onSuccess: async (pool) => {
      setCreateError("");
      setActionError("");
      setCreateOpen(false);
      setCreateForm(initialCreatePoolForm);
      await refreshPoolViews(pool.name);
      onSelect(pool.name);
      onNotice(i18nT("storage.m-72dc3a80", { p0: (pool.name) }), "storage-pool-success");
    },
    onError: (cause) => {
      setCreateError(cause instanceof ApiError ? cause.message : i18nT("storage.m-0880d3c4"));
    },
  });

  const actionMutation = useMutation({
    mutationFn: ({ name, action }: { name: string; action: StoragePoolAction }) => api.storagePoolAction(name, action),
    onSuccess: async (_, variables) => {
      setActionError("");
      onNotice(i18nT("storage.m-cd39519c", { p0: (variables.name), p1: (actionLabels[variables.action].done) }), "storage-pool-success");
      await refreshPoolViews(variables.name);
    },
    onError: (cause) => {
      setActionError(cause instanceof ApiError ? cause.message : i18nT("storage.m-d53e375f"));
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (name: string) => api.deleteStoragePool(name),
    onSuccess: async (_, name) => {
      setDeleteTarget(null);
      setDeleteName("");
      setDeleteError("");
      setActionError("");
      onNotice(i18nT("storage.m-ef0fffd7", { p0: (name) }), "storage-pool-success");
      await refreshPoolViews(name);
    },
    onError: (cause) => {
      setDeleteError(cause instanceof ApiError ? cause.message : i18nT("storage.m-e962de96"));
    },
  });

  function handleCreate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canManage) return;
    const targetPath = createForm.targetPath.trim();
    if (!targetPath.startsWith("/")) {
      setCreateError(i18nT("storage.m-c1c07197"));
      return;
    }
    if (createForm.type === "netfs" && (!createForm.sourceHost.trim() || !createForm.sourcePath.trim().startsWith("/"))) {
      setCreateError(i18nT("storage.m-9a3b0b16"));
      return;
    }
    if (createForm.type === "logical" && (!createForm.volumeGroup.trim() || !targetPath.startsWith("/dev/"))) {
      setCreateError(i18nT("storage.m-d10b8015"));
      return;
    }
    setCreateError("");
    createMutation.mutate({
      name: createForm.name.trim(),
      type: createForm.type,
      targetPath,
      ...(createForm.type === "netfs" ? { sourceHost: createForm.sourceHost.trim(), sourcePath: createForm.sourcePath.trim() } : {}),
      ...(createForm.type === "logical" ? { volumeGroup: createForm.volumeGroup.trim() } : {}),
      autostart: createForm.autostart,
      start: createForm.start,
    });
  }

  function runAction(pool: StoragePool, action: StoragePoolAction) {
    setActionError("");
    actionMutation.mutate({ name: pool.name, action });
  }

  function openDelete(pool: StoragePool) {
    setDeleteTarget(pool);
    setDeleteName("");
    setDeleteError("");
  }

  return (
    <>
      <Card data-testid="storage-pools-card">
        <CardHeader>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <CardTitle>{i18nT("common.m-6440c615")}</CardTitle>
              <CardDescription>{i18nT("storage.m-ad102bbb")}</CardDescription>
            </div>
            <Button
              type="button"
              size="sm"
              variant="outline"
              data-testid="storage-create-pool"
              disabled={!canManage || createMutation.isPending}
              title={canManage ? i18nT("storage.m-e8b15b19") : manageDisabledReason}
              onClick={() => { setCreateOpen((open) => !open); setCreateError(""); setActionError(""); }}
            >
              <Plus className="h-4 w-4" />{i18nT("storage.m-28aa4846")} </Button>
          </div>
        </CardHeader>
        {createOpen ? (
          <form onSubmit={handleCreate} className="border-y bg-muted/20 p-4" data-testid="storage-pool-create-form">
            <div className="grid gap-3 lg:grid-cols-3">
              <div className="space-y-2">
                <Label htmlFor="storage-pool-name">{i18nT("storage.m-e3f856ec")}</Label>
                <Input id="storage-pool-name" data-testid="storage-pool-name" value={createForm.name} onChange={(event) => setCreateForm((form) => ({ ...form, name: event.target.value }))} placeholder={i18nT("storage.m-90a4b178")} required autoComplete="off" />
              </div>
              <div className="space-y-2">
                <Label htmlFor="storage-pool-type">{i18nT("storage.m-94154251")}</Label>
                <select id="storage-pool-type" data-testid="storage-pool-type" value={createForm.type} onChange={(event) => setCreateForm((form) => ({ ...form, type: event.target.value as CreatePoolFormState["type"] }))} className="h-9 w-full rounded-md border border-input bg-card px-3 text-sm">
                  <option value="dir">{i18nT("storage.m-6ed7891f")}</option>
                  <option value="netfs">NFS{parenthesize("netfs")}</option>
                  <option value="logical">{i18nT("storage.m-42110f45")}</option>
                </select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="storage-pool-target-path">{createForm.type === "netfs" ? i18nT("storage.m-daea203a") : createForm.type === "logical" ? i18nT("storage.m-5f7b42a9") : i18nT("storage.m-f036bced")}</Label>
                <Input id="storage-pool-target-path" data-testid="storage-pool-target-path" value={createForm.targetPath} onChange={(event) => setCreateForm((form) => ({ ...form, targetPath: event.target.value }))} placeholder={createForm.type === "netfs" ? "/mnt/virtmgr-nfs" : createForm.type === "logical" ? "/dev/vg0" : "/srv/virtmgr/data"} required autoComplete="off" className="font-mono" />
              </div>
            </div>
            {createForm.type === "netfs" ? <div className="mt-3 grid gap-3 sm:grid-cols-2">
              <div className="space-y-2"><Label htmlFor="storage-pool-source-host">{i18nT("storage.m-685b5b1d")}</Label><Input id="storage-pool-source-host" data-testid="storage-pool-source-host" value={createForm.sourceHost} onChange={(event) => setCreateForm((form) => ({ ...form, sourceHost: event.target.value }))} placeholder="nfs.example.com" required autoComplete="off" /></div>
              <div className="space-y-2"><Label htmlFor="storage-pool-source-path">{i18nT("storage.m-ed165eed")}</Label><Input id="storage-pool-source-path" data-testid="storage-pool-source-path" value={createForm.sourcePath} onChange={(event) => setCreateForm((form) => ({ ...form, sourcePath: event.target.value }))} placeholder="/export/vms" required autoComplete="off" className="font-mono" /></div>
            </div> : null}
            {createForm.type === "logical" ? <div className="mt-3 space-y-2"><Label htmlFor="storage-pool-volume-group">{i18nT("storage.m-70c2e65a")}</Label><Input id="storage-pool-volume-group" data-testid="storage-pool-volume-group" value={createForm.volumeGroup} onChange={(event) => setCreateForm((form) => ({ ...form, volumeGroup: event.target.value }))} placeholder="vg0" required autoComplete="off" className="font-mono" /></div> : null}
            <div className="mt-3 flex flex-wrap items-center gap-5 text-sm">
              <label className="flex items-center gap-2" htmlFor="storage-pool-autostart">
                <input id="storage-pool-autostart" type="checkbox" checked={createForm.autostart} onChange={(event) => setCreateForm((form) => ({ ...form, autostart: event.target.checked }))} className="h-4 w-4 rounded border-input" />
                {i18nT("common.m-7f54c320")} </label>
              <label className="flex items-center gap-2" htmlFor="storage-pool-start">
                <input id="storage-pool-start" type="checkbox" checked={createForm.start} onChange={(event) => setCreateForm((form) => ({ ...form, start: event.target.checked }))} className="h-4 w-4 rounded border-input" />
                {i18nT("common.m-b4e0677a")} </label>
            </div>
            <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
              <p className="text-xs text-muted-foreground">{createForm.type === "netfs" ? i18nT("storage.m-1fa2da39") : createForm.type === "logical" ? i18nT("storage.m-bebf22b1") : i18nT("storage.m-b3e0016b")}</p>
              <div className="flex items-center gap-2">
                <Button type="button" variant="ghost" size="sm" onClick={() => { setCreateOpen(false); setCreateError(""); }}>{i18nT("common.m-4d0b4688")}</Button>
                <Button type="submit" size="sm" data-testid="storage-pool-create-submit" disabled={createMutation.isPending}>{createMutation.isPending ? i18nT("common.m-8c6348dc") : i18nT("common.m-42a7ecb2")}</Button>
              </div>
            </div>
            {createError ? <p role="alert" className="mt-3 flex items-center gap-2 rounded-md border border-destructive/30 bg-destructive/5 px-3 py-2 text-xs text-destructive"><AlertTriangle className="h-3.5 w-3.5" />{createError}</p> : null}
          </form>
        ) : null}
        {actionError ? <p role="alert" className="m-4 flex items-center gap-2 rounded-md border border-destructive/30 bg-destructive/5 px-3 py-2 text-xs text-destructive"><AlertTriangle className="h-3.5 w-3.5" />{actionError}</p> : null}
        <CardContent className="p-0">
          <Table className="min-w-[960px]">
            <TableHeader><TableRow><TableHead>{i18nT("common.m-1be7ae4f")}</TableHead><TableHead>{i18nT("common.m-e4e46c72")}</TableHead><TableHead>{i18nT("common.m-62e951a6")}</TableHead><TableHead>{i18nT("storage.m-f036bced")}</TableHead><TableHead>{i18nT("common.m-a7b8833d")}</TableHead><TableHead>{i18nT("common.m-f3ea6d34")}</TableHead></TableRow></TableHeader>
            <TableBody>
              {pools.map((pool) => {
                const active = pool.state === "active";
                const inactive = pool.state === "inactive";
                const pending = actionMutation.isPending || deleteMutation.isPending;
                const hint = canManage ? poolActionHint(canManage, manageDisabledReason, pool) : "";
                const hintID = `storage-pool-action-hint-${pool.name}`;
                return (
                  <TableRow key={pool.uuid || pool.name} className={cn("cursor-pointer", selectedPool === pool.name && "bg-primary/5")} onClick={() => onSelect(pool.name)} data-testid={`storage-pool-row-${pool.name}`}>
                    <TableCell>
                      <button type="button" className={cn("text-left font-medium hover:text-primary", selectedPool === pool.name && "text-primary")} onClick={() => onSelect(pool.name)}>
                        {pool.name}
                      </button>
                      <p className="font-mono text-[10px] text-muted-foreground">{pool.uuid || "-"}</p>
                    </TableCell>
                    <TableCell><Badge variant="outline">{pool.type || "-"}</Badge></TableCell>
                    <TableCell><Badge variant={poolStateVariant(pool.state)}>{poolStateLabel[pool.state]}</Badge></TableCell>
                    <TableCell><span className="block max-w-64 truncate font-mono text-xs text-muted-foreground" title={pool.targetPath}>{pool.targetPath || "-"}</span></TableCell>
                    <TableCell className="tabular-nums" data-testid={`storage-pool-volumes-${pool.name}`}>{pool.volumeCount}</TableCell>
                    <TableCell className="min-w-60 align-top">
                      <div className="flex flex-col gap-2" onClick={(event) => event.stopPropagation()}>
                        <div className="flex flex-wrap items-center gap-1.5">
                          {active ? (
                            <>
                              <Button type="button" variant="outline" size="sm" data-testid={`storage-pool-refresh-${pool.name}`} aria-label={i18nT("storage.m-3c44ab22", { p0: (pool.name) })} aria-describedby={hint ? hintID : undefined} title={canManage ? i18nT("storage.m-2f80dfbb") : manageDisabledReason} disabled={!canManage || pending} onClick={() => runAction(pool, "refresh")}>
                                <RotateCw className="h-3.5 w-3.5" />{i18nT("common.m-38108eaa")} </Button>
                              <Button type="button" variant="outline" size="sm" data-testid={`storage-pool-stop-${pool.name}`} aria-label={i18nT("storage.m-4e3445bc", { p0: (pool.name) })} aria-describedby={hint ? hintID : undefined} title={canManage ? i18nT("storage.m-c2f3691a") : manageDisabledReason} disabled={!canManage || pending} onClick={() => runAction(pool, "stop")}>
                                <Square className="h-3.5 w-3.5" />{i18nT("common.m-a17f70a8")} </Button>
                            </>
                          ) : null}
                          {inactive ? (
                            <>
                              <Button type="button" variant="outline" size="sm" data-testid={`storage-pool-start-${pool.name}`} aria-label={i18nT("storage.m-f8059adc", { p0: (pool.name) })} aria-describedby={hint ? hintID : undefined} title={canManage ? i18nT("storage.m-ff8c2f44") : manageDisabledReason} disabled={!canManage || pending} onClick={() => runAction(pool, "start")}>
                                <Play className="h-3.5 w-3.5" />{i18nT("common.m-ebd26da4")} </Button>
                              <Button type="button" variant="ghost" size="sm" className="text-destructive hover:bg-destructive/10 hover:text-destructive" data-testid={`storage-pool-delete-${pool.name}`} aria-label={i18nT("storage.m-f9a3a8fd", { p0: (pool.name) })} aria-describedby={hint ? hintID : undefined} title={canManage ? i18nT("storage.m-c53ba824") : manageDisabledReason} disabled={!canManage || pending} onClick={() => openDelete(pool)}>
                                <Trash2 className="h-3.5 w-3.5" />{i18nT("common.m-3755f56f")} </Button>
                            </>
                          ) : null}
                          {!active && !inactive ? <span className="text-xs text-muted-foreground">{i18nT("storage.m-58d4b2ad")}</span> : null}
                        </div>
                        {hint ? <p id={hintID} data-testid={`storage-pool-action-hint-${pool.name}`} className="flex items-start gap-1.5 text-[11px] leading-relaxed text-muted-foreground">
                          <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />{hint}
                        </p> : null}
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <AlertDialog open={deleteTarget !== null} onOpenChange={(open) => { if (!open) { setDeleteTarget(null); setDeleteError(""); } }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{i18nT("storage.m-97e18502")}</AlertDialogTitle>
            <AlertDialogDescription>
              {i18nT("storage.m-c634f02b")} <span className="font-medium text-foreground">{deleteTarget?.name}</span> {i18nT("storage.m-3b0db3ec")} </AlertDialogDescription>
          </AlertDialogHeader>
          <div className="space-y-2">
            <Label htmlFor="delete-pool-name">{i18nT("storage.m-6d6ccfc7")}</Label>
            <Input id="delete-pool-name" value={deleteName} onChange={(event) => setDeleteName(event.target.value)} placeholder={deleteTarget?.name} autoComplete="off" />
          </div>
          {deleteError ? <p className="rounded-md border border-destructive/30 bg-destructive/5 px-3 py-2 text-xs text-destructive" role="alert">{deleteError}</p> : null}
          <AlertDialogFooter>
            <AlertDialogCancel>{i18nT("common.m-4d0b4688")}</AlertDialogCancel>
            <Button variant="destructive" data-testid="confirm-delete-pool" disabled={!deleteTarget || deleteName !== deleteTarget.name || deleteMutation.isPending} onClick={() => { if (deleteTarget) deleteMutation.mutate(deleteTarget.name); }}>
              {i18nTN("common.m-d70560b3", { p0: (deleteMutation.isPending ? <LoaderCircle className="h-4 w-4 animate-spin" /> : null) })} </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
