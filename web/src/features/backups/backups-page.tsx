import { useEffect, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  Archive, CalendarClock, CheckCircle2, ChevronLeft, ChevronRight, Database,
  Download, HardDrive, LoaderCircle, Plus, RefreshCw, RotateCcw, ShieldCheck, Trash2, TriangleAlert, Upload,
} from "lucide-react";
import { api, backupExportUrl } from "@/api/client";
import type { Backup, BackupStatus } from "@/api/types";
import { MetricCard } from "@/components/data/metric-card";
import { ErrorState, LoadingState } from "@/components/feedback/states";
import { PageHeader } from "@/components/layout/page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Modal } from "@/components/ui/modal";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useSessionQuery } from "@/features/auth/use-session";
import { CreateBackupModal, RestoreBackupModal, VerifyBackupModal } from "@/features/backups/backup-dialogs";
import { BackupActions, BackupDetail } from "@/features/backups/backup-list";
import { RepositoriesPanel } from "@/features/backups/backup-repositories-panel";
import { SchedulesPanel } from "@/features/backups/backup-schedules-panel";
import {
  actionReason, backupPageSize, backupStatusMeta, errorText, formatBytes, formatTime,
  verifyMeta, type BackupNotice, type BackupTab,
} from "@/features/backups/backup-ui";
import {
  useBackupRepositoriesQuery, useBackupSummaryQuery, useBackupsQuery,
} from "@/features/backups/use-backups-query";
import { useTaskQuery } from "@/features/tasks/use-tasks-query";
import { useVMsQuery } from "@/features/vms/use-vms-query";
import { queryKeys } from "@/lib/query-keys";
import { cn } from "@/lib/utils";

