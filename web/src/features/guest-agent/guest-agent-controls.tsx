import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { Cloud, FileText, KeyRound, LoaderCircle, Server, ShieldAlert, Terminal, Users } from "lucide-react";
import { ApiError, api } from "@/api/client";
import type {
  GuestAgentAuthorizedKeys,
  GuestAgentCloudInit,
  GuestAgentFileContent,
  GuestAgentHealthHistory,
  GuestAgentPolicy,
  GuestAgentProcess,
  GuestAgentProcessSignalInput,
  GuestAgentService,
  GuestAgentUser,
} from "@/api/types";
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
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { formatBytes } from "@/lib/utils";

import { currentLocale, i18nT, i18nTN } from "@/i18n";
type PendingAction =
  | { kind: "file-write" }
  | { kind: "ssh-add" }
  | { kind: "ssh-remove" }
  | { kind: "signal"; process: GuestAgentProcess };

function encodeText(value: string) {
  const bytes = new TextEncoder().encode(value);
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary);
}

function decodeText(value: string) {
  try {
    const binary = atob(value);
    const bytes = Uint8Array.from(binary, (character) => character.charCodeAt(0));
    const text = new TextDecoder().decode(bytes);
    return /[\u0000-\u0008\u000B\u000C\u000E-\u001F]/.test(text) ? "" : text;
  } catch {
    return "";
  }
}

function splitKeys(value: string) {
  return value.split("\n").map((line) => line.trim()).filter(Boolean);
}

function errorMessage(cause: unknown, fallback: string) {
  return cause instanceof ApiError ? cause.message : fallback;
}

