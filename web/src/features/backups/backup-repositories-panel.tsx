import { useState, type FormEvent } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Database, LoaderCircle, Plus, Trash2 } from "lucide-react";
import { api } from "@/api/client";
import type { BackupRepository, BackupRepositoryInput, Role } from "@/api/types";
import { ErrorState, LoadingState } from "@/components/feedback/states";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Modal } from "@/components/ui/modal";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useBackupRepositoriesQuery } from "@/features/backups/use-backups-query";
import { actionReason, errorText, formatBytes, formatTime, type BackupNotice } from "@/features/backups/backup-ui";
import { useStoragePoolsQuery } from "@/features/storage/use-storage-query";
import { queryKeys } from "@/lib/query-keys";

import { i18nT, punctuation } from "@/i18n";
export function RepositoriesPanel({ role, readOnly, onNotice }: {
  role: Role | undefined;
  readOnly: boolean;
  onNotice: (notice: BackupNotice) => void;
}) {
  const queryClient = useQueryClient();
  const repositories = useBackupRepositoriesQuery();
  const pools = useStoragePoolsQuery();
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<BackupRepository | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<BackupRepository | null>(null);
  const [form, setForm] = useState<BackupRepositoryInput>({ name: "", poolName: "", isDefault: false });
  const [error, setError] = useState("");
  const disabledReason = actionReason(role, readOnly, "admin");
  const items = repositories.data?.items ?? [];
  const activePools = (pools.data?.items ?? []).filter((pool) => pool.state === "active");
  const mutation = useMutation({
    mutationFn: (input: BackupRepositoryInput) => editing
      ? api.updateBackupRepository(editing.id, input)
      : api.createBackupRepository(input),
  });
  const deleteMutation = useMutation({ mutationFn: api.deleteBackupRepository });

  function openCreate() {
    setEditing(null);
    setForm({ name: "", poolName: activePools[0]?.name ?? "", isDefault: !items.some((item) => item.isDefault) });
    setError("");
    setFormOpen(true);
  }

  function openEdit(repository: BackupRepository) {
    setEditing(repository);
    setForm({ name: repository.name, poolName: repository.poolName, isDefault: repository.isDefault });
    setError("");
    setFormOpen(true);
  }

  async function refresh() {
    await queryClient.invalidateQueries({ queryKey: queryKeys.backups.repositories });
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    try {
      await mutation.mutateAsync(form);
      setFormOpen(false);
      await refresh();
      onNotice({ tone: "success", text: editing ? i18nT("backups.m-52015247") : i18nT("backups.m-946f826d") });
    } catch (cause) {
      setError(errorText(cause, i18nT("backups.m-0d3a6124")));
      onNotice({ tone: "error", text: errorText(cause, i18nT("backups.m-0d3a6124")) });
    }
  }

  async function remove() {
    if (!deleteTarget || deleteMutation.isPending) return;
    try {
      await deleteMutation.mutateAsync(deleteTarget.id);
      setDeleteTarget(null);
      await refresh();
      onNotice({ tone: "success", text: i18nT("backups.m-cd1df887") });
    } catch (cause) {
      onNotice({ tone: "error", text: errorText(cause, i18nT("backups.m-a1dc6b8b")) });
      setDeleteTarget(null);
    }
  }

  function closeForm() {
    if (!mutation.isPending) setFormOpen(false);
  }

  return <>
    <Card>
      <CardHeader><div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between"><div><CardTitle>{i18nT("common.m-5fcc0b13")}</CardTitle><CardDescription>{i18nT("backups.m-8895fca8")}</CardDescription></div><Button size="sm" data-testid="backup-repository-create" disabled={Boolean(disabledReason)} title={disabledReason || i18nT("common.m-490f427b")} onClick={openCreate}><Plus className="h-4 w-4" />{i18nT("backups.m-ae6728b1")}</Button></div></CardHeader>
      <CardContent className="p-0">
        {repositories.isLoading ? <LoadingState label={i18nT("backups.m-e63e357e")} /> : null}
        {repositories.isError ? <ErrorState className="m-4" message={errorText(repositories.error, i18nT("backups.m-c98c467d"))} onRetry={() => void repositories.refetch()} /> : null}
        {!repositories.isLoading && !repositories.isError && items.length === 0 ? <div className="px-5 py-16 text-center" data-testid="backup-repositories-empty"><Database className="mx-auto h-8 w-8 text-muted-foreground" /><p className="mt-3 font-medium">{i18nT("backups.m-d89d428b")}</p><p className="mt-1 text-sm text-muted-foreground">{i18nT("backups.m-ef93049f")}</p></div> : null}
        {items.length ? <Table className="min-w-[760px]"><TableHeader><TableRow><TableHead>{i18nT("common.m-1be7ae4f")}</TableHead><TableHead>{i18nT("common.m-e4e46c72")}</TableHead><TableHead>{i18nT("backups.m-a9ea2a9a")}</TableHead><TableHead>{i18nT("common.m-c8d09cf9")}</TableHead><TableHead>{i18nT("common.m-093dea88")}</TableHead><TableHead className="text-right">{i18nT("common.m-f3ea6d34")}</TableHead></TableRow></TableHeader><TableBody>{items.map((repository) => <TableRow key={repository.id} data-testid={`backup-repository-row-${repository.id}`}><TableCell className="font-medium">{repository.name}</TableCell><TableCell><Badge variant="outline">libvirt-pool</Badge></TableCell><TableCell className="font-mono text-xs">{repository.poolName}</TableCell><TableCell>{repository.isDefault ? <Badge variant="success">{i18nT("common.m-c8d09cf9")}</Badge> : <span className="text-muted-foreground">-</span>}</TableCell><TableCell className="text-xs">{formatTime(repository.updatedAt)}</TableCell><TableCell><div className="flex justify-end gap-1"><Button variant="ghost" size="sm" disabled={Boolean(disabledReason)} title={disabledReason || i18nT("backups.m-aadaf6b9")} data-testid={`backup-repository-edit-${repository.id}`} onClick={() => openEdit(repository)}>{i18nT("common.m-a7f814c0")}</Button><Button variant="ghost" size="sm" disabled={Boolean(disabledReason)} title={disabledReason || i18nT("backups.m-4d00f477")} data-testid={`backup-repository-delete-${repository.id}`} onClick={() => setDeleteTarget(repository)}><Trash2 className="h-4 w-4" />{i18nT("common.m-3755f56f")}</Button></div></TableCell></TableRow>)}</TableBody></Table> : null}</CardContent>
    </Card>
    <Modal open={formOpen} onClose={closeForm} title={editing ? i18nT("backups.m-ec9b528b") : i18nT("common.m-490f427b")} description={i18nT("backups.m-dfb547a8")} testId="backup-repository-modal" footer={<><Button variant="ghost" disabled={mutation.isPending} onClick={closeForm}>{i18nT("common.m-4d0b4688")}</Button><Button form="backup-repository-form" type="submit" disabled={mutation.isPending}>{mutation.isPending ? <LoaderCircle className="h-4 w-4 animate-spin" /> : null}{mutation.isPending ? i18nT("backups.m-15127c2c") : editing ? i18nT("common.m-60b4ae90") : i18nT("backups.m-ae6728b1")}</Button></>}>
      <form id="backup-repository-form" className="space-y-4" onSubmit={(event) => void submit(event)}>
        <div className="space-y-2"><Label htmlFor="repository-name">{i18nT("common.m-1be7ae4f")}</Label><Input id="repository-name" data-testid="backup-repository-name" value={form.name} maxLength={64} onChange={(event) => setForm({ ...form, name: event.target.value })} /></div>
        <div className="space-y-2"><Label htmlFor="repository-pool">{i18nT("backups.m-a9ea2a9a")}</Label><select id="repository-pool" data-testid="backup-repository-pool" disabled={Boolean(editing)} value={form.poolName} onChange={(event) => setForm({ ...form, poolName: event.target.value })} className="h-9 w-full rounded-md border border-input bg-card px-3 text-sm disabled:opacity-60">{editing && !activePools.some((pool) => pool.name === form.poolName) ? <option value={form.poolName}>{form.poolName}</option> : null}{activePools.map((pool) => <option key={pool.name} value={pool.name}>{i18nT("backups.m-1cd72c46", { p0: (pool.name), p1: (formatBytes(pool.availableBytes)) })}</option>)}</select></div>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={form.isDefault} onChange={(event) => setForm({ ...form, isDefault: event.target.checked })} />{i18nT("backups.m-e8cb7ceb")}</label>
        {error ? <p role="alert" className="text-xs text-destructive">{error}</p> : null}
      </form>
    </Modal>
    <Modal open={Boolean(deleteTarget)} onClose={() => { if (!deleteMutation.isPending) setDeleteTarget(null); }} title={i18nT("common.m-de4fddb8")} description={i18nT("backups.m-309c18a9")} footer={<><Button variant="ghost" disabled={deleteMutation.isPending} onClick={() => setDeleteTarget(null)}>{i18nT("common.m-4d0b4688")}</Button><Button variant="destructive" data-testid="backup-repository-delete-confirm" disabled={deleteMutation.isPending} onClick={() => void remove()}>{deleteMutation.isPending ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}{deleteMutation.isPending ? i18nT("backups.m-6f941d67") : i18nT("backups.m-3c06abe1")}</Button></>}>
      {deleteTarget ? <p className="text-sm">{i18nT("backups.m-f69d288e")} <span className="font-medium">{deleteTarget.name}</span>{punctuation("question")}</p> : null}
    </Modal>
  </>;
}
