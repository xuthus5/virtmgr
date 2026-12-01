import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Ban, CheckCircle2, ChevronLeft, ChevronRight, CircleAlert, ListChecks, LoaderCircle, RotateCcw, Wifi, WifiOff, XCircle } from "lucide-react";
import { ApiError, api } from "@/api/client";
import type { Task, TaskStatus } from "@/api/types";
import { Badge } from "@/components/ui/badge";
import { AlertDialog, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ErrorState, LoadingState } from "@/components/feedback/states";
import { PageHeader } from "@/components/layout/page-header";
import { useSessionQuery } from "@/features/auth/use-session";
import { useTasksQuery } from "@/features/tasks/use-tasks-query";
import { queryKeys } from "@/lib/query-keys";
import { cn } from "@/lib/utils";

import { currentLocale, i18nT, i18nTN } from "@/i18n";
import { localizeServerText } from "@/i18n/server-text";
const pageSize = 20;

const statusLabels: Record<TaskStatus, string> = {
  queued: i18nT("common.m-4dcbbcfa"),
  running: i18nT("common.m-1f425b6b"),
  succeeded: i18nT("common.m-e99b48a2"),
  failed: i18nT("common.m-3e3c8068"),
  interrupted: i18nT("common.m-8dd5ad76"),
  cancelled: i18nT("common.m-a5ffdc95"),
};

const kindLabels: Record<string, string> = {
  "vm.create": i18nT("common.m-c89b297b"),
  "vm.clone": i18nT("common.m-c450d275"),
  "vm.import": i18nT("common.m-4db5eeac"),
  "vm.backup": i18nT("common.m-7ea9ecfe"),
  "vm.backup.verify": i18nT("tasks.m-a13272b2"),
  "vm.backup.restore": i18nT("common.m-d3f67d02"),
  "vm.backup.delete": i18nT("tasks.m-18f900e0"),
  "vm.disk.migrate": i18nT("common.m-150154f2"),
  "vm.delete": i18nT("common.m-69c51cf2"),
  "vm.snapshot.create": i18nT("common.m-82f545bd"),
  "vm.snapshot.revert": i18nT("common.m-2234ac2d"),
  "vm.snapshot.delete": i18nT("common.m-5b62e0a8"),
  "storage.volume.create": i18nT("common.m-19f07aad"),
  "storage.volume.upload": i18nT("tasks.m-425875bf"),
  "storage.volume.convert": i18nT("common.m-8bf028cf"),
  "storage.volume.flatten": i18nT("common.m-391d88ea"),
  "storage.volume.delete": i18nT("common.m-c4cf59f7"),
  "network.create": i18nT("common.m-719abd9a"),
  "network.start": i18nT("common.m-ff3a10da"),
  "network.stop": i18nT("common.m-ceeac839"),
  "network.delete": i18nT("common.m-8fb33fce"),
};

const targetLabels: Record<string, string> = {
  vm: i18nT("common.m-5aeca041"),
  backup: i18nT("common.m-2aadd3e0"),
  vm_snapshot: i18nT("common.m-83caf1ba"),
  storage_volume: i18nT("common.m-72dfc136"),
  vm_import: i18nT("tasks.m-2997c01f"),
  network: i18nT("common.m-e462953b"),
};

const timeFormatter = new Intl.DateTimeFormat(currentLocale(), {
  month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false,
});

function formatTime(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : timeFormatter.format(date);
}

function formatDuration(task: Task) {
  const start = new Date(task.createdAt).getTime();
  const end = new Date(task.updatedAt).getTime();
  if (Number.isNaN(start) || Number.isNaN(end) || end < start) return "-";
  const seconds = Math.round((end - start) / 1000);
  if (seconds < 60) return i18nT("tasks.m-6b0ee4ea", { p0: (seconds) });
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return i18nT("tasks.m-c3a3bc4f", { p0: (minutes), p1: (seconds % 60) });
  return i18nT("tasks.m-fce9b48a", { p0: (Math.floor(minutes / 60)), p1: (minutes % 60) });
}

function taskVMUUID(task: Task) {
  if (task.targetKind === "vm") return task.targetId;
  if (task.targetKind === "vm_snapshot") return task.targetId.split("/")[0] || undefined;
  return undefined;
}

