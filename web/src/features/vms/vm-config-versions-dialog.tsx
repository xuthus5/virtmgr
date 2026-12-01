import { lazy, Suspense, useEffect, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  AlertTriangle,
  Check,
  Clipboard,
  Download,
  History,
  LoaderCircle,
  Pin,
  PinOff,
  RotateCcw,
} from "lucide-react";
import { ApiError, api } from "@/api/client";
import type { Role, VMConfigVersion, VMConfigVersionDetail } from "@/api/types";
import { ErrorState, LoadingState } from "@/components/feedback/states";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Modal } from "@/components/ui/modal";
import { overviewQueryKey } from "@/features/overview/use-overview-query";
import { vmXMLQueryKey } from "@/features/vms/use-vm-query";
import {
  vmConfigVersionQueryKey,
  vmConfigVersionsQueryKey,
  useVMConfigVersionQuery,
  useVMConfigVersionsQuery,
} from "@/features/vms/use-vm-config-versions-query";
import {
  configVersionFilename,
  configVersionRollbackReason,
  configVersionSourceLabel,
  shortConfigVersionSHA,
} from "@/features/vms/vm-config-version-model";
import { queryKeys } from "@/lib/query-keys";
import { formatBytes } from "@/lib/utils";

import { currentLocale, i18nT, i18nTN } from "@/i18n";
const XMLCodeEditor = lazy(() =>
  import("@/components/code/xml-code-editor").then((module) => ({ default: module.XMLCodeEditor })),
);

const RETAINED_CONFIG_VERSIONS = 100;

const timeFormatter = new Intl.DateTimeFormat(currentLocale(), {
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  hour12: false,
});

type Props = {
  uuid: string;
  vmName: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  currentXml?: string;
  role?: Role;
  readOnly: boolean;
  onRolledBack?: (version: VMConfigVersionDetail) => void;
};

type Notice = { tone: "success" | "error"; text: string } | null;

