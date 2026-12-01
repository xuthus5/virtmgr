import { useState } from "react";
import { CheckCircle2, ChevronLeft, ChevronRight, Download, LoaderCircle, ScrollText, ShieldAlert, XCircle } from "lucide-react";
import { api } from "@/api/client";
import type { AuditEvent, AuditEventFilters, AuditResult, Role } from "@/api/types";
import { ErrorState, LoadingState } from "@/components/feedback/states";
import { PageHeader } from "@/components/layout/page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useSessionQuery } from "@/features/auth/use-session";
import { useAuditEventsQuery } from "@/features/audit/use-audit-events-query";

import { currentLocale, i18nT } from "@/i18n";
const pageSize = 20;

const actions = [
  { value: "vm.create", label: i18nT("common.m-c89b297b") },
  { value: "vm.clone", label: i18nT("common.m-c450d275") },
  { value: "vm.import", label: i18nT("common.m-4db5eeac") },
  { value: "vm.backup", label: i18nT("common.m-7ea9ecfe") },
  { value: "backup.create", label: i18nT("common.m-f4587bf8") },
  { value: "backup.verify", label: i18nT("common.m-2fbace59") },
  { value: "backup.restore", label: i18nT("audit.m-35a251c9") },
  { value: "backup.delete", label: i18nT("common.m-749438d2") },
  { value: "backup.pin", label: i18nT("audit.m-85d9fb06") },
  { value: "backup.schedule.create", label: i18nT("audit.m-1a81d3b9") },
  { value: "backup.schedule.update", label: i18nT("audit.m-b795ee77") },
  { value: "backup.schedule.delete", label: i18nT("audit.m-133af232") },
  { value: "backup.schedule", label: i18nT("audit.m-ede98287") },
  { value: "backup.schedule.run", label: i18nT("audit.m-c4f17e0c") },
  { value: "backup.repository.create", label: i18nT("common.m-490f427b") },
  { value: "backup.repository.update", label: i18nT("audit.m-b25c8468") },
  { value: "backup.repository.delete", label: i18nT("common.m-de4fddb8") },
  { value: "vm.delete", label: i18nT("common.m-69c51cf2") },
  { value: "vm.export", label: i18nT("common.m-a0c3b4c7") },
  { value: "vm.xml.update", label: i18nT("audit.m-7ee0f766") },
  { value: "vm.iso.eject", label: i18nT("audit.m-018355f4") },
  { value: "vm.config.version.create", label: i18nT("audit.m-55ccfbc5") },
  { value: "vm.config.version.pin", label: i18nT("audit.m-54f7e1f0") },
  { value: "vm.config.rollback", label: i18nT("audit.m-bd28ef55") },
  { value: "vm.autostart", label: i18nT("audit.m-57340c84") },
  { value: "vm.resources.update", label: i18nT("audit.m-fa82bb75") },
  { value: "vm.disk.resize", label: i18nT("audit.m-58e48de9") },
  { value: "vm.disk.migrate", label: i18nT("common.m-150154f2") },
  { value: "vm.disk.qos.update", label: i18nT("audit.m-5a709c5e") },
  { value: "vm.network.qos.update", label: i18nT("audit.m-2d2851f1") },
  { value: "vm.boot.update", label: i18nT("audit.m-d460fbf4") },
  { value: "vm.cpu.update", label: i18nT("audit.m-7108dc80") },
  { value: "vm.guest_agent.diagnostics", label: i18nT("audit.m-701de4e9") },
  { value: "vm.guest_agent.filesystem.grow", label: i18nT("audit.m-68bf7881") },
  { value: "vm.start", label: i18nT("audit.m-1c0029aa") },
  { value: "vm.shutdown", label: i18nT("audit.m-7a7ddcfa") },
  { value: "vm.reboot", label: i18nT("audit.m-8f8348ca") },
  { value: "vm.reset", label: i18nT("common.m-cae00a80") },
  { value: "vm.pause", label: i18nT("audit.m-630475c2") },
  { value: "vm.resume", label: i18nT("common.m-7c9225db") },
  { value: "vm.destroy", label: i18nT("common.m-e740bf94") },
  { value: "vm.snapshot.create", label: i18nT("common.m-82f545bd") },
  { value: "vm.snapshot.revert", label: i18nT("common.m-2234ac2d") },
  { value: "vm.snapshot.delete", label: i18nT("common.m-5b62e0a8") },
  { value: "vm.snapshot_policy.create", label: i18nT("audit.m-791d1153") },
  { value: "vm.snapshot_policy.update", label: i18nT("audit.m-5e839ca0") },
  { value: "vm.snapshot_policy.delete", label: i18nT("audit.m-0cc4c93b") },
  { value: "vm.snapshot.schedule", label: i18nT("audit.m-782eb385") },
  { value: "vm.device.attach", label: i18nT("audit.m-1f47abdb") },
  { value: "vm.device.detach", label: i18nT("audit.m-a2f037f5") },
  { value: "vm_template.create", label: i18nT("audit.m-47c09002") },
  { value: "vm_template.update", label: i18nT("audit.m-70abccfa") },
  { value: "vm_template.delete", label: i18nT("audit.m-583751b9") },
  { value: "storage.volume.create", label: i18nT("common.m-19f07aad") },
  { value: "storage.volume.upload", label: i18nT("common.m-012f4869") },
  { value: "storage.volume.convert", label: i18nT("audit.m-9fb2d60f") },
  { value: "storage.volume.flatten", label: i18nT("common.m-391d88ea") },
  { value: "storage.volume.delete", label: i18nT("common.m-c4cf59f7") },
  { value: "storage.pool.create", label: i18nT("common.m-42a7ecb2") },
  { value: "storage.pool.start", label: i18nT("audit.m-32908094") },
  { value: "storage.pool.stop", label: i18nT("audit.m-0f750783") },
  { value: "storage.pool.refresh", label: i18nT("audit.m-15d81211") },
  { value: "storage.pool.delete", label: i18nT("audit.m-efa37c60") },
  { value: "network.create", label: i18nT("common.m-719abd9a") },
  { value: "network.update", label: i18nT("audit.m-5eca506a") },
  { value: "network.dhcp.host.add", label: i18nT("audit.m-5085e802") },
  { value: "network.dhcp.host.delete", label: i18nT("common.m-08034bc7") },
  { value: "network.dns.host.add", label: i18nT("audit.m-43f93469") },
  { value: "network.dns.host.delete", label: i18nT("audit.m-53bcfa02") },
  { value: "network.start", label: i18nT("common.m-ff3a10da") },
  { value: "network.stop", label: i18nT("common.m-ceeac839") },
  { value: "network.delete", label: i18nT("common.m-8fb33fce") },
  { value: "user.create", label: i18nT("audit.m-315315d6") },
  { value: "user.update", label: i18nT("audit.m-817e4a85") },
  { value: "user.password.change", label: i18nT("audit.m-0ae20ac3") },
  { value: "user.password.reset", label: i18nT("audit.m-7f7bb191") },
  { value: "user.session.revoke", label: i18nT("audit.m-539df9bc") },
  { value: "api_token.create", label: i18nT("audit.m-61af91d2") },
  { value: "api_token.revoke", label: i18nT("audit.m-abad098d") },
  { value: "image.register", label: i18nT("common.m-8883f8b1") },
  { value: "image.refresh", label: i18nT("audit.m-89cf62c2") },
  { value: "image.unregister", label: i18nT("audit.m-0e8fce05") },
  { value: "task.cancel", label: i18nT("audit.m-d258a63c") },
  { value: "audit.export", label: i18nT("audit.m-5dceb021") },
  { value: "settings.readonly.update", label: i18nT("audit.m-faf42f12") },
];

