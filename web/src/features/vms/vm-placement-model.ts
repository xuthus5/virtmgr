import type { VMPlacement, VMPlacementInput } from "@/api/types";

import { i18nT } from "@/i18n";
export type NUMACellForm = { id: string; cpuset: string; memoryMiB: string };
export type VCPUPinForm = { vcpu: string; cpuset: string };

export type PlacementFormState = {
  hugePageSize: string;
  emulatorPin: string;
  numaCells: NUMACellForm[];
  vcpuPins: VCPUPinForm[];
};

export const emptyPlacementForm: PlacementFormState = {
  hugePageSize: "",
  emulatorPin: "",
  numaCells: [],
  vcpuPins: [],
};

export function placementFormFrom(placement?: VMPlacement): PlacementFormState {
  if (!placement) return { ...emptyPlacementForm, numaCells: [], vcpuPins: [] };
  return {
    hugePageSize: placement.hugePageSize ?? "",
    emulatorPin: placement.emulatorPin ?? "",
    numaCells: placement.numaCells.map((cell) => ({ id: String(cell.id), cpuset: cell.cpuset, memoryMiB: String(cell.memoryMiB) })),
    vcpuPins: placement.vcpuPins.map((pin) => ({ vcpu: String(pin.vcpu), cpuset: pin.cpuset })),
  };
}

export function placementHasValues(form: PlacementFormState) {
  return Boolean(form.hugePageSize.trim() || form.emulatorPin.trim() || form.numaCells.length || form.vcpuPins.length);
}

export function parseCPUSet(value: string): number[] | null {
  const trimmed = value.trim();
  if (!trimmed) return null;
  const cpus = new Set<number>();
  let processed = 0;
  for (const part of trimmed.split(",")) {
    const piece = part.trim();
    const match = /^(\d+)(?:-(\d+))?$/.exec(piece);
    if (!match) return null;
    const start = Number(match[1]);
    const end = match[2] === undefined ? start : Number(match[2]);
    if (!Number.isSafeInteger(start) || !Number.isSafeInteger(end) || end < start) return null;
    if (end - start + 1 > 65_536 || processed + (end - start + 1) > 65_536) return null;
    for (let cpu = start; cpu <= end; cpu += 1) cpus.add(cpu);
    processed += end - start + 1;
  }
  return [...cpus].sort((left, right) => left - right);
}

export function hugePageBytes(value: string): number | null {
  const match = /^(\d+)(KiB|MiB|GiB)$/.exec(value.trim());
  if (!match) return null;
  const size = Number(match[1]);
  if (!Number.isSafeInteger(size) || size <= 0) return null;
  const multiplier = match[2] === "KiB" ? 1024 : match[2] === "MiB" ? 1024 ** 2 : 1024 ** 3;
  return size * multiplier;
}

export function buildPlacement(form: PlacementFormState, vcpus: number, memoryMiB: number): { input?: VMPlacementInput; error?: string } {
  try {
    return buildPlacementUnchecked(form, vcpus, memoryMiB);
  } catch (cause) {
    return { error: cause instanceof Error ? cause.message : i18nT("vms.m-babae64f") };
  }
}

function buildPlacementUnchecked(form: PlacementFormState, vcpus: number, memoryMiB: number): { input?: VMPlacementInput; error?: string } {
  const hugePageSize = form.hugePageSize.trim();
  if (hugePageSize) {
    const bytes = hugePageBytes(hugePageSize);
    if (bytes === null) return { error: i18nT("vms.m-faae7d6b") };
    if ((memoryMiB * 1024 * 1024) % bytes !== 0) return { error: i18nT("vms.m-43d24f33") };
  }
  const emulatorPin = form.emulatorPin.trim();
  if (emulatorPin && !parseCPUSet(emulatorPin)) return { error: i18nT("vms.m-9f36466f") };

  const pinRows = form.vcpuPins.filter((pin) => pin.vcpu.trim() || pin.cpuset.trim());
  const seenVCPU = new Set<number>();
  const vcpuPins = pinRows.map((pin) => {
    if (!/^\d+$/.test(pin.vcpu.trim())) throw new Error(i18nT("vms.m-8d3d42e9"));
    const vcpu = Number(pin.vcpu.trim());
    if (!Number.isSafeInteger(vcpu) || vcpu < 0 || vcpu >= vcpus) throw new Error(i18nT("vms.m-031a400c", { p0: (Math.max(0, vcpus - 1)) }));
    if (seenVCPU.has(vcpu)) throw new Error(i18nT("vms.m-69f24fed"));
    seenVCPU.add(vcpu);
    if (!parseCPUSet(pin.cpuset)) throw new Error(i18nT("vms.m-fb8b1c0c", { p0: (vcpu) }));
    return { vcpu, cpuset: pin.cpuset.trim() };
  });

  const cellRows = form.numaCells.filter((cell) => cell.id.trim() || cell.cpuset.trim() || cell.memoryMiB.trim());
  const seenCell = new Set<number>();
  const seenCPU = new Set<number>();
  let assignedCPUCount = 0;
  let assignedMemory = 0;
  const numaCells = cellRows.map((cell) => {
    if (!/^\d+$/.test(cell.id.trim()) || !/^\d+$/.test(cell.memoryMiB.trim())) throw new Error(i18nT("vms.m-51eca421"));
    const id = Number(cell.id.trim());
    const cellMemory = Number(cell.memoryMiB.trim());
    if (seenCell.has(id)) throw new Error(i18nT("vms.m-1d37ec93"));
    if (cellMemory < 1) throw new Error(i18nT("vms.m-6c1a37ef"));
    seenCell.add(id);
    const cpus = parseCPUSet(cell.cpuset);
    if (!cpus) throw new Error(i18nT("vms.m-f32383fa", { p0: (id) }));
    for (const cpu of cpus) {
      if (seenCPU.has(cpu)) throw new Error(i18nT("vms.m-23d9a1c3"));
      seenCPU.add(cpu);
    }
    assignedCPUCount += cpus.length;
    assignedMemory += cellMemory;
    return { id, cpuset: cell.cpuset.trim(), memoryMiB: cellMemory };
  });
  if (numaCells.length && assignedCPUCount !== vcpus) return { error: i18nT("vms.m-71881ad3", { p0: (vcpus) }) };
  if (numaCells.length && assignedMemory !== memoryMiB) return { error: i18nT("vms.m-1893ee7d", { p0: (memoryMiB) }) };
  return { input: { hugePageSize, emulatorPin, numaCells, vcpuPins } };
}

export function placementSummary(form: PlacementFormState) {
  const parts: string[] = [];
  if (form.hugePageSize.trim()) parts.push(`HugePages ${form.hugePageSize.trim()}`);
  if (form.numaCells.length) parts.push(i18nT("vms.m-44f0acfd", { p0: (form.numaCells.length) }));
  if (form.vcpuPins.length) parts.push(i18nT("vms.m-7d8c8e1c", { p0: (form.vcpuPins.length) }));
  if (form.emulatorPin.trim()) parts.push(i18nT("vms.m-ea48377f", { p0: (form.emulatorPin.trim()) }));
  return parts.join(" · ");
}
