import { useEffect, useState, type FormEvent } from "react";
import { Link } from "@tanstack/react-router";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Archive, CheckCircle2, HardDrive, LoaderCircle, ShieldAlert } from "lucide-react";
import { ApiError, api } from "@/api/client";
import type { Role, VMState } from "@/api/types";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import { useTaskQuery } from "@/features/tasks/use-tasks-query";
import { storagePoolsQueryKey, useStoragePoolsQuery } from "@/features/storage/use-storage-query";
import { canBackupVM, defaultVMBackupName, validateVMBackupDraft } from "@/features/vms/vm-backup-model";
import { queryKeys } from "@/lib/query-keys";

import { i18nT, punctuation } from "@/i18n";
import { localizeServerText } from "@/i18n/server-text";
const taskStatusLabel = {
  queued: i18nT("common.m-4dcbbcfa"),
  running: i18nT("common.m-1f425b6b"),
  succeeded: i18nT("common.m-e99b48a2"),
  failed: i18nT("common.m-3e3c8068"),
  interrupted: i18nT("common.m-8dd5ad76"),
  cancelled: i18nT("common.m-a5ffdc95"),
} as const;

export function VMBackupCard({ uuid, vmName, state, persistent, tpm, role, readOnly, disabledReason }: {
  uuid: string;
  vmName: string;
  state: VMState;
  persistent: boolean;
  tpm: boolean;
  role: Role | undefined;
  readOnly: boolean;
  disabledReason: string;
}) {
  const queryClient = useQueryClient();
  const eligible = canBackupVM(role, readOnly, persistent, state);
  const poolsQuery = useStoragePoolsQuery(eligible);
  const activePools = (poolsQuery.data?.items ?? []).filter((pool) => pool.state === "active");
  const [open, setOpen] = useState(false);
  const [name, setName] = useState(() => defaultVMBackupName(vmName));
  const [targetPool, setTargetPool] = useState("");
  const [quiesce, setQuiesce] = useState(false);
  const [formError, setFormError] = useState("");
  const [notice, setNotice] = useState<{ tone: "success" | "error"; text: string } | null>(null);
  const [taskID, setTaskID] = useState<string | null>(null);
  const taskQuery = useTaskQuery(taskID);

  useEffect(() => {
    const status = taskQuery.data?.status;
    if (status !== "succeeded" && status !== "failed") return;
    if (status === "succeeded") {
      setNotice({ tone: "success", text: i18nT("vms.m-dcfe0f99", { p0: (vmName) }) });
    } else {
      setNotice({ tone: "error", text: i18nT("vms.m-9ed361e7", { p0: (localizeServerText(taskQuery.data?.error || taskQuery.data?.step, i18nT("vms.m-0bb32f48"))) }) });
    }
    void queryClient.invalidateQueries({ queryKey: storagePoolsQueryKey });
    void queryClient.invalidateQueries({ queryKey: queryKeys.storage.volumesRoot });
    void queryClient.invalidateQueries({ queryKey: queryKeys.backups.root });
    void queryClient.invalidateQueries({ queryKey: queryKeys.tasks.root });
  }, [queryClient, taskQuery.data?.error, taskQuery.data?.status, taskQuery.data?.step, vmName]);

  const mutation = useMutation({
    mutationFn: (input: { name: string; targetPool: string; online: boolean; quiesce: boolean }) => api.createBackup({ vmUuid: uuid, ...input }),
    onSuccess: (task) => {
      setTaskID(task.id);
      setOpen(false);
      setFormError("");
      setNotice(null);
      void queryClient.invalidateQueries({ queryKey: queryKeys.tasks.root });
    },
    onError: (cause) => {
      setFormError(cause instanceof ApiError ? cause.message : i18nT("vms.m-8f96b8eb"));
    },
  });

  function toggleForm() {
    if (!eligible) return;
    setName(defaultVMBackupName(vmName));
    setTargetPool(activePools[0]?.name ?? "");
    setQuiesce(false);
    setFormError("");
    setNotice(null);
    setOpen((current) => !current);
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!eligible) return;
    const validation = validateVMBackupDraft(name, targetPool);
    if (validation) {
      setFormError(validation);
      return;
    }
    setFormError("");
    mutation.mutate({ name: name.trim(), targetPool, online: state === "running", quiesce: state === "running" && quiesce });
  }

  const disabledTitle = disabledReason || (!activePools.length && poolsQuery.data ? i18nT("vms.m-c1b3707a") : "");
  const task = taskQuery.data;
  const canOpen = eligible && !poolsQuery.isLoading && activePools.length > 0;

  return (
    <Card className="mt-4" data-testid="vm-backup-card">
      <CardHeader>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <CardTitle className="flex items-center gap-2"><Archive className="h-4 w-4 text-primary" />{state === "running" ? i18nT("vms.m-f7c0664d") : i18nT("common.m-ec61826f")}</CardTitle>
            <CardDescription>{state === "running" ? i18nT("vms.m-0b5b870d") : i18nT("vms.m-8a7f8a61")}</CardDescription>
          </div>
          <Button type="button" variant="outline" size="sm" data-testid="vm-backup-open" disabled={!canOpen || mutation.isPending} title={disabledTitle || i18nT("vms.m-d59a6ce8")} onClick={toggleForm}>
            <Archive className="h-4 w-4" />{i18nT("common.m-f4587bf8")} </Button>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {disabledReason ? <p className="flex items-center gap-2 text-xs text-muted-foreground" data-testid="vm-backup-disabled"><ShieldAlert className="h-3.5 w-3.5" />{disabledReason}{punctuation("sentence")}</p> : null}
        {eligible && poolsQuery.isError ? <p role="alert" className="rounded-md border border-destructive/30 bg-destructive/5 px-3 py-2 text-xs text-destructive">{i18nT("vms.m-95199689")}{poolsQuery.error instanceof Error ? poolsQuery.error.message : i18nT("vms.m-0bb32f48")}</p> : null}
        {eligible && !poolsQuery.isLoading && !poolsQuery.isError && activePools.length === 0 ? <p className="text-xs text-muted-foreground" data-testid="vm-backup-no-pool">{i18nT("vms.m-e9167344")}</p> : null}

        {open ? (
          <form className="rounded-lg border bg-muted/20 p-4" data-testid="vm-backup-form" onSubmit={submit}>
            <div className="grid gap-4 md:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="vm-backup-name">{i18nT("common.m-23e0e784")}</Label>
                <Input id="vm-backup-name" data-testid="vm-backup-name" value={name} onChange={(event) => setName(event.target.value)} placeholder="backup-20261108" autoComplete="off" required pattern="[A-Za-z0-9][A-Za-z0-9_.-]{0,63}" />
                <p className="text-[11px] text-muted-foreground">{i18nT("vms.m-85cf0601")}</p>
              </div>
              <div className="space-y-2">
                <Label htmlFor="vm-backup-pool">{i18nT("common.m-676c5fcf")}</Label>
                <select id="vm-backup-pool" data-testid="vm-backup-pool" value={targetPool} onChange={(event) => setTargetPool(event.target.value)} className="h-9 w-full rounded-md border border-input bg-card px-3 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring" required>
                  {activePools.map((pool) => <option key={pool.name} value={pool.name}>{pool.name} · {pool.targetPath || pool.type}</option>)}
                </select>
              </div>
              {state === "running" ? <label className="flex items-center gap-2 rounded-md border p-3 text-sm"><input type="checkbox" checked={quiesce} onChange={(event) => setQuiesce(event.target.checked)} />{i18nT("vms.m-8c4c4ed6")}</label> : null}
            </div>
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
              <p className="flex items-center gap-2 text-xs text-muted-foreground"><HardDrive className="h-3.5 w-3.5" />{i18nT("vms.m-cf7ba656")}{tpm ? i18nT("vms.m-2c44efb4") : ""}{i18nT("vms.m-161a35b7")}</p>
              <div className="flex items-center gap-2">
                <Button type="button" variant="ghost" size="sm" onClick={() => { setOpen(false); setFormError(""); }}>{i18nT("common.m-4d0b4688")}</Button>
                <Button type="submit" size="sm" data-testid="vm-backup-submit" disabled={mutation.isPending || !name.trim() || !targetPool}>
                  {mutation.isPending ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Archive className="h-4 w-4" />}
                  {mutation.isPending ? i18nT("common.m-f9a5e64f") : i18nT("common.m-bf05cce6")}
                </Button>
              </div>
            </div>
            {formError ? <p role="alert" data-testid="vm-backup-error" className="mt-3 rounded-md border border-destructive/30 bg-destructive/5 px-3 py-2 text-xs text-destructive">{formError}</p> : null}
          </form>
        ) : null}

        {notice ? <p role="status" data-testid="vm-backup-notice" className={notice.tone === "success" ? "rounded-md border border-success/30 bg-success/10 px-3 py-2 text-xs text-success" : "rounded-md border border-destructive/30 bg-destructive/5 px-3 py-2 text-xs text-destructive"}>{notice.text}</p> : null}

        {task ? (
          <div className="space-y-3 rounded-lg border bg-card px-4 py-3" data-testid="vm-backup-task" data-status={task.status}>
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant={task.status === "succeeded" ? "success" : task.status === "failed" ? "destructive" : "warning"}>
                {task.status === "succeeded" ? <CheckCircle2 className="h-3 w-3" /> : task.status === "failed" ? <ShieldAlert className="h-3 w-3" /> : <LoaderCircle className="h-3 w-3 animate-spin" />}
                {taskStatusLabel[task.status]}
              </Badge>
              <span className="text-sm font-medium">{localizeServerText(task.step, i18nT("vms.m-0bb32f48"))}</span>
              <span className="ml-auto text-xs tabular-nums text-muted-foreground">{task.progress}%</span>
            </div>
            <Progress value={task.progress} />
            {task.error ? <p className="text-xs text-destructive" data-testid="vm-backup-task-error">{localizeServerText(task.error, i18nT("common.m-539830fd"))}</p> : null}
            <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
              <span className="font-mono">{task.id}</span>
              <Link to="/backups" className="text-primary hover:underline">{i18nT("vms.m-88c5899f")}</Link>
              <Link to="/tasks" className="text-primary hover:underline">{i18nT("vms.m-cee2d4ab")}</Link>
            </div>
          </div>
        ) : null}
      </CardContent>
    </Card>
  );
}
