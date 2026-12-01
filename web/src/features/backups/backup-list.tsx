import { Download, Info, LoaderCircle, Pin, PinOff, RotateCcw, ShieldCheck, Trash2 } from "lucide-react";
import type { Backup, Role } from "@/api/types";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { actionReason, backupStatusMeta, formatBytes, formatTime, verifyMeta } from "@/features/backups/backup-ui";
import { cn } from "@/lib/utils";


import { i18nT } from "@/i18n";
import { localizeServerText } from "@/i18n/server-text";
export function BackupActions({ backup, role, readOnly, pinPending, exportPending, onDetail, onExport, onVerify, onRestore, onDelete, onPin }: {
  backup: Backup;
  role: Role | undefined;
  readOnly: boolean;
  pinPending: boolean;
  exportPending: boolean;
  onDetail: () => void;
  onExport: () => void;
  onVerify: () => void;
  onRestore: () => void;
  onDelete: () => void;
  onPin: () => void;
}) {
  const verifyReason = actionReason(role, readOnly, "verify") || (backup.status !== "completed" ? i18nT("backups.m-ae1ac7fa") : "");
  const restoreReason = actionReason(role, readOnly, "restore") || (backup.status !== "completed" ? i18nT("backups.m-f4859430") : "");
  const deleteReason = actionReason(role, readOnly, "delete") || (backup.status === "running" || backup.status === "deleting" ? i18nT("backups.m-2a3a379f") : "");
  const exportReason = actionReason(role, readOnly, "create") || (backup.status !== "completed" ? i18nT("backups.m-c05f97f5") : "");
  return <div className="flex flex-wrap justify-end gap-1">
    <Button variant="ghost" size="sm" title={i18nT("backups.m-8971df90")} aria-label={i18nT("backups.m-ad86f329", { p0: (backup.name) })} data-testid={`backup-detail-${backup.id}`} onClick={onDetail}><Info className="h-4 w-4" />{i18nT("common.m-4f55ee1e")}</Button>
    <Button variant="ghost" size="sm" disabled={Boolean(exportReason) || exportPending} title={exportReason || i18nT("backups.m-45e54eed")} aria-label={i18nT("backups.m-4c48ed34", { p0: (backup.name) })} data-testid={`backup-export-${backup.id}`} onClick={onExport}>{exportPending ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}{exportPending ? i18nT("backups.m-327d59b5") : i18nT("backups.m-ae4801fd")}</Button>
    <Button variant="ghost" size="sm" disabled={Boolean(verifyReason)} title={verifyReason || i18nT("backups.m-1427b43c")} aria-label={i18nT("backups.m-7c41a644", { p0: (backup.name) })} data-testid={`backup-verify-${backup.id}`} onClick={onVerify}><ShieldCheck className="h-4 w-4" />{i18nT("common.m-20feecea")}</Button>
    <Button variant="ghost" size="sm" disabled={Boolean(restoreReason)} title={restoreReason || i18nT("backups.m-2a847a65")} aria-label={i18nT("backups.m-28ed0bb9", { p0: (backup.name) })} data-testid={`backup-restore-${backup.id}`} onClick={onRestore}><RotateCcw className="h-4 w-4" />{i18nT("common.m-79748ca1")}</Button>
    <Button variant="ghost" size="sm" disabled={Boolean(actionReason(role, readOnly, "create")) || pinPending} title={pinPending ? i18nT("backups.m-8257abad") : actionReason(role, readOnly, "create") || (backup.pinned ? i18nT("backups.m-aa1974c7") : i18nT("backups.m-37b192e0"))} aria-label={backup.pinned ? i18nT("backups.m-3261cb85", { p0: (backup.name) }) : i18nT("backups.m-68fc437c", { p0: (backup.name) })} data-testid={`backup-pin-${backup.id}`} onClick={onPin}>{pinPending ? <LoaderCircle className="h-4 w-4 animate-spin" /> : backup.pinned ? <PinOff className="h-4 w-4" /> : <Pin className="h-4 w-4" />}{pinPending ? i18nT("backups.m-111227ad") : backup.pinned ? i18nT("common.m-09250f2c") : i18nT("backups.m-f34fcf6d")}</Button>
    <Button variant="ghost" size="sm" disabled={Boolean(deleteReason)} title={deleteReason || i18nT("backups.m-a6eb1900")} aria-label={i18nT("backups.m-c209e268", { p0: (backup.name) })} data-testid={`backup-delete-${backup.id}`} onClick={onDelete}><Trash2 className="h-4 w-4" />{i18nT("common.m-3755f56f")}</Button>
  </div>;
}

