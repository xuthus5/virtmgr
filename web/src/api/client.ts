import type { AlertRule, AlertRuleInput, AlertRuleList, APITokenCreateInput, APITokenCreated, APITokenList, AuditEventFilters, AuditEventList, AuditExportFormat, Backup, BackupCreateInput, BackupFilters, BackupList, BackupPinInput, BackupRepository, BackupRepositoryInput, BackupRepositoryList, BackupSchedule, BackupScheduleInput, BackupScheduleList, BackupSummary, CapacityForecastList, ChangePasswordInput, ConsoleTicket, ConsoleTokenInput, DataPlaneOperation, DataPlaneOperationList, DataPlaneOperationResult, DatabaseRestoreStatus, DHCPLeaseList, GuestAgentActionInput, GuestAgentAuthorizedKeys, GuestAgentCloudInit, GuestAgentDiagnostics, GuestAgentFileContent, GuestAgentFileWriteInput, GuestAgentFileWriteResponse, GuestAgentFilesystemResizeInput, GuestAgentFilesystemResizeResponse, GuestAgentHealthHistory, GuestAgentInfo, GuestAgentPackageInventory, GuestAgentPasswordInput, GuestAgentPolicy, GuestAgentPolicyInput, GuestAgentProcessList, GuestAgentProcessSignalInput, GuestAgentServiceList, GuestAgentSSHKeyInput, GuestAgentUserList, GuestFilesystemSampleList, HostBridgeList, HostDetails, HostDeviceList, HostMetrics, MetricHistoryFilters, MetricSampleList, NetworkDHCPHostImportResult, NetworkDHCPHostInput, NetworkDNSHostInput, NetworkDiagnostics, NetworkLeaseReservationInput, Overview, PortForward, PortForwardInput, PortForwardList, SendConsoleKeyInput, Session, Settings, SettingsUpdateInput, SnapshotPolicy, SnapshotPolicyInput, SnapshotPolicyList, SnapshotPolicyRunResult, StoragePool, StoragePoolAction, StoragePoolCreateInput, StoragePoolList, StorageVolume, StorageVolumeConvertInput, StorageVolumeCreateInput, StorageVolumeFlattenInput, StorageVolumeList, SystemInfo, Task, TaskFilters, TaskList, UpdateCheck, User, UserCreateInput, UserList, UserSessionList, UserUpdateInput, VirtualNetwork, VirtualNetworkAction, VirtualNetworkCreateInput, VirtualNetworkList, VirtualNetworkUpdateInput, VMAction, VMAutostartInput, VMBackupInput, VMBatchActionInput, VMBatchActionResult, VMCloneInput, VMConfigVersion, VMConfigVersionDetail, VMConfigVersionList, VMConfigVersionProtectInput, VMConfigVersionRollbackInput, VMBootInput, VMCPUUpdateInput, VMCreateInput, VMDeviceInput, VMDiskAttachInput, VMDiskMigrateInput, VMDiskQoSInput, VMDiskResizeInput, VMExport, VMHardwareInput, VMImage, VMImageInput, VMImageList, VMImportInput, VMISOAttachInput, VMMetadata, VMMetadataInput, VMNetworkAttachInput, VMNetworkModelInput, VMNetworkQoSInput, VMPlacementInput, VMResourceQuota, VMResourcesInput, VMRestoreInput, VM, VMMetrics, VMSnapshot, VMSnapshotCreateInput, VMSnapshotList, VMSummaryList, VMState, VMTemplate, VMTemplateInput, VMTemplateList, VMXML, VMXMLFormat, VMXMLUpdateInput } from "@/api/types";

import { i18nT } from "@/i18n";
import { apiErrorMessage } from "@/i18n/api-errors";
let csrfToken = "";

export const openapiUrl = "/api/v1/openapi.json";

export const backupExportUrl = (id: string) => `/api/v1/backups/${encodeURIComponent(id)}/export`;

export const unauthorizedEvent = "virtmgr:unauthorized";

export class ApiError extends Error {
  status: number;
  code: string;

