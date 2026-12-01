import { useState, type FormEvent } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { AlertTriangle, ArrowRightLeft, LoaderCircle, Pencil, Plus, RefreshCw, Trash2, X } from "lucide-react";
import { ApiError, api } from "@/api/client";
import type { PortForward, PortForwardInput, VirtualNetwork } from "@/api/types";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import {
  buildPortForwardInput,
  emptyPortForwardForm,
  portForwardForm,
  type PortForwardFormState,
} from "@/features/networks/network-port-forward-model";
import { useNetworkPortForwardsQuery } from "@/features/networks/use-network-port-forwards-query";
import { queryKeys } from "@/lib/query-keys";
import { cn } from "@/lib/utils";

import { i18nT, quoteText, i18nTN } from "@/i18n";
export function NetworkPortForwardsCard({ network, canManage, disabledReason, onClose }: {
  network: VirtualNetwork;
  canManage: boolean;
  disabledReason: string;
  onClose: () => void;
}) {
  const queryClient = useQueryClient();
  const query = useNetworkPortForwardsQuery(network.name);
  const [form, setForm] = useState<PortForwardFormState>(emptyPortForwardForm);
  const [editing, setEditing] = useState<PortForward | null>(null);
  const [formError, setFormError] = useState("");
  const [notice, setNotice] = useState<{ tone: "success" | "error"; text: string } | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<PortForward | null>(null);
  const items = query.data?.items ?? [];
  const nat = network.forwardMode === "nat";

  function invalidate(name: string) {
    void queryClient.invalidateQueries({ queryKey: queryKeys.networks.portForwards(name) });
    void queryClient.invalidateQueries({ queryKey: queryKeys.networks.diagnostics(name) });
    void queryClient.invalidateQueries({ queryKey: queryKeys.networks.list });
  }

  const saveMutation = useMutation({
    mutationFn: (input: PortForwardInput) => editing
      ? api.updateNetworkPortForward(network.name, editing.id, input)
      : api.createNetworkPortForward(network.name, input),
    onSuccess: (saved) => {
      setNotice({ tone: "success", text: i18nT("networks.m-f40f2780", { p0: (editing ? i18nT("common.m-112f9867") : i18nT("vms.m-62cfc535")), p1: (saved.name) }) });
      setForm(emptyPortForwardForm);
      setEditing(null);
      setFormError("");
      invalidate(network.name);
    },
    onError: (cause) => setFormError(cause instanceof ApiError ? cause.message : i18nT("networks.m-436a5075")),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => api.deleteNetworkPortForward(network.name, id),
    onSuccess: (_result, id) => {
      const removed = items.find((item) => item.id === id);
      setNotice({ tone: "success", text: i18nT("networks.m-8a282740", { p0: (removed ? quoteText(removed.name) : "") }) });
      setDeleteTarget(null);
      if (editing?.id === id) {
        setEditing(null);
        setForm(emptyPortForwardForm);
      }
      invalidate(network.name);
    },
    onError: (cause) => setNotice({ tone: "error", text: cause instanceof ApiError ? cause.message : i18nT("networks.m-92487e29") }),
  });

  function change<K extends keyof PortForwardFormState>(key: K, value: PortForwardFormState[K]) {
    setForm((current) => ({ ...current, [key]: value }));
    setFormError("");
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const result = buildPortForwardInput(form);
    if (!result.input) {
      setFormError(result.error ?? i18nT("common.m-d9e18710"));
      return;
    }
    setFormError("");
    setNotice(null);
    saveMutation.mutate(result.input);
  }

  function beginEdit(item: PortForward) {
    setEditing(item);
    setForm(portForwardForm(item));
    setFormError("");
    setNotice(null);
  }

  return <>
    <Card className="mt-4" data-testid="network-port-forwards-card">
      <CardHeader>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <CardTitle className="flex items-center gap-2"><ArrowRightLeft className="h-4 w-4" />{i18nT("networks.m-b01d5c39", { p0: (network.name) })}</CardTitle>
            <CardDescription>{i18nT("networks.m-ba905d89")}</CardDescription>
          </div>
          <div className="flex items-center gap-2">
            <Badge variant={nat ? "success" : "warning"}>{nat ? i18nT("networks.m-4ebab425") : i18nT("networks.m-29ecee1f")}</Badge>
            <Button type="button" variant="outline" size="sm" onClick={() => void query.refetch()} disabled={query.isFetching}>
              <RefreshCw className={cn("h-4 w-4", query.isFetching && "animate-spin")} />{i18nT("common.m-38108eaa")} </Button>
            <Button type="button" variant="ghost" size="sm" onClick={onClose}>{i18nT("common.m-5d581564")}</Button>
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {!nat ? <p className="rounded-md border border-warning/35 bg-warning/10 px-3 py-2 text-xs text-warning">{i18nT("networks.m-5cff7662")}</p> : null}
        {!canManage ? <p className="rounded-md border bg-muted/40 px-3 py-2 text-xs text-muted-foreground" role="status">{disabledReason || i18nT("networks.m-70c90947")}</p> : null}
        {notice ? <p role="status" className={cn("rounded-md border px-3 py-2 text-xs", notice.tone === "success" ? "border-success/30 bg-success/10 text-success" : "border-destructive/30 bg-destructive/5 text-destructive")}>{notice.text}</p> : null}
        {query.isError ? <p role="alert" className="rounded-md border border-destructive/30 bg-destructive/5 px-3 py-2 text-xs text-destructive">{query.error instanceof Error ? query.error.message : i18nT("networks.m-8902ec1c")}</p> : null}

        {canManage && nat ? (
          <form onSubmit={submit} data-testid="network-port-forward-form" className="space-y-3 rounded-lg border bg-muted/20 p-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-sm font-medium">{editing ? i18nT("networks.m-b2dfe701", { p0: (editing.name) }) : i18nT("networks.m-2dc5a1b3")}</p>
              {editing ? <Button type="button" variant="ghost" size="sm" onClick={() => { setEditing(null); setForm(emptyPortForwardForm); setFormError(""); }}><X className="h-3.5 w-3.5" />{i18nT("networks.m-c698df94")}</Button> : null}
            </div>
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
              <div className="space-y-1.5"><Label htmlFor="port-forward-name">{i18nT("common.m-1937bcb1")}</Label><Input id="port-forward-name" data-testid="port-forward-name" value={form.name} onChange={(event) => change("name", event.target.value)} placeholder="web-https" maxLength={64} disabled={saveMutation.isPending} /></div>
              <div className="space-y-1.5"><Label htmlFor="port-forward-family">{i18nT("networks.m-668723a1")}</Label><select id="port-forward-family" data-testid="port-forward-family" value={form.family} onChange={(event) => change("family", event.target.value as PortForwardFormState["family"])} disabled={saveMutation.isPending} className="h-9 w-full rounded-md border border-input bg-card px-3 text-sm"><option value="ipv4">IPv4</option><option value="ipv6">IPv6</option></select></div>
              <div className="space-y-1.5"><Label htmlFor="port-forward-protocol">{i18nT("networks.m-b0c43167")}</Label><select id="port-forward-protocol" data-testid="port-forward-protocol" value={form.protocol} onChange={(event) => change("protocol", event.target.value as PortForwardFormState["protocol"])} disabled={saveMutation.isPending} className="h-9 w-full rounded-md border border-input bg-card px-3 text-sm"><option value="tcp">TCP</option><option value="udp">UDP</option></select></div>
              <div className="space-y-1.5"><Label htmlFor="port-forward-enabled">{i18nT("common.m-62e951a6")}</Label><label className="flex h-9 items-center gap-2 rounded-md border border-input bg-card px-3 text-sm"><input id="port-forward-enabled" type="checkbox" checked={form.enabled} onChange={(event) => change("enabled", event.target.checked)} disabled={saveMutation.isPending} />{i18nT("networks.m-40d5fe2a")}</label></div>
              <div className="space-y-1.5"><Label htmlFor="port-forward-host-address">{i18nT("networks.m-771a7670")}</Label><Input id="port-forward-host-address" data-testid="port-forward-host-address" value={form.hostAddress} onChange={(event) => change("hostAddress", event.target.value)} placeholder={i18nT("networks.m-8e7b76fc")} disabled={saveMutation.isPending} className="font-mono" /></div>
              <div className="space-y-1.5"><Label htmlFor="port-forward-host-port">{i18nT("networks.m-e576aca3")}</Label><Input id="port-forward-host-port" data-testid="port-forward-host-port" type="number" min={1} max={65535} value={form.hostPort} onChange={(event) => change("hostPort", event.target.value)} placeholder="443" disabled={saveMutation.isPending} /></div>
              <div className="space-y-1.5"><Label htmlFor="port-forward-guest-address">{i18nT("networks.m-6df50475")}</Label><Input id="port-forward-guest-address" data-testid="port-forward-guest-address" value={form.guestAddress} onChange={(event) => change("guestAddress", event.target.value)} placeholder={form.family === "ipv6" ? "fd00:122::20" : "192.168.122.20"} disabled={saveMutation.isPending} className="font-mono" /></div>
              <div className="space-y-1.5"><Label htmlFor="port-forward-guest-port">{i18nT("networks.m-14934b9c")}</Label><Input id="port-forward-guest-port" data-testid="port-forward-guest-port" type="number" min={1} max={65535} value={form.guestPort} onChange={(event) => change("guestPort", event.target.value)} placeholder="443" disabled={saveMutation.isPending} /></div>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-xs text-muted-foreground">{i18nT("networks.m-65f4f9fb")}</p>
              <Button type="submit" size="sm" data-testid="port-forward-submit" disabled={saveMutation.isPending}>{saveMutation.isPending ? <LoaderCircle className="h-4 w-4 animate-spin" /> : editing ? <Pencil className="h-4 w-4" /> : <Plus className="h-4 w-4" />}{saveMutation.isPending ? i18nT("networks.m-273a01b6") : editing ? i18nT("common.m-60b4ae90") : i18nT("networks.m-d2fc3228")}</Button>
            </div>
            {formError ? <p role="alert" data-testid="port-forward-error" className="flex items-center gap-2 rounded-md border border-destructive/30 bg-destructive/5 px-3 py-2 text-xs text-destructive"><AlertTriangle className="h-3.5 w-3.5" />{formError}</p> : null}
          </form>
        ) : null}

        <div className="overflow-x-auto rounded-md border">
          {query.isLoading ? <p className="p-4 text-sm text-muted-foreground">{i18nT("networks.m-194429f8")}</p> : items.length ? (
            <Table className="min-w-[860px]">
              <TableHeader><TableRow><TableHead>{i18nT("common.m-1be7ae4f")}</TableHead><TableHead>{i18nT("networks.m-2b06931b")}</TableHead><TableHead>{i18nT("common.m-5051a125")}</TableHead><TableHead>{i18nT("common.m-377dbf2d")}</TableHead><TableHead>{i18nT("common.m-62e951a6")}</TableHead><TableHead className="text-right">{i18nT("common.m-f3ea6d34")}</TableHead></TableRow></TableHeader>
              <TableBody>{items.map((item) => <TableRow key={item.id} data-testid={`port-forward-row-${item.id}`}>
                <TableCell><p className="font-medium">{item.name}</p><p className="font-mono text-[10px] text-muted-foreground">{item.id}</p></TableCell>
                <TableCell><Badge variant="outline">{item.protocol.toUpperCase()}</Badge> <Badge variant="secondary">{item.family.toUpperCase()}</Badge></TableCell>
                <TableCell className="font-mono text-xs">{item.hostAddress || "*"}:{item.hostPort}</TableCell>
                <TableCell className="font-mono text-xs">{item.family === "ipv6" ? `[${item.guestAddress}]` : item.guestAddress}:{item.guestPort}</TableCell>
                <TableCell><Badge variant={item.enabled ? "success" : "secondary"}>{item.enabled ? i18nT("common.m-d4e9ca3d") : i18nT("networks.m-d989e551")}</Badge></TableCell>
                <TableCell className="text-right"><div className="flex justify-end gap-1"><Button type="button" variant="ghost" size="sm" data-testid={`port-forward-edit-${item.id}`} disabled={!canManage || !nat} onClick={() => beginEdit(item)}><Pencil className="h-3.5 w-3.5" />{i18nT("common.m-a7f814c0")}</Button><Button type="button" variant="ghost" size="sm" className="text-destructive hover:bg-destructive/10 hover:text-destructive" data-testid={`port-forward-delete-${item.id}`} disabled={!canManage || !nat || deleteMutation.isPending} onClick={() => { setNotice(null); setDeleteTarget(item); }}><Trash2 className="h-3.5 w-3.5" />{i18nT("common.m-3755f56f")}</Button></div></TableCell>
              </TableRow>)}</TableBody>
            </Table>
          ) : <div className="px-4 py-8 text-center" data-testid="port-forwards-empty"><ArrowRightLeft className="mx-auto h-7 w-7 text-muted-foreground" /><p className="mt-2 text-sm font-medium">{i18nT("networks.m-776dfe3b")}</p><p className="mt-1 text-xs text-muted-foreground">{i18nT("networks.m-0d2c4df3")}</p></div>}
        </div>
      </CardContent>
    </Card>

    <AlertDialog open={deleteTarget !== null} onOpenChange={(open) => { if (!open) setDeleteTarget(null); }}>
      <AlertDialogContent>
        <AlertDialogHeader><AlertDialogTitle>{i18nT("networks.m-67b4e8ed")}</AlertDialogTitle><AlertDialogDescription>{i18nT("networks.m-068d8e74", { p0: (deleteTarget?.name) })}</AlertDialogDescription></AlertDialogHeader>
        <AlertDialogFooter><AlertDialogCancel disabled={deleteMutation.isPending}>{i18nT("common.m-4d0b4688")}</AlertDialogCancel><Button variant="destructive" data-testid="port-forward-delete-confirm" disabled={deleteMutation.isPending} onClick={() => { if (deleteTarget) deleteMutation.mutate(deleteTarget.id); }}>{i18nTN("common.m-d70560b3", { p0: (deleteMutation.isPending ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />) })}</Button></AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  </>;
}
