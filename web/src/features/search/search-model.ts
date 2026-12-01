import type { Role, StoragePool, StoragePoolState, StorageVolume, Task, TaskStatus, VM, VMImage, VMState, VMTemplate, VirtualNetwork } from "@/api/types";
import { formatBytes } from "@/lib/utils";

import { i18nT } from "@/i18n";
export type StaticSearchPath = "/" | "/vms" | "/templates" | "/storage" | "/networks" | "/host" | "/tasks" | "/events" | "/audit" | "/users" | "/settings" | "/about";

type SearchItemBase = {
  id: string;
  group: string;
  title: string;
  description: string;
  testId: string;
};

export type GlobalSearchItem =
  | (SearchItemBase & { kind: "vm"; uuid: string })
  | (SearchItemBase & { kind: "network"; path: "/networks" })
  | (SearchItemBase & { kind: "storage"; path: "/storage" })
  | (SearchItemBase & { kind: "volume"; path: "/storage"; pool: string })
  | (SearchItemBase & { kind: "image"; path: "/images" })
  | (SearchItemBase & { kind: "template"; path: "/templates" })
  | (SearchItemBase & { kind: "task"; path: "/tasks" })
  | (SearchItemBase & { kind: "page"; path: StaticSearchPath });

export type SearchSources = {
  vms?: VM[];
  networks?: VirtualNetwork[];
  storagePools?: StoragePool[];
  storageVolumes?: Array<StorageVolume & { pool: string }>;
  images?: VMImage[];
  templates?: VMTemplate[];
  tasks?: Task[];
};

type SearchPage = {
  label: string;
  path: StaticSearchPath;
  description: string;
  keywords: string[];
  adminOnly?: boolean;
};

const pages: SearchPage[] = [
  { label: i18nT("common.m-c122e175"), path: "/", description: i18nT("search.m-c245a4cd"), keywords: ["overview", "dashboard", i18nT("search.m-ff93ad0e"), i18nT("common.m-c122e175")] },
  { label: i18nT("common.m-5aeca041"), path: "/vms", description: i18nT("search.m-4f9db408"), keywords: ["vm", "virtual machine", i18nT("common.m-5aeca041"), i18nT("search.m-e7083aff")] },
  { label: i18nT("common.m-c0092fd8"), path: "/templates", description: i18nT("search.m-4ff50c29"), keywords: ["template", "vm template", i18nT("search.m-06d0f38d"), i18nT("common.m-d7d7ce79"), "cloud-init"] },
  { label: i18nT("common.m-091ca521"), path: "/storage", description: i18nT("search.m-41639df6"), keywords: ["storage", "pool", "volume", "iso", i18nT("common.m-091ca521"), i18nT("common.m-79a16854"), i18nT("common.m-a7b8833d")] },
  { label: i18nT("common.m-0cbda6b5"), path: "/networks", description: i18nT("search.m-9aeb5ece"), keywords: ["network", "bridge", "dhcp", i18nT("common.m-0cbda6b5"), i18nT("search.m-579c8d68"), i18nT("common.m-308cac1b")] },
  { label: i18nT("common.m-13276aeb"), path: "/host", description: i18nT("search.m-0f82c036"), keywords: ["host", "cpu", "memory", "device", i18nT("search.m-2e8a0cf7"), i18nT("common.m-01f2c16c")] },
  { label: i18nT("common.m-f692ff9e"), path: "/tasks", description: i18nT("search.m-d85ce99d"), keywords: ["task", "job", i18nT("common.m-3172b317"), i18nT("common.m-acf014bf")] },
  { label: i18nT("common.m-550e3280"), path: "/events", description: i18nT("search.m-2f848efa"), keywords: ["event", "sse", i18nT("common.m-550e3280"), i18nT("search.m-4de50894")] },
  { label: i18nT("common.m-7666cd43"), path: "/audit", description: i18nT("search.m-8ba067a4"), keywords: ["audit", "security", i18nT("search.m-3a96c553"), i18nT("common.m-8e662a56")], adminOnly: true },
  { label: i18nT("common.m-baf84751"), path: "/users", description: i18nT("search.m-984b23c0"), keywords: ["user", "role", "rbac", i18nT("common.m-9ba763ea"), i18nT("common.m-6b26695e")], adminOnly: true },
  { label: i18nT("common.m-e976eab5"), path: "/settings", description: i18nT("search.m-f4ecb67c"), keywords: ["settings", "readonly", "security", i18nT("search.m-7debf9cb"), i18nT("common.m-ffc1d065"), i18nT("common.m-8e662a56")], adminOnly: true },
  { label: i18nT("common.m-bed172ef"), path: "/about", description: i18nT("search.m-a8ff30a1"), keywords: ["about", "version", "release", "update", i18nT("common.m-bed172ef"), i18nT("search.m-989d1aff"), i18nT("search.m-d9db02d0")] },
];

