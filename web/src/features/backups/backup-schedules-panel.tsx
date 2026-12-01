import { useEffect, useState, type FormEvent } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { CalendarClock, LoaderCircle, Plus, Trash2 } from "lucide-react";
import { api } from "@/api/client";
import type { BackupRepository, BackupSchedule, BackupScheduleInput, Role } from "@/api/types";
import { ErrorState, LoadingState } from "@/components/feedback/states";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Modal } from "@/components/ui/modal";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useBackupRepositoriesQuery, useBackupSchedulesQuery } from "@/features/backups/use-backups-query";
import { useVMsQuery } from "@/features/vms/use-vms-query";
import { actionReason, errorText, formatTime, type BackupNotice } from "@/features/backups/backup-ui";
import { queryKeys } from "@/lib/query-keys";


import { i18nT, i18nTN } from "@/i18n";
import { localizeServerText } from "@/i18n/server-text";
export function SchedulesPanel({ role, readOnly, onTask, onNotice }: {
  role: Role | undefined;
  readOnly: boolean;
  onTask: (taskID: string, label: string) => void;
  onNotice: (notice: BackupNotice) => void;
}) {
  const queryClient = useQueryClient();
  const query = useBackupSchedulesQuery("");
  const repositories = useBackupRepositoriesQuery();
  const vmsQuery = useVMsQuery("", "", true);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<BackupSchedule | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<BackupSchedule | null>(null);
  const disabledReason = actionReason(role, readOnly, "create");
  const items = query.data?.items ?? [];
  const eligibleVMs = (vmsQuery.data?.items ?? []).filter((vm) => vm.persistent);
  const toggleMutation = useMutation({
    mutationFn: (schedule: BackupSchedule) => api.updateBackupSchedule(schedule.id, {
      repositoryId: schedule.repositoryId,
      name: schedule.name,
      intervalHours: schedule.intervalHours,
      scheduleMode: schedule.scheduleMode ?? "interval",
      dailyTime: schedule.dailyTime || "02:00",
      retentionCount: schedule.retentionCount,
      retentionDays: schedule.retentionDays,
      enabled: !schedule.enabled,
    }),
  });
  const runMutation = useMutation({ mutationFn: api.runBackupSchedule });
  const deleteMutation = useMutation({ mutationFn: api.deleteBackupSchedule });

  async function refresh() { await queryClient.invalidateQueries({ queryKey: queryKeys.backups.schedules("") }); }
  async function toggle(schedule: BackupSchedule) {
    try {
      await toggleMutation.mutateAsync(schedule);
      await refresh();
      onNotice({ tone: "success", text: schedule.enabled ? i18nT("backups.m-d45a8146") : i18nT("backups.m-84a490e8") });
    } catch (cause) {
      onNotice({ tone: "error", text: errorText(cause, i18nT("backups.m-f8fbc471")) });
    }
  }
  async function run(schedule: BackupSchedule) {
    try {
      const task = await runMutation.mutateAsync(schedule.id);
      await refresh();
      onTask(task.id, i18nT("backups.m-887294b8"));
    } catch (cause) {
      onNotice({ tone: "error", text: errorText(cause, i18nT("backups.m-7957e694")) });
    }
  }
  async function remove() {
    if (!deleteTarget || deleteMutation.isPending) return;
    try {
      await deleteMutation.mutateAsync(deleteTarget.id);
      setDeleteTarget(null);
      await refresh();
      onNotice({ tone: "success", text: i18nT("backups.m-56d384e8") });
    } catch (cause) {
      onNotice({ tone: "error", text: errorText(cause, i18nT("backups.m-b64f473c")) });
    }
  }
  return <>
    <Card>
      <CardHeader>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between"><div><CardTitle>{i18nT("backups.m-5374438f")}</CardTitle><CardDescription>{i18nT("backups.m-fc3e00d2")}</CardDescription></div><Button size="sm" data-testid="backup-schedule-create" disabled={Boolean(disabledReason)} title={disabledReason || i18nT("backups.m-353c2625")} onClick={() => { setEditing(null); setFormOpen(true); }}><Plus className="h-4 w-4" />{i18nT("backups.m-399c90fe")}</Button></div>
      </CardHeader>
      <CardContent className="p-0">
        {query.isLoading ? <LoadingState label={i18nT("backups.m-46f68f21")} /> : null}
        {query.isError ? <ErrorState className="m-4" message={errorText(query.error, i18nT("backups.m-e8c1162c"))} onRetry={() => void query.refetch()} /> : null}
        {!query.isLoading && !query.isError && items.length === 0 ? <div className="px-5 py-16 text-center" data-testid="backup-schedules-empty"><CalendarClock className="mx-auto h-8 w-8 text-muted-foreground" /><p className="mt-3 font-medium">{i18nT("backups.m-a013d042")}</p><p className="mt-1 text-sm text-muted-foreground">{i18nT("backups.m-6a2aad13")}</p></div> : null}
        {items.length ? <Table className="min-w-[1050px]"><TableHeader><TableRow><TableHead>{i18nT("backups.m-1ef5bbe4")}</TableHead><TableHead>{i18nT("backups.m-33b52730")}</TableHead><TableHead>{i18nT("common.m-d046ac70")}</TableHead><TableHead>{i18nT("common.m-373074f4")}</TableHead><TableHead>{i18nT("backups.m-d3d6d238")}</TableHead><TableHead>{i18nT("common.m-62e951a6")}</TableHead><TableHead className="text-right">{i18nT("common.m-f3ea6d34")}</TableHead></TableRow></TableHeader><TableBody>{items.map((schedule) => <TableRow key={schedule.id} data-testid={`backup-schedule-row-${schedule.id}`}>
          <TableCell><p className="font-medium">{schedule.name}</p><p className="text-xs text-muted-foreground">{schedule.vmName || schedule.vmUuid} · {schedule.repositoryName || schedule.targetPool}</p></TableCell>
          <TableCell>{schedule.scheduleMode === "daily" ? i18nT("common.m-a876d15e", { p0: (schedule.dailyTime || "02:00") }) : i18nT("backups.m-53201b1b", { p0: (schedule.intervalHours) })}</TableCell>
          <TableCell>{i18nT("common.m-93d22d94", { p0: (schedule.retentionCount) })}{schedule.retentionDays ? i18nT("backups.m-e28f2d70", { p0: (schedule.retentionDays) }) : ""}</TableCell>
          <TableCell className="whitespace-nowrap text-xs">{formatTime(schedule.nextRunAt)}</TableCell>
          <TableCell><span className="text-xs">{formatTime(schedule.lastRunAt)}</span>{schedule.lastError ? <p className="mt-1 max-w-56 truncate text-xs text-destructive" title={localizeServerText(schedule.lastError, i18nT("common.m-539830fd"))}>{localizeServerText(schedule.lastError, i18nT("common.m-539830fd"))}</p> : null}</TableCell>
          <TableCell><Badge variant={schedule.enabled ? "success" : "secondary"}>{schedule.enabled ? i18nT("common.m-25d28431") : i18nT("common.m-fcbae46b")}</Badge></TableCell>
          <TableCell><div className="flex flex-wrap justify-end gap-1">
            <Button variant="ghost" size="sm" data-testid={`backup-schedule-edit-${schedule.id}`} disabled={Boolean(disabledReason)} title={disabledReason || i18nT("backups.m-c2e7e96e")} onClick={() => { setEditing(schedule); setFormOpen(true); }}>{i18nT("common.m-a7f814c0")}</Button>
            <Button variant="ghost" size="sm" data-testid={`backup-schedule-toggle-${schedule.id}`} disabled={Boolean(disabledReason) || (toggleMutation.isPending && toggleMutation.variables?.id === schedule.id)} title={disabledReason || (schedule.enabled ? i18nT("backups.m-49447197") : i18nT("backups.m-7f921809"))} onClick={() => void toggle(schedule)}>{toggleMutation.isPending && toggleMutation.variables?.id === schedule.id ? <LoaderCircle className="h-4 w-4 animate-spin" /> : null}{schedule.enabled ? i18nT("common.m-130448bc") : i18nT("common.m-d4e9ca3d")}</Button>
            <Button variant="ghost" size="sm" data-testid={`backup-schedule-run-${schedule.id}`} disabled={Boolean(disabledReason) || (runMutation.isPending && runMutation.variables === schedule.id)} title={disabledReason || i18nT("backups.m-02da3376")} onClick={() => void run(schedule)}>{i18nTN("backups.m-65d52434", { p0: (runMutation.isPending && runMutation.variables === schedule.id ? <LoaderCircle className="h-4 w-4 animate-spin" /> : null) })}</Button>
            <Button variant="ghost" size="sm" data-testid={`backup-schedule-delete-${schedule.id}`} disabled={Boolean(disabledReason)} title={disabledReason || i18nT("backups.m-02fe5379")} onClick={() => setDeleteTarget(schedule)}><Trash2 className="h-4 w-4" />{i18nT("common.m-3755f56f")}</Button>
          </div></TableCell>
        </TableRow>)}</TableBody></Table> : null}</CardContent>
    </Card>
    <ScheduleFormModal open={formOpen} onClose={() => setFormOpen(false)} editing={editing} repositories={repositories.data?.items ?? []} vms={eligibleVMs} onSaved={async () => { setFormOpen(false); await refresh(); onNotice({ tone: "success", text: editing ? i18nT("backups.m-bdcc97b8") : i18nT("backups.m-0a1c2ac8") }); }} onError={(cause) => onNotice({ tone: "error", text: errorText(cause, i18nT("backups.m-6e7b1a33")) })} />
    <Modal open={Boolean(deleteTarget)} onClose={() => { if (!deleteMutation.isPending) setDeleteTarget(null); }} title={i18nT("backups.m-eff18763")} description={i18nT("backups.m-6a434fd1")} footer={<><Button variant="ghost" disabled={deleteMutation.isPending} onClick={() => setDeleteTarget(null)}>{i18nT("common.m-4d0b4688")}</Button><Button variant="destructive" data-testid="backup-schedule-delete-confirm" disabled={deleteMutation.isPending} onClick={() => void remove()}>{deleteMutation.isPending ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}{deleteMutation.isPending ? i18nT("backups.m-6f941d67") : i18nT("backups.m-3c06abe1")}</Button></>}>
      {deleteTarget ? <p className="text-sm">{i18nT("backups.m-3c06abe1")} <span className="font-medium">{deleteTarget.name}</span>{i18nT("backups.m-b5134401", { p0: (deleteTarget.vmName || deleteTarget.vmUuid) })}</p> : null}
    </Modal>
  </>;
}

