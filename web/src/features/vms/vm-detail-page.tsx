import { useEffect, useState } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { AlertTriangle, ArrowLeft, CircleDot, KeyRound, LoaderCircle, MonitorPlay, Pause, Play, Power, RefreshCw, RotateCcw, type LucideIcon } from "lucide-react";
import { ApiError, api } from "@/api/client";
import type { VMAction, VMXMLFormat } from "@/api/types";
import { StatusBadge } from "@/components/feedback/status-badge";
import { ErrorState, LoadingState } from "@/components/feedback/states";
import { PageHeader } from "@/components/layout/page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useSessionQuery } from "@/features/auth/use-session";
import { VMGuestAgentCard } from "@/features/guest-agent/vm-guest-agent-card";
import { VMPasswordDialog } from "@/features/guest-agent/vm-password-dialog";
import { overviewQueryKey } from "@/features/overview/use-overview-query";
import { useTaskQuery } from "@/features/tasks/use-tasks-query";
import { useVMConfigVersionsQuery } from "@/features/vms/use-vm-config-versions-query";
import { useVMMetricsQuery, useVMQuery, useVMXMLQuery, vmQueryKey, vmXMLQueryKey } from "@/features/vms/use-vm-query";
import { VMDetailAdvancedTab } from "@/features/vms/vm-detail-advanced-tab";
import { VMDetailConfigTab } from "@/features/vms/vm-detail-config-tab";
import { VMActionConfirmDialog, VMDeleteDialog, VMXMLSaveDialog } from "@/features/vms/vm-detail-dialogs";
import { VMDetailOverviewTab } from "@/features/vms/vm-detail-overview-tab";
import { VMDetailSnapshotsTab } from "@/features/vms/vm-detail-snapshots-tab";
import { downloadVMExport } from "@/features/vms/vm-export-model";
import { canEditVMConfigXML, validateVMXMLDraft } from "@/features/vms/vm-xml-edit-model";
import { vmResourcesDisabledReason } from "@/features/vms/vm-resources-model";
import { queryKeys } from "@/lib/query-keys";
import { cn } from "@/lib/utils";

import { i18nT, punctuation } from "@/i18n";
type ActionMeta = {
  label: string;
  description: string;
  icon: LucideIcon;
  destructive?: boolean;
  confirm?: boolean;
};

type VMTab = "overview" | "config" | "guest" | "snapshots" | "advanced";

const vmTabs: Array<{ id: VMTab; label: string }> = [
  { id: "overview", label: i18nT("vms.m-5060421d") },
  { id: "config", label: i18nT("common.m-d7d7ce79") },
  { id: "guest", label: i18nT("common.m-377dbf2d") },
  { id: "snapshots", label: i18nT("vms.m-788bd4ae") },
  { id: "advanced", label: i18nT("vms.m-c009d0ab") },
];

const actionOrder: VMAction[] = ["start", "shutdown", "reboot", "reset", "pause", "resume", "destroy"];

const actionMeta: Record<VMAction, ActionMeta> = {
  start: { label: i18nT("common.m-ebd26da4"), description: i18nT("vms.m-4b8e451a"), icon: Play },
  shutdown: { label: i18nT("vms.m-11321b42"), description: i18nT("vms.m-4eade4fe"), icon: Power },
  reboot: { label: i18nT("common.m-385c272e"), description: i18nT("vms.m-f3a22187"), icon: RefreshCw },
  reset: { label: i18nT("common.m-cae00a80"), description: i18nT("vms.m-9ab8d138"), icon: RotateCcw, confirm: true },
  pause: { label: i18nT("common.m-130448bc"), description: i18nT("vms.m-d972ff69"), icon: Pause },
  resume: { label: i18nT("common.m-79748ca1"), description: i18nT("vms.m-36cd6e15"), icon: CircleDot },
  destroy: { label: i18nT("common.m-e740bf94"), description: i18nT("vms.m-26514f81"), icon: Power, destructive: true, confirm: true },
};