import { i18nT, punctuation } from "@/i18n";
import { localizeServerText } from "@/i18n/server-text";
export function BackupsPage() {
  const session = useSessionQuery();
  const queryClient = useQueryClient();
  const [tab, setTab] = useState<BackupTab>("backups");
  const [status, setStatus] = useState<BackupStatus | "">("");
  const [repositoryFilter, setRepositoryFilter] = useState("");
  const [page, setPage] = useState(1);
  const [createOpen, setCreateOpen] = useState(false);
  const [detail, setDetail] = useState<Backup | null>(null);
  const [verifyTarget, setVerifyTarget] = useState<Backup | null>(null);
  const [restoreTarget, setRestoreTarget] = useState<Backup | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Backup | null>(null);
  const [deleteConfirm, setDeleteConfirm] = useState("");
  const [exportingID, setExportingID] = useState<string | null>(null);
  const [importOpen, setImportOpen] = useState(false);
  const [importFile, setImportFile] = useState<File | null>(null);
  const [importName, setImportName] = useState("");
  const [importRepositoryID, setImportRepositoryID] = useState("");
  const [notice, setNotice] = useState<BackupNotice | null>(null);
  const [activeTaskID, setActiveTaskID] = useState<string | null>(null);
  const [taskLabel, setTaskLabel] = useState(i18nT("common.m-3172b317"));

  const role = session.data?.user.role;
  const readOnly = Boolean(session.data?.readOnly);
  const backupsQuery = useBackupsQuery({ status, repositoryId: repositoryFilter, page, pageSize: backupPageSize }, tab === "backups");
  const summaryQuery = useBackupSummaryQuery();
  const repositoriesQuery = useBackupRepositoriesQuery();
  const vmsQuery = useVMsQuery("", "", Boolean(session.data) && createOpen);
  const activeTask = useTaskQuery(activeTaskID);
  const pinMutation = useMutation({
    mutationFn: ({ id, pinned }: { id: string; pinned: boolean }) => api.pinBackup(id, { pinned }),
  });
  const deleteMutation = useMutation({ mutationFn: api.deleteBackup });
  const importMutation = useMutation({
    mutationFn: ({ file, name, repositoryId }: { file: File; name: string; repositoryId: string }) => api.importBackup(file, { name, repositoryId }),
    onSuccess: (backup) => {
      setImportOpen(false);
      setImportFile(null);
      setImportName("");
      setImportRepositoryID("");
      setNotice({ tone: "success", text: i18nT("backups.m-f250f847", { p0: (backup.name) }) });
      void queryClient.invalidateQueries({ queryKey: queryKeys.backups.root });
      void queryClient.invalidateQueries({ queryKey: queryKeys.storage.pools });
    },
    onError: (cause) => setNotice({ tone: "error", text: errorText(cause, i18nT("backups.m-120be971")) }),
  });
  const backups = backupsQuery.data?.items ?? [];
  const repositories = repositoriesQuery.data?.items ?? [];
  const total = backupsQuery.data?.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / backupPageSize));
  const summary = summaryQuery.data;

  useEffect(() => {
    const task = activeTask.data;
    if (!task || !["succeeded", "failed", "interrupted"].includes(task.status)) return;
    setActiveTaskID(null);
    if (task.status === "succeeded") {
      setNotice({ tone: "success", text: i18nT("backups.m-cb4883c0", { p0: (taskLabel) }) });
    } else {
      setNotice({ tone: "error", text: i18nT("backups.m-05c9b020", { p0: (taskLabel), p1: (localizeServerText(task.error || task.step, i18nT("common.m-539830fd"))) }) });
    }
    void queryClient.invalidateQueries({ queryKey: queryKeys.backups.root });
    void queryClient.invalidateQueries({ queryKey: queryKeys.storage.pools });
    void queryClient.invalidateQueries({ queryKey: queryKeys.tasks.root });
    void queryClient.invalidateQueries({ queryKey: queryKeys.vms.root });
  }, [activeTask.data, queryClient, taskLabel]);

  function beginTask(taskID: string, label: string) {
    setTaskLabel(label);
    setActiveTaskID(taskID);
    setNotice(null);
  }

  async function togglePin(backup: Backup) {
    try {
      await pinMutation.mutateAsync({ id: backup.id, pinned: !backup.pinned });
      setNotice({ tone: "success", text: backup.pinned ? i18nT("backups.m-2fc5b72d") : i18nT("backups.m-7d031ad6") });
      await queryClient.invalidateQueries({ queryKey: queryKeys.backups.root });
    } catch (cause) {
      setNotice({ tone: "error", text: errorText(cause, i18nT("backups.m-96672002")) });
    }
  }

  async function deleteBackup() {
    if (!deleteTarget || deleteMutation.isPending) return;
    try {
      const task = await deleteMutation.mutateAsync(deleteTarget.id);
      setDeleteTarget(null);
      beginTask(task.id, i18nT("common.m-749438d2"));
    } catch (cause) {
      setNotice({ tone: "error", text: errorText(cause, i18nT("backups.m-f7872475")) });
    }
  }

  function exportBackup(backup: Backup) {
    if (exportingID) return;
    setExportingID(backup.id);
    setNotice(null);
    const anchor = document.createElement("a");
    anchor.href = backupExportUrl(backup.id);
    anchor.rel = "noopener";
    document.body.append(anchor);
    anchor.click();
    anchor.remove();
    setNotice({ tone: "success", text: i18nT("backups.m-1dda620e", { p0: (backup.name) }) });
    setExportingID(null);
  }

  return (
    <>
      <PageHeader
        title={i18nT("common.m-b031a149")}
        breadcrumb={i18nT("backups.m-b118083c")}
        description={i18nT("backups.m-9910cdf3")}
        actions={<Button variant="outline" size="sm" disabled={backupsQuery.isFetching} onClick={() => void queryClient.invalidateQueries({ queryKey: queryKeys.backups.root })}><RefreshCw className={cn("h-4 w-4", backupsQuery.isFetching && "animate-spin")} />{i18nT("common.m-38108eaa")}</Button>}
      />

      <div className="mb-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard label={i18nT("backups.m-1186aee6")} value={summary?.total ?? 0} hint={i18nT("backups.m-419a93f7")} icon={Archive} testId="backup-total" />
        <MetricCard label={i18nT("backups.m-62c328e8")} value={summary?.completed ?? 0} hint={i18nT("backups.m-96f1b4fd")} icon={CheckCircle2} tone="success" testId="backup-completed" />
        <MetricCard label={i18nT("backups.m-cc533869")} value={formatBytes(summary?.totalBytes ?? 0)} hint={i18nT("backups.m-700c4407")} icon={HardDrive} tone="neutral" testId="backup-size" />
        <MetricCard label={i18nT("backups.m-9ffcc16d")} value={`${summary?.failed ?? 0} / ${summary?.running ?? 0}`} hint={i18nT("backups.m-971842bf")} icon={TriangleAlert} tone="warning" testId="backup-attention" />
      </div>

      {notice ? <p role="status" data-testid="backup-notice" className={cn("mb-4 rounded-md border px-3 py-2 text-sm", notice.tone === "success" ? "border-success/30 bg-success/10 text-success" : "border-destructive/30 bg-destructive/5 text-destructive")}>{notice.text}</p> : null}
      {activeTaskID ? <p role="status" data-testid="backup-task-progress" className="mb-4 flex items-center gap-2 rounded-md border bg-muted/40 px-3 py-2 text-sm"><LoaderCircle className="h-4 w-4 animate-spin text-primary" />{taskLabel}{punctuation("label")}{localizeServerText(activeTask.data?.step, i18nT("backups.m-4252d9be"))} {activeTask.data ? `${activeTask.data.progress}%` : ""}</p> : null}

      <div className="mb-4 flex flex-wrap items-center gap-2" role="tablist" aria-label={i18nT("backups.m-fb5c5d00")}>
        {[
          { id: "backups" as const, label: i18nT("backups.m-a3a5fa16"), icon: Archive },
          { id: "schedules" as const, label: i18nT("backups.m-39901524"), icon: CalendarClock },
          { id: "repositories" as const, label: i18nT("common.m-5fcc0b13"), icon: Database },
        ].map((item) => {
          const Icon = item.icon;
          return <Button key={item.id} role="tab" aria-selected={tab === item.id} variant={tab === item.id ? "default" : "outline"} size="sm" data-testid={`backup-tab-${item.id}`} onClick={() => setTab(item.id)}><Icon className="h-4 w-4" />{item.label}</Button>;
        })}
        {tab === "backups" ? <div className="flex flex-wrap items-center gap-2 sm:ml-auto">
          <Button variant="outline" size="sm" data-testid="backup-import-open" disabled={Boolean(actionReason(role, readOnly, "create"))} title={actionReason(role, readOnly, "create") || i18nT("backups.m-85a625ac")} onClick={() => setImportOpen(true)}><Upload className="h-4 w-4" />{i18nT("backups.m-6db2ecd9")}</Button>
          <Button size="sm" data-testid="backup-create-open" disabled={Boolean(actionReason(role, readOnly, "create"))} title={actionReason(role, readOnly, "create") || i18nT("backups.m-8f97d100")} onClick={() => setCreateOpen(true)}><Plus className="h-4 w-4" />{i18nT("common.m-f4587bf8")}</Button>
        </div> : null}
      </div>

      {tab === "backups" ? (
        <Card>
          <CardHeader>
            <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
              <div>
                <CardTitle>{i18nT("backups.m-a3a5fa16")}</CardTitle>
                <CardDescription>{i18nT("backups.m-4d24004b")}</CardDescription>
              </div>
              <div className="flex flex-col gap-2 sm:flex-row">
                <select aria-label={i18nT("backups.m-2014ea07")} data-testid="backup-status-filter" value={status} onChange={(event) => { setStatus(event.target.value as BackupStatus | ""); setPage(1); }} className="h-9 rounded-md border border-input bg-card px-3 text-sm shadow-sm">
                  <option value="">{i18nT("common.m-1a4c26d9")}</option>
                  <option value="completed">{i18nT("common.m-e99b48a2")}</option>
                  <option value="running">{i18nT("common.m-9581738b")}</option>
                  <option value="failed">{i18nT("common.m-3e3c8068")}</option>
                  <option value="interrupted">{i18nT("common.m-8dd5ad76")}</option>
                  <option value="delete_failed">{i18nT("common.m-72250c59")}</option>
                </select>
                <select aria-label={i18nT("backups.m-ff4da9c9")} value={repositoryFilter} onChange={(event) => { setRepositoryFilter(event.target.value); setPage(1); }} className="h-9 rounded-md border border-input bg-card px-3 text-sm shadow-sm">
                  <option value="">{i18nT("backups.m-1c62dc0d")}</option>
                  {repositories.map((repository) => <option key={repository.id} value={repository.id}>{repository.name}</option>)}
                </select>
              </div>
            </div>
          </CardHeader>
          <CardContent className="p-0">
            {backupsQuery.isLoading ? <LoadingState label={i18nT("backups.m-fd88560f")} /> : null}
            {backupsQuery.isError ? <ErrorState className="m-4" message={errorText(backupsQuery.error, i18nT("backups.m-8d101804"))} onRetry={() => void backupsQuery.refetch()} /> : null}
            {!backupsQuery.isLoading && !backupsQuery.isError && backups.length === 0 ? (
              <div className="px-5 py-16 text-center" data-testid="backups-empty">
                <Archive className="mx-auto h-8 w-8 text-muted-foreground" />
                <p className="mt-3 font-medium">{i18nT("backups.m-9ca0f48a")}</p>
                <p className="mt-1 text-sm text-muted-foreground">{i18nT("backups.m-1befdc55")}</p>
              </div>
            ) : null}
            {backups.length ? (
              <Table className="min-w-[1120px]">
                <TableHeader><TableRow><TableHead>{i18nT("backups.m-8de695f2")}</TableHead><TableHead>{i18nT("common.m-62e951a6")}</TableHead><TableHead>{i18nT("common.m-fd20702c")}</TableHead><TableHead>{i18nT("backups.m-3f855ef6")}</TableHead><TableHead>{i18nT("common.m-20feecea")}</TableHead><TableHead>{i18nT("common.m-84e3802f")}</TableHead><TableHead className="text-right">{i18nT("common.m-f3ea6d34")}</TableHead></TableRow></TableHeader>
                <TableBody>{backups.map((backup) => (
                  <TableRow key={backup.id} data-testid={`backup-row-${backup.id}`}>
                    <TableCell>
                      <p className="max-w-64 truncate font-medium" title={backup.name}>{backup.name}</p>
                      <p className="mt-0.5 text-xs text-muted-foreground">{backup.vmName} · {backup.id.slice(0, 12)}</p>
                    </TableCell>
                    <TableCell><Badge variant={backupStatusMeta[backup.status].tone}>{backupStatusMeta[backup.status].label}</Badge></TableCell>
                    <TableCell><span className="whitespace-nowrap tabular-nums">{formatBytes(backup.totalBytes)}</span><p className="text-xs text-muted-foreground">{i18nT("backups.m-56a2f1e8", { p0: (backup.diskCount) })}</p></TableCell>
                    <TableCell><span className="whitespace-nowrap">{backup.repositoryName || backup.targetPool}</span><p className="text-xs text-muted-foreground">{backup.targetPool}</p></TableCell>
                    <TableCell><Badge variant={verifyMeta[backup.verifyStatus].tone}>{verifyMeta[backup.verifyStatus].label}</Badge>{backup.verifiedAt ? <p className="mt-1 text-[10px] text-muted-foreground">{formatTime(backup.verifiedAt)}</p> : null}</TableCell>
                    <TableCell><span className="whitespace-nowrap text-xs">{formatTime(backup.completedAt || backup.createdAt)}</span><p className="text-xs text-muted-foreground">{backup.createdBy}</p></TableCell>
                    <TableCell><BackupActions
                      backup={backup}
                      role={role}
                      readOnly={readOnly}
                      pinPending={pinMutation.isPending && pinMutation.variables?.id === backup.id}
                      exportPending={exportingID === backup.id}
                      onDetail={() => setDetail(backup)}
                      onExport={() => exportBackup(backup)}
                      onVerify={() => setVerifyTarget(backup)}
                      onRestore={() => setRestoreTarget(backup)}
                      onDelete={() => { setDeleteTarget(backup); setDeleteConfirm(""); }}
                      onPin={() => void togglePin(backup)}
                    /></TableCell>
                  </TableRow>
                ))}</TableBody>
              </Table>
            ) : null}
            {backupsQuery.data ? <div className="flex flex-col gap-2 border-t p-4 sm:flex-row sm:items-center">
              <p className="text-xs text-muted-foreground">{i18nT("backups.m-1375e616", { p0: (total) })}</p>
              <div className="flex items-center gap-2 sm:ml-auto">
                <Button variant="outline" size="sm" data-testid="backup-prev" disabled={page <= 1} onClick={() => setPage((current) => Math.max(1, current - 1))}><ChevronLeft className="h-4 w-4" />{i18nT("common.m-b41561d8")}</Button>
                <span className="text-xs text-muted-foreground">{i18nT("common.m-75ffc023", { p0: (page), p1: (totalPages) })}</span>
                <Button variant="outline" size="sm" data-testid="backup-next" disabled={page >= totalPages} onClick={() => setPage((current) => Math.min(totalPages, current + 1))}>{i18nT("common.m-67a246a3")}<ChevronRight className="h-4 w-4" /></Button>
              </div>
            </div> : null}
          </CardContent>
        </Card>
      ) : null}

      {tab === "schedules" ? <SchedulesPanel role={role} readOnly={readOnly} onTask={beginTask} onNotice={setNotice} /> : null}
      {tab === "repositories" ? <RepositoriesPanel role={role} readOnly={readOnly} onNotice={setNotice} /> : null}

      <CreateBackupModal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        repositories={repositories}
        vms={(vmsQuery.data?.items ?? []).filter((vm) => vm.persistent && (vm.state === "shutoff" || vm.state === "crashed" || vm.state === "running"))}
        onCreated={(taskID) => { setCreateOpen(false); beginTask(taskID, i18nT("common.m-f4587bf8")); }}
        onNotice={setNotice}
      />

      <Modal open={Boolean(detail)} onClose={() => setDetail(null)} title={detail?.name ?? i18nT("backups.m-1e56e217")} description={i18nT("backups.m-9236ca60")} testId="backup-detail-modal" className="max-w-3xl" footer={detail ? <>
        <Button variant="outline" size="sm" disabled={Boolean(actionReason(role, readOnly, "create")) || detail.status !== "completed" || exportingID === detail.id} title={actionReason(role, readOnly, "create") || (detail.status !== "completed" ? i18nT("backups.m-c05f97f5") : i18nT("backups.m-45e54eed"))} onClick={() => exportBackup(detail)}>{exportingID === detail.id ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}{exportingID === detail.id ? i18nT("backups.m-327d59b5") : i18nT("backups.m-56043ac3")}</Button>
        <Button variant="outline" size="sm" disabled={Boolean(actionReason(role, readOnly, "verify"))} title={actionReason(role, readOnly, "verify") || i18nT("backups.m-1427b43c")} onClick={() => { setVerifyTarget(detail); setDetail(null); }}><ShieldCheck className="h-4 w-4" />{i18nT("common.m-20feecea")}</Button>
        <Button variant="outline" size="sm" disabled={Boolean(actionReason(role, readOnly, "restore")) || detail.status !== "completed"} title={actionReason(role, readOnly, "restore") || (detail.status !== "completed" ? i18nT("backups.m-f4859430") : i18nT("backups.m-588d64b4"))} onClick={() => { setRestoreTarget(detail); setDetail(null); }}><RotateCcw className="h-4 w-4" />{i18nT("backups.m-588d64b4")}</Button>
      </> : null}>
        {detail ? <BackupDetail backup={detail} /> : null}
      </Modal>

      <VerifyBackupModal target={verifyTarget} onClose={() => setVerifyTarget(null)} onStarted={(taskID) => { setVerifyTarget(null); beginTask(taskID, i18nT("common.m-2fbace59")); }} onNotice={setNotice} />

      <RestoreBackupModal target={restoreTarget} repositories={repositories} onClose={() => setRestoreTarget(null)} onStarted={(taskID) => { setRestoreTarget(null); beginTask(taskID, i18nT("common.m-7c9225db")); }} onNotice={setNotice} />

      <Modal open={importOpen} onClose={() => { if (!importMutation.isPending) setImportOpen(false); }} title={i18nT("backups.m-6db2ecd9")} description={i18nT("backups.m-49e64295")} testId="backup-import-modal" footer={<>
        <Button variant="ghost" disabled={importMutation.isPending} onClick={() => setImportOpen(false)}>{i18nT("common.m-4d0b4688")}</Button>
        <Button data-testid="backup-import-submit" disabled={!importFile || importMutation.isPending} onClick={() => { if (importFile) importMutation.mutate({ file: importFile, name: importName, repositoryId: importRepositoryID }); }}>{importMutation.isPending ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}{importMutation.isPending ? i18nT("backups.m-f92f854b") : i18nT("backups.m-ec7a58d8")}</Button>
      </>}>
        <div className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="backup-import-file">{i18nT("backups.m-96c44074")}</Label>
            <Input id="backup-import-file" data-testid="backup-import-file" type="file" accept=".zip,application/zip" disabled={importMutation.isPending} onChange={(event) => setImportFile(event.target.files?.[0] ?? null)} />
            {importFile ? <p className="break-all text-xs text-muted-foreground">{importFile.name} · {formatBytes(importFile.size)}</p> : <p className="text-xs text-muted-foreground">{i18nT("backups.m-694bf3bd")}</p>}
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="backup-import-name">{i18nT("backups.m-b12d7b77")}</Label>
              <Input id="backup-import-name" data-testid="backup-import-name" value={importName} maxLength={64} placeholder={i18nT("backups.m-6e787b29")} onChange={(event) => setImportName(event.target.value)} disabled={importMutation.isPending} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="backup-import-repository">{i18nT("common.m-5fcc0b13")}</Label>
              <select id="backup-import-repository" data-testid="backup-import-repository" value={importRepositoryID} onChange={(event) => setImportRepositoryID(event.target.value)} disabled={importMutation.isPending} className="h-9 w-full rounded-md border border-input bg-card px-3 text-sm">
                <option value="">{i18nT("backups.m-ca890a69")}</option>
                {repositories.map((repository) => <option key={repository.id} value={repository.id}>{repository.name} · {repository.poolName}{repository.isDefault ? i18nT("backups.m-6d4f4fa1") : ""}</option>)}
              </select>
            </div>
          </div>
          <p className="rounded-md border border-warning/30 bg-warning/10 px-3 py-2 text-xs text-warning">{i18nT("backups.m-25fc4702")}</p>
        </div>
      </Modal>

      <Modal open={Boolean(deleteTarget)} onClose={() => setDeleteTarget(null)} title={i18nT("backups.m-a6eb1900")} description={i18nT("backups.m-fd27bab6")} testId="backup-delete-modal" footer={<>
        <Button variant="ghost" onClick={() => setDeleteTarget(null)}>{i18nT("common.m-4d0b4688")}</Button>
        <Button variant="destructive" data-testid="backup-delete-confirm" disabled={deleteMutation.isPending || !deleteTarget || deleteConfirm !== deleteTarget.name} onClick={() => void deleteBackup()}>{deleteMutation.isPending ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}{deleteMutation.isPending ? i18nT("backups.m-6f941d67") : i18nT("backups.m-3c06abe1")}</Button>
      </>}>
        {deleteTarget ? <div className="space-y-3">
          <div className="rounded-md border border-destructive/30 bg-destructive/5 p-3 text-sm"><p className="font-medium text-destructive">{deleteTarget.name}</p><p className="mt-1 text-xs text-muted-foreground">{i18nT("backups.m-a023ffb2", { p0: (deleteTarget.vmName), p1: (formatBytes(deleteTarget.totalBytes)), p2: (deleteTarget.diskCount) })}</p></div>
          <Label htmlFor="backup-delete-name">{i18nT("backups.m-6195e657")}</Label>
          <Input id="backup-delete-name" data-testid="backup-delete-name" value={deleteConfirm} onChange={(event) => setDeleteConfirm(event.target.value)} autoComplete="off" />
        </div> : null}
      </Modal>
    </>
  );
}
