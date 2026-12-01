import { useState, type FormEvent } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { AlertTriangle, Camera, CheckCircle2, LoaderCircle, Plus, RotateCcw, Trash2 } from "lucide-react";
import { ApiError, api } from "@/api/client";
import type { VMSnapshotCreateInput } from "@/api/types";
import { ErrorState, LoadingState } from "@/components/feedback/states";
import { StatusBadge } from "@/components/feedback/status-badge";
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
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { overviewQueryKey } from "@/features/overview/use-overview-query";
import { useVMSnapshotsQuery, vmQueryKey, vmSnapshotsQueryKey } from "@/features/vms/use-vm-query";
import { queryKeys } from "@/lib/query-keys";

import { currentLocale, i18nT, i18nTN } from "@/i18n";
const snapshotTimeFormatter = new Intl.DateTimeFormat(currentLocale(), {
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  hour12: false,
});

function formatSnapshotTime(seconds: number) {
  if (!seconds) return "-";
  const date = new Date(seconds * 1000);
  return Number.isNaN(date.getTime()) ? "-" : snapshotTimeFormatter.format(date);
}

function initialForm(): VMSnapshotCreateInput {
  return { name: "", description: "", quiesce: false };
}

export function VMSnapshotsCard({ uuid, canMutate, disabledReason }: {
  uuid: string;
  canMutate: boolean;
  disabledReason: string;
}) {
  const queryClient = useQueryClient();
  const snapshotsQuery = useVMSnapshotsQuery(uuid);
  const [createOpen, setCreateOpen] = useState(false);
  const [form, setForm] = useState<VMSnapshotCreateInput>(initialForm);
  const [formError, setFormError] = useState("");
  const [notice, setNotice] = useState<{ tone: "success" | "error"; text: string } | null>(null);
  const [revertTarget, setRevertTarget] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<string | null>(null);
  const [actionError, setActionError] = useState("");

  function invalidateSnapshots() {
    void queryClient.invalidateQueries({ queryKey: vmSnapshotsQueryKey(uuid) });
  }

  const createMutation = useMutation({
    mutationFn: (input: VMSnapshotCreateInput) => api.createVMSnapshot(uuid, input),
    onSuccess: (snapshot) => {
      setNotice({ tone: "success", text: i18nT("vms.m-bce57512", { p0: (snapshot.name) }) });
      setFormError("");
      setCreateOpen(false);
      setForm(initialForm());
      invalidateSnapshots();
    },
    onError: (cause) => {
      setFormError(cause instanceof ApiError ? cause.message : i18nT("vms.m-8c3add30"));
    },
  });

  const revertMutation = useMutation({
    mutationFn: (name: string) => api.revertVMSnapshot(uuid, name),
    onSuccess: (_result, name) => {
      setNotice({ tone: "success", text: i18nT("vms.m-48c571f5", { p0: (name) }) });
      setRevertTarget(null);
      setActionError("");
      invalidateSnapshots();
      void queryClient.invalidateQueries({ queryKey: vmQueryKey(uuid) });
      void queryClient.invalidateQueries({ queryKey: queryKeys.vms.root });
      void queryClient.invalidateQueries({ queryKey: overviewQueryKey });
    },
    onError: (cause) => {
      setActionError(cause instanceof ApiError ? cause.message : i18nT("vms.m-ceee9a39"));
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (name: string) => api.deleteVMSnapshot(uuid, name),
    onSuccess: (_result, name) => {
      setNotice({ tone: "success", text: i18nT("vms.m-50635700", { p0: (name) }) });
      setDeleteTarget(null);
      setActionError("");
      invalidateSnapshots();
    },
    onError: (cause) => {
      setActionError(cause instanceof ApiError ? cause.message : i18nT("vms.m-98c3fef3"));
    },
  });

  function submitCreate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canMutate) return;
    const name = form.name.trim();
    if (!name) {
      setFormError(i18nT("vms.m-77f0b207"));
      return;
    }
    if (!/^[A-Za-z0-9][A-Za-z0-9_.-]{0,63}$/.test(name)) {
      setFormError(i18nT("vms.m-6290c03c"));
      return;
    }
    if ((form.description ?? "").length > 1024) {
      setFormError(i18nT("vms.m-5e0b3e1f"));
      return;
    }
    setFormError("");
    setNotice(null);
    createMutation.mutate({ name, description: form.description?.trim(), quiesce: form.quiesce === true });
  }

  const snapshots = snapshotsQuery.data?.items ?? [];

  return (
    <>
      <Card className="mt-4" data-testid="vm-snapshots-card">
        <CardHeader>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <CardTitle>{i18nT("common.m-83caf1ba")}</CardTitle>
              <CardDescription>{i18nT("vms.m-467532e7")}</CardDescription>
            </div>
            <Button
              type="button"
              size="sm"
              variant="outline"
              data-testid="vm-snapshot-create-toggle"
              disabled={!canMutate || createMutation.isPending}
              title={disabledReason || i18nT("vms.m-5d92b078")}
              onClick={() => { setCreateOpen((open) => !open); setFormError(""); setNotice(null); }}
            >
              <Plus className="h-4 w-4" />{i18nT("common.m-82f545bd")} </Button>
          </div>
        </CardHeader>

        {createOpen && canMutate ? (
          <form onSubmit={submitCreate} className="border-y bg-muted/20 p-4" data-testid="vm-snapshot-create-form">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="vm-snapshot-name">{i18nT("vms.m-83ae8f09")}</Label>
                <Input id="vm-snapshot-name" value={form.name} onChange={(event) => setForm((current) => ({ ...current, name: event.target.value }))} placeholder={i18nT("vms.m-aa235f08")} autoComplete="off" />
              </div>
              <div className="space-y-2">
                <Label htmlFor="vm-snapshot-description">{i18nT("vms.m-552d7f37")}</Label>
                <Input id="vm-snapshot-description" value={form.description} onChange={(event) => setForm((current) => ({ ...current, description: event.target.value }))} placeholder={i18nT("vms.m-2ca61655")} autoComplete="off" />
              </div>
            </div>
            <label className="mt-3 flex items-start gap-3 rounded-md border bg-background p-3 text-sm">
              <input
                aria-label={i18nT("vms.m-7dcce593")}
                data-testid="vm-snapshot-quiesce"
                type="checkbox"
                className="mt-0.5 h-4 w-4"
                checked={form.quiesce === true}
                onChange={(event) => setForm((current) => ({ ...current, quiesce: event.target.checked }))}
              />
              <span>
                <span className="block font-medium">{i18nT("vms.m-8c087d65")}</span>
                <span className="mt-0.5 block text-xs text-muted-foreground">{i18nT("vms.m-c1610555")}</span>
              </span>
            </label>
            <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
              <p className="text-xs text-muted-foreground">{i18nT("vms.m-1eb31a7f")}</p>
              <div className="flex items-center gap-2">
                <Button type="button" variant="ghost" size="sm" onClick={() => { setCreateOpen(false); setFormError(""); }}>{i18nT("common.m-4d0b4688")}</Button>
                <Button type="submit" size="sm" data-testid="vm-snapshot-create-submit" disabled={createMutation.isPending}>
                  {createMutation.isPending ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Camera className="h-4 w-4" />}
                  {createMutation.isPending ? i18nT("common.m-8c6348dc") : i18nT("common.m-82f545bd")}
                </Button>
              </div>
            </div>
            {formError ? (
              <p role="alert" className="mt-3 flex items-center gap-2 rounded-md border border-destructive/30 bg-destructive/5 px-3 py-2 text-xs text-destructive">
                <AlertTriangle className="h-3.5 w-3.5" />{formError}
              </p>
            ) : null}
          </form>
        ) : null}

        {notice ? (
          <div className={`border-b px-4 py-2 text-xs ${notice.tone === "success" ? "bg-success/10 text-success" : "bg-destructive/5 text-destructive"}`} role="status" data-testid="vm-snapshot-notice">
            <span className="inline-flex items-center gap-2">{notice.tone === "success" ? <CheckCircle2 className="h-3.5 w-3.5" /> : <AlertTriangle className="h-3.5 w-3.5" />}{notice.text}</span>
          </div>
        ) : null}

        <CardContent className="p-0">
          {snapshotsQuery.isLoading ? <LoadingState label={i18nT("vms.m-a3900c12")} /> : null}
          {snapshotsQuery.isError ? <ErrorState message={snapshotsQuery.error instanceof Error ? snapshotsQuery.error.message : i18nT("vms.m-bd00ddfa")} onRetry={() => void snapshotsQuery.refetch()} className="m-4" /> : null}
          {snapshotsQuery.data && snapshots.length === 0 ? <p className="p-5 text-sm text-muted-foreground" data-testid="vm-snapshot-empty">{i18nT("vms.m-769ac010")}</p> : null}
          {snapshots.length ? (
            <Table className="min-w-[800px]">
              <TableHeader><TableRow><TableHead>{i18nT("common.m-1be7ae4f")}</TableHead><TableHead>{i18nT("common.m-84e3802f")}</TableHead><TableHead>{i18nT("vms.m-3130a518")}</TableHead><TableHead>{i18nT("vms.m-25e74dce")}</TableHead><TableHead>{i18nT("common.m-f3ea6d34")}</TableHead></TableRow></TableHeader>
              <TableBody>
                {snapshots.map((snapshot) => (
                  <TableRow key={snapshot.name} data-testid={`vm-snapshot-row-${snapshot.name}`}>
                    <TableCell>
                      <p className="font-medium">{snapshot.name}</p>
                      <p className="max-w-80 truncate text-xs text-muted-foreground" title={snapshot.description}>{snapshot.description || i18nT("common.m-2070d97c")}</p>
                    </TableCell>
                    <TableCell className="whitespace-nowrap text-xs text-muted-foreground">{formatSnapshotTime(snapshot.createdAt)}</TableCell>
                    <TableCell><StatusBadge state={snapshot.state} /></TableCell>
                    <TableCell>{snapshot.current ? <Badge variant="success">{i18nT("vms.m-25e74dce")}</Badge> : <span className="text-xs text-muted-foreground">-</span>}</TableCell>
                    <TableCell>
                      <div className="flex items-center gap-1">
                        <Button type="button" variant="ghost" size="icon-sm" data-testid={`vm-snapshot-revert-${snapshot.name}`} aria-label={i18nT("vms.m-c4c93324", { p0: (snapshot.name) })} disabled={!canMutate || revertMutation.isPending} title={canMutate ? i18nT("vms.m-4df40949") : disabledReason} onClick={() => { setActionError(""); setRevertTarget(snapshot.name); }}>
                          <RotateCcw className="h-4 w-4" />
                        </Button>
                        <Button type="button" variant="ghost" size="icon-sm" data-testid={`vm-snapshot-delete-${snapshot.name}`} aria-label={i18nT("vms.m-c02a65e2", { p0: (snapshot.name) })} disabled={!canMutate || deleteMutation.isPending} title={canMutate ? i18nT("vms.m-b9fb8eb1") : disabledReason} onClick={() => { setActionError(""); setDeleteTarget(snapshot.name); }}>
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : null}
        </CardContent>
      </Card>

      <AlertDialog open={revertTarget !== null} onOpenChange={(open) => { if (!open) { setRevertTarget(null); setActionError(""); } }}>
        <AlertDialogContent data-testid="vm-snapshot-revert-dialog">
          <AlertDialogHeader>
            <AlertDialogTitle>{i18nT("vms.m-ef8928da")}</AlertDialogTitle>
            <AlertDialogDescription>{i18nT("vms.m-8a12308c")} <span className="font-medium text-foreground">{revertTarget}</span> {i18nT("vms.m-03ecc84d")}</AlertDialogDescription>
          </AlertDialogHeader>
          {actionError ? <p role="alert" className="rounded-md border border-destructive/30 bg-destructive/5 px-3 py-2 text-xs text-destructive">{actionError}</p> : null}
          <AlertDialogFooter>
            <AlertDialogCancel>{i18nT("common.m-4d0b4688")}</AlertDialogCancel>
            <Button data-testid="vm-snapshot-confirm-revert" disabled={revertMutation.isPending} onClick={() => { if (!revertTarget) return; setActionError(""); revertMutation.mutate(revertTarget); }}>
              {i18nTN("vms.m-e57cfc81", { p0: (revertMutation.isPending ? <LoaderCircle className="h-4 w-4 animate-spin" /> : null) })} </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={deleteTarget !== null} onOpenChange={(open) => { if (!open) { setDeleteTarget(null); setActionError(""); } }}>
        <AlertDialogContent data-testid="vm-snapshot-delete-dialog">
          <AlertDialogHeader>
            <AlertDialogTitle>{i18nT("vms.m-389bb39f")}</AlertDialogTitle>
            <AlertDialogDescription>{i18nT("vms.m-3dbe9e18")} <span className="font-medium text-foreground">{deleteTarget}</span> {i18nT("vms.m-02935b8c")}</AlertDialogDescription>
          </AlertDialogHeader>
          {actionError ? <p role="alert" className="rounded-md border border-destructive/30 bg-destructive/5 px-3 py-2 text-xs text-destructive">{actionError}</p> : null}
          <AlertDialogFooter>
            <AlertDialogCancel>{i18nT("common.m-4d0b4688")}</AlertDialogCancel>
            <Button variant="destructive" data-testid="vm-snapshot-confirm-delete" disabled={deleteMutation.isPending} onClick={() => { if (!deleteTarget) return; setActionError(""); deleteMutation.mutate(deleteTarget); }}>
              {i18nTN("common.m-d70560b3", { p0: (deleteMutation.isPending ? <LoaderCircle className="h-4 w-4 animate-spin" /> : null) })} </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
