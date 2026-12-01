import { LoaderCircle, Save } from "lucide-react";
import type { VMAction } from "@/api/types";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

import { i18nT, i18nTN } from "@/i18n";
export function confirmCopy(action: VMAction | null) {
  if (action === "destroy") {
    return {
      title: i18nT("vms.m-ef4baf3f"),
      description: i18nT("vms.m-dec2ad23"),
      button: i18nT("vms.m-38205e86"),
    };
  }
  return {
    title: i18nT("vms.m-1f2bf66b"),
    description: i18nT("vms.m-043def9b"),
    button: i18nT("vms.m-bce58b29"),
  };
}

export function VMActionConfirmDialog({ action, pending, onOpenChange, onConfirm }: {
  action: VMAction | null;
  pending: boolean;
  onOpenChange: (open: boolean) => void;
  onConfirm: (action: VMAction) => void;
}) {
  const copy = confirmCopy(action);
  return <AlertDialog open={action !== null} onOpenChange={onOpenChange}>
    <AlertDialogContent>
      <AlertDialogHeader>
        <AlertDialogTitle>{copy.title}</AlertDialogTitle>
        <AlertDialogDescription>{copy.description}</AlertDialogDescription>
      </AlertDialogHeader>
      <AlertDialogFooter>
        <AlertDialogCancel disabled={pending}>{i18nT("common.m-4d0b4688")}</AlertDialogCancel>
        <AlertDialogAction disabled={pending} onClick={() => { if (action) onConfirm(action); }}>{copy.button}</AlertDialogAction>
      </AlertDialogFooter>
    </AlertDialogContent>
  </AlertDialog>;
}

export function VMDeleteDialog({ vmName, open, name, error, pending, onOpenChange, onNameChange, onConfirm }: {
  vmName: string;
  open: boolean;
  name: string;
  error: string;
  pending: boolean;
  onOpenChange: (open: boolean) => void;
  onNameChange: (value: string) => void;
  onConfirm: () => void;
}) {
  return <AlertDialog open={open} onOpenChange={onOpenChange}>
    <AlertDialogContent>
      <AlertDialogHeader>
        <AlertDialogTitle>{i18nT("vms.m-043b20b0")}</AlertDialogTitle>
        <AlertDialogDescription>{i18nT("vms.m-b6fe040a")} <span className="font-medium text-foreground">{vmName}</span> {i18nT("vms.m-76c64ad0")}</AlertDialogDescription>
      </AlertDialogHeader>
      <div className="space-y-2">
        <Label htmlFor="delete-vm-name">{i18nT("vms.m-2e533c9b")}</Label>
        <Input id="delete-vm-name" value={name} onChange={(event) => onNameChange(event.target.value)} placeholder={vmName} autoComplete="off" />
      </div>
      {error ? <p className="rounded-md border border-destructive/30 bg-destructive/5 px-3 py-2 text-xs text-destructive" role="alert">{error}</p> : null}
      <AlertDialogFooter>
        <AlertDialogCancel>{i18nT("common.m-4d0b4688")}</AlertDialogCancel>
        <Button variant="destructive" data-testid="confirm-delete-vm" disabled={name !== vmName || pending} onClick={onConfirm}>
          {i18nTN("common.m-d70560b3", { p0: (pending ? <LoaderCircle className="h-4 w-4 animate-spin" /> : null) })} </Button>
      </AlertDialogFooter>
    </AlertDialogContent>
  </AlertDialog>;
}

export function VMXMLSaveDialog({ vmName, open, pending, onOpenChange, onConfirm }: {
  vmName: string;
  open: boolean;
  pending: boolean;
  onOpenChange: (open: boolean) => void;
  onConfirm: () => void;
}) {
  return <AlertDialog open={open} onOpenChange={onOpenChange}>
    <AlertDialogContent>
      <AlertDialogHeader>
        <AlertDialogTitle>{i18nT("vms.m-935fc596")}</AlertDialogTitle>
        <AlertDialogDescription>{i18nT("vms.m-925a64e6")} <span className="font-medium text-foreground">{vmName}</span> {i18nT("vms.m-82fd5205")}</AlertDialogDescription>
      </AlertDialogHeader>
      <AlertDialogFooter>
        <AlertDialogCancel disabled={pending}>{i18nT("common.m-4d0b4688")}</AlertDialogCancel>
        <Button data-testid="confirm-vm-xml-save" disabled={pending} onClick={onConfirm}>
          {i18nTN("vms.m-df072eb5", { p0: (pending ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />) })} </Button>
      </AlertDialogFooter>
    </AlertDialogContent>
  </AlertDialog>;
}
