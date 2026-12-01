import { useEffect, useMemo, useState } from "react";
import { Link } from "@tanstack/react-router";
import { Activity, CircleAlert, CircleCheck, RefreshCw, Search, TriangleAlert, Wifi, WifiOff } from "lucide-react";
import type { EventSeverity, SystemEvent } from "@/api/types";
import { MetricCard } from "@/components/data/metric-card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { PageHeader } from "@/components/layout/page-header";
import { cn } from "@/lib/utils";

import { currentLocale, getLanguage, i18nT } from "@/i18n";
type StreamState = "connecting" | "live" | "reconnecting" | "unsupported";

const severityLabels: Record<EventSeverity, string> = { info: i18nT("events.m-2da40f40"), warning: i18nT("common.m-5521e368"), critical: i18nT("events.m-81ffc6f5") };
const kindLabels: Record<string, string> = {
  "domain.defined": i18nT("events.m-a5b9864c"),
  "domain.updated": i18nT("events.m-1d7726cc"),
  "domain.autostart": i18nT("events.m-a64deb2c"),
  "domain.undefined": i18nT("events.m-e873279b"),
  "domain.started": i18nT("events.m-4d56d904"),
  "domain.suspended": i18nT("events.m-93a2a79e"),
  "domain.resumed": i18nT("events.m-1e72da1b"),
  "domain.stopped": i18nT("events.m-2c0d401a"),
  "domain.shutdown": i18nT("events.m-08ce8897"),
  "domain.crashed": i18nT("events.m-97f34f69"),
  "domain.pmsuspended": i18nT("events.m-791d7e80"),
  "domain.changed": i18nT("events.m-df9f4aaa"),
  "snapshot.created": i18nT("events.m-a8dca350"),
  "snapshot.reverted": i18nT("common.m-b9f1334c"),
  "snapshot.deleted": i18nT("events.m-9e82753b"),
  "vm.backup.created": i18nT("events.m-ba656505"),
  "vm.backup.deleted": i18nT("events.m-8d3bda95"),
  "vm.backup.restored": i18nT("events.m-ad024976"),
  "vm.disk.migrated": i18nT("events.m-4f2dd9c3"),
  "storage.volume.created": i18nT("events.m-81459ad6"),
  "storage.volume.uploaded": i18nT("events.m-1bb549b3"),
  "storage.volume.deleted": i18nT("events.m-7964cb3f"),
  "network.created": i18nT("events.m-3c826f7a"),
  "network.dns.host.added": i18nT("events.m-4978fc3a"),
  "network.dns.host.deleted": i18nT("events.m-83053176"),
  "network.started": i18nT("events.m-7ca4f971"),
  "network.stopped": i18nT("events.m-59f5479d"),
  "network.deleted": i18nT("events.m-878c9f49"),
};
const targetLabels: Record<string, string> = { vm: i18nT("common.m-5aeca041"), vm_snapshot: i18nT("common.m-83caf1ba"), storage_volume: i18nT("common.m-72dfc136"), network: i18nT("common.m-e462953b"), host: i18nT("common.m-13276aeb") };

function eventText(event: SystemEvent) {
  if (getLanguage() === "en" && /\p{Script=Han}/u.test(event.message)) {
    return kindLabels[event.kind] ?? event.message;
  }
  return event.message;
}

const timeFormatter = new Intl.DateTimeFormat(currentLocale(), {
  month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false,
});

function formatTime(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : timeFormatter.format(date);
}

function severityVariant(severity: EventSeverity) {
  if (severity === "critical") return "destructive" as const;
  if (severity === "warning") return "warning" as const;
  return "outline" as const;
}

