import { useEffect, useState, type FormEvent } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Link, useNavigate } from "@tanstack/react-router";
import { LogIn, Server, ShieldCheck } from "lucide-react";
import { ApiError, api } from "@/api/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { sessionQueryKey, useSessionQuery } from "@/features/auth/use-session";
import { LanguageSwitcher } from "@/i18n/language-switcher";

import { i18nT } from "@/i18n";
export function LoginPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const session = useSessionQuery();
  const [username, setUsername] = useState("admin");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (session.data) void navigate({ to: "/", replace: true });
  }, [navigate, session.data]);

  useEffect(() => {
    document.title = i18nT("auth.m-a02450c5");
  }, []);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitting(true);
    setError("");
    try {
      const result = await api.login(username, password);
      queryClient.setQueryData(sessionQueryKey, result);
      await navigate({ to: "/", replace: true });
    } catch (cause) {
      setError(cause instanceof ApiError ? cause.message : i18nT("auth.m-de4e05d3"));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="grid min-h-screen bg-background lg:grid-cols-[1.1fr_0.9fr]">
      <section className="relative hidden overflow-hidden border-r bg-card p-12 lg:flex lg:flex-col lg:justify-between">
        <div className="flex items-center gap-3">
          <div className="grid h-10 w-10 place-items-center rounded-xl bg-primary text-lg font-bold text-primary-foreground shadow-sm">V</div>
          <div>
            <p className="font-semibold">VirtMgr Console</p>
            <p className="text-[10px] uppercase tracking-[0.18em] text-muted-foreground">Libvirt Operations</p>
          </div>
        </div>
        <div className="max-w-lg">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-primary">KVM / libvirt</p>
          <h1 className="mt-4 text-4xl font-semibold tracking-tight">{i18nT("auth.m-d101f2fa")}</h1>
          <p className="mt-4 text-sm leading-6 text-muted-foreground">{i18nT("auth.m-d3f525ce")}</p>
        </div>
        <div className="grid max-w-lg grid-cols-2 gap-3 text-sm">
          <div className="rounded-lg border bg-background/60 p-4"><Server className="mb-2 h-4 w-4 text-primary" />{i18nT("auth.m-64b64a5f")}</div>
          <div className="rounded-lg border bg-background/60 p-4"><ShieldCheck className="mb-2 h-4 w-4 text-success" />{i18nT("auth.m-df3dedbf")}</div>
        </div>
      </section>
      <main className="grid place-items-center p-6">
        <div className="fixed right-4 top-4">
          <LanguageSwitcher />
        </div>
        <Card className="w-full max-w-md">
          <CardHeader>
            <div className="mb-5 flex items-center gap-3 lg:hidden">
              <div className="grid h-9 w-9 place-items-center rounded-lg bg-primary font-bold text-primary-foreground">V</div>
              <span className="font-semibold">VirtMgr Console</span>
            </div>
            <CardTitle className="text-xl">{i18nT("auth.m-d85bc55f")}</CardTitle>
            <CardDescription>{i18nT("auth.m-57f1210d")}</CardDescription>
          </CardHeader>
          <CardContent>
            <form className="space-y-4" onSubmit={handleSubmit}>
              <div className="space-y-2">
                <Label htmlFor="username">{i18nT("common.m-a1aaf352")}</Label>
                <Input id="username" name="username" autoComplete="username" value={username} onChange={(event) => setUsername(event.target.value)} required autoFocus />
              </div>
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-3">
                  <Label htmlFor="password">{i18nT("auth.m-c839a8ff")}</Label>
                  <Link to="/forgot-password" className="text-xs font-medium text-primary underline-offset-4 hover:underline">{i18nT("auth.m-f1f6e5f6")}</Link>
                </div>
                <Input id="password" name="password" type="password" autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} required />
              </div>
              {error ? <p className="rounded-md border border-destructive/30 bg-destructive/5 px-3 py-2 text-xs text-destructive" role="alert">{error}</p> : null}
              <Button type="submit" className="w-full" disabled={submitting}>
                <LogIn className="h-4 w-4" />{submitting ? i18nT("auth.m-3d4aadc2") : i18nT("auth.m-21f1e882")}
              </Button>
            </form>
          </CardContent>
        </Card>
      </main>
    </div>
  );
}
