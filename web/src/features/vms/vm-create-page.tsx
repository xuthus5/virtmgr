import { useEffect, useRef, useState, type FormEvent } from "react";
import { Link, useNavigate, useSearch } from "@tanstack/react-router";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { AlertTriangle, ArrowLeft, Image as ImageIcon, LayoutTemplate, LoaderCircle, Plus, Server } from "lucide-react";
import { ApiError, api } from "@/api/client";
import type { VMBootOrder, VMCreateInput, VMDiskBus, VMFirmware, VMImageCloneMode, VMNICModel, VMTemplate } from "@/api/types";
import { PageHeader } from "@/components/layout/page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useSessionQuery } from "@/features/auth/use-session";
import { CloudInitEditor } from "@/features/cloud-init/cloud-init-editor";
import { cloudInitBundleValidationError, cloudInitNetworkDraftFromNetwork, cloudInitNetworkIssues, defaultCloudInitUserData, serializeNetworkConfig } from "@/features/cloud-init/cloud-init-model";
import { useImagesQuery } from "@/features/images/use-images-query";
import { useHostQuery } from "@/features/host/use-host-query";
import { useNetworksQuery } from "@/features/networks/use-networks-query";
import { overviewQueryKey } from "@/features/overview/use-overview-query";
import { useStoragePoolsQuery, useStorageVolumesQuery } from "@/features/storage/use-storage-query";
import { templateVMCreateDefaults } from "@/features/templates/template-form";
import { useTemplatesQuery } from "@/features/templates/use-templates-query";
import { buildVMHardware, emptyHardwareForm, hardwareSummary, type HardwareFormState } from "@/features/vms/vm-hardware-model";
import { emptyQuotaForm, quotaHasValues, quotaSummary, validateVMQuota, type QuotaFormState } from "@/features/vms/vm-quota-model";
import { vmQueryKey } from "@/features/vms/use-vm-query";
import { VMPlacementFields } from "@/features/vms/vm-placement-fields";
import { buildPlacement, emptyPlacementForm, placementHasValues, placementSummary, type PlacementFormState } from "@/features/vms/vm-placement-model";
import { queryKeys } from "@/lib/query-keys";
import { formatBytes } from "@/lib/utils";

import { i18nT, i18nTN } from "@/i18n";
type FormState = {
  name: string;
  architecture: string;
  machine: string;
  vcpus: string;
  memoryMiB: string;
  diskPath: string;
  diskFormat: string;
  diskBus: VMDiskBus;
  network: string;
  nicModel: VMNICModel;
  isoPath: string;
  bootOrder: VMBootOrder;
  firmware: VMFirmware;
  secureBoot: boolean;
  tpm: boolean;
  cloudInit: boolean;
  cloudInitUserData: string;
  cloudInitNetworkConfig: string;
  cloudInitVendorData: string;
  guestAgent: boolean;
  autostart: boolean;
  start: boolean;
};

const initialForm: FormState = {
  name: "",
  architecture: "",
  machine: "",
  vcpus: "2",
  memoryMiB: "2048",
  diskPath: "",
  diskFormat: "qcow2",
  diskBus: "virtio",
  network: "",
  nicModel: "virtio",
  isoPath: "",
  bootOrder: "auto",
  firmware: "bios",
  secureBoot: false,
  tpm: false,
  cloudInit: false,
  cloudInitUserData: "",
  cloudInitNetworkConfig: "",
  cloudInitVendorData: "",
  guestAgent: true,
  autostart: false,
  start: false,
};

