import { Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { PlacementFormState } from "@/features/vms/vm-placement-model";

import { i18nT } from "@/i18n";
export function VMPlacementFields({ form, onChange, vcpus, memoryMiB, disabled, prefix }: {
  form: PlacementFormState;
  onChange: (form: PlacementFormState) => void;
  vcpus: number;
  memoryMiB: number;
  disabled: boolean;
  prefix: string;
}) {
  return <div className="space-y-4">
    <div className="grid gap-3 sm:grid-cols-2">
      <div className="space-y-1.5">
        <Label htmlFor={`${prefix}-hugepages`}>{i18nT("vms.m-93df8483")}</Label>
        <Input id={`${prefix}-hugepages`} data-testid={`${prefix}-hugepages`} list={`${prefix}-hugepage-options`} value={form.hugePageSize} onChange={(event) => onChange({ ...form, hugePageSize: event.target.value })} placeholder={i18nT("vms.m-942699e8")} disabled={disabled} />
        <datalist id={`${prefix}-hugepage-options`}><option value="2MiB" /><option value="1GiB" /></datalist>
        <p className="text-[11px] text-muted-foreground">{i18nT("vms.m-5b53a8de", { p0: (memoryMiB) })}</p>
      </div>
      <div className="space-y-1.5">
        <Label htmlFor={`${prefix}-emulator-pin`}>{i18nT("vms.m-b7d0f22d")}</Label>
        <Input id={`${prefix}-emulator-pin`} data-testid={`${prefix}-emulator-pin`} value={form.emulatorPin} onChange={(event) => onChange({ ...form, emulatorPin: event.target.value })} placeholder={i18nT("vms.m-1b2fff7e")} disabled={disabled} className="font-mono" />
        <p className="text-[11px] text-muted-foreground">{i18nT("vms.m-caa35a2e")}</p>
      </div>
    </div>

    <section className="space-y-2 rounded-md border bg-muted/10 p-3">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div><p className="text-sm font-medium">{i18nT("vms.m-3f319fd8")}</p><p className="mt-0.5 text-[11px] text-muted-foreground">{i18nT("vms.m-4fe7b745", { p0: (vcpus), p1: (memoryMiB) })}</p></div>
        <Button type="button" variant="outline" size="sm" disabled={disabled} onClick={() => onChange({ ...form, numaCells: [...form.numaCells, { id: String(form.numaCells.length), cpuset: "", memoryMiB: "" }] })}><Plus className="h-3.5 w-3.5" />{i18nT("vms.m-ea1f1f67")}</Button>
      </div>
      {form.numaCells.length ? <div className="space-y-2">{form.numaCells.map((cell, index) => <div key={`${prefix}-numa-${index}`} className="grid gap-2 rounded border bg-card p-2 sm:grid-cols-[5rem_1fr_8rem_auto]">
        <div className="space-y-1"><Label htmlFor={`${prefix}-numa-id-${index}`} className="text-[11px]">Cell ID</Label><Input id={`${prefix}-numa-id-${index}`} data-testid={`${prefix}-numa-id-${index}`} type="number" min={0} value={cell.id} onChange={(event) => onChange({ ...form, numaCells: form.numaCells.map((item, itemIndex) => itemIndex === index ? { ...item, id: event.target.value } : item) })} disabled={disabled} /></div>
        <div className="space-y-1"><Label htmlFor={`${prefix}-numa-cpus-${index}`} className="text-[11px]">{i18nT("vms.m-c8ad2f91")}</Label><Input id={`${prefix}-numa-cpus-${index}`} data-testid={`${prefix}-numa-cpus-${index}`} value={cell.cpuset} onChange={(event) => onChange({ ...form, numaCells: form.numaCells.map((item, itemIndex) => itemIndex === index ? { ...item, cpuset: event.target.value } : item) })} placeholder="0-1" disabled={disabled} className="font-mono" /></div>
        <div className="space-y-1"><Label htmlFor={`${prefix}-numa-memory-${index}`} className="text-[11px]">{i18nT("common.m-418272f2")}</Label><Input id={`${prefix}-numa-memory-${index}`} data-testid={`${prefix}-numa-memory-${index}`} type="number" min={1} value={cell.memoryMiB} onChange={(event) => onChange({ ...form, numaCells: form.numaCells.map((item, itemIndex) => itemIndex === index ? { ...item, memoryMiB: event.target.value } : item) })} disabled={disabled} /></div>
        <div className="flex items-end"><Button type="button" variant="ghost" size="icon-sm" aria-label={i18nT("vms.m-ab9321cf")} disabled={disabled} onClick={() => onChange({ ...form, numaCells: form.numaCells.filter((_, itemIndex) => itemIndex !== index) })}><Trash2 className="h-3.5 w-3.5" /></Button></div>
      </div>)}</div> : <p className="text-[11px] text-muted-foreground">{i18nT("vms.m-10668435")}</p>}
    </section>

    <section className="space-y-2 rounded-md border bg-muted/10 p-3">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div><p className="text-sm font-medium">{i18nT("vms.m-85de9fb5")}</p><p className="mt-0.5 text-[11px] text-muted-foreground">{i18nT("vms.m-d846c341")}</p></div>
        <Button type="button" variant="outline" size="sm" disabled={disabled} onClick={() => onChange({ ...form, vcpuPins: [...form.vcpuPins, { vcpu: String(form.vcpuPins.length), cpuset: "" }] })}><Plus className="h-3.5 w-3.5" />{i18nT("vms.m-9b4a4c7b")}</Button>
      </div>
      {form.vcpuPins.length ? <div className="space-y-2">{form.vcpuPins.map((pin, index) => <div key={`${prefix}-pin-${index}`} className="grid gap-2 rounded border bg-card p-2 sm:grid-cols-[6rem_1fr_auto]">
        <div className="space-y-1"><Label htmlFor={`${prefix}-pin-vcpu-${index}`} className="text-[11px]">{i18nT("vms.m-ac5ec9af")}</Label><Input id={`${prefix}-pin-vcpu-${index}`} data-testid={`${prefix}-pin-vcpu-${index}`} type="number" min={0} max={Math.max(0, vcpus - 1)} value={pin.vcpu} onChange={(event) => onChange({ ...form, vcpuPins: form.vcpuPins.map((item, itemIndex) => itemIndex === index ? { ...item, vcpu: event.target.value } : item) })} disabled={disabled} /></div>
        <div className="space-y-1"><Label htmlFor={`${prefix}-pin-cpus-${index}`} className="text-[11px]">{i18nT("vms.m-f6329c89")}</Label><Input id={`${prefix}-pin-cpus-${index}`} data-testid={`${prefix}-pin-cpus-${index}`} value={pin.cpuset} onChange={(event) => onChange({ ...form, vcpuPins: form.vcpuPins.map((item, itemIndex) => itemIndex === index ? { ...item, cpuset: event.target.value } : item) })} placeholder="0" disabled={disabled} className="font-mono" /></div>
        <div className="flex items-end"><Button type="button" variant="ghost" size="icon-sm" aria-label={i18nT("vms.m-a3cbab4b")} disabled={disabled} onClick={() => onChange({ ...form, vcpuPins: form.vcpuPins.filter((_, itemIndex) => itemIndex !== index) })}><Trash2 className="h-3.5 w-3.5" /></Button></div>
      </div>)}</div> : <p className="text-[11px] text-muted-foreground">{i18nT("vms.m-317b3f10")}</p>}
    </section>
  </div>;
}
