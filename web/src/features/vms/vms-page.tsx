import { useDeferredValue, useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { AlertTriangle, LoaderCircle, Play, Plus, RotateCcw, Search, Star, Upload } from "lucide-react";
import { ApiError, api } from "@/api/client";
import type { VMAction, VMState } from "@/api/types";
import { StatusBadge, stateLabel } from "@/components/feedback/status-badge";
import { ErrorState, LoadingState } from "@/components/feedback/states";
import { PageHeader } from "@/components/layout/page-header";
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
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useSessionQuery } from "@/features/auth/use-session";
import { overviewQueryKey } from "@/features/overview/use-overview-query";
import { useVMsQuery } from "@/features/vms/use-vms-query";
import { useVMListPreferences } from "@/features/vms/vm-list-preferences";
import { queryKeys } from "@/lib/query-keys";
import { formatBytes } from "@/lib/utils";

import { i18nT } from "@/i18n";
const states: Array<{ value: "" | VMState; label: string }> = [
  { value: "", label: i18nT("common.m-1a4c26d9") },
  { value: "running", label: stateLabel("running") },
  { value: "paused", label: stateLabel("paused") },
  { value: "shutoff", label: stateLabel("shutoff") },
  { value: "crashed", label: stateLabel("crashed") },
];

const batchActions: Array<{ value: VMAction; label: string; confirm?: boolean }> = [
  { value: "start", label: i18nT("common.m-ebd26da4") },
  { value: "shutdown", label: i18nT("vms.m-11321b42") },
  { value: "reboot", label: i18nT("common.m-385c272e") },
  { value: "reset", label: i18nT("common.m-cae00a80"), confirm: true },
  { value: "pause", label: i18nT("common.m-130448bc") },
  { value: "resume", label: i18nT("common.m-79748ca1") },
  { value: "destroy", label: i18nT("common.m-e740bf94"), confirm: true },
];

type BatchNotice = {
  tone: "success" | "error";
  text: string;
  failures: string[];
};

function batchActionLabel(action: VMAction) {
  return batchActions.find((item) => item.value === action)?.label ?? action;
}

