import type { FormEventHandler } from "react";
import { AlertTriangle, LoaderCircle, Pencil } from "lucide-react";
import type { VirtualNetwork } from "@/api/types";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { NetworkEditFormState } from "@/features/networks/network-edit-model";

import { i18nT, parenthesize, i18nTN } from "@/i18n";
export function NetworkEditCard({ target, form, error, pending, onChange, onSubmit, onCancel }: {
  target: VirtualNetwork;
  form: NetworkEditFormState;
  error: string;
  pending: boolean;
  onChange: <K extends keyof NetworkEditFormState>(key: K, value: NetworkEditFormState[K]) => void;
  onSubmit: FormEventHandler<HTMLFormElement>;
  onCancel: () => void;
}) {
  return <Card className="mb-4">
    <CardHeader>
      <CardTitle>{i18nT("networks.m-e77aaaee", { p0: (target.name) })}</CardTitle>
      <CardDescription>{i18nT("networks.m-b065d197")}</CardDescription>
    </CardHeader>
    <CardContent>
      <form id="network-edit-form" data-testid="network-edit-form" onSubmit={onSubmit} className="space-y-4">
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          <div className="space-y-2">
            <Label htmlFor="network-edit-name">{i18nT("common.m-e290dbc9")}</Label>
            <Input id="network-edit-name" value={target.name} readOnly disabled className="font-mono" />
          </div>
          <div className="space-y-2">
            <Label htmlFor="network-edit-mode">{i18nT("common.m-8f26543d")}</Label>
            <select id="network-edit-mode" value={form.mode} onChange={(event) => onChange("mode", event.target.value as NetworkEditFormState["mode"])} disabled={pending} className="flex h-9 w-full rounded-md border border-input bg-card px-3 py-1 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1 disabled:opacity-50">
              <option value="nat">{i18nT("networks.m-22e82e2e")}</option>
              <option value="isolated">{i18nT("networks.m-154a1d0e")}</option>
              <option value="bridge">{i18nT("networks.m-079ee23b")}</option>
            </select>
          </div>
          {form.mode === "bridge" ? (
            <div className="space-y-2">
              <Label htmlFor="network-edit-bridge">{i18nT("networks.m-11a2e026")}</Label>
              <Input id="network-edit-bridge" data-testid="network-edit-bridge" list="network-bridge-options" value={form.bridge} onChange={(event) => onChange("bridge", event.target.value)} placeholder="br0" required disabled={pending} autoComplete="off" />
            </div>
          ) : (
            <div className="space-y-2">
              <Label htmlFor="network-edit-subnet">{i18nT("networks.m-830932b6")}</Label>
              <Input id="network-edit-subnet" data-testid="network-edit-subnet" value={form.subnet} onChange={(event) => onChange("subnet", event.target.value)} placeholder={i18nT("networks.m-86328b65")} disabled={pending} />
            </div>
          )}
          <div className="flex flex-col justify-end gap-2 pb-1 text-sm">
            <label className="flex items-center gap-2">
              <input type="checkbox" className="h-4 w-4" checked={form.autostart} onChange={(event) => onChange("autostart", event.target.checked)} disabled={pending} />
              {i18nT("common.m-8cbccd92")} </label>
          </div>
          {form.mode !== "bridge" ? (
            <>
              <div className="space-y-2">
                <Label htmlFor="network-edit-dhcp-start">{i18nT("networks.m-091e04c0")}</Label>
                <Input id="network-edit-dhcp-start" value={form.dhcpStart} onChange={(event) => onChange("dhcpStart", event.target.value)} placeholder="10.20.30.10" disabled={pending} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="network-edit-dhcp-end">{i18nT("networks.m-236172b3")}</Label>
                <Input id="network-edit-dhcp-end" value={form.dhcpEnd} onChange={(event) => onChange("dhcpEnd", event.target.value)} placeholder="10.20.30.200" disabled={pending} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="network-edit-mtu">{i18nT("networks.m-c26d51eb")}</Label>
                <Input id="network-edit-mtu" data-testid="network-edit-mtu" type="number" min={576} max={9000} value={form.mtu} onChange={(event) => onChange("mtu", event.target.value)} placeholder={i18nT("common.m-c8d09cf9")} disabled={pending} />
                <p className="text-[11px] text-muted-foreground">{i18nT("networks.m-53ad98d1")}</p>
              </div>
              <div className="space-y-2 md:col-span-2 xl:col-span-4">
                <div className="rounded-md border border-dashed bg-muted/20 p-3">
                  <div className="mb-3 space-y-1">
                    <p className="text-xs font-medium">{i18nT("networks.m-8b5af89d")}</p>
                    <p className="text-[11px] text-muted-foreground">{i18nT("networks.m-d2f7b4af")}</p>
                  </div>
                  <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
                    <div className="space-y-2">
                      <Label htmlFor="network-edit-ipv6-subnet">{i18nT("networks.m-a633164e")}</Label>
                      <Input id="network-edit-ipv6-subnet" data-testid="network-edit-ipv6-subnet" value={form.ipv6Subnet} onChange={(event) => onChange("ipv6Subnet", event.target.value)} placeholder="fd00:20:30::/64" disabled={pending} />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="network-edit-ipv6-mode">{i18nT("networks.m-5175252a")}</Label>
                      <select id="network-edit-ipv6-mode" data-testid="network-edit-ipv6-mode" value={form.ipv6Mode} onChange={(event) => onChange("ipv6Mode", event.target.value as NetworkEditFormState["ipv6Mode"])} disabled={pending || !form.ipv6Subnet.trim()} className="flex h-9 w-full rounded-md border border-input bg-card px-3 py-1 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1 disabled:opacity-50">
                        <option value="dhcpv6">{i18nT("common.m-4628e6e8")}</option>
                        <option value="slaac">SLAAC / RA{parenthesize("/64")}</option>
                      </select>
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="network-edit-ipv6-dhcp-start">{i18nT("networks.m-ce916a79")}</Label>
                      <Input id="network-edit-ipv6-dhcp-start" value={form.ipv6DhcpStart} onChange={(event) => onChange("ipv6DhcpStart", event.target.value)} placeholder={i18nT("networks.m-08eb3ce5")} disabled={pending || form.ipv6Mode !== "dhcpv6" || !form.ipv6Subnet.trim()} />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="network-edit-ipv6-dhcp-end">{i18nT("networks.m-a7aad369")}</Label>
                      <Input id="network-edit-ipv6-dhcp-end" value={form.ipv6DhcpEnd} onChange={(event) => onChange("ipv6DhcpEnd", event.target.value)} placeholder={i18nT("networks.m-08eb3ce5")} disabled={pending || form.ipv6Mode !== "dhcpv6" || !form.ipv6Subnet.trim()} />
                    </div>
                  </div>
                  <div className="mt-3 flex flex-wrap items-center gap-x-6 gap-y-2 text-sm">
                    <label className="flex items-center gap-2">
                      <input type="checkbox" data-testid="network-edit-nat-ipv6" className="h-4 w-4" checked={form.natIpv6} onChange={(event) => onChange("natIpv6", event.target.checked)} disabled={pending || form.mode !== "nat" || !form.ipv6Subnet.trim()} />
                      {i18nT("networks.m-e29ebbbd")} </label>
                    <span className="text-[11px] text-muted-foreground">{i18nT("networks.m-10a8d19d")}</span>
                  </div>
                </div>
              </div>
              <div className="space-y-2 md:col-span-2 xl:col-span-4">
                <div className="grid gap-3 rounded-md border bg-muted/10 p-3 md:grid-cols-2">
                  <div className="space-y-2">
                    <Label htmlFor="network-edit-dns-domain">{i18nT("networks.m-6840cc3f")}</Label>
                    <Input id="network-edit-dns-domain" data-testid="network-edit-dns-domain" value={form.dnsDomain} onChange={(event) => onChange("dnsDomain", event.target.value)} placeholder="lab.example.com" disabled={pending} />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="network-edit-dns-servers">{i18nT("networks.m-72e94f3f")}</Label>
                    <Input id="network-edit-dns-servers" data-testid="network-edit-dns-servers" value={form.dnsServers} onChange={(event) => onChange("dnsServers", event.target.value)} placeholder="1.1.1.1, 2606:4700:4700::1111" disabled={pending} className="font-mono" />
                  </div>
                </div>
              </div>
            </>
          ) : null}
        </div>
        {error ? (
          <p className="flex items-center gap-2 rounded-md border border-destructive/30 bg-destructive/5 px-3 py-2 text-xs text-destructive" role="alert" data-testid="network-edit-error">
            <AlertTriangle className="h-3.5 w-3.5" />{error}
          </p>
        ) : null}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs text-muted-foreground">{form.mode === "bridge" ? i18nT("networks.m-ac1dfb9d") : i18nT("networks.m-8b3b251e")}</p>
          <div className="flex items-center gap-2">
            <Button type="button" variant="ghost" size="sm" disabled={pending} onClick={onCancel}>{i18nT("common.m-4d0b4688")}</Button>
            <Button type="submit" size="sm" data-testid="network-edit-submit" disabled={pending}>
              {i18nTN("networks.m-1b43605f", { p0: (pending ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Pencil className="h-4 w-4" />) })} </Button>
          </div>
        </div>
      </form>
    </CardContent>
  </Card>;
}
