import { Link } from "@tanstack/react-router";
import { Archive, ArrowRight } from "lucide-react";
import type { BackupStatus } from "@/api/types";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useBackupsQuery } from "@/features/backups/use-backups-query";

import { currentLocale, i18nT } from "@/i18n";
const statusLabels: Record<BackupStatus, string> = {
  running: i18nT("common.m-9581738b"),
  completed: i18nT("common.m-e99b48a2"),
  failed: i18nT("common.m-3e3c8068"),
  interrupted: i18nT("common.m-8dd5ad76"),
  deleting: i18nT("common.m-ba46be97"),
  delete_failed: i18nT("common.m-72250c59"),
};

const statusTones: Record<BackupStatus, "success" | "warning" | "destructive" | "secondary"> = {
  running: "warning",
  completed: "success",
  failed: "destructive",
  interrupted: "secondary",
  deleting: "warning",
  delete_failed: "destructive",
};

function formatTime(value?: string) {
  if (!value) return "-";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleString(currentLocale(), { hour12: false });
}

function formatBytes(value: number) {
  if (value <= 0) return "0 B";
  const units = ["B", "KiB", "MiB", "GiB", "TiB"];
  let size = value;
  let index = 0;
  while (size >= 1024 && index < units.length - 1) {
    size /= 1024;
    index += 1;
  }
  return `${size >= 100 || index === 0 ? size.toFixed(0) : size.toFixed(1)} ${units[index]}`;
}

export function VMRecentBackupsCard({ uuid }: { uuid: string }) {
  const query = useBackupsQuery({ vmUuid: uuid, pageSize: 5 });
  const items = query.data?.items ?? [];
  return (
    <Card className="mt-4" data-testid="vm-recent-backups-card">
      <CardHeader className="flex-row items-start justify-between gap-3">
        <div>
          <CardTitle className="flex items-center gap-2"><Archive className="h-4 w-4 text-primary" />{i18nT("vms.m-2cb2d49d")}</CardTitle>
          <CardDescription>{i18nT("vms.m-039b8ce0")}</CardDescription>
        </div>
        <Link to="/backups" className="inline-flex shrink-0 items-center gap-1 text-xs font-medium text-primary hover:underline">{i18nT("common.m-b031a149")}<ArrowRight className="h-3.5 w-3.5" /></Link>
      </CardHeader>
      <CardContent className="p-0">
        {query.isLoading ? <p className="px-5 pb-5 text-sm text-muted-foreground">{i18nT("vms.m-f4deaa02")}</p> : null}
        {query.isError ? <p role="alert" className="mx-5 mb-5 rounded-md border border-destructive/30 bg-destructive/5 px-3 py-2 text-xs text-destructive">{i18nT("vms.m-66d47ead")}{query.error instanceof Error ? query.error.message : i18nT("vms.m-0bb32f48")}</p> : null}
        {!query.isLoading && !query.isError && items.length === 0 ? <p className="px-5 pb-5 text-sm text-muted-foreground">{i18nT("vms.m-8d1fc7db")}</p> : null}
        {items.length ? <Table className="min-w-[640px]"><TableHeader><TableRow><TableHead>{i18nT("common.m-2aadd3e0")}</TableHead><TableHead>{i18nT("common.m-62e951a6")}</TableHead><TableHead>{i18nT("common.m-fd20702c")}</TableHead><TableHead>{i18nT("common.m-84e3802f")}</TableHead><TableHead>{i18nT("common.m-20feecea")}</TableHead></TableRow></TableHeader><TableBody>{items.map((backup) => <TableRow key={backup.id} data-testid={`vm-recent-backup-${backup.id}`}><TableCell><p className="max-w-64 truncate font-medium">{backup.name}</p><p className="font-mono text-[10px] text-muted-foreground">{backup.id}</p></TableCell><TableCell><Badge variant={statusTones[backup.status]}>{statusLabels[backup.status]}</Badge></TableCell><TableCell className="whitespace-nowrap">{formatBytes(backup.totalBytes)}</TableCell><TableCell className="whitespace-nowrap text-xs">{formatTime(backup.completedAt || backup.createdAt)}</TableCell><TableCell><Badge variant={backup.verifyStatus === "verified" ? "success" : backup.verifyStatus === "failed" ? "destructive" : "secondary"}>{backup.verifyStatus === "verified" ? i18nT("vms.m-dcc42332") : backup.verifyStatus === "failed" ? i18nT("common.m-3e3c8068") : i18nT("common.m-dd9429c8")}</Badge></TableCell></TableRow>)}</TableBody></Table> : null}
      </CardContent>
    </Card>
  );
}