function StatusBadge({ status }: { status: TaskStatus }) {
  const icon = status === "succeeded" ? <CheckCircle2 className="h-3 w-3" />
    : status === "failed" ? <XCircle className="h-3 w-3" />
      : status === "interrupted" || status === "cancelled" ? <Ban className="h-3 w-3" />
        : status === "queued" ? <CircleAlert className="h-3 w-3" /> : <LoaderCircle className="h-3 w-3 animate-spin" />;
  const variant = status === "succeeded" ? "success" : status === "failed" ? "destructive" : status === "running" ? "warning" : status === "cancelled" ? "secondary" : "outline";
  return <Badge variant={variant} className="whitespace-nowrap">{icon}{statusLabels[status]}</Badge>;
}

function TaskRow({ task, onRetry, retrying, onCancel, cancelling, canCancel }: { task: Task; onRetry: (task: Task) => void; retrying: boolean; onCancel: (task: Task) => void; cancelling: boolean; canCancel: boolean }) {
  const vmUUID = taskVMUUID(task);
  const taskError = localizeServerText(task.error, i18nT("common.m-539830fd"));
  const taskStep = localizeServerText(task.step, kindLabels[task.kind] ?? task.kind);
  const progressClass = task.status === "failed" ? "bg-destructive" : task.status === "succeeded" ? "bg-success" : task.status === "interrupted" || task.status === "cancelled" ? "bg-muted-foreground" : "bg-primary";
  return (
    <TableRow data-testid={`task-row-${task.id}`} data-status={task.status}>
      <TableCell>
        <p className="font-medium">{kindLabels[task.kind] ?? task.kind}</p>
        <p className="max-w-56 truncate font-mono text-[10px] text-muted-foreground" title={task.id}>{task.id}</p>
      </TableCell>
      <TableCell><StatusBadge status={task.status} /></TableCell>
      <TableCell>
        <Badge variant="outline">{targetLabels[task.targetKind] ?? task.targetKind}</Badge>
        {vmUUID ? <Link to="/vms/$uuid" params={{ uuid: vmUUID }} className="mt-1 block max-w-60 truncate font-mono text-xs text-primary hover:underline" title={task.targetId}>{task.targetId}</Link>
          : <p className="mt-1 max-w-60 truncate font-mono text-xs text-muted-foreground" title={task.targetId}>{task.targetId}</p>}
      </TableCell>
      <TableCell>
        <div className="flex items-center gap-2">
          <div className="h-1.5 w-24 overflow-hidden rounded-full bg-muted"><div className={cn("h-full rounded-full transition-[width]", progressClass)} style={{ width: `${Math.max(0, Math.min(100, task.progress))}%` }} /></div>
          <span className="w-10 text-right font-mono text-xs">{task.progress}%</span>
        </div>
        <p className="mt-1 max-w-64 truncate text-xs text-muted-foreground" title={taskError || taskStep}>{taskError || taskStep || "-"}</p>
        {task.error && task.step ? <p className="max-w-64 truncate text-[10px] text-muted-foreground" title={taskStep}>{taskStep}</p> : null}
      </TableCell>
      <TableCell><span className="font-mono text-xs">{task.actor}</span></TableCell>
      <TableCell><p className="whitespace-nowrap font-mono text-xs text-muted-foreground">{formatTime(task.updatedAt)}</p><p className="text-[10px] text-muted-foreground">{formatDuration(task)}</p></TableCell>
      <TableCell className="text-right">
        {task.cancellable ? (
          <Button variant="outline" size="sm" data-testid={`task-cancel-${task.id}`} disabled={cancelling || !canCancel} title={canCancel ? i18nT("tasks.m-c787cb0a") : i18nT("common.m-c3efee76")} onClick={() => onCancel(task)}>
            {i18nTN("tasks.m-a158cd28", { p0: (cancelling ? <LoaderCircle className="h-3.5 w-3.5 animate-spin" /> : <Ban className="h-3.5 w-3.5" />) })} </Button>
        ) : task.kind === "vm.backup" && (task.status === "failed" || task.status === "interrupted") ? (
          <Button variant="outline" size="sm" data-testid={`task-retry-${task.id}`} disabled={retrying} onClick={() => onRetry(task)}>
            {i18nTN("tasks.m-5499f656", { p0: (retrying ? <LoaderCircle className="h-3.5 w-3.5 animate-spin" /> : <RotateCcw className="h-3.5 w-3.5" />) })} </Button>
        ) : <span className="text-xs text-muted-foreground">-</span>}
      </TableCell>
    </TableRow>
  );
}