export function VMDetailPage({ uuid }: { uuid: string }) {
  const vmQuery = useVMQuery(uuid);
  const metricsQuery = useVMMetricsQuery(uuid);
  const session = useSessionQuery();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const [confirmation, setConfirmation] = useState<VMAction | null>(null);
  const [notice, setNotice] = useState<{ tone: "success" | "error"; text: string } | null>(null);
  const [autostartNotice, setAutostartNotice] = useState<{ tone: "success" | "error"; text: string } | null>(null);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleteName, setDeleteName] = useState("");
  const [deleteError, setDeleteError] = useState("");
  const [cloneOpen, setCloneOpen] = useState(false);
  const [cloneName, setCloneName] = useState("");
  const [cloneAutostart, setCloneAutostart] = useState(false);
  const [cloneStart, setCloneStart] = useState(false);
  const [cloneError, setCloneError] = useState("");
  const [cloneTaskID, setCloneTaskID] = useState<string | null>(null);
  const [xmlFormat, setXmlFormat] = useState<VMXMLFormat>("live");
  const [copyNotice, setCopyNotice] = useState<"copied" | "error" | "">("");
  const [xmlEditing, setXmlEditing] = useState(false);
  const [xmlDraft, setXmlDraft] = useState("");
  const [xmlEditError, setXmlEditError] = useState("");
  const [xmlEditNotice, setXmlEditNotice] = useState("");
  const [xmlConfirmOpen, setXmlConfirmOpen] = useState(false);
  const [versionsOpen, setVersionsOpen] = useState(false);
  const [exportNotice, setExportNotice] = useState<{ tone: "success" | "error"; text: string } | null>(null);
  const [activeTab, setActiveTab] = useState<VMTab>("overview");
  const [passwordOpen, setPasswordOpen] = useState(false);
  const xmlQuery = useVMXMLQuery(uuid, xmlFormat);
  const persistentXMLQuery = useVMXMLQuery(uuid, "config");
  const versionsQuery = useVMConfigVersionsQuery(uuid);
  const cloneTaskQuery = useTaskQuery(cloneTaskID);

  const mutation = useMutation({
    mutationFn: (action: VMAction) => api.vmAction(uuid, action),
    onSuccess: (updated, action) => {
      queryClient.setQueryData(vmQueryKey(uuid), updated);
      void queryClient.invalidateQueries({ queryKey: queryKeys.vms.root });
      void queryClient.invalidateQueries({ queryKey: overviewQueryKey });
      setNotice({ tone: "success", text: i18nT("vms.m-fc1fe015", { p0: (actionMeta[action].label) }) });
    },
    onError: (error) => setNotice({ tone: "error", text: error instanceof ApiError ? error.message : i18nT("common.m-539830fd") }),
  });

  const autostartMutation = useMutation({
    mutationFn: (enabled: boolean) => api.setVMAutostart(uuid, { enabled }),
    onSuccess: (updated, enabled) => {
      queryClient.setQueryData(vmQueryKey(uuid), updated);
      void queryClient.invalidateQueries({ queryKey: queryKeys.vms.root });
      void queryClient.invalidateQueries({ queryKey: overviewQueryKey });
      setAutostartNotice({ tone: "success", text: enabled ? i18nT("vms.m-62b3ffcf") : i18nT("vms.m-2ed001e2") });
    },
    onError: (error) => setAutostartNotice({ tone: "error", text: error instanceof ApiError ? error.message : i18nT("vms.m-6f775f0f") }),
  });

  const deleteMutation = useMutation({
    mutationFn: () => api.deleteVM(uuid),
    onSuccess: async () => {
      setDeleteOpen(false);
      queryClient.removeQueries({ queryKey: vmQueryKey(uuid) });
      await queryClient.invalidateQueries({ queryKey: queryKeys.vms.root });
      await queryClient.invalidateQueries({ queryKey: overviewQueryKey });
      await navigate({ to: "/vms" });
    },
    onError: (error) => setDeleteError(error instanceof ApiError ? error.message : i18nT("vms.m-6a79b4e9")),
  });

  const cloneMutation = useMutation({
    mutationFn: (input: { name: string; autostart: boolean; start: boolean }) => api.cloneVM(uuid, input),
    onSuccess: (task) => {
      setCloneTaskID(task.id);
      setCloneOpen(false);
      setCloneError("");
      void queryClient.invalidateQueries({ queryKey: queryKeys.tasks.root });
    },
    onError: (error) => setCloneError(error instanceof ApiError ? error.message : i18nT("vms.m-09228371")),
  });

  const exportMutation = useMutation({
    mutationFn: () => api.exportVM(uuid),
    onSuccess: (exported) => {
      downloadVMExport(exported);
      setExportNotice({ tone: "success", text: i18nT("vms.m-6df72bc0", { p0: (exported.vm.name) }) });
    },
    onError: (error) => setExportNotice({ tone: "error", text: error instanceof ApiError ? error.message : i18nT("vms.m-3a7be6ec") }),
  });

  const xmlUpdateMutation = useMutation({
    mutationFn: (xmlText: string) => api.updateVMXML(uuid, { xml: xmlText }),
    onSuccess: (updated) => {
      queryClient.setQueryData(vmXMLQueryKey(uuid, "config"), updated);
      void queryClient.invalidateQueries({ queryKey: vmQueryKey(uuid) });
      void queryClient.invalidateQueries({ queryKey: queryKeys.vms.root });
      void queryClient.invalidateQueries({ queryKey: overviewQueryKey });
      setXmlConfirmOpen(false);
      setXmlEditing(false);
      setXmlDraft("");
      setXmlEditError("");
      setXmlEditNotice(i18nT("vms.m-a92cdafa"));
    },
    onError: (error) => {
      setXmlConfirmOpen(false);
      setXmlEditError(error instanceof ApiError ? error.message : i18nT("vms.m-ae129ee0"));
    },
  });

  useEffect(() => {
    if (cloneTaskQuery.data?.status !== "succeeded") return;
    void queryClient.invalidateQueries({ queryKey: queryKeys.vms.root });
    void queryClient.invalidateQueries({ queryKey: overviewQueryKey });
  }, [cloneTaskQuery.data?.status, queryClient]);

  const vm = vmQuery.data;
  const readOnly = Boolean(session.data?.readOnly);
  const viewer = session.data?.user.role === "viewer";
  const canMutate = !readOnly && !viewer;
  const canEditXML = vm ? canEditVMConfigXML(session.data?.user.role, readOnly, vm.persistent, xmlFormat) : false;
  const unavailableReason = readOnly
    ? i18nT("common.m-c3efee76")
    : viewer
      ? i18nT("vms.m-8707807b")
      : mutation.isPending
        ? i18nT("vms.m-cbdb5b35")
        : "";
  const snapshotDisabledReason = readOnly
    ? i18nT("common.m-c3efee76")
    : viewer
      ? i18nT("vms.m-8707807b")
      : "";
  const resourcesDisabledReason = vm ? vmResourcesDisabledReason(session.data?.user.role, readOnly, vm) : "";

  function submitAction(action: VMAction) {
    setNotice(null);
    mutation.mutate(action);
  }

  function requestAction(action: VMAction) {
    if (actionMeta[action].confirm) {
      setConfirmation(action);
      return;
    }
    submitAction(action);
  }

  async function copyXML() {
    if (!xmlQuery.data?.xml) return;
    try {
      await navigator.clipboard.writeText(xmlQuery.data.xml);
      setCopyNotice("copied");
    } catch {
      setCopyNotice("error");
    }
  }

  function beginXMLEdit() {
    if (!xmlQuery.data?.xml) return;
    setXmlDraft(xmlQuery.data.xml);
    setXmlEditError("");
    setXmlEditNotice("");
    setCopyNotice("");
    setXmlEditing(true);
  }

  function cancelXMLEdit() {
    setXmlEditing(false);
    setXmlDraft("");
    setXmlEditError("");
  }

  function requestSaveXML() {
    const validationError = validateVMXMLDraft(xmlDraft);
    if (validationError) {
      setXmlEditError(validationError);
      return;
    }
    setXmlEditError("");
    setXmlConfirmOpen(true);
  }

  if (vmQuery.isLoading) return <LoadingState label={i18nT("vms.m-a43de97b")} />;
  if (vmQuery.isError || !vm) {
    return <ErrorState message={vmQuery.error instanceof Error ? vmQuery.error.message : i18nT("vms.m-3cce9c5a")} onRetry={() => void vmQuery.refetch()} />;
  }

  const cloneDisabledReason = readOnly
    ? i18nT("common.m-c3efee76")
    : viewer
      ? i18nT("vms.m-8707807b")
      : !vm.persistent
        ? i18nT("vms.m-bdb0b735")
        : vm.state !== "shutoff" && vm.state !== "crashed"
          ? i18nT("vms.m-478390dd")
          : "";
  const backupDisabledReason = readOnly
    ? i18nT("common.m-c3efee76")
    : viewer
      ? i18nT("vms.m-8707807b")
      : !vm.persistent
        ? i18nT("vms.m-eb9d9cd9")
        : vm.state !== "shutoff" && vm.state !== "crashed" && vm.state !== "running"
          ? i18nT("vms.m-fde253ea")
          : "";
  const allowedActions = actionOrder.filter((action) => vm.allowedActions.includes(action));
  const hasConsole = vm.graphics.some((graphics) => graphics.type.toLowerCase() === "vnc") || Boolean(vm.serials?.length);
  const consoleStateReady = ["running", "blocked", "paused"].includes(vm.state);
  const consoleReady = canMutate && consoleStateReady && hasConsole;
  const consoleReason = readOnly
    ? i18nT("common.m-7cf16329")
    : viewer
      ? i18nT("common.m-640f91b1")
      : !hasConsole
        ? i18nT("common.m-58c719f0")
        : !consoleStateReady
          ? i18nT("vms.m-c1f5cf0d")
          : "";
  const autostartDisabledReason = readOnly
    ? i18nT("common.m-c3efee76")
    : viewer
      ? i18nT("vms.m-8707807b")
      : !vm.persistent
        ? i18nT("vms.m-418b9aa2")
        : autostartMutation.isPending
          ? i18nT("vms.m-98798403")
          : "";

  return (
    <>
      <PageHeader
        title={<span data-testid="vm-detail-name">{vm.name}</span>}
        documentTitle={vm.name}
        breadcrumb={<span className="inline-flex items-center gap-1.5"><Link to="/vms" className="inline-flex items-center gap-1 hover:text-foreground"><ArrowLeft className="h-3 w-3" />{i18nT("common.m-5aeca041")}</Link><span>/</span><span className="font-mono">{vm.uuid.slice(0, 8)}</span></span>}
        description={<span className="font-mono text-xs">{vm.uuid}</span>}
        actions={<div className="flex items-center gap-2">
          <Button variant="outline" size="sm" data-testid="vm-password-open" title={i18nT("vms.m-385f0fad")} onClick={() => setPasswordOpen(true)}><KeyRound className="h-4 w-4" />{i18nT("vms.m-390d2c08")}</Button>
          <Button variant="outline" size="sm" data-testid="vm-console-open" disabled={!consoleReady} title={consoleReady ? i18nT("vms.m-10101f5a") : consoleReason} onClick={() => void navigate({ to: "/console/vms/$uuid", params: { uuid } })}><MonitorPlay className="h-4 w-4" />{i18nT("vms.m-55435227")}</Button>
          <Button variant="outline" size="icon-sm" aria-label={i18nT("vms.m-28c14835")} title={i18nT("vms.m-28c14835")} onClick={() => void vmQuery.refetch()} disabled={vmQuery.isFetching}><RefreshCw className={cn("h-4 w-4", vmQuery.isFetching && "animate-spin")} /></Button>
        </div>}
      />

      <div className="mb-4 flex flex-wrap items-center gap-2">
        <StatusBadge state={vm.state} />
        <Badge variant={vm.persistent ? "outline" : "secondary"}>{vm.persistent ? i18nT("vms.m-bbba6a67") : i18nT("vms.m-4a0c1903")}</Badge>
        {vm.autostart ? <Badge variant="success">{i18nT("common.m-4b0ba845")}</Badge> : <Badge variant="secondary">{i18nT("vms.m-de789ad5")}</Badge>}
        {vm.agentConnected ? <Badge variant="success" data-testid="vm-agent-status">{i18nT("vms.m-1b4bc7e0")}</Badge> : null}
        <span className="text-xs text-muted-foreground">{i18nT("common.m-981e968f")} <span className="font-mono text-foreground" data-testid="vm-hostname">{vm.hostname || "-"}</span></span>
        <span className="text-xs text-muted-foreground">IP <span className="font-mono text-foreground" data-testid="vm-ip-addresses">{vm.ipAddresses?.length ? vm.ipAddresses.join(", ") : "-"}</span></span>
        <span className="text-xs text-muted-foreground">{vm.osType || i18nT("vms.m-013c8c48")} · {vm.arch || i18nT("vms.m-b130e8c8")} · {vm.machine || i18nT("vms.m-cebbebb7")}</span>
      </div>

      {readOnly ? (
        <div className="mb-4 flex items-start gap-3 rounded-lg border border-warning/35 bg-warning/10 px-4 py-3 text-sm text-warning" data-testid="vm-read-only-notice" role="status">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <p>{i18nT("vms.m-341ee12b")}</p>
        </div>
      ) : null}
      {viewer ? (
        <div className="mb-4 flex items-start gap-3 rounded-lg border border-warning/35 bg-warning/10 px-4 py-3 text-sm text-warning" role="status">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <p>{i18nT("vms.m-4f86c8f0")}</p>
        </div>
      ) : null}

      <section className="mb-4 rounded-lg border bg-card px-3 py-2.5" aria-label={i18nT("vms.m-97bf8d57")}>
        <div className="flex flex-wrap items-center gap-2">
          <span className="mr-1 text-xs font-medium text-muted-foreground">{i18nT("vms.m-6c7b87c9")}</span>
          {allowedActions.length ? allowedActions.map((action) => {
            const meta = actionMeta[action];
            const Icon = mutation.isPending && mutation.variables === action ? LoaderCircle : meta.icon;
            return (
              <Button key={action} variant={meta.destructive ? "destructive" : "outline"} size="sm" disabled={Boolean(unavailableReason)} title={unavailableReason || meta.description} data-testid={`vm-action-${action}`} onClick={() => requestAction(action)}>
                <Icon className={cn("h-4 w-4", mutation.isPending && mutation.variables === action && "animate-spin")} />
                {meta.label}
              </Button>
            );
          }) : <span className="text-sm text-muted-foreground">{i18nT("vms.m-c2bfedb9")}</span>}
        </div>
        {unavailableReason && !readOnly && !viewer ? <p className="mt-2 text-xs text-muted-foreground">{unavailableReason}{punctuation("sentence")}</p> : null}
        {notice ? <p className={cn("mt-2 rounded-md border px-3 py-2 text-xs", notice.tone === "success" ? "border-success/30 bg-success/10 text-success" : "border-destructive/30 bg-destructive/5 text-destructive")} role="status">{notice.text}</p> : null}
      </section>

      <div className="mb-4 overflow-x-auto border-b" role="tablist" aria-label={i18nT("vms.m-8e73b385")} data-testid="vm-tabs">
        <div className="flex min-w-max gap-1">
          {vmTabs.map((tab) => (
            <button key={tab.id} type="button" role="tab" id={`vm-tab-${tab.id}`} aria-selected={activeTab === tab.id} aria-controls={`vm-tabpanel-${tab.id}`} data-testid={`vm-tab-${tab.id}`} onClick={() => setActiveTab(tab.id)} className={cn("border-b-2 px-3 py-2 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring", activeTab === tab.id ? "border-primary text-foreground" : "border-transparent text-muted-foreground hover:text-foreground")}>
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {activeTab === "overview" ? (
        <VMDetailOverviewTab
          vm={vm}
          uuid={uuid}
          canMutate={canMutate}
          consoleReason={consoleReason}
          metrics={metricsQuery.data}
          metricsLoading={metricsQuery.isLoading}
          metricsError={metricsQuery.isError ? (metricsQuery.error instanceof Error ? metricsQuery.error.message : i18nT("vms.m-773c3d35")) : undefined}
        />
      ) : null}
      {activeTab === "config" ? (
        <VMDetailConfigTab
          vm={vm}
          role={session.data?.user.role}
          readOnly={readOnly}
          canMutate={canMutate}
          resourcesDisabledReason={resourcesDisabledReason}
          disabledReason={snapshotDisabledReason}
          autostartNotice={autostartNotice}
          autostartDisabledReason={autostartDisabledReason}
          autostartPending={autostartMutation.isPending}
          onToggleAutostart={() => { setAutostartNotice(null); autostartMutation.mutate(!vm.autostart); }}
        />
      ) : null}
      {activeTab === "guest" ? (
        <div role="tabpanel" id="vm-tabpanel-guest" aria-labelledby="vm-tab-guest" data-testid="vm-tabpanel-guest">
          <VMGuestAgentCard vm={vm} canMutate={canMutate} canReadGuestData={!viewer} disabledReason={snapshotDisabledReason} />
        </div>
      ) : null}
      {activeTab === "snapshots" ? (
        <VMDetailSnapshotsTab vm={vm} role={session.data?.user.role} readOnly={readOnly} canMutate={canMutate} disabledReason={snapshotDisabledReason} backupDisabledReason={backupDisabledReason} />
      ) : null}
      {activeTab === "advanced" ? (
        <VMDetailAdvancedTab
          vm={vm}
          canMutate={canMutate}
          exportNotice={exportNotice}
          exportPending={exportMutation.isPending}
          onExport={() => { setExportNotice(null); exportMutation.mutate(); }}
          onDelete={() => { setDeleteName(""); setDeleteError(""); setDeleteOpen(true); }}
          cloneProps={{
            vm,
            disabledReason: cloneDisabledReason,
            open: cloneOpen,
            name: cloneName,
            start: cloneStart,
            autostart: cloneAutostart,
            error: cloneError,
            pending: cloneMutation.isPending,
            task: cloneTaskQuery.data,
            onOpen: () => { setCloneName(`${vm.name}-clone`.slice(0, 64)); setCloneAutostart(false); setCloneStart(false); setCloneError(""); setCloneOpen((open) => !open); },
            onNameChange: setCloneName,
            onStartChange: setCloneStart,
            onAutostartChange: setCloneAutostart,
            onSubmit: (event) => { event.preventDefault(); setCloneError(""); cloneMutation.mutate({ name: cloneName.trim(), autostart: cloneAutostart, start: cloneStart }); },
            onCancel: () => { setCloneOpen(false); setCloneError(""); },
          }}
          xmlProps={{
            vmName: vm.name,
            uuid,
            role: session.data?.user.role,
            readOnly,
            format: xmlFormat,
            xml: xmlQuery.data,
            loading: xmlQuery.isLoading,
            error: xmlQuery.isError ? (xmlQuery.error instanceof Error ? xmlQuery.error.message : i18nT("vms.m-29f19364")) : undefined,
            fetching: xmlQuery.isFetching,
            editing: xmlEditing,
            draft: xmlDraft,
            copyNotice,
            editNotice: xmlEditNotice,
            editError: xmlEditError,
            canEdit: canEditXML,
            saving: xmlUpdateMutation.isPending,
            versionsOpen,
            versionsTotal: versionsQuery.data?.total,
            currentXml: persistentXMLQuery.data?.xml,
            onFormatChange: (format) => { setXmlFormat(format); setCopyNotice(""); setXmlEditNotice(""); setXmlEditError(""); },
            onCopy: () => void copyXML(),
            onBeginEdit: beginXMLEdit,
            onCancel: cancelXMLEdit,
            onDraftChange: (value) => { setXmlDraft(value); setXmlEditError(""); },
            onRequestSave: requestSaveXML,
            onRetry: () => void xmlQuery.refetch(),
            onVersionsOpenChange: setVersionsOpen,
            onRolledBack: (version) => {
              setXmlFormat("config");
              setXmlEditing(false);
              setXmlDraft("");
              setXmlEditError("");
              setXmlEditNotice(i18nT("vms.m-d0c1072e", { p0: (version.versionNo) }));
            },
          }}
        />
      ) : null}

      <VMPasswordDialog vm={vm} open={passwordOpen} onOpenChange={setPasswordOpen} canMutate={canMutate} disabledReason={snapshotDisabledReason} onOpenGuest={() => setActiveTab("guest")} />

      <VMXMLSaveDialog vmName={vm.name} open={xmlConfirmOpen} pending={xmlUpdateMutation.isPending} onOpenChange={setXmlConfirmOpen} onConfirm={() => xmlUpdateMutation.mutate(xmlDraft)} />

      <VMActionConfirmDialog
        action={confirmation}
        pending={mutation.isPending}
        onOpenChange={(open) => { if (!open) setConfirmation(null); }}
        onConfirm={(action) => { setConfirmation(null); submitAction(action); }}
      />

      <VMDeleteDialog
        vmName={vm.name}
        open={deleteOpen}
        name={deleteName}
        error={deleteError}
        pending={deleteMutation.isPending}
        onOpenChange={(open) => { if (!open) { setDeleteOpen(false); setDeleteError(""); } }}
        onNameChange={setDeleteName}
        onConfirm={() => { setDeleteError(""); deleteMutation.mutate(); }}
      />
    </>
  );
}
