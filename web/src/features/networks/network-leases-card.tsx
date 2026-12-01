import { Check, RefreshCw, ScrollText } from "lucide-react";
import type { DHCPLease, VirtualNetwork } from "@/api/types";
import { ErrorState, LoadingState } from "@/components/feedback/states";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { leaseExpiry, leaseIsExpired, leaseReservationIssue } from "@/features/networks/network-ui";

import { i18nT } from "@/i18n";
export function NetworkLeasesCard({ network, record, leases, loaded, loading, error, fetching, canManage, disabledReason, reservingIP, onRefresh, onReserve }: {
  network: string;
  record?: VirtualNetwork;
  leases: DHCPLease[];
  loaded: boolean;
  loading: boolean;
  error: Error | null;
  fetching: boolean;
  canManage: boolean;
  disabledReason?: string;
  reservingIP?: string;
  onRefresh: () => void;
  onReserve: (lease: DHCPLease) => void;
}) {
  return <Card className="mt-4" data-testid="network-leases-card">
    <CardHeader>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <CardTitle>{i18nT("networks.m-34921ffc", { p0: (network) })}</CardTitle>
          <CardDescription>{i18nT("networks.m-19550a5b")}</CardDescription>
        </div>
        <div className="flex items-center gap-2">
          <Badge variant={record?.active ? "success" : "secondary"}>{record?.active ? i18nT("common.m-8c0daf7f") : i18nT("common.m-f1ebc7ee")}</Badge>
          <Button variant="outline" size="sm" onClick={onRefresh} disabled={fetching}>
            <RefreshCw className={fetching ? "h-4 w-4 animate-spin" : "h-4 w-4"} />{i18nT("common.m-38108eaa")} </Button>
        </div>
      </div>
    </CardHeader>
    <CardContent className="p-0">
      {loading ? <LoadingState label={i18nT("networks.m-22438dbf")} /> : null}
      {error ? <ErrorState message={error.message || i18nT("networks.m-cccedab7")} onRetry={onRefresh} className="m-4" /> : null}
      {loaded && leases.length === 0 ? (
        <div className="flex flex-col items-center px-4 py-10 text-center" data-testid="network-leases-empty">
          <ScrollText className="h-8 w-8 text-muted-foreground" />
          <p className="mt-3 font-medium">{i18nT("networks.m-d97eb5d4")}</p>
          <p className="mt-1 text-sm text-muted-foreground">{record?.active ? i18nT("networks.m-64d7673a") : i18nT("networks.m-092382e1")}</p>
        </div>
      ) : null}
      {leases.length > 0 ? (
        <Table className="min-w-[980px]">
          <TableHeader><TableRow><TableHead>{i18nT("common.m-981e968f")}</TableHead><TableHead>{i18nT("networks.m-b0c43167")}</TableHead><TableHead>{i18nT("networks.m-010efa2c")}</TableHead><TableHead>MAC</TableHead><TableHead>{i18nT("networks.m-8b48ee25")}</TableHead><TableHead>{i18nT("networks.m-7bd8bec0")}</TableHead><TableHead>{i18nT("networks.m-3144a998")}</TableHead><TableHead className="w-24 text-right">{i18nT("common.m-f3ea6d34")}</TableHead></TableRow></TableHeader>
          <TableBody>
            {leases.map((lease, index) => {
              const expired = leaseIsExpired(lease);
              const reservationIssue = leaseReservationIssue(lease);
              return <TableRow key={`${lease.ipAddress}-${lease.mac}-${index}`} data-testid={`network-lease-row-${index}`}>
                <TableCell>{lease.hostname || "-"}</TableCell>
                <TableCell><Badge variant="outline" className="uppercase">{lease.family || "unknown"}</Badge></TableCell>
                <TableCell><span className="font-mono text-xs">{lease.ipAddress}/{lease.prefix}</span></TableCell>
                <TableCell><span className="font-mono text-xs">{lease.mac || "-"}</span></TableCell>
                <TableCell><span className="font-mono text-xs">{lease.interface || "-"}</span></TableCell>
                <TableCell><span className="block max-w-56 truncate font-mono text-[10px] text-muted-foreground" title={[lease.clientId, lease.iaid].filter(Boolean).join(" · ")}>{[lease.clientId, lease.iaid].filter(Boolean).join(" · ") || "-"}</span></TableCell>
                <TableCell><div className="flex items-center gap-2 whitespace-nowrap"><span className="text-xs text-muted-foreground">{leaseExpiry(lease.expiresAt)}</span>{expired ? <Badge variant="warning">{i18nT("common.m-1354374f")}</Badge> : null}</div></TableCell>
                <TableCell className="text-right"><Button type="button" variant="ghost" size="sm" data-testid={`network-lease-reserve-${index}`} disabled={!canManage || Boolean(disabledReason) || Boolean(reservationIssue) || reservingIP === lease.ipAddress} title={disabledReason || reservationIssue || i18nT("networks.m-479e33fe")} onClick={() => onReserve(lease)}><Check className="h-3.5 w-3.5" />{reservingIP === lease.ipAddress ? i18nT("networks.m-dd97a1c2") : i18nT("common.m-d046ac70")}</Button></TableCell>
              </TableRow>;
            })}
          </TableBody>
        </Table>
      ) : null}
    </CardContent>
  </Card>;
}
