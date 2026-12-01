import { useEffect, useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { BellRing, LoaderCircle, Pencil, Plus, Trash2 } from "lucide-react";
import { ApiError, api } from "@/api/client";
import type { AlertMetric, AlertOperator, AlertRule, AlertRuleInput } from "@/api/types";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Modal } from "@/components/ui/modal";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useSessionQuery } from "@/features/auth/use-session";
import { queryKeys } from "@/lib/query-keys";

import { i18nT, punctuation, i18nTN } from "@/i18n";
const metricLabels: Record<AlertMetric, string> = {
  host_cpu_percent: i18nT("host.m-46899045"),
  host_memory_percent: i18nT("host.m-3a50abf5"),
  vm_cpu_percent: i18nT("host.m-77b4c50b"),
  vm_memory_percent: i18nT("host.m-f0e1c22a"),
  storage_pool_percent: i18nT("host.m-2930359c"),
  guest_filesystem_percent: i18nT("host.m-5a817541"),
};

const operatorLabels: Record<AlertOperator, string> = {
  gt: i18nT("host.m-9e2e25fc"),
  gte: i18nT("host.m-2a2be930"),
  lt: i18nT("host.m-b445321c"),
  lte: i18nT("host.m-7701dee4"),
};

const stateLabels = { ok: i18nT("common.m-f78d037a"), pending: i18nT("host.m-f958c853"), firing: i18nT("host.m-265d5de4") } as const;
const stateVariants = { ok: "success", pending: "warning", firing: "destructive" } as const;

function initialForm(): AlertRuleInput {
  return { name: "", metric: "host_cpu_percent", operator: "gt", threshold: 90, durationMinutes: 5, enabled: true, webhookUrl: "" };
}

function formFromRule(rule: AlertRule): AlertRuleInput {
  return { name: rule.name, metric: rule.metric, operator: rule.operator, threshold: rule.threshold, durationMinutes: rule.durationMinutes, enabled: rule.enabled, webhookUrl: rule.webhookUrl };
}