export function VMsPage() {
  const [search, setSearch] = useState("");
  const { filters, favorites, updateFilters, resetFilters, toggleFavorite } = useVMListPreferences();
  const [showFavorites, setShowFavorites] = useState(false);
  const [selected, setSelected] = useState<Set<string>>(() => new Set());
  const [batchAction, setBatchAction] = useState<VMAction>("start");
  const [confirmAction, setConfirmAction] = useState<VMAction | null>(null);
  const [batchNotice, setBatchNotice] = useState<BatchNotice | null>(null);
  const deferredSearch = useDeferredValue(search);
  const vms = useVMsQuery(deferredSearch, filters.state, true, filters.tag.trim(), filters.owner.trim(), filters.folder.trim(), filters.group.trim());
  const session = useSessionQuery();
  const queryClient = useQueryClient();
  const readOnly = Boolean(session.data?.readOnly);
  const canOperate = Boolean(session.data) && !session.data?.readOnly && session.data?.user.role !== "viewer";
  const disabledReason = session.data?.readOnly ? i18nT("common.m-c3efee76") : i18nT("vms.m-2f9fca2c");
  const loadedItems = vms.data?.items ?? [];
  const favoriteSet = new Set(favorites);
  const items = showFavorites ? loadedItems.filter((vm) => favoriteSet.has(vm.uuid)) : loadedItems;
  const allVisibleSelected = items.length > 0 && items.every((vm) => selected.has(vm.uuid));

  useEffect(() => {
    const available = new Set(items.map((vm) => vm.uuid));
    setSelected((current) => {
      const next = new Set([...current].filter((uuid) => available.has(uuid)));
      return next.size === current.size ? current : next;
    });
  }, [vms.data, showFavorites, favorites]);

  const batchMutation = useMutation({
    mutationFn: ({ action, uuids }: { action: VMAction; uuids: string[] }) => api.batchVMAction({ action, uuids }),
    onSuccess: (result) => {
      const failures = result.items
        .filter((item) => !item.success)
        .map((item) => `${item.name || item.uuid}: ${item.error || i18nT("common.m-09e424b5")}`);
      setBatchNotice({
        tone: result.failed ? "error" : "success",
        text: i18nT("vms.m-1460dd37", { p0: (batchActionLabel(result.action)), p1: (result.succeeded), p2: (result.failed) }),
        failures,
      });
      setSelected(new Set());
      void queryClient.invalidateQueries({ queryKey: queryKeys.vms.root });
      void queryClient.invalidateQueries({ queryKey: overviewQueryKey });
    },
    onError: (error) => {
      setBatchNotice({
        tone: "error",
        text: error instanceof ApiError ? error.message : i18nT("vms.m-af5379a1"),
        failures: [],
      });
    },
  });

  function toggleSelected(uuid: string) {
    setSelected((current) => {
      const next = new Set(current);
      if (next.has(uuid)) next.delete(uuid);
      else next.add(uuid);
      return next;
    });
  }

  function toggleAll() {
    setSelected((current) => {
      const next = new Set(current);
      if (allVisibleSelected) items.forEach((vm) => next.delete(vm.uuid));
      else items.forEach((vm) => next.add(vm.uuid));
      return next;
    });
  }

  function executeBatch(action: VMAction) {
    if (!selected.size) return;
    setBatchNotice(null);
    batchMutation.mutate({ action, uuids: [...selected] });
  }

  function requestBatch() {
    if (!selected.size) return;
    const action = batchActions.find((item) => item.value === batchAction);
    if (action?.confirm) {
      setConfirmAction(batchAction);
      return;
    }
    executeBatch(batchAction);
  }

  return (
    <>
      <PageHeader
        title={i18nT("common.m-5aeca041")}
        breadcrumb={i18nT("vms.m-a88da7b3")}
        description={i18nT("vms.m-bd3b0aa1")}
        actions={canOperate
          ? <><Button asChild variant="outline"><Link to="/vms/import" data-testid="vm-import-link"><Upload className="h-4 w-4" />{i18nT("common.m-4db5eeac")}</Link></Button><Button asChild><Link to="/vms/new"><Plus className="h-4 w-4" />{i18nT("vms.m-2cd5edb2")}</Link></Button></>
          : <><Button disabled title={disabledReason} data-testid="vm-import-link"><Upload className="h-4 w-4" />{i18nT("common.m-4db5eeac")}</Button><Button disabled title={disabledReason}><Plus className="h-4 w-4" />{i18nT("vms.m-2cd5edb2")}</Button></>}
      />
      <Card>
        <CardContent className="p-0">
          <div className="flex flex-col gap-3 border-b p-4 md:flex-row md:items-center">
            <div className="relative min-w-0 flex-1 md:max-w-sm">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input aria-label={i18nT("vms.m-ac0ebb4b")} placeholder={i18nT("vms.m-892448f5")} className="pl-9" value={search} onChange={(event) => setSearch(event.target.value)} />
            </div>
            <select aria-label={i18nT("vms.m-f0b2137c")} value={filters.state} onChange={(event) => updateFilters({ state: event.target.value as "" | VMState })} className="h-9 rounded-md border border-input bg-card px-3 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
              {states.map((item) => <option key={item.value || "all"} value={item.value}>{item.label}</option>)}
            </select>
            <Input aria-label={i18nT("vms.m-4c5844e3")} placeholder={i18nT("vms.m-ae0a7afe")} className="md:max-w-36" value={filters.tag} onChange={(event) => updateFilters({ tag: event.target.value })} />
            <Input aria-label={i18nT("vms.m-9f20c60c")} placeholder={i18nT("vms.m-974d383f")} className="md:max-w-36" value={filters.owner} onChange={(event) => updateFilters({ owner: event.target.value })} />
            <Input aria-label={i18nT("vms.m-7c4246d1")} placeholder={i18nT("vms.m-fca6dd7e")} className="md:max-w-36" value={filters.folder} onChange={(event) => updateFilters({ folder: event.target.value })} />
            <Input aria-label={i18nT("vms.m-183cec73")} placeholder={i18nT("vms.m-c6153198")} className="md:max-w-36" value={filters.group} onChange={(event) => updateFilters({ group: event.target.value })} />
            <Button type="button" size="sm" variant={showFavorites ? "secondary" : "outline"} aria-pressed={showFavorites} data-testid="vm-favorites-toggle" onClick={() => setShowFavorites((current) => !current)}>
              <Star className={showFavorites ? "h-4 w-4 fill-current" : "h-4 w-4"} />{i18nT("vms.m-988314c8", { p0: (favorites.length ? ` (${favorites.length})` : "") })}</Button>
            <Button type="button" size="sm" variant="ghost" data-testid="vm-filters-reset" onClick={() => { setSearch(""); setShowFavorites(false); resetFilters(); }}>
              <RotateCcw className="h-4 w-4" />{i18nT("vms.m-3d813453")} </Button>
            <p className="text-xs text-muted-foreground md:ml-auto" data-testid="vm-total-label">{i18nT("vms.m-f2dc797b", { p0: (showFavorites ? items.length : vms.data?.total ?? 0) })}</p>
          </div>

          {canOperate ? (
            <div className="border-b bg-muted/25 p-3" data-testid="vm-batch-toolbar">
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                <p className="text-sm md:mr-auto" data-testid="vm-batch-selected">
                  {i18nT("vms.m-743aaf95")} <span className="font-semibold tabular-nums">{selected.size}</span> {i18nT("vms.m-dd6fc3d2")} {selected.size === 0 ? <span className="ml-2 text-xs text-muted-foreground">{i18nT("vms.m-f06b7081")}</span> : null}
                </p>
                <select
                  aria-label={i18nT("vms.m-11cf9345")}
                  data-testid="vm-batch-action"
                  value={batchAction}
                  onChange={(event) => setBatchAction(event.target.value as VMAction)}
                  disabled={!selected.size || batchMutation.isPending}
                  className="h-9 rounded-md border border-input bg-card px-3 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {batchActions.map((action) => <option key={action.value} value={action.value}>{action.label}</option>)}
                </select>
                <Button
                  size="sm"
                  variant="outline"
                  data-testid="vm-batch-submit"
                  disabled={!selected.size || batchMutation.isPending}
                  title={!selected.size ? i18nT("vms.m-8d4561f4") : undefined}
                  onClick={requestBatch}
                >
                  {batchMutation.isPending ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Play className="h-4 w-4" />}
                  {batchMutation.isPending ? i18nT("common.m-1f425b6b") : i18nT("vms.m-157df10c")}
                </Button>
              </div>
              {batchNotice ? (
                <div
                  role="status"
                  data-testid="vm-batch-result"
                  className={batchNotice.tone === "error" ? "mt-3 rounded-md border border-warning/35 bg-warning/10 px-3 py-2 text-sm text-warning" : "mt-3 rounded-md border border-success/35 bg-success/10 px-3 py-2 text-sm text-success"}
                >
                  <p>{batchNotice.text}</p>
                  {batchNotice.failures.length ? <ul className="mt-1 space-y-0.5 text-xs">{batchNotice.failures.map((failure) => <li key={failure}>{failure}</li>)}</ul> : null}
                </div>
              ) : null}
            </div>
          ) : null}

          {readOnly ? (
            <div className="flex items-start gap-3 border-b border-warning/35 bg-warning/10 px-4 py-3 text-sm text-warning" data-testid="vm-read-only-notice" role="status">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <p>{i18nT("vms.m-1474904c")}</p>
            </div>
          ) : null}

          {vms.isLoading ? <LoadingState label={i18nT("vms.m-ca798bea")} /> : null}
          {vms.isError ? <ErrorState message={vms.error instanceof Error ? vms.error.message : i18nT("vms.m-976a5f6b")} onRetry={() => void vms.refetch()} className="m-4" /> : null}
          {vms.data ? (
            <Table
              aria-label={i18nT("vms.m-6b57f23b")}
              className="min-w-[1080px]"
              containerProps={{
                role: "region",
                tabIndex: 0,
                "aria-label": i18nT("vms.m-40ecb26b"),
                "data-testid": "vm-table-scroll",
                className: "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring",
              }}
            >
                <TableHeader>
                  <TableRow>
                    <TableHead className="sticky left-0 z-20 min-w-52 bg-card">
                      <span className="flex items-center gap-2">
                        {canOperate ? <input type="checkbox" aria-label={i18nT("vms.m-56b8eced")} data-testid="vm-select-all" checked={allVisibleSelected} onChange={toggleAll} disabled={!items.length} className="h-5 w-5 accent-primary" /> : null}
                        {i18nT("common.m-1be7ae4f")} </span>
                    </TableHead>
                    <TableHead>{i18nT("common.m-62e951a6")}</TableHead><TableHead>Guest Agent</TableHead><TableHead>vCPU</TableHead><TableHead>{i18nT("common.m-d014ab77")}</TableHead><TableHead>IP</TableHead><TableHead>{i18nT("common.m-79a16854")}</TableHead><TableHead>{i18nT("common.m-0cbda6b5")}</TableHead><TableHead>{i18nT("common.m-f71ecb0a")}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {items.length ? items.map((vm) => (
                    <TableRow key={vm.uuid} className="group">
                      <TableCell className="sticky left-0 z-10 min-w-52 bg-card group-hover:bg-muted/35" data-testid={`vm-name-cell-${vm.uuid}`}>
                        <div className="flex items-start gap-2">
                          {canOperate ? <input type="checkbox" aria-label={i18nT("vms.m-3814b5e9", { p0: (vm.name) })} data-testid={`vm-select-${vm.uuid}`} checked={selected.has(vm.uuid)} onChange={() => toggleSelected(vm.uuid)} className="mt-0.5 h-5 w-5 shrink-0 accent-primary" /> : null}
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <Link to="/vms/$uuid" params={{ uuid: vm.uuid }} className="font-medium text-primary hover:underline">{vm.name}</Link>
                              <button
                                type="button"
                                className="rounded p-0.5 text-muted-foreground hover:bg-warning/10 hover:text-warning focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                                aria-label={favoriteSet.has(vm.uuid) ? i18nT("vms.m-21307def", { p0: (vm.name) }) : i18nT("vms.m-aa727f0a", { p0: (vm.name) })}
                                aria-pressed={favoriteSet.has(vm.uuid)}
                                data-testid={`vm-favorite-${vm.uuid}`}
                                onClick={() => toggleFavorite(vm.uuid)}
                              >
                                <Star className={favoriteSet.has(vm.uuid) ? "h-3.5 w-3.5 fill-current text-warning" : "h-3.5 w-3.5"} />
                              </button>
                            </div>
                            <p className="truncate font-mono text-[10px] text-muted-foreground">{vm.uuid}</p>
                            {vm.metadata?.folder || vm.metadata?.resourceGroup || vm.metadata?.tags?.length || vm.metadata?.owner ? (
                              <div className="mt-1 flex flex-wrap items-center gap-1">
                                {vm.metadata?.folder ? <span className="rounded border border-primary/20 bg-primary/5 px-1.5 py-0.5 font-mono text-[10px] text-primary">{vm.metadata.folder}</span> : null}
                                {vm.metadata?.resourceGroup ? <span className="rounded bg-primary px-1.5 py-0.5 text-[10px] text-primary-foreground">{vm.metadata.resourceGroup}</span> : null}
                                {vm.metadata?.tags?.map((item) => <span key={item} className="rounded bg-primary/10 px-1.5 py-0.5 text-[10px] text-primary">{item}</span>)}
                                {vm.metadata?.owner ? <span className="text-[10px] text-muted-foreground">{i18nT("vms.m-ff29e505", { p0: (vm.metadata.owner) })}</span> : null}
                              </div>
                            ) : null}
                          </div>
                        </div>
                      </TableCell>
                      <TableCell><StatusBadge state={vm.state} /></TableCell>
                      <TableCell>
                        <span className={vm.agentState === "connected" ? "rounded bg-success/10 px-1.5 py-0.5 text-[11px] text-success" : vm.agentConfigured ? "rounded bg-warning/10 px-1.5 py-0.5 text-[11px] text-warning" : "rounded bg-muted px-1.5 py-0.5 text-[11px] text-muted-foreground"} title={vm.agentState ?? "unknown"}>
                          {vm.agentState === "connected" ? i18nT("common.m-65fe35c4") : vm.agentConfigured ? i18nT("vms.m-dc7cd22f") : i18nT("vms.m-63595e95")}
                        </span>
                      </TableCell>
                      <TableCell className="tabular-nums">{vm.vcpus}</TableCell>
                      <TableCell className="tabular-nums">{formatBytes(vm.memoryBytes)}</TableCell>
                      <TableCell><span className="font-mono text-xs text-muted-foreground">{vm.ipAddresses?.length ? vm.ipAddresses.join(", ") : "-"}</span></TableCell>
                      <TableCell className="text-muted-foreground">{vm.disks.length ? `${vm.disks[0].target} · ${vm.disks[0].format ?? vm.disks[0].device}` : "-"}</TableCell>
                      <TableCell className="text-muted-foreground">{vm.interfaces[0]?.source ?? "-"}</TableCell>
                      <TableCell>{vm.autostart ? i18nT("common.m-30160a21") : i18nT("common.m-8bf5c10a")}</TableCell>
                    </TableRow>
                  )) : (
                    <TableRow><TableCell colSpan={9} className="h-32 text-center text-muted-foreground">{i18nT("vms.m-854ef798")}</TableCell></TableRow>
                  )}
                </TableBody>
            </Table>
          ) : null}
        </CardContent>
      </Card>

      <AlertDialog open={confirmAction !== null} onOpenChange={(open) => { if (!open) setConfirmAction(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{i18nT("vms.m-8cb91126", { p0: (batchActionLabel(confirmAction ?? "destroy")) })}</AlertDialogTitle>
            <AlertDialogDescription>
              {i18nT("vms.m-5906c5fa", { p0: (selected.size) })} </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{i18nT("common.m-4d0b4688")}</AlertDialogCancel>
            <AlertDialogAction data-testid="vm-batch-confirm" onClick={() => { const action = confirmAction; setConfirmAction(null); if (action) executeBatch(action); }}>
              {i18nT("common.m-ae1109f3")} </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
