import { useEffect, useRef, useState, type FormEvent } from "react";
import { useMutation } from "@tanstack/react-query";
import { AlertTriangle, CheckCircle2, KeyRound, LoaderCircle } from "lucide-react";
import { ApiError, api } from "@/api/client";
import type { VM } from "@/api/types";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Modal } from "@/components/ui/modal";
import { useGuestAgentQuery } from "@/features/guest-agent/use-guest-agent-query";

import { i18nT, i18nTN } from "@/i18n";
function errorMessage(cause: unknown, fallback: string) {
  return cause instanceof ApiError ? cause.message : fallback;
}

export function VMPasswordDialog({ vm, open, onOpenChange, canMutate, disabledReason, onOpenGuest }: {
  vm: VM;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  canMutate: boolean;
  disabledReason: string;
  onOpenGuest: () => void;
}) {
  const query = useGuestAgentQuery(vm.uuid, open);
  const usernameRef = useRef<HTMLInputElement>(null);
  const [username, setUsername] = useState("root");
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [confirmed, setConfirmed] = useState(false);
  const [notice, setNotice] = useState<{ tone: "success" | "error"; text: string } | null>(null);
  const info = query.data;
  const agentConnected = info?.state === "connected";
  const passwordSupported = Boolean(info?.capabilities.passwordReset);
  const available = canMutate && agentConnected && passwordSupported;

  useEffect(() => {
    if (!open) return;
    setConfirmed(false);
    setNotice(null);
  }, [open]);

  useEffect(() => {
    if (!open || !available) return;
    const timer = window.setTimeout(() => usernameRef.current?.focus(), 50);
    return () => window.clearTimeout(timer);
  }, [available, open]);

  const unavailableReason = query.isError
    ? query.error instanceof Error ? query.error.message : i18nT("guest-agent.m-f4f44d20")
    : query.isLoading || !info
      ? i18nT("guest-agent.m-1d827e1f")
      : !canMutate
        ? disabledReason || i18nT("guest-agent.m-1b4336a3")
        : !agentConnected
          ? info.channelConfigured
            ? i18nT("guest-agent.m-d91df9a5")
            : i18nT("guest-agent.m-06c204a3")
          : !passwordSupported
            ? i18nT("guest-agent.m-95938818")
            : "";

  const mutation = useMutation({
    mutationFn: () => api.resetGuestAgentPassword(vm.uuid, { username: username.trim(), password }),
    onSuccess: (task) => {
      setPassword("");
      setConfirmation("");
      setConfirmed(false);
      setNotice({ tone: "success", text: i18nT("guest-agent.m-2b6dcf8e", { p0: (username.trim()), p1: (task.id) }) });
    },
    onError: (cause) => {
      setNotice({ tone: "error", text: errorMessage(cause, i18nT("guest-agent.m-57c8ddf0")) });
    },
  });

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!available || !confirmed || !username.trim() || !password) return;
    if (password !== confirmation) {
      setNotice({ tone: "error", text: i18nT("common.m-00348363") });
      return;
    }
    setNotice(null);
    mutation.mutate();
  }

  function close() {
    if (mutation.isPending) return;
    onOpenChange(false);
  }

  const stateLabel = query.isLoading
    ? i18nT("guest-agent.m-60a9a815")
    : query.isError
      ? i18nT("guest-agent.m-5d9da2de")
      : agentConnected && passwordSupported
        ? i18nT("guest-agent.m-5ddb5bbf")
        : agentConnected
          ? i18nT("guest-agent.m-4d728e16")
          : i18nT("guest-agent.m-5045b48f");
  const stateVariant = agentConnected && passwordSupported ? "success" : query.isError ? "destructive" : "warning";

  return (
    <Modal
      open={open}
      onClose={close}
      title={i18nT("guest-agent.m-1b52e697")}
      description={i18nT("guest-agent.m-c6816603")}
      testId="vm-password-dialog"
      className="max-w-xl"
      footer={(
        <>
          <Button type="button" variant="ghost" disabled={mutation.isPending} onClick={close}>{i18nT("common.m-4d0b4688")}</Button>
          <Button type="submit" form="vm-password-form" variant="destructive" data-testid="vm-password-submit" disabled={!available || !confirmed || mutation.isPending || !username.trim() || !password || !confirmation}>
            {i18nTN("guest-agent.m-3ad8a312", { p0: (mutation.isPending ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <KeyRound className="h-4 w-4" />) })} </Button>
        </>
      )}
    >
      <div className="space-y-4">
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant={stateVariant} data-testid="vm-password-state">{stateLabel}</Badge>
          <span className="text-xs text-muted-foreground">{i18nT("guest-agent.m-cfd5c846", { p0: (vm.name) })}</span>
        </div>

        {unavailableReason ? (
          <div className="flex flex-col gap-3 rounded-md border border-warning/35 bg-warning/10 px-3 py-3 text-xs text-warning" role="status">
            <span className="flex items-start gap-2"><AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />{unavailableReason}</span>
            <Button type="button" size="sm" variant="outline" className="self-start" onClick={() => { onOpenChange(false); onOpenGuest(); }}>{i18nT("guest-agent.m-7299335f")}</Button>
          </div>
        ) : null}

        <form id="vm-password-form" className="space-y-4" onSubmit={submit}>
          <div className="space-y-2">
            <Label htmlFor="vm-guest-password-username">{i18nT("guest-agent.m-4e306a9f")}</Label>
            <Input ref={usernameRef} id="vm-guest-password-username" data-testid="vm-password-username" autoComplete="off" value={username} onChange={(event) => setUsername(event.target.value)} disabled={!available} required />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="vm-guest-password-new">{i18nT("common.m-d22c9c00")}</Label>
              <Input id="vm-guest-password-new" data-testid="vm-password-new" type="password" autoComplete="new-password" maxLength={256} value={password} onChange={(event) => setPassword(event.target.value)} disabled={!available} required />
            </div>
            <div className="space-y-2">
              <Label htmlFor="vm-guest-password-confirm">{i18nT("common.m-d4477adb")}</Label>
              <Input id="vm-guest-password-confirm" data-testid="vm-password-confirm" type="password" autoComplete="new-password" maxLength={256} value={confirmation} onChange={(event) => setConfirmation(event.target.value)} disabled={!available} required />
            </div>
          </div>
          <label className="flex items-start gap-2 rounded-md border bg-muted/20 px-3 py-2 text-xs">
            <input type="checkbox" className="mt-0.5" checked={confirmed} onChange={(event) => setConfirmed(event.target.checked)} disabled={!available} data-testid="vm-password-confirm-check" />
            <span>{i18nT("guest-agent.m-1149e650")} <strong className="font-medium text-foreground">{vm.name}</strong> {i18nT("guest-agent.m-d53ca98c")} <strong className="font-mono font-medium text-foreground">{username.trim() || "-"}</strong>{i18nT("guest-agent.m-00b65725")}</span>
          </label>
        </form>

        {notice ? (
          <p className={`flex items-start gap-2 rounded-md border px-3 py-2 text-xs ${notice.tone === "success" ? "border-success/30 bg-success/10 text-success" : "border-destructive/30 bg-destructive/5 text-destructive"}`} data-testid="vm-password-notice" role="status">
            {notice.tone === "success" ? <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0" /> : <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />}{notice.text}
          </p>
        ) : null}

        <details className="rounded-md border bg-muted/20 px-3 py-2 text-xs">
          <summary className="cursor-pointer font-medium">{i18nT("guest-agent.m-9e5e025f")}</summary>
          <p className="mt-3 text-muted-foreground">{i18nT("guest-agent.m-1c9a2bb8")}</p>
        </details>
      </div>
    </Modal>
  );
}
