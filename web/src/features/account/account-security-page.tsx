import { Link } from "@tanstack/react-router";
import { ShieldCheck, UserRound } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { LoadingState } from "@/components/feedback/states";
import { PageHeader } from "@/components/layout/page-header";
import { useSessionQuery } from "@/features/auth/use-session";
import { ChangePasswordCard } from "@/features/account/change-password-card";

import { i18nT, punctuation } from "@/i18n";
const roleLabels = { admin: i18nT("common.m-ef84e765"), operator: i18nT("common.m-a2e1d2bc"), viewer: i18nT("common.m-0c993301") } as const;

export function AccountSecurityPage() {
  const session = useSessionQuery();
  if (!session.data) return <LoadingState label={i18nT("account.m-7963c9ca")} />;
  const user = session.data.user;

  return (
    <div data-testid="account-security-page">
      <PageHeader
        title={i18nT("common.m-17877464")}
        breadcrumb={i18nT("account.m-c45b6546")}
        description={i18nT("account.m-30b4944e")}
      />
      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_320px]">
        <ChangePasswordCard readOnly={Boolean(session.data.readOnly)} />
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2"><UserRound className="h-4 w-4 text-primary" />{i18nT("common.m-922c94aa")}</CardTitle>
            <CardDescription>{i18nT("account.m-7dbbad5c")}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4 text-sm">
            <div>
              <p className="text-xs text-muted-foreground">{i18nT("common.m-a1aaf352")}</p>
              <p className="mt-1 font-medium">{user.username}</p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground">{i18nT("common.m-6b26695e")}</p>
              <Badge className="mt-1" variant={user.role === "admin" ? "success" : user.role === "operator" ? "warning" : "default"}>
                <ShieldCheck className="h-3 w-3" />{roleLabels[user.role]}
              </Badge>
            </div>
            {user.role === "admin" ? (
              <p className="border-t pt-4 text-xs text-muted-foreground">
                {i18nT("account.m-f94fc589")} <Link to="/users" className="font-medium text-primary underline-offset-4 hover:underline">{i18nT("common.m-baf84751")}</Link>{punctuation("sentence")}
              </p>
            ) : (
              <p className="border-t pt-4 text-xs text-muted-foreground">{i18nT("account.m-39c33527")}</p>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
