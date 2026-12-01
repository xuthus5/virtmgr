import { CircuitBoard, Cpu, Database, HardDrive, MemoryStick, Network as NetworkIcon, RefreshCw, Server, TriangleAlert } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { DetailItem } from "@/components/data/detail-item";
import { MetricCard } from "@/components/data/metric-card";
import { ResourceBar } from "@/components/data/resource-bar";
import { StatusBadge } from "@/components/feedback/status-badge";
import { ErrorState, LoadingState } from "@/components/feedback/states";
import { PageHeader } from "@/components/layout/page-header";
import { useHostDevicesQuery } from "@/features/host/use-host-devices-query";
import { AlertRulesCard } from "@/features/host/alert-rules-card";
import { useHostMetricsQuery, useHostQuery } from "@/features/host/use-host-query";
import { MetricHistoryCard } from "@/features/metrics/metric-history-card";
import { ResourceTrendCard } from "@/features/metrics/resource-trend-card";
import { formatBytes, percent } from "@/lib/utils";

import { i18nT, punctuation } from "@/i18n";
const deviceTypeLabels: Record<string, string> = {
  pci: "PCI",
  usb: i18nT("host.m-c158fd3c"),
  usb_device: i18nT("host.m-4b66928e"),
  net: i18nT("common.m-0cbda6b5"),
  storage: i18nT("host.m-80a49ea1"),
  drm: i18nT("host.m-d37c4f9d"),
};

