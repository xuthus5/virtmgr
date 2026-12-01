import { useState, type FormEvent } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Check, Copy, ExternalLink, KeyRound, LoaderCircle, Plus, ShieldAlert, Trash2 } from "lucide-react";
import { ApiError, api, openapiUrl } from "@/api/client";
import type { APIToken, APITokenCreated, APITokenScope } from "@/api/types";
import { AlertDialog, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { apiTokensQueryKey, useAPITokensQuery } from "@/features/settings/use-api-tokens-query";

import { currentLocale, i18nT, i18nTN } from "@/i18n";
const dateFormatter = new Intl.DateTimeFormat(currentLocale(), {
  year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hour12: false,
});

function formatDate(value?: string) {
  if (!value) return "-";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : dateFormatter.format(date);
}

function tokenState(token: APIToken) {
  if (token.revokedAt) return { label: i18nT("settings.m-61063ba8"), variant: "secondary" as const };
  if (token.expired) return { label: i18nT("common.m-1354374f"), variant: "destructive" as const };
  return { label: i18nT("settings.m-ad385d38"), variant: "success" as const };
}

function tokenError(cause: unknown, fallback: string) {
  return cause instanceof ApiError ? cause.message : fallback;
}

export function APITokensCard() {
  const queryClient = useQueryClient();
  const query = useAPITokensQuery();
  const [formOpen, setFormOpen] = useState(false);
  const [name, setName] = useState("");
  const [scope, setScope] = useState<APITokenScope>("read");
  const [expiresInDays, setExpiresInDays] = useState("90");
  const [created, setCreated] = useState<APITokenCreated | null>(null);
  const [notice, setNotice] = useState<{ tone: "success" | "error"; text: string } | null>(null);
  const [copied, setCopied] = useState(false);
  const [revokeTarget, setRevokeTarget] = useState<APIToken | null>(null);

  const createMutation = useMutation({
    mutationFn: api.createAPIToken,
    onSuccess: (result) => {
      setCreated(result);
      setCopied(false);
      setFormOpen(false);
      setName("");
      setExpiresInDays("90");
      setNotice({ tone: "success", text: i18nT("settings.m-8cb76ad1", { p0: (result.apiToken.name) }) });
      void queryClient.invalidateQueries({ queryKey: apiTokensQueryKey });
    },
    onError: (cause) => setNotice({ tone: "error", text: tokenError(cause, i18nT("settings.m-afca98a2")) }),
  });

  const revokeMutation = useMutation({
    mutationFn: (token: APIToken) => api.revokeAPIToken(token.id),
    onSuccess: (_, token) => {
      setRevokeTarget(null);
      setNotice({ tone: "success", text: i18nT("settings.m-8e2fb1c2", { p0: (token.name) }) });
      void queryClient.invalidateQueries({ queryKey: apiTokensQueryKey });
    },
    onError: (cause) => setNotice({ tone: "error", text: tokenError(cause, i18nT("settings.m-ab5b9de1")) }),
  });

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setNotice(null);
    createMutation.mutate({ name: name.trim(), scopes: [scope], expiresInDays: Number(expiresInDays) });
  }

  async function copyToken() {
    if (!created) return;
    try {
      await navigator.clipboard.writeText(created.token);
      setCopied(true);
    } catch {
      setNotice({ tone: "error", text: i18nT("settings.m-71e936f9") });
    }
  }

  const tokens = query.data?.items ?? [];

  return (
    <Card data-testid="api-token-card">
      <CardHeader>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <CardTitle className="flex items-center gap-2"><KeyRound className="h-4 w-4 text-primary" />API Token</CardTitle>
            <CardDescription>{i18nT("settings.m-7ff9dfab")}</CardDescription>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button asChild variant="outline" size="sm"><a href={openapiUrl} target="_blank" rel="noreferrer"><ExternalLink className="h-4 w-4" />OpenAPI</a></Button>
            <Button data-testid="api-token-create-toggle" size="sm" onClick={() => { setFormOpen((current) => !current); setCreated(null); setNotice(null); }}><Plus className="h-4 w-4" />{i18nT("settings.m-fde5551f")}</Button>
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex items-start gap-2 rounded-md border border-warning/35 bg-warning/10 px-3 py-2 text-xs text-warning">
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
          <p>{i18nT("settings.m-e0522a29")}</p>
        </div>

        {created ? (
          <div className="space-y-2 rounded-md border border-success/35 bg-success/5 p-3" data-testid="api-token-created-panel">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-sm font-medium">{i18nT("settings.m-bd6c6376", { p0: (created.apiToken.name) })}</p>
              <Badge variant="warning">{i18nT("settings.m-8440afb3")}</Badge>
            </div>
            <div className="flex flex-col gap-2 sm:flex-row">
              <code data-testid="api-token-secret" className="min-w-0 flex-1 overflow-x-auto rounded-md border bg-background px-3 py-2 font-mono text-xs">{created.token}</code>
              <Button type="button" variant="outline" data-testid="api-token-copy" onClick={() => void copyToken()}>{copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}{copied ? i18nT("settings.m-e381a576") : i18nT("settings.m-4edd1d00")}</Button>
            </div>
          </div>
        ) : null}

        {notice ? <p role="status" data-testid="api-token-notice" className={notice.tone === "success" ? "rounded-md border border-success/30 bg-success/5 px-3 py-2 text-sm text-success" : "rounded-md border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive"}>{notice.text}</p> : null}

        {formOpen ? (
          <form onSubmit={submit} className="grid gap-3 rounded-lg border bg-muted/20 p-4 md:grid-cols-[1.2fr_0.8fr_0.6fr_auto] md:items-end" data-testid="api-token-form">
            <div className="space-y-2">
              <Label htmlFor="api-token-name">{i18nT("common.m-1be7ae4f")}</Label>
              <Input id="api-token-name" data-testid="api-token-name" value={name} onChange={(event) => setName(event.target.value)} placeholder="ci-deploy" maxLength={64} required />
            </div>
            <div className="space-y-2">
              <Label htmlFor="api-token-scope">{i18nT("settings.m-689434b4")}</Label>
              <select id="api-token-scope" data-testid="api-token-scope" value={scope} onChange={(event) => setScope(event.target.value as APITokenScope)} className="h-9 w-full rounded-md border border-input bg-card px-3 text-sm">
                <option value="read">{i18nT("settings.m-4ef26464")}</option>
                <option value="write">{i18nT("settings.m-f8c31c01")}</option>
              </select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="api-token-expiry">{i18nT("settings.m-9733bb45")}</Label>
              <Input id="api-token-expiry" data-testid="api-token-expiry" type="number" min={0} max={3650} value={expiresInDays} onChange={(event) => setExpiresInDays(event.target.value)} />
            </div>
            <Button type="submit" data-testid="api-token-submit" disabled={createMutation.isPending || !name.trim()}>
              {i18nTN("settings.m-663eae8b", { p0: (createMutation.isPending ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />) })} </Button>
          </form>
        ) : null}

        {query.isLoading ? <p className="text-sm text-muted-foreground">{i18nT("settings.m-353a4c37")}</p> : null}
        {query.isError ? <p className="text-sm text-destructive">{query.error instanceof Error ? query.error.message : i18nT("settings.m-6810add6")}</p> : null}
        {!query.isLoading && !query.isError && tokens.length === 0 ? <p className="rounded-md border border-dashed px-4 py-8 text-center text-sm text-muted-foreground" data-testid="api-token-empty">{i18nT("settings.m-bd7ac2dd")}</p> : null}
        {tokens.length ? (
          <Table className="min-w-[820px]" containerProps={{ "data-testid": "api-token-table" }}>
            <TableHeader><TableRow><TableHead>{i18nT("common.m-1be7ae4f")}</TableHead><TableHead>{i18nT("settings.m-689434b4")}</TableHead><TableHead>{i18nT("common.m-62e951a6")}</TableHead><TableHead>{i18nT("settings.m-b8ea5002")}</TableHead><TableHead>{i18nT("settings.m-71265fc4")}</TableHead><TableHead className="text-right">{i18nT("common.m-f3ea6d34")}</TableHead></TableRow></TableHeader>
            <TableBody>
              {tokens.map((token) => {
                const state = tokenState(token);
                return (
                  <TableRow key={token.id} data-testid={`api-token-row-${token.id}`}>
                    <TableCell><p className="font-medium">{token.name}</p><p className="max-w-56 truncate font-mono text-[10px] text-muted-foreground">{token.id}</p></TableCell>
                    <TableCell><div className="flex flex-wrap gap-1">{token.scopes.map((item) => <Badge key={item} variant={item === "write" ? "warning" : "outline"}>{item}</Badge>)}</div></TableCell>
                    <TableCell><Badge variant={state.variant}>{state.label}</Badge></TableCell>
                    <TableCell className="whitespace-nowrap text-xs"><p>{formatDate(token.createdAt)}</p><p className="text-muted-foreground">{token.expiresAt ? i18nT("settings.m-0105e42e", { p0: (formatDate(token.expiresAt)) }) : i18nT("settings.m-0070ca26")}</p></TableCell>
                    <TableCell className="whitespace-nowrap text-xs text-muted-foreground">{formatDate(token.lastUsedAt)}</TableCell>
                    <TableCell className="text-right"><Button variant="outline" size="sm" data-testid={`api-token-revoke-${token.id}`} disabled={Boolean(token.revokedAt) || revokeMutation.isPending} onClick={() => setRevokeTarget(token)}><Trash2 className="h-3.5 w-3.5" />{i18nT("common.m-9fcefd8d")}</Button></TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        ) : null}
      </CardContent>

      <AlertDialog open={Boolean(revokeTarget)} onOpenChange={(open) => { if (!open) setRevokeTarget(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{i18nT("settings.m-377256ee")}</AlertDialogTitle>
            <AlertDialogDescription>{i18nT("settings.m-ea0df59c", { p0: (revokeTarget?.name) })}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{i18nT("settings.m-07ac567e")}</AlertDialogCancel>
            <Button variant="destructive" data-testid="confirm-revoke-api-token" disabled={!revokeTarget || revokeMutation.isPending} onClick={() => { if (revokeTarget) revokeMutation.mutate(revokeTarget); }}>
              {i18nTN("settings.m-bfe6db9b", { p0: (revokeMutation.isPending ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />) })} </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Card>
  );
}