export function EventsPage() {
  const [events, setEvents] = useState<SystemEvent[]>([]);
  const [streamState, setStreamState] = useState<StreamState>("connecting");
  const [severity, setSeverity] = useState<"" | EventSeverity>("");
  const [query, setQuery] = useState("");
  const [streamKey, setStreamKey] = useState(0);

  useEffect(() => {
    if (typeof EventSource === "undefined") {
      setStreamState("unsupported");
      return;
    }
    setStreamState("connecting");
    const source = new EventSource("/api/v1/events/stream?limit=100");
    source.onopen = () => setStreamState("live");
    source.onmessage = (message) => {
      try {
        const event = JSON.parse(message.data) as SystemEvent;
        setEvents((current) => [event, ...current.filter((item) => item.id !== event.id)]
          .sort((left, right) => right.id - left.id)
          .slice(0, 200));
        setStreamState("live");
      } catch {
        setStreamState("reconnecting");
      }
    };
    source.onerror = () => setStreamState("reconnecting");
    return () => source.close();
  }, [streamKey]);

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return events.filter((event) => {
      if (severity && event.severity !== severity) return false;
      if (!needle) return true;
      return `${eventText(event)} ${event.targetName ?? ""} ${event.targetId} ${event.kind}`.toLowerCase().includes(needle);
    });
  }, [events, query, severity]);

  const warnings = events.filter((event) => event.severity === "warning").length;
  const critical = events.filter((event) => event.severity === "critical").length;
  const live = streamState === "live";

  return (
    <>
      <PageHeader
        title={i18nT("common.m-550e3280")}
        breadcrumb={i18nT("events.m-a57381be")}
        description={i18nT("events.m-ffebc98c")}
        actions={<div className="flex items-center gap-2">
          <span data-testid="events-live-status" className={cn("inline-flex h-8 items-center gap-1.5 rounded-full border px-3 text-xs", live ? "border-success/35 bg-success/10 text-success" : "border-warning/35 bg-warning/10 text-warning")}>
            {live ? <Wifi className="h-3.5 w-3.5" /> : <WifiOff className="h-3.5 w-3.5" />}
            {streamState === "connecting" ? i18nT("common.m-50d95770") : live ? i18nT("events.m-2e937edd") : i18nT("events.m-981c7a66")}
          </span>
          <Button variant="outline" size="sm" onClick={() => setStreamKey((value) => value + 1)}><RefreshCw className="h-4 w-4" />{i18nT("events.m-7dcec5f7")}</Button>
        </div>}
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard label={i18nT("events.m-68f1cd9d")} value={events.length} hint={i18nT("events.m-3fa74d31")} icon={Activity} tone="primary" testId="events-total" />
        <MetricCard label={i18nT("common.m-5521e368")} value={warnings} hint={i18nT("events.m-a47a4b7f")} icon={TriangleAlert} tone={warnings ? "warning" : "neutral"} testId="events-warning" />
        <MetricCard label={i18nT("events.m-81ffc6f5")} value={critical} hint={i18nT("events.m-e00da790")} icon={CircleAlert} tone={critical ? "danger" : "neutral"} testId="events-critical" />
        <MetricCard label={i18nT("events.m-ac74956d")} value={live ? i18nT("common.m-0373ff92") : i18nT("events.m-699ade16")} hint={i18nT("events.m-611ddcc6")} icon={live ? Wifi : WifiOff} tone={live ? "success" : "warning"} testId="events-stream-metric" />
      </div>

      <Card className="mt-4">
        <CardHeader>
          <CardTitle>{i18nT("events.m-9e6bc8d5")}</CardTitle>
          <CardDescription>{i18nT("events.m-a0fa43fd")}</CardDescription>
        </CardHeader>
        <CardContent className="p-0">
          <div className="flex flex-col gap-3 border-b p-4 md:flex-row md:items-center">
            <div className="relative w-full md:max-w-sm">
              <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input aria-label={i18nT("events.m-7072e359")} className="pl-9" placeholder={i18nT("events.m-5a0b649e")} value={query} onChange={(event) => setQuery(event.target.value)} />
            </div>
            <select aria-label={i18nT("events.m-39f8253e")} data-testid="events-severity-filter" className="h-9 rounded-md border border-input bg-card px-3 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring" value={severity} onChange={(event) => setSeverity(event.target.value as "" | EventSeverity)}>
              <option value="">{i18nT("events.m-e1e387db")}</option>
              <option value="info">{i18nT("events.m-2da40f40")}</option>
              <option value="warning">{i18nT("common.m-5521e368")}</option>
              <option value="critical">{i18nT("events.m-81ffc6f5")}</option>
            </select>
            <span className="text-xs text-muted-foreground md:ml-auto">{i18nT("events.m-ab22f7e9", { p0: (filtered.length), p1: (events.length) })}</span>
          </div>
          {filtered.length ? <Table>
            <TableHeader><TableRow><TableHead>{i18nT("common.m-89b4aa63")}</TableHead><TableHead>{i18nT("events.m-25484992")}</TableHead><TableHead>{i18nT("common.m-550e3280")}</TableHead><TableHead>{i18nT("common.m-941f0831")}</TableHead><TableHead>{i18nT("common.m-c63f79e6")}</TableHead></TableRow></TableHeader>
            <TableBody>{filtered.map((event) => (
              <TableRow key={event.id} data-testid={`event-row-${event.id}`} data-kind={event.kind}>
                <TableCell className="whitespace-nowrap font-mono text-xs text-muted-foreground">{formatTime(event.occurredAt)}</TableCell>
                <TableCell><Badge variant={severityVariant(event.severity)}>{severityLabels[event.severity] ?? event.severity}</Badge></TableCell>
                <TableCell><p className="font-medium">{eventText(event)}</p><p className="font-mono text-[10px] text-muted-foreground">{kindLabels[event.kind] ?? event.kind}</p></TableCell>
                <TableCell>
                  <Badge variant="outline">{targetLabels[event.targetKind] ?? event.targetKind}</Badge>
                  {event.targetKind === "vm" ? <Link to="/vms/$uuid" params={{ uuid: event.targetId }} className="mt-1 block max-w-56 truncate font-mono text-xs text-primary hover:underline">{event.targetName || event.targetId}</Link> : <p className="mt-1 max-w-56 truncate font-mono text-xs text-muted-foreground">{event.targetName || event.targetId}</p>}
                </TableCell>
                <TableCell><span className="font-mono text-xs">{event.source}</span></TableCell>
              </TableRow>
            ))}</TableBody>
          </Table> : (
            <div className="flex flex-col items-center px-4 py-14 text-center" data-testid="events-empty">
              {streamState === "reconnecting" ? <WifiOff className="h-8 w-8 text-warning" /> : <CircleCheck className="h-8 w-8 text-muted-foreground" />}
              <p className="mt-3 font-medium">{i18nT("events.m-b05cedf7")}</p>
              <p className="mt-1 text-sm text-muted-foreground">{events.length ? i18nT("events.m-cd863ab3") : i18nT("events.m-f04e1322")}</p>
            </div>
          )}
        </CardContent>
      </Card>
    </>
  );
}
