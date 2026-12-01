import type { FormEventHandler } from "react";
import { AlertTriangle, Globe2, Info, LoaderCircle, Plus, Trash2 } from "lucide-react";
import type { NetworkDNSHost, VirtualNetwork } from "@/api/types";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import type { DNSHostFormState } from "@/features/networks/network-ui";

import { i18nT, i18nTN } from "@/i18n";
export function NetworkDNSHostsCard({ network, record, hosts, canManage, disabledReason, form, error, addPending, deletePending, onFormChange, onSubmit, onDelete }: {
  network: string;
  record?: VirtualNetwork;
  hosts: NetworkDNSHost[];
  canManage: boolean;
  disabledReason: string;
  form: DNSHostFormState;
  error: string;
  addPending: boolean;
  deletePending: boolean;
  onFormChange: <K extends keyof DNSHostFormState>(key: K, value: DNSHostFormState[K]) => void;
  onSubmit: FormEventHandler<HTMLFormElement>;
  onDelete: (host: NetworkDNSHost) => void;
}) {
  return <Card className="mt-4" data-testid="network-dns-hosts-card">
    <CardHeader>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <CardTitle>{i18nT("networks.m-2462750f", { p0: (network) })}</CardTitle>
          <CardDescription>{i18nT("networks.m-ca121002")}</CardDescription>
        </div>
        <Badge variant={record?.active ? "success" : "secondary"}>{record?.active ? i18nT("networks.m-8ef259a2") : i18nT("networks.m-8fcde275")}</Badge>
      </div>
    </CardHeader>
    <CardContent className="space-y-4">
      {!canManage ? (
        <p className="flex items-start gap-2 rounded-md border bg-muted/40 px-3 py-2 text-xs text-muted-foreground" role="status">
          <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />{disabledReason || i18nT("networks.m-4edc3d57")}
        </p>
      ) : null}
      {canManage ? (
        <form data-testid="network-dns-host-form" onSubmit={onSubmit} className="space-y-3 rounded-lg border bg-muted/20 p-3">
          <div className="grid gap-3 md:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="network-dns-host-ip">{i18nT("networks.m-413d4106")}</Label>
              <Input id="network-dns-host-ip" data-testid="network-dns-host-ip" value={form.ip} onChange={(event) => onFormChange("ip", event.target.value)} placeholder={i18nT("networks.m-0027b1f5")} required autoComplete="off" disabled={addPending} className="font-mono" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="network-dns-hostnames">{i18nT("networks.m-3fc5f7fe")}</Label>
              <Input id="network-dns-hostnames" data-testid="network-dns-hostnames" value={form.hostnames} onChange={(event) => onFormChange("hostnames", event.target.value)} placeholder="web-01, web-01.lab.example" required autoComplete="off" disabled={addPending} className="font-mono" />
            </div>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs text-muted-foreground">{i18nT("networks.m-537a7f45")}</p>
            <Button type="submit" size="sm" data-testid="network-dns-host-submit" disabled={addPending}>
              {i18nTN("networks.m-644cc442", { p0: (addPending ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />) })} </Button>
          </div>
        </form>
      ) : null}
      {error ? (
        <p className="flex items-center gap-2 rounded-md border border-destructive/30 bg-destructive/5 px-3 py-2 text-xs text-destructive" role="alert" data-testid="network-dns-host-error">
          <AlertTriangle className="h-3.5 w-3.5" />{error}
        </p>
      ) : null}
      <div className="overflow-x-auto rounded-md border">
        {hosts.length ? (
          <Table className="min-w-[560px]">
            <TableHeader><TableRow><TableHead>{i18nT("common.m-981e968f")}</TableHead><TableHead>{i18nT("common.m-67d2d797")}</TableHead><TableHead>{i18nT("common.m-e4e46c72")}</TableHead><TableHead className="w-20 text-right">{i18nT("common.m-f3ea6d34")}</TableHead></TableRow></TableHeader>
            <TableBody>
              {hosts.map((host) => (
                <TableRow key={host.ip} data-testid={`network-dns-host-row-${host.ip}`}>
                  <TableCell><span className="block max-w-80 break-all font-mono text-xs">{host.hostnames.join(", ")}</span></TableCell>
                  <TableCell><span className="font-mono text-xs">{host.ip}</span></TableCell>
                  <TableCell><Badge variant="outline">{host.ip.includes(":") ? "AAAA" : "A"}</Badge></TableCell>
                  <TableCell className="text-right">
                    <Button type="button" variant="ghost" size="sm" className="text-destructive hover:bg-destructive/10 hover:text-destructive" data-testid={`network-dns-host-delete-${host.ip}`} aria-label={i18nT("networks.m-1c0ae5f0", { p0: (host.ip) })} disabled={!canManage || deletePending} title={disabledReason || i18nT("networks.m-4dfcf690")} onClick={() => onDelete(host)}>
                      <Trash2 className="h-3.5 w-3.5" />{i18nT("common.m-3755f56f")} </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        ) : (
          <div className="flex flex-col items-center px-4 py-8 text-center" data-testid="network-dns-hosts-empty">
            <Globe2 className="h-7 w-7 text-muted-foreground" />
            <p className="mt-2 text-sm font-medium">{i18nT("networks.m-aa494956")}</p>
            <p className="mt-1 text-xs text-muted-foreground">{i18nT("networks.m-9a0d7abf")}</p>
          </div>
        )}
      </div>
    </CardContent>
  </Card>;
}