export function GuestAgentControls({ uuid, canMutate, disabledReason, notify }: {
  uuid: string;
  canMutate: boolean;
  disabledReason: string;
  notify: (tone: "success" | "error", text: string) => void;
}) {
  const [filePath, setFilePath] = useState("/etc/os-release");
  const [fileContent, setFileContent] = useState<GuestAgentFileContent | null>(null);
  const [writePath, setWritePath] = useState("/etc/motd");
  const [writeText, setWriteText] = useState("");
  const [overwrite, setOverwrite] = useState(false);
  const [username, setUsername] = useState("root");
  const [keys, setKeys] = useState("");
  const [authorizedKeys, setAuthorizedKeys] = useState<GuestAgentAuthorizedKeys | null>(null);
  const [processes, setProcesses] = useState<GuestAgentProcess[]>([]);
  const [services, setServices] = useState<GuestAgentService[]>([]);
  const [cloudInit, setCloudInit] = useState<GuestAgentCloudInit | null>(null);
  const [users, setUsers] = useState<GuestAgentUser[]>([]);
  const [policy, setPolicy] = useState<GuestAgentPolicy | null>(null);
  const [health, setHealth] = useState<GuestAgentHealthHistory | null>(null);
  const [pending, setPending] = useState<PendingAction | null>(null);

  const readFileMutation = useMutation({
    mutationFn: () => api.guestAgentFile(uuid, filePath.trim(), 0, 256 * 1024),
    onSuccess: (content) => { setFileContent(content); notify("success", i18nT("guest-agent.m-84b65f39")); },
    onError: (cause) => notify("error", errorMessage(cause, i18nT("guest-agent.m-afb6a3b8"))),
  });
  const writeFileMutation = useMutation({
    mutationFn: () => api.writeGuestAgentFile(uuid, {
      path: writePath.trim(), dataBase64: encodeText(writeText), mode: "replace", overwrite,
    }),
    onSuccess: (response) => {
      setPending(null);
      notify("success", i18nT("guest-agent.m-c8c9ad02", { p0: (formatBytes(response.result.bytesWritten)), p1: (response.task.id) }));
    },
    onError: (cause) => { setPending(null); notify("error", errorMessage(cause, i18nT("guest-agent.m-cb454bf0"))); },
  });
  const loadKeysMutation = useMutation({
    mutationFn: () => api.guestAgentSSHKeys(uuid, username.trim()),
    onSuccess: (result) => { setAuthorizedKeys(result); notify("success", i18nT("guest-agent.m-bc3058b4", { p0: (result.keys.length) })); },
    onError: (cause) => notify("error", errorMessage(cause, i18nT("guest-agent.m-b54aafe2"))),
  });
  const addKeysMutation = useMutation({
    mutationFn: () => api.addGuestAgentSSHKeys(uuid, { username: username.trim(), keys: splitKeys(keys) }),
    onSuccess: () => { setPending(null); setKeys(""); notify("success", i18nT("guest-agent.m-4195bfb6")); },
    onError: (cause) => { setPending(null); notify("error", errorMessage(cause, i18nT("guest-agent.m-c6617d99"))); },
  });
  const removeKeysMutation = useMutation({
    mutationFn: () => api.removeGuestAgentSSHKeys(uuid, { username: username.trim(), keys: splitKeys(keys) }),
    onSuccess: () => { setPending(null); setKeys(""); notify("success", i18nT("guest-agent.m-cf88da4d")); },
    onError: (cause) => { setPending(null); notify("error", errorMessage(cause, i18nT("guest-agent.m-85938a28"))); },
  });
  const processesMutation = useMutation({
    mutationFn: (announce: boolean) => api.guestAgentProcesses(uuid).then((result) => ({ result, announce })),
    onSuccess: ({ result, announce }) => {
      setProcesses(result.items);
      if (announce) notify("success", i18nT("guest-agent.m-ef6e5c8b", { p0: (result.total) }));
    },
    onError: (cause) => notify("error", errorMessage(cause, i18nT("guest-agent.m-bc145e76"))),
  });
  const signalMutation = useMutation({
    mutationFn: (input: GuestAgentProcessSignalInput) => api.signalGuestAgentProcess(uuid, input),
    onSuccess: (task) => { setPending(null); notify("success", i18nT("guest-agent.m-51658d9c", { p0: (task.id) })); void processesMutation.mutate(false); },
    onError: (cause) => { setPending(null); notify("error", errorMessage(cause, i18nT("guest-agent.m-2a042e1e"))); },
  });
  const servicesMutation = useMutation({
    mutationFn: () => api.guestAgentServices(uuid),
    onSuccess: (result) => { setServices(result.items); notify("success", i18nT("guest-agent.m-ce899d5d", { p0: (result.total) })); },
    onError: (cause) => notify("error", errorMessage(cause, i18nT("guest-agent.m-91ef4c15"))),
  });
  const cloudInitMutation = useMutation({
    mutationFn: () => api.guestAgentCloudInit(uuid),
    onSuccess: (result) => { setCloudInit(result); notify("success", result.installed ? i18nT("guest-agent.m-e05b62c0", { p0: (result.state) }) : i18nT("guest-agent.m-0da13d13")); },
    onError: (cause) => notify("error", errorMessage(cause, i18nT("guest-agent.m-41617cca"))),
  });
  const usersMutation = useMutation({
    mutationFn: () => api.guestAgentUsers(uuid),
    onSuccess: (result) => { setUsers(result.items); notify("success", i18nT("guest-agent.m-15781e16", { p0: (result.total) })); },
    onError: (cause) => notify("error", errorMessage(cause, i18nT("guest-agent.m-bcd9af92"))),
  });
  const policyMutation = useMutation({
    mutationFn: () => Promise.all([api.guestAgentPolicy(uuid), api.guestAgentHealth(uuid)]),
    onSuccess: ([policyResult, healthResult]) => { setPolicy(policyResult); setHealth(healthResult); notify("success", i18nT("guest-agent.m-cff12d2d")); },
    onError: (cause) => notify("error", errorMessage(cause, i18nT("guest-agent.m-b9186e9b"))),
  });
  const updatePolicyMutation = useMutation({
    mutationFn: (expected: boolean) => api.updateGuestAgentPolicy(uuid, { expected }),
    onSuccess: (updated) => { setPolicy(updated); notify("success", updated.expected ? i18nT("guest-agent.m-c08fc335") : i18nT("guest-agent.m-06d91f4a")); },
    onError: (cause) => notify("error", errorMessage(cause, i18nT("guest-agent.m-6a3d5244"))),
  });

  function confirmPending() {
    if (!pending) return;
    switch (pending.kind) {
      case "file-write": writeFileMutation.mutate(); break;
      case "ssh-add": addKeysMutation.mutate(); break;
      case "ssh-remove": removeKeysMutation.mutate(); break;
      case "signal": signalMutation.mutate({ pid: pending.process.pid, signal: "term" }); break;
    }
  }

  if (!canMutate) {
    return <p className="rounded-md border bg-muted/30 px-3 py-2 text-xs text-muted-foreground">{disabledReason || i18nT("guest-agent.m-e6183275")}</p>;
  }

  return (
    <div className="space-y-4 border-t pt-4" data-testid="guest-agent-controls">
      <div className="flex items-start gap-2 rounded-md border border-warning/30 bg-warning/5 px-3 py-2 text-xs text-warning">
        <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
        {i18nT("guest-agent.m-a5945c9a")} </div>

      <section className="space-y-3 rounded-md border p-3" aria-labelledby="guest-files-heading">
        <div className="flex items-center gap-2"><FileText className="h-4 w-4" /><h3 id="guest-files-heading" className="text-sm font-semibold">{i18nT("guest-agent.m-9deb0c5c")}</h3><Badge variant="outline">{i18nT("guest-agent.m-52046815")}</Badge></div>
        <div className="grid gap-2 sm:grid-cols-[1fr_auto]">
          <Input aria-label={i18nT("guest-agent.m-3f77fb24")} value={filePath} onChange={(event) => setFilePath(event.target.value)} placeholder="/etc/os-release" />
          <Button variant="outline" data-testid="guest-agent-file-read" onClick={() => readFileMutation.mutate()} disabled={readFileMutation.isPending || !filePath.trim()}>
            {i18nTN("guest-agent.m-bd34fdfe", { p0: (readFileMutation.isPending ? <LoaderCircle className="h-4 w-4 animate-spin" /> : null) })} </Button>
        </div>
        {fileContent ? (
          <div className="space-y-2 text-xs">
            <div className="flex flex-wrap gap-2 text-muted-foreground"><span>{formatBytes(fileContent.size)}</span><span className="font-mono">{fileContent.sha256}</span>{fileContent.eof ? <Badge variant="secondary">EOF</Badge> : null}</div>
            <pre data-testid="guest-agent-file-preview" className="max-h-48 overflow-auto rounded-md bg-muted/40 p-2 font-mono text-[11px] whitespace-pre-wrap">{decodeText(fileContent.dataBase64) || i18nT("guest-agent.m-6c8f89dc")}</pre>
          </div>
        ) : null}
        <div className="grid gap-2 sm:grid-cols-2">
          <div className="space-y-1"><Label htmlFor="guest-write-path">{i18nT("guest-agent.m-a0a34196")}</Label><Input id="guest-write-path" value={writePath} onChange={(event) => setWritePath(event.target.value)} /></div>
          <label className="flex items-end gap-2 pb-2 text-xs"><input type="checkbox" checked={overwrite} onChange={(event) => setOverwrite(event.target.checked)} />{i18nT("guest-agent.m-025e8e48")}</label>
        </div>
        <textarea aria-label={i18nT("guest-agent.m-380813b1")} value={writeText} onChange={(event) => setWriteText(event.target.value)} className="min-h-24 w-full rounded-md border bg-card p-2 font-mono text-xs" placeholder={i18nT("guest-agent.m-3c673de4")} />
        <Button variant="destructive" size="sm" disabled={!writePath.trim() || !overwrite} onClick={() => setPending({ kind: "file-write" })}>{i18nT("guest-agent.m-82ddb9bf")}</Button>
      </section>

      <section className="space-y-2 rounded-md border p-3" aria-labelledby="guest-ssh-heading">
        <div className="flex items-center gap-2"><KeyRound className="h-4 w-4" /><h3 id="guest-ssh-heading" className="text-sm font-semibold">SSH authorized_keys</h3></div>
        <div className="flex gap-2"><Input aria-label={i18nT("guest-agent.m-7bf1fe4d")} value={username} onChange={(event) => setUsername(event.target.value)} /><Button variant="outline" onClick={() => loadKeysMutation.mutate()} disabled={loadKeysMutation.isPending || !username.trim()}>{i18nT("guest-agent.m-b6b97ac6")}</Button></div>
        {authorizedKeys ? <p className="text-xs text-muted-foreground">{i18nT("guest-agent.m-16ce12de")} <span className="font-mono">{authorizedKeys.username}</span> {i18nT("guest-agent.m-bcd109ba", { p0: (authorizedKeys.keys.length) })}</p> : null}
        <textarea aria-label={i18nT("common.m-67d0acf3")} value={keys} onChange={(event) => setKeys(event.target.value)} className="min-h-20 w-full rounded-md border bg-card p-2 font-mono text-xs" placeholder={i18nT("guest-agent.m-7127dd5f")} />
        <div className="flex flex-wrap gap-2"><Button size="sm" disabled={!keys.trim()} onClick={() => setPending({ kind: "ssh-add" })}>{i18nT("guest-agent.m-3121954a")}</Button><Button size="sm" variant="outline" disabled={!keys.trim()} onClick={() => setPending({ kind: "ssh-remove" })}>{i18nT("guest-agent.m-7849770c")}</Button></div>
      </section>

      <section className="grid gap-4 rounded-md border p-3 lg:grid-cols-2" aria-labelledby="guest-process-heading">
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2"><div className="flex items-center gap-2"><Terminal className="h-4 w-4" /><h3 id="guest-process-heading" className="text-sm font-semibold">{i18nT("guest-agent.m-4eb4768d")}</h3></div><Button variant="outline" size="sm" data-testid="guest-agent-process-load" onClick={() => processesMutation.mutate(true)} disabled={processesMutation.isPending}>{i18nT("guest-agent.m-b6b97ac6")}</Button></div>
          <div className="max-h-56 divide-y overflow-auto rounded-md border text-xs">
            {processes.length ? processes.map((process) => (
              <div key={process.pid} data-testid={`guest-agent-process-${process.pid}`} className="flex items-center gap-2 px-2 py-1.5">
                <span className="w-14 font-mono">{process.pid}</span><span className="min-w-0 flex-1 truncate" title={`${process.command} ${process.args ?? ""}`}>{process.command} <span className="text-muted-foreground">{process.args}</span></span>
                <Button variant="destructive" size="sm" data-testid={`guest-agent-process-signal-${process.pid}`} disabled={process.pid <= 1} onClick={() => setPending({ kind: "signal", process })}>{i18nT("guest-agent.m-2eee5759")}</Button>
              </div>
            )) : <p className="p-3 text-muted-foreground">{i18nT("guest-agent.m-d2a4fed7")}</p>}
          </div>
        </div>
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2"><div className="flex items-center gap-2"><Users className="h-4 w-4" /><h3 className="text-sm font-semibold">{i18nT("guest-agent.m-6c9eb551")}</h3></div><Button variant="outline" size="sm" onClick={() => usersMutation.mutate()} disabled={usersMutation.isPending}>{i18nT("guest-agent.m-b6b97ac6")}</Button></div>
          <div className="max-h-56 divide-y overflow-auto rounded-md border text-xs">
            {users.length ? users.map((user) => <div key={`${user.username}-${user.domain}-${user.loginTime}`} className="flex items-center justify-between gap-2 px-2 py-1.5"><span className="font-mono">{user.username}{user.domain ? `@${user.domain}` : ""}</span><span className="text-muted-foreground">{user.loginTime ? new Date(user.loginTime * 1000).toLocaleString(currentLocale()) : "-"}</span></div>) : <p className="p-3 text-muted-foreground">{i18nT("guest-agent.m-7e174cda")}</p>}
          </div>
        </div>
      </section>

      <section className="space-y-2 rounded-md border p-3" aria-labelledby="guest-service-heading" data-testid="guest-agent-services">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2"><Server className="h-4 w-4" /><h3 id="guest-service-heading" className="text-sm font-semibold">{i18nT("guest-agent.m-24335bbc")}</h3><Badge variant="outline">{i18nT("common.m-ffc1d065")}</Badge></div>
          <Button variant="outline" size="sm" data-testid="guest-agent-service-load" onClick={() => servicesMutation.mutate()} disabled={servicesMutation.isPending}>{i18nTN("guest-agent.m-bd34fdfe", { p0: (servicesMutation.isPending ? <LoaderCircle className="h-3.5 w-3.5 animate-spin" /> : null) })}</Button>
        </div>
        <p className="text-xs text-muted-foreground">{i18nT("guest-agent.m-20c67aab")}</p>
        <div className="max-h-64 divide-y overflow-auto rounded-md border text-xs">
          {services.length ? services.map((service) => (
            <div key={service.unit} data-testid={`guest-agent-service-${service.unit}`} className="flex min-w-0 flex-wrap items-center gap-2 px-2 py-1.5 sm:flex-nowrap">
              <span className="min-w-0 flex-1 truncate font-mono" title={service.unit}>{service.unit}</span>
              <Badge variant={service.active === "failed" ? "destructive" : service.active === "active" ? "success" : "secondary"}>{service.active}/{service.sub}</Badge>
              <span className="w-full truncate text-muted-foreground sm:w-64" title={service.description}>{service.description || "-"}</span>
            </div>
          )) : <p className="p-3 text-muted-foreground">{i18nT("guest-agent.m-7984aeb7")}</p>}
        </div>
      </section>

      <section className="min-w-0 space-y-3 rounded-md border p-3" aria-labelledby="guest-cloud-init-heading" data-testid="guest-agent-cloud-init">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2"><Cloud className="h-4 w-4" /><h3 id="guest-cloud-init-heading" className="text-sm font-semibold">{i18nT("guest-agent.m-c8a25cbd")}</h3><Badge variant="outline">{i18nT("common.m-ffc1d065")}</Badge></div>
          <Button variant="outline" size="sm" data-testid="guest-agent-cloud-init-load" onClick={() => cloudInitMutation.mutate()} disabled={cloudInitMutation.isPending}>{i18nTN("guest-agent.m-bd34fdfe", { p0: (cloudInitMutation.isPending ? <LoaderCircle className="h-3.5 w-3.5 animate-spin" /> : null) })}</Button>
        </div>
        <p className="text-xs text-muted-foreground">{i18nT("guest-agent.m-12857978")}</p>
        {cloudInit ? (
          <div className="min-w-0 space-y-3 text-xs" data-testid="guest-agent-cloud-init-result">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant={!cloudInit.installed ? "secondary" : cloudInit.state === "done" ? "success" : cloudInit.state === "error" ? "destructive" : cloudInit.state === "running" ? "warning" : "secondary"}>
                {!cloudInit.installed ? i18nT("guest-agent.m-6b23a287") : cloudInit.state}
              </Badge>
              {cloudInit.status ? <span>status: <span className="font-mono">{cloudInit.status}</span></span> : null}
              {cloudInit.extendedStatus ? <span>extended: <span className="font-mono">{cloudInit.extendedStatus}</span></span> : null}
              {cloudInit.logTruncated ? <Badge variant="warning">{i18nT("guest-agent.m-6a3e12b3")}</Badge> : null}
            </div>
            {cloudInit.installed ? <div className="grid min-w-0 gap-2 sm:grid-cols-2">
              <div className="min-w-0 rounded-md border bg-muted/20 p-2"><p className="text-muted-foreground">{i18nT("guest-agent.m-4ca39faa")}</p><p className="mt-1 break-all font-mono">{cloudInit.stage || "-"}</p></div>
              <div className="min-w-0 rounded-md border bg-muted/20 p-2"><p className="text-muted-foreground">{i18nT("common.m-a3ccf702")}</p><p className="mt-1 break-all font-mono">{cloudInit.datasource || "-"}</p></div>
              <div className="min-w-0 rounded-md border bg-muted/20 p-2"><p className="text-muted-foreground">{i18nT("guest-agent.m-80920cd6")}</p><p className="mt-1 break-all font-mono">{cloudInit.lastUpdate || "-"}</p></div>
              <div className="min-w-0 rounded-md border bg-muted/20 p-2"><p className="text-muted-foreground">{i18nT("guest-agent.m-52e89a57")}</p><p className="mt-1 break-all font-mono">{new Date(cloudInit.checkedAt).toLocaleString(currentLocale())}</p></div>
            </div> : null}
            {cloudInit.errors.length ? <div className="rounded-md border border-destructive/30 bg-destructive/5 p-2 text-destructive"><p className="font-medium">{i18nT("guest-agent.m-23b14f15")}</p><ul className="mt-1 list-disc space-y-1 break-all pl-4 font-mono">{cloudInit.errors.map((item) => <li key={item}>{item}</li>)}</ul></div> : null}
            {cloudInit.recoverableErrors.length ? <div className="rounded-md border border-warning/30 bg-warning/5 p-2 text-warning"><p className="font-medium">{i18nT("guest-agent.m-00deece2")}</p><ul className="mt-1 list-disc space-y-1 break-all pl-4 font-mono">{cloudInit.recoverableErrors.map((item) => <li key={item}>{item}</li>)}</ul></div> : null}
            {cloudInit.log ? <div className="min-w-0 space-y-1"><div className="flex flex-wrap items-center justify-between gap-2 text-muted-foreground"><span>{i18nT("guest-agent.m-9be8d7f0")}</span><span className="break-all font-mono">{cloudInit.logPath || "-"}</span></div><pre data-testid="guest-agent-cloud-init-log" className="max-h-64 overflow-auto rounded-md bg-muted/40 p-2 font-mono text-[11px] whitespace-pre-wrap break-all">{cloudInit.log}</pre></div> : <p className="text-muted-foreground">{i18nT("guest-agent.m-fd851964")}</p>}
          </div>
        ) : <p className="text-muted-foreground">{i18nT("guest-agent.m-81ba746b")}</p>}
      </section>

      <section className="space-y-2 rounded-md border p-3" aria-labelledby="guest-policy-heading">
        <div className="flex flex-wrap items-center justify-between gap-2"><h3 id="guest-policy-heading" className="text-sm font-semibold">{i18nT("guest-agent.m-03264aa6")}</h3><Button variant="outline" size="sm" onClick={() => policyMutation.mutate()} disabled={policyMutation.isPending}>{i18nT("common.m-38108eaa")}</Button></div>
        {policy ? <div className="flex flex-wrap items-center gap-3 text-xs"><Badge variant={policy.expected ? "success" : "secondary"}>{policy.expected ? i18nT("guest-agent.m-67bfd5b6") : i18nT("guest-agent.m-33676bee")}</Badge><span>{i18nT("common.m-62e951a6")} {policy.lastState ?? i18nT("common.m-d9c32a4c")}</span><span>{i18nT("guest-agent.m-70f7f3ba", { p0: (policy.consecutiveFailures) })}</span><Button variant="outline" size="sm" onClick={() => updatePolicyMutation.mutate(!policy.expected)} disabled={updatePolicyMutation.isPending}>{i18nT("guest-agent.m-15b42875")}</Button></div> : null}
        {health ? <div className="space-y-1 text-xs"><p>{i18nT("guest-agent.m-e608c071", { p0: (health.total) })} <span className="font-semibold">{health.connectivityPercent.toFixed(1)}%</span></p><div className="flex h-6 items-end gap-0.5 overflow-hidden rounded bg-muted/40 p-1">{health.items.slice().reverse().map((sample) => <span key={sample.id} title={`${sample.sampledAt} ${sample.state}`} className={sample.connected ? "h-full min-w-1 flex-1 bg-success" : "h-full min-w-1 flex-1 bg-destructive"} />)}</div></div> : null}
      </section>

      <AlertDialog open={pending !== null} onOpenChange={(open) => { if (!open) setPending(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{i18nT("guest-agent.m-3746bb30")}</AlertDialogTitle>
            <AlertDialogDescription>
              {pending?.kind === "signal" ? i18nT("guest-agent.m-e0143448", { p0: (pending.process.pid), p1: (pending.process.command) }) : i18nT("guest-agent.m-2aa2ab61")}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter><AlertDialogCancel>{i18nT("common.m-4d0b4688")}</AlertDialogCancel><Button variant="destructive" onClick={confirmPending}>{i18nT("common.m-ae1109f3")}</Button></AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
