import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { AlertTriangle, CheckCircle2, Clock3, RefreshCw, ShieldCheck, UnlockKeyhole } from "lucide-react";
import { ApiError, api } from "@/api/client";
import type { DataPlaneOperation } from "@/api/types";
import { AlertDialog, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ErrorState, LoadingState } from "@/components/feedback/states";
import { PageHeader } from "@/components/layout/page-header";
import { queryKeys } from "@/lib/query-keys";

import { currentLocale, i18nT, punctuation } from "@/i18n";
import { localizeServerText } from "@/i18n/server-text";
const kindLabels: Record<string, string> = {
  "vm.backup": i18nT("dataplane.m-2a8fd144"),
  "vm.backup.restore": i18nT("common.m-d3f67d02"),
  "vm.clone": i18nT("common.m-c450d275"),
  "vm.disk.migrate": i18nT("dataplane.m-af8288fd"),
  "vm.import": i18nT("common.m-4db5eeac"),
  "storage.volume.convert": i18nT("common.m-8bf028cf"),
  "storage.volume.flatten": i18nT("dataplane.m-747149aa"),
};

const statusLabels: Record<DataPlaneOperation["status"], string> = {
  running: i18nT("common.m-1f425b6b"),
  succeeded: i18nT("common.m-e99b48a2"),
  failed: i18nT("dataplane.m-76842a03"),
  recovered: i18nT("dataplane.m-6aa9ad72"),
  needs_attention: i18nT("dataplane.m-2b006889"),
};

const timeFormatter = new Intl.DateTimeFormat(currentLocale(), {
  month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false,
});

function formatTime(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : timeFormatter.format(date);
}

function statusVariant(status: DataPlaneOperation["status"]) {
  if (status === "needs_attention" || status === "failed") return "destructive" as const;
  if (status === "recovered") return "success" as const;
  if (status === "running") return "warning" as const;
  return "outline" as const;
}

function operationTarget(operation: DataPlaneOperation) {
  if (operation.sourcePool && operation.sourceVolume) return `${operation.sourcePool}/${operation.sourceVolume}`;
  if (operation.targetPool && operation.targetName) return `${operation.targetPool}/${operation.targetName}`;
  return operation.vmName || operation.vmUuid || operation.taskId || "-";
}

