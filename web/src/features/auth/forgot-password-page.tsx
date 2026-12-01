import { useEffect } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowLeft, KeyRound, Terminal } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { LanguageSwitcher } from "@/i18n/language-switcher";

import { i18nT } from "@/i18n";
const recoveryCommand = i18nT("auth.m-02f6958c");

export function ForgotPasswordPage() {
  useEffect(() => {
    document.title = i18nT("auth.m-8332236f");
  }, []);

  return (
    <div className="grid min-h-screen place-items-center bg-background p-6">
      <div className="fixed right-4 top-4">
        <LanguageSwitcher />
      </div>
      <Card className="w-full max-w-2xl">
        <CardHeader>
          <div className="mb-3 grid h-10 w-10 place-items-center rounded-xl bg-primary/10 text-primary"><KeyRound className="h-5 w-5" /></div>
          <CardTitle className="text-xl">{i18nT("auth.m-a3ed034c")}</CardTitle>
          <CardDescription>{i18nT("auth.m-655b535a")}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-5 text-sm">
          <div className="space-y-2">
            <p className="font-medium">{i18nT("auth.m-fb41ec28")}</p>
            <p className="text-muted-foreground">{i18nT("auth.m-47e7efc1")}</p>
          </div>
          <div className="space-y-2">
            <p className="flex items-center gap-2 font-medium"><Terminal className="h-4 w-4 text-primary" />{i18nT("auth.m-b9fdfd0a")}</p>
            <pre className="overflow-x-auto rounded-lg border bg-muted/50 p-3 text-xs"><code>{recoveryCommand}</code></pre>
            <p className="text-xs text-muted-foreground">{i18nT("auth.m-a626238b")}</p>
          </div>
          <div className="space-y-2 rounded-lg border border-warning/30 bg-warning/10 p-3 text-xs text-warning">
            <p className="font-medium">{i18nT("auth.m-16c02c4b")}</p>
            <p>{i18nT("auth.m-536c89e1")}</p>
          </div>
          <Button asChild variant="outline"><Link to="/login"><ArrowLeft className="h-4 w-4" />{i18nT("auth.m-f2fe4ecc")}</Link></Button>
        </CardContent>
      </Card>
    </div>
  );
}
