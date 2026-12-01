import { useRef, type FormEventHandler } from "react";
import { AlertTriangle, Download, Info, ListPlus, LoaderCircle, Plus, Trash2, Upload } from "lucide-react";
import type { NetworkDHCPHost, VirtualNetwork } from "@/api/types";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { hostIdentity, hostIsIPv6, type HostFormState } from "@/features/networks/network-ui";

import { i18nT, parenthesize, punctuation, i18nTN } from "@/i18n";
export function NetworkHostsCard({ network, record, hosts, hasDHCP, canManage, disabledReason, form, error, transfer, addPending, deletePending, onFormChange, onSubmit, onExport, onImport, onDelete }: {
  network: string;
  record?: VirtualNetwork;
  hosts: NetworkDHCPHost[];
  hasDHCP: boolean;
  canManage: boolean;
  disabledReason: string;
  form: HostFormState;
  error: string;
  transfer: "import" | "export" | "";
  addPending: boolean;
  deletePending: boolean;
  onFormChange: <K extends keyof HostFormState>(key: K, value: HostFormState[K]) => void;
  onSubmit: FormEventHandler<HTMLFormElement>;
  onExport: (network: string) => void;
  onImport: (network: string, file: File) => Promise<void>;
  onDelete: (host: NetworkDHCPHost) => void;
}) {
  const fileInput = useRef<HTMLInputElement>(null);
  const ipv6Host = hostIsIPv6(form);

  async function importFile(networkName: string, file: File) {
    await onImport(networkName, file);
    if (fileInput.current) fileInput.current.value = "";
  }

  return <Card className="mt-4" data-testid="network-hosts-card">
    <CardHeader>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <CardTitle>{i18nT("networks.m-19091731", { p0: (network) })}</CardTitle>
          <CardDescription>{record?.active ? i18nT("networks.m-4a4b0a5d") : i18nT("networks.m-019ee558")}</CardDescription>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant={record?.active ? "success" : "secondary"}>{record?.active ? i18nT("networks.m-8ef259a2") : i18nT("networks.m-8fcde275")}</Badge>
          <Button type="button" variant="outline" size="sm" data-testid={`network-hosts-export-${network}`} disabled={transfer !== ""} onClick={() => onExport(network)}>
            {i18nTN("networks.m-ba0c2287", { p0: (transfer === "export" ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />) })} </Button>
          <Button type="button" variant="outline" size="sm" data-testid={`network-hosts-import-${network}`} disabled={!canManage || transfer !== "" || !hasDHCP} title={disabledReason || i18nT("networks.m-dc5753c5")} onClick={() => fileInput.current?.click()}>
            {i18nTN("networks.m-f647d673", { p0: (transfer === "import" ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />) })} </Button>
          <input ref={fileInput} type="file" accept=".csv,text/csv" className="sr-only" data-testid={`network-hosts-import-file-${network}`} onChange={(event) => { const file = event.target.files?.[0]; if (file) void importFile(network, file); }} />
        </div>
      </div>
    </CardHeader>
    <CardContent className="space-y-4">
      {!hasDHCP ? (
        <p className="flex items-start gap-2 rounded-md border border-warning/30 bg-warning/10 px-3 py-2 text-xs text-warning" role="status">
          <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />{i18nT("networks.m-ec91f802")} </p>
      ) : null}
      {!canManage ? (
        <p className="flex items-start gap-2 rounded-md border bg-muted/40 px-3 py-2 text-xs text-muted-foreground" role="status">
          <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />{disabledReason || i18nT("networks.m-8de02c1a")}
        </p>
      ) : null}
      {canManage && hasDHCP ? (
        <form id="network-host-form" data-testid="network-host-form" onSubmit={onSubmit} className="space-y-3 rounded-lg border bg-muted/20 p-3">
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
            <div className="space-y-1.5">
              <Label htmlFor="network-host-mac">{i18nT("networks.m-7ce1990f")}{ipv6Host ? i18nT("networks.m-e57f182b") : ""}</Label>
              <Input id="network-host-mac" data-testid="network-host-mac" value={form.mac} onChange={(event) => onFormChange("mac", event.target.value)} placeholder="52:54:00:12:34:56" required={!ipv6Host} autoComplete="off" disabled={addPending || ipv6Host} className="font-mono" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="network-host-id">DUID / Client ID{parenthesize("IPv6")}</Label>
              <Input id="network-host-id" data-testid="network-host-id" value={form.id} onChange={(event) => onFormChange("id", event.target.value)} placeholder="00:03:00:01:52:54:00:12:34:56" autoComplete="off" disabled={addPending || !ipv6Host} className="font-mono" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="network-host-ip">{i18nT("networks.m-2c03f3e3")}</Label>
              <Input id="network-host-ip" value={form.ip} onChange={(event) => onFormChange("ip", event.target.value)} placeholder={i18nT("networks.m-0027b1f5")} required autoComplete="off" disabled={addPending} className="font-mono" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="network-host-name">{i18nT("networks.m-6dd51b3a")}</Label>
              <Input id="network-host-name" value={form.name} onChange={(event) => onFormChange("name", event.target.value)} placeholder="web-01" autoComplete="off" disabled={addPending} />
            </div>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs text-muted-foreground">{i18nT("networks.m-000b847d")} <span className="font-mono">mac,id,ip,name</span>{punctuation("sentence")}</p>
            <Button type="submit" size="sm" data-testid="network-host-submit" disabled={addPending}>
              {i18nTN("networks.m-e6a53fb5", { p0: (addPending ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />) })} </Button>
          </div>
        </form>
      ) : null}
      {error ? (
        <p className="flex items-center gap-2 rounded-md border border-destructive/30 bg-destructive/5 px-3 py-2 text-xs text-destructive" role="alert" data-testid="network-host-error">
          <AlertTriangle className="h-3.5 w-3.5" />{error}
        </p>
      ) : null}
      <div className="overflow-x-auto rounded-md border">
        {hosts.length ? (
          <Table className="min-w-[620px]">
            <TableHeader><TableRow><TableHead>{i18nT("common.m-981e968f")}</TableHead><TableHead>{i18nT("networks.m-010efa2c")}</TableHead><TableHead>DUID / Client ID</TableHead><TableHead>{i18nT("networks.m-7ce1990f")}</TableHead><TableHead className="w-20 text-right">{i18nT("common.m-f3ea6d34")}</TableHead></TableRow></TableHeader>
            <TableBody>
              {hosts.map((host) => {
                const identity = hostIdentity(host);
                return (
                <TableRow key={identity} data-testid={`network-host-row-${identity}`}>
                  <TableCell>{host.name || "-"}</TableCell>
                  <TableCell><span className="font-mono text-xs">{host.ip}</span></TableCell>
                  <TableCell><span className="block max-w-64 truncate font-mono text-[10px]" title={host.id}>{host.id || "-"}</span></TableCell>
                  <TableCell><span className="font-mono text-xs">{host.mac || "-"}</span></TableCell>
                  <TableCell className="text-right">
                    <Button type="button" variant="ghost" size="sm" className="text-destructive hover:bg-destructive/10 hover:text-destructive" data-testid={`network-host-delete-${identity}`} aria-label={i18nT("networks.m-769f1884", { p0: (identity) })} disabled={!canManage || deletePending} title={disabledReason || i18nT("common.m-08034bc7")} onClick={() => onDelete(host)}>
                      <Trash2 className="h-3.5 w-3.5" />{i18nT("common.m-3755f56f")} </Button>
                  </TableCell>
                </TableRow>
                );
              })}
            </TableBody>
          </Table>
        ) : (
          <div className="flex flex-col items-center px-4 py-8 text-center" data-testid="network-hosts-empty">
            <ListPlus className="h-7 w-7 text-muted-foreground" />
            <p className="mt-2 text-sm font-medium">{i18nT("networks.m-2676d51e")}</p>
            <p className="mt-1 text-xs text-muted-foreground">{i18nT("networks.m-7170918b")}</p>
          </div>
        )}
      </div>
    </CardContent>
  </Card>;
}
