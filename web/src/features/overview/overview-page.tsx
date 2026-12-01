import { Link } from "@tanstack/react-router";
import { CircleDot, Cpu, MemoryStick, Pause, Power, RefreshCw, Server, TriangleAlert } from "lucide-react";
import { MetricCard } from "@/components/data/metric-card";
import { ResourceBar } from "@/components/data/resource-bar";
import { DetailItem } from "@/components/data/detail-item";
import { StatusBadge } from "@/components/feedback/status-badge";
import { ErrorState, LoadingState } from "@/components/feedback/states";
import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useOverviewQuery } from "@/features/overview/use-overview-query";
import { formatBytes } from "@/lib/utils";

import { i18nT, punctuation } from "@/i18n";
export function OverviewPage() {
  const overview = useOverviewQuery();

  if (overview.isLoading) return <LoadingState label={i18nT("overview.m-4616afbf")} className="min-h-[60vh]" />;
  if (overview.isError) {
    return <ErrorState message={overview.error instanceof Error ? overview.error.message : i18nT("overview.m-41c754ff")} onRetry={() => void overview.refetch()} className="mt-10" />;
  }
  const data = overview.data;
  if (!data) return null;

  return (
    <>
      <PageHeader
        title={i18nT("common.m-c122e175")}
        breadcrumb={i18nT("common.m-c122e175")}
        description={i18nT("overview.m-c925e0a9")}
        actions={<Button variant="outline" onClick={() => void overview.refetch()} disabled={overview.isFetching}><RefreshCw className={overview.isFetching ? "h-4 w-4 animate-spin" : "h-4 w-4"} />{overview.isFetching ? i18nT("overview.m-d47379f9") : i18nT("common.m-38108eaa")}</Button>}
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard label={i18nT("overview.m-398c6632")} value={data.counts.total} hint={i18nT("overview.m-7333bc3a")} icon={Server} tone="primary" testId="metric-total-value" />
        <MetricCard label={i18nT("common.m-59424970")} value={data.counts.running} hint="Running / Blocked" icon={CircleDot} tone="success" testId="metric-running-value" />
        <MetricCard label={i18nT("common.m-fcbae46b")} value={data.counts.paused} hint="Paused / Suspended" icon={Pause} tone={data.counts.paused ? "warning" : "neutral"} testId="metric-paused-value" />
        <MetricCard label={i18nT("common.m-4ce71639")} value={data.counts.shutoff + data.counts.failed} hint={i18nT("overview.m-e2ffcb3f", { p0: (data.counts.failed) })} icon={Power} tone={data.counts.failed ? "danger" : "neutral"} testId="metric-stopped-value" />
      </div>

      <div className="mt-4 grid gap-4 xl:grid-cols-[1.15fr_0.85fr]">
        <Card>
          <CardHeader>
            <CardTitle>{i18nT("common.m-4a385ec8")}</CardTitle>
            <CardDescription>{i18nT("overview.m-9a901682")}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="rounded-lg border bg-muted/25 p-4">
              <div className="mb-4 flex items-center gap-2 text-sm font-medium"><Cpu className="h-4 w-4 text-primary" />vCPU</div>
              <ResourceBar label={i18nT("common.m-ef63547f")} used={data.allocatedVcpus} total={data.host.cpus} displayUsed={`${data.allocatedVcpus} vCPU`} displayTotal={i18nT("overview.m-4f4dfd19", { p0: (data.host.cpus) })} />
            </div>
            <div className="rounded-lg border bg-muted/25 p-4">
              <div className="mb-4 flex items-center gap-2 text-sm font-medium"><MemoryStick className="h-4 w-4 text-primary" />{i18nT("common.m-d014ab77")}</div>
              <ResourceBar label={i18nT("common.m-61dec32f")} used={data.allocatedMemoryBytes} total={data.host.memoryBytes} displayUsed={formatBytes(data.allocatedMemoryBytes)} displayTotal={formatBytes(data.host.memoryBytes)} />
            </div>
            {data.warnings?.length ? <p className="rounded-md border border-warning/30 bg-warning/10 px-3 py-2 text-xs text-warning"><TriangleAlert className="mr-1 inline h-3.5 w-3.5" />{data.warnings.join(punctuation("list"))}</p> : null}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>{i18nT("common.m-5051a125")}</CardTitle>
            <CardDescription>{i18nT("overview.m-9fd66066")}</CardDescription>
          </CardHeader>
          <CardContent>
            <DetailItem label={i18nT("common.m-cfea5eb7")}>{data.host.cpuModel}</DetailItem>
            <DetailItem label="CPU">{i18nT("overview.m-37b399f9", { p0: (data.host.cpus), p1: (data.host.cpuCores) })}</DetailItem>
            <DetailItem label={i18nT("common.m-21328a85")}>{data.host.cpuMhz} MHz</DetailItem>
            <DetailItem label={i18nT("common.m-d014ab77")}>{formatBytes(data.host.memoryBytes)}</DetailItem>
          </CardContent>
        </Card>
      </div>

      <Card className="mt-4">
        <CardHeader>
          <div className="flex items-center justify-between gap-3">
            <div><CardTitle>{i18nT("overview.m-1f850951")}</CardTitle><CardDescription>{i18nT("overview.m-6ecf3c1a")}</CardDescription></div>
            <Button variant="ghost" size="sm" asChild><Link to="/vms">{i18nT("overview.m-ed2172fd")}</Link></Button>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          <Table className="min-w-[760px]">
            <TableHeader>
              <TableRow><TableHead>{i18nT("common.m-1be7ae4f")}</TableHead><TableHead>{i18nT("common.m-62e951a6")}</TableHead><TableHead>vCPU</TableHead><TableHead>{i18nT("common.m-d014ab77")}</TableHead><TableHead>{i18nT("common.m-79a16854")}</TableHead><TableHead>{i18nT("common.m-0cbda6b5")}</TableHead></TableRow>
            </TableHeader>
            <TableBody>
              {data.vms.map((vm) => (
                <TableRow key={vm.uuid}>
                  <TableCell>
                    <Link to="/vms/$uuid" params={{ uuid: vm.uuid }} className="font-medium text-primary hover:underline">{vm.name}</Link>
                    <p className="font-mono text-[10px] text-muted-foreground">{vm.uuid.slice(0, 8)}</p>
                  </TableCell>
                  <TableCell><StatusBadge state={vm.state} /></TableCell>
                  <TableCell className="tabular-nums">{vm.vcpus}</TableCell>
                  <TableCell className="tabular-nums">{formatBytes(vm.memoryBytes)}</TableCell>
                  <TableCell className="text-muted-foreground">{i18nT("overview.m-623ff9ed", { p0: (vm.disks.length) })}</TableCell>
                  <TableCell className="text-muted-foreground">{vm.interfaces[0]?.source ?? "-"}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </>
  );
}