export function DataPlanePage() {
  const queryClient = useQueryClient();
  const [notice, setNotice] = useState<{ tone: "success" | "error"; text: string } | null>(null);
  const [unblockTarget, setUnblockTarget] = useState<DataPlaneOperation | null>(null);
  const query = useQuery({
    queryKey: queryKeys.dataPlaneOperations,
    queryFn: () => api.dataPlaneOperations(),
    refetchInterval: 10_000,
  });
  const operations = query.data?.items ?? [];
  const pending = useMemo(() => operations.filter((item) => item.status === "needs_attention" || item.status === "failed"), [operations]);
  const running = operations.filter((item) => item.status === "running").length;
  const recovered = operations.filter((item) => item.status === "recovered").length;

  const actionMutation = useMutation({
    mutationFn: ({ id, action }: { id: string; action: "recheck" | "unblock" }) => action === "unblock"
      ? api.unblockDataPlaneOperation(id)
      : api.recheckDataPlaneOperation(id),
    onSuccess: (result, variables) => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.dataPlaneOperations });
      void queryClient.invalidateQueries({ queryKey: queryKeys.tasks.root });
      setUnblockTarget(null);
      setNotice({
        tone: "success",
        text: `${variables.action === "unblock" ? i18nT("common.m-ca0a8e50") : i18nT("common.m-ab494a6f")}${punctuation("label")}${localizeServerText(result.recovery.message, statusLabels[result.operation.status])}`,
      });
    },
    onError: (cause) => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.dataPlaneOperations });
      setNotice({ tone: "error", text: cause instanceof ApiError ? cause.message : i18nT("common.m-539830fd") });
    },
  });

  return (
    <div data-testid="dataplane-page">
      <PageHeader
        title={i18nT("common.m-bda757ef")}
        breadcrumb={i18nT("dataplane.m-38c054e9")}
        description={i18nT("dataplane.m-2b43d663")}
        actions={<Button variant="outline" size="sm" disabled={query.isFetching} onClick={() => void query.refetch()}><RefreshCw className={query.isFetching ? "h-4 w-4 animate-spin" : "h-4 w-4"} />{i18nT("common.m-38108eaa")}</Button>}
      />

      <div className="grid gap-4 sm:grid-cols-3">
        <Card><CardHeader className="pb-2"><CardDescription>{i18nT("dataplane.m-2b006889")}</CardDescription><CardTitle className="flex items-center gap-2 text-2xl"><AlertTriangle className="h-5 w-5 text-destructive" />{pending.length}</CardTitle></CardHeader></Card>
        <Card><CardHeader className="pb-2"><CardDescription>{i18nT("dataplane.m-459d3885")}</CardDescription><CardTitle className="flex items-center gap-2 text-2xl"><Clock3 className="h-5 w-5 text-warning" />{running}</CardTitle></CardHeader></Card>
        <Card><CardHeader className="pb-2"><CardDescription>{i18nT("dataplane.m-76eb1fce")}</CardDescription><CardTitle className="flex items-center gap-2 text-2xl"><CheckCircle2 className="h-5 w-5 text-success" />{recovered}</CardTitle></CardHeader></Card>
      </div>

      {notice ? <p role="status" data-testid="dataplane-notice" className={notice.tone === "success" ? "mt-4 rounded-md border border-success/30 bg-success/10 px-4 py-3 text-sm text-success" : "mt-4 rounded-md border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive"}>{notice.text}</p> : null}

      <Card className="mt-4">
        <CardHeader>
          <CardTitle className="flex items-center gap-2"><ShieldCheck className="h-4 w-4 text-primary" />{i18nT("dataplane.m-9a8c05c1")}</CardTitle>
          <CardDescription>{i18nT("dataplane.m-de890476")}</CardDescription>
        </CardHeader>
        <CardContent className="p-0">
          {query.isLoading ? <LoadingState label={i18nT("dataplane.m-4dc6de4a")} /> : null}
          {query.isError ? <ErrorState message={query.error instanceof Error ? query.error.message : i18nT("dataplane.m-2ec8ea47")} onRetry={() => void query.refetch()} className="m-4" /> : null}
          {!query.isLoading && !query.isError && operations.length === 0 ? (
            <div className="px-5 py-16 text-center" data-testid="dataplane-empty">
              <ShieldCheck className="mx-auto h-8 w-8 text-success" />
              <p className="mt-3 text-sm font-medium">{i18nT("dataplane.m-c196a283")}</p>
              <p className="mt-1 text-xs text-muted-foreground">{i18nT("dataplane.m-b289bba3")}</p>
            </div>
          ) : null}
          {operations.length ? (
            <>
              <div className="hidden overflow-x-auto md:block">
                <Table className="min-w-[1040px]">
                  <TableHeader><TableRow><TableHead>{i18nT("common.m-f3ea6d34")}</TableHead><TableHead>{i18nT("common.m-62e951a6")}</TableHead><TableHead>{i18nT("common.m-c5ca3950")}</TableHead><TableHead>{i18nT("dataplane.m-89c948cf")}</TableHead><TableHead>{i18nT("common.m-093dea88")}</TableHead><TableHead className="text-right">{i18nT("dataplane.m-9263e46a")}</TableHead></TableRow></TableHeader>
                  <TableBody>{operations.map((operation) => (
                    <TableRow key={operation.id} data-testid={`dataplane-row-${operation.id}`}>
                      <TableCell><p className="font-medium">{kindLabels[operation.kind] ?? operation.kind}</p><p className="mt-1 max-w-64 truncate font-mono text-[11px] text-muted-foreground" title={operation.id}>{operation.id}</p></TableCell>
                      <TableCell><Badge variant={statusVariant(operation.status)}>{statusLabels[operation.status]}</Badge></TableCell>
                      <TableCell><p className="max-w-56 break-words text-sm">{operation.vmName || operation.vmUuid || "-"}</p><p className="mt-1 max-w-56 truncate font-mono text-[11px] text-muted-foreground" title={operationTarget(operation)}>{operationTarget(operation)}</p></TableCell>
                      <TableCell><p className="font-mono text-xs">{operation.phase || "-"}</p>{operation.error ? <p className="mt-1 max-w-80 text-xs leading-relaxed text-destructive">{localizeServerText(operation.error, i18nT("common.m-539830fd"))}</p> : null}</TableCell>
                      <TableCell className="whitespace-nowrap text-xs text-muted-foreground">{formatTime(operation.updatedAt)}</TableCell>
                      <TableCell><OperationActions operation={operation} pending={actionMutation.isPending} onRecheck={() => { setNotice(null); actionMutation.mutate({ id: operation.id, action: "recheck" }); }} onUnblock={() => setUnblockTarget(operation)} /></TableCell>
                    </TableRow>
                  ))}</TableBody>
                </Table>
              </div>
              <div className="divide-y md:hidden">{operations.map((operation) => (
                <article key={operation.id} className="space-y-3 p-4" data-testid={`dataplane-card-${operation.id}`}>
                  <div className="flex items-start justify-between gap-3"><div><p className="font-medium">{kindLabels[operation.kind] ?? operation.kind}</p><p className="mt-1 break-all font-mono text-[10px] text-muted-foreground">{operation.id}</p></div><Badge variant={statusVariant(operation.status)}>{statusLabels[operation.status]}</Badge></div>
                  <div className="grid gap-1 text-xs"><p><span className="text-muted-foreground">{i18nT("dataplane.m-14d9ea9d")}</span>{operation.vmName || operationTarget(operation)}</p><p><span className="text-muted-foreground">{i18nT("dataplane.m-c3bb2b71")}</span><span className="font-mono">{operation.phase || "-"}</span></p><p className="text-muted-foreground">{i18nT("dataplane.m-bc2b0835", { p0: (formatTime(operation.updatedAt)) })}</p></div>
                  {operation.error ? <p className="rounded-md bg-destructive/5 p-2 text-xs leading-relaxed text-destructive">{localizeServerText(operation.error, i18nT("common.m-539830fd"))}</p> : null}
                  <OperationActions operation={operation} pending={actionMutation.isPending} onRecheck={() => { setNotice(null); actionMutation.mutate({ id: operation.id, action: "recheck" }); }} onUnblock={() => setUnblockTarget(operation)} />
                </article>
              ))}</div>
            </>
          ) : null}
        </CardContent>
      </Card>

      <AlertDialog open={unblockTarget !== null} onOpenChange={(open) => { if (!open) setUnblockTarget(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{i18nT("dataplane.m-597602dc")}</AlertDialogTitle>
            <AlertDialogDescription>
              {i18nT("dataplane.m-71daeb25")} <span className="font-mono text-foreground">{unblockTarget?.kind}</span> {i18nT("dataplane.m-46b680c9")} </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{i18nT("common.m-4d0b4688")}</AlertDialogCancel>
            <Button data-testid="dataplane-confirm-unblock" disabled={actionMutation.isPending} onClick={() => { if (unblockTarget) actionMutation.mutate({ id: unblockTarget.id, action: "unblock" }); }}>
              <UnlockKeyhole className="h-4 w-4" />{actionMutation.isPending ? i18nT("common.m-3f7d2fb8") : i18nT("dataplane.m-0a8639fc")}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

function OperationActions({ operation, pending, onRecheck, onUnblock }: {
  operation: DataPlaneOperation;
  pending: boolean;
  onRecheck: () => void;
  onUnblock: () => void;
}) {
  const actionable = operation.status === "needs_attention" || operation.status === "failed";
  if (!actionable) return <span className="block text-right text-xs text-muted-foreground">{i18nT("dataplane.m-09468b8e")}</span>;
  return (
    <div className="flex flex-wrap justify-end gap-2">
      <Button variant="outline" size="sm" disabled={pending} data-testid={`dataplane-recheck-${operation.id}`} onClick={onRecheck}><RefreshCw className="h-3.5 w-3.5" />{i18nT("dataplane.m-a60b94d0")}</Button>
      <Button size="sm" disabled={pending} data-testid={`dataplane-unblock-${operation.id}`} onClick={onUnblock}><UnlockKeyhole className="h-3.5 w-3.5" />{i18nT("dataplane.m-6e2c4b6e")}</Button>
    </div>
  );
}