function ScheduleFormModal({ open, onClose, editing, repositories, vms, onSaved, onError }: {
  open: boolean;
  onClose: () => void;
  editing: BackupSchedule | null;
  repositories: BackupRepository[];
  vms: Array<{ uuid: string; name: string }>;
  onSaved: () => Promise<void>;
  onError: (cause: unknown) => void;
}) {
  const [form, setForm] = useState<BackupScheduleInput>({ vmUuid: "", repositoryId: "", name: "", intervalHours: 24, scheduleMode: "interval", dailyTime: "02:00", retentionCount: 7, retentionDays: 30, enabled: true });
  const [error, setError] = useState("");
  const mutation = useMutation({
    mutationFn: (input: BackupScheduleInput) => editing
      ? api.updateBackupSchedule(editing.id, input)
      : api.createBackupSchedule(input),
  });
  useEffect(() => {
    if (!open) return;
    if (editing) setForm({ vmUuid: editing.vmUuid, repositoryId: editing.repositoryId, name: editing.name, intervalHours: editing.intervalHours, scheduleMode: editing.scheduleMode ?? "interval", dailyTime: editing.dailyTime || "02:00", retentionCount: editing.retentionCount, retentionDays: editing.retentionDays, enabled: editing.enabled });
    else setForm({ vmUuid: vms[0]?.uuid ?? "", repositoryId: repositories.find((item) => item.isDefault)?.id ?? repositories[0]?.id ?? "", name: "", intervalHours: 24, scheduleMode: "interval", dailyTime: "02:00", retentionCount: 7, retentionDays: 30, enabled: true });
    setError("");
  }, [editing, open, repositories, vms]);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!form.vmUuid || !form.repositoryId || !form.name.trim()) { setError(i18nT("backups.m-d229e6cd")); return; }
    try {
      await mutation.mutateAsync({ ...form, name: form.name.trim() });
      await onSaved();
    } catch (cause) {
      setError(errorText(cause, i18nT("backups.m-6e7b1a33")));
      onError(cause);
    }
  }
  function close() { if (!mutation.isPending) onClose(); }
  return <Modal open={open} onClose={close} title={editing ? i18nT("backups.m-4f26181d") : i18nT("backups.m-9951c7ad")} description={i18nT("backups.m-f705643b")} testId="backup-schedule-modal" footer={<><Button variant="ghost" disabled={mutation.isPending} onClick={close}>{i18nT("common.m-4d0b4688")}</Button><Button form="backup-schedule-form" type="submit" disabled={mutation.isPending}>{mutation.isPending ? <LoaderCircle className="h-4 w-4 animate-spin" /> : null}{mutation.isPending ? i18nT("backups.m-15127c2c") : editing ? i18nT("common.m-60b4ae90") : i18nT("backups.m-bddda94d")}</Button></>}>
    <form id="backup-schedule-form" className="space-y-4" onSubmit={(event) => void submit(event)}>
      <div className="space-y-2"><Label htmlFor="schedule-vm">{i18nT("common.m-5aeca041")}</Label><select id="schedule-vm" data-testid="backup-schedule-vm" disabled={Boolean(editing)} value={form.vmUuid} onChange={(event) => setForm({ ...form, vmUuid: event.target.value })} className="h-9 w-full rounded-md border border-input bg-card px-3 text-sm disabled:opacity-60">{vms.map((vm) => <option key={vm.uuid} value={vm.uuid}>{vm.name}</option>)}</select></div>
      <div className="space-y-2"><Label htmlFor="schedule-name">{i18nT("backups.m-d58b881c")}</Label><Input id="schedule-name" data-testid="backup-schedule-name" value={form.name} maxLength={32} onChange={(event) => setForm({ ...form, name: event.target.value })} placeholder={i18nT("backups.m-f3fed7cc")} /></div>
      <div className="space-y-2"><Label htmlFor="schedule-repository">{i18nT("common.m-5fcc0b13")}</Label><select id="schedule-repository" data-testid="backup-schedule-repository" value={form.repositoryId} onChange={(event) => setForm({ ...form, repositoryId: event.target.value })} className="h-9 w-full rounded-md border border-input bg-card px-3 text-sm">{repositories.map((repository) => <option key={repository.id} value={repository.id}>{repository.name} · {repository.poolName}</option>)}</select></div>
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-2"><Label htmlFor="schedule-mode">{i18nT("common.m-067b6d57")}</Label><select id="schedule-mode" data-testid="backup-schedule-mode" value={form.scheduleMode} onChange={(event) => setForm({ ...form, scheduleMode: event.target.value === "daily" ? "daily" : "interval" })} className="h-9 w-full rounded-md border border-input bg-card px-3 text-sm"><option value="interval">{i18nT("common.m-3118c325")}</option><option value="daily">{i18nT("common.m-dff912bb")}</option></select></div>
        {form.scheduleMode === "daily"
          ? <div className="space-y-2"><Label htmlFor="schedule-daily-time">{i18nT("common.m-0fc08140")}</Label><Input id="schedule-daily-time" data-testid="backup-schedule-daily-time" type="time" value={form.dailyTime} onChange={(event) => setForm({ ...form, dailyTime: event.target.value })} /></div>
          : <div className="space-y-2"><Label htmlFor="schedule-interval">{i18nT("backups.m-df62e678")}</Label><Input id="schedule-interval" data-testid="backup-schedule-interval" type="number" min={1} max={168} value={form.intervalHours} onChange={(event) => setForm({ ...form, intervalHours: Number(event.target.value) })} /></div>}
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-2"><Label htmlFor="schedule-retention">{i18nT("backups.m-2f756396")}</Label><Input id="schedule-retention" data-testid="backup-schedule-retention" type="number" min={1} max={50} value={form.retentionCount} onChange={(event) => setForm({ ...form, retentionCount: Number(event.target.value) })} /></div>
        <div className="space-y-2"><Label htmlFor="schedule-days">{i18nT("backups.m-154913ab")}</Label><Input id="schedule-days" data-testid="backup-schedule-days" type="number" min={0} max={3650} value={form.retentionDays} onChange={(event) => setForm({ ...form, retentionDays: Number(event.target.value) })} /></div>
      </div>
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={form.enabled} onChange={(event) => setForm({ ...form, enabled: event.target.checked })} />{i18nT("backups.m-99655831")}</label>
      <p className="rounded-md bg-muted/40 p-3 text-xs text-muted-foreground">{i18nT("backups.m-a7607081")}</p>
      {error ? <p role="alert" className="text-xs text-destructive">{error}</p> : null}
    </form>
  </Modal>;
}
