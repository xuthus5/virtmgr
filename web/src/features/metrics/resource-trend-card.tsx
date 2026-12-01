import { useEffect, useState } from "react";
import { Cpu, HardDrive, MemoryStick, Network } from "lucide-react";
import type { ResourceMetrics } from "@/api/types";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { appendMetricSample, formatCPUPercent, formatRate, maxMetricSamples } from "@/features/metrics/metric-history";
import { formatBytes, percent } from "@/lib/utils";

import { i18nT } from "@/i18n";
type Series = {
  label: string;
  values: number[];
  className: string;
};

type TrendChartProps = {
  series: Series[];
  max?: number;
  testId: string;
};

function chartPoints(values: number[], maxValue: number): string {
  if (values.length === 0) return "";
  return values
    .map((value, index) => {
      const x = values.length === 1 ? 100 : (index / (values.length - 1)) * 100;
      const ratio = Math.min(1, Math.max(0, value / Math.max(maxValue, 1)));
      return `${x.toFixed(2)},${(30 - ratio * 27).toFixed(2)}`;
    })
    .join(" ");
}

function TrendChart({ series, max, testId }: TrendChartProps) {
  const values = series.flatMap((item) => item.values);
  const maxValue = max ?? Math.max(1, ...values);
  return (
    <svg
      viewBox="0 0 100 32"
      preserveAspectRatio="none"
      className="h-16 w-full overflow-visible"
      role="img"
      aria-label={i18nT("metrics.m-ffb5d729", { p0: (series.map((item) => item.label).join("、")) })}
      data-testid={testId}
      data-samples={Math.max(0, ...series.map((item) => item.values.length))}
    >
      {[9, 18, 27].map((y) => (
        <line key={y} x1="0" x2="100" y1={y} y2={y} className="stroke-border" strokeWidth="0.5" vectorEffect="non-scaling-stroke" />
      ))}
      {series.map((item, index) => (
        <polyline
          key={item.label}
          points={chartPoints(item.values, maxValue)}
          fill="none"
          stroke="currentColor"
          strokeWidth={index === 0 ? "2" : "1.5"}
          strokeLinecap="round"
          strokeLinejoin="round"
          vectorEffect="non-scaling-stroke"
          className={item.className}
        />
      ))}
    </svg>
  );
}

type TrendMetricProps = {
  icon: typeof Cpu;
  label: string;
  value: string;
  detail: string;
  chart: TrendChartProps;
  testId: string;
};

function TrendMetric({ icon: Icon, label, value, detail, chart, testId }: TrendMetricProps) {
  return (
    <div className="rounded-lg border bg-muted/20 p-4" data-testid={testId}>
      <div className="flex items-center justify-between gap-2">
        <span className="flex items-center gap-2 text-sm font-medium"><Icon className="h-4 w-4 text-primary" />{label}</span>
        <span className="font-mono text-sm font-semibold tabular-nums">{value}</span>
      </div>
      <p className="mt-1 text-xs text-muted-foreground">{detail}</p>
      <TrendChart {...chart} />
    </div>
  );
}

type ResourceTrendCardProps = {
  title: string;
  description: string;
  metrics?: ResourceMetrics;
  isLoading: boolean;
  error?: string;
  testId: string;
  historyKey: string;
  showDiskIO?: boolean;
};

