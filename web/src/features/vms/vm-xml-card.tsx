import { lazy, Suspense } from "react";
import { Check, Clipboard, History, LoaderCircle, Pencil, Save, X } from "lucide-react";
import type { Role, VMConfigVersion, VMXML, VMXMLFormat } from "@/api/types";
import { ErrorState, LoadingState } from "@/components/feedback/states";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { VMConfigVersionsDialog } from "@/features/vms/vm-config-versions-dialog";

import { i18nT, i18nTN } from "@/i18n";
const XMLCodeEditor = lazy(() => import("@/components/code/xml-code-editor").then((module) => ({ default: module.XMLCodeEditor })));

export function VMXMLCard({ vmName, uuid, role, readOnly, format, xml, loading, error, fetching, editing, draft, copyNotice, editNotice, editError, canEdit, saving, versionsOpen, versionsTotal, currentXml, onFormatChange, onCopy, onBeginEdit, onCancel, onDraftChange, onRequestSave, onRetry, onVersionsOpenChange, onRolledBack }: {
  vmName: string;
  uuid: string;
  role: Role | undefined;
  readOnly: boolean;
  format: VMXMLFormat;
  xml?: VMXML;
  loading: boolean;
  error?: string;
  fetching: boolean;
  editing: boolean;
  draft: string;
  copyNotice: "copied" | "error" | "";
  editNotice: string;
  editError: string;
  canEdit: boolean;
  saving: boolean;
  versionsOpen: boolean;
  versionsTotal?: number;
  currentXml?: string;
  onFormatChange: (format: VMXMLFormat) => void;
  onCopy: () => void;
  onBeginEdit: () => void;
  onCancel: () => void;
  onDraftChange: (value: string) => void;
  onRequestSave: () => void;
  onRetry: () => void;
  onVersionsOpenChange: (open: boolean) => void;
  onRolledBack: (version: VMConfigVersion) => void;
}) {
  return <>
    <Card className="mt-4">
      <CardHeader>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <CardTitle>{i18nT("vms.m-db0b977b")}</CardTitle>
            <CardDescription>{editing ? i18nT("vms.m-8b3c4a69") : i18nT("vms.m-01915f01")}</CardDescription>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="outline" size="sm" data-testid="vm-config-versions-open" title={i18nT("vms.m-fe5643a9")} onClick={() => onVersionsOpenChange(true)}>
              <History className="h-4 w-4" />{i18nT("vms.m-e07013ba", { p0: (versionsTotal !== undefined ? ` · ${versionsTotal}` : "") })}</Button>
            <select aria-label={i18nT("vms.m-34699fb0")} data-testid="vm-xml-format" value={format} disabled={editing} onChange={(event) => onFormatChange(event.target.value as VMXMLFormat)} className="h-8 rounded-md border border-input bg-card px-3 text-xs shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50">
              <option value="live">{i18nT("vms.m-7e745677")}</option>
              <option value="config">{i18nT("vms.m-cbaedd76")}</option>
            </select>
            <Button variant="outline" size="sm" data-testid="vm-xml-copy" disabled={!xml?.xml || fetching} onClick={onCopy}>
              {i18nTN("vms.m-208b7ebe", { p0: (copyNotice === "copied" ? <Check className="h-4 w-4" /> : <Clipboard className="h-4 w-4" />) })} </Button>
            {canEdit && !editing ? (
              <Button variant="outline" size="sm" data-testid="vm-xml-edit" disabled={!xml?.xml || fetching} onClick={onBeginEdit}>
                <Pencil className="h-4 w-4" />{i18nT("vms.m-154f80f7")} </Button>
            ) : null}
            {editing ? (
              <>
                <Button variant="ghost" size="sm" data-testid="vm-xml-cancel" disabled={saving} onClick={onCancel}><X className="h-4 w-4" />{i18nT("common.m-4d0b4688")}</Button>
                <Button size="sm" data-testid="vm-xml-save" disabled={saving} onClick={onRequestSave}>
                  {i18nTN("vms.m-df072eb5", { p0: (saving ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />) })} </Button>
              </>
            ) : null}
          </div>
        </div>
      </CardHeader>
      <CardContent className="p-0">
        <div className="flex flex-wrap items-center gap-3 border-b px-4 py-2 text-xs text-muted-foreground">
          <Badge variant="outline" data-testid="vm-xml-format-badge">{xml?.format === "config" ? i18nT("vms.m-0baf0281") : i18nT("vms.m-2a3f41df")}</Badge>
          <span>{editing ? i18nT("vms.m-1640f9bb") : i18nT("vms.m-40b970d6")}</span>
          {xml ? <span>{i18nT("vms.m-bcd855be", { p0: (xml.xml.length.toLocaleString()) })}</span> : null}
          {copyNotice === "copied" ? <span className="text-success" data-testid="vm-xml-copy-notice">{i18nT("vms.m-c2bb6d50")}</span> : null}
          {copyNotice === "error" ? <span className="text-destructive" data-testid="vm-xml-copy-notice">{i18nT("vms.m-8a9e6e8a")}</span> : null}
          {editNotice ? <span className="text-success" data-testid="vm-xml-edit-notice">{editNotice}</span> : null}
          {editError ? <span className="text-destructive" data-testid="vm-xml-edit-error" role="alert">{editError}</span> : null}
        </div>
        {loading ? <LoadingState label={i18nT("vms.m-70e3cb0c")} /> : null}
        {error ? <ErrorState message={error} onRetry={onRetry} className="m-4" /> : null}
        {xml && editing ? (
          <div className="h-[32rem] overflow-hidden">
            <Suspense fallback={<LoadingState label={i18nT("vms.m-d0775264")} />}>
              <XMLCodeEditor value={draft} onChange={onDraftChange} ariaLabel={i18nT("vms.m-1ccbf8cf")} testId="vm-xml-editor" className="h-full" />
            </Suspense>
          </div>
        ) : xml ? (
          <div className="h-[32rem] overflow-hidden">
            <Suspense fallback={<LoadingState label={i18nT("vms.m-d0775264")} />}>
              <XMLCodeEditor value={xml.xml} readOnly ariaLabel={i18nT("vms.m-74adf43e")} testId="vm-xml-content" format={xml.format} className="h-full" />
            </Suspense>
          </div>
        ) : null}
      </CardContent>
    </Card>

    <VMConfigVersionsDialog uuid={uuid} vmName={vmName} open={versionsOpen} onOpenChange={onVersionsOpenChange} currentXml={currentXml} role={role} readOnly={readOnly} onRolledBack={onRolledBack} />
  </>;
}
