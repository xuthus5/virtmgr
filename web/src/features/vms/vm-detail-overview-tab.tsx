import { Cpu, HardDrive, MemoryStick, Network } from "lucide-react";
import type { ResourceMetrics, VM } from "@/api/types";
import { MetricCard } from "@/components/data/metric-card";
import { VMConsoleCard } from "@/features/console/vm-console-card";
import { MetricHistoryCard } from "@/features/metrics/metric-history-card";
import { ResourceTrendCard } from "@/features/metrics/resource-trend-card";
import { formatBytes } from "@/lib/utils";

import { i18nT } from "@/i18n";
export function VMDetailOverviewTab({ vm, uuid, canMutate, consoleReason, metrics, metricsLoading, metricsError }: {
  vm: VM;
  uuid: string;
  canMutate: boolean;
  consoleReason: string;
  metrics: ResourceMetrics | undefined;
  metricsLoading: boolean;
  metricsError?: string;
}) {
  return <div role="tabpanel" id="vm-tabpanel-overview" aria-labelledby="vm-tab-overview" data-testid="vm-tabpanel-overview">
    <VMConsoleCard uuid={uuid} graphics={vm.graphics} serials={vm.serials} state={vm.state} canConnect={canMutate} disabledReason={consoleReason} />

    <div className="mt-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <MetricCard label="vCPU" value={vm.vcpus} hint={i18nT("vms.m-d789e83d", { p0: (vm.maxVcpus || vm.vcpus) })} icon={Cpu} tone="primary" testId="vm-detail-vcpus" />
      <MetricCard label={i18nT("common.m-d014ab77")} value={formatBytes(vm.memoryBytes)} hint={i18nT("vms.m-3a0b7dd3", { p0: (formatBytes(vm.maxMemoryBytes)) })} icon={MemoryStick} tone="success" testId="vm-detail-memory" />
      <MetricCard label={i18nT("common.m-79a16854")} value={vm.disks.length} hint={i18nT("vms.m-0364d221")} icon={HardDrive} tone="neutral" testId="vm-detail-disks" />
      <MetricCard label={i18nT("common.m-481ce9b7")} value={vm.interfaces.length} hint={i18nT("vms.m-ca18a97d")} icon={Network} tone="neutral" testId="vm-detail-interfaces" />
    </div>

    <div className="mt-4">
      <ResourceTrendCard title={i18nT("vms.m-acb51823")} description={i18nT("vms.m-a5321771")} metrics={metrics} isLoading={metricsLoading} error={metricsError} testId="vm-metrics" historyKey={uuid} showDiskIO />
    </div>

    <div className="mt-4">
      <MetricHistoryCard scope="vm" targetId={uuid} title={i18nT("vms.m-3f5fc001")} description={i18nT("vms.m-34e3c51b")} testId="vm-metric-history" />
    </div>
  </div>;
}