  constructor(status: number, code: string, message: string) {
    super(apiErrorMessage(code, message));
    this.name = "ApiError";
    this.status = status;
    this.code = code;
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const headers = new Headers(init?.headers);
  const method = (init?.method ?? "GET").toUpperCase();
  if (init?.body && !headers.has("Content-Type")) headers.set("Content-Type", "application/json");
  if (method !== "GET" && csrfToken && !headers.has("X-CSRF-Token")) headers.set("X-CSRF-Token", csrfToken);
  const response = await fetch(path, { ...init, headers, credentials: "same-origin" });
  if (!response.ok) {
    let code = "HTTP_ERROR";
    let message = i18nT("common.m-e2a21d7d", { p0: (response.status) });
    try {
      const body = await response.json() as { error?: { code?: string; message?: string } };
      code = body.error?.code ?? code;
      message = body.error?.message ?? message;
    } catch {
      // Keep the status-based fallback when the response is not JSON.
    }
    if (response.status === 401 && path !== "/api/v1/session") {
      csrfToken = "";
      if (typeof window !== "undefined") window.dispatchEvent(new Event(unauthorizedEvent));
    }
    throw new ApiError(response.status, code, message);
  }
  if (response.status === 204) {
    if (path === "/api/v1/session") csrfToken = "";
    return undefined as T;
  }
  const payload = await response.json() as unknown;
  if (path === "/api/v1/session" && payload && typeof payload === "object" && "csrfToken" in payload) {
    const nextToken = (payload as { csrfToken?: unknown }).csrfToken;
    if (typeof nextToken === "string") csrfToken = nextToken;
  }
  return payload as T;
}

function auditQueryParams(filters: AuditEventFilters, pagination: boolean): URLSearchParams {
  const params = new URLSearchParams();
  if (filters.actor) params.set("actor", filters.actor);
  if (filters.action) params.set("action", filters.action);
  if (filters.targetKind) params.set("targetKind", filters.targetKind);
  if (filters.targetId) params.set("targetId", filters.targetId);
  if (filters.result) params.set("result", filters.result);
  if (filters.from) params.set("from", filters.from);
  if (filters.to) params.set("to", filters.to);
  if (pagination && filters.page) params.set("page", String(filters.page));
  if (pagination && filters.pageSize) params.set("pageSize", String(filters.pageSize));
  return params;
}

async function download(path: string, init?: RequestInit): Promise<{ blob: Blob; filename: string }> {
  const headers = new Headers(init?.headers);
  const method = (init?.method ?? "GET").toUpperCase();
  if (method !== "GET" && csrfToken && !headers.has("X-CSRF-Token")) headers.set("X-CSRF-Token", csrfToken);
  const response = await fetch(path, { ...init, headers, credentials: "same-origin" });
  if (!response.ok) {
    let code = "HTTP_ERROR";
    let message = i18nT("common.m-e2a21d7d", { p0: (response.status) });
    try {
      const body = await response.json() as { error?: { code?: string; message?: string } };
      code = body.error?.code ?? code;
      message = body.error?.message ?? message;
    } catch {
      // Keep the status-based fallback when the response is not JSON.
    }
    if (response.status === 401) {
      csrfToken = "";
      if (typeof window !== "undefined") window.dispatchEvent(new Event(unauthorizedEvent));
    }
    throw new ApiError(response.status, code, message);
  }
  const disposition = response.headers.get("Content-Disposition") ?? "";
  const match = disposition.match(/filename="?([^";]+)"?/i);
  return { blob: await response.blob(), filename: match?.[1] ?? "virtmgr-export" };
}