export function BackupDetail({ backup }: { backup: Backup }) {
  return <div className="space-y-4">
    <div className="grid gap-3 sm:grid-cols-2">
      <Detail label={i18nT("common.m-5aeca041")} value={backup.vmName} />
      <Detail label={i18nT("backups.m-3f20a284")} value={backup.id} mono />
      <Detail label={i18nT("common.m-62e951a6")} value={backupStatusMeta[backup.status].label} />
      <Detail label={i18nT("common.m-9d2601c8")} value={backup.formatVersion} mono />
      <Detail label={i18nT("backups.m-3f855ef6")} value={`${backup.repositoryName || "-"} / ${backup.targetPool}`} />
      <Detail label={i18nT("backups.m-76e233c1")} value={formatBytes(backup.totalBytes)} />
      <Detail label={i18nT("backups.m-2cdeffa5")} value={backup.online ? i18nT("backups.m-31c8970f", { p0: (backup.quiesced ? i18nT("common.m-afc22148") : "") }) : i18nT("common.m-ec61826f")} />
      <Detail label={i18nT("backups.m-cfc9c450")} value={backup.consistent ? i18nT("backups.m-44afb121") : i18nT("backups.m-4b94d0f6")} />
      <Detail label="vTPM" value={backup.containsTpm ? (backup.tpmStateSaved ? i18nT("backups.m-5f02abcc") : i18nT("backups.m-9059a39e")) : i18nT("backups.m-13cec835")} />
      <Detail label={i18nT("backups.m-787ad1de")} value={backup.createdBy} />
      <Detail label={i18nT("common.m-84e3802f")} value={formatTime(backup.createdAt)} />
      <Detail label={i18nT("backups.m-754a8a2e")} value={formatTime(backup.completedAt)} />
      <Detail label={i18nT("common.m-20feecea")} value={`${verifyMeta[backup.verifyStatus].label}${backup.verifyMessage ? ` · ${localizeServerText(backup.verifyMessage, i18nT("common.m-d9c32a4c"))}` : ""}`} />
    </div>
    {backup.error ? <p role="alert" className="rounded-md border border-destructive/30 bg-destructive/5 px-3 py-2 text-xs text-destructive">{localizeServerText(backup.error, i18nT("common.m-539830fd"))}</p> : null}
    <div>
      <h3 className="mb-2 text-sm font-semibold">{i18nT("backups.m-07b64b5b")}</h3>
      {backup.disks?.length ? <div className="overflow-x-auto rounded-md border"><Table className="min-w-[620px]"><TableHeader><TableRow><TableHead>{i18nT("backups.m-6cd7c92c")}</TableHead><TableHead>{i18nT("common.m-941f0831")}</TableHead><TableHead>{i18nT("common.m-9524a5b7")}</TableHead><TableHead>{i18nT("backups.m-dc6dc749")}</TableHead><TableHead>{i18nT("common.m-9d2601c8")}</TableHead><TableHead>{i18nT("common.m-5ca390fc")}</TableHead></TableRow></TableHeader><TableBody>{backup.disks.map((disk) => <TableRow key={disk.artifact}><TableCell>{disk.sequence + 1}</TableCell><TableCell>{disk.target || "-"}</TableCell><TableCell className="font-mono text-xs">{disk.sourceVolume}</TableCell><TableCell className="font-mono text-xs">{disk.artifact}</TableCell><TableCell>{disk.format}</TableCell><TableCell>{formatBytes(disk.capacityBytes)}</TableCell></TableRow>)}</TableBody></Table></div> : <p className="text-sm text-muted-foreground">{i18nT("backups.m-f29eb852")}</p>}
    </div>
  </div>;
}

function Detail({ label, value, mono = false }: { label: string; value: string; mono?: boolean }) {
  return <div className="rounded-md border bg-muted/20 px-3 py-2"><p className="text-[11px] uppercase tracking-wide text-muted-foreground">{label}</p><p className={cn("mt-1 break-all text-sm", mono && "font-mono text-xs")}>{value}</p></div>;
}
