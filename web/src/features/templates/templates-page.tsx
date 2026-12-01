import { useState, type FormEvent } from "react";
import { Link } from "@tanstack/react-router";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, LayoutTemplate, LoaderCircle, Pencil, Plus, Rocket, Trash2 } from "lucide-react";
import { ApiError, api } from "@/api/client";
import type { VMTemplate, VMTemplateInput } from "@/api/types";
import { ErrorState, LoadingState } from "@/components/feedback/states";
import { PageHeader } from "@/components/layout/page-header";
import { AlertDialog, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useSessionQuery } from "@/features/auth/use-session";
import { CloudInitEditor } from "@/features/cloud-init/cloud-init-editor";
import { cloudInitBundleValidationError, defaultCloudInitUserData } from "@/features/cloud-init/cloud-init-model";
import { useImagesQuery } from "@/features/images/use-images-query";
import { initialTemplateForm, formToTemplateInput, templateToForm, type TemplateFormState } from "@/features/templates/template-form";
import { templatesQueryKey, useTemplatesQuery } from "@/features/templates/use-templates-query";

import { currentLocale, i18nT, i18nTN } from "@/i18n";
const timeFormatter = new Intl.DateTimeFormat(currentLocale(), {
  year: "numeric", month: "2-digit", day: "2-digit",
  hour: "2-digit", minute: "2-digit", hour12: false,
});

function formatTime(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : timeFormatter.format(date);
}

function actionError(cause: unknown, fallback: string) {
  return cause instanceof ApiError ? cause.message : fallback;
}