export function HostPage() {
  const hostQuery = useHostQuery();
  const metricsQuery = useHostMetricsQuery();
  const devicesQuery = useHostDevicesQuery();

  if (hostQuery.isLoading) return <LoadingState label={i18nT("host.m-3bd7a900")} />;
  if (hostQuery.isError || !hostQuery.data) {
    return <ErrorState message={hostQuery.error instanceof Error ? hostQuery.error.message : i18nT("host.m-3e18bbea")} onRetry={() => void hostQuery.refetch()} />;
  }
  const data = hostQuery.data;
  const poolCapacity = data.storagePools.reduce((sum, pool) => sum + pool.capacityBytes, 0);
  const poolAllocation = data.storagePools.reduce((sum, pool) => sum + pool.allocationBytes, 0);
  const activeNetworks = data.networks.filter((network) => network.active).length;

  return (
    <>
      <PageHeader
        title={i18nT("common.m-13276aeb")}
        breadcrumb={i18nT("host.m-2ae46100")}
        description={i18nT("host.m-49297c2b")}
        actions={<Button variant="outline" onClick={() => void Promise.all([hostQuery.refetch(), devicesQuery.refetch()])} disabled={hostQuery.isFetching || devicesQuery.isFetching}><RefreshCw className={hostQuery.isFetching || devicesQuery.isFetching ? "h-4 w-4 animate-spin" : "h-4 w-4"} />{i18nT("common.m-38108eaa")}</Button>}
      />

      {data.warnings?.length ? (
        <div className="mb-4 flex items-start gap-2 rounded-lg border border-warning/35 bg-warning/10 px-4 py-3 text-sm text-warning" role="status" data-testid="host-warnings">
          <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{data.warnings.join(punctuation("clause"))}</span>
        </div>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard label={i18nT("host.m-65c860f6")} value={data.host.cpus} hint={i18nT("host.m-cb11983c", { p0: (data.host.cpuSockets), p1: (data.host.cpuCores) })} icon={Cpu} tone="primary" testId="host-cpu" />
        <MetricCard label={i18nT("host.m-c8353b5f")} value={formatBytes(data.host.memoryBytes)} icon={MemoryStick} tone="success" testId="host-memory" />
        <MetricCard label={i18nT("common.m-6440c615")} value={data.storagePools.length} hint={i18nT("host.m-e16d6e0f", { p0: (formatBytes(poolCapacity)) })} icon={Database} tone="neutral" testId="host-pools" />
        <MetricCard label={i18nT("common.m-e462953b")} value={data.networks.length} hint={i18nT("host.m-e58d41bd", { p0: (activeNetworks) })} icon={NetworkIcon} tone="neutral" testId="host-networks" />
      </div>

      <div className="mt-4">
        <ResourceTrendCard
          title={i18nT("host.m-9a63c357")}
          description={i18nT("host.m-f43545b4")}
          metrics={metricsQuery.data}
          isLoading={metricsQuery.isLoading}
          error={metricsQuery.isError ? (metricsQuery.error instanceof Error ? metricsQuery.error.message : i18nT("host.m-492a42f8")) : undefined}
          testId="host-metrics"
          historyKey="host"
        />
      </div>

      <div className="mt-4 grid gap-4 xl:grid-cols-2">
        <MetricHistoryCard scope="host" targetId="host" title={i18nT("host.m-be0f9519")} description={i18nT("host.m-c327ccd5")} testId="host-metric-history" />
        <AlertRulesCard />
      </div>

      <div className="mt-4 grid gap-4 xl:grid-cols-[1.1fr_0.9fr]">
        <Card>
          <CardHeader><CardTitle>{i18nT("common.m-4a385ec8")}</CardTitle><CardDescription>{i18nT("host.m-c7d884a5")}</CardDescription></CardHeader>
          <CardContent className="space-y-6">
            <div className="rounded-lg border bg-muted/25 p-4">
              <div className="mb-4 flex items-center gap-2 text-sm font-medium"><Cpu className="h-4 w-4 text-primary" />vCPU</div>
              <ResourceBar label={i18nT("common.m-ef63547f")} used={data.allocatedVcpus} total={data.host.cpus} displayUsed={`${data.allocatedVcpus} vCPU`} displayTotal={i18nT("host.m-203ccd11", { p0: (data.host.cpus) })} />
            </div>
            <div className="rounded-lg border bg-muted/25 p-4">
              <div className="mb-4 flex items-center gap-2 text-sm font-medium"><MemoryStick className="h-4 w-4 text-primary" />{i18nT("common.m-d014ab77")}</div>
              <ResourceBar label={i18nT("common.m-61dec32f")} used={data.allocatedMemoryBytes} total={data.host.memoryBytes} displayUsed={formatBytes(data.allocatedMemoryBytes)} displayTotal={formatBytes(data.host.memoryBytes)} />
            </div>
            <div className="rounded-lg border bg-muted/25 p-4">
              <div className="mb-4 flex items-center gap-2 text-sm font-medium"><HardDrive className="h-4 w-4 text-primary" />{i18nT("common.m-091ca521")}</div>
              <ResourceBar label={i18nT("host.m-fdca3baf")} used={poolAllocation} total={poolCapacity} displayUsed={formatBytes(poolAllocation)} displayTotal={formatBytes(poolCapacity)} />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle>{i18nT("host.m-6077af55")}</CardTitle><CardDescription>{i18nT("host.m-bc72a8d9")}</CardDescription></CardHeader>
          <CardContent>
            <DetailItem label={i18nT("host.m-8f5d8d56")}>{data.host.libvirtVersion}</DetailItem>
            <DetailItem label={i18nT("common.m-cfea5eb7")}>{data.host.cpuModel}</DetailItem>
            <DetailItem label={i18nT("host.m-8bc63505")}>{i18nT("host.m-f1512ac0", { p0: (data.host.cpuSockets), p1: (data.host.cpuCores), p2: (data.host.cpuThreads) })}</DetailItem>
            <DetailItem label={i18nT("common.m-21328a85")}>{data.host.cpuMhz} MHz</DetailItem>
          </CardContent>
        </Card>
      </div>

      <div className="mt-4 grid gap-4 xl:grid-cols-2">
        <Card>
          <CardHeader><CardTitle>{i18nT("common.m-6440c615")}</CardTitle><CardDescription>{i18nT("host.m-cc187ae9")}</CardDescription></CardHeader>
          <CardContent className="p-0">
            {data.storagePools.length ? <Table className="min-w-[720px]">
              <TableHeader><TableRow><TableHead>{i18nT("common.m-1be7ae4f")}</TableHead><TableHead>{i18nT("common.m-62e951a6")}</TableHead><TableHead>{i18nT("common.m-e4e46c72")}</TableHead><TableHead>{i18nT("common.m-5ca390fc")}</TableHead><TableHead>{i18nT("host.m-8ca02f90")}</TableHead></TableRow></TableHeader>
              <TableBody>{data.storagePools.map((pool) => (
                <TableRow key={pool.name} data-testid={`host-pool-row-${pool.name}`}>
                  <TableCell><p className="font-medium">{pool.name}</p><p className="max-w-52 truncate font-mono text-[11px] text-muted-foreground">{pool.targetPath || "-"}</p></TableCell>
                  <TableCell><Badge variant={pool.state === "active" ? "success" : pool.state === "inactive" ? "secondary" : "warning"}>{pool.state}</Badge></TableCell>
                  <TableCell className="font-mono text-xs">{pool.type}</TableCell>
                  <TableCell className="text-xs">{formatBytes(pool.capacityBytes)}</TableCell>
                  <TableCell className="text-xs">{percent(pool.allocationBytes, pool.capacityBytes)}%</TableCell>
                </TableRow>
              ))}</TableBody>
            </Table> : <p className="p-5 text-sm text-muted-foreground">{i18nT("host.m-fac00775")}</p>}
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle>{i18nT("common.m-e462953b")}</CardTitle><CardDescription>{i18nT("host.m-e8272796")}</CardDescription></CardHeader>
          <CardContent className="p-0">
            {data.networks.length ? <Table className="min-w-[760px]">
              <TableHeader><TableRow><TableHead>{i18nT("common.m-1be7ae4f")}</TableHead><TableHead>{i18nT("common.m-62e951a6")}</TableHead><TableHead>{i18nT("common.m-ed0eea8f")}</TableHead><TableHead>{i18nT("host.m-32a09735")}</TableHead><TableHead>{i18nT("common.m-67d2d797")}</TableHead></TableRow></TableHeader>
              <TableBody>{data.networks.map((network) => (
                <TableRow key={network.name} data-testid={`host-network-row-${network.name}`}>
                  <TableCell className="font-medium">{network.name}</TableCell>
                  <TableCell><Badge variant={network.active ? "success" : "secondary"}>{network.active ? i18nT("common.m-8c0daf7f") : i18nT("common.m-f1ebc7ee")}</Badge></TableCell>
                  <TableCell className="font-mono text-xs">{network.forwardMode || "isolated"}</TableCell>
                  <TableCell className="font-mono text-xs">{network.bridge || "-"}</TableCell>
                  <TableCell className="max-w-52 truncate font-mono text-xs text-muted-foreground">{network.addresses.map((address) => `${address.address}/${address.prefix}`).join(", ") || "-"}</TableCell>
                </TableRow>
              ))}</TableBody>
            </Table> : <p className="p-5 text-sm text-muted-foreground">{i18nT("host.m-b5e7f9cf")}</p>}
          </CardContent>
        </Card>
      </div>

      <Card className="mt-4">
        <CardHeader><CardTitle>{i18nT("host.m-08d92c0b")}</CardTitle><CardDescription>{i18nT("host.m-027d68bf")}</CardDescription></CardHeader>
        <CardContent className="p-0">
          {data.vms.length ? <Table className="min-w-[760px]">
            <TableHeader><TableRow><TableHead>{i18nT("common.m-1be7ae4f")}</TableHead><TableHead>{i18nT("common.m-62e951a6")}</TableHead><TableHead>UUID</TableHead><TableHead>vCPU</TableHead><TableHead>{i18nT("common.m-d014ab77")}</TableHead></TableRow></TableHeader>
            <TableBody>{data.vms.map((vm) => (
              <TableRow key={vm.uuid} data-testid={`host-vm-row-${vm.name}`}>
                <TableCell className="font-medium"><span className="inline-flex items-center gap-2"><Server className="h-3.5 w-3.5 text-muted-foreground" />{vm.name}</span></TableCell>
                <TableCell><StatusBadge state={vm.state} /></TableCell>
                <TableCell className="font-mono text-xs text-muted-foreground">{vm.uuid}</TableCell>
                <TableCell>{vm.vcpus}</TableCell>
                <TableCell>{formatBytes(vm.memoryBytes)}</TableCell>
              </TableRow>
            ))}</TableBody>
          </Table> : <p className="p-5 text-sm text-muted-foreground">{i18nT("host.m-fa2dffbc")}</p>}
        </CardContent>
      </Card>

      <Card className="mt-4">
        <CardHeader className="flex-row items-start justify-between gap-3">
          <div>
            <CardTitle className="flex items-center gap-2"><CircuitBoard className="h-4 w-4 text-primary" />{i18nT("host.m-844eb910")}</CardTitle>
            <CardDescription>{i18nT("host.m-fc4cca6e")}</CardDescription>
          </div>
          <Badge variant="outline" data-testid="host-device-total">{devicesQuery.data?.total ?? "-"}</Badge>
        </CardHeader>
        <CardContent className="p-0">
          {devicesQuery.isLoading ? (
            <p className="p-5 text-sm text-muted-foreground" data-testid="host-devices-loading">{i18nT("host.m-881357ae")}</p>
          ) : devicesQuery.isError ? (
            <div className="flex flex-col items-start gap-3 p-5 text-sm text-destructive" data-testid="host-devices-error">
              <span>{devicesQuery.error instanceof Error ? devicesQuery.error.message : i18nT("common.m-7e6eb06d")}</span>
              <Button variant="outline" size="sm" onClick={() => void devicesQuery.refetch()}>{i18nT("common.m-e2d53a6d")}</Button>
            </div>
          ) : devicesQuery.data?.items.length ? <Table className="min-w-[1080px]">
            <TableHeader><TableRow><TableHead>{i18nT("common.m-e4e46c72")}</TableHead><TableHead>{i18nT("common.m-01f2c16c")}</TableHead><TableHead>{i18nT("common.m-67d2d797")}</TableHead><TableHead>{i18nT("host.m-1c743d7b")}</TableHead><TableHead>{i18nT("common.m-307ca13f")}</TableHead><TableHead>{i18nT("common.m-62e951a6")}</TableHead></TableRow></TableHeader>
            <TableBody>{devicesQuery.data.items.map((device) => (
              <TableRow key={device.name} data-testid={`host-device-row-${device.name}`}>
                <TableCell><Badge variant="outline">{deviceTypeLabels[device.type] ?? device.type}</Badge><p className="mt-1 font-mono text-[10px] text-muted-foreground">{device.capabilities.join(", ")}</p></TableCell>
                <TableCell><p className="font-medium">{device.name}</p><p className="max-w-60 truncate font-mono text-[11px] text-muted-foreground">{device.parent || i18nT("host.m-9b8ac432")}</p></TableCell>
                <TableCell className="font-mono text-xs">{device.address || "-"}</TableCell>
                <TableCell><p>{device.vendor || device.vendorId || "-"}</p><p className="max-w-60 truncate text-xs text-muted-foreground">{device.product || device.productId || "-"}</p></TableCell>
                <TableCell className="font-mono text-xs">{device.driver || "-"}</TableCell>
                <TableCell><Badge variant={device.active ? "success" : "secondary"}>{device.active ? i18nT("common.m-0373ff92") : i18nT("host.m-211357d2")}</Badge></TableCell>
              </TableRow>
            ))}</TableBody>
          </Table> : <p className="p-5 text-sm text-muted-foreground" data-testid="host-devices-empty">{i18nT("host.m-6865bc37")}</p>}
        </CardContent>
      </Card>
    </>
  );
}
