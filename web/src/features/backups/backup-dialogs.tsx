import { useEffect, useState, type FormEvent } from "react";
import { useMutation } from "@tanstack/react-query";
import { Archive, LoaderCircle, RotateCcw, ShieldCheck } from "lucide-react";
import { api } from "@/api/client";
import type { Backup, BackupRepository, VMRestoreInput } from "@/api/types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Modal } from "@/components/ui/modal";
import { backupName, errorText, formatBytes, type BackupNotice } from "@/features/backups/backup-ui";


import { i18nT } from "@/i18n";
export function CreateBackupModal({ open, onClose, repositories, vms, onCreated, onNotice }: {
  open: boolean;
  onClose: () => void;
  repositories: BackupRepository[];
  vms: Array<{ uuid: string; name: string; state: string }>;
  onCreated: (taskID: string) => void;
  onNotice: (notice: BackupNotice) => void;
}) {
  const [vmUuid, setVMUuid] = useState("");
  const [repositoryID, setRepositoryID] = useState("");
  const [name, setName] = useState("");
  const [online, setOnline] = useState(false);
  const [quiesce, setQuiesce] = useState(false);
  const [error, setError] = useState("");
  const repo = repositories.find((item) => item.id === repositoryID);

  useEffect(() => {
    if (!open) return;
    const vm = vms[0];
    const repository = repositories.find((item) => item.isDefault) ?? repositories[0];
    setVMUuid(vm?.uuid ?? "");
    setName(vm ? backupName(vm.name) : "");
    setRepositoryID(repository?.id ?? "");
    setOnline(vm?.state === "running");
    setQuiesce(false);
    setError("");
  }, [open, repositories, vms]);

  const mutation = useMutation({ mutationFn: api.createBackup });
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (mutation.isPending) return;
    if (!vmUuid || !repo || !name.trim()) { setError(i18nT("backups.m-a902a949")); return; }
    const selectedVM = vms.find((item) => item.uuid === vmUuid);
    if (selectedVM?.state === "running" && !online) { setError(i18nT("backups.m-c2593856")); return; }
    try {
      const task = await mutation.mutateAsync({ vmUuid, name: name.trim(), repositoryId: repo.id, targetPool: repo.poolName, online: selectedVM?.state === "running", quiesce: selectedVM?.state === "running" && quiesce });
      onCreated(task.id);
    } catch (cause) {
      setError(errorText(cause, i18nT("backups.m-20968cc6")));
      onNotice({ tone: "error", text: errorText(cause, i18nT("backups.m-20968cc6")) });
    }
  }
  function close() { if (!mutation.isPending) onClose(); }
  return <Modal open={open} onClose={close} title={i18nT("common.m-f4587bf8")} description={i18nT("backups.m-5be172f1")} testId="backup-create-modal" footer={<><Button variant="ghost" disabled={mutation.isPending} onClick={close}>{i18nT("common.m-4d0b4688")}</Button><Button form="backup-create-form" type="submit" disabled={mutation.isPending || !vms.length || !repositories.length}>{mutation.isPending ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Archive className="h-4 w-4" />}{mutation.isPending ? i18nT("backups.m-a936f044") : i18nT("common.m-bf05cce6")}</Button></>}>
    <form id="backup-create-form" className="space-y-4" onSubmit={(event) => void submit(event)}>
      <div className="space-y-2"><Label htmlFor="backup-vm">{i18nT("common.m-5aeca041")}</Label><select id="backup-vm" data-testid="backup-create-vm" value={vmUuid} onChange={(event) => { const vm = vms.find((item) => item.uuid === event.target.value); setVMUuid(event.target.value); if (vm) setName(backupName(vm.name)); setOnline(vm?.state === "running"); if (vm?.state !== "running") setQuiesce(false); }} className="h-9 w-full rounded-md border border-input bg-card px-3 text-sm">
        {vms.length ? vms.map((vm) => <option key={vm.uuid} value={vm.uuid}>{vm.name} · {vm.state === "crashed" ? i18nT("backups.m-f229febb") : vm.state === "running" ? i18nT("common.m-59424970") : i18nT("common.m-4ce71639")}</option>) : <option value="">{i18nT("backups.m-9801ae79")}</option>}
      </select><p className="text-xs text-muted-foreground">{i18nT("backups.m-bb08f76b")}</p></div>
      <div className="space-y-2"><Label htmlFor="backup-name">{i18nT("common.m-23e0e784")}</Label><Input id="backup-name" data-testid="backup-create-name" value={name} onChange={(event) => setName(event.target.value)} maxLength={64} /></div>
      <div className="space-y-2"><Label htmlFor="backup-repository">{i18nT("common.m-5fcc0b13")}</Label><select id="backup-repository" data-testid="backup-create-repository" value={repositoryID} onChange={(event) => setRepositoryID(event.target.value)} className="h-9 w-full rounded-md border border-input bg-card px-3 text-sm">{repositories.map((repository) => <option key={repository.id} value={repository.id}>{repository.name} · {repository.poolName}{repository.isDefault ? i18nT("backups.m-6d4f4fa1") : ""}</option>)}</select></div>
      <div className="grid gap-2 sm:grid-cols-2">
        <label className="flex items-center gap-2 rounded-md border p-3 text-sm"><input type="checkbox" checked={online} onChange={(event) => setOnline(event.target.checked)} disabled={vms.find((item) => item.uuid === vmUuid)?.state !== "running"} />{i18nT("backups.m-d83f6d61")}</label>
        <label className="flex items-center gap-2 rounded-md border p-3 text-sm"><input type="checkbox" checked={quiesce} onChange={(event) => setQuiesce(event.target.checked)} disabled={!online} />{i18nT("backups.m-4ee18738")}</label>
      </div>
      <p className="rounded-md border border-warning/30 bg-warning/10 p-3 text-xs text-warning">{i18nT("backups.m-68a3717d")}</p>
      {error ? <p role="alert" className="rounded-md border border-destructive/30 bg-destructive/5 px-3 py-2 text-xs text-destructive">{error}</p> : null}
    </form>
  </Modal>;
}