const vmStateLabels: Record<VMState, string> = {
  running: i18nT("common.m-59424970"),
  blocked: i18nT("common.m-a00db105"),
  paused: i18nT("common.m-fcbae46b"),
  "shutting-down": i18nT("common.m-12e71f2c"),
  crashed: i18nT("common.m-5caf2793"),
  suspended: i18nT("common.m-1887916a"),
  shutoff: i18nT("common.m-4ce71639"),
  unknown: i18nT("common.m-d9c32a4c"),
};

const poolStateLabels: Record<StoragePoolState, string> = {
  active: i18nT("common.m-8c0daf7f"),
  inactive: i18nT("common.m-f1ebc7ee"),
  degraded: i18nT("common.m-d8518883"),
  inaccessible: i18nT("common.m-3db8a983"),
  unknown: i18nT("common.m-d9c32a4c"),
};

const taskStatusLabels: Record<TaskStatus, string> = {
  queued: i18nT("common.m-4dcbbcfa"),
  running: i18nT("common.m-59424970"),
  succeeded: i18nT("common.m-e99b48a2"),
  failed: i18nT("common.m-3e3c8068"),
  interrupted: i18nT("search.m-44e681a3"),
  cancelled: i18nT("common.m-a5ffdc95"),
};

function matches(query: string, fields: Array<string | undefined>) {
  if (!query) return true;
  return fields.some((field) => field?.toLocaleLowerCase().includes(query));
}

function pageTestId(path: StaticSearchPath) {
  return path === "/" ? "global-search-page-overview" : `global-search-page-${path.slice(1)}`;
}