export function VMCreatePage() {
  const session = useSessionQuery();
  const networksQuery = useNetworksQuery();
  const poolsQuery = useStoragePoolsQuery();
  const templatesQuery = useTemplatesQuery();
  const imagesQuery = useImagesQuery();
  const hostQuery = useHostQuery();
  const search = useSearch({ strict: false }) as { template?: number };
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [form, setForm] = useState<FormState>(initialForm);
  const [diskPool, setDiskPool] = useState("");
  const [isoPool, setIsoPool] = useState("");
  const [sourceMode, setSourceMode] = useState<"disk" | "image">("disk");
  const [selectedImageID, setSelectedImageID] = useState("");
  const [imageCloneMode, setImageCloneMode] = useState<VMImageCloneMode>("full");
  const [error, setError] = useState("");
  const [selectedTemplateID, setSelectedTemplateID] = useState("");
  const [guestAgentDistro, setGuestAgentDistro] = useState<"debian" | "rhel" | "suse">("debian");
  const [placementForm, setPlacementForm] = useState<PlacementFormState>(emptyPlacementForm);
  const [quotaForm, setQuotaForm] = useState<QuotaFormState>(emptyQuotaForm);
  const [hardwareForm, setHardwareForm] = useState<HardwareFormState>(emptyHardwareForm);
  const presetApplied = useRef(false);
  const activeNetworks = (networksQuery.data?.items ?? []).filter((network) => network.active);
  const selectedNetwork = activeNetworks.find((network) => network.name === form.network);
  const activePools = (poolsQuery.data?.items ?? []).filter((pool) => pool.state === "active");
  const volumesQuery = useStorageVolumesQuery(diskPool);
  const isoVolumesQuery = useStorageVolumesQuery(isoPool);
  const diskVolumes = (volumesQuery.data?.items ?? []).filter((volume) => {
    const format = (volume.format || "").toLowerCase();
    return (format === "qcow2" || format === "raw") && /\.(qcow2|raw)$/i.test(volume.name);
  });
  const isoVolumes = (isoVolumesQuery.data?.items ?? []).filter((volume) => {
    const format = (volume.format || "").toLowerCase();
    return /\.iso$/i.test(volume.name) && (format === "raw" || format === "iso" || format === "");
  });
  const selectedISOVolume = isoVolumes.find((volume) => volume.path === form.isoPath);
  const selectedVolume = diskVolumes.find((volume) => volume.path === form.diskPath);
  const templates = templatesQuery.data?.items ?? [];
  const images = imagesQuery.data?.items ?? [];
  const selectedImage = images.find((image) => String(image.id) === selectedImageID);
  const linkedCloneAvailable = selectedImage?.format === "qcow2" && diskPool === selectedImage.pool;
  const selectedTemplate = templates.find((template) => String(template.id) === selectedTemplateID);
  const host = hostQuery.data?.host;
  const architectureOptions = host?.architectures?.length ? host.architectures : host?.architecture ? [host.architecture] : [];
  const machineOptions = host?.machineTypes ?? [];

  useEffect(() => {
    if (!host?.architecture) return;
    setForm((current) => current.architecture ? current : { ...current, architecture: host.architecture });
  }, [host?.architecture]);

  useEffect(() => {
    if (!search.template || presetApplied.current) return;
    const template = templates.find((candidate) => candidate.id === search.template);
    if (!template) return;
    presetApplied.current = true;
    setSelectedTemplateID(String(template.id));
    applyTemplate(template);
  }, [search.template, templates]);

  useEffect(() => {
    if (!activeNetworks.length) return;
    if (activeNetworks.some((network) => network.name === form.network)) return;
    const preferred = activeNetworks.find((network) => network.name === "default") ?? activeNetworks[0];
    setForm((current) => ({ ...current, network: preferred.name }));
  }, [activeNetworks, form.network]);

  useEffect(() => {
    if (!activePools.length) return;
    if (activePools.some((pool) => pool.name === diskPool)) return;
    const preferred = activePools.find((pool) => pool.name === "default") ?? activePools[0];
    setDiskPool(preferred.name);
  }, [activePools, diskPool]);

  useEffect(() => {
    if (!activePools.length) return;
    if (activePools.some((pool) => pool.name === isoPool)) return;
    const preferred = activePools.find((pool) => pool.name === "iso-store")
      ?? activePools.find((pool) => pool.name === "default")
      ?? activePools[0];
    setIsoPool(preferred.name);
  }, [activePools, isoPool]);

  useEffect(() => {
    if (imageCloneMode === "linked" && !linkedCloneAvailable) setImageCloneMode("full");
  }, [imageCloneMode, linkedCloneAvailable]);

  const mutation = useMutation({
    mutationFn: (input: VMCreateInput) => api.createVM(input),
    onSuccess: (vm) => {
      queryClient.setQueryData(vmQueryKey(vm.uuid), vm);
      void queryClient.invalidateQueries({ queryKey: queryKeys.vms.root });
      void queryClient.invalidateQueries({ queryKey: overviewQueryKey });
      void navigate({ to: "/vms/$uuid", params: { uuid: vm.uuid } });
    },
    onError: (cause) => {
      setError(cause instanceof ApiError ? cause.message : i18nT("vms.m-4ed9dadf"));
    },
  });

  const readOnly = Boolean(session.data?.readOnly);
  const viewer = session.data?.user.role === "viewer";
  const canCreate = !readOnly && !viewer;
  const disabledReason = readOnly ? i18nT("common.m-c3efee76") : viewer ? i18nT("vms.m-2f9fca2c") : "";

  function update<K extends keyof FormState>(key: K, value: FormState[K]) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  function applyTemplate(template: VMTemplate) {
    const defaults = templateVMCreateDefaults(template);
    if (defaults.imageId > 0) {
      setSourceMode("image");
      setSelectedImageID(String(defaults.imageId));
    } else {
      setSourceMode("disk");
      setSelectedImageID("");
    }
    setForm((current) => ({
      ...current,
      vcpus: String(defaults.vcpus),
      memoryMiB: String(defaults.memoryMiB),
      diskFormat: defaults.diskFormat,
      network: defaults.network,
      isoPath: defaults.isoPath ?? "",
      firmware: defaults.firmware,
      secureBoot: defaults.secureBoot,
      cloudInit: defaults.cloudInit,
      cloudInitUserData: defaults.cloudInitUserData,
      cloudInitNetworkConfig: defaults.cloudInitNetworkConfig,
      cloudInitVendorData: defaults.cloudInitVendorData,
      guestAgent: defaults.guestAgent,
      autostart: defaults.autostart,
      start: defaults.start,
    }));
  }

  function selectTemplate(id: string) {
    setSelectedTemplateID(id);
    const template = templates.find((candidate) => String(candidate.id) === id);
    if (template) applyTemplate(template);
  }

  function selectDiskVolume(name: string) {
    const volume = diskVolumes.find((item) => item.name === name);
    if (!volume) return;
    setForm((current) => ({
      ...current,
      diskPath: volume.path || "",
      diskFormat: volume.format === "raw" ? "raw" : "qcow2",
    }));
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canCreate) return;
    setError("");
    if (sourceMode === "image" && (!selectedImageID || !diskPool)) {
      setError(i18nT("vms.m-7991c0f8"));
      return;
    }
    const cloudInitError = form.cloudInit ? cloudInitBundleValidationError(form.cloudInitUserData, form.cloudInitNetworkConfig, form.cloudInitVendorData, selectedNetwork) : "";
    if (cloudInitError) {
      setError(cloudInitError);
      return;
    }
    const placement = placementHasValues(placementForm)
      ? buildPlacement(placementForm, Number(form.vcpus), Number(form.memoryMiB))
      : { input: undefined };
    if (placement.error) {
      setError(placement.error);
      return;
    }
    const quota = quotaHasValues(quotaForm) ? validateVMQuota(quotaForm, Number(form.memoryMiB)) : { input: undefined };
    if (quota.error) {
      setError(quota.error);
      return;
    }
    const hardware = buildVMHardware(hardwareForm);
    mutation.mutate({
      name: form.name.trim(),
      ...(form.architecture ? { architecture: form.architecture } : {}),
      ...(form.machine ? { machine: form.machine } : {}),
      vcpus: Number(form.vcpus),
      memoryMiB: Number(form.memoryMiB),
      ...(sourceMode === "image" ? { diskPath: "", diskFormat: "", imageId: Number(selectedImageID), imageCloneMode, targetPool: diskPool } : { diskPath: form.diskPath.trim(), diskFormat: form.diskFormat }),
      diskBus: form.diskBus,
      network: form.network.trim(),
      nicModel: form.nicModel,
      isoPath: form.isoPath.trim(),
      bootOrder: form.bootOrder,
      firmware: form.firmware,
      secureBoot: form.secureBoot,
      tpm: form.tpm,
      cloudInit: form.cloudInit ? {
        userData: form.cloudInitUserData.trim(),
        networkConfig: form.cloudInitNetworkConfig.trim() || undefined,
        vendorData: form.cloudInitVendorData.trim() || undefined,
        pool: diskPool,
      } : undefined,
      guestAgent: form.guestAgent,
      ...(placement.input ? { placement: placement.input } : {}),
      ...(quota.input ? { resourceQuota: quota.input } : {}),
      rng: hardware.rng,
      ...(hardware.watchdog ? { watchdog: hardware.watchdog } : {}),
      autostart: form.autostart,
      start: form.start,
    });
  }

  return (
    <>
      <PageHeader
        title={i18nT("vms.m-2cd5edb2")}
        breadcrumb={<span className="inline-flex items-center gap-1.5"><Link to="/vms" className="inline-flex items-center gap-1 hover:text-foreground"><ArrowLeft className="h-3 w-3" />{i18nT("common.m-5aeca041")}</Link><span>/</span><span>{i18nT("vms.m-0cda8d1c")}</span></span>}
        description={i18nT("vms.m-feeaf569")}
      />

      {!canCreate ? (
        <div className="mb-4 flex items-start gap-3 rounded-lg border border-warning/35 bg-warning/10 px-4 py-3 text-sm text-warning" role="status">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <p>{i18nT("vms.m-26b00362", { p0: (disabledReason) })}</p>
        </div>
      ) : null}

      <form onSubmit={handleSubmit}>
        <Card className="mb-4" data-testid="vm-template-picker">
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-base"><LayoutTemplate className="h-4 w-4 text-primary" />{i18nT("vms.m-1ca87a93")}</CardTitle>
            <CardDescription>{i18nT("vms.m-d7516533")}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2">
            <Label htmlFor="vm-template">{i18nT("common.m-c0092fd8")}</Label>
            <select
              id="vm-template"
              aria-label={i18nT("common.m-c0092fd8")}
              value={selectedTemplateID}
              onChange={(event) => selectTemplate(event.target.value)}
              disabled={templatesQuery.isLoading}
              className="h-9 w-full rounded-md border border-input bg-card px-3 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50"
            >
              <option value="">{templatesQuery.isLoading ? i18nT("vms.m-6e4dbe70") : i18nT("vms.m-98b5135f")}</option>
              {templates.map((template) => <option key={template.id} value={template.id}>{template.name} · {template.vcpus} vCPU · {template.memoryMiB} MiB</option>)}
            </select>
            <p className="text-xs text-muted-foreground">{selectedTemplate ? selectedTemplate.description || i18nT("vms.m-f1afc040") : templates.length ? i18nT("vms.m-01a26a14", { p0: (templates.length) }) : i18nT("vms.m-1692c5e6")}</p>
          </CardContent>
        </Card>
        <div className="grid gap-4 xl:grid-cols-[1.15fr_0.85fr]">
          <Card>
            <CardHeader>
              <CardTitle>{i18nT("vms.m-50950093")}</CardTitle>
              <CardDescription>{i18nT("vms.m-c2408258")}</CardDescription>
            </CardHeader>
            <CardContent className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2 sm:col-span-2">
                <Label htmlFor="vm-name">{i18nT("common.m-1be7ae4f")}</Label>
                <Input id="vm-name" value={form.name} onChange={(event) => update("name", event.target.value)} placeholder={i18nT("vms.m-2f020e3f")} required disabled={!canCreate} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="vm-vcpus">vCPU</Label>
                <Input id="vm-vcpus" type="number" min={1} max={255} value={form.vcpus} onChange={(event) => update("vcpus", event.target.value)} required disabled={!canCreate} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="vm-memory">{i18nT("common.m-418272f2")}</Label>
                <Input id="vm-memory" type="number" min={128} value={form.memoryMiB} onChange={(event) => update("memoryMiB", event.target.value)} required disabled={!canCreate} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="vm-architecture">{i18nT("common.m-ad929e51")}</Label>
                <select id="vm-architecture" value={form.architecture} onChange={(event) => update("architecture", event.target.value)} disabled={!canCreate || !architectureOptions.length} className="h-9 w-full rounded-md border border-input bg-card px-3 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50">
                  {!architectureOptions.length ? <option value="">{i18nT("vms.m-79529e83")}</option> : null}
                  {architectureOptions.map((architecture) => <option key={architecture} value={architecture}>{architecture}</option>)}
                </select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="vm-machine">{i18nT("vms.m-bf09d36f")}</Label>
                <select id="vm-machine" value={form.machine} onChange={(event) => update("machine", event.target.value)} disabled={!canCreate || !machineOptions.length} className="h-9 w-full rounded-md border border-input bg-card px-3 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50">
                  <option value="">{i18nT("vms.m-cbc2b2f3")}</option>
                  {machineOptions.map((machine) => <option key={machine} value={machine}>{machine}</option>)}
                </select>
                <p className="text-xs text-muted-foreground">{i18nT("vms.m-c8748722")}</p>
              </div>
              <div className="space-y-2">
                <Label htmlFor="vm-firmware">{i18nT("common.m-77cbfc01")}</Label>
                <select
                  id="vm-firmware"
                  value={form.firmware}
                  onChange={(event) => {
                    const firmware = event.target.value as VMFirmware;
                    setForm((current) => ({ ...current, firmware, secureBoot: firmware === "uefi" ? current.secureBoot : false }));
                  }}
                  disabled={!canCreate}
                  className="h-9 w-full rounded-md border border-input bg-card px-3 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50"
                >
                  <option value="bios">BIOS</option>
                  <option value="uefi" disabled={Boolean(host && !host.uefi)}>UEFI</option>
                </select>
              </div>
              <div className="space-y-2">
                <p className="text-sm font-medium leading-none">{i18nT("vms.m-385b7f9c")}</p>
                <label className="flex h-9 items-center gap-2 rounded-md border border-input bg-card px-3 text-sm shadow-sm">
                  <input
                    aria-label={i18nT("common.m-46044afa")}
                    type="checkbox"
                    className="h-4 w-4"
                    checked={form.secureBoot}
                    onChange={(event) => update("secureBoot", event.target.checked)}
                    disabled={!canCreate || form.firmware !== "uefi" || Boolean(host && !host.secureBoot)}
                  />
                  <span className={form.firmware === "uefi" ? "" : "text-muted-foreground"}>Secure Boot</span>
                </label>
                <p className="text-xs text-muted-foreground">{i18nT("vms.m-a7e1dfde")}</p>
              </div>
              <div className="space-y-2">
                <p className="text-sm font-medium leading-none">{i18nT("vms.m-eb187b48")}</p>
                <label className="flex h-9 items-center gap-2 rounded-md border border-input bg-card px-3 text-sm shadow-sm">
                  <input
                    aria-label={i18nT("vms.m-a8ef270e")}
                    type="checkbox"
                    className="h-4 w-4"
                    checked={form.tpm}
                    onChange={(event) => update("tpm", event.target.checked)}
                    disabled={!canCreate || Boolean(host && !host.tpm)}
                  />
                  <span className={host?.tpm ? "" : "text-muted-foreground"}>vTPM 2.0</span>
                </label>
                <p className="text-xs text-muted-foreground">{i18nT("vms.m-d91986eb")}</p>
              </div>
              <div className="space-y-2 sm:col-span-2">
                <Label>{i18nT("vms.m-cd9945b2")}</Label>
                <div className="grid gap-2 sm:grid-cols-2" role="radiogroup" aria-label={i18nT("vms.m-cd9945b2")}>
                  <label className={`flex cursor-pointer items-start gap-3 rounded-lg border p-3 text-sm ${sourceMode === "disk" ? "border-primary bg-primary/5" : ""}`}>
                    <input type="radio" name="vm-disk-source" value="disk" data-testid="vm-disk-source-direct" className="mt-0.5 h-4 w-4" checked={sourceMode === "disk"} onChange={() => { setSourceMode("disk"); setSelectedImageID(""); }} disabled={!canCreate} />
                    <span><span className="block font-medium">{i18nT("vms.m-6334c0e7")}</span><span className="mt-0.5 block text-xs text-muted-foreground">{i18nT("vms.m-d512681d")}</span></span>
                  </label>
                  <label className={`flex cursor-pointer items-start gap-3 rounded-lg border p-3 text-sm ${sourceMode === "image" ? "border-primary bg-primary/5" : ""}`}>
                    <input type="radio" name="vm-disk-source" value="image" data-testid="vm-disk-source-image" className="mt-0.5 h-4 w-4" checked={sourceMode === "image"} onChange={() => { setSourceMode("image"); if (!selectedImageID && images[0]) setSelectedImageID(String(images[0].id)); }} disabled={!canCreate || !images.length} />
                    <span><span className="flex items-center gap-1 font-medium"><ImageIcon className="h-3.5 w-3.5" />{i18nT("vms.m-c02cd6ce")}</span><span className="mt-0.5 block text-xs text-muted-foreground">{i18nT("vms.m-fe380a7d")}</span></span>
                  </label>
                </div>
              </div>
              {sourceMode === "disk" ? <>
              <div className="space-y-2 sm:col-span-2">
                <Label>{i18nT("vms.m-8dead4e0")}</Label>
                <div className="grid gap-3 sm:grid-cols-2">
                  <select
                    aria-label={i18nT("common.m-6440c615")}
                    value={diskPool}
                    onChange={(event) => setDiskPool(event.target.value)}
                    disabled={!canCreate || !activePools.length}
                    className="h-9 w-full rounded-md border border-input bg-card px-3 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50"
                  >
                    {!activePools.length ? <option value="">{poolsQuery.isLoading ? i18nT("common.m-b7684fcb") : i18nT("common.m-8d3c11cd")}</option> : null}
                    {activePools.map((pool) => <option key={pool.uuid || pool.name} value={pool.name}>{pool.name} · {pool.targetPath || i18nT("common.m-d7f5c050")}</option>)}
                  </select>
                  <select
                    aria-label={i18nT("common.m-72dfc136")}
                    value={selectedVolume?.name ?? ""}
                    onChange={(event) => selectDiskVolume(event.target.value)}
                    disabled={!canCreate || !diskVolumes.length}
                    className="h-9 w-full rounded-md border border-input bg-card px-3 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50"
                  >
                    <option value="">{volumesQuery.isLoading ? i18nT("common.m-5dbf2308") : i18nT("vms.m-e0862da3")}</option>
                    {diskVolumes.map((volume) => <option key={volume.path || volume.name} value={volume.name}>{volume.name} · {formatBytes(volume.capacityBytes)}</option>)}
                  </select>
                </div>
                <p className="text-xs text-muted-foreground">{i18nT("vms.m-880fc66c")}</p>
              </div>
              <div className="space-y-2 sm:col-span-2">
                <Label htmlFor="vm-disk-path">{i18nT("vms.m-0bc9f1ce")}</Label>
                <Input id="vm-disk-path" value={form.diskPath} onChange={(event) => update("diskPath", event.target.value)} placeholder="/var/lib/libvirt/images/web-01.qcow2" required disabled={!canCreate} />
                <p className="text-xs text-muted-foreground">{i18nT("vms.m-6373f751")}</p>
              </div>
              <div className="space-y-2">
                <Label htmlFor="vm-disk-format">{i18nT("common.m-f835e83d")}</Label>
                <select id="vm-disk-format" value={form.diskFormat} onChange={(event) => update("diskFormat", event.target.value)} disabled={!canCreate} className="h-9 w-full rounded-md border border-input bg-card px-3 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50">
                  <option value="qcow2">qcow2</option>
                  <option value="raw">raw</option>
                </select>
              </div>
              </> : <>
              <div className="space-y-2 sm:col-span-2">
                <Label htmlFor="vm-image">{i18nT("vms.m-61ce8bf8")}</Label>
                <select id="vm-image" aria-label={i18nT("vms.m-61ce8bf8")} data-testid="vm-image" value={selectedImageID} onChange={(event) => setSelectedImageID(event.target.value)} required disabled={!canCreate || imagesQuery.isLoading} className="h-9 w-full rounded-md border border-input bg-card px-3 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50">
                  {!images.length ? <option value="">{imagesQuery.isLoading ? i18nT("common.m-6aa2e79f") : i18nT("common.m-d7c684f0")}</option> : null}
                  {images.map((image) => <option key={image.id} value={image.id}>{image.name} · {image.format} · {formatBytes(image.capacityBytes)}</option>)}
                </select>
                {selectedImage ? <p className="text-xs text-muted-foreground">{selectedImage.osName || selectedImage.description || i18nT("vms.m-871be98b")} {i18nT("vms.m-a8b31e8a", { p0: (selectedImage.pool) })}</p> : <p className="text-xs text-warning">{i18nT("vms.m-b6aae25a")}</p>}
              </div>
              <div className="space-y-2 sm:col-span-2">
                <Label htmlFor="vm-image-target-pool">{i18nT("common.m-676c5fcf")}</Label>
                <select id="vm-image-target-pool" aria-label={i18nT("common.m-676c5fcf")} value={diskPool} onChange={(event) => setDiskPool(event.target.value)} disabled={!canCreate || !activePools.length} className="h-9 w-full rounded-md border border-input bg-card px-3 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50">
                  {!activePools.length ? <option value="">{i18nT("common.m-8d3c11cd")}</option> : null}
                  {activePools.map((pool) => <option key={pool.uuid || pool.name} value={pool.name}>{pool.name} · {pool.targetPath || i18nT("common.m-d7f5c050")}</option>)}
                </select>
                <p className="text-xs text-muted-foreground">{i18nT("vms.m-a47e1ec2")} <span className="font-mono">{form.name || "<name>"}-disk.{selectedImage?.format ?? "qcow2"}</span>{i18nT("vms.m-05136865")}</p>
              </div>
              <div className="space-y-2 sm:col-span-2">
                <Label htmlFor="vm-image-clone-mode">{i18nT("vms.m-3b0385d6")}</Label>
                <select
                  id="vm-image-clone-mode"
                  data-testid="vm-image-clone-mode"
                  value={imageCloneMode}
                  onChange={(event) => {
                    const mode = event.target.value as VMImageCloneMode;
                    setImageCloneMode(mode);
                    if (mode === "linked" && selectedImage) setDiskPool(selectedImage.pool);
                  }}
                  disabled={!canCreate}
                  className="h-9 w-full rounded-md border border-input bg-card px-3 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50"
                >
                  <option value="full">{i18nT("vms.m-f3e74e1c")}</option>
                  <option value="linked" disabled={!linkedCloneAvailable}>{i18nT("vms.m-be7d98b5")}</option>
                </select>
                <p className="text-xs text-muted-foreground">
                  {linkedCloneAvailable
                    ? i18nT("vms.m-b29f1b63")
                    : i18nT("vms.m-5e2902be")}
                </p>
              </div>
              </>}
              <div className="space-y-2">
                <Label htmlFor="vm-disk-bus">{i18nT("vms.m-56faea26")}</Label>
                <select id="vm-disk-bus" value={form.diskBus} onChange={(event) => update("diskBus", event.target.value as VMDiskBus)} disabled={!canCreate} className="h-9 w-full rounded-md border border-input bg-card px-3 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50">
                  <option value="virtio">{i18nT("vms.m-87796283")}</option>
                  <option value="sata">SATA</option>
                  <option value="scsi">SCSI</option>
                </select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="vm-network">{i18nT("common.m-e462953b")}</Label>
                <select id="vm-network" value={form.network} onChange={(event) => update("network", event.target.value)} required disabled={!canCreate || !activeNetworks.length} className="h-9 w-full rounded-md border border-input bg-card px-3 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50">
                  {!activeNetworks.length ? <option value="">{networksQuery.isLoading ? i18nT("vms.m-89ec0ec7") : i18nT("vms.m-4e1667ff")}</option> : null}
                  {activeNetworks.map((network) => <option key={network.uuid || network.name} value={network.name}>{network.name}{network.bridge ? ` · ${network.bridge}` : ""}</option>)}
                </select>
                <p className="text-xs text-muted-foreground">{networksQuery.isError ? i18nT("vms.m-9a3b328d") : i18nT("vms.m-b69019aa", { p0: (activeNetworks.length) })}</p>
              </div>
              <div className="space-y-2">
                <Label htmlFor="vm-nic-model">{i18nT("vms.m-c4ef334e")}</Label>
                <select id="vm-nic-model" value={form.nicModel} onChange={(event) => update("nicModel", event.target.value as VMNICModel)} disabled={!canCreate} className="h-9 w-full rounded-md border border-input bg-card px-3 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50">
                  <option value="virtio">{i18nT("vms.m-87796283")}</option>
                  <option value="e1000">e1000</option>
                </select>
              </div>
              <div className="space-y-2 sm:col-span-2">
                <Label>{i18nT("vms.m-f33a9716")}</Label>
                <div className="grid gap-3 sm:grid-cols-2">
                  <select
                    aria-label={i18nT("vms.m-e9030a37")}
                    data-testid="vm-iso-pool"
                    value={isoPool}
                    onChange={(event) => setIsoPool(event.target.value)}
                    disabled={!canCreate || !activePools.length}
                    className="h-9 w-full rounded-md border border-input bg-card px-3 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50"
                  >
                    {!activePools.length ? <option value="">{poolsQuery.isLoading ? i18nT("common.m-b7684fcb") : i18nT("common.m-8d3c11cd")}</option> : null}
                    {activePools.map((pool) => <option key={pool.uuid || pool.name} value={pool.name}>{pool.name} · {pool.targetPath || i18nT("common.m-d7f5c050")}</option>)}
                  </select>
                  <select
                    aria-label={i18nT("vms.m-edbc1ca9")}
                    data-testid="vm-iso-volume"
                    value={selectedISOVolume?.name ?? ""}
                    onChange={(event) => {
                      const volume = isoVolumes.find((item) => item.name === event.target.value);
                      update("isoPath", volume?.path ?? "");
                    }}
                    disabled={!canCreate || !isoVolumes.length}
                    className="h-9 w-full rounded-md border border-input bg-card px-3 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50"
                  >
                    <option value="">{isoVolumesQuery.isLoading ? i18nT("vms.m-cae4448f") : i18nT("vms.m-9dde0278")}</option>
                    {isoVolumes.map((volume) => <option key={volume.path || volume.name} value={volume.name}>{volume.name} · {formatBytes(volume.capacityBytes)}</option>)}
                  </select>
                </div>
                <p className="text-xs text-muted-foreground">{isoVolumesQuery.isError ? i18nT("vms.m-d644179b") : i18nT("vms.m-3767c496", { p0: (isoVolumes.length) })}</p>
              </div>
              <div className="space-y-2 sm:col-span-2">
                <Label htmlFor="vm-iso-path">{i18nT("vms.m-a9075d85")}</Label>
                <Input id="vm-iso-path" value={form.isoPath} onChange={(event) => update("isoPath", event.target.value)} placeholder="/var/lib/libvirt/images/install.iso" disabled={!canCreate} />
                <p className="text-xs text-muted-foreground">{i18nT("vms.m-75ceef03")}</p>
              </div>
              <div className="space-y-2 sm:col-span-2">
                <Label htmlFor="vm-boot-order">{i18nT("vms.m-7815f6d3")}</Label>
                <select id="vm-boot-order" value={form.bootOrder} onChange={(event) => update("bootOrder", event.target.value as VMBootOrder)} disabled={!canCreate} className="h-9 w-full rounded-md border border-input bg-card px-3 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50">
                  <option value="auto">{i18nT("vms.m-66d9c35c")}</option>
                  <option value="disk-first">{i18nT("vms.m-fca75be2")}</option>
                  <option value="cdrom-first" disabled={!form.isoPath.trim()}>{i18nT("vms.m-e7e40819")}</option>
                </select>
              </div>
              <div className="space-y-3 border-t pt-4 sm:col-span-2">
                <label className="flex items-start gap-3 text-sm">
                  <input
                    aria-label={i18nT("common.m-a0c44ed6")}
                    type="checkbox"
                    className="mt-0.5 h-4 w-4"
                    checked={form.cloudInit}
                    onChange={(event) => setForm((current) => {
                      const enabled = event.target.checked;
                      let cloudInitNetworkConfig = current.cloudInitNetworkConfig;
                      const network = activeNetworks.find((candidate) => candidate.name === current.network);
                      if (enabled && !cloudInitNetworkConfig.trim() && network) {
                        const draft = cloudInitNetworkDraftFromNetwork(network);
                        if (cloudInitNetworkIssues(draft, network).length === 0) cloudInitNetworkConfig = serializeNetworkConfig(draft);
                      }
                      return {
                        ...current,
                        cloudInit: enabled,
                        cloudInitUserData: enabled && !current.cloudInitUserData.trim()
                          ? defaultCloudInitUserData()
                          : current.cloudInitUserData,
                        cloudInitNetworkConfig,
                      };
                    })}
                    disabled={!canCreate}
                  />
                  <span>
                    <span className="block font-medium">{i18nT("common.m-a0c44ed6")}</span>
                    <span className="mt-0.5 block text-xs text-muted-foreground">{i18nT("vms.m-1633549b")}</span>
                  </span>
                </label>
                {form.cloudInit ? (
                  <CloudInitEditor
                    prefix="vm-cloud-init"
                    value={form.cloudInitUserData}
                    onChange={(value) => update("cloudInitUserData", value)}
                    networkConfig={form.cloudInitNetworkConfig}
                    onNetworkConfigChange={(value) => update("cloudInitNetworkConfig", value)}
                    network={selectedNetwork}
                    vendorData={form.cloudInitVendorData}
                    onVendorDataChange={(value) => update("cloudInitVendorData", value)}
                    disabled={!canCreate}
                  />
                ) : null}
                {form.cloudInit ? <p className="text-xs text-muted-foreground">{i18nT("vms.m-4f9f5e50")} <span className="font-medium text-foreground">{diskPool || "-"}</span>{i18nT("vms.m-e4ccfd52")}</p> : null}
                <label className="flex items-start gap-3 rounded-lg border p-3 text-sm">
                  <input
                    aria-label={i18nT("common.m-c557cff8")}
                    type="checkbox"
                    className="mt-0.5 h-4 w-4"
                    checked={form.guestAgent}
                    onChange={(event) => update("guestAgent", event.target.checked)}
                    disabled={!canCreate}
                  />
                  <span>
                    <span className="block font-medium">{i18nT("common.m-c557cff8")}</span>
                    <span className="mt-0.5 block text-xs text-muted-foreground">{i18nT("vms.m-37a1d233")}</span>
                  </span>
                </label>
                {form.guestAgent ? (
                  <details className="rounded-lg border bg-muted/20 p-3 text-xs">
                    <summary className="cursor-pointer font-medium">{i18nT("vms.m-6bde1e00")}</summary>
                    <div className="mt-3 space-y-2">
                      <select aria-label={i18nT("vms.m-8633e510")} value={guestAgentDistro} onChange={(event) => setGuestAgentDistro(event.target.value as typeof guestAgentDistro)} className="h-8 rounded-md border border-input bg-card px-2 text-xs">
                        <option value="debian">Debian / Ubuntu</option>
                        <option value="rhel">RHEL / Fedora / Rocky</option>
                        <option value="suse">openSUSE / SLES</option>
                      </select>
                      <pre className="overflow-auto rounded-md bg-background p-2 font-mono text-[11px]">{`packages:\n  - qemu-guest-agent\nruncmd:\n  - systemctl enable --now qemu-guest-agent`}</pre>
                      <p className="text-muted-foreground">{i18nT("vms.m-23cb4e6a")}</p>
                    </div>
                  </details>
                ) : null}
              </div>
            </CardContent>
          </Card>

          <Card className="mb-4" data-testid="vm-placement-card">
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2 text-base"><Server className="h-4 w-4 text-primary" />{i18nT("vms.m-02522880")}</CardTitle>
              <CardDescription>{i18nT("vms.m-57246fd2")}</CardDescription>
            </CardHeader>
            <CardContent>
              <VMPlacementFields form={placementForm} onChange={setPlacementForm} vcpus={Math.max(1, Number(form.vcpus) || 1)} memoryMiB={Math.max(1, Number(form.memoryMiB) || 1)} disabled={!canCreate} prefix="vm-create-placement" />
            </CardContent>
          </Card>

          <Card className="mb-4" data-testid="vm-hardware-quota-card">
            <CardHeader className="pb-3">
              <CardTitle>{i18nT("vms.m-9bf2dd5c")}</CardTitle>
              <CardDescription>{i18nT("vms.m-ef2d70df")}</CardDescription>
            </CardHeader>
            <CardContent className="space-y-5">
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {[
                  { key: "cpuShares", label: "CPU shares", testId: "vm-create-quota-shares" },
                  { key: "cpuQuota", label: i18nT("vms.m-271d01be"), testId: "vm-create-quota-quota" },
                  { key: "cpuPeriod", label: i18nT("vms.m-2d29ae80"), testId: "vm-create-quota-period" },
                  { key: "memoryHardLimitMiB", label: i18nT("vms.m-b5ef390a"), testId: "vm-create-quota-memory-hard" },
                  { key: "memorySoftLimitMiB", label: i18nT("vms.m-49258a00"), testId: "vm-create-quota-memory-soft" },
                ].map((field) => (
                  <div key={field.key} className="space-y-2"><Label htmlFor={field.testId}>{field.label}</Label><Input id={field.testId} data-testid={field.testId} type="number" min={0} step={1} value={quotaForm[field.key as keyof QuotaFormState]} placeholder={i18nT("common.m-c8d09cf9")} onChange={(event) => setQuotaForm((current) => ({ ...current, [field.key]: event.target.value }))} disabled={!canCreate} /></div>
                ))}
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="flex items-start gap-3 rounded-lg border p-3 text-sm">
                  <input aria-label={i18nT("vms.m-b31f78a0")} type="checkbox" className="mt-0.5 h-4 w-4" checked={hardwareForm.rng} onChange={(event) => setHardwareForm((current) => ({ ...current, rng: event.target.checked }))} disabled={!canCreate} />
                  <span><span className="block font-medium">RNG</span><span className="mt-0.5 block text-xs text-muted-foreground">{i18nT("vms.m-f2ca19be")}</span></span>
                </label>
                <label className="flex items-start gap-3 rounded-lg border p-3 text-sm">
                  <input aria-label={i18nT("vms.m-1a8bf91a")} type="checkbox" className="mt-0.5 h-4 w-4" checked={hardwareForm.watchdogEnabled} onChange={(event) => setHardwareForm((current) => ({ ...current, watchdogEnabled: event.target.checked }))} disabled={!canCreate} />
                  <span><span className="block font-medium">Watchdog</span><span className="mt-0.5 block text-xs text-muted-foreground">{i18nT("vms.m-0f9aa81c")}</span></span>
                </label>
              </div>
              {hardwareForm.watchdogEnabled ? <div className="grid gap-3 sm:grid-cols-2"><div className="space-y-2"><Label htmlFor="vm-create-watchdog-model">{i18nT("vms.m-f90dfc5c")}</Label><select id="vm-create-watchdog-model" data-testid="vm-create-watchdog-model" value={hardwareForm.watchdogModel} onChange={(event) => setHardwareForm((current) => ({ ...current, watchdogModel: event.target.value as HardwareFormState["watchdogModel"] }))} disabled={!canCreate} className="h-9 w-full rounded-md border border-input bg-card px-3 text-sm"><option value="i6300esb">i6300esb (PCI)</option><option value="ib700">ib700 (ISA)</option></select></div><div className="space-y-2"><Label htmlFor="vm-create-watchdog-action">{i18nT("vms.m-bf889adc")}</Label><select id="vm-create-watchdog-action" data-testid="vm-create-watchdog-action" value={hardwareForm.watchdogAction} onChange={(event) => setHardwareForm((current) => ({ ...current, watchdogAction: event.target.value as HardwareFormState["watchdogAction"] }))} disabled={!canCreate} className="h-9 w-full rounded-md border border-input bg-card px-3 text-sm"><option value="reset">reset</option><option value="shutdown">shutdown</option><option value="poweroff">poweroff</option><option value="pause">pause</option><option value="dump">dump</option></select></div></div> : null}
              <p className="text-xs text-muted-foreground">{i18nT("vms.m-b62667c7")}{quotaHasValues(quotaForm) ? quotaSummary(validateVMQuota(quotaForm, Number(form.memoryMiB)).input) : i18nT("vms.m-55a04b58")} {i18nT("vms.m-4cb2cbf1", { p0: (hardwareSummary(buildVMHardware(hardwareForm))) })}</p>
            </CardContent>
          </Card>

          <div className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>{i18nT("common.m-26190d25")}</CardTitle>
                <CardDescription>{i18nT("vms.m-b78aeda7")}</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <label className="flex items-start gap-3 rounded-lg border p-3 text-sm">
                  <input type="checkbox" className="mt-0.5 h-4 w-4" checked={form.autostart} onChange={(event) => update("autostart", event.target.checked)} disabled={!canCreate} />
                  <span><span className="block font-medium">{i18nT("common.m-8cbccd92")}</span><span className="mt-0.5 block text-xs text-muted-foreground">{i18nT("vms.m-bb22f1d7")}</span></span>
                </label>
                <label className="flex items-start gap-3 rounded-lg border p-3 text-sm">
                  <input type="checkbox" className="mt-0.5 h-4 w-4" checked={form.start} onChange={(event) => update("start", event.target.checked)} disabled={!canCreate} />
                  <span><span className="block font-medium">{i18nT("common.m-b4e0677a")}</span><span className="mt-0.5 block text-xs text-muted-foreground">{i18nT("vms.m-96983109")}</span></span>
                </label>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>{i18nT("vms.m-608218c8")}</CardTitle>
                <CardDescription>{i18nT("vms.m-40f16444")}</CardDescription>
              </CardHeader>
              <CardContent className="space-y-3 text-sm">
                <div className="flex items-center justify-between"><span className="text-muted-foreground">{i18nT("common.m-1be7ae4f")}</span><span className="max-w-48 truncate font-medium">{form.name || "-"}</span></div>
                <div className="flex items-center justify-between"><span className="text-muted-foreground">{i18nT("vms.m-d853a099")}</span><span className="font-medium">{form.vcpus || "0"} vCPU · {form.memoryMiB || "0"} MiB</span></div>
                <div className="flex items-center justify-between"><span className="text-muted-foreground">{i18nT("vms.m-69e29915")}</span><span className="max-w-52 truncate font-medium">{sourceMode === "image" ? (selectedImage?.name || i18nT("vms.m-45bfdf70")) : (form.diskPath || i18nT("vms.m-af23df5a"))}</span></div>
                <div className="flex items-center justify-between"><span className="text-muted-foreground">{i18nT("common.m-77cbfc01")}</span><span className="font-medium">{form.firmware === "uefi" ? "UEFI" : "BIOS"}{form.secureBoot ? " · Secure Boot" : ""}</span></div>
                <div className="flex items-center justify-between"><span className="text-muted-foreground">vTPM</span><span className="font-medium">{form.tpm ? i18nT("vms.m-20efe508") : i18nT("common.m-8bb38ef0")}</span></div>
                <div className="flex items-center justify-between"><span className="text-muted-foreground">RNG / Watchdog</span><span className="max-w-52 text-right font-medium">{hardwareSummary(buildVMHardware(hardwareForm))}</span></div>
                <div className="flex items-center justify-between gap-3"><span className="text-muted-foreground">{i18nT("vms.m-035e84c1")}</span><span className="max-w-52 text-right font-medium">{quotaHasValues(quotaForm) ? quotaSummary(validateVMQuota(quotaForm, Number(form.memoryMiB)).input) : i18nT("vms.m-55a04b58")}</span></div>
                <div className="flex items-center justify-between"><span className="text-muted-foreground">Cloud-init</span><span className="font-medium">{form.cloudInit ? i18nT("common.m-25d28431") : i18nT("common.m-8bb38ef0")}</span></div>
                <div className="flex items-center justify-between"><span className="text-muted-foreground">Guest Agent</span><span className="font-medium">{form.guestAgent ? i18nT("vms.m-0dafa484") : i18nT("common.m-8bb38ef0")}</span></div>
                <div className="flex items-center justify-between gap-3"><span className="text-muted-foreground">{i18nT("vms.m-382c290e")}</span><span className="max-w-56 text-right font-medium">{placementHasValues(placementForm) ? placementSummary(placementForm) || i18nT("vms.m-dc7cd22f") : i18nT("vms.m-f7304eac")}</span></div>
                <div className="flex items-center justify-between"><span className="text-muted-foreground">{i18nT("common.m-0cbda6b5")}</span><Badge variant="outline">{form.network || "-"}</Badge></div>
                <div className="flex items-center justify-between"><span className="text-muted-foreground">{i18nT("common.m-ebd26da4")}</span><span className="font-medium">{form.start ? i18nT("vms.m-fee6857b") : i18nT("vms.m-bb8e4dbf")}</span></div>
              </CardContent>
            </Card>

            {error ? <p className="rounded-md border border-destructive/30 bg-destructive/5 px-3 py-2 text-xs text-destructive" role="alert">{error}</p> : null}
            <Button type="submit" className="w-full" disabled={!canCreate || mutation.isPending}>
              {i18nTN("vms.m-7fed1d12", { p0: (mutation.isPending ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />) })} </Button>
            <p className="flex items-center gap-1.5 text-xs text-muted-foreground"><Server className="h-3.5 w-3.5" />{i18nT("vms.m-1bf1c011")}</p>
          </div>
        </div>
      </form>
    </>
  );
}