export function VerifyBackupModal({ target, onClose, onStarted, onNotice }: {
  target: Backup | null;
  onClose: () => void;
  onStarted: (taskID: string) => void;
  onNotice: (notice: BackupNotice) => void;
}) {
  const [deep, setDeep] = useState(false);
  const mutation = useMutation({ mutationFn: ({ id, deep }: { id: string; deep: boolean }) => api.verifyBackup(id, deep) });
  useEffect(() => { if (target) setDeep(false); }, [target]);
  function close() { if (!mutation.isPending) onClose(); }
  async function execute() {
    if (!target || mutation.isPending) return;
    try {
      const task = await mutation.mutateAsync({ id: target.id, deep });
      onStarted(task.id);
    } catch (cause) {
      onNotice({ tone: "error", text: errorText(cause, i18nT("backups.m-e1e81ee0")) });
    }
  }
  return <Modal open={Boolean(target)} onClose={close} title={i18nT("backups.m-1427b43c")} description={target ? `${target.name} · ${target.vmName}` : ""} testId="backup-verify-modal" footer={<><Button variant="ghost" disabled={mutation.isPending} onClick={close}>{i18nT("common.m-4d0b4688")}</Button><Button disabled={mutation.isPending} onClick={() => void execute()}>{mutation.isPending ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <ShieldCheck className="h-4 w-4" />}{mutation.isPending ? i18nT("backups.m-6017dccf") : i18nT("backups.m-b324a672")}</Button></>}>
    <div className="space-y-3 text-sm">
      <label className="flex items-start gap-3 rounded-md border p-3"><input type="checkbox" className="mt-1" checked={deep} onChange={(event) => setDeep(event.target.checked)} /><span><span className="font-medium">{i18nT("backups.m-4c8756b0")}</span><span className="mt-1 block text-xs text-muted-foreground">{i18nT("backups.m-11b7587d")}</span></span></label>
      <p className="rounded-md bg-muted/40 p-3 text-xs text-muted-foreground">{i18nT("backups.m-0ffb205c")}</p>
    </div>
  </Modal>;
}