export function buildGlobalSearchItems(query: string, role: Role | undefined, sources: SearchSources): GlobalSearchItem[] {
  const normalized = query.trim().toLocaleLowerCase();
  const result: GlobalSearchItem[] = [];

  if (normalized) {
    const vms = (sources.vms ?? [])
      .filter((vm) => matches(normalized, [
        vm.name,
        vm.uuid,
        vm.hostname,
        vmStateLabels[vm.state],
        ...(vm.ipAddresses ?? []),
        ...vm.interfaces.map((network) => network.source),
      ]))
      .sort((left, right) => left.name.localeCompare(right.name))
      .slice(0, 5)
      .map<GlobalSearchItem>((vm) => ({
        id: `vm:${vm.uuid}`,
        kind: "vm",
        group: i18nT("common.m-5aeca041"),
        uuid: vm.uuid,
        title: vm.name,
        description: [vmStateLabels[vm.state], `${vm.vcpus} vCPU`, formatBytes(vm.memoryBytes), vm.ipAddresses?.join(", ")].filter(Boolean).join(" · "),
        testId: `global-search-vm-${vm.uuid}`,
      }));
    result.push(...vms);

    const networks = (sources.networks ?? [])
      .filter((network) => matches(normalized, [
        network.name,
        network.uuid,
        network.bridge,
        network.forwardMode,
        network.active ? i18nT("search.m-069e2e96") : i18nT("search.m-a3594635"),
        ...network.addresses.flatMap((address) => [address.address, `${address.address}/${address.prefix}`, address.dhcpStart, address.dhcpEnd]),
      ]))
      .sort((left, right) => left.name.localeCompare(right.name))
      .slice(0, 4)
      .map<GlobalSearchItem>((network) => ({
        id: `network:${network.name}`,
        kind: "network",
        group: i18nT("common.m-0cbda6b5"),
        path: "/networks",
        title: network.name,
        description: [network.active ? i18nT("common.m-8c0daf7f") : i18nT("common.m-f1ebc7ee"), network.forwardMode, network.bridge, network.addresses.map((address) => `${address.address}/${address.prefix}`).join(", ")].filter(Boolean).join(" · "),
        testId: `global-search-network-${network.name}`,
      }));
    result.push(...networks);

    const pools = (sources.storagePools ?? [])
      .filter((pool) => matches(normalized, [pool.name, pool.uuid, pool.type, pool.targetPath, poolStateLabels[pool.state], i18nT("search.m-e74c3da1", { p0: (pool.volumeCount) })]))
      .sort((left, right) => left.name.localeCompare(right.name))
      .slice(0, 4)
      .map<GlobalSearchItem>((pool) => ({
        id: `storage:${pool.name}`,
        kind: "storage",
        group: i18nT("common.m-6440c615"),
        path: "/storage",
        title: pool.name,
        description: [poolStateLabels[pool.state], pool.type, pool.targetPath, i18nT("search.m-f8752d69", { p0: (pool.volumeCount) })].filter(Boolean).join(" · "),
        testId: `global-search-storage-${pool.name}`,
      }));
    result.push(...pools);

    const volumes = (sources.storageVolumes ?? [])
      .filter((volume) => matches(normalized, [volume.name, volume.pool, volume.path, volume.type, volume.format]))
      .sort((left, right) => left.name.localeCompare(right.name))
      .slice(0, 5)
      .map<GlobalSearchItem>((volume) => ({
        id: `volume:${volume.pool}:${volume.name}`,
        kind: "volume",
        group: i18nT("common.m-72dfc136"),
        path: "/storage",
        pool: volume.pool,
        title: volume.name,
        description: [volume.pool, volume.format, volume.path, formatBytes(volume.capacityBytes)].filter(Boolean).join(" · "),
        testId: `global-search-volume-${volume.pool}-${volume.name}`,
      }));
    result.push(...volumes);

    const images = (sources.images ?? [])
      .filter((image) => matches(normalized, [image.name, image.description, image.pool, image.volume, image.format, image.osFamily, image.osName, image.architecture]))
      .sort((left, right) => left.name.localeCompare(right.name))
      .slice(0, 4)
      .map<GlobalSearchItem>((image) => ({
        id: `image:${image.id}`,
        kind: "image",
        group: i18nT("common.m-e64cd655"),
        path: "/images",
        title: image.name,
        description: [image.osName || image.osFamily, image.architecture, image.format, `${image.pool}/${image.volume}`].filter(Boolean).join(" · "),
        testId: `global-search-image-${image.id}`,
      }));
    result.push(...images);

    const templates = (sources.templates ?? [])
      .filter((template) => matches(normalized, [template.name, template.description, template.network, template.diskFormat, template.firmware, `${template.vcpus} vcpu`, `${template.memoryMiB} mib`]))
      .sort((left, right) => left.name.localeCompare(right.name))
      .slice(0, 4)
      .map<GlobalSearchItem>((template) => ({
        id: `template:${template.id}`,
        kind: "template",
        group: i18nT("common.m-c0092fd8"),
        path: "/templates",
        title: template.name,
        description: [template.description, `${template.vcpus} vCPU`, formatBytes(template.memoryMiB * 1024 ** 2), template.network].filter(Boolean).join(" · "),
        testId: `global-search-template-${template.id}`,
      }));
    result.push(...templates);

    const tasks = (sources.tasks ?? [])
      .filter((task) => matches(normalized, [task.id, task.kind, task.targetKind, task.targetId, task.step, task.actor, taskStatusLabels[task.status], task.error]))
      .sort((left, right) => right.createdAt.localeCompare(left.createdAt))
      .slice(0, 4)
      .map<GlobalSearchItem>((task) => ({
        id: `task:${task.id}`,
        kind: "task",
        group: i18nT("common.m-3172b317"),
        path: "/tasks",
        title: `${task.kind} · ${task.targetId || task.id}`,
        description: [taskStatusLabels[task.status], `${task.progress}%`, task.step, task.actor].filter(Boolean).join(" · "),
        testId: `global-search-task-${task.id}`,
      }));
    result.push(...tasks);
  }

  const visiblePages = pages
    .filter((page) => !page.adminOnly || role === "admin")
    .filter((page) => matches(normalized, [page.label, page.description, ...page.keywords]))
    .slice(0, normalized ? 4 : pages.length)
    .map<GlobalSearchItem>((page) => ({
      id: `page:${page.path}`,
      kind: "page",
      group: normalized ? i18nT("search.m-06dfb846") : i18nT("search.m-8eb0b64b"),
      path: page.path,
      title: page.label,
      description: page.description,
      testId: pageTestId(page.path),
    }));
  result.push(...visiblePages);

  return result;
}