export function TemplatesPage() {
  const session = useSessionQuery();
  const queryClient = useQueryClient();
  const query = useTemplatesQuery();
  const imagesQuery = useImagesQuery();
  const [formOpen, setFormOpen] = useState(false);
  const [editingID, setEditingID] = useState<number | null>(null);
  const [form, setForm] = useState<TemplateFormState>(initialTemplateForm);
  const [formError, setFormError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");
  const [actionErrorText, setActionErrorText] = useState("");
  const [deleteTarget, setDeleteTarget] = useState<VMTemplate | null>(null);
  const [deleteName, setDeleteName] = useState("");
  const [deleteError, setDeleteError] = useState("");

  const readOnly = Boolean(session.data?.readOnly);
  const viewer = session.data?.user.role === "viewer";
  const canManage = Boolean(session.data) && !readOnly && !viewer;
  const disabledReason = readOnly ? i18nT("common.m-c3efee76") : viewer ? i18nT("templates.m-6e8ac4ad") : "";
  const templates = query.data?.items ?? [];
  const images = imagesQuery.data?.items ?? [];

  const createMutation = useMutation({
    mutationFn: (input: VMTemplateInput) => api.createTemplate(input),
    onSuccess: (template) => {
      setSuccessMessage(i18nT("templates.m-7fe967f8", { p0: (template.name) }));
      setFormError("");
      setActionErrorText("");
      closeForm();
      void queryClient.invalidateQueries({ queryKey: templatesQueryKey });
    },
    onError: (cause) => setFormError(actionError(cause, i18nT("templates.m-b83ab4d8"))),
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, input }: { id: number; input: VMTemplateInput }) => api.updateTemplate(id, input),
    onSuccess: (template) => {
      setSuccessMessage(i18nT("templates.m-d32da3e7", { p0: (template.name) }));
      setFormError("");
      setActionErrorText("");
      closeForm();
      void queryClient.invalidateQueries({ queryKey: templatesQueryKey });
    },
    onError: (cause) => setFormError(actionError(cause, i18nT("templates.m-33243de0"))),
  });

  const deleteMutation = useMutation({
    mutationFn: (template: VMTemplate) => api.deleteTemplate(template.id),
    onSuccess: (_, template) => {
      setSuccessMessage(i18nT("templates.m-eff1e168", { p0: (template.name) }));
      setDeleteTarget(null);
      setDeleteName("");
      setDeleteError("");
      setActionErrorText("");
      void queryClient.invalidateQueries({ queryKey: templatesQueryKey });
    },
    onError: (cause) => setDeleteError(actionError(cause, i18nT("templates.m-608e5f72"))),
  });

  function updateField<K extends keyof TemplateFormState>(key: K, value: TemplateFormState[K]) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  function closeForm() {
    setFormOpen(false);
    setEditingID(null);
    setForm(initialTemplateForm);
    setFormError("");
  }

  function openCreate() {
    setFormOpen(true);
    setEditingID(null);
    setForm(initialTemplateForm);
    setFormError("");
    setSuccessMessage("");
  }

  function openEdit(template: VMTemplate) {
    setFormOpen(true);
    setEditingID(template.id);
    setForm(templateToForm(template));
    setFormError("");
    setSuccessMessage("");
  }

  function submitForm(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canManage) return;
    setFormError("");
    setSuccessMessage("");
    const cloudInitError = form.cloudInit ? cloudInitBundleValidationError(form.cloudInitUserData, form.cloudInitNetworkConfig, form.cloudInitVendorData) : "";
    if (cloudInitError) {
      setFormError(cloudInitError);
      return;
    }
    const input = formToTemplateInput(form);
    if (editingID) updateMutation.mutate({ id: editingID, input });
    else createMutation.mutate(input);
  }

  function confirmDelete() {
    if (!deleteTarget || deleteName !== deleteTarget.name) return;
    deleteMutation.mutate(deleteTarget);
  }

  if (!session.data) return <LoadingState label={i18nT("common.m-29b47d24")} />;

  return (
    <>
      <PageHeader
        title={i18nT("common.m-c0092fd8")}
        breadcrumb={i18nT("templates.m-45199d0b")}
        description={i18nT("templates.m-61aa66a3")}
        actions={(
          <Button data-testid="template-create-toggle" onClick={openCreate} disabled={!canManage} title={canManage ? undefined : disabledReason}>
            <Plus className="h-4 w-4" />{i18nT("templates.m-a38a511b")} </Button>
        )}
      />

      <div className="mb-4 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
        <Badge variant="outline"><LayoutTemplate className="h-3 w-3" />{i18nT("common.m-3b6ef811")} <span data-testid="template-total">{templates.length}</span> {i18nT("templates.m-8cf9d07d")}</Badge>
        {readOnly || viewer ? <span className="text-warning" data-testid="template-read-only-notice">{i18nT("templates.m-e2db29a7", { p0: (disabledReason) })}</span> : null}
      </div>

      {successMessage ? <p className="mb-4 flex items-center gap-2 rounded-md border border-success/30 bg-success/5 px-3 py-2 text-sm text-success" data-testid="template-success"><CheckCircle2 className="h-4 w-4" />{successMessage}</p> : null}
      {actionErrorText ? <p className="mb-4 rounded-md border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive" role="alert">{actionErrorText}</p> : null}

      {formOpen ? (
        <Card className="mb-4" data-testid="template-form-card">
          <CardHeader>
            <CardTitle>{editingID ? i18nT("templates.m-f5b7afe7") : i18nT("templates.m-a38a511b")}</CardTitle>
            <CardDescription>{i18nT("templates.m-67eb771a")}</CardDescription>
          </CardHeader>
          <CardContent>
            <form className="space-y-4" onSubmit={submitForm} data-testid="template-form">
              <div className="grid gap-4 md:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="template-name">{i18nT("templates.m-bbc511d0")}</Label>
                  <Input id="template-name" value={form.name} onChange={(event) => updateField("name", event.target.value)} placeholder="linux-base" required disabled={!canManage} />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="template-description">{i18nT("common.m-412f54dc")}</Label>
                  <Input id="template-description" value={form.description} onChange={(event) => updateField("description", event.target.value)} placeholder={i18nT("templates.m-4a767961")} disabled={!canManage} />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="template-vcpus">vCPU</Label>
                  <Input id="template-vcpus" type="number" min={1} max={255} value={form.vcpus} onChange={(event) => updateField("vcpus", event.target.value)} required disabled={!canManage} />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="template-memory">{i18nT("common.m-418272f2")}</Label>
                  <Input id="template-memory" type="number" min={128} value={form.memoryMiB} onChange={(event) => updateField("memoryMiB", event.target.value)} required disabled={!canManage} />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="template-disk-format">{i18nT("common.m-f835e83d")}</Label>
                  <select id="template-disk-format" value={form.diskFormat} onChange={(event) => updateField("diskFormat", event.target.value)} disabled={!canManage} className="h-9 w-full rounded-md border border-input bg-card px-3 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50">
                    <option value="qcow2">qcow2</option>
                    <option value="raw">raw</option>
                  </select>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="template-image">{i18nT("templates.m-2e1b4bca")}</Label>
                  <select id="template-image" data-testid="template-image" value={form.imageId} onChange={(event) => updateField("imageId", event.target.value)} disabled={!canManage} className="h-9 w-full rounded-md border border-input bg-card px-3 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50">
                    <option value="">{imagesQuery.isLoading ? i18nT("common.m-6aa2e79f") : i18nT("templates.m-a339968d")}</option>
                    {images.map((image) => <option key={image.id} value={image.id}>{image.name} · {image.format} · {image.pool}</option>)}
                  </select>
                  <p className="text-xs text-muted-foreground">{i18nT("templates.m-cf206d8b")}</p>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="template-network">{i18nT("common.m-e290dbc9")}</Label>
                  <Input id="template-network" value={form.network} onChange={(event) => updateField("network", event.target.value)} placeholder="default" disabled={!canManage} />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="template-firmware">{i18nT("common.m-77cbfc01")}</Label>
                  <select id="template-firmware" value={form.firmware} onChange={(event) => { const firmware = event.target.value as VMTemplate["firmware"]; updateField("firmware", firmware); if (firmware === "bios") updateField("secureBoot", false); }} disabled={!canManage} className="h-9 w-full rounded-md border border-input bg-card px-3 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50">
                    <option value="bios">BIOS</option>
                    <option value="uefi">UEFI</option>
                  </select>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="template-iso-path">{i18nT("templates.m-28674ad3")}</Label>
                  <Input id="template-iso-path" value={form.isoPath} onChange={(event) => updateField("isoPath", event.target.value)} placeholder="/var/lib/libvirt/images/install.iso" disabled={!canManage} />
                </div>
              </div>

              <div className="grid gap-3 border-t pt-4 sm:grid-cols-2">
                <label className="flex items-start gap-3 text-sm">
                  <input aria-label={i18nT("templates.m-61511f30")} type="checkbox" className="mt-0.5 h-4 w-4" checked={form.secureBoot} onChange={(event) => updateField("secureBoot", event.target.checked)} disabled={!canManage || form.firmware !== "uefi"} />
                  <span><span className="block font-medium">{i18nT("common.m-46044afa")}</span><span className="mt-0.5 block text-xs text-muted-foreground">{i18nT("templates.m-ceef337b")}</span></span>
                </label>
                <label className="flex items-start gap-3 text-sm">
                  <input
                    aria-label={i18nT("templates.m-482c4274")}
                    type="checkbox"
                    className="mt-0.5 h-4 w-4"
                    checked={form.cloudInit}
                    onChange={(event) => {
                      const enabled = event.target.checked;
                      updateField("cloudInit", enabled);
                      if (enabled && !form.cloudInitUserData.trim()) updateField("cloudInitUserData", defaultCloudInitUserData());
                    }}
                    disabled={!canManage}
                  />
                  <span><span className="block font-medium">{i18nT("common.m-a0c44ed6")}</span><span className="mt-0.5 block text-xs text-muted-foreground">{i18nT("templates.m-174c4484")}</span></span>
                </label>
                <label className="flex items-start gap-3 text-sm">
                  <input aria-label={i18nT("templates.m-f23f714a")} type="checkbox" className="mt-0.5 h-4 w-4" checked={form.guestAgent} onChange={(event) => updateField("guestAgent", event.target.checked)} disabled={!canManage} />
                  <span><span className="block font-medium">{i18nT("common.m-c557cff8")}</span><span className="mt-0.5 block text-xs text-muted-foreground">{i18nT("templates.m-a720b6ef")}</span></span>
                </label>
                <label className="flex items-start gap-3 text-sm">
                  <input aria-label={i18nT("templates.m-42a67ecd")} type="checkbox" className="mt-0.5 h-4 w-4" checked={form.autostart} onChange={(event) => updateField("autostart", event.target.checked)} disabled={!canManage} />
                  <span><span className="block font-medium">{i18nT("common.m-8cbccd92")}</span><span className="mt-0.5 block text-xs text-muted-foreground">{i18nT("templates.m-eaa0273b")}</span></span>
                </label>
                <label className="flex items-start gap-3 text-sm">
                  <input aria-label={i18nT("templates.m-434a764b")} type="checkbox" className="mt-0.5 h-4 w-4" checked={form.start} onChange={(event) => updateField("start", event.target.checked)} disabled={!canManage} />
                  <span><span className="block font-medium">{i18nT("common.m-b4e0677a")}</span><span className="mt-0.5 block text-xs text-muted-foreground">{i18nT("templates.m-eaa0273b")}</span></span>
                </label>
              </div>

              {form.cloudInit ? (
                <CloudInitEditor
                  key={`template-cloud-init-${editingID ?? "new"}`}
                  prefix="template-cloud-init"
                  value={form.cloudInitUserData}
                  onChange={(value) => updateField("cloudInitUserData", value)}
                  networkConfig={form.cloudInitNetworkConfig}
                  onNetworkConfigChange={(value) => updateField("cloudInitNetworkConfig", value)}
                  vendorData={form.cloudInitVendorData}
                  onVendorDataChange={(value) => updateField("cloudInitVendorData", value)}
                  disabled={!canManage}
                />
              ) : null}

              {formError ? <p className="rounded-md border border-destructive/30 bg-destructive/5 px-3 py-2 text-xs text-destructive" role="alert">{formError}</p> : null}
              <div className="flex flex-wrap gap-2">
                <Button type="submit" data-testid="template-submit" disabled={!canManage || createMutation.isPending || updateMutation.isPending}>
                  {createMutation.isPending || updateMutation.isPending ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
                  {editingID ? i18nT("templates.m-fbfc58b5") : i18nT("templates.m-bce23c2f")}
                </Button>
                <Button type="button" variant="outline" onClick={closeForm}>{i18nT("common.m-4d0b4688")}</Button>
              </div>
            </form>
          </CardContent>
        </Card>
      ) : null}

      <Card>
        <CardHeader>
          <CardTitle>{i18nT("templates.m-4e7feabe")}</CardTitle>
          <CardDescription>{i18nT("templates.m-5224d080")}</CardDescription>
        </CardHeader>
        <CardContent className="p-0">
          {query.isLoading ? <LoadingState label={i18nT("templates.m-04b82e23")} /> : null}
          {query.isError ? <ErrorState message={query.error instanceof Error ? query.error.message : i18nT("templates.m-8d8fe80b")} onRetry={() => void query.refetch()} className="m-4" /> : null}
          {!query.isLoading && !query.isError && templates.length === 0 ? (
            <div className="px-5 py-16 text-center" data-testid="template-empty">
              <LayoutTemplate className="mx-auto h-7 w-7 text-muted-foreground" />
              <p className="mt-3 text-sm font-medium">{i18nT("templates.m-02838a73")}</p>
              <p className="mt-1 text-xs text-muted-foreground">{i18nT("templates.m-8f18b19d")}</p>
            </div>
          ) : null}
          {templates.length ? (
            <div className="overflow-x-auto">
              <Table className="min-w-[1080px]">
                <TableHeader><TableRow><TableHead>{i18nT("common.m-1be7ae4f")}</TableHead><TableHead>{i18nT("templates.m-53af00e1")}</TableHead><TableHead>{i18nT("common.m-77cbfc01")}</TableHead><TableHead>{i18nT("templates.m-ed5bd90b")}</TableHead><TableHead>Cloud-init</TableHead><TableHead>{i18nT("common.m-26190d25")}</TableHead><TableHead>{i18nT("common.m-093dea88")}</TableHead><TableHead>{i18nT("common.m-f3ea6d34")}</TableHead></TableRow></TableHeader>
                <TableBody>
                  {templates.map((template) => (
                    <TableRow key={template.id} data-testid={`template-row-${template.name}`}>
                      <TableCell>
                        <p className="font-medium">{template.name}</p>
                        <p className="max-w-64 truncate text-xs text-muted-foreground">{template.description || i18nT("common.m-2070d97c")}</p>
                      </TableCell>
                      <TableCell className="whitespace-nowrap text-xs">{template.vcpus} vCPU · {template.memoryMiB} MiB</TableCell>
                      <TableCell><Badge variant={template.firmware === "uefi" ? "default" : "outline"}>{template.firmware === "uefi" ? "UEFI" : "BIOS"}{template.secureBoot ? " · Secure Boot" : ""}</Badge></TableCell>
                      <TableCell className="text-xs"><p>{template.network}</p><p className="text-muted-foreground">{template.imageId ? i18nT("templates.m-07ab0df6", { p0: (images.find((image) => image.id === template.imageId)?.name ?? `#${template.imageId}`) }) : template.diskFormat}{template.isoPath ? " · ISO" : ""}</p></TableCell>
                      <TableCell><div className="flex flex-wrap gap-1"><Badge variant={template.cloudInit ? "success" : "secondary"}>Cloud-init {template.cloudInit ? i18nT("templates.m-b4217093") : i18nT("templates.m-a3332f1c")}</Badge><Badge variant={template.guestAgent ? "success" : "secondary"}>QGA {template.guestAgent ? i18nT("templates.m-b4217093") : i18nT("templates.m-a3332f1c")}</Badge></div></TableCell>
                      <TableCell className="whitespace-nowrap text-xs">{template.autostart ? i18nT("common.m-f71ecb0a") : i18nT("templates.m-ecbb2f17")}{template.start ? i18nT("templates.m-35fa428f") : ""}</TableCell>
                      <TableCell className="whitespace-nowrap text-xs text-muted-foreground">{formatTime(template.updatedAt)}</TableCell>
                      <TableCell>
                        <div className="flex items-center gap-1">
                          <Button asChild variant="ghost" size="icon-sm" title={i18nT("templates.m-e6433f93")}>
                            <Link to="/vms/new" search={{ template: template.id }} data-testid={`template-use-${template.name}`} aria-label={i18nT("templates.m-c0732501", { p0: (template.name) })}><Rocket className="h-4 w-4" /></Link>
                          </Button>
                          <Button type="button" variant="ghost" size="icon-sm" data-testid={`template-edit-${template.name}`} aria-label={i18nT("templates.m-049581d8", { p0: (template.name) })} title={canManage ? i18nT("templates.m-f5b7afe7") : disabledReason} disabled={!canManage} onClick={() => openEdit(template)}><Pencil className="h-4 w-4" /></Button>
                          <Button type="button" variant="ghost" size="icon-sm" data-testid={`template-delete-${template.name}`} aria-label={i18nT("templates.m-548a4a37", { p0: (template.name) })} title={canManage ? i18nT("templates.m-b31745bd") : disabledReason} disabled={!canManage} onClick={() => { setDeleteTarget(template); setDeleteName(""); setDeleteError(""); setActionErrorText(""); }}><Trash2 className="h-4 w-4" /></Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          ) : null}
        </CardContent>
      </Card>

      <AlertDialog open={Boolean(deleteTarget)} onOpenChange={(open) => { if (!open) { setDeleteTarget(null); setDeleteName(""); setDeleteError(""); } }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{i18nT("templates.m-1e1fd5cd")}</AlertDialogTitle>
            <AlertDialogDescription>{i18nT("templates.m-db7f7411")}</AlertDialogDescription>
          </AlertDialogHeader>
          <div className="space-y-2">
            <Label htmlFor="template-delete-confirm">{i18nT("templates.m-356cbc01")}</Label>
            <Input id="template-delete-confirm" value={deleteName} onChange={(event) => setDeleteName(event.target.value)} placeholder={deleteTarget?.name} />
            {deleteError ? <p className="text-xs text-destructive" role="alert">{deleteError}</p> : null}
          </div>
          <AlertDialogFooter>
            <AlertDialogCancel>{i18nT("common.m-4d0b4688")}</AlertDialogCancel>
            <Button variant="destructive" data-testid="confirm-delete-template" disabled={!deleteTarget || deleteName !== deleteTarget.name || deleteMutation.isPending} onClick={confirmDelete}>
              {i18nTN("templates.m-14a686b3", { p0: (deleteMutation.isPending ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />) })} </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
