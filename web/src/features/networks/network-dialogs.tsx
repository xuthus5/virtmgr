import { LoaderCircle, Trash2 } from "lucide-react";
import type { NetworkDHCPHost, NetworkDNSHost, VirtualNetwork } from "@/api/types";
import { AlertDialog, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

import { i18nT, i18nTN } from "@/i18n";
export function NetworkDeleteDialog({ target, name, error, pending, onNameChange, onOpenChange, onConfirm }: {
  target: VirtualNetwork | null;
  name: string;
  error: string;
  pending: boolean;
  onNameChange: (value: string) => void;
  onOpenChange: (open: boolean) => void;
  onConfirm: () => void;
}) {
  return <AlertDialog open={target !== null} onOpenChange={onOpenChange}>
    <AlertDialogContent>
      <AlertDialogHeader>
        <AlertDialogTitle>{i18nT("networks.m-1267b847")}</AlertDialogTitle>
        <AlertDialogDescription>
          {i18nT("networks.m-6587c030")} <span className="font-medium text-foreground">{target?.name}</span>{i18nT("networks.m-f5335470")} </AlertDialogDescription>
      </AlertDialogHeader>
      <div className="space-y-2">
        <Label htmlFor="delete-network-name">{i18nT("networks.m-2feedaf2")}</Label>
        <Input id="delete-network-name" value={name} onChange={(event) => onNameChange(event.target.value)} placeholder={target?.name} autoComplete="off" />
      </div>
      {error ? <p className="rounded-md border border-destructive/30 bg-destructive/5 px-3 py-2 text-xs text-destructive" role="alert">{error}</p> : null}
      <AlertDialogFooter>
        <AlertDialogCancel>{i18nT("common.m-4d0b4688")}</AlertDialogCancel>
        <Button variant="destructive" data-testid="confirm-delete-network" disabled={!target || name !== target.name || pending} onClick={onConfirm}>
          {i18nTN("common.m-d70560b3", { p0: (pending ? <LoaderCircle className="h-4 w-4 animate-spin" /> : null) })} </Button>
      </AlertDialogFooter>
    </AlertDialogContent>
  </AlertDialog>;
}

export function NetworkHostDeleteDialog({ target, error, pending, onOpenChange, onConfirm }: {
  target: { network: VirtualNetwork; host: NetworkDHCPHost } | null;
  error: string;
  pending: boolean;
  onOpenChange: (open: boolean) => void;
  onConfirm: () => void;
}) {
  return <AlertDialog open={target !== null} onOpenChange={onOpenChange}>
    <AlertDialogContent>
      <AlertDialogHeader>
        <AlertDialogTitle>{i18nT("networks.m-8a2a1db7")}</AlertDialogTitle>
        <AlertDialogDescription>
          {i18nT("networks.m-1297b416")} <span className="font-medium text-foreground">{target?.network.name}</span> {i18nT("common.m-3755f56f")} <span className="font-mono text-foreground"> {target?.host.mac} → {target?.host.ip}</span> {i18nT("networks.m-5d5e7b2e")} {target?.network.active ? i18nT("networks.m-b3bb1bff") : i18nT("networks.m-27ddb923")}
        </AlertDialogDescription>
      </AlertDialogHeader>
      {error ? <p className="rounded-md border border-destructive/30 bg-destructive/5 px-3 py-2 text-xs text-destructive" role="alert">{error}</p> : null}
      <AlertDialogFooter>
        <AlertDialogCancel disabled={pending}>{i18nT("common.m-4d0b4688")}</AlertDialogCancel>
        <Button variant="destructive" data-testid="confirm-delete-network-host" disabled={pending} onClick={onConfirm}>
          {i18nTN("networks.m-f88e458d", { p0: (pending ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />) })} </Button>
      </AlertDialogFooter>
    </AlertDialogContent>
  </AlertDialog>;
}

export function NetworkDNSHostDeleteDialog({ target, error, pending, onOpenChange, onConfirm }: {
  target: { network: VirtualNetwork; host: NetworkDNSHost } | null;
  error: string;
  pending: boolean;
  onOpenChange: (open: boolean) => void;
  onConfirm: () => void;
}) {
  return <AlertDialog open={target !== null} onOpenChange={onOpenChange}>
    <AlertDialogContent>
      <AlertDialogHeader>
        <AlertDialogTitle>{i18nT("networks.m-23d567aa")}</AlertDialogTitle>
        <AlertDialogDescription>
          {i18nT("networks.m-1297b416")} <span className="font-medium text-foreground">{target?.network.name}</span> {i18nT("common.m-3755f56f")} <span className="font-mono text-foreground"> {target?.host.hostnames.join(", ")} → {target?.host.ip}</span> {i18nT("networks.m-27b7594d")} {target?.network.active ? i18nT("networks.m-e6d9b8ed") : i18nT("networks.m-27ddb923")}
        </AlertDialogDescription>
      </AlertDialogHeader>
      {error ? <p className="rounded-md border border-destructive/30 bg-destructive/5 px-3 py-2 text-xs text-destructive" role="alert">{error}</p> : null}
      <AlertDialogFooter>
        <AlertDialogCancel disabled={pending}>{i18nT("common.m-4d0b4688")}</AlertDialogCancel>
        <Button variant="destructive" data-testid="confirm-delete-network-dns-host" disabled={pending} onClick={onConfirm}>
          {i18nTN("networks.m-43067d21", { p0: (pending ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />) })} </Button>
      </AlertDialogFooter>
    </AlertDialogContent>
  </AlertDialog>;
}