export function ResourceTrendCard({ title, description, metrics, isLoading, error, testId, historyKey, showDiskIO = false }: ResourceTrendCardProps) {
  const [history, setHistory] = useState<ResourceMetrics[]>([]);

  useEffect(() => {
    setHistory([]);
  }, [historyKey]);

  useEffect(() => {
    if (metrics) setHistory((current) => appendMetricSample(current, metrics));
  }, [metrics]);

  const latest = history.at(-1) ?? metrics;
  const memoryPercent = latest ? percent(latest.memoryUsedBytes, latest.memoryTotalBytes) : 0;

  return (
    <Card data-testid={testId}>
      <CardHeader className="flex-row items-start justify-between gap-3">
        <div>
          <CardTitle>{title}</CardTitle>
          <CardDescription>{description}</CardDescription>
        </div>
        <Badge variant="outline">{i18nT("metrics.m-490bc009", { p0: (history.length), p1: (maxMetricSamples) })}</Badge>
      </CardHeader>
      <CardContent>
        {error ? (
          <p className="rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive" role="alert" data-testid={`${testId}-error`}>{error}</p>
        ) : isLoading && !latest ? (
          <p className="text-sm text-muted-foreground" role="status">{i18nT("metrics.m-3919f4a3")}</p>
        ) : latest ? (
          <div className="space-y-3">
          <div className="grid gap-3 lg:grid-cols-3">
            <TrendMetric
              icon={Cpu}
              label={i18nT("metrics.m-bdf91f38")}
              value={formatCPUPercent(latest.cpuPercent)}
              detail={i18nT("metrics.m-ed327db1", { p0: (history.length) })}
              testId={`${testId}-cpu`}
              chart={{ testId: `${testId}-cpu-chart`, max: 100, series: [{ label: "CPU", values: history.map((item) => item.cpuPercent), className: "text-primary" }] }}
            />
            <TrendMetric
              icon={MemoryStick}
              label={i18nT("metrics.m-51cc7e45")}
              value={`${memoryPercent}%`}
              detail={`${formatBytes(latest.memoryUsedBytes)} / ${formatBytes(latest.memoryTotalBytes)}`}
              testId={`${testId}-memory`}
              chart={{ testId: `${testId}-memory-chart`, max: 100, series: [{ label: i18nT("common.m-d014ab77"), values: history.map((item) => percent(item.memoryUsedBytes, item.memoryTotalBytes)), className: "text-success" }] }}
            />
            <TrendMetric
              icon={Network}
              label={i18nT("metrics.m-06943284")}
              value={`↓ ${formatRate(latest.networkRxBytesPerSecond)}`}
              detail={i18nT("metrics.m-9328a605", { p0: (formatRate(latest.networkTxBytesPerSecond)) })}
              testId={`${testId}-network`}
              chart={{ testId: `${testId}-network-chart`, series: [
                { label: i18nT("metrics.m-de7b4c9e"), values: history.map((item) => item.networkRxBytesPerSecond), className: "text-primary" },
                { label: i18nT("metrics.m-1214d633"), values: history.map((item) => item.networkTxBytesPerSecond), className: "text-success" },
              ] }}
            />
            {showDiskIO ? (
              <TrendMetric
                icon={HardDrive}
                label={i18nT("metrics.m-ab026fb8")}
                value={i18nT("metrics.m-d1786adf", { p0: (formatRate(latest.diskReadBytesPerSecond)) })}
                detail={i18nT("metrics.m-cc1e0286", { p0: (formatRate(latest.diskWriteBytesPerSecond)), p1: (latest.diskReadOperationsPerSecond), p2: (latest.diskWriteOperationsPerSecond) })}
                testId={`${testId}-disk`}
                chart={{ testId: `${testId}-disk-chart`, series: [
                  { label: i18nT("metrics.m-cd851fd6"), values: history.map((item) => item.diskReadBytesPerSecond), className: "text-primary" },
                  { label: i18nT("metrics.m-a74f9055"), values: history.map((item) => item.diskWriteBytesPerSecond), className: "text-warning" },
                ] }}
              />
            ) : null}
          </div>
          {latest.interfaces?.length ? (
            <div className="rounded-lg border bg-muted/20 p-4" data-testid={`${testId}-interfaces`}>
              <p className="flex items-center gap-2 text-sm font-medium"><Network className="h-4 w-4 text-primary" />{i18nT("metrics.m-f43c1102")}</p>
              <div className="mt-2 space-y-2">
                {latest.interfaces.map((networkInterface) => (
                  <div key={networkInterface.name} className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <Badge variant="outline">{networkInterface.name}</Badge>
                    <span className="font-mono tabular-nums text-muted-foreground">↓ {formatRate(networkInterface.rxBytesPerSecond)} · ↑ {formatRate(networkInterface.txBytesPerSecond)}</span>
                  </div>
                ))}
              </div>
            </div>
          ) : null}
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">{i18nT("metrics.m-848a6728")}</p>
        )}
      </CardContent>
    </Card>
  );
}