export function AlertRulesCard() {
  const session = useSessionQuery();
  const queryClient = useQueryClient();
  const query = useQuery({ queryKey: queryKeys.alertRules, queryFn: api.alertRules, staleTime: 15_000 });
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<AlertRule | null>(null);
  const [form, setForm] = useState<AlertRuleInput>(initialForm);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState<{ tone: "success" | "error"; text: string } | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<AlertRule | null>(null);
  const admin = session.data?.user.role === "admin";
  const rules = query.data?.items ?? [];

  useEffect(() => {
    if (!open) return;
    setForm(editing ? formFromRule(editing) : initialForm());
    setError("");
  }, [editing, open]);

  function refresh() {
    void queryClient.invalidateQueries({ queryKey: queryKeys.alertRules });
  }

  const saveMutation = useMutation({
    mutationFn: () => editing ? api.updateAlertRule(editing.id, form) : api.createAlertRule(form),
    onSuccess: (rule) => {
      setOpen(false);
      setEditing(null);
      setNotice({ tone: "success", text: i18nT("host.m-8190adea", { p0: (rule.name) }) });
      refresh();
    },
    onError: (cause) => setError(cause instanceof ApiError ? cause.message : i18nT("host.m-d17ec12d")),
  });

  const deleteMutation = useMutation({
    mutationFn: (rule: AlertRule) => api.deleteAlertRule(rule.id),
    onSuccess: (_result, rule) => {
      setDeleteTarget(null);
      setNotice({ tone: "success", text: i18nT("host.m-b5ed88d6", { p0: (rule.name) }) });
      refresh();
    },
    onError: (cause) => setNotice({ tone: "error", text: cause instanceof ApiError ? cause.message : i18nT("host.m-958aa825") }),
  });

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!form.name.trim()) {
      setError(i18nT("host.m-16c25f35"));
      return;
    }
    if (!Number.isFinite(form.threshold)) {
      setError(i18nT("host.m-b37b6980"));
      return;
    }
    setError("");
    saveMutation.mutate();
  }

  return (
    <Card data-testid="host-alert-rules">
      <CardHeader>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div><CardTitle className="flex items-center gap-2"><BellRing className="h-4 w-4 text-primary" />{i18nT("host.m-16165e00")}</CardTitle><CardDescription>{i18nT("host.m-93ef0610")}</CardDescription></div>
          <Button size="sm" disabled={!admin} title={admin ? i18nT("host.m-4f937923") : i18nT("host.m-41dba4f5")} onClick={() => { setEditing(null); setOpen(true); }}><Plus className="h-4 w-4" />{i18nT("host.m-eae3b2e9")}</Button>
        </div>
      </CardHeader>
      <CardContent className="p-0">
        {notice ? <p role="status" className={notice.tone === "success" ? "border-b border-success/30 bg-success/10 px-4 py-2 text-sm text-success" : "border-b border-destructive/30 bg-destructive/5 px-4 py-2 text-sm text-destructive"}>{notice.text}</p> : null}
        {query.isLoading ? <p className="flex items-center gap-2 p-5 text-sm text-muted-foreground"><LoaderCircle className="h-4 w-4 animate-spin" />{i18nT("host.m-92c19958")}</p> : null}
        {query.isError ? <p role="alert" className="p-4 text-sm text-destructive">{query.error instanceof Error ? query.error.message : i18nT("host.m-d9e620a9")}</p> : null}
        {!query.isLoading && !query.isError && rules.length === 0 ? <p className="p-5 text-sm text-muted-foreground">{i18nT("host.m-821b9289")}</p> : null}
        {rules.length ? <Table className="min-w-[860px]"><TableHeader><TableRow><TableHead>{i18nT("host.m-ed904c68")}</TableHead><TableHead>{i18nT("host.m-72f1cf75")}</TableHead><TableHead>{i18nT("host.m-67589ea2")}</TableHead><TableHead>{i18nT("common.m-62e951a6")}</TableHead><TableHead>Webhook</TableHead><TableHead className="text-right">{i18nT("common.m-f3ea6d34")}</TableHead></TableRow></TableHeader><TableBody>{rules.map((rule) => (
          <TableRow key={rule.id} data-testid={`alert-rule-row-${rule.id}`}>
            <TableCell><p className="font-medium">{rule.name}</p><p className="text-[10px] text-muted-foreground">{rule.enabled ? i18nT("common.m-25d28431") : i18nT("common.m-0fe5a98e")}</p></TableCell>
            <TableCell className="text-xs">{metricLabels[rule.metric]} {operatorLabels[rule.operator]} <span className="font-mono font-medium">{rule.threshold}</span></TableCell>
            <TableCell className="text-xs">{rule.durationMinutes ? i18nT("common.m-e1c93031", { p0: (rule.durationMinutes) }) : i18nT("host.m-c574e787")}</TableCell>
            <TableCell><Badge variant={stateVariants[rule.lastState]}>{stateLabels[rule.lastState]}</Badge></TableCell>
            <TableCell className="max-w-48 truncate font-mono text-[10px] text-muted-foreground" title={rule.webhookUrl}>{rule.webhookUrl || "-"}</TableCell>
            <TableCell className="text-right"><div className="flex justify-end gap-1">
              <Button variant="ghost" size="icon-sm" aria-label={i18nT("host.m-22e6a813", { p0: (rule.name) })} disabled={!admin} onClick={() => { setEditing(rule); setOpen(true); }}><Pencil className="h-4 w-4" /></Button>
              <Button variant="ghost" size="icon-sm" aria-label={i18nT("host.m-e098132f", { p0: (rule.name) })} disabled={!admin || deleteMutation.isPending} onClick={() => setDeleteTarget(rule)}><Trash2 className="h-4 w-4" /></Button>
            </div></TableCell>
          </TableRow>
        ))}</TableBody></Table> : null}
      </CardContent>

      <Modal open={open} onClose={() => { if (!saveMutation.isPending) setOpen(false); }} title={editing ? i18nT("host.m-7fd3a420") : i18nT("host.m-4f937923")} description={i18nT("host.m-91f662d1")} testId="alert-rule-modal" footer={<><Button variant="ghost" disabled={saveMutation.isPending} onClick={() => setOpen(false)}>{i18nT("common.m-4d0b4688")}</Button><Button form="alert-rule-form" type="submit" disabled={saveMutation.isPending}>{i18nTN("host.m-c7300780", { p0: (saveMutation.isPending ? <LoaderCircle className="h-4 w-4 animate-spin" /> : null) })}</Button></>}>
        <form id="alert-rule-form" className="space-y-4" onSubmit={submit}>
          <div className="space-y-2"><Label htmlFor="alert-rule-name">{i18nT("common.m-1937bcb1")}</Label><Input id="alert-rule-name" data-testid="alert-rule-name" value={form.name} maxLength={64} onChange={(event) => setForm({ ...form, name: event.target.value })} placeholder={i18nT("host.m-f0af3036")} /></div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-2"><Label htmlFor="alert-rule-metric">{i18nT("host.m-1dfc810a")}</Label><select id="alert-rule-metric" value={form.metric} onChange={(event) => setForm({ ...form, metric: event.target.value as AlertMetric })} className="h-9 w-full rounded-md border border-input bg-card px-3 text-sm">{Object.entries(metricLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></div>
            <div className="space-y-2"><Label htmlFor="alert-rule-operator">{i18nT("host.m-72f1cf75")}</Label><select id="alert-rule-operator" value={form.operator} onChange={(event) => setForm({ ...form, operator: event.target.value as AlertOperator })} className="h-9 w-full rounded-md border border-input bg-card px-3 text-sm">{Object.entries(operatorLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></div>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-2"><Label htmlFor="alert-rule-threshold">{i18nT("host.m-495e788d")}</Label><Input id="alert-rule-threshold" data-testid="alert-rule-threshold" type="number" min={0} max={100} step={0.1} value={form.threshold} onChange={(event) => setForm({ ...form, threshold: Number(event.target.value) })} /></div>
            <div className="space-y-2"><Label htmlFor="alert-rule-duration">{i18nT("host.m-d97f25ca")}</Label><Input id="alert-rule-duration" type="number" min={0} max={1440} value={form.durationMinutes} onChange={(event) => setForm({ ...form, durationMinutes: Number(event.target.value) })} /></div>
          </div>
          <div className="space-y-2"><Label htmlFor="alert-rule-webhook">{i18nT("host.m-1298f958")}</Label><Input id="alert-rule-webhook" value={form.webhookUrl} onChange={(event) => setForm({ ...form, webhookUrl: event.target.value })} placeholder="https://hooks.example.com/virtmgr" /></div>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={form.enabled} onChange={(event) => setForm({ ...form, enabled: event.target.checked })} className="h-4 w-4 accent-primary" />{i18nT("host.m-33676b36")}</label>
          {error ? <p role="alert" className="rounded-md border border-destructive/30 bg-destructive/5 px-3 py-2 text-xs text-destructive">{error}</p> : null}
        </form>
      </Modal>

      <Modal open={deleteTarget !== null} onClose={() => setDeleteTarget(null)} title={i18nT("host.m-fb9b26e2")} description={i18nT("host.m-853c8fc6")} testId="alert-rule-delete-modal" footer={<><Button variant="ghost" onClick={() => setDeleteTarget(null)}>{i18nT("common.m-4d0b4688")}</Button><Button variant="destructive" disabled={deleteMutation.isPending} onClick={() => { if (deleteTarget) deleteMutation.mutate(deleteTarget); }}>{i18nTN("common.m-d70560b3", { p0: (deleteMutation.isPending ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />) })}</Button></>}>
        <p className="text-sm">{i18nT("host.m-060d43cc")} <span className="font-medium">{deleteTarget?.name}</span>{punctuation("question")}</p>
      </Modal>
    </Card>
  );
}
