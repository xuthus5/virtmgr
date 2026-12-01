import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { AlertTriangle, Archive, DatabaseBackup, FileUp, LoaderCircle, LockKeyhole, ShieldCheck, Unlock, XCircle } from "lucide-react";
import { ApiError, api } from "@/api/client";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { ErrorState, LoadingState } from "@/components/feedback/states";
import { PageHeader } from "@/components/layout/page-header";
import { sessionQueryKey, useSessionQuery } from "@/features/auth/use-session";
import { APITokensCard } from "@/features/settings/api-tokens-card";
import { settingsQueryKey, useSettingsQuery } from "@/features/settings/use-settings-query";
import { queryKeys } from "@/lib/query-keys";

import { currentLocale, i18nT, punctuation, i18nTN } from "@/i18n";
import { localizeServerText } from "@/i18n/server-text";
export function SettingsPage() {
  const session = useSessionQuery();
  const settings = useSettingsQuery(Boolean(session.data));
  const queryClient = useQueryClient();
  const [confirmWrite, setConfirmWrite] = useState(false);
  const [notice, setNotice] = useState<{ tone: "success" | "error"; text: string } | null>(null);
  const [retentionDays, setRetentionDays] = useState(30);
  const [restoreFile, setRestoreFile] = useState<File | null>(null);
  const systemQuery = useQuery({ queryKey: queryKeys.systemInfo, queryFn: api.systemInfo, staleTime: 60_000 });
  const restoreQuery = useQuery({ queryKey: queryKeys.databaseRestore, queryFn: api.databaseRestoreStatus, staleTime: 10_000 });

  useEffect(() => {
    if (settings.data?.auditRetentionDays) setRetentionDays(settings.data.auditRetentionDays);
  }, [settings.data?.auditRetentionDays]);

  const mutation = useMutation({
    mutationFn: (readOnly: boolean) => api.updateSettings({ readOnly }),
    onSuccess: (result) => {
      queryClient.setQueryData(settingsQueryKey, result);
      queryClient.setQueryData(sessionQueryKey, (current: typeof session.data) => current ? { ...current, readOnly: result.readOnly } : current);
      void queryClient.invalidateQueries({ queryKey: queryKeys.vms.root });
      void queryClient.invalidateQueries({ queryKey: queryKeys.storage.root });
      void queryClient.invalidateQueries({ queryKey: queryKeys.networks.root });
      void queryClient.invalidateQueries({ queryKey: queryKeys.users });
      setNotice({ tone: "success", text: result.readOnly ? i18nT("settings.m-a9d10ee9") : i18nT("settings.m-93ec3670") });
      setConfirmWrite(false);
    },
    onError: (error) => {
      setNotice({ tone: "error", text: error instanceof ApiError ? error.message : i18nT("settings.m-03c8b169") });
      setConfirmWrite(false);
    },
  });

  const exportMutation = useMutation({
    mutationFn: api.exportDatabase,
    onSuccess: ({ blob, filename }) => {
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = filename;
      anchor.click();
      URL.revokeObjectURL(url);
      setNotice({ tone: "success", text: i18nT("settings.m-5087d940", { p0: (filename) }) });
    },
    onError: (error) => setNotice({ tone: "error", text: error instanceof ApiError ? error.message : i18nT("settings.m-04d7cbf3") }),
  });

  const stageRestoreMutation = useMutation({
    mutationFn: (file: File) => api.stageDatabaseRestore(file),
    onSuccess: (result) => {
      queryClient.setQueryData(queryKeys.databaseRestore, result);
      setRestoreFile(null);
      setNotice({ tone: "success", text: i18nT("settings.m-ebaa69bf", { p0: (result.filename ?? i18nT("common.m-f4dbbc63")) }) });
    },
    onError: (error) => setNotice({ tone: "error", text: error instanceof ApiError ? error.message : i18nT("settings.m-94ff5934") }),
  });

  const cancelRestoreMutation = useMutation({
    mutationFn: api.cancelDatabaseRestore,
    onSuccess: (result) => {
      queryClient.setQueryData(queryKeys.databaseRestore, result);
      setNotice({ tone: "success", text: i18nT("settings.m-bada448b") });
    },
    onError: (error) => setNotice({ tone: "error", text: error instanceof ApiError ? error.message : i18nT("settings.m-f5404321") }),
  });

  const retentionMutation = useMutation({
    mutationFn: (days: number) => api.updateAuditRetention(days),
    onSuccess: (result) => {
      queryClient.setQueryData(settingsQueryKey, { ...settings.data, ...result });
      setNotice({ tone: "success", text: i18nT("settings.m-b32e99f5", { p0: (result.auditRetentionDays) }) });
    },
    onError: (error) => setNotice({ tone: "error", text: error instanceof ApiError ? error.message : i18nT("settings.m-5ba1f58b") }),
  });

  if (session.isLoading || settings.isLoading) return <LoadingState label={i18nT("settings.m-50ea8cd0")} />;
  if (session.data?.user.role !== "admin") {
    return <ErrorState message={i18nT("settings.m-99b10403")} />;
  }
  if (settings.isError || !settings.data) {
    return <ErrorState message={settings.error instanceof Error ? settings.error.message : i18nT("settings.m-67a6d403")} onRetry={() => void settings.refetch()} />;
  }

  const readOnly = settings.data.readOnly;
  const restore = restoreQuery.data;

  return (
    <div data-testid="settings-page">
      <PageHeader title={i18nT("common.m-e976eab5")} breadcrumb={i18nT("settings.m-4b3c420d")} description={i18nT("settings.m-f18d30df")} />
      <div className="grid gap-4">
        <Card>
          <CardHeader>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <CardTitle>{i18nT("settings.m-340e9a6d")}</CardTitle>
                <CardDescription>{i18nT("settings.m-491b75a6")}</CardDescription>
              </div>
              <Badge variant={readOnly ? "secondary" : "warning"} data-testid="settings-readonly-status">
                {readOnly ? i18nT("settings.m-15803708") : i18nT("settings.m-02888eca")}
              </Badge>
            </div>
          </CardHeader>
          <CardContent className="space-y-5">
            <div className={readOnly ? "flex items-start gap-3 rounded-lg border border-success/35 bg-success/10 px-4 py-3 text-sm" : "flex items-start gap-3 rounded-lg border border-warning/35 bg-warning/10 px-4 py-3 text-sm text-warning"}>
              {readOnly ? <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-success" /> : <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />}
              <p>{readOnly ? i18nT("settings.m-8359f635") : i18nT("settings.m-1a18a84b")}</p>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              {readOnly ? (
                <Button data-testid="settings-toggle-readonly" disabled={mutation.isPending} onClick={() => setConfirmWrite(true)}>
                  {i18nTN("settings.m-258c7624", { p0: (mutation.isPending ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Unlock className="h-4 w-4" />) })} </Button>
              ) : (
                <Button variant="outline" data-testid="settings-toggle-readonly" disabled={mutation.isPending} onClick={() => mutation.mutate(true)}>
                  {i18nTN("settings.m-ecf03f52", { p0: (mutation.isPending ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <LockKeyhole className="h-4 w-4" />) })} </Button>
              )}
              <span className="text-xs text-muted-foreground">{i18nT("settings.m-3f9e66bf")}</span>
            </div>
            {notice ? (
              <p role="status" data-testid="settings-success" className={notice.tone === "error" ? "rounded-md border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive" : "rounded-md border border-success/30 bg-success/5 px-3 py-2 text-sm text-success"}>
                {notice.text}
              </p>
            ) : null}
          </CardContent>
        </Card>
      </div>

      <div className="mt-4 grid gap-4 xl:grid-cols-4">
        <Card data-testid="settings-tls">
          <CardHeader><CardTitle className="flex items-center gap-2"><ShieldCheck className="h-4 w-4 text-primary" />{i18nT("common.m-aac017e8")}</CardTitle><CardDescription>{i18nT("settings.m-cfc7afa8")}</CardDescription></CardHeader>
          <CardContent className="space-y-2 text-sm">
            {systemQuery.isLoading ? <p className="text-muted-foreground">{i18nT("settings.m-c5aac112")}</p> : null}
            {systemQuery.data?.tls.enabled ? <>
              <div className="flex items-center justify-between gap-3 rounded-md border bg-muted/25 px-3 py-2"><span className="text-muted-foreground">{i18nT("settings.m-db5b39c0")}</span><Badge variant={systemQuery.data.tls.requestHostMatched ? "success" : "warning"} data-testid="settings-tls-host-match">{systemQuery.data.tls.requestHostMatched ? i18nT("settings.m-849038cd") : i18nT("settings.m-94fa5766")}</Badge></div>
              <p className="break-all rounded-md border bg-muted/25 px-3 py-2 text-xs"><span className="text-muted-foreground">{i18nT("settings.m-ad7e9289")}</span><span className="font-mono">{systemQuery.data.tls.subject || "-"}</span></p>
              <p className="break-all rounded-md border bg-muted/25 px-3 py-2 text-xs"><span className="text-muted-foreground">{i18nT("settings.m-b2aa10d7")}</span>{systemQuery.data.tls.notAfter ? new Date(systemQuery.data.tls.notAfter).toLocaleString(currentLocale()) : "-"}{typeof systemQuery.data.tls.expiresInDays === "number" ? i18nT("settings.m-dd92046c", { p0: (systemQuery.data.tls.expiresInDays) }) : ""}</p>
              <p className="break-all rounded-md border bg-muted/25 px-3 py-2 text-xs"><span className="text-muted-foreground">{i18nT("settings.m-aa3484e9")}</span><span className="font-mono">{systemQuery.data.tls.keyFileMode || "-"}</span></p>
              <p className="break-all rounded-md border bg-muted/25 px-3 py-2 text-[11px] text-muted-foreground">SAN{punctuation("label")}{[...(systemQuery.data.tls.dnsNames ?? []), ...(systemQuery.data.tls.ipAddresses ?? [])].join(punctuation("enum")) || "-"}</p>
              {systemQuery.data.tls.reloadError ? <p className="rounded-md border border-destructive/30 bg-destructive/5 px-3 py-2 text-xs text-destructive">{i18nT("settings.m-a31b4421", { p0: (systemQuery.data.tls.reloadError) })}</p> : null}
              {(systemQuery.data.tls.warnings ?? []).map((warning) => <p key={warning} className="rounded-md border border-warning/35 bg-warning/10 px-3 py-2 text-xs text-warning">{warning}</p>)}
            </> : <p className="rounded-md border bg-muted/25 px-3 py-2 text-xs text-muted-foreground">{i18nT("settings.m-e9e77407")}</p>}
          </CardContent>
        </Card>
        <Card data-testid="settings-database-export">
          <CardHeader><CardTitle className="flex items-center gap-2"><DatabaseBackup className="h-4 w-4 text-primary" />{i18nT("settings.m-9afa6061")}</CardTitle><CardDescription>{i18nT("settings.m-96002a58")}</CardDescription></CardHeader>
          <CardContent className="space-y-3">
            <p className="text-xs text-muted-foreground">{i18nT("settings.m-a8ba7d8f")}</p>
            <Button data-testid="settings-database-export-button" disabled={exportMutation.isPending} onClick={() => { setNotice(null); exportMutation.mutate(); }}>
              {exportMutation.isPending ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <DatabaseBackup className="h-4 w-4" />}{exportMutation.isPending ? i18nT("settings.m-3d67f269") : i18nT("settings.m-0d409097")}
            </Button>
          </CardContent>
        </Card>
        <Card data-testid="settings-database-restore">
          <CardHeader><CardTitle className="flex items-center gap-2"><FileUp className="h-4 w-4 text-primary" />{i18nT("settings.m-5d709274")}</CardTitle><CardDescription>{i18nT("settings.m-f5b1af36")}</CardDescription></CardHeader>
          <CardContent className="space-y-3">
            {restoreQuery.isLoading ? <p className="text-xs text-muted-foreground">{i18nT("settings.m-e4665e9c")}</p> : null}
            {restoreQuery.isError ? <p className="text-xs text-destructive">{restoreQuery.error instanceof Error ? restoreQuery.error.message : i18nT("settings.m-1c7f5946")}</p> : null}
            {restore?.state === "pending_restart" ? (
              <div className="space-y-3 rounded-md border border-warning/35 bg-warning/10 p-3" data-testid="settings-database-restore-pending">
                <div><Badge variant="warning">{i18nT("settings.m-9ef4ab3c")}</Badge><p className="mt-2 break-all text-sm font-medium">{restore.filename}</p><p className="mt-1 text-xs text-muted-foreground">{i18nT("settings.m-20cca2c3", { p0: (restore.schemaVersion) })}</p></div>
                <Button size="sm" variant="outline" data-testid="settings-database-restore-cancel" disabled={cancelRestoreMutation.isPending} onClick={() => { setNotice(null); cancelRestoreMutation.mutate(); }}>{i18nTN("settings.m-a91f3d85", { p0: (cancelRestoreMutation.isPending ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <XCircle className="h-4 w-4" />) })}</Button>
              </div>
            ) : null}
            {restore?.state === "applied" ? <div className="rounded-md border border-success/30 bg-success/10 p-3 text-xs text-success" data-testid="settings-database-restore-applied"><p className="font-medium">{i18nT("settings.m-0e2a36f5")}</p><p className="mt-1 break-all">{restore.filename}</p><p className="mt-1 opacity-80">{localizeServerText(restore.message, i18nT("common.m-d9c32a4c"))}</p></div> : null}
            {restore?.state === "failed" ? <div className="rounded-md border border-destructive/30 bg-destructive/5 p-3 text-xs text-destructive" data-testid="settings-database-restore-failed"><p className="font-medium">{i18nT("settings.m-d6232c40")}</p><p className="mt-1 break-words">{localizeServerText(restore.message, i18nT("common.m-539830fd"))}</p></div> : null}
            {restore?.state !== "pending_restart" ? (
              <div className="space-y-2">
                <label htmlFor="database-restore-file" className="block text-xs font-medium">{i18nT("settings.m-d835b593")}</label>
                <input id="database-restore-file" data-testid="settings-database-restore-file" type="file" accept=".db,application/vnd.sqlite3,application/octet-stream" onChange={(event) => setRestoreFile(event.target.files?.[0] ?? null)} className="block w-full text-xs text-muted-foreground file:mr-3 file:rounded-md file:border file:border-input file:bg-card file:px-3 file:py-2 file:text-xs file:font-medium file:text-foreground" />
                {restoreFile ? <p className="break-all text-[11px] text-muted-foreground">{i18nT("settings.m-becffa5f", { p0: (restoreFile.name), p1: ((restoreFile.size / 1024 / 1024).toFixed(1)) })}</p> : null}
                <Button size="sm" data-testid="settings-database-restore-upload" disabled={!restoreFile || stageRestoreMutation.isPending || (restoreFile?.size ?? 0) > 1024 * 1024 * 1024} onClick={() => { if (restoreFile) { setNotice(null); stageRestoreMutation.mutate(restoreFile); } }}>{stageRestoreMutation.isPending ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <FileUp className="h-4 w-4" />}{stageRestoreMutation.isPending ? i18nT("common.m-3f7d2fb8") : i18nT("settings.m-6bbd6fd7")}</Button>
                <p className="text-[11px] leading-relaxed text-muted-foreground">{i18nT("settings.m-cae17487")}</p>
              </div>
            ) : null}
          </CardContent>
        </Card>
        <Card data-testid="settings-audit-retention">
          <CardHeader><CardTitle className="flex items-center gap-2"><Archive className="h-4 w-4 text-primary" />{i18nT("settings.m-2dcfc64c")}</CardTitle><CardDescription>{i18nT("settings.m-deeb9d1d")}</CardDescription></CardHeader>
          <CardContent className="space-y-3">
            <select aria-label={i18nT("settings.m-790a6c9a")} value={retentionDays} onChange={(event) => setRetentionDays(Number(event.target.value))} className="h-9 w-full rounded-md border border-input bg-card px-3 text-sm">
              {[7, 30, 90, 180, 365].map((days) => <option key={days} value={days}>{i18nT("settings.m-76d67322", { p0: (days) })}</option>)}
            </select>
            <Button size="sm" disabled={retentionMutation.isPending || retentionDays === settings.data.auditRetentionDays} onClick={() => { setNotice(null); retentionMutation.mutate(retentionDays); }}>
              {i18nTN("settings.m-5cde21f1", { p0: (retentionMutation.isPending ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Archive className="h-4 w-4" />) })} </Button>
          </CardContent>
        </Card>
      </div>

      <div className="mt-4">
        <APITokensCard />
      </div>

      <AlertDialog open={confirmWrite} onOpenChange={setConfirmWrite}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{i18nT("settings.m-bfb304a8")}</AlertDialogTitle>
            <AlertDialogDescription>{i18nT("settings.m-7915726e")}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{i18nT("settings.m-1cb36865")}</AlertDialogCancel>
            <AlertDialogAction data-testid="settings-confirm-write-enable" onClick={() => mutation.mutate(false)}>{i18nT("settings.m-e4d8cb60")}</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
