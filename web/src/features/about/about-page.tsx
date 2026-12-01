import { useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import {
  Archive,
  ArrowUpRight,
  BookOpen,
  CheckCircle2,
  CircleHelp,
  ExternalLink,
  Github,
  LoaderCircle,
  Network,
  RefreshCw,
  Server,
  ShieldCheck,
  TriangleAlert,
} from "lucide-react";
import { ApiError, api } from "@/api/client";
import type { UpdateCheck } from "@/api/types";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { PageHeader } from "@/components/layout/page-header";
import { queryKeys } from "@/lib/query-keys";

import { currentLocale, getLanguage, i18nT, punctuation } from "@/i18n";
import { localizeServerText } from "@/i18n/server-text";
const repositoryURL = "https://github.com/xuthus5/virtmgr";
const documentationURL = `${repositoryURL}/blob/main/${getLanguage() === "zh-CN" ? "README.zh-CN.md" : "README.md"}`;
const releasesURL = `${repositoryURL}/releases`;

const capabilities = [
  { icon: Server, title: i18nT("about.m-bc411e5d"), detail: i18nT("about.m-f262504b") },
  { icon: Archive, title: i18nT("about.m-dddaeefb"), detail: i18nT("about.m-4f85e73d") },
  { icon: Network, title: i18nT("about.m-2e42cb2b"), detail: i18nT("about.m-ed4b8852") },
  { icon: ShieldCheck, title: i18nT("about.m-fa7af52b"), detail: i18nT("about.m-4cea5942") },
];

type StatusMeta = {
  label: string;
  tone: "success" | "warning" | "destructive" | "secondary";
  icon: typeof CheckCircle2;
};

const updateStatusMeta: Record<UpdateCheck["status"], StatusMeta> = {
  update_available: { label: i18nT("about.m-01047404"), tone: "warning", icon: ArrowUpRight },
  up_to_date: { label: i18nT("about.m-ae4535ef"), tone: "success", icon: CheckCircle2 },
  ahead: { label: i18nT("about.m-ae4edc67"), tone: "secondary", icon: CircleHelp },
  unknown: { label: i18nT("about.m-57abe515"), tone: "secondary", icon: CircleHelp },
  no_release: { label: i18nT("about.m-420d340b"), tone: "secondary", icon: CircleHelp },
  unavailable: { label: i18nT("about.m-623cd136"), tone: "destructive", icon: TriangleAlert },
};

const timeFormatter = new Intl.DateTimeFormat(currentLocale(), {
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  hour12: false,
});

function formatTime(value?: string) {
  if (!value) return "-";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : timeFormatter.format(date);
}

function shortCommit(value?: string) {
  if (!value || value === "unknown") return value || "-";
  return value.length > 12 ? value.slice(0, 12) : value;
}

export function AboutPage() {
  const systemQuery = useQuery({ queryKey: queryKeys.systemInfo, queryFn: api.systemInfo, staleTime: 60_000 });
  const [updateResult, setUpdateResult] = useState<UpdateCheck | null>(null);
  const [updateError, setUpdateError] = useState("");
  const checkUpdate = useMutation({
    mutationFn: () => api.systemUpdate(true),
    onSuccess: (result) => {
      setUpdateResult(result);
      setUpdateError("");
    },
    onError: (cause) => {
      setUpdateError(cause instanceof ApiError ? cause.message : i18nT("about.m-d56730e4"));
    },
  });

  const build = systemQuery.data?.build;
  const tls = systemQuery.data?.tls;
  const statusMeta = updateResult ? updateStatusMeta[updateResult.status] : null;
  const StatusIcon = statusMeta?.icon;

  return (
    <div data-testid="about-page">
      <PageHeader
        title={i18nT("about.m-d06052c8")}
        breadcrumb={i18nT("about.m-1b04bd28")}
        description={i18nT("about.m-a41cf736")}
        actions={<Button asChild variant="outline" size="sm"><a href={repositoryURL} target="_blank" rel="noreferrer"><Github className="h-4 w-4" />{i18nT("about.m-591a84f5")}</a></Button>}
      />

      <Card className="overflow-hidden border-primary/20 bg-gradient-to-br from-primary/10 via-card to-card" data-testid="about-hero">
        <CardContent className="p-5 sm:p-7">
          <div className="flex flex-col gap-5 sm:flex-row sm:items-start">
            <div className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-primary text-2xl font-bold text-primary-foreground shadow-sm">V</div>
            <div className="min-w-0 flex-1">
              <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-primary">Single-host KVM / libvirt console</p>
              <h2 className="mt-1 text-2xl font-semibold tracking-tight">VirtMgr</h2>
              <p className="mt-2 max-w-3xl text-sm leading-6 text-muted-foreground">
                {i18nT("about.m-4959b25d")} </p>
              <div className="mt-4 flex flex-wrap gap-2">
                <Badge variant="secondary">{i18nT("about.m-35c799af")}</Badge>
                <Badge variant="secondary">{i18nT("about.m-18b9aba0")}</Badge>
                <Badge variant="secondary">{i18nT("about.m-52e7b037")}</Badge>
                <Badge variant="secondary">Apache-2.0</Badge>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2"><BookOpen className="h-4 w-4 text-primary" />{i18nT("about.m-42b249cd")}</CardTitle>
            <CardDescription>{i18nT("about.m-df989eb8")}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3 text-sm leading-6 text-muted-foreground">
            <p>{i18nT("about.m-f26d07c1")}</p>
            <ul className="space-y-2">
              <li className="flex gap-2"><span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-primary" />{i18nT("about.m-a776a3f1")}</li>
              <li className="flex gap-2"><span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-primary" />{i18nT("about.m-fa723349")}</li>
              <li className="flex gap-2"><span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-primary" />{i18nT("about.m-cfe46f23")}</li>
              <li className="flex gap-2"><span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-primary" />{i18nT("about.m-52318f1f")}</li>
            </ul>
          </CardContent>
        </Card>

        <Card data-testid="about-runtime">
          <CardHeader>
            <CardTitle className="flex items-center gap-2"><Server className="h-4 w-4 text-primary" />{i18nT("about.m-b73b67a2")}</CardTitle>
            <CardDescription>{i18nT("about.m-49ca9d49")}</CardDescription>
          </CardHeader>
          <CardContent>
            {systemQuery.isLoading ? <p className="text-sm text-muted-foreground">{i18nT("about.m-4f7dddbb")}</p> : null}
            {systemQuery.isError ? <div className="rounded-md border border-destructive/30 bg-destructive/5 p-3 text-xs text-destructive"><p className="font-medium">{i18nT("about.m-348000e0")}</p><p className="mt-1">{systemQuery.error instanceof Error ? systemQuery.error.message : i18nT("about.m-8fdc4112")}</p><Button variant="outline" size="sm" className="mt-3" onClick={() => void systemQuery.refetch()}>{i18nT("common.m-e2d53a6d")}</Button></div> : null}
            {build ? (
              <dl className="grid gap-3 text-sm sm:grid-cols-2">
                <div className="rounded-md border bg-muted/20 p-3"><dt className="text-xs text-muted-foreground">{i18nT("about.m-46e66f63")}</dt><dd className="mt-1 break-all font-mono font-medium" data-testid="about-version">{build.version || "dev"}</dd></div>
                <div className="rounded-md border bg-muted/20 p-3"><dt className="text-xs text-muted-foreground">{i18nT("about.m-09cbc97a")}</dt><dd className="mt-1 break-all font-mono" title={build.commit}>{shortCommit(build.commit)}</dd></div>
                <div className="rounded-md border bg-muted/20 p-3"><dt className="text-xs text-muted-foreground">{i18nT("about.m-ed9e5788")}</dt><dd className="mt-1">{formatTime(build.date)}</dd></div>
                <div className="rounded-md border bg-muted/20 p-3"><dt className="text-xs text-muted-foreground">{i18nT("common.m-aac017e8")}</dt><dd className="mt-1 flex flex-wrap items-center gap-2">{tls?.enabled ? <Badge variant="success">{i18nT("about.m-f34a52b6")}</Badge> : <Badge variant="secondary">{i18nT("common.m-8bb38ef0")}</Badge>}{tls?.enabled && typeof tls.expiresInDays === "number" ? <span className="text-xs text-muted-foreground">{i18nT("about.m-05ddb6cf", { p0: (tls.expiresInDays) })}</span> : null}</dd></div>
              </dl>
            ) : null}
            {tls?.warnings?.length ? <p className="mt-3 rounded-md border border-warning/30 bg-warning/10 p-3 text-xs text-warning">{tls.warnings.join(punctuation("clause"))}</p> : null}
            <div className="mt-4 flex flex-wrap gap-2 border-t pt-4">
              <Button asChild variant="outline" size="sm"><a href={documentationURL} target="_blank" rel="noreferrer"><BookOpen className="h-4 w-4" />{i18nT("about.m-a7bbaf90")}</a></Button>
              <Button asChild variant="outline" size="sm"><a href="/api/v1/openapi.json" target="_blank" rel="noreferrer"><ExternalLink className="h-4 w-4" />OpenAPI</a></Button>
            </div>
          </CardContent>
        </Card>
      </div>

      <Card className="mt-4">
        <CardHeader>
          <CardTitle>{i18nT("about.m-5bf21828")}</CardTitle>
          <CardDescription>{i18nT("about.m-98f7989a")}</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {capabilities.map(({ icon: Icon, title, detail }) => (
            <div key={title} className="rounded-lg border bg-muted/15 p-4">
              <Icon className="h-4 w-4 text-primary" />
              <p className="mt-3 text-sm font-medium">{title}</p>
              <p className="mt-1 text-xs leading-5 text-muted-foreground">{detail}</p>
            </div>
          ))}
        </CardContent>
      </Card>

      <Card className="mt-4" data-testid="about-update-check">
        <CardHeader>
          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
            <div>
              <CardTitle className="flex items-center gap-2"><RefreshCw className="h-4 w-4 text-primary" />{i18nT("about.m-116c2354")}</CardTitle>
              <CardDescription>{i18nT("about.m-e65b92a3")}</CardDescription>
            </div>
            <Button data-testid="about-check-update" size="sm" disabled={checkUpdate.isPending} onClick={() => { setUpdateError(""); checkUpdate.mutate(); }}>
              {checkUpdate.isPending ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
              {checkUpdate.isPending ? i18nT("about.m-8872ba18") : i18nT("about.m-a6df3858")}
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          <div className="rounded-md border bg-muted/20 p-3"><p className="text-xs text-muted-foreground">{i18nT("about.m-859ed02c")}</p><p className="mt-1 text-sm">{updateResult ? formatTime(updateResult.checkedAt) : i18nT("about.m-0399892b")}</p></div>

          {updateError ? <p role="alert" className="mt-3 rounded-md border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">{updateError}</p> : null}
          {!updateResult && !updateError ? <div className="mt-4 rounded-lg border border-dashed p-5 text-sm text-muted-foreground"><p className="font-medium text-foreground">{i18nT("about.m-b6664fa5")}</p><p className="mt-1">{i18nT("about.m-4db6daf0")}</p></div> : null}

          {updateResult && statusMeta && StatusIcon ? (
            <div className="mt-4 rounded-lg border p-4" data-testid="about-update-result">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="flex items-start gap-3">
                  <div className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-muted"><StatusIcon className="h-4 w-4" /></div>
                  <div><div className="flex flex-wrap items-center gap-2"><p className="font-medium">{statusMeta.label}</p><Badge variant={statusMeta.tone}>{updateResult.status}</Badge>{updateResult.cached ? <Badge variant="secondary">{i18nT("about.m-81d38086")}</Badge> : null}</div><p className="mt-1 text-sm text-muted-foreground">{localizeServerText(updateResult.message, i18nT("about.m-8fdc4112"))}</p></div>
                </div>
                {updateResult.releaseUrl ? <Button asChild variant="outline" size="sm"><a href={updateResult.releaseUrl} target="_blank" rel="noreferrer" data-testid="about-release-link"><ArrowUpRight className="h-4 w-4" />{i18nT("about.m-e465c97c")}</a></Button> : null}
              </div>
              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                <div className="rounded-md bg-muted/30 p-3"><p className="text-xs text-muted-foreground">{i18nT("about.m-52b0ce66")}</p><p className="mt-1 break-all font-mono text-sm font-medium">{updateResult.latestVersion || "-"}</p></div>
                <div className="rounded-md bg-muted/30 p-3"><p className="text-xs text-muted-foreground">{i18nT("about.m-b410c241")}</p><p className="mt-1 text-sm">{formatTime(updateResult.publishedAt)}</p></div>
              </div>
              {updateResult.releaseName ? <p className="mt-4 text-sm font-medium">{updateResult.releaseName}</p> : null}
              {updateResult.releaseNotes ? <div className="mt-2 max-h-72 overflow-y-auto whitespace-pre-wrap break-words rounded-md border bg-background p-3 text-xs leading-5 text-muted-foreground">{updateResult.releaseNotes}</div> : null}
            </div>
          ) : null}

          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t pt-4 text-xs text-muted-foreground">
            <span>{i18nT("about.m-bef84a68")}</span>
            <a href={releasesURL} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 font-medium text-primary underline-offset-4 hover:underline">{i18nT("about.m-334da788")} <ExternalLink className="h-3 w-3" /></a>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
