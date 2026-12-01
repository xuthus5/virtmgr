import type { Role, VM } from "@/api/types";
import { DetailItem } from "@/components/data/detail-item";
import { StatusBadge } from "@/components/feedback/status-badge";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { VMDisksCard } from "@/features/vms/vm-disks-card";
import { VMMetadataCard } from "@/features/vms/vm-metadata-card";
import { VMNetworkInterfacesCard } from "@/features/vms/vm-network-interfaces-card";
import { VMPassthroughCard } from "@/features/vms/vm-passthrough-card";
import { VMResourcesCard } from "@/features/vms/vm-resources-card";
import { cn } from "@/lib/utils";

import { i18nT, punctuation } from "@/i18n";
export function VMDetailConfigTab({ vm, role, readOnly, canMutate, resourcesDisabledReason, disabledReason, autostartNotice, autostartDisabledReason, autostartPending, onToggleAutostart }: {
  vm: VM;
  role: Role | undefined;
  readOnly: boolean;
  canMutate: boolean;
  resourcesDisabledReason: string;
  disabledReason: string;
  autostartNotice: { tone: "success" | "error"; text: string } | null;
  autostartDisabledReason: string;
  autostartPending: boolean;
  onToggleAutostart: () => void;
}) {
  return <>
    <div role="tabpanel" id="vm-tabpanel-config" aria-labelledby="vm-tab-config" data-testid="vm-tabpanel-config">
      <VMResourcesCard vm={vm} canMutate={canMutate && !resourcesDisabledReason} disabledReason={resourcesDisabledReason} />
      <VMMetadataCard vm={vm} canMutate={canMutate} disabledReason={disabledReason} />
    </div>

    <div className="mt-4">
      <Card data-testid="vm-basic-info">
        <CardHeader>
          <div className="flex items-center justify-between gap-3">
            <div><CardTitle>{i18nT("vms.m-41654e02")}</CardTitle><CardDescription>{i18nT("vms.m-dedae663")}</CardDescription></div>
            <StatusBadge state={vm.state} />
          </div>
        </CardHeader>
        <CardContent>
          <DetailItem label={i18nT("common.m-1be7ae4f")}>{vm.name}</DetailItem>
          <DetailItem label="UUID"><span className="font-mono text-xs">{vm.uuid}</span></DetailItem>
          <DetailItem label={i18nT("vms.m-2fd51d31")}>{vm.state} / {vm.stateReason}</DetailItem>
          <DetailItem label={i18nT("common.m-7c30099b")}>{vm.osType || "-"}</DetailItem>
          <DetailItem label={i18nT("common.m-ad929e51")}>{vm.arch || "-"}</DetailItem>
          <DetailItem label={i18nT("vms.m-bf09d36f")}>{vm.machine || "-"}</DetailItem>
          <DetailItem label={i18nT("common.m-77cbfc01")}><span data-testid="vm-firmware">{vm.firmware === "uefi" ? "UEFI" : "BIOS"}</span></DetailItem>
          <DetailItem label={i18nT("vms.m-385b7f9c")}>
            <Badge variant={vm.secureBoot ? "success" : "secondary"} data-testid="vm-secure-boot">{vm.secureBoot ? i18nT("common.m-25d28431") : i18nT("common.m-8bb38ef0")}</Badge>
          </DetailItem>
          <DetailItem label="vTPM">
            <Badge variant={vm.tpm ? "success" : "secondary"} data-testid="vm-tpm">{vm.tpm ? i18nT("vms.m-20efe508") : i18nT("common.m-8bb38ef0")}</Badge>
          </DetailItem>
          <DetailItem label="RNG">
            <Badge variant={vm.rng ? "success" : "secondary"} data-testid="vm-rng">{vm.rng ? i18nT("vms.m-cae994de") : i18nT("common.m-8bb38ef0")}</Badge>
          </DetailItem>
          <DetailItem label="Watchdog">
            <Badge variant={vm.watchdog ? "success" : "secondary"} data-testid="vm-watchdog">{vm.watchdog ? `${vm.watchdog.model} / ${vm.watchdog.action}` : i18nT("common.m-8bb38ef0")}</Badge>
          </DetailItem>
          <DetailItem label={i18nT("vms.m-035e84c1")}>
            <span data-testid="vm-resource-quota">{vm.resourceQuota ? i18nT("vms.m-c7424765") : i18nT("vms.m-55a04b58")}</span>
          </DetailItem>
          <DetailItem label="Cloud-init">
            <Badge variant={vm.cloudInit ? "success" : "secondary"} data-testid="vm-cloud-init">{vm.cloudInit ? i18nT("vms.m-dc7cd22f") : i18nT("vms.m-63595e95")}</Badge>
          </DetailItem>
          <DetailItem label={i18nT("vms.m-63cca6b5")}>{vm.persistent ? i18nT("common.m-30160a21") : i18nT("common.m-8bf5c10a")}</DetailItem>
          <DetailItem label={i18nT("common.m-f71ecb0a")}>{vm.autostart ? i18nT("common.m-30160a21") : i18nT("common.m-8bf5c10a")}</DetailItem>
          <div className="mt-3 flex items-center justify-between gap-4 rounded-md border bg-muted/20 px-3 py-3">
            <div>
              <p className="text-sm font-medium">{i18nT("common.m-4b0ba845")}</p>
              <p className="mt-0.5 text-xs text-muted-foreground">{vm.autostart ? i18nT("vms.m-3e707f72") : i18nT("vms.m-d50eed6c")}</p>
              {autostartNotice ? (
                <p className={cn("mt-2 text-xs", autostartNotice.tone === "success" ? "text-success" : "text-destructive")} data-testid="vm-autostart-notice" role="status">{autostartNotice.text}</p>
              ) : null}
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={vm.autostart}
              aria-label={i18nT("common.m-4b0ba845")}
              data-testid="vm-autostart-toggle"
              disabled={Boolean(autostartDisabledReason)}
              title={autostartDisabledReason || (vm.autostart ? i18nT("vms.m-991d8b34") : i18nT("common.m-7f54c320"))}
              onClick={onToggleAutostart}
              className={cn(
                "relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50",
                vm.autostart ? "border-primary bg-primary" : "border-input bg-muted",
              )}
            >
              <span className={cn("pointer-events-none block h-4 w-4 rounded-full bg-background shadow-sm transition-transform", autostartPending ? "animate-pulse" : "", vm.autostart ? "translate-x-[1.35rem]" : "translate-x-1")} />
            </button>
          </div>
          {autostartDisabledReason ? <p className="mt-2 text-xs text-muted-foreground">{autostartDisabledReason}{punctuation("sentence")}</p> : null}
        </CardContent>
      </Card>
    </div>

    <VMDisksCard vm={vm} role={role} readOnly={readOnly} />
    <VMNetworkInterfacesCard vm={vm} canMutate={canMutate} disabledReason={disabledReason} />
    <VMPassthroughCard vm={vm} canMutate={canMutate} disabledReason={disabledReason} />
  </>;
}
