import { useEffect, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { AlertTriangle, CheckCircle2, Cpu, LoaderCircle, MemoryStick, Save, Settings2 } from "lucide-react";
import { ApiError, api } from "@/api/client";
import type { VMBootDevice, VM, VMCPUUpdateInput, VMHardwareInput, VMPlacementInput, VMResourceQuota } from "@/api/types";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Modal } from "@/components/ui/modal";
import { overviewQueryKey } from "@/features/overview/use-overview-query";
import {
  activeResourceLimits,
  isVMActiveResources,
  validateVMResources,
} from "@/features/vms/vm-resources-model";
import { vmQueryKey } from "@/features/vms/use-vm-query";
import { buildVMHardware, emptyHardwareForm, hardwareFormFrom, hardwareSummary, type HardwareFormState } from "@/features/vms/vm-hardware-model";
import { VMPlacementFields } from "@/features/vms/vm-placement-fields";
import { buildPlacement, emptyPlacementForm, placementFormFrom, placementSummary, type PlacementFormState } from "@/features/vms/vm-placement-model";
import { emptyQuotaForm, quotaFormFrom, quotaHasValues, quotaSummary, validateVMQuota, type QuotaFormState } from "@/features/vms/vm-quota-model";
import { queryKeys } from "@/lib/query-keys";
import { formatBytes } from "@/lib/utils";