export const api = {
  session: () => request<Session>("/api/v1/session"),
  login: (username: string, password: string) => request<Session>("/api/v1/session", {
    method: "POST",
    body: JSON.stringify({ username, password }),
  }),
  logout: () => request<void>("/api/v1/session", { method: "DELETE" }),
  overview: () => request<Overview>("/api/v1/overview"),
  host: () => request<HostDetails>("/api/v1/host"),
  hostMetrics: () => request<HostMetrics>("/api/v1/host/metrics"),
  hostDevices: () => request<HostDeviceList>("/api/v1/host/devices"),
  storagePools: () => request<StoragePoolList>("/api/v1/storage/pools"),
  storagePool: (name: string) => request<StoragePool>(`/api/v1/storage/pools/${encodeURIComponent(name)}`),
  createStoragePool: (input: StoragePoolCreateInput) => request<StoragePool>("/api/v1/storage/pools", {
    method: "POST",
    body: JSON.stringify(input),
  }),
  storagePoolAction: (name: string, action: StoragePoolAction) => request<void>(
    `/api/v1/storage/pools/${encodeURIComponent(name)}/actions/${encodeURIComponent(action)}`,
    { method: "POST" },
  ),
  deleteStoragePool: (name: string) => request<void>(`/api/v1/storage/pools/${encodeURIComponent(name)}`, { method: "DELETE" }),
  storageVolumes: (pool: string) => request<StorageVolumeList>(`/api/v1/storage/pools/${encodeURIComponent(pool)}/volumes`),
  downloadStorageVolume: (pool: string, name: string) => download(
    `/api/v1/storage/pools/${encodeURIComponent(pool)}/volumes/${encodeURIComponent(name)}/download`,
  ),
  createStorageVolume: (pool: string, input: StorageVolumeCreateInput) => request<StorageVolume>(
    `/api/v1/storage/pools/${encodeURIComponent(pool)}/volumes`,
    { method: "POST", body: JSON.stringify(input) },
  ),
  uploadStorageVolume: (pool: string, file: File) => request<StorageVolume>(
    `/api/v1/storage/pools/${encodeURIComponent(pool)}/volumes/upload?name=${encodeURIComponent(file.name)}`,
    { method: "POST", headers: { "Content-Type": "application/octet-stream" }, body: file },
  ),
  deleteStorageVolume: (pool: string, name: string) => request<void>(
    `/api/v1/storage/pools/${encodeURIComponent(pool)}/volumes/${encodeURIComponent(name)}`,
    { method: "DELETE" },
  ),
  convertStorageVolume: (pool: string, name: string, input: StorageVolumeConvertInput) => request<Task>(
    `/api/v1/storage/pools/${encodeURIComponent(pool)}/volumes/${encodeURIComponent(name)}/convert`,
    { method: "POST", body: JSON.stringify(input) },
  ),
  flattenStorageVolume: (pool: string, name: string, input: StorageVolumeFlattenInput) => request<Task>(
    `/api/v1/storage/pools/${encodeURIComponent(pool)}/volumes/${encodeURIComponent(name)}/flatten`,
    { method: "POST", body: JSON.stringify(input) },
  ),
  networks: () => request<VirtualNetworkList>("/api/v1/networks"),
  networkBridges: () => request<HostBridgeList>("/api/v1/networks/bridges"),
  networkLeases: (name: string) => request<DHCPLeaseList>(`/api/v1/networks/${encodeURIComponent(name)}/leases`),
  networkDiagnostics: (name: string) => request<NetworkDiagnostics>(`/api/v1/networks/${encodeURIComponent(name)}/diagnostics`),
  networkPortForwards: (name: string) => request<PortForwardList>(`/api/v1/networks/${encodeURIComponent(name)}/port-forwards`),
  createNetworkPortForward: (name: string, input: PortForwardInput) => request<PortForward>(
    `/api/v1/networks/${encodeURIComponent(name)}/port-forwards`,
    { method: "POST", body: JSON.stringify(input) },
  ),
  updateNetworkPortForward: (name: string, id: string, input: PortForwardInput) => request<PortForward>(
    `/api/v1/networks/${encodeURIComponent(name)}/port-forwards/${encodeURIComponent(id)}`,
    { method: "PATCH", body: JSON.stringify(input) },
  ),
  deleteNetworkPortForward: (name: string, id: string) => request<void>(
    `/api/v1/networks/${encodeURIComponent(name)}/port-forwards/${encodeURIComponent(id)}`,
    { method: "DELETE" },
  ),
  createNetwork: (input: VirtualNetworkCreateInput) => request<VirtualNetwork>("/api/v1/networks", {
    method: "POST",
    body: JSON.stringify(input),
  }),
  updateNetwork: (name: string, input: VirtualNetworkUpdateInput) => request<VirtualNetwork>(
    `/api/v1/networks/${encodeURIComponent(name)}`,
    { method: "PATCH", body: JSON.stringify(input) },
  ),
  addNetworkDHCPHost: (name: string, input: NetworkDHCPHostInput) => request<VirtualNetwork>(
    `/api/v1/networks/${encodeURIComponent(name)}/hosts`,
    { method: "POST", body: JSON.stringify(input) },
  ),
  addNetworkDNSHost: (name: string, input: NetworkDNSHostInput) => request<VirtualNetwork>(
    `/api/v1/networks/${encodeURIComponent(name)}/dns/hosts`,
    { method: "POST", body: JSON.stringify(input) },
  ),
  reserveNetworkLease: (name: string, input: NetworkLeaseReservationInput) => request<VirtualNetwork>(
    `/api/v1/networks/${encodeURIComponent(name)}/leases/reserve`,
    { method: "POST", body: JSON.stringify(input) },
  ),
  exportNetworkDHCPHosts: (name: string) => download(`/api/v1/networks/${encodeURIComponent(name)}/hosts/export`),
  importNetworkDHCPHosts: (name: string, csv: string) => request<NetworkDHCPHostImportResult>(
    `/api/v1/networks/${encodeURIComponent(name)}/hosts/import`,
    { method: "POST", headers: { "Content-Type": "text/csv; charset=utf-8" }, body: csv },
  ),
  deleteNetworkDHCPHost: (name: string, key: string) => request<VirtualNetwork>(
    `/api/v1/networks/${encodeURIComponent(name)}/hosts/${encodeURIComponent(key)}`,
    { method: "DELETE" },
  ),
  deleteNetworkDNSHost: (name: string, ip: string) => request<VirtualNetwork>(
    `/api/v1/networks/${encodeURIComponent(name)}/dns/hosts/${encodeURIComponent(ip)}`,
    { method: "DELETE" },
  ),
  networkAction: (name: string, action: VirtualNetworkAction) => request<void>(
    `/api/v1/networks/${encodeURIComponent(name)}/actions/${encodeURIComponent(action)}`,
    { method: "POST" },
  ),
  deleteNetwork: (name: string) => request<void>(`/api/v1/networks/${encodeURIComponent(name)}`, { method: "DELETE" }),
  vms: (query = "", state = "", tag = "", owner = "", folder = "", group = "") => {
    const params = new URLSearchParams();
    if (query) params.set("q", query);
    if (state) params.set("state", state as VMState);
    if (tag) params.set("tag", tag);
    if (owner) params.set("owner", owner);
    if (folder) params.set("folder", folder);
    if (group) params.set("group", group);
    const suffix = params.toString();
    return request<VMSummaryList>(`/api/v1/vms${suffix ? `?${suffix}` : ""}`);
  },
  vm: (uuid: string) => request<VM>(`/api/v1/vms/${encodeURIComponent(uuid)}`),
  guestAgent: (uuid: string, refresh = false) => request<GuestAgentInfo>(
    `/api/v1/vms/${encodeURIComponent(uuid)}/guest-agent${refresh ? "?refresh=true" : ""}`,
  ),
  guestAgentPackages: (uuid: string) => request<GuestAgentPackageInventory>(
    `/api/v1/vms/${encodeURIComponent(uuid)}/guest-agent/packages`,
  ),
  performGuestAgentAction: (uuid: string, input: GuestAgentActionInput) => request<Task>(
    `/api/v1/vms/${encodeURIComponent(uuid)}/guest-agent/actions`,
    { method: "POST", body: JSON.stringify(input) },
  ),
  ensureGuestAgentChannel: (uuid: string) => request<VM>(
    `/api/v1/vms/${encodeURIComponent(uuid)}/guest-agent/channel`,
    { method: "POST" },
  ),
  guestAgentFile: (uuid: string, path: string, offset = 0, maxBytes = 0) => {
    const params = new URLSearchParams({ path });
    if (offset) params.set("offset", String(offset));
    if (maxBytes) params.set("maxBytes", String(maxBytes));
    return request<GuestAgentFileContent>(`/api/v1/vms/${encodeURIComponent(uuid)}/guest-agent/files?${params.toString()}`);
  },
  writeGuestAgentFile: (uuid: string, input: GuestAgentFileWriteInput) => request<GuestAgentFileWriteResponse>(
    `/api/v1/vms/${encodeURIComponent(uuid)}/guest-agent/files`,
    { method: "POST", body: JSON.stringify(input) },
  ),
  resetGuestAgentPassword: (uuid: string, input: GuestAgentPasswordInput) => request<Task>(
    `/api/v1/vms/${encodeURIComponent(uuid)}/guest-agent/password`,
    { method: "POST", body: JSON.stringify(input) },
  ),
  guestAgentSSHKeys: (uuid: string, username: string) => request<GuestAgentAuthorizedKeys>(
    `/api/v1/vms/${encodeURIComponent(uuid)}/guest-agent/ssh-keys?username=${encodeURIComponent(username)}`,
  ),
  addGuestAgentSSHKeys: (uuid: string, input: GuestAgentSSHKeyInput) => request<Task>(
    `/api/v1/vms/${encodeURIComponent(uuid)}/guest-agent/ssh-keys/add`,
    { method: "POST", body: JSON.stringify(input) },
  ),
  removeGuestAgentSSHKeys: (uuid: string, input: GuestAgentSSHKeyInput) => request<Task>(
    `/api/v1/vms/${encodeURIComponent(uuid)}/guest-agent/ssh-keys/remove`,
    { method: "POST", body: JSON.stringify(input) },
  ),
  guestAgentProcesses: (uuid: string) => request<GuestAgentProcessList>(
    `/api/v1/vms/${encodeURIComponent(uuid)}/guest-agent/processes`,
  ),
  guestAgentServices: (uuid: string) => request<GuestAgentServiceList>(
    `/api/v1/vms/${encodeURIComponent(uuid)}/guest-agent/services`,
  ),
  guestAgentCloudInit: (uuid: string) => request<GuestAgentCloudInit>(
    `/api/v1/vms/${encodeURIComponent(uuid)}/guest-agent/cloud-init`,
  ),
  guestAgentDiagnostics: (uuid: string) => request<GuestAgentDiagnostics>(
    `/api/v1/vms/${encodeURIComponent(uuid)}/guest-agent/diagnostics`,
  ),
  growGuestAgentFilesystem: (uuid: string, input: GuestAgentFilesystemResizeInput) => request<GuestAgentFilesystemResizeResponse>(
    `/api/v1/vms/${encodeURIComponent(uuid)}/guest-agent/filesystem/grow`,
    { method: "POST", body: JSON.stringify(input) },
  ),
  signalGuestAgentProcess: (uuid: string, input: GuestAgentProcessSignalInput) => request<Task>(
    `/api/v1/vms/${encodeURIComponent(uuid)}/guest-agent/processes/signal`,
    { method: "POST", body: JSON.stringify(input) },
  ),
  guestAgentUsers: (uuid: string) => request<GuestAgentUserList>(
    `/api/v1/vms/${encodeURIComponent(uuid)}/guest-agent/users`,
  ),
  guestAgentPolicy: (uuid: string) => request<GuestAgentPolicy>(
    `/api/v1/vms/${encodeURIComponent(uuid)}/guest-agent/policy`,
  ),
  updateGuestAgentPolicy: (uuid: string, input: GuestAgentPolicyInput) => request<GuestAgentPolicy>(
    `/api/v1/vms/${encodeURIComponent(uuid)}/guest-agent/policy`,
    { method: "PUT", body: JSON.stringify(input) },
  ),
  guestAgentHealth: (uuid: string, hours = 24, limit = 288) => request<GuestAgentHealthHistory>(
    `/api/v1/vms/${encodeURIComponent(uuid)}/guest-agent/health?hours=${hours}&limit=${limit}`,
  ),
  vmMetadata: (uuid: string) => request<VMMetadata>(`/api/v1/vms/${encodeURIComponent(uuid)}/metadata`),
  updateVMMetadata: (uuid: string, input: VMMetadataInput) => request<VMMetadata>(`/api/v1/vms/${encodeURIComponent(uuid)}/metadata`, {
    method: "PUT",
    body: JSON.stringify(input),
  }),
  vmMetrics: (uuid: string) => request<VMMetrics>(`/api/v1/vms/${encodeURIComponent(uuid)}/metrics`),
  vmXML: (uuid: string, format: VMXMLFormat) => request<VMXML>(
    `/api/v1/vms/${encodeURIComponent(uuid)}/xml?format=${encodeURIComponent(format)}`,
  ),
  updateVMXML: (uuid: string, input: VMXMLUpdateInput) => request<VMXML>(
    `/api/v1/vms/${encodeURIComponent(uuid)}/xml`,
    { method: "PUT", body: JSON.stringify(input) },
  ),
  ejectVMISO: (uuid: string) => request<VM>(
    `/api/v1/vms/${encodeURIComponent(uuid)}/iso/eject`,
    { method: "POST" },
  ),
  attachVMISO: (uuid: string, input: VMISOAttachInput) => request<VM>(
    `/api/v1/vms/${encodeURIComponent(uuid)}/iso/attach`,
    { method: "POST", body: JSON.stringify(input) },
  ),
  vmConfigVersions: (uuid: string) => request<VMConfigVersionList>(
    `/api/v1/vms/${encodeURIComponent(uuid)}/config-versions`,
  ),
  vmConfigVersion: (uuid: string, versionNo: number) => request<VMConfigVersionDetail>(
    `/api/v1/vms/${encodeURIComponent(uuid)}/config-versions/${versionNo}`,
  ),
  protectVMConfigVersion: (uuid: string, versionNo: number, input: VMConfigVersionProtectInput) => request<VMConfigVersion>(
    `/api/v1/vms/${encodeURIComponent(uuid)}/config-versions/${versionNo}`,
    { method: "PATCH", body: JSON.stringify(input) },
  ),
  rollbackVMConfigVersion: (uuid: string, versionNo: number, input: VMConfigVersionRollbackInput) => request<VMConfigVersionDetail>(
    `/api/v1/vms/${encodeURIComponent(uuid)}/config-versions/${versionNo}/rollback`,
    { method: "POST", body: JSON.stringify(input) },
  ),
  exportVM: (uuid: string) => request<VMExport>(`/api/v1/vms/${encodeURIComponent(uuid)}/export`),
  vmSnapshots: (uuid: string) => request<VMSnapshotList>(`/api/v1/vms/${encodeURIComponent(uuid)}/snapshots`),
  createVMSnapshot: (uuid: string, input: VMSnapshotCreateInput) => request<VMSnapshot>(
    `/api/v1/vms/${encodeURIComponent(uuid)}/snapshots`,
    { method: "POST", body: JSON.stringify(input) },
  ),
  revertVMSnapshot: (uuid: string, name: string) => request<void>(
    `/api/v1/vms/${encodeURIComponent(uuid)}/snapshots/${encodeURIComponent(name)}/revert`,
    { method: "POST" },
  ),
  deleteVMSnapshot: (uuid: string, name: string) => request<void>(
    `/api/v1/vms/${encodeURIComponent(uuid)}/snapshots/${encodeURIComponent(name)}`,
    { method: "DELETE" },
  ),
  snapshotPolicies: (uuid: string) => request<SnapshotPolicyList>(
    `/api/v1/vms/${encodeURIComponent(uuid)}/snapshot-policies`,
  ),
  createSnapshotPolicy: (uuid: string, input: SnapshotPolicyInput) => request<SnapshotPolicy>(
    `/api/v1/vms/${encodeURIComponent(uuid)}/snapshot-policies`,
    { method: "POST", body: JSON.stringify(input) },
  ),
  updateSnapshotPolicy: (id: number, input: SnapshotPolicyInput) => request<SnapshotPolicy>(
    `/api/v1/snapshot-policies/${id}`,
    { method: "PATCH", body: JSON.stringify(input) },
  ),
  deleteSnapshotPolicy: (id: number) => request<void>(`/api/v1/snapshot-policies/${id}`, { method: "DELETE" }),
  runSnapshotPolicy: (id: number) => request<SnapshotPolicyRunResult>(
    `/api/v1/snapshot-policies/${id}/run`,
    { method: "POST" },
  ),
  issueConsoleToken: (uuid: string, input: ConsoleTokenInput = { kind: "vnc" }) => request<ConsoleTicket>(
    `/api/v1/vms/${encodeURIComponent(uuid)}/console-token`,
    { method: "POST", body: JSON.stringify(input) },
  ),
  sendConsoleKey: (uuid: string, input: SendConsoleKeyInput) => request<void>(
    `/api/v1/vms/${encodeURIComponent(uuid)}/console/send-key`,
    { method: "POST", body: JSON.stringify(input) },
  ),
  createVM: (input: VMCreateInput) => request<VM>("/api/v1/vms", {
    method: "POST",
    body: JSON.stringify(input),
  }),
  importVM: (input: VMImportInput) => request<Task>("/api/v1/vms/import", {
    method: "POST",
    body: JSON.stringify(input),
  }),
  cloneVM: (uuid: string, input: VMCloneInput) => request<Task>(`/api/v1/vms/${encodeURIComponent(uuid)}/clone`, {
    method: "POST",
    body: JSON.stringify(input),
  }),
  backupVM: (uuid: string, input: VMBackupInput) => request<Task>(`/api/v1/vms/${encodeURIComponent(uuid)}/backups`, {
    method: "POST",
    body: JSON.stringify(input),
  }),
  backups: (filters: BackupFilters = {}) => {
    const params = new URLSearchParams();
    if (filters.vmUuid) params.set("vmUuid", filters.vmUuid);
    if (filters.status) params.set("status", filters.status);
    if (filters.repositoryId) params.set("repositoryId", filters.repositoryId);
    if (filters.page) params.set("page", String(filters.page));
    if (filters.pageSize) params.set("pageSize", String(filters.pageSize));
    const suffix = params.toString();
    return request<BackupList>(`/api/v1/backups${suffix ? `?${suffix}` : ""}`);
  },
  backup: (id: string) => request<Backup>(`/api/v1/backups/${encodeURIComponent(id)}`),
  importBackup: (file: File, input: { name?: string; repositoryId?: string } = {}) => {
    const params = new URLSearchParams();
    if (input.name?.trim()) params.set("name", input.name.trim());
    if (input.repositoryId) params.set("repositoryId", input.repositoryId);
    const suffix = params.toString();
    return request<Backup>(`/api/v1/backups/import${suffix ? `?${suffix}` : ""}`, {
      method: "POST",
      headers: { "Content-Type": "application/zip" },
      body: file,
    });
  },
  backupSummary: (vmUuid = "") => request<BackupSummary>(`/api/v1/backups/summary${vmUuid ? `?vmUuid=${encodeURIComponent(vmUuid)}` : ""}`),
  createBackup: (input: BackupCreateInput) => request<Task>("/api/v1/backups", {
    method: "POST",
    body: JSON.stringify(input),
  }),
  verifyBackup: (id: string, deep = false) => request<Task>(`/api/v1/backups/${encodeURIComponent(id)}/verify`, {
    method: "POST",
    body: JSON.stringify({ deep }),
  }),
  restoreBackup: (id: string, input: VMRestoreInput) => request<Task>(`/api/v1/backups/${encodeURIComponent(id)}/restore`, {
    method: "POST",
    body: JSON.stringify(input),
  }),
  deleteBackup: (id: string) => request<Task>(`/api/v1/backups/${encodeURIComponent(id)}`, { method: "DELETE" }),
  pinBackup: (id: string, input: BackupPinInput) => request<Backup>(`/api/v1/backups/${encodeURIComponent(id)}`, {
    method: "PATCH",
    body: JSON.stringify(input),
  }),
  backupRepositories: () => request<BackupRepositoryList>("/api/v1/backup-repositories"),
  createBackupRepository: (input: BackupRepositoryInput) => request<BackupRepository>("/api/v1/backup-repositories", {
    method: "POST",
    body: JSON.stringify(input),
  }),
  updateBackupRepository: (id: string, input: BackupRepositoryInput) => request<BackupRepository>(`/api/v1/backup-repositories/${encodeURIComponent(id)}`, {
    method: "PATCH",
    body: JSON.stringify(input),
  }),
  deleteBackupRepository: (id: string) => request<void>(`/api/v1/backup-repositories/${encodeURIComponent(id)}`, { method: "DELETE" }),
  backupSchedules: (vmUuid = "") => request<BackupScheduleList>(`/api/v1/backup-schedules${vmUuid ? `?vmUuid=${encodeURIComponent(vmUuid)}` : ""}`),
  createBackupSchedule: (input: BackupScheduleInput) => request<BackupSchedule>("/api/v1/backup-schedules", {
    method: "POST",
    body: JSON.stringify(input),
  }),
  updateBackupSchedule: (id: number, input: Omit<BackupScheduleInput, "vmUuid">) => request<BackupSchedule>(`/api/v1/backup-schedules/${id}`, {
    method: "PATCH",
    body: JSON.stringify(input),
  }),
  deleteBackupSchedule: (id: number) => request<void>(`/api/v1/backup-schedules/${id}`, { method: "DELETE" }),
  runBackupSchedule: (id: number) => request<Task>(`/api/v1/backup-schedules/${id}/run`, { method: "POST" }),
  deleteVM: (uuid: string) => request<void>(`/api/v1/vms/${encodeURIComponent(uuid)}`, { method: "DELETE" }),
  setVMAutostart: (uuid: string, input: VMAutostartInput) => request<VM>(
    `/api/v1/vms/${encodeURIComponent(uuid)}/autostart`,
    { method: "PATCH", body: JSON.stringify(input) },
  ),
  updateVMResources: (uuid: string, input: VMResourcesInput) => request<VM>(
    `/api/v1/vms/${encodeURIComponent(uuid)}/resources`,
    { method: "PATCH", body: JSON.stringify(input) },
  ),
  updateVMResourceQuota: (uuid: string, input: VMResourceQuota) => request<VM>(
    `/api/v1/vms/${encodeURIComponent(uuid)}/quota`,
    { method: "PATCH", body: JSON.stringify(input) },
  ),
  updateVMHardware: (uuid: string, input: VMHardwareInput) => request<VM>(
    `/api/v1/vms/${encodeURIComponent(uuid)}/hardware`,
    { method: "PATCH", body: JSON.stringify(input) },
  ),
  updateVMPlacement: (uuid: string, input: VMPlacementInput) => request<VM>(
    `/api/v1/vms/${encodeURIComponent(uuid)}/placement`,
    { method: "PATCH", body: JSON.stringify(input) },
  ),
  updateVMBoot: (uuid: string, input: VMBootInput) => request<VM>(
    `/api/v1/vms/${encodeURIComponent(uuid)}/boot`,
    { method: "PATCH", body: JSON.stringify(input) },
  ),
  updateVMCPU: (uuid: string, input: VMCPUUpdateInput) => request<VM>(
    `/api/v1/vms/${encodeURIComponent(uuid)}/cpu`,
    { method: "PATCH", body: JSON.stringify(input) },
  ),
  updateVMDiskQoS: (uuid: string, target: string, input: VMDiskQoSInput) => request<VM>(
    `/api/v1/vms/${encodeURIComponent(uuid)}/disks/${encodeURIComponent(target)}/qos`,
    { method: "PATCH", body: JSON.stringify(input) },
  ),
  updateVMNetworkQoS: (uuid: string, mac: string, input: VMNetworkQoSInput) => request<VM>(
    `/api/v1/vms/${encodeURIComponent(uuid)}/network-interfaces/${encodeURIComponent(mac)}/qos`,
    { method: "PATCH", body: JSON.stringify(input) },
  ),
  updateVMNetworkModel: (uuid: string, mac: string, input: VMNetworkModelInput) => request<VM>(
    `/api/v1/vms/${encodeURIComponent(uuid)}/network-interfaces/${encodeURIComponent(mac)}`,
    { method: "PATCH", body: JSON.stringify(input) },
  ),
  resizeVMDisk: (uuid: string, target: string, input: VMDiskResizeInput) => request<VM>(
    `/api/v1/vms/${encodeURIComponent(uuid)}/disks/${encodeURIComponent(target)}`,
    { method: "PATCH", body: JSON.stringify(input) },
  ),
  migrateVMDisk: (uuid: string, target: string, input: VMDiskMigrateInput) => request<Task>(
    `/api/v1/vms/${encodeURIComponent(uuid)}/disks/${encodeURIComponent(target)}/migrate`,
    { method: "POST", body: JSON.stringify(input) },
  ),
  attachVMDisk: (uuid: string, input: VMDiskAttachInput) => request<VM>(
    `/api/v1/vms/${encodeURIComponent(uuid)}/disks`,
    { method: "POST", body: JSON.stringify(input) },
  ),
  detachVMDisk: (uuid: string, target: string) => request<VM>(
    `/api/v1/vms/${encodeURIComponent(uuid)}/disks/${encodeURIComponent(target)}`,
    { method: "DELETE" },
  ),
  attachVMNetwork: (uuid: string, input: VMNetworkAttachInput) => request<VM>(
    `/api/v1/vms/${encodeURIComponent(uuid)}/network-interfaces`,
    { method: "POST", body: JSON.stringify(input) },
  ),
  detachVMNetwork: (uuid: string, mac: string) => request<VM>(
    `/api/v1/vms/${encodeURIComponent(uuid)}/network-interfaces/${encodeURIComponent(mac)}`,
    { method: "DELETE" },
  ),
  attachVMDevice: (uuid: string, input: VMDeviceInput) => request<VM>(
    `/api/v1/vms/${encodeURIComponent(uuid)}/devices`,
    { method: "POST", body: JSON.stringify(input) },
  ),
  detachVMDevice: (uuid: string, device: string) => request<VM>(
    `/api/v1/vms/${encodeURIComponent(uuid)}/devices/${encodeURIComponent(device)}`,
    { method: "DELETE" },
  ),
  vmAction: (uuid: string, action: VMAction) => request<VM>(
    `/api/v1/vms/${encodeURIComponent(uuid)}/actions/${encodeURIComponent(action)}`,
    { method: "POST" },
  ),
  batchVMAction: (input: VMBatchActionInput) => request<VMBatchActionResult>("/api/v1/vms/batch-actions", {
    method: "POST",
    body: JSON.stringify(input),
  }),
  templates: () => request<VMTemplateList>("/api/v1/templates"),
  template: (id: number) => request<VMTemplate>(`/api/v1/templates/${id}`),
  createTemplate: (input: VMTemplateInput) => request<VMTemplate>("/api/v1/templates", {
    method: "POST",
    body: JSON.stringify(input),
  }),
  updateTemplate: (id: number, input: VMTemplateInput) => request<VMTemplate>(`/api/v1/templates/${id}`, {
    method: "PATCH",
    body: JSON.stringify(input),
  }),
  deleteTemplate: (id: number) => request<void>(`/api/v1/templates/${id}`, { method: "DELETE" }),
  tasks: (filters: TaskFilters = {}) => {
    const params = new URLSearchParams();
    if (filters.status) params.set("status", filters.status);
    if (filters.page) params.set("page", String(filters.page));
    if (filters.pageSize) params.set("pageSize", String(filters.pageSize));
    const suffix = params.toString();
    return request<TaskList>(`/api/v1/tasks${suffix ? `?${suffix}` : ""}`);
  },
  task: (id: string) => request<Task>(`/api/v1/tasks/${encodeURIComponent(id)}`),
  retryTask: (id: string) => request<Task>(`/api/v1/tasks/${encodeURIComponent(id)}/retry`, { method: "POST" }),
  cancelTask: (id: string) => request<Task>(`/api/v1/tasks/${encodeURIComponent(id)}/cancel`, { method: "POST" }),
  metricHistory: (filters: MetricHistoryFilters) => {
    const params = new URLSearchParams({ scope: filters.scope, targetId: filters.targetId });
    if (filters.from) params.set("from", filters.from);
    if (filters.to) params.set("to", filters.to);
    if (filters.limit) params.set("limit", String(filters.limit));
    return request<MetricSampleList>(`/api/v1/metrics/history?${params.toString()}`);
  },
  guestFilesystemHistory: (filters: { vmUuid: string; from?: string; to?: string; limit?: number }) => {
    const params = new URLSearchParams({ vmUuid: filters.vmUuid });
    if (filters.from) params.set("from", filters.from);
    if (filters.to) params.set("to", filters.to);
    if (filters.limit) params.set("limit", String(filters.limit));
    return request<GuestFilesystemSampleList>(`/api/v1/metrics/guest-filesystems?${params.toString()}`);
  },
  capacityForecast: (targetId = "") => {
    const params = new URLSearchParams({ scope: "storage_pool" });
    if (targetId) params.set("targetId", targetId);
    return request<CapacityForecastList>(`/api/v1/metrics/capacity-forecast?${params.toString()}`);
  },
  alertRules: () => request<AlertRuleList>("/api/v1/alert-rules"),
  createAlertRule: (input: AlertRuleInput) => request<AlertRule>("/api/v1/alert-rules", {
    method: "POST",
    body: JSON.stringify(input),
  }),
  updateAlertRule: (id: number, input: AlertRuleInput) => request<AlertRule>(`/api/v1/alert-rules/${id}`, {
    method: "PUT",
    body: JSON.stringify(input),
  }),
  deleteAlertRule: (id: number) => request<void>(`/api/v1/alert-rules/${id}`, { method: "DELETE" }),
  systemInfo: () => request<SystemInfo>("/api/v1/system/info"),
  systemUpdate: (refresh = false) => request<UpdateCheck>(`/api/v1/system/update${refresh ? "?refresh=true" : ""}`),
  dataPlaneOperations: (limit = 200) => request<DataPlaneOperationList>(`/api/v1/dataplane/operations?limit=${limit}`),
  dataPlaneOperation: (id: string) => request<DataPlaneOperation>(`/api/v1/dataplane/operations/${encodeURIComponent(id)}`),
  recheckDataPlaneOperation: (id: string) => request<DataPlaneOperationResult>(`/api/v1/dataplane/operations/${encodeURIComponent(id)}/recheck`, { method: "POST" }),
  unblockDataPlaneOperation: (id: string) => request<DataPlaneOperationResult>(`/api/v1/dataplane/operations/${encodeURIComponent(id)}/unblock`, { method: "POST" }),
  exportDatabase: () => download("/api/v1/system/database-export", { method: "POST" }),
  databaseRestoreStatus: () => request<DatabaseRestoreStatus>("/api/v1/system/database-restore"),
  stageDatabaseRestore: (file: File) => request<DatabaseRestoreStatus>(`/api/v1/system/database-restore?filename=${encodeURIComponent(file.name)}`, {
    method: "POST",
    headers: { "Content-Type": "application/vnd.sqlite3" },
    body: file,
  }),
  cancelDatabaseRestore: () => request<DatabaseRestoreStatus>("/api/v1/system/database-restore", { method: "DELETE" }),
  auditEvents: (filters: AuditEventFilters = {}) => {
    const params = auditQueryParams(filters, true);
    const suffix = params.toString();
    return request<AuditEventList>(`/api/v1/audit-events${suffix ? `?${suffix}` : ""}`);
  },
  exportAuditEvents: (filters: AuditEventFilters, format: AuditExportFormat) => {
    const params = auditQueryParams(filters, false);
    params.set("format", format);
    return download(`/api/v1/audit-events/export?${params.toString()}`);
  },
  users: () => request<UserList>("/api/v1/users"),
  createUser: (input: UserCreateInput) => request<User>("/api/v1/users", {
    method: "POST",
    body: JSON.stringify(input),
  }),
  updateUser: (id: number, input: UserUpdateInput) => request<User>(`/api/v1/users/${id}`, {
    method: "PATCH",
    body: JSON.stringify(input),
  }),
  changePassword: (input: ChangePasswordInput) => request<void>("/api/v1/users/me/password", {
    method: "PUT",
    body: JSON.stringify(input),
  }),
  resetUserPassword: (id: number, password: string) => request<void>(`/api/v1/users/${id}/password`, {
    method: "POST",
    body: JSON.stringify({ password }),
  }),
  userSessions: (id: number) => request<UserSessionList>(`/api/v1/users/${id}/sessions`),
  revokeUserSession: (id: number, sessionId: string) => request<void>(`/api/v1/users/${id}/sessions/${encodeURIComponent(sessionId)}`, {
    method: "DELETE",
  }),
  apiTokens: () => request<APITokenList>("/api/v1/api-tokens"),
  createAPIToken: (input: APITokenCreateInput) => request<APITokenCreated>("/api/v1/api-tokens", {
    method: "POST",
    body: JSON.stringify(input),
  }),
  revokeAPIToken: (id: string) => request<void>(`/api/v1/api-tokens/${encodeURIComponent(id)}`, { method: "DELETE" }),
  images: () => request<VMImageList>("/api/v1/images"),
  image: (id: number) => request<VMImage>(`/api/v1/images/${id}`),
  registerImage: (input: VMImageInput) => request<VMImage>("/api/v1/images", {
    method: "POST",
    body: JSON.stringify(input),
  }),
  refreshImage: (id: number) => request<VMImage>(`/api/v1/images/${id}/refresh`, { method: "POST" }),
  deleteImage: (id: number) => request<void>(`/api/v1/images/${id}`, { method: "DELETE" }),
  settings: () => request<Settings>("/api/v1/settings"),
  updateSettings: (input: SettingsUpdateInput) => request<Settings>("/api/v1/settings", {
    method: "PUT",
    body: JSON.stringify(input),
  }),
  updateAuditRetention: (days: number) => request<Settings>("/api/v1/settings/audit-retention", {
    method: "PUT",
    body: JSON.stringify({ days }),
  }),
};