const actionLabels = new Map(actions.map((action) => [action.value, action.label]));

const roleLabels: Record<Role, string> = {
  viewer: i18nT("common.m-0c993301"),
  operator: i18nT("common.m-a2e1d2bc"),
  admin: i18nT("common.m-ef84e765"),
};

const targetKindLabels: Record<string, string> = {
  vm: i18nT("common.m-5aeca041"),
  backup: i18nT("common.m-2aadd3e0"),
  backup_schedule: i18nT("audit.m-96cb4224"),
  backup_repository: i18nT("common.m-5fcc0b13"),
  vm_snapshot: i18nT("common.m-83caf1ba"),
  vm_template: i18nT("common.m-c0092fd8"),
  storage_pool: i18nT("common.m-6440c615"),
  storage_volume: i18nT("common.m-72dfc136"),
  network: i18nT("common.m-e462953b"),
  user: i18nT("common.m-9ba763ea"),
  audit: i18nT("common.m-7666cd43"),
  settings: i18nT("common.m-e976eab5"),
};

const timeFormatter = new Intl.DateTimeFormat(currentLocale(), {
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  hour12: false,
});

function formatTime(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : timeFormatter.format(date);
}

function formatDetailValue(value: unknown): string {
  if (value === null) return "null";
  if (typeof value === "object") return JSON.stringify(value);
  return String(value);
}