export function TasksPage() {
  const queryClient = useQueryClient();
  const session = useSessionQuery();
  const [status, setStatus] = useState<"" | TaskStatus>("");
  const [page, setPage] = useState(1);
  const [streamConnected, setStreamConnected] = useState(false);
  const [notice, setNotice] = useState<{ tone: "success" | "error"; text: string } | null>(null);
  const [retryingID, setRetryingID] = useState("");
  const [cancellingID, setCancellingID] = useState("");
  const [cancelTarget, setCancelTarget] = useState<Task | null>(null);
  const query = useTasksQuery({ status: status || undefined, page, pageSize });
  const tasks = query.data?.items ?? [];
  const total = query.data?.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const firstItem = total === 0 ? 0 : (page - 1) * pageSize + 1;
  const lastItem = Math.min(page * pageSize, total);
  const running = tasks.filter((task) => task.status === "running" || task.status === "queued").length;
  const canCancel = Boolean(session.data) && !session.data?.readOnly && session.data?.user.role !== "viewer";

  useEffect(() => {
    if (typeof EventSource === "undefined") return;
    const source = new EventSource("/api/v1/tasks/stream");
    source.addEventListener("open", () => setStreamConnected(true));
    source.addEventListener("tasks", () => {
      setStreamConnected(true);
      void queryClient.invalidateQueries({ queryKey: queryKeys.tasks.root });
    });
    source.addEventListener("error", () => setStreamConnected(false));
    return () => source.close();
  }, [queryClient]);

  const retryMutation = useMutation({
    mutationFn: (task: Task) => api.retryTask(task.id),
    onSuccess: (task) => {
      setRetryingID("");
      setNotice({ tone: "success", text: i18nT("tasks.m-99c7d35f", { p0: (task.id) }) });
      void queryClient.invalidateQueries({ queryKey: queryKeys.tasks.root });
    },
    onError: (cause, task) => {
      setRetryingID("");
      setNotice({ tone: "error", text: cause instanceof ApiError ? cause.message : i18nT("tasks.m-0a1a37a1", { p0: (task.id) }) });
    },
  });

  const cancelMutation = useMutation({
    mutationFn: (task: Task) => api.cancelTask(task.id),
    onSuccess: (task) => {
      setCancellingID("");
      setCancelTarget(null);
      setNotice({ tone: "success", text: i18nT("tasks.m-01709535", { p0: (task.id) }) });
      void queryClient.invalidateQueries({ queryKey: queryKeys.tasks.root });
    },
    onError: (cause, task) => {
      setCancellingID("");
      setCancelTarget(null);
      setNotice({ tone: "error", text: cause instanceof ApiError ? cause.message : i18nT("tasks.m-495ff8d0", { p0: (task.id) }) });
    },
  });

  function retry(task: Task) {
    setRetryingID(task.id);
    setNotice(null);
    retryMutation.mutate(task);
  }

  function cancel(task: Task) {
    setCancellingID(task.id);
    setNotice(null);
    cancelMutation.mutate(task);
  }

  return (
    <>
      <PageHeader
        title={i18nT("common.m-f692ff9e")}
        breadcrumb={i18nT("tasks.m-e80de985")}
        description={i18nT("tasks.m-6f5aa3d5")}
        actions={<div className="flex flex-wrap items-center gap-2"><Badge variant={streamConnected ? "success" : "outline"}>{streamConnected ? <Wifi className="h-3 w-3" /> : <WifiOff className="h-3 w-3" />}{streamConnected ? i18nT("tasks.m-55a7c827") : i18nT("tasks.m-e72257b8")}</Badge><Badge variant={running ? "warning" : "outline"}>{running ? <LoaderCircle className="h-3 w-3 animate-spin" /> : <CheckCircle2 className="h-3 w-3" />}{running ? i18nT("tasks.m-70a3785d", { p0: (running) }) : i18nT("tasks.m-2f953b1b")}</Badge></div>}
      />

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2"><ListChecks className="h-4 w-4 text-primary" />{i18nT("tasks.m-c9109f7b")}</CardTitle>
          <CardDescription>{i18nT("tasks.m-0d2b3816")}</CardDescription>
        </CardHeader>
        <CardContent className="p-0">
          <div className="flex flex-col gap-3 border-b p-4 md:flex-row md:items-center" data-testid="tasks-filters">
            <select aria-label={i18nT("tasks.m-4e5a9669")} data-testid="task-status-filter" value={status} onChange={(event) => { setStatus(event.target.value as "" | TaskStatus); setPage(1); }} className="h-9 rounded-md border border-input bg-card px-3 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
              <option value="">{i18nT("common.m-1a4c26d9")}</option>
              <option value="queued">{i18nT("common.m-4dcbbcfa")}</option>
              <option value="running">{i18nT("common.m-1f425b6b")}</option>
              <option value="succeeded">{i18nT("common.m-e99b48a2")}</option>
              <option value="failed">{i18nT("common.m-3e3c8068")}</option>
              <option value="interrupted">{i18nT("common.m-8dd5ad76")}</option>
              <option value="cancelled">{i18nT("common.m-a5ffdc95")}</option>
            </select>
            <p className="text-xs text-muted-foreground md:ml-auto" data-testid="tasks-total">{i18nT("tasks.m-5b100bde", { p0: (total) })}</p>
          </div>
          {notice ? <p role="status" data-testid="tasks-notice" className={notice.tone === "success" ? "border-b border-success/30 bg-success/10 px-4 py-2 text-sm text-success" : "border-b border-destructive/30 bg-destructive/5 px-4 py-2 text-sm text-destructive"}>{notice.text}</p> : null}

          {query.isLoading ? <LoadingState label={i18nT("tasks.m-98ffc767")} /> : null}
          {query.isError ? <ErrorState message={query.error instanceof Error ? query.error.message : i18nT("tasks.m-d4370a8b")} onRetry={() => void query.refetch()} className="m-4" /> : null}
          {!query.isLoading && !query.isError && tasks.length === 0 ? (
            <div className="px-5 py-16 text-center" data-testid="tasks-empty">
              <ListChecks className="mx-auto h-7 w-7 text-muted-foreground" />
              <p className="mt-3 text-sm font-medium">{i18nT("tasks.m-65a6f3a2")}</p>
              <p className="mt-1 text-xs text-muted-foreground">{i18nT("tasks.m-fae76dea")}</p>
            </div>
          ) : null}
          {tasks.length ? <Table className="min-w-[960px]">
            <TableHeader><TableRow><TableHead>{i18nT("common.m-3172b317")}</TableHead><TableHead>{i18nT("common.m-62e951a6")}</TableHead><TableHead>{i18nT("common.m-941f0831")}</TableHead><TableHead>{i18nT("common.m-acf014bf")}</TableHead><TableHead>{i18nT("common.m-ffb50d38")}</TableHead><TableHead>{i18nT("common.m-093dea88")}</TableHead><TableHead className="text-right">{i18nT("common.m-f3ea6d34")}</TableHead></TableRow></TableHeader>
            <TableBody>{tasks.map((task) => <TaskRow key={task.id} task={task} onRetry={retry} retrying={retryingID === task.id} onCancel={(target) => setCancelTarget(target)} cancelling={cancellingID === task.id} canCancel={canCancel} />)}</TableBody>
          </Table> : null}
          {query.data ? <div className="flex flex-col gap-3 border-t p-4 sm:flex-row sm:items-center" data-testid="tasks-pagination">
            <p className="text-xs text-muted-foreground">{i18nT("common.m-a08c77a9", { p0: (firstItem), p1: (lastItem), p2: (total) })}</p>
            <div className="flex items-center gap-2 sm:ml-auto">
              <Button variant="outline" size="sm" data-testid="tasks-prev" disabled={page <= 1 || query.isFetching} title={query.isFetching ? i18nT("tasks.m-d49d9f33") : page <= 1 ? i18nT("common.m-6d9a3f4b") : i18nT("tasks.m-ff492512")} onClick={() => setPage((current) => Math.max(1, current - 1))}><ChevronLeft className="h-4 w-4" />{i18nT("common.m-b41561d8")}</Button>
              <span className="text-xs text-muted-foreground">{i18nT("common.m-75ffc023", { p0: (page), p1: (totalPages) })}</span>
              <Button variant="outline" size="sm" data-testid="tasks-next" disabled={page >= totalPages || query.isFetching} title={query.isFetching ? i18nT("tasks.m-d49d9f33") : page >= totalPages ? i18nT("common.m-2a2de9e1") : i18nT("tasks.m-ced37c58")} onClick={() => setPage((current) => Math.min(totalPages, current + 1))}>{i18nT("common.m-67a246a3")}<ChevronRight className="h-4 w-4" /></Button>
            </div>
          </div> : null}
        </CardContent>
      </Card>

      <AlertDialog open={Boolean(cancelTarget)} onOpenChange={(open) => { if (!open) setCancelTarget(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{i18nT("tasks.m-1c1f3025")}</AlertDialogTitle>
            <AlertDialogDescription>{i18nT("tasks.m-5a3b2879", { p0: (cancelTarget?.id) })}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{i18nT("tasks.m-a18fc7fc")}</AlertDialogCancel>
            <Button variant="destructive" data-testid="confirm-cancel-task" disabled={!cancelTarget || cancelMutation.isPending} onClick={() => { if (cancelTarget) cancel(cancelTarget); }}>
              {i18nTN("tasks.m-fab85a0c", { p0: (cancelMutation.isPending ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Ban className="h-4 w-4" />) })} </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