export function VMConfigVersionsDialog({ uuid, vmName, open, onOpenChange, currentXml, role, readOnly, onRolledBack }: Props) {
  const queryClient = useQueryClient();
  const versionsQuery = useVMConfigVersionsQuery(uuid);
  const [selectedVersion, setSelectedVersion] = useState<number | null>(null);
  const [notice, setNotice] = useState<Notice>(null);
  const [rollbackOpen, setRollbackOpen] = useState(false);
  const [rollbackNote, setRollbackNote] = useState("");
  const [copyNotice, setCopyNotice] = useState<"copied" | "error" | "">("");
  const detailQuery = useVMConfigVersionQuery(uuid, selectedVersion, open);

  const versions = versionsQuery.data?.items ?? [];
  const selected = versions.find((item) => item.versionNo === selectedVersion);

  useEffect(() => {
    if (!open) {
      setNotice(null);
      setRollbackOpen(false);
      setRollbackNote("");
      setCopyNotice("");
      return;
    }
    void versionsQuery.refetch();
  }, [open, versionsQuery.refetch]);

  useEffect(() => {
    if (!open) return;
    if (!versionsQuery.data) return;
    setSelectedVersion((current) => {
      if (current !== null && versionsQuery.data.items.some((item) => item.versionNo === current)) return current;
      return versionsQuery.data.items[0]?.versionNo ?? null;
    });
  }, [open, versionsQuery.data]);

  const pinMutation = useMutation({
    mutationFn: (version: VMConfigVersion) =>
      api.protectVMConfigVersion(uuid, version.versionNo, { protected: !version.protected }),
    onSuccess: (updated) => {
      setNotice({ tone: "success", text: i18nT("vms.m-394580c7", { p0: (updated.versionNo), p1: (updated.protected ? i18nT("backups.m-f34fcf6d") : i18nT("common.m-09250f2c")) }) });
      void queryClient.invalidateQueries({ queryKey: vmConfigVersionsQueryKey(uuid) });
      void queryClient.invalidateQueries({ queryKey: vmConfigVersionQueryKey(uuid, updated.versionNo) });
    },
    onError: (error) => {
      setNotice({ tone: "error", text: error instanceof ApiError ? error.message : i18nT("vms.m-a655dbfb") });
    },
  });

  const rollbackMutation = useMutation({
    mutationFn: (version: VMConfigVersion) =>
      api.rollbackVMConfigVersion(uuid, version.versionNo, {
        xmlSha256: versionsQuery.data?.currentSha256 ?? "",
        note: rollbackNote,
      }),
    onSuccess: async (result) => {
      setRollbackOpen(false);
      setRollbackNote("");
      setNotice({ tone: "success", text: i18nT("vms.m-2092baa2", { p0: (result.sourceVersion ?? "?"), p1: (result.versionNo) }) });
      queryClient.setQueryData(vmXMLQueryKey(uuid, "config"), { uuid, name: vmName, format: "config", xml: result.xml });
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: vmConfigVersionsQueryKey(uuid) }),
        queryClient.invalidateQueries({ queryKey: queryKeys.vm(uuid).root }),
        queryClient.invalidateQueries({ queryKey: queryKeys.vms.root }),
        queryClient.invalidateQueries({ queryKey: overviewQueryKey }),
      ]);
      setSelectedVersion(result.versionNo);
      onRolledBack?.(result);
    },
    onError: (error) => {
      setRollbackOpen(false);
      if (error instanceof ApiError && error.status === 409) {
        setNotice({ tone: "error", text: i18nT("vms.m-0b067f33") });
        void versionsQuery.refetch();
        return;
      }
      setNotice({ tone: "error", text: error instanceof ApiError ? error.message : i18nT("vms.m-c2c5db42") });
    },
  });

  async function copySelectedXML() {
    if (!detailQuery.data?.xml) return;
    try {
      await navigator.clipboard.writeText(detailQuery.data.xml);
      setCopyNotice("copied");
    } catch {
      setCopyNotice("error");
    }
  }

  function downloadSelectedXML() {
    if (!detailQuery.data?.xml || !selected) return;
    const url = URL.createObjectURL(new Blob([detailQuery.data.xml], { type: "application/xml" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = configVersionFilename(vmName, selected.versionNo);
    link.click();
    URL.revokeObjectURL(url);
  }

  const rollbackReason = selected
    ? configVersionRollbackReason({ role, readOnly, isCurrent: selected.isCurrent })
    : i18nT("vms.m-2d9db6ca");

  return (
    <>
      <Modal
        open={open}
        onClose={() => onOpenChange(false)}
        title={i18nT("vms.m-e31ff1d7")}
        description={i18nT("vms.m-0533dcc3")}
        testId="vm-config-versions-dialog"
        className="max-w-6xl"
        footer={<Button variant="outline" onClick={() => onOpenChange(false)}>{i18nT("common.m-6c14bd7f")}</Button>}
      >
        <div className="space-y-4">
          <div className="rounded-lg border border-warning/35 bg-warning/10 px-4 py-3 text-xs text-warning">
            <div className="flex items-start gap-2">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <p>{i18nT("vms.m-8653ebd0", { p0: (RETAINED_CONFIG_VERSIONS) })}</p>
            </div>
          </div>

          {notice ? (
            <p
              role="status"
              data-testid="vm-config-version-notice"
              className={`rounded-md border px-3 py-2 text-xs ${notice.tone === "success" ? "border-success/30 bg-success/10 text-success" : "border-destructive/30 bg-destructive/5 text-destructive"}`}
            >
              {notice.text}
            </p>
          ) : null}

          {versionsQuery.isLoading ? <LoadingState label={i18nT("vms.m-58f21d9a")} /> : null}
          {versionsQuery.isError ? (
            <ErrorState
              message={versionsQuery.error instanceof Error ? versionsQuery.error.message : i18nT("vms.m-1e0b815a")}
              onRetry={() => void versionsQuery.refetch()}
            />
          ) : null}
          {!versionsQuery.isLoading && !versionsQuery.isError && versions.length === 0 ? (
            <div className="rounded-lg border border-dashed px-5 py-12 text-center" data-testid="vm-config-versions-empty">
              <History className="mx-auto h-6 w-6 text-muted-foreground" />
              <p className="mt-3 text-sm font-medium">{i18nT("vms.m-6254d36c")}</p>
              <p className="mt-1 text-xs text-muted-foreground">{i18nT("vms.m-9ff6cf9f")}</p>
            </div>
          ) : null}

          {versions.length > 0 ? (
            <div className="grid gap-4 lg:grid-cols-[minmax(16rem,20rem)_minmax(0,1fr)]">
              <div className="max-h-[38rem] space-y-2 overflow-y-auto pr-1" data-testid="vm-config-version-list">
                {versions.map((version) => (
                  <button
                    key={version.versionNo}
                    type="button"
                    data-testid={`vm-config-version-item-${version.versionNo}`}
                    onClick={() => { setSelectedVersion(version.versionNo); setCopyNotice(""); }}
                    className={`w-full rounded-lg border p-3 text-left transition-colors ${selectedVersion === version.versionNo ? "border-primary bg-primary/5" : "bg-card hover:bg-accent/50"}`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-sm font-semibold">v{version.versionNo}</span>
                      <div className="flex items-center gap-1">
                        {version.protected ? <Badge variant="outline"><Pin className="h-3 w-3" />{i18nT("vms.m-6301fb5e")}</Badge> : null}
                        {version.isCurrent ? <Badge variant="success">{i18nT("vms.m-25e74dce")}</Badge> : null}
                      </div>
                    </div>
                    <p className="mt-1.5 text-xs font-medium">{configVersionSourceLabel(version.source)}{version.sourceVersion ? i18nT("vms.m-f9b771b0", { p0: (version.sourceVersion) }) : ""}</p>
                    <p className="mt-1 truncate text-[11px] text-muted-foreground">{timeFormatter.format(new Date(version.createdAt))}</p>
                    <div className="mt-2 flex items-center justify-between gap-2 text-[11px] text-muted-foreground">
                      <span className="truncate">{version.actor || "system"}</span>
                      <span className="font-mono">{shortConfigVersionSHA(version.xmlSha256)}</span>
                    </div>
                  </button>
                ))}
              </div>

              <div className="min-w-0 space-y-3">
                {!versionsQuery.data?.currentCaptured ? (
                  <div className="rounded-md border border-warning/35 bg-warning/10 px-3 py-2 text-xs text-warning" data-testid="vm-config-version-unarchived">
                    {i18nT("vms.m-dc8ef28a")} </div>
                ) : null}
                {detailQuery.isLoading ? <LoadingState label={i18nT("vms.m-1542403f")} /> : null}
                {detailQuery.isError ? (
                  <ErrorState
                    message={detailQuery.error instanceof Error ? detailQuery.error.message : i18nT("vms.m-4c5d7d5a")}
                    onRetry={() => void detailQuery.refetch()}
                  />
                ) : null}
                {selected && detailQuery.data ? (
                  <>
                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border bg-muted/20 px-3 py-2.5">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <Badge variant={selected.isCurrent ? "success" : "outline"}>v{selected.versionNo}</Badge>
                          <span className="text-xs font-medium">{configVersionSourceLabel(selected.source)}</span>
                          {selected.protected ? <Badge variant="default"><Pin className="h-3 w-3" />{i18nT("vms.m-6301fb5e")}</Badge> : null}
                        </div>
                        <p className="mt-1 text-[11px] text-muted-foreground">
                          {selected.actor || "system"} · {timeFormatter.format(new Date(selected.createdAt))} · {formatBytes(selected.sizeBytes)} · SHA-256 <span className="font-mono">{shortConfigVersionSHA(selected.xmlSha256)}</span>
                        </p>
                        {selected.note ? <p className="mt-1 text-[11px] text-muted-foreground">{selected.note}</p> : null}
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <Button variant="outline" size="sm" data-testid="vm-config-version-copy" onClick={() => void copySelectedXML()}>
                          {i18nTN("common.m-a4f91f18", { p0: (copyNotice === "copied" ? <Check className="h-3.5 w-3.5" /> : <Clipboard className="h-3.5 w-3.5" />) })} </Button>
                        <Button variant="outline" size="sm" data-testid="vm-config-version-download" onClick={downloadSelectedXML}>
                          <Download className="h-3.5 w-3.5" />{i18nT("vms.m-2b9d0131")} </Button>
                        {role === "admin" && !readOnly ? (
                          <Button
                            variant="outline"
                            size="sm"
                            data-testid="vm-config-version-pin"
                            disabled={pinMutation.isPending}
                            onClick={() => pinMutation.mutate(selected)}
                          >
                            {selected.protected ? <PinOff className="h-3.5 w-3.5" /> : <Pin className="h-3.5 w-3.5" />}
                            {selected.protected ? i18nT("common.m-09250f2c") : i18nT("vms.m-f30eed23")}
                          </Button>
                        ) : null}
                        <Button
                          size="sm"
                          variant={selected.isCurrent ? "outline" : "destructive"}
                          data-testid="vm-config-version-rollback"
                          disabled={Boolean(rollbackReason) || rollbackMutation.isPending}
                          title={rollbackReason || i18nT("vms.m-6bad7c52", { p0: (selected.versionNo) })}
                          onClick={() => { setNotice(null); setRollbackOpen(true); }}
                        >
                          {i18nTN("vms.m-0877ff8e", { p0: (rollbackMutation.isPending ? <LoaderCircle className="h-3.5 w-3.5 animate-spin" /> : <RotateCcw className="h-3.5 w-3.5" />) })} </Button>
                      </div>
                    </div>
                    {copyNotice === "error" ? <p className="text-xs text-destructive">{i18nT("vms.m-5770227a")}</p> : null}
                    <div className="grid gap-3 xl:grid-cols-2">
                      <section className="overflow-hidden rounded-lg border">
                        <header className="border-b bg-muted/30 px-3 py-2 text-xs font-medium">{i18nT("vms.m-a5132131")}</header>
                        {currentXml ? (
                          <div className="h-[24rem] overflow-hidden">
                            <Suspense fallback={<LoadingState label={i18nT("vms.m-6c566e95")} />}>
                              <XMLCodeEditor value={currentXml} readOnly ariaLabel={i18nT("vms.m-e3ec435e")} testId="vm-config-version-current-xml" format="config" className="h-full" />
                            </Suspense>
                          </div>
                        ) : <LoadingState label={i18nT("vms.m-25e794b8")} />}
                      </section>
                      <section className="overflow-hidden rounded-lg border">
                        <header className="border-b bg-muted/30 px-3 py-2 text-xs font-medium">{i18nT("vms.m-dca9c73a", { p0: (selected.versionNo) })}</header>
                        <div className="h-[24rem] overflow-hidden">
                          <Suspense fallback={<LoadingState label={i18nT("vms.m-6c566e95")} />}>
                            <XMLCodeEditor value={detailQuery.data.xml} readOnly ariaLabel={i18nT("vms.m-a8c2f2e1", { p0: (selected.versionNo) })} testId="vm-config-version-xml" format="config" className="h-full" />
                          </Suspense>
                        </div>
                      </section>
                    </div>
                  </>
                ) : null}
              </div>
            </div>
          ) : null}
        </div>
      </Modal>

      <Modal
        open={rollbackOpen}
        onClose={() => { if (!rollbackMutation.isPending) setRollbackOpen(false); }}
        title={i18nT("vms.m-24e462da", { p0: (selected?.versionNo ?? "?") })}
        description={i18nT("vms.m-66ed7c10")}
        testId="vm-config-version-rollback-dialog"
        className="max-w-lg"
        footer={
          <>
            <Button variant="outline" disabled={rollbackMutation.isPending} onClick={() => setRollbackOpen(false)}>{i18nT("common.m-4d0b4688")}</Button>
            <Button
              variant="destructive"
              data-testid="vm-config-version-rollback-confirm"
              disabled={rollbackMutation.isPending || !selected}
              onClick={() => { if (selected) rollbackMutation.mutate(selected); }}
            >
              {i18nTN("vms.m-e57cfc81", { p0: (rollbackMutation.isPending ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <RotateCcw className="h-4 w-4" />) })} </Button>
          </>
        }
      >
        <div className="space-y-4">
          <div className="rounded-md border border-destructive/30 bg-destructive/5 px-3 py-2 text-xs text-destructive">
            {i18nT("vms.m-f34f7a87")} </div>
          <div className="space-y-1.5">
            <Label htmlFor="vm-config-rollback-note">{i18nT("vms.m-368613b7")}</Label>
            <Input
              id="vm-config-rollback-note"
              data-testid="vm-config-version-rollback-note"
              maxLength={1024}
              value={rollbackNote}
              onChange={(event) => setRollbackNote(event.target.value)}
              placeholder={i18nT("vms.m-1b09cbc2")}
            />
          </div>
          {rollbackMutation.isError ? <p className="text-xs text-destructive">{rollbackMutation.error instanceof Error ? rollbackMutation.error.message : i18nT("vms.m-dcefe0f3")}</p> : null}
        </div>
      </Modal>
    </>
  );
}