function detailSummary(detail?: Record<string, unknown>) {
  if (!detail) return "-";
  const entries = Object.entries(detail);
  if (!entries.length) return "-";
  return entries.map(([key, value]) => `${key}: ${formatDetailValue(value)}`).join(" · ");
}

function AuditRow({ event }: { event: AuditEvent }) {
  const success = event.result === "success";
  const detail = detailSummary(event.detail);
  return (
    <TableRow data-testid={`audit-row-${event.id}`}>
      <TableCell className="whitespace-nowrap font-mono text-xs text-muted-foreground">{formatTime(event.occurredAt)}</TableCell>
      <TableCell>
        <p className="font-medium">{event.actor}</p>
        <p className="text-[10px] text-muted-foreground">{roleLabels[event.role] ?? event.role}</p>
      </TableCell>
      <TableCell>
        <p className="font-medium">{actionLabels.get(event.action) ?? event.action}</p>
        <p className="font-mono text-[10px] text-muted-foreground">{event.action}</p>
      </TableCell>
      <TableCell>
        <Badge variant="outline">{targetKindLabels[event.targetKind] ?? event.targetKind}</Badge>
        <p className="mt-1 max-w-56 truncate font-mono text-xs text-muted-foreground" title={event.targetId}>{event.targetId}</p>
      </TableCell>
      <TableCell>
        <Badge variant={success ? "success" : "destructive"} className="whitespace-nowrap">
          {success ? <CheckCircle2 className="h-3 w-3" /> : <XCircle className="h-3 w-3" />}
          {success ? i18nT("audit.m-51991a5d") : i18nT("common.m-3e3c8068")}
        </Badge>
      </TableCell>
      <TableCell><span className="font-mono text-xs">{event.sourceIp}</span></TableCell>
      <TableCell><span className="block max-w-[26rem] truncate text-xs text-muted-foreground" title={detail}>{detail}</span></TableCell>
    </TableRow>
  );
}

