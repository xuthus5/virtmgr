import { lazy, Suspense, useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Code2,
  Copy,
  FileCode2,
  Network as NetworkIcon,
  Package,
  Settings2,
  Terminal,
  UserRound,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  cloudInitCombinedByteLength,
  cloudInitDraftIssues,
  cloudInitNetworkConfigIssues,
  cloudInitNetworkDraftFromNetwork,
  cloudInitNetworkIssues,
  emptyCloudInitDraft,
  emptyCloudInitNetworkDraft,
  maxCloudInitBytes,
  parseCloudInitUserData,
  parseNetworkConfig,
  serializeCloudInit,
  serializeNetworkConfig,
  type CloudInitDraft,
  type CloudInitNetworkDraft,
  type CloudInitNetworkSource,
} from "@/features/cloud-init/cloud-init-model";
import { cn } from "@/lib/utils";

import { i18nT, punctuation, i18nTN } from "@/i18n";
const YAMLCodeEditor = lazy(() =>
  import("@/components/code/xml-code-editor").then((module) => ({ default: module.XMLCodeEditor })),
);

type CloudInitEditorProps = {
  value: string;
  onChange: (value: string) => void;
  networkConfig?: string;
  onNetworkConfigChange?: (value: string) => void;
  vendorData?: string;
  onVendorDataChange?: (value: string) => void;
  disabled?: boolean;
  prefix?: string;
  className?: string;
  network?: CloudInitNetworkSource;
};

function initialEditorState(value: string): { mode: "visual" | "source"; draft: CloudInitDraft } {
  const parsed = parseCloudInitUserData(value);
  const visualMode = parsed.visualizable && parsed.unsupported.length === 0;
  return {
    mode: visualMode ? "visual" : "source",
    draft: parsed.visualizable ? parsed.draft : { ...emptyCloudInitDraft },
  };
}

function initialNetworkDraft(networkConfig: string, network?: CloudInitNetworkSource): CloudInitNetworkDraft {
  const parsed = parseNetworkConfig(networkConfig);
  if (parsed.visualizable) return parsed.draft;
  if (network) return cloudInitNetworkDraftFromNetwork(network);
  return { ...emptyCloudInitNetworkDraft };
}

function networkSummary(network: CloudInitNetworkSource): string {
  const parts: string[] = [];
  for (const address of network.addresses) {
    const family = address.family === "ipv4" ? "IPv4" : "IPv6";
    const method = address.family === "ipv6" && address.ipv6Mode === "slaac"
      ? "SLAAC"
      : address.dhcpEnabled || address.dhcpStart
        ? "DHCP"
        : i18nT("cloud-init.m-718a1060");
    parts.push(`${family} ${address.address}/${address.prefix} · ${method}`);
  }
  if (network.mtu) parts.push(`MTU ${network.mtu}`);
  return parts.length ? parts.join(punctuation("clause")) : i18nT("cloud-init.m-5a255979");
}