import { i18nT } from "@/i18n";
export function VMResourcesCard({ vm, canMutate, disabledReason }: {
  vm: VM;
  canMutate: boolean;
  disabledReason: string;
}) {
  const queryClient = useQueryClient();
  const currentMemoryMiB = Math.round(vm.memoryBytes / (1024 * 1024));
  const limits = activeResourceLimits(vm);
  const live = isVMActiveResources(vm.state);
  const [vcpus, setVcpus] = useState(String(vm.vcpus));
  const [memoryMiB, setMemoryMiB] = useState(String(currentMemoryMiB));
  const [formError, setFormError] = useState("");
  const [notice, setNotice] = useState<{ tone: "success" | "error"; text: string } | null>(null);
  const [advancedOpen, setAdvancedOpen] = useState(false);
  const [bootFirst, setBootFirst] = useState<VMBootDevice | "">("");
  const [bootSecond, setBootSecond] = useState<VMBootDevice | "">("");
  const [bootThird, setBootThird] = useState<VMBootDevice | "">("");
  const [cpuModel, setCpuModel] = useState("");
  const [cpuSockets, setCpuSockets] = useState("1");
  const [cpuCores, setCpuCores] = useState("1");
  const [cpuThreads, setCpuThreads] = useState("1");
  const [placementForm, setPlacementForm] = useState<PlacementFormState>(emptyPlacementForm);
  const [quotaForm, setQuotaForm] = useState<QuotaFormState>(emptyQuotaForm);
  const [hardwareForm, setHardwareForm] = useState<HardwareFormState>(emptyHardwareForm);
  const [advancedError, setAdvancedError] = useState("");

  const bootDevices = availableBootDevices(vm);
  const cpuEditable = vm.state === "shutoff" || vm.state === "crashed";
  const quotaEditable = vm.persistent && vm.state !== "shutting-down" && vm.state !== "unknown";

  useEffect(() => {
    setVcpus(String(vm.vcpus));
    setMemoryMiB(String(Math.round(vm.memoryBytes / (1024 * 1024))));
    setFormError("");
    resetAdvancedForm(vm);
  }, [vm.uuid, vm.vcpus, vm.memoryBytes]);

  const mutation = useMutation({
    mutationFn: (input: { vcpus: number; memoryMiB: number }) => api.updateVMResources(vm.uuid, input),
    onSuccess: (updated) => {
      queryClient.setQueryData(vmQueryKey(vm.uuid), updated);
      void queryClient.invalidateQueries({ queryKey: queryKeys.vms.root });
      void queryClient.invalidateQueries({ queryKey: overviewQueryKey });
      void queryClient.invalidateQueries({ queryKey: queryKeys.vm(vm.uuid).xmlRoot });
      void queryClient.invalidateQueries({ queryKey: queryKeys.vm(vm.uuid).metrics });
      setNotice({ tone: "success", text: i18nT("vms.m-6308053e", { p0: (updated.vcpus), p1: (formatBytes(updated.memoryBytes)) }) });
    },
    onError: (error) => {
      setNotice({ tone: "error", text: error instanceof ApiError ? error.message : i18nT("vms.m-5392a405") });
    },
  });

  const bootMutation = useMutation({
    mutationFn: (devices: VMBootDevice[]) => api.updateVMBoot(vm.uuid, { devices }),
    onSuccess: (updated) => {
      applyUpdatedVM(updated);
      setNotice({ tone: "success", text: i18nT("vms.m-007e3566", { p0: ((updated.bootDevices ?? []).map(bootDeviceLabel).join(" → ")) }) });
    },
    onError: (error) => setAdvancedError(error instanceof ApiError ? error.message : i18nT("vms.m-ab715563")),
  });

  const cpuMutation = useMutation({
    mutationFn: (input: VMCPUUpdateInput) => api.updateVMCPU(vm.uuid, input),
    onSuccess: (updated) => {
      applyUpdatedVM(updated);
      setNotice({ tone: "success", text: i18nT("vms.m-8a502cf0", { p0: ((updated.cpuSockets ?? 0) * (updated.cpuCores ?? 0) * (updated.cpuThreads ?? 0)) }) });
    },
    onError: (error) => setAdvancedError(error instanceof ApiError ? error.message : i18nT("vms.m-1fb5d28a")),
  });

  const placementMutation = useMutation({
    mutationFn: (input: VMPlacementInput) => api.updateVMPlacement(vm.uuid, input),
    onSuccess: (updated) => {
      applyUpdatedVM(updated);
      const summary = placementSummary(placementFormFrom(updated.placement));
      setNotice({ tone: "success", text: summary ? i18nT("vms.m-dea4ded9", { p0: (summary) }) : i18nT("vms.m-81f0f618") });
    },
    onError: (error) => setAdvancedError(error instanceof ApiError ? error.message : i18nT("vms.m-4c214899")),
  });

  const quotaMutation = useMutation({
    mutationFn: (quota: VMResourceQuota) => api.updateVMResourceQuota(vm.uuid, quota),
    onSuccess: (updated) => {
      applyUpdatedVM(updated);
      setNotice({ tone: "success", text: i18nT("vms.m-6294b1db", { p0: (quotaSummary(updated.resourceQuota)) }) });
    },
    onError: (error) => setAdvancedError(error instanceof ApiError ? error.message : i18nT("vms.m-dd1d3986")),
  });

  const hardwareMutation = useMutation({
    mutationFn: (hardware: VMHardwareInput) => api.updateVMHardware(vm.uuid, hardware),
    onSuccess: (updated) => {
      applyUpdatedVM(updated);
      setNotice({ tone: "success", text: i18nT("vms.m-3bdb70e6", { p0: (hardwareSummary({ rng: Boolean(updated.rng), watchdog: updated.watchdog })) }) });
    },
    onError: (error) => setAdvancedError(error instanceof ApiError ? error.message : i18nT("vms.m-b10e6df1")),
  });

  function applyUpdatedVM(updated: VM) {
    queryClient.setQueryData(vmQueryKey(vm.uuid), updated);
    void queryClient.invalidateQueries({ queryKey: queryKeys.vms.root });
    void queryClient.invalidateQueries({ queryKey: overviewQueryKey });
    void queryClient.invalidateQueries({ queryKey: queryKeys.vm(vm.uuid).xmlRoot });
    void queryClient.invalidateQueries({ queryKey: queryKeys.vm(vm.uuid).configVersions });
    resetAdvancedForm(updated);
  }

  function resetAdvancedForm(target: VM) {
    const devices = target.bootDevices ?? [];
    setBootFirst(devices[0] ?? "");
    setBootSecond(devices[1] ?? "");
    setBootThird(devices[2] ?? "");
    setCpuModel(target.cpuModel || "host-model");
    setCpuSockets(String(target.cpuSockets || 1));
    setCpuCores(String(target.cpuCores || target.vcpus || 1));
    setCpuThreads(String(target.cpuThreads || 1));
    setPlacementForm(placementFormFrom(target.placement));
    setQuotaForm(quotaFormFrom(target.resourceQuota));
    setHardwareForm(hardwareFormFrom(target));
    setAdvancedError("");
  }

  function openAdvanced() {
    resetAdvancedForm(vm);
    setNotice(null);
    setAdvancedOpen(true);
  }

  function submitBoot() {
    const devices = [bootFirst, bootSecond, bootThird].filter((value): value is VMBootDevice => Boolean(value));
    if (!devices.length) return setAdvancedError(i18nT("vms.m-f2568d8b"));
    if (new Set(devices).size !== devices.length) return setAdvancedError(i18nT("vms.m-9c64d0ed"));
    setAdvancedError("");
    bootMutation.mutate(devices);
  }

  function submitCPU() {
    const sockets = Number(cpuSockets);
    const cores = Number(cpuCores);
    const threads = Number(cpuThreads);
    if (!cpuModel.trim() || !/^[A-Za-z0-9][A-Za-z0-9_.+-]{0,63}$/.test(cpuModel.trim())) return setAdvancedError(i18nT("vms.m-8e574ad8"));
    if (![sockets, cores, threads].every((value) => Number.isSafeInteger(value) && value > 0)) return setAdvancedError(i18nT("vms.m-44228224"));
    if (sockets * cores * threads !== vm.vcpus) return setAdvancedError(i18nT("vms.m-0972ec2d", { p0: (vm.vcpus) }));
    setAdvancedError("");
    cpuMutation.mutate({ model: cpuModel.trim(), sockets, cores, threads });
  }

  function submitPlacement() {
    const result = buildPlacement(placementForm, vm.vcpus, Math.round(vm.memoryBytes / (1024 * 1024)));
    if (!result.input) return setAdvancedError(result.error ?? i18nT("vms.m-632e8af7"));
    setAdvancedError("");
    placementMutation.mutate(result.input);
  }

  function submitQuota() {
    const result = validateVMQuota(quotaForm, Math.round(vm.memoryBytes / (1024 * 1024)));
    if (!result.input) return setAdvancedError(result.error ?? i18nT("vms.m-5b5b6ab3"));
    setAdvancedError("");
    quotaMutation.mutate(result.input);
  }

  function submitHardware() {
    setAdvancedError("");
    hardwareMutation.mutate(buildVMHardware(hardwareForm));
  }

  function submit() {
    setNotice(null);
    const result = validateVMResources(vm, vcpus, memoryMiB);
    if (!result.input) {
      setFormError(result.error ?? i18nT("common.m-d9e18710"));
      return;
    }
    setFormError("");
    mutation.mutate(result.input);
  }

  return (
    <Card className="mt-4" data-testid="vm-resources-card">
      <CardHeader>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <CardTitle className="flex items-center gap-2"><Cpu className="h-4 w-4 text-primary" />{i18nT("vms.m-e442b116")}</CardTitle>
            <CardDescription>
              {live ? i18nT("vms.m-f756757f") : i18nT("vms.m-5492b459")}
            </CardDescription>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="outline" data-testid="vm-resources-max">{i18nT("vms.m-05d23208", { p0: (limits.vcpus), p1: (formatBytes(limits.memoryMiB * 1024 * 1024)) })}</Badge>
            <Button type="button" variant="outline" size="sm" data-testid="vm-advanced-config-open" disabled={!canMutate} title={!canMutate ? disabledReason : i18nT("vms.m-69587ef4")} onClick={openAdvanced}>
              <Settings2 className="h-4 w-4" />{i18nT("vms.m-8b7d9653")} </Button>
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="rounded-lg border bg-muted/20 px-3 py-2">
            <p className="flex items-center gap-1.5 text-xs text-muted-foreground"><Cpu className="h-3.5 w-3.5" />{i18nT("vms.m-f9b7c6c5")}</p>
            <p className="mt-1 text-lg font-semibold tabular-nums" data-testid="vm-resources-current-vcpus">{vm.vcpus}</p>
          </div>
          <div className="rounded-lg border bg-muted/20 px-3 py-2">
            <p className="flex items-center gap-1.5 text-xs text-muted-foreground"><MemoryStick className="h-3.5 w-3.5" />{i18nT("vms.m-61441108")}</p>
            <p className="mt-1 text-lg font-semibold tabular-nums" data-testid="vm-resources-current-memory">{formatBytes(vm.memoryBytes)}</p>
          </div>
        </div>

        {canMutate ? (
          <form
            className="space-y-3 rounded-lg border bg-muted/10 p-4"
            data-testid="vm-resources-form"
            onSubmit={(event) => {
              event.preventDefault();
              submit();
            }}
          >
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="vm-resources-vcpus">{i18nT("vms.m-eafa36fe")}</Label>
                <Input
                  id="vm-resources-vcpus"
                  data-testid="vm-resources-vcpus"
                  type="number"
                  min={1}
                  max={255}
                  step={1}
                  value={vcpus}
                  onChange={(event) => { setVcpus(event.target.value); setFormError(""); }}
                  disabled={mutation.isPending}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="vm-resources-memory">{i18nT("common.m-418272f2")}</Label>
                <Input
                  id="vm-resources-memory"
                  data-testid="vm-resources-memory"
                  type="number"
                  min={128}
                  max={1024 * 1024}
                  step={1}
                  value={memoryMiB}
                  onChange={(event) => { setMemoryMiB(event.target.value); setFormError(""); }}
                  disabled={mutation.isPending}
                />
              </div>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-xs text-muted-foreground">
                {live
                  ? i18nT("vms.m-024c317a", { p0: (limits.vcpus), p1: (formatBytes(limits.memoryMiB * 1024 * 1024)) })
                  : i18nT("vms.m-6a8c9ae9")}
              </p>
              <Button type="submit" size="sm" data-testid="vm-resources-save" disabled={mutation.isPending || !vcpus.trim() || !memoryMiB.trim()}>
                {mutation.isPending ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                {mutation.isPending ? i18nT("vms.m-7154d965") : i18nT("vms.m-8a9ec8fd")}
              </Button>
            </div>
            {formError ? <p className="text-xs text-destructive" role="alert" data-testid="vm-resources-error">{formError}</p> : null}
          </form>
        ) : (
          <p className="rounded-md border bg-muted/25 px-3 py-2 text-xs text-muted-foreground" data-testid="vm-resources-readonly">{disabledReason}</p>
        )}

        {notice ? (
          <p
            className={notice.tone === "success" ? "rounded-md border border-success/30 bg-success/10 px-3 py-2 text-xs text-success" : "rounded-md border border-destructive/30 bg-destructive/5 px-3 py-2 text-xs text-destructive"}
            role="status"
            data-testid="vm-resources-notice"
          >
            <span className="inline-flex items-center gap-2">
              {notice.tone === "success" ? <CheckCircle2 className="h-3.5 w-3.5" /> : <AlertTriangle className="h-3.5 w-3.5" />}
              {notice.text}
            </span>
          </p>
        ) : null}
      </CardContent>

      <Modal
        open={advancedOpen}
        onClose={() => { if (!bootMutation.isPending && !cpuMutation.isPending && !placementMutation.isPending && !quotaMutation.isPending && !hardwareMutation.isPending) setAdvancedOpen(false); }}
        title={i18nT("vms.m-3f7922bc")}
        description={i18nT("vms.m-5cd3547a")}
        testId="vm-advanced-config-modal"
      >
        <div className="space-y-5">
          <section className="space-y-3">
            <div><p className="text-sm font-medium">{i18nT("vms.m-7815f6d3")}</p><p className="mt-0.5 text-xs text-muted-foreground">{i18nT("vms.m-3b0b1ed2")}</p></div>
            <div className="grid gap-3 sm:grid-cols-3">
              {[
                { label: i18nT("vms.m-e5fd98f1"), value: bootFirst, set: setBootFirst },
                { label: i18nT("vms.m-c3543959"), value: bootSecond, set: setBootSecond },
                { label: i18nT("vms.m-265c1d6d"), value: bootThird, set: setBootThird },
              ].map((item, index) => (
                <div key={item.label} className="space-y-2">
                  <Label>{item.label}</Label>
                  <select value={item.value} onChange={(event) => item.set(event.target.value as VMBootDevice | "")} disabled={bootMutation.isPending} data-testid={`vm-boot-device-${index}`} className="h-9 w-full rounded-md border border-input bg-card px-3 text-sm">
                    <option value="">{i18nT("vms.m-c3f69fac")}</option>
                    {bootDevices.map((device) => <option key={device} value={device}>{bootDeviceLabel(device)}</option>)}
                  </select>
                </div>
              ))}
            </div>
            {!bootDevices.length ? <p className="text-xs text-muted-foreground">{i18nT("vms.m-2444df1b")}</p> : null}
            <div className="flex justify-end"><Button type="button" size="sm" data-testid="vm-boot-save" disabled={bootMutation.isPending || !bootDevices.length || !vm.persistent} onClick={submitBoot}>{bootMutation.isPending ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}{bootMutation.isPending ? i18nT("vms.m-d8d9e214") : i18nT("vms.m-1f9c602d")}</Button></div>
          </section>

          <section className="space-y-3 border-t pt-5">
            <div className="flex flex-wrap items-center justify-between gap-2"><div><p className="text-sm font-medium">{i18nT("vms.m-75857172")}</p><p className="mt-0.5 text-xs text-muted-foreground">{i18nT("vms.m-0d68d679", { p0: (vm.vcpus) })}</p></div><Badge variant={cpuEditable ? "outline" : "warning"}>{cpuEditable ? i18nT("vms.m-f774118d") : i18nT("vms.m-d1ebddac")}</Badge></div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-2 sm:col-span-2"><Label htmlFor="vm-cpu-model">{i18nT("common.m-cfea5eb7")}</Label><Input id="vm-cpu-model" data-testid="vm-cpu-model" list="vm-cpu-model-options" value={cpuModel} onChange={(event) => setCpuModel(event.target.value)} disabled={!cpuEditable || cpuMutation.isPending} placeholder="host-model" /><datalist id="vm-cpu-model-options"><option value="host-model" /><option value="host-passthrough" /><option value="Skylake-Client" /><option value="Cascadelake-Server" /><option value="EPYC" /></datalist></div>
              {[{ label: i18nT("vms.m-911ac3d3"), value: cpuSockets, set: setCpuSockets, testId: "vm-cpu-sockets" }, { label: i18nT("vms.m-d391ab41"), value: cpuCores, set: setCpuCores, testId: "vm-cpu-cores" }, { label: i18nT("vms.m-68235b3a"), value: cpuThreads, set: setCpuThreads, testId: "vm-cpu-threads" }].map((field) => (
                <div key={field.label} className="space-y-2"><Label htmlFor={field.testId}>{field.label}</Label><Input id={field.testId} data-testid={field.testId} type="number" min={1} step={1} value={field.value} onChange={(event) => field.set(event.target.value)} disabled={!cpuEditable || cpuMutation.isPending} /></div>
              ))}
            </div>
            {!cpuEditable ? <p className="text-xs text-muted-foreground">{i18nT("vms.m-19846842")}</p> : null}
            <div className="flex justify-end"><Button type="button" size="sm" data-testid="vm-cpu-save" disabled={!cpuEditable || cpuMutation.isPending} onClick={submitCPU}>{cpuMutation.isPending ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}{cpuMutation.isPending ? i18nT("vms.m-d8d9e214") : i18nT("vms.m-b8dd7959")}</Button></div>
          </section>

          <section className="space-y-3 border-t pt-5">
            <div className="flex flex-wrap items-center justify-between gap-2"><div><p className="text-sm font-medium">{i18nT("vms.m-7b01e2ea")}</p><p className="mt-0.5 text-xs text-muted-foreground">{i18nT("vms.m-f7a4c7e5")}</p></div><Badge variant={cpuEditable ? "outline" : "warning"}>{cpuEditable ? i18nT("vms.m-f774118d") : i18nT("vms.m-d1ebddac")}</Badge></div>
            <VMPlacementFields form={placementForm} onChange={(next) => { setPlacementForm(next); setAdvancedError(""); }} vcpus={vm.vcpus} memoryMiB={Math.round(vm.memoryBytes / (1024 * 1024))} disabled={!cpuEditable || placementMutation.isPending} prefix="vm-placement" />
            <div className="flex justify-end"><Button type="button" size="sm" data-testid="vm-placement-save" disabled={!cpuEditable || placementMutation.isPending} onClick={submitPlacement}>{placementMutation.isPending ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}{placementMutation.isPending ? i18nT("vms.m-d8d9e214") : i18nT("vms.m-c7c47040")}</Button></div>
          </section>

          <section className="space-y-3 border-t pt-5">
            <div className="flex flex-wrap items-center justify-between gap-2"><div><p className="text-sm font-medium">{i18nT("vms.m-78fef2b0")}</p><p className="mt-0.5 text-xs text-muted-foreground">{i18nT("vms.m-1e469ede")}</p></div><Badge variant={quotaEditable ? "outline" : "warning"}>{quotaEditable ? live ? i18nT("vms.m-3d108f3f") : i18nT("vms.m-8ced2153") : i18nT("vms.m-1f55a236")}</Badge></div>
            <div className="grid gap-3 sm:grid-cols-2">
              {[
                { key: "cpuShares", label: "CPU shares (2-262144)", testId: "vm-quota-shares" },
                { key: "cpuQuota", label: i18nT("vms.m-271d01be"), testId: "vm-quota-quota" },
                { key: "cpuPeriod", label: i18nT("vms.m-c77b6a70"), testId: "vm-quota-period" },
                { key: "memoryHardLimitMiB", label: i18nT("vms.m-b5ef390a"), testId: "vm-quota-memory-hard" },
                { key: "memorySoftLimitMiB", label: i18nT("vms.m-49258a00"), testId: "vm-quota-memory-soft" },
              ].map((field) => (
                <div key={field.key} className="space-y-2"><Label htmlFor={field.testId}>{field.label}</Label><Input id={field.testId} data-testid={field.testId} type="number" min={0} step={1} value={quotaForm[field.key as keyof QuotaFormState]} placeholder={i18nT("common.m-c8d09cf9")} onChange={(event) => setQuotaForm((current) => ({ ...current, [field.key]: event.target.value }))} disabled={quotaMutation.isPending || !quotaEditable} /></div>
              ))}
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2"><p className="text-xs text-muted-foreground">{i18nT("vms.m-c4a7667b", { p0: (quotaSummary(vm.resourceQuota)) })}</p><Button type="button" size="sm" variant="outline" data-testid="vm-quota-save" disabled={quotaMutation.isPending || !quotaEditable} onClick={submitQuota}>{quotaMutation.isPending ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}{quotaMutation.isPending ? i18nT("vms.m-d8d9e214") : quotaHasValues(quotaForm) ? i18nT("vms.m-335a6dd2") : i18nT("vms.m-81451a42")}</Button></div>
          </section>

          <section className="space-y-3 border-t pt-5">
            <div className="flex flex-wrap items-center justify-between gap-2"><div><p className="text-sm font-medium">{i18nT("vms.m-cfaa8448")}</p><p className="mt-0.5 text-xs text-muted-foreground">{i18nT("vms.m-127261fb")}</p></div><Badge variant={cpuEditable ? "outline" : "warning"}>{cpuEditable ? i18nT("vms.m-f774118d") : i18nT("vms.m-d1ebddac")}</Badge></div>
            <label className="flex items-start gap-3 rounded-lg border p-3 text-sm">
              <input type="checkbox" aria-label={i18nT("vms.m-c7ece980")} className="mt-0.5 h-4 w-4" checked={hardwareForm.rng} onChange={(event) => setHardwareForm((current) => ({ ...current, rng: event.target.checked }))} disabled={!cpuEditable || hardwareMutation.isPending} />
              <span><span className="block font-medium">{i18nT("vms.m-d65718ec")}</span><span className="mt-0.5 block text-xs text-muted-foreground">{i18nT("vms.m-68d7ec97")}</span></span>
            </label>
            <label className="flex items-start gap-3 rounded-lg border p-3 text-sm">
              <input type="checkbox" aria-label={i18nT("vms.m-89e5cb92")} className="mt-0.5 h-4 w-4" checked={hardwareForm.watchdogEnabled} onChange={(event) => setHardwareForm((current) => ({ ...current, watchdogEnabled: event.target.checked }))} disabled={!cpuEditable || hardwareMutation.isPending} />
              <span><span className="block font-medium">Watchdog</span><span className="mt-0.5 block text-xs text-muted-foreground">{i18nT("vms.m-51b66ba2")}</span></span>
            </label>
            {hardwareForm.watchdogEnabled ? <div className="grid gap-3 sm:grid-cols-2"><div className="space-y-2"><Label htmlFor="vm-watchdog-model">{i18nT("vms.m-0132ce72")}</Label><select id="vm-watchdog-model" data-testid="vm-watchdog-model" value={hardwareForm.watchdogModel} onChange={(event) => setHardwareForm((current) => ({ ...current, watchdogModel: event.target.value as HardwareFormState["watchdogModel"] }))} disabled={!cpuEditable || hardwareMutation.isPending} className="h-9 w-full rounded-md border border-input bg-card px-3 text-sm"><option value="i6300esb">i6300esb (PCI)</option><option value="ib700">ib700 (ISA)</option></select></div><div className="space-y-2"><Label htmlFor="vm-watchdog-action">{i18nT("vms.m-bf889adc")}</Label><select id="vm-watchdog-action" data-testid="vm-watchdog-action" value={hardwareForm.watchdogAction} onChange={(event) => setHardwareForm((current) => ({ ...current, watchdogAction: event.target.value as HardwareFormState["watchdogAction"] }))} disabled={!cpuEditable || hardwareMutation.isPending} className="h-9 w-full rounded-md border border-input bg-card px-3 text-sm"><option value="reset">reset</option><option value="shutdown">shutdown</option><option value="poweroff">poweroff</option><option value="pause">pause</option><option value="dump">dump</option></select></div></div> : null}
            <div className="flex justify-end"><Button type="button" size="sm" data-testid="vm-hardware-save" disabled={!cpuEditable || hardwareMutation.isPending} onClick={submitHardware}>{hardwareMutation.isPending ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}{hardwareMutation.isPending ? i18nT("vms.m-d8d9e214") : i18nT("vms.m-8579c179")}</Button></div>
          </section>

          {advancedError ? <p role="alert" className="rounded-md border border-destructive/30 bg-destructive/5 px-3 py-2 text-xs text-destructive">{advancedError}</p> : null}
        </div>
      </Modal>
    </Card>
  );
}

function availableBootDevices(vm: VM): VMBootDevice[] {
  const devices: VMBootDevice[] = [];
  if (vm.disks.some((disk) => disk.device === "disk" && !disk.readOnly)) devices.push("hd");
  if (vm.disks.some((disk) => disk.device === "cdrom")) devices.push("cdrom");
  if (vm.interfaces.length) devices.push("network");
  return devices;
}

function bootDeviceLabel(device: VMBootDevice) {
  if (device === "hd") return i18nT("vms.m-90312df4");
  if (device === "cdrom") return i18nT("vms.m-efe94b93");
  return i18nT("common.m-0cbda6b5");
}
