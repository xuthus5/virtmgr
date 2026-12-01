import { useState, type FormEvent } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { AlertTriangle, CalendarClock, CheckCircle2, LoaderCircle, Pause, Pencil, Play, Plus, Trash2 } from "lucide-react";
import { ApiError, api } from "@/api/client";
import type { SnapshotPolicy, SnapshotPolicyInput } from "@/api/types";
import { ErrorState, LoadingState } from "@/components/feedback/states";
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
import {
  formatSnapshotPolicyTime,
  initialSnapshotPolicyForm,
  snapshotPolicyFormFromPolicy,
  snapshotPolicyInputFromForm,
  type SnapshotPolicyFormValues,
} from "@/features/vms/vm-snapshot-policy-model";
import {
  snapshotPoliciesQueryKey,
  useSnapshotPoliciesQuery,
  vmSnapshotsQueryKey,
} from "@/features/vms/use-vm-query";

import { i18nT, i18nTN } from "@/i18n";
type SaveVariables = {
  editing: SnapshotPolicy | null;
  input: SnapshotPolicyInput;
};

export function VMSnapshotPoliciesCard({ uuid, canMutate, disabledReason }: {
  uuid: string;
  canMutate: boolean;
  disabledReason: string;
}) {
  const queryClient = useQueryClient();
  const policiesQuery = useSnapshotPoliciesQuery(uuid);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<SnapshotPolicy | null>(null);
  const [form, setForm] = useState<SnapshotPolicyFormValues>(initialSnapshotPolicyForm);
  const [formError, setFormError] = useState("");
  const [notice, setNotice] = useState<{ tone: "success" | "error"; text: string } | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<SnapshotPolicy | null>(null);

  function invalidatePolicies() {
    void queryClient.invalidateQueries({ queryKey: snapshotPoliciesQueryKey(uuid) });
  }

  const saveMutation = useMutation({
    mutationFn: ({ editing: target, input }: SaveVariables) => target
      ? api.updateSnapshotPolicy(target.id, input)
      : api.createSnapshotPolicy(uuid, input),
    onSuccess: (policy, variables) => {
      setNotice({
        tone: "success",
        text: variables.editing ? i18nT("vms.m-401f2382", { p0: (policy.name) }) : i18nT("vms.m-3a1f8b02", { p0: (policy.name) }),
      });
      setFormError("");
      setFormOpen(false);
      setEditing(null);
      setForm(initialSnapshotPolicyForm());
      invalidatePolicies();
    },
    onError: (cause) => {
      setFormError(cause instanceof ApiError ? cause.message : i18nT("vms.m-3316d842"));
    },
  });

  const toggleMutation = useMutation({
    mutationFn: (policy: SnapshotPolicy) => api.updateSnapshotPolicy(policy.id, {
      name: policy.name,
      intervalMinutes: policy.intervalMinutes,
      scheduleMode: policy.scheduleMode ?? "interval",
      dailyTime: policy.dailyTime || "02:00",
      retention: policy.retention,
      enabled: !policy.enabled,
    }),
    onSuccess: (policy) => {
      setNotice({ tone: "success", text: i18nT("vms.m-1e0d7247", { p0: (policy.name), p1: (policy.enabled ? i18nT("common.m-d4e9ca3d") : i18nT("users.m-be70be5a")) }) });
      invalidatePolicies();
    },
    onError: (cause) => {
      setNotice({ tone: "error", text: cause instanceof ApiError ? cause.message : i18nT("vms.m-eeaa027b") });
    },
  });

  const runMutation = useMutation({
    mutationFn: (policy: SnapshotPolicy) => api.runSnapshotPolicy(policy.id),
    onSuccess: (result) => {
      const snapshotName = result.snapshot?.name || result.policy.lastSnapshot || i18nT("vms.m-62cfc535");
      setNotice({ tone: "success", text: i18nT("vms.m-c0828fd5", { p0: (result.policy.name), p1: (snapshotName) }) });
      invalidatePolicies();
      void queryClient.invalidateQueries({ queryKey: vmSnapshotsQueryKey(uuid) });
    },
    onError: (cause) => {
      setNotice({ tone: "error", text: cause instanceof ApiError ? cause.message : i18nT("vms.m-228bb229") });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (policy: SnapshotPolicy) => api.deleteSnapshotPolicy(policy.id),
    onSuccess: (_result, policy) => {
      setNotice({ tone: "success", text: i18nT("vms.m-161e7473", { p0: (policy.name) }) });
      setDeleteTarget(null);
      invalidatePolicies();
    },
    onError: (cause) => {
      setNotice({ tone: "error", text: cause instanceof ApiError ? cause.message : i18nT("vms.m-cc317790") });
    },
  });

  function startCreate() {
    setEditing(null);
    setForm(initialSnapshotPolicyForm());
    setFormError("");
    setNotice(null);
    setFormOpen(true);
  }

  function startEdit(policy: SnapshotPolicy) {
    setEditing(policy);
    setForm(snapshotPolicyFormFromPolicy(policy));
    setFormError("");
    setNotice(null);
    setFormOpen(true);
  }

  function submitForm(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canMutate) return;
    const parsed = snapshotPolicyInputFromForm(form);
    if (!parsed.input) {
      setFormError(parsed.error);
      return;
    }
    setFormError("");
    setNotice(null);
    saveMutation.mutate({ editing, input: parsed.input });
  }

  const policies = policiesQuery.data?.items ?? [];

  return (
    <>
      <Card className="mt-4" data-testid="vm-snapshot-policy-card">
        <CardHeader>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <CardTitle className="flex items-center gap-2"><CalendarClock className="h-4 w-4 text-primary" />{i18nT("vms.m-ca5e9fd9")}</CardTitle>
              <CardDescription>{i18nT("vms.m-315ede7e")}</CardDescription>
            </div>
            <div className="flex items-center gap-2">
              <Badge variant="outline" data-testid="vm-snapshot-policy-total">{i18nT("vms.m-b1b1a01e", { p0: (policies.length) })}</Badge>
              <Button
                type="button"
                size="sm"
                variant="outline"
                data-testid="vm-snapshot-policy-create-toggle"
                disabled={!canMutate || saveMutation.isPending}
                title={canMutate ? i18nT("vms.m-8632d373") : disabledReason}
                onClick={startCreate}
              >
                <Plus className="h-4 w-4" />{i18nT("vms.m-606f2a9f")} </Button>
            </div>
          </div>
        </CardHeader>

        {canMutate ? null : (
          <div className="border-y bg-muted/20 px-4 py-2 text-xs text-muted-foreground" data-testid="vm-snapshot-policy-readonly">
            {i18nT("vms.m-38202dd2", { p0: (disabledReason) })} </div>
        )}

        {formOpen && canMutate ? (
          <form onSubmit={submitForm} className="border-y bg-muted/20 p-4" data-testid="vm-snapshot-policy-form">
            <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
              <div className="space-y-2">
                <Label htmlFor="vm-snapshot-policy-name">{i18nT("vms.m-235f7a86")}</Label>
                <Input
                  id="vm-snapshot-policy-name"
                  value={form.name}
                  onChange={(event) => setForm((current) => ({ ...current, name: event.target.value }))}
                  placeholder={i18nT("vms.m-65a5d874")}
                  autoComplete="off"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="vm-snapshot-policy-mode">{i18nT("common.m-067b6d57")}</Label>
                <select id="vm-snapshot-policy-mode" value={form.scheduleMode} onChange={(event) => setForm((current) => ({ ...current, scheduleMode: event.target.value === "daily" ? "daily" : "interval" }))} className="h-9 w-full rounded-md border border-input bg-card px-3 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                  <option value="interval">{i18nT("common.m-3118c325")}</option>
                  <option value="daily">{i18nT("common.m-dff912bb")}</option>
                </select>
              </div>
              <div className="space-y-2">
                {form.scheduleMode === "daily" ? <>
                  <Label htmlFor="vm-snapshot-policy-daily-time">{i18nT("common.m-0fc08140")}</Label>
                  <Input id="vm-snapshot-policy-daily-time" type="time" value={form.dailyTime} onChange={(event) => setForm((current) => ({ ...current, dailyTime: event.target.value }))} />
                </> : <>
                  <Label htmlFor="vm-snapshot-policy-interval">{i18nT("vms.m-6c7f21d2")}</Label>
                  <Input
                    id="vm-snapshot-policy-interval"
                    type="number"
                    min={5}
                    max={10080}
                    value={form.intervalMinutes}
                    onChange={(event) => setForm((current) => ({ ...current, intervalMinutes: event.target.value }))}
                  />
                </>}
              </div>
              <div className="space-y-2">
                <Label htmlFor="vm-snapshot-policy-retention">{i18nT("vms.m-4f8a482e")}</Label>
                <Input
                  id="vm-snapshot-policy-retention"
                  type="number"
                  min={1}
                  max={50}
                  value={form.retention}
                  onChange={(event) => setForm((current) => ({ ...current, retention: event.target.value }))}
                />
              </div>
            </div>
            <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
              <label htmlFor="vm-snapshot-policy-enabled" className="inline-flex items-center gap-2 text-sm">
                <input
                  id="vm-snapshot-policy-enabled"
                  type="checkbox"
                  checked={form.enabled}
                  onChange={(event) => setForm((current) => ({ ...current, enabled: event.target.checked }))}
                  className="h-4 w-4 rounded border-input accent-primary"
                />
                {i18nT("vms.m-fc94dc59")} </label>
              <div className="flex items-center gap-2">
                <Button type="button" variant="ghost" size="sm" onClick={() => { setFormOpen(false); setEditing(null); setFormError(""); }}>{i18nT("common.m-4d0b4688")}</Button>
                <Button type="submit" size="sm" data-testid="vm-snapshot-policy-submit" disabled={saveMutation.isPending}>
                  {saveMutation.isPending ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <CalendarClock className="h-4 w-4" />}
                  {saveMutation.isPending ? i18nT("vms.m-d70d4250") : editing ? i18nT("common.m-60b4ae90") : i18nT("vms.m-606f2a9f")}
                </Button>
              </div>
            </div>
            {formError ? (
              <p role="alert" className="mt-3 flex items-center gap-2 rounded-md border border-destructive/30 bg-destructive/5 px-3 py-2 text-xs text-destructive" data-testid="vm-snapshot-policy-form-error">
                <AlertTriangle className="h-3.5 w-3.5" />{formError}
              </p>
            ) : null}
          </form>
        ) : null}

        {notice ? (
          <div className={`border-b px-4 py-2 text-xs ${notice.tone === "success" ? "bg-success/10 text-success" : "bg-destructive/5 text-destructive"}`} role="status" data-testid="vm-snapshot-policy-notice">
            <span className="inline-flex items-center gap-2">{notice.tone === "success" ? <CheckCircle2 className="h-3.5 w-3.5" /> : <AlertTriangle className="h-3.5 w-3.5" />}{notice.text}</span>
          </div>
        ) : null}

        <CardContent className="p-0">
          {policiesQuery.isLoading ? <LoadingState label={i18nT("vms.m-d80b4bb6")} /> : null}
          {policiesQuery.isError ? <ErrorState message={policiesQuery.error instanceof Error ? policiesQuery.error.message : i18nT("vms.m-49244427")} onRetry={() => void policiesQuery.refetch()} className="m-4" /> : null}
          {policiesQuery.data && policies.length === 0 ? (
            <p className="p-5 text-sm text-muted-foreground" data-testid="vm-snapshot-policy-empty">{i18nT("vms.m-3ea5a528")}</p>
          ) : null}
          {policies.length ? (
            <Table className="min-w-[960px]">
              <TableHeader><TableRow><TableHead>{i18nT("vms.m-f3c49831")}</TableHead><TableHead>{i18nT("vms.m-940c8865")}</TableHead><TableHead>{i18nT("common.m-d046ac70")}</TableHead><TableHead>{i18nT("common.m-62e951a6")}</TableHead><TableHead>{i18nT("vms.m-72be511e")}</TableHead><TableHead>{i18nT("common.m-373074f4")}</TableHead><TableHead>{i18nT("vms.m-b11bc129")}</TableHead><TableHead>{i18nT("common.m-f3ea6d34")}</TableHead></TableRow></TableHeader>
              <TableBody>
                {policies.map((policy) => (
                  <TableRow key={policy.id} data-testid={`vm-snapshot-policy-row-${policy.name}`}>
                    <TableCell>
                      <p className="font-medium">{policy.name}</p>
                      <p className="font-mono text-[10px] text-muted-foreground">#{policy.id}</p>
                    </TableCell>
                    <TableCell className="whitespace-nowrap text-xs">{policy.scheduleMode === "daily" ? i18nT("common.m-a876d15e", { p0: (policy.dailyTime || "02:00") }) : i18nT("common.m-e1c93031", { p0: (policy.intervalMinutes) })}</TableCell>
                    <TableCell className="whitespace-nowrap text-xs">{i18nT("common.m-93d22d94", { p0: (policy.retention) })}</TableCell>
                    <TableCell>{policy.enabled ? <Badge variant="success">{i18nT("common.m-25d28431")}</Badge> : <Badge variant="secondary">{i18nT("common.m-0fe5a98e")}</Badge>}</TableCell>
                    <TableCell className="whitespace-nowrap text-xs text-muted-foreground">{formatSnapshotPolicyTime(policy.lastRunAt)}</TableCell>
                    <TableCell className="whitespace-nowrap text-xs text-muted-foreground">{formatSnapshotPolicyTime(policy.nextRunAt)}</TableCell>
                    <TableCell className="max-w-56 text-xs">
                      <p className="truncate font-mono" title={policy.lastSnapshot}>{policy.lastSnapshot || "-"}</p>
                      {policy.lastError ? <p className="mt-1 truncate text-destructive" title={policy.lastError}>{policy.lastError}</p> : null}
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-1">
                        <Button type="button" variant="ghost" size="icon-sm" data-testid={`vm-snapshot-policy-run-${policy.name}`} aria-label={i18nT("vms.m-d68b623d", { p0: (policy.name) })} disabled={!canMutate || runMutation.isPending} title={canMutate ? i18nT("vms.m-834ffea6") : disabledReason} onClick={() => { setNotice(null); runMutation.mutate(policy); }}>
                          {runMutation.isPending && runMutation.variables?.id === policy.id ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Play className="h-4 w-4" />}
                        </Button>
                        <Button type="button" variant="ghost" size="icon-sm" data-testid={`vm-snapshot-policy-toggle-${policy.name}`} aria-label={i18nT("vms.m-2840f184", { p0: (policy.enabled ? i18nT("users.m-be70be5a") : i18nT("common.m-d4e9ca3d")), p1: (policy.name) })} disabled={!canMutate || toggleMutation.isPending} title={canMutate ? (policy.enabled ? i18nT("vms.m-c83d94ec") : i18nT("vms.m-fc94dc59")) : disabledReason} onClick={() => { setNotice(null); toggleMutation.mutate(policy); }}>
                          {policy.enabled ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
                        </Button>
                        <Button type="button" variant="ghost" size="icon-sm" data-testid={`vm-snapshot-policy-edit-${policy.name}`} aria-label={i18nT("vms.m-6cba9b57", { p0: (policy.name) })} disabled={!canMutate || saveMutation.isPending} title={canMutate ? i18nT("vms.m-7c9a142f") : disabledReason} onClick={() => startEdit(policy)}>
                          <Pencil className="h-4 w-4" />
                        </Button>
                        <Button type="button" variant="ghost" size="icon-sm" data-testid={`vm-snapshot-policy-delete-${policy.name}`} aria-label={i18nT("vms.m-8dbf0028", { p0: (policy.name) })} disabled={!canMutate || deleteMutation.isPending} title={canMutate ? i18nT("vms.m-7b678fc9") : disabledReason} onClick={() => { setNotice(null); setDeleteTarget(policy); }}>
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

      <AlertDialog open={deleteTarget !== null} onOpenChange={(open) => { if (!open) setDeleteTarget(null); }}>
        <AlertDialogContent data-testid="vm-snapshot-policy-delete-dialog">
          <AlertDialogHeader>
            <AlertDialogTitle>{i18nT("vms.m-e5bc5e48")}</AlertDialogTitle>
            <AlertDialogDescription>
              {i18nT("vms.m-009c6e8e")} <span className="font-medium text-foreground">{deleteTarget?.name}</span> {i18nT("vms.m-622ee14c")} </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{i18nT("common.m-4d0b4688")}</AlertDialogCancel>
            <Button variant="destructive" data-testid="vm-snapshot-policy-confirm-delete" disabled={deleteMutation.isPending} onClick={() => { if (deleteTarget) deleteMutation.mutate(deleteTarget); }}>
              {i18nTN("common.m-d70560b3", { p0: (deleteMutation.isPending ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />) })} </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