export function AuditPage() {
  const session = useSessionQuery();
  const [action, setAction] = useState("");
  const [result, setResult] = useState<"" | AuditResult>("");
  const [targetId, setTargetId] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [page, setPage] = useState(1);
  const [exporting, setExporting] = useState<"json" | "csv" | "">("");
  const [exportError, setExportError] = useState("");
  const isAdmin = session.data?.user.role === "admin";
  const filters: AuditEventFilters = {
    action: action || undefined,
    result: result || undefined,
    targetId: targetId.trim() || undefined,
    from: from ? new Date(from).toISOString() : undefined,
    to: to ? new Date(to).toISOString() : undefined,
    page,
    pageSize,
  };
  const query = useAuditEventsQuery(filters, isAdmin);

  if (!session.data) return <LoadingState label={i18nT("common.m-29b47d24")} />;
  if (!isAdmin) {
    return (
      <>
        <PageHeader title={i18nT("common.m-7666cd43")} breadcrumb={i18nT("audit.m-d1897b86")} description={i18nT("audit.m-8356a56e")} />
        <Card>
          <CardContent className="flex flex-col items-center py-14 text-center">
            <ShieldAlert className="h-8 w-8 text-warning" />
            <p className="mt-4 font-medium">{i18nT("audit.m-43c35a4e")}</p>
            <p className="mt-1 text-sm text-muted-foreground">{i18nT("audit.m-577a1e14")}</p>
          </CardContent>
        </Card>
      </>
    );
  }

  const events = query.data?.items ?? [];
  const total = query.data?.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const firstItem = total === 0 ? 0 : (page - 1) * pageSize + 1;
  const lastItem = Math.min(page * pageSize, total);

  async function exportAudit(format: "json" | "csv") {
    if (from && to && new Date(from) > new Date(to)) {
      setExportError(i18nT("audit.m-c5640d89"));
      return;
    }
    setExportError("");
    setExporting(format);
    try {
      const { blob, filename } = await api.exportAuditEvents(filters, format);
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = filename;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 0);
    } catch (cause) {
      setExportError(cause instanceof Error ? cause.message : i18nT("audit.m-78f78cc7"));
    } finally {
      setExporting("");
    }
  }

  return (
    <>
      <PageHeader
        title={i18nT("common.m-7666cd43")}
        breadcrumb={i18nT("audit.m-d1897b86")}
        description={i18nT("audit.m-441908c7")}
        actions={<Badge variant="outline"><ScrollText className="h-3 w-3" />{i18nT("audit.m-90641b2f")}</Badge>}
      />

      <Card>
        <CardHeader>
          <CardTitle>{i18nT("audit.m-6fcdba1f")}</CardTitle>
          <CardDescription>{i18nT("audit.m-1dc6f9d4")}</CardDescription>
        </CardHeader>
        <CardContent className="p-0">
          <div className="flex flex-col gap-3 border-b p-4 xl:flex-row xl:items-center xl:flex-wrap" data-testid="audit-filters">
            <select
              aria-label={i18nT("audit.m-6eb7dcc9")}
              data-testid="audit-action-filter"
              value={action}
              onChange={(event) => { setAction(event.target.value); setPage(1); }}
              className="h-9 rounded-md border border-input bg-card px-3 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <option value="">{i18nT("audit.m-81cec5c4")}</option>
              {actions.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
            </select>
            <select
              aria-label={i18nT("audit.m-79b8d6bf")}
              data-testid="audit-result-filter"
              value={result}
              onChange={(event) => { setResult(event.target.value as "" | AuditResult); setPage(1); }}
              className="h-9 rounded-md border border-input bg-card px-3 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <option value="">{i18nT("audit.m-4b70d096")}</option>
              <option value="success">{i18nT("audit.m-51991a5d")}</option>
              <option value="failure">{i18nT("common.m-3e3c8068")}</option>
            </select>
            <input
              aria-label={i18nT("audit.m-dec6f439")}
              data-testid="audit-target-filter"
              value={targetId}
              onChange={(event) => { setTargetId(event.target.value); setPage(1); }}
              placeholder={i18nT("audit.m-7c727b3b")}
              className="h-9 rounded-md border border-input bg-card px-3 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            />
            <input
              aria-label={i18nT("audit.m-8df2b40d")}
              type="datetime-local"
              value={from}
              onChange={(event) => { setFrom(event.target.value); setPage(1); }}
              className="h-9 rounded-md border border-input bg-card px-3 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            />
            <input
              aria-label={i18nT("audit.m-aa508eba")}
              type="datetime-local"
              value={to}
              onChange={(event) => { setTo(event.target.value); setPage(1); }}
              className="h-9 rounded-md border border-input bg-card px-3 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            />
            <div className="flex items-center gap-2 xl:ml-auto">
              <Button variant="outline" size="sm" data-testid="audit-export-json" disabled={Boolean(exporting)} onClick={() => void exportAudit("json")}>
                {exporting === "json" ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}JSON
              </Button>
              <Button variant="outline" size="sm" data-testid="audit-export-csv" disabled={Boolean(exporting)} onClick={() => void exportAudit("csv")}>
                {exporting === "csv" ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}CSV
              </Button>
            </div>
            <p className="text-xs text-muted-foreground" data-testid="audit-total">{i18nT("audit.m-40ba9bde", { p0: (total) })}</p>
          </div>

          {exportError ? <p className="mx-4 mt-4 rounded-md border border-destructive/30 bg-destructive/5 px-3 py-2 text-xs text-destructive" role="alert">{exportError}</p> : null}

          {query.isLoading ? <LoadingState label={i18nT("audit.m-df442fc9")} /> : null}
          {query.isError ? <ErrorState message={query.error instanceof Error ? query.error.message : i18nT("audit.m-aa11ab4b")} onRetry={() => void query.refetch()} className="m-4" /> : null}
          {!query.isLoading && !query.isError && events.length === 0 ? (
            <div className="px-5 py-16 text-center" data-testid="audit-empty">
              <ScrollText className="mx-auto h-7 w-7 text-muted-foreground" />
              <p className="mt-3 text-sm font-medium">{i18nT("audit.m-45dd23a6")}</p>
              <p className="mt-1 text-xs text-muted-foreground">{i18nT("audit.m-98c073fe")}</p>
            </div>
          ) : null}
          {events.length ? (
            <Table className="min-w-[1080px]">
              <TableHeader>
                <TableRow>
                  <TableHead>{i18nT("common.m-89b4aa63")}</TableHead>
                  <TableHead>{i18nT("common.m-ffb50d38")}</TableHead>
                  <TableHead>{i18nT("audit.m-d9d98278")}</TableHead>
                  <TableHead>{i18nT("common.m-c5ca3950")}</TableHead>
                  <TableHead>{i18nT("audit.m-0a2c91ce")}</TableHead>
                  <TableHead>{i18nT("audit.m-864086e8")}</TableHead>
                  <TableHead>{i18nT("common.m-4f55ee1e")}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>{events.map((event) => <AuditRow key={event.id} event={event} />)}</TableBody>
            </Table>
          ) : null}
          {query.data ? (
            <div className="flex flex-col gap-3 border-t p-4 sm:flex-row sm:items-center" data-testid="audit-pagination">
              <p className="text-xs text-muted-foreground">{i18nT("common.m-a08c77a9", { p0: (firstItem), p1: (lastItem), p2: (total) })}</p>
              <div className="flex items-center gap-2 sm:ml-auto">
                <Button variant="outline" size="sm" data-testid="audit-prev" disabled={page <= 1 || query.isFetching} title={query.isFetching ? i18nT("audit.m-905f1b13") : page <= 1 ? i18nT("common.m-6d9a3f4b") : i18nT("audit.m-744befe1")} onClick={() => setPage((current) => Math.max(1, current - 1))}>
                  <ChevronLeft className="h-4 w-4" />{i18nT("common.m-b41561d8")} </Button>
                <span className="text-xs text-muted-foreground">{i18nT("common.m-75ffc023", { p0: (page), p1: (totalPages) })}</span>
                <Button variant="outline" size="sm" data-testid="audit-next" disabled={page >= totalPages || query.isFetching} title={query.isFetching ? i18nT("audit.m-905f1b13") : page >= totalPages ? i18nT("common.m-2a2de9e1") : i18nT("audit.m-7876ccb3")} onClick={() => setPage((current) => Math.min(totalPages, current + 1))}>
                  {i18nT("common.m-67a246a3")}<ChevronRight className="h-4 w-4" />
                </Button>
              </div>
            </div>
          ) : null}
        </CardContent>
      </Card>
    </>
  );
}