export function CloudInitEditor({ value, onChange, networkConfig = "", onNetworkConfigChange, vendorData = "", onVendorDataChange, disabled = false, prefix = "cloud-init", className, network }: CloudInitEditorProps) {
  const initialState = useMemo(() => initialEditorState(value), []); // Initialize once; external edits are synchronized below.
  const [mode, setMode] = useState<"visual" | "source">(initialState.mode);
  const [draft, setDraft] = useState<CloudInitDraft>(initialState.draft);
  const [modeNotice, setModeNotice] = useState("");
  const [copied, setCopied] = useState(false);
  const [networkDraft, setNetworkDraft] = useState<CloudInitNetworkDraft>(() => initialNetworkDraft(networkConfig, network));
  const [networkNotice, setNetworkNotice] = useState("");
  const parsed = useMemo(() => parseCloudInitUserData(value), [value]);
  const preview = useMemo(() => serializeCloudInit(draft), [draft]);
  const issues = cloudInitDraftIssues(draft);
  const networkBytes = networkConfig ? new TextEncoder().encode(networkConfig).length : 0;
  const combinedBytes = cloudInitCombinedByteLength(value, networkConfig, vendorData);
  const tooLarge = combinedBytes > maxCloudInitBytes;
  const networkPreview = useMemo(() => serializeNetworkConfig(networkDraft), [networkDraft]);
  const networkIssues = cloudInitNetworkIssues(networkDraft, network);
  const networkConfigIssues = cloudInitNetworkConfigIssues(networkConfig, network);

  useEffect(() => {
    if (parsed.visualizable) setDraft(parsed.draft);
  }, [parsed]);

  useEffect(() => {
    const parsedNetwork = parseNetworkConfig(networkConfig);
    if (parsedNetwork.visualizable) setNetworkDraft(parsedNetwork.draft);
  }, [networkConfig]);

  useEffect(() => {
    if (networkConfig.trim() || !network) return;
    setNetworkDraft(cloudInitNetworkDraftFromNetwork(network));
  }, [network, networkConfig]);

  function updateDraft<K extends keyof CloudInitDraft>(key: K, nextValue: CloudInitDraft[K]) {
    const next = { ...draft, [key]: nextValue };
    setDraft(next);
    onChange(serializeCloudInit(next));
    setModeNotice("");
  }

  function updateNetworkDraft<K extends keyof CloudInitNetworkDraft>(key: K, nextValue: CloudInitNetworkDraft[K]) {
    setNetworkDraft((current) => ({ ...current, [key]: nextValue }));
    setNetworkNotice("");
  }

  function fillNetworkFromSource() {
    if (!network || !onNetworkConfigChange) return;
    const next = cloudInitNetworkDraftFromNetwork(network);
    const nextIssues = cloudInitNetworkIssues(next, network);
    setNetworkDraft(next);
    if (nextIssues.length) {
      setNetworkNotice(i18nT("cloud-init.m-aa5999a7", { p0: (network.name) }));
      return;
    }
    onNetworkConfigChange(serializeNetworkConfig(next));
    setNetworkNotice(i18nT("cloud-init.m-094d7e50", { p0: (network.name) }));
  }

  function showVisualEditor() {
    if (disabled) return;
    if (!parsed.visualizable) {
      setModeNotice(parsed.error || i18nT("cloud-init.m-0a0620eb"));
      return;
    }
    setDraft(parsed.draft);
    setMode("visual");
    setModeNotice(parsed.unsupported.length
      ? i18nT("cloud-init.m-fac2eefd", { p0: (parsed.unsupported.join("、")) })
      : "");
  }

  async function copyYAML() {
    const content = mode === "visual" ? preview : value;
    try {
      await navigator.clipboard.writeText(content);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    } catch {
      setCopied(false);
    }
  }

  const toggleClass = "flex items-center gap-2 rounded-md border bg-card px-3 py-2 text-xs text-foreground";

  return (
    <section className={cn("overflow-hidden rounded-xl border bg-card shadow-sm", className)} data-testid={`${prefix}-editor`}>
      <div className="flex flex-col gap-3 border-b bg-muted/25 p-3 sm:flex-row sm:flex-wrap sm:items-start sm:p-4">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <FileCode2 className="h-4 w-4 text-primary" />
            <h4 className="text-sm font-semibold">{i18nT("cloud-init.m-d9fc8d13")}</h4>
            <Badge variant="outline">NoCloud user-data</Badge>
            <Badge variant={tooLarge ? "destructive" : "secondary"}>{combinedBytes} / 64 KiB</Badge>
          </div>
          <p className="mt-1 text-xs text-muted-foreground">{i18nT("cloud-init.m-76b61527")} <code className="font-mono">#cloud-config</code> {i18nT("cloud-init.m-216b7f02")}</p>
        </div>
        <div className="grid w-full grid-cols-2 rounded-lg border bg-card p-0.5 sm:inline-flex sm:w-auto" role="tablist" aria-label={i18nT("cloud-init.m-c453fe07")}>
          <button
            type="button"
            role="tab"
            aria-selected={mode === "visual"}
            data-testid={`${prefix}-mode-visual`}
            onClick={showVisualEditor}
            disabled={disabled}
            className={cn("inline-flex min-w-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors disabled:opacity-50", mode === "visual" ? "bg-primary text-primary-foreground shadow-sm" : "text-muted-foreground hover:text-foreground")}
          >
            <Settings2 className="h-3.5 w-3.5" />{i18nT("cloud-init.m-3f597833")} </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === "source"}
            data-testid={`${prefix}-mode-source`}
            onClick={() => { setMode("source"); setModeNotice(""); }}
            disabled={disabled}
            className={cn("inline-flex min-w-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors disabled:opacity-50", mode === "source" ? "bg-primary text-primary-foreground shadow-sm" : "text-muted-foreground hover:text-foreground")}
          >
            <Code2 className="h-3.5 w-3.5" />{i18nT("cloud-init.m-b3b7e8ba")} </button>
        </div>
      </div>

      {modeNotice ? (
        <div className="flex items-start gap-2 border-b border-warning/25 bg-warning/10 px-4 py-2.5 text-xs text-warning" role="status" data-testid={`${prefix}-mode-notice`}>
          <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          <span>{modeNotice}</span>
        </div>
      ) : null}

      {mode === "visual" ? (
        <div className="grid gap-4 p-3 sm:p-4 xl:grid-cols-[minmax(0,1.08fr)_minmax(20rem,0.92fr)]">
          <div className="space-y-4">
            <div className="rounded-lg border p-3.5">
              <div className="mb-3 flex items-center gap-2">
                <Package className="h-4 w-4 text-primary" />
                <div>
                  <p className="text-sm font-medium">{i18nT("cloud-init.m-73500f49")}</p>
                  <p className="text-xs text-muted-foreground">{i18nT("cloud-init.m-5ecf2a97")}</p>
                </div>
              </div>
              <div className="mb-3 flex flex-wrap gap-2">
                <label className={toggleClass}>
                  <input aria-label={i18nT("cloud-init.m-1fbf0c73")} type="checkbox" className="h-3.5 w-3.5" checked={draft.packageUpdate} onChange={(event) => updateDraft("packageUpdate", event.target.checked)} disabled={disabled} />
                  {i18nT("cloud-init.m-04dc0b1b")} </label>
                <label className={toggleClass}>
                  <input aria-label={i18nT("cloud-init.m-662873c7")} type="checkbox" className="h-3.5 w-3.5" checked={draft.packageUpgrade} onChange={(event) => updateDraft("packageUpgrade", event.target.checked)} disabled={disabled} />
                  {i18nT("cloud-init.m-7949e5f0")} </label>
                <label className={toggleClass}>
                  <input aria-label={i18nT("cloud-init.m-7a1968d3")} type="checkbox" className="h-3.5 w-3.5" checked={draft.packageRebootIfRequired} onChange={(event) => updateDraft("packageRebootIfRequired", event.target.checked)} disabled={disabled} />
                  {i18nT("cloud-init.m-971050fa")} </label>
              </div>
              <div className="space-y-2">
                <Label htmlFor={`${prefix}-packages`}>{i18nT("cloud-init.m-fab747c8")}</Label>
                <Textarea
                  id={`${prefix}-packages`}
                  data-testid={`${prefix}-packages`}
                  value={draft.packages}
                  onChange={(event) => updateDraft("packages", event.target.value)}
                  placeholder={"nginx\ncurl\ntmux"}
                  rows={3}
                  spellCheck={false}
                  disabled={disabled}
                  className="font-mono text-xs"
                />
                <p className="text-xs text-muted-foreground">{i18nT("cloud-init.m-b7994b74")} <code className="font-mono">packages</code>{punctuation("sentence")}</p>
              </div>
            </div>

            <div className="rounded-lg border p-3.5">
              <div className="mb-3 flex items-center gap-2">
                <Terminal className="h-4 w-4 text-primary" />
                <div>
                  <p className="text-sm font-medium">{i18nT("cloud-init.m-071d0a1d")}</p>
                  <p className="text-xs text-muted-foreground">{i18nT("cloud-init.m-2a1aacde")}</p>
                </div>
              </div>
              <Textarea
                aria-label={i18nT("cloud-init.m-ec630e92")}
                data-testid={`${prefix}-runcmd`}
                value={draft.runcmd}
                onChange={(event) => updateDraft("runcmd", event.target.value)}
                placeholder={"systemctl enable --now nginx\necho \"cloud-init completed\" | tee /var/log/virtmgr-cloud-init.log"}
                rows={5}
                spellCheck={false}
                disabled={disabled}
                className="font-mono text-xs"
              />
            </div>

            <div className="rounded-lg border p-3.5">
              <div className="mb-3 flex items-center gap-2">
                <Settings2 className="h-4 w-4 text-primary" />
                <div>
                  <p className="text-sm font-medium">{i18nT("cloud-init.m-746f0466")}</p>
                  <p className="text-xs text-muted-foreground">{i18nT("cloud-init.m-a7982e5a")}</p>
                </div>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor={`${prefix}-timezone`}>{i18nT("cloud-init.m-fb2a23dc")}</Label>
                  <Input id={`${prefix}-timezone`} data-testid={`${prefix}-timezone`} value={draft.timezone} onChange={(event) => updateDraft("timezone", event.target.value)} placeholder="Asia/Shanghai" disabled={disabled} />
                </div>
                <div className="space-y-2">
                  <Label htmlFor={`${prefix}-locale`}>Locale</Label>
                  <Input id={`${prefix}-locale`} data-testid={`${prefix}-locale`} value={draft.locale} onChange={(event) => updateDraft("locale", event.target.value)} placeholder="zh_CN.UTF-8" disabled={disabled} />
                </div>
              </div>
            </div>

            <div className="rounded-lg border p-3.5">
              <label className="flex items-start gap-3 text-sm">
                <input
                  aria-label={i18nT("cloud-init.m-05296637")}
                  data-testid={`${prefix}-create-user`}
                  type="checkbox"
                  className="mt-0.5 h-4 w-4"
                  checked={draft.createUser}
                  onChange={(event) => updateDraft("createUser", event.target.checked)}
                  disabled={disabled}
                />
                <span>
                  <span className="flex items-center gap-1.5 font-medium"><UserRound className="h-4 w-4 text-primary" />{i18nT("cloud-init.m-a44f1a2d")}</span>
                  <span className="mt-0.5 block text-xs text-muted-foreground">{i18nT("cloud-init.m-51a62fef")}</span>
                </span>
              </label>
              {draft.createUser ? (
                <div className="mt-3 grid gap-3 border-t pt-3 sm:grid-cols-2">
                  <div className="space-y-2">
                    <Label htmlFor={`${prefix}-username`}>{i18nT("common.m-a1aaf352")}</Label>
                    <Input id={`${prefix}-username`} data-testid={`${prefix}-username`} value={draft.username} onChange={(event) => updateDraft("username", event.target.value)} placeholder="deploy" disabled={disabled} />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor={`${prefix}-groups`}>{i18nT("cloud-init.m-28d40f73")}</Label>
                    <Input id={`${prefix}-groups`} data-testid={`${prefix}-groups`} value={draft.groups} onChange={(event) => updateDraft("groups", event.target.value)} placeholder="sudo, docker" disabled={disabled} />
                  </div>
                  <div className="space-y-2 sm:col-span-2">
                    <Label htmlFor={`${prefix}-shell`}>Shell</Label>
                    <Input id={`${prefix}-shell`} data-testid={`${prefix}-shell`} value={draft.shell} onChange={(event) => updateDraft("shell", event.target.value)} placeholder="/bin/bash" disabled={disabled} />
                  </div>
                  <div className="space-y-2 sm:col-span-2">
                    <Label htmlFor={`${prefix}-ssh-keys`}>{i18nT("common.m-67d0acf3")}</Label>
                    <Textarea
                      id={`${prefix}-ssh-keys`}
                      data-testid={`${prefix}-ssh-keys`}
                      value={draft.sshAuthorizedKeys}
                      onChange={(event) => updateDraft("sshAuthorizedKeys", event.target.value)}
                      placeholder="ssh-ed25519 AAAAC3NzaC1lZDI1NTE5AAAA... user@example"
                      rows={3}
                      spellCheck={false}
                      disabled={disabled}
                      className="font-mono text-xs"
                    />
                    <p className="text-xs text-muted-foreground">{i18nT("cloud-init.m-8ff11aa1")} <code className="font-mono">users[0].ssh_authorized_keys</code>{punctuation("sentence")}</p>
                  </div>
                </div>
              ) : null}
            </div>

            {issues.length ? (
              <div className="rounded-md border border-destructive/30 bg-destructive/5 px-3 py-2 text-xs text-destructive" role="alert">
                {issues.map((issue) => <p key={issue}>{issue}</p>)}
              </div>
            ) : null}
          </div>

          <aside className="flex min-h-[18rem] flex-col overflow-hidden rounded-lg border border-slate-800 bg-slate-950 text-slate-100 sm:min-h-[26rem]">
            <div className="flex items-center gap-2 border-b border-slate-800 px-3 py-2">
              <Code2 className="h-4 w-4 text-sky-300" />
              <p className="text-xs font-medium">{i18nT("cloud-init.m-7543134d")}</p>
              <Badge variant="outline" className="ml-auto border-slate-700 text-slate-300">cloud-config</Badge>
              <Button type="button" variant="ghost" size="icon-sm" className="text-slate-300 hover:bg-slate-800 hover:text-white" title={i18nT("cloud-init.m-ee687b14")} aria-label={i18nT("cloud-init.m-26978fff")} onClick={() => void copyYAML()}>
                {copied ? <CheckCircle2 className="h-3.5 w-3.5 text-emerald-300" /> : <Copy className="h-3.5 w-3.5" />}
              </Button>
            </div>
            <pre data-testid={`${prefix}-preview`} className="min-h-0 flex-1 overflow-auto p-3 font-mono text-[11px] leading-relaxed text-slate-200">{preview}</pre>
          </aside>
        </div>
      ) : (
        <div className="space-y-3 p-3 sm:p-4">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant={parsed.cloudConfig ? "secondary" : "outline"}>{parsed.cloudConfig ? "#cloud-config" : i18nT("cloud-init.m-92d2ace2")}</Badge>
            {parsed.cloudConfig && parsed.syntaxValid ? <Badge variant="success"><CheckCircle2 className="h-3 w-3" />{i18nT("cloud-init.m-88739244")}</Badge> : null}
            {parsed.cloudConfig && !parsed.syntaxValid ? <Badge variant="destructive"><AlertTriangle className="h-3 w-3" />{i18nT("cloud-init.m-ae8a94fb")}</Badge> : null}
            {!parsed.cloudConfig ? <span className="text-xs text-muted-foreground">{i18nT("cloud-init.m-a8de6d24")}</span> : null}
            <Button type="button" variant="ghost" size="sm" className="ml-auto" onClick={() => void copyYAML()}>
              {i18nTN("common.m-a4f91f18", { p0: (copied ? <CheckCircle2 className="h-3.5 w-3.5 text-success" /> : <Copy className="h-3.5 w-3.5" />) })} </Button>
          </div>
          <div className="h-[22rem] overflow-hidden rounded-lg border sm:h-[28rem]" data-testid={`${prefix}-source-shell`}>
            <Suspense fallback={<div className="grid h-full place-items-center text-xs text-muted-foreground">{i18nT("cloud-init.m-6d2e530b")}</div>}>
              <YAMLCodeEditor
                value={value}
                onChange={onChange}
                readOnly={disabled}
                ariaLabel={i18nT("cloud-init.m-2efc0912")}
                testId={`${prefix}-yaml-editor`}
                language="yaml"
                className="h-full"
              />
            </Suspense>
          </div>
          {parsed.error && parsed.cloudConfig ? <p className="rounded-md border border-destructive/30 bg-destructive/5 px-3 py-2 text-xs text-destructive" role="alert">{parsed.error}</p> : null}
          {parsed.unsupported.length ? (
            <p className="rounded-md border border-warning/30 bg-warning/5 px-3 py-2 text-xs text-warning" data-testid={`${prefix}-unsupported`}>
              {i18nT("cloud-init.m-ac7e3bf7")}<span className="font-mono">{parsed.unsupported.join(", ")}</span>{i18nT("cloud-init.m-e4999b16")} </p>
          ) : null}
          <p className="text-xs text-muted-foreground">{i18nT("cloud-init.m-40b8063e")}</p>
        </div>
      )}

      {onNetworkConfigChange || onVendorDataChange ? (
        <div className="space-y-4 border-t bg-muted/10 p-3 sm:p-4" data-testid={`${prefix}-network-vendor`}>
          <div className="flex items-start gap-2">
            <NetworkIcon className="mt-0.5 h-4 w-4 text-primary" />
            <div>
              <p className="text-sm font-medium">{i18nT("cloud-init.m-4d9c5ea4")}</p>
              <p className="text-xs text-muted-foreground">{i18nT("cloud-init.m-b6fdbbb5")} <code className="font-mono">network-config</code>{i18nT("cloud-init.m-1ebd12c2")}</p>
            </div>
          </div>
          {onNetworkConfigChange ? (
            <div className="space-y-3 rounded-lg border bg-card p-3">
              {network ? (
                <div className="flex flex-col gap-2 rounded-md border bg-muted/25 p-2.5 sm:flex-row sm:items-center" data-testid={`${prefix}-network-source`}>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant="outline">{i18nT("cloud-init.m-cab332d5")}</Badge>
                      <span className="text-xs font-medium">{network.name}</span>
                    </div>
                    <p className="mt-1 break-words text-[11px] text-muted-foreground">{networkSummary(network)}</p>
                  </div>
                  <Button type="button" size="sm" variant="outline" className="w-full shrink-0 sm:w-auto" disabled={disabled} onClick={fillNetworkFromSource} data-testid={`${prefix}-network-fill-source`}>{i18nT("cloud-init.m-110ad6bc")}</Button>
                </div>
              ) : null}
              <div className="flex flex-wrap items-center gap-2">
                <Label>{i18nT("common.m-8f26543d")}</Label>
                {(["disabled", "dhcp", "static"] as const).map((networkMode) => (
                  <Button key={networkMode} type="button" size="sm" variant={networkDraft.mode === networkMode ? "default" : "outline"} disabled={disabled} onClick={() => updateNetworkDraft("mode", networkMode)}>
                    {networkMode === "disabled" ? i18nT("cloud-init.m-d8722d4f") : networkMode === "dhcp" ? "DHCP" : i18nT("cloud-init.m-718a1060")}
                  </Button>
                ))}
              </div>
              {networkDraft.mode !== "disabled" ? (
                <div className="grid gap-3 md:grid-cols-2">
                  <div className="space-y-1.5"><Label htmlFor={`${prefix}-network-interface`}>{i18nT("cloud-init.m-eb55f535")}</Label><Input id={`${prefix}-network-interface`} value={networkDraft.interface} onChange={(event) => updateNetworkDraft("interface", event.target.value)} disabled={disabled} placeholder="ens3" /></div>
                  <div className="space-y-1.5"><Label htmlFor={`${prefix}-network-mtu`}>{i18nT("cloud-init.m-dace0193")}</Label><Input id={`${prefix}-network-mtu`} data-testid={`${prefix}-network-mtu`} inputMode="numeric" value={networkDraft.mtu ?? ""} onChange={(event) => updateNetworkDraft("mtu", event.target.value)} disabled={disabled} placeholder="1500" /></div>
                  {networkDraft.mode === "dhcp" ? (
                    <>
                      <div className="space-y-1.5">
                        <Label htmlFor={`${prefix}-network-ipv4-mode`}>{i18nT("cloud-init.m-ed688b92")}</Label>
                        <select id={`${prefix}-network-ipv4-mode`} data-testid={`${prefix}-network-ipv4-mode`} value={networkDraft.ipv4Mode ?? "dhcp"} onChange={(event) => updateNetworkDraft("ipv4Mode", event.target.value as "off" | "dhcp")} disabled={disabled} className="h-9 w-full rounded-md border border-input bg-card px-3 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50">
                          <option value="dhcp">DHCPv4</option>
                          <option value="off">{i18nT("common.m-6c14bd7f")}</option>
                        </select>
                      </div>
                      <div className="space-y-1.5">
                        <Label htmlFor={`${prefix}-network-ipv6-mode`}>{i18nT("cloud-init.m-e67ddbcc")}</Label>
                        <select id={`${prefix}-network-ipv6-mode`} data-testid={`${prefix}-network-ipv6-mode`} value={networkDraft.ipv6Mode ?? "dhcpv6"} onChange={(event) => updateNetworkDraft("ipv6Mode", event.target.value as "off" | "dhcpv6" | "slaac")} disabled={disabled} className="h-9 w-full rounded-md border border-input bg-card px-3 text-sm shadow-sm focus:outline-none focus:ring-2 focus:ring-ring disabled:opacity-50">
                          <option value="dhcpv6">{i18nT("common.m-4628e6e8")}</option>
                          <option value="slaac">{i18nT("cloud-init.m-4ea4d865")}</option>
                          <option value="off">{i18nT("common.m-6c14bd7f")}</option>
                        </select>
                      </div>
                    </>
                  ) : null}
                  <div className="space-y-1.5"><Label htmlFor={`${prefix}-network-dns`}>{i18nT("cloud-init.m-4818a762")}</Label><Input id={`${prefix}-network-dns`} value={networkDraft.dnsServers} onChange={(event) => updateNetworkDraft("dnsServers", event.target.value)} disabled={disabled} placeholder="1.1.1.1, 2606:4700:4700::1111" /></div>
                  {networkDraft.mode === "static" ? (
                    <>
                      <div className="space-y-1.5"><Label htmlFor={`${prefix}-ipv4-address`}>{i18nT("cloud-init.m-21e7ec2b")}</Label><Input id={`${prefix}-ipv4-address`} value={networkDraft.ipv4Address} onChange={(event) => updateNetworkDraft("ipv4Address", event.target.value)} disabled={disabled} placeholder="192.0.2.10/24" /></div>
                      <div className="space-y-1.5"><Label htmlFor={`${prefix}-ipv4-gateway`}>{i18nT("cloud-init.m-935d3599")}</Label><Input id={`${prefix}-ipv4-gateway`} value={networkDraft.ipv4Gateway} onChange={(event) => updateNetworkDraft("ipv4Gateway", event.target.value)} disabled={disabled} placeholder="192.0.2.1" /></div>
                      <div className="space-y-1.5"><Label htmlFor={`${prefix}-ipv6-address`}>{i18nT("cloud-init.m-3cfed839")}</Label><Input id={`${prefix}-ipv6-address`} value={networkDraft.ipv6Address} onChange={(event) => updateNetworkDraft("ipv6Address", event.target.value)} disabled={disabled} placeholder="2001:db8::10/64" /></div>
                      <div className="space-y-1.5"><Label htmlFor={`${prefix}-ipv6-gateway`}>{i18nT("cloud-init.m-38e3f073")}</Label><Input id={`${prefix}-ipv6-gateway`} value={networkDraft.ipv6Gateway} onChange={(event) => updateNetworkDraft("ipv6Gateway", event.target.value)} disabled={disabled} placeholder="2001:db8::1" /></div>
                    </>
                  ) : null}
                </div>
              ) : null}
              {networkNotice ? <p className="rounded-md border border-success/25 bg-success/5 px-3 py-2 text-xs text-success" role="status" data-testid={`${prefix}-network-notice`}>{networkNotice}</p> : null}
              {networkIssues.length ? <div className="rounded-md border border-destructive/30 bg-destructive/5 px-3 py-2 text-xs text-destructive" role="alert">{networkIssues.map((issue) => <p key={issue}>{issue}</p>)}</div> : null}
              {networkDraft.mode !== "disabled" ? <pre className="max-h-56 overflow-auto rounded-md bg-slate-950 p-3 font-mono text-[11px] text-slate-200" data-testid={`${prefix}-network-preview`}>{networkPreview}</pre> : null}
              <div className="flex flex-wrap items-center gap-2">
                <Button type="button" size="sm" disabled={disabled || networkIssues.length > 0} onClick={() => onNetworkConfigChange(networkPreview)}>{i18nT("cloud-init.m-86f27143")}</Button>
                {networkConfig ? <Button type="button" size="sm" variant="outline" disabled={disabled} onClick={() => { updateNetworkDraft("mode", "disabled"); onNetworkConfigChange(""); }}>{i18nT("cloud-init.m-52f24f5e")}</Button> : null}
                <span className="text-xs text-muted-foreground">{networkBytes} bytes</span>
              </div>
              {networkConfigIssues.length ? <div className="rounded-md border border-destructive/30 bg-destructive/5 px-3 py-2 text-xs text-destructive" role="alert" data-testid={`${prefix}-network-config-issues`}>{networkConfigIssues.map((issue) => <p key={issue}>{issue}</p>)}</div> : null}
              <Textarea aria-label="Cloud-init network-config YAML" data-testid={`${prefix}-network-config`} value={networkConfig} onChange={(event) => onNetworkConfigChange(event.target.value)} disabled={disabled} rows={5} spellCheck={false} className="font-mono text-xs" placeholder={i18nT("cloud-init.m-9cd68e5b")} />
            </div>
          ) : null}
          {onVendorDataChange ? (
            <div className="space-y-2 rounded-lg border bg-card p-3">
              <Label htmlFor={`${prefix}-vendor-data`}>{i18nT("cloud-init.m-95bbad1b")}</Label>
              <Textarea id={`${prefix}-vendor-data`} data-testid={`${prefix}-vendor-data`} value={vendorData} onChange={(event) => onVendorDataChange(event.target.value)} disabled={disabled} rows={4} spellCheck={false} className="font-mono text-xs" placeholder={i18nT("cloud-init.m-17204768")} />
              <p className="text-xs text-muted-foreground">{i18nT("cloud-init.m-bfc70d73", { p0: (vendorData ? new TextEncoder().encode(vendorData).length : 0) })}</p>
            </div>
          ) : null}
        </div>
      ) : null}

      {tooLarge ? <p className="border-t border-destructive/25 bg-destructive/5 px-4 py-2 text-xs text-destructive" role="alert">{i18nT("cloud-init.m-d9a2fa94")}</p> : null}
    </section>
  );
}