export function RestoreBackupModal({ target, repositories, onClose, onStarted, onNotice }: {
  target: Backup | null;
  repositories: BackupRepository[];
  onClose: () => void;
  onStarted: (taskID: string) => void;
  onNotice: (notice: BackupNotice) => void;
}) {
  const [form, setForm] = useState<VMRestoreInput>({ name: "", targetPool: "", autostart: false, start: false, preservePassthrough: false });
  const [error, setError] = useState("");
  const [confirmOpen, setConfirmOpen] = useState(false);
  const mutation = useMutation({ mutationFn: ({ id, input }: { id: string; input: VMRestoreInput }) => api.restoreBackup(id, input) });
  useEffect(() => {
    if (!target) return;
    setForm({ name: `${target.vmName}-restored`.slice(0, 64), targetPool: target.targetPool, autostart: false, start: false, preservePassthrough: false });
    setError("");
    setConfirmOpen(false);
  }, [target]);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!target || !form.name.trim() || !form.targetPool) { setError(i18nT("backups.m-61f38127")); return; }
    setError("");
    setConfirmOpen(true);
  }
  async function execute() {
    if (!target || mutation.isPending) return;
    try {
      const task = await mutation.mutateAsync({ id: target.id, input: { ...form, name: form.name.trim() } });
      onStarted(task.id);
    } catch (cause) {
      setError(errorText(cause, i18nT("backups.m-2ce809d4")));
      onNotice({ tone: "error", text: errorText(cause, i18nT("backups.m-2ce809d4")) });
    }
  }
  function close() { if (!mutation.isPending) onClose(); }
  return <Modal open={Boolean(target)} onClose={close} title={i18nT("backups.m-588d64b4")} description={i18nT("backups.m-cf1f1f61")} testId="backup-restore-modal" footer={confirmOpen ? <><Button variant="ghost" disabled={mutation.isPending} onClick={() => setConfirmOpen(false)}>{i18nT("backups.m-9a233f23")}</Button><Button disabled={mutation.isPending} onClick={() => void execute()}>{mutation.isPending ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <RotateCcw className="h-4 w-4" />}{mutation.isPending ? i18nT("backups.m-1ab72af4") : i18nT("backups.m-b537457e")}</Button></> : <><Button variant="ghost" disabled={mutation.isPending} onClick={close}>{i18nT("common.m-4d0b4688")}</Button><Button form="backup-restore-form" type="submit"><RotateCcw className="h-4 w-4" />{i18nT("backups.m-afa2f581")}</Button></>}>
    {target ? <form id="backup-restore-form" className="space-y-4" onSubmit={(event) => void submit(event)}>
      <div className="rounded-md border bg-muted/20 p-3 text-sm"><p className="font-medium">{target.name}</p><p className="mt-1 text-xs text-muted-foreground">{i18nT("backups.m-456deead", { p0: (target.vmName), p1: (formatBytes(target.totalBytes)), p2: (target.diskCount) })}</p></div>
      <div className="space-y-2"><Label htmlFor="restore-name">{i18nT("backups.m-3ae448c8")}</Label><Input id="restore-name" data-testid="restore-name" value={form.name} maxLength={64} onChange={(event) => setForm({ ...form, name: event.target.value })} /></div>
      <div className="space-y-2"><Label htmlFor="restore-pool">{i18nT("common.m-676c5fcf")}</Label><select id="restore-pool" data-testid="restore-pool" value={form.targetPool} onChange={(event) => setForm({ ...form, targetPool: event.target.value })} className="h-9 w-full rounded-md border border-input bg-card px-3 text-sm">{[...new Set([target.targetPool, ...repositories.map((item) => item.poolName)])].map((pool) => <option key={pool} value={pool}>{pool}</option>)}</select></div>
      <div className="grid gap-2 sm:grid-cols-3">
        <label className="flex items-center gap-2 rounded-md border p-3 text-sm"><input type="checkbox" checked={form.autostart} onChange={(event) => setForm({ ...form, autostart: event.target.checked })} />{i18nT("common.m-4b0ba845")}</label>
        <label className="flex items-center gap-2 rounded-md border p-3 text-sm"><input type="checkbox" checked={form.start} onChange={(event) => setForm({ ...form, start: event.target.checked })} />{i18nT("backups.m-0253ce78")}</label>
        <label className="flex items-center gap-2 rounded-md border p-3 text-sm"><input type="checkbox" checked={form.preservePassthrough} onChange={(event) => setForm({ ...form, preservePassthrough: event.target.checked })} />{i18nT("backups.m-27f64cdb")}</label>
      </div>
      <p className="rounded-md border border-warning/30 bg-warning/10 p-3 text-xs text-warning">{i18nT("backups.m-5189d8ba")}</p>
      {confirmOpen ? <div className="rounded-md border border-primary/30 bg-primary/5 p-3 text-sm">{i18nT("backups.m-532cf28d")} <span className="font-semibold">{form.name}</span>{i18nT("backups.m-e04bdda2")} <span className="font-mono">{form.targetPool}</span>{i18nT("backups.m-d822cf24")}</div> : null}
      {error ? <p role="alert" className="rounded-md border border-destructive/30 bg-destructive/5 px-3 py-2 text-xs text-destructive">{error}</p> : null}
    </form> : null}
  </Modal>;
}
