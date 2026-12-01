import { useState, type FormEvent } from "react";
import { Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Ban, CheckCircle2, KeyRound, LoaderCircle, LogOut, Monitor, ShieldAlert, ShieldCheck, UserPlus, Users } from "lucide-react";
import { ApiError, api } from "@/api/client";
import type { Role, User, UserCreateInput } from "@/api/types";
import { ErrorState, LoadingState } from "@/components/feedback/states";
import { PageHeader } from "@/components/layout/page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Modal } from "@/components/ui/modal";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useSessionQuery } from "@/features/auth/use-session";
import { useUsersQuery, usersQueryKey } from "@/features/users/use-users-query";
import { queryKeys } from "@/lib/query-keys";

import { currentLocale, i18nT, i18nTN } from "@/i18n";
type CreateFormState = {
  username: string;
  password: string;
  role: Role;
};

const initialCreateForm: CreateFormState = { username: "", password: "", role: "viewer" };

const dateFormatter = new Intl.DateTimeFormat(currentLocale(), {
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
});

function formatDate(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : dateFormatter.format(date);
}

function actionError(cause: unknown, fallback: string) {
  return cause instanceof ApiError ? cause.message : fallback;
}

function roleBadgeVariant(role: Role): "default" | "warning" | "success" {
  if (role === "admin") return "success";
  if (role === "operator") return "warning";
  return "default";
}

export function UsersPage() {
  const session = useSessionQuery();
  const queryClient = useQueryClient();
  const isAdmin = session.data?.user.role === "admin";
  const readOnly = Boolean(session.data?.readOnly);
  const usersQuery = useUsersQuery(isAdmin);
  const [createOpen, setCreateOpen] = useState(false);
  const [createForm, setCreateForm] = useState(initialCreateForm);
  const [createError, setCreateError] = useState("");
  const [actionMessage, setActionMessage] = useState("");
  const [actionErrorText, setActionErrorText] = useState("");
  const [securityUser, setSecurityUser] = useState<User | null>(null);

  const createMutation = useMutation({
    mutationFn: (input: UserCreateInput) => api.createUser(input),
    onSuccess: (user) => {
      setActionMessage(i18nT("users.m-d1b0313c", { p0: (user.username) }));
      setCreateError("");
      setCreateOpen(false);
      setCreateForm(initialCreateForm);
      void queryClient.invalidateQueries({ queryKey: usersQueryKey });
    },
    onError: (cause) => setCreateError(actionError(cause, i18nT("users.m-92124a1a"))),
  });

  const updateMutation = useMutation({
    mutationFn: ({ user, role, disabled }: { user: User; role: Role; disabled: boolean }) => api.updateUser(user.id, { role, disabled }),
    onSuccess: (user) => {
      setActionMessage(i18nT("users.m-48f880a2", { p0: (user.username) }));
      setActionErrorText("");
      void queryClient.invalidateQueries({ queryKey: usersQueryKey });
    },
    onError: (cause) => setActionErrorText(actionError(cause, i18nT("users.m-e441e285"))),
  });

  if (!session.data) return <LoadingState label={i18nT("common.m-29b47d24")} />;
  if (!isAdmin) {
    return (
      <>
        <PageHeader title={i18nT("common.m-baf84751")} breadcrumb={i18nT("users.m-85fec90c")} description={i18nT("users.m-28a0d02b")} />
        <Card className="mt-4">
          <CardContent className="flex flex-col items-center py-12 text-center">
            <ShieldAlert className="h-8 w-8 text-warning" />
            <p className="mt-4 font-medium">{i18nT("users.m-5714eea2")}</p>
            <p className="mt-1 text-sm text-muted-foreground">{i18nT("users.m-4feeda64")}</p>
            <Button asChild variant="outline" className="mt-4"><Link to="/account">{i18nT("users.m-c815faa2")}</Link></Button>
          </CardContent>
        </Card>
      </>
    );
  }

  const users = usersQuery.data?.items ?? [];
  const currentUserID = session.data.user.id;

  function submitCreate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setCreateError("");
    setActionMessage("");
    createMutation.mutate(createForm);
  }

  function updateUser(user: User, role: Role, disabled: boolean) {
    setActionMessage("");
    setActionErrorText("");
    updateMutation.mutate({ user, role, disabled });
  }

  return (
    <>
      <PageHeader
        title={i18nT("common.m-baf84751")}
        breadcrumb={i18nT("users.m-85fec90c")}
        description={i18nT("users.m-741a5817")}
        actions={(
          <Button data-testid="user-create-toggle" disabled={readOnly} title={readOnly ? i18nT("common.m-c3efee76") : undefined} onClick={() => { setCreateOpen((open) => !open); setCreateError(""); }}>
            <UserPlus className="h-4 w-4" />{i18nT("users.m-30416407")} </Button>
        )}
      />

      {actionMessage ? <div className="mb-4 mt-4 flex items-center gap-2 rounded-md border border-success/30 bg-success/5 px-3 py-2 text-xs text-success" data-testid="user-action-success"><CheckCircle2 className="h-4 w-4" />{actionMessage}</div> : null}
      {actionErrorText ? <div className="mb-4 mt-4 rounded-md border border-destructive/30 bg-destructive/5 px-3 py-2 text-xs text-destructive" role="alert">{actionErrorText}</div> : null}

      {createOpen ? (
        <Card className="mb-4 mt-4" data-testid="user-create-form">
          <CardHeader>
            <CardTitle>{i18nT("users.m-c96f770c")}</CardTitle>
            <CardDescription>{i18nT("users.m-f143ef97")}</CardDescription>
          </CardHeader>
          <CardContent>
            <form className="grid gap-4 md:grid-cols-[1fr_1fr_180px_auto]" onSubmit={submitCreate}>
              <div className="space-y-2">
                <Label htmlFor="new-user-username">{i18nT("common.m-a1aaf352")}</Label>
                <Input id="new-user-username" autoComplete="off" value={createForm.username} onChange={(event) => setCreateForm((form) => ({ ...form, username: event.target.value }))} required />
              </div>
              <div className="space-y-2">
                <Label htmlFor="new-user-password">{i18nT("users.m-961fcbb1")}</Label>
                <Input id="new-user-password" type="password" autoComplete="new-password" minLength={12} value={createForm.password} onChange={(event) => setCreateForm((form) => ({ ...form, password: event.target.value }))} required />
              </div>
              <div className="space-y-2">
                <Label htmlFor="new-user-role">{i18nT("common.m-6b26695e")}</Label>
                <select id="new-user-role" value={createForm.role} onChange={(event) => setCreateForm((form) => ({ ...form, role: event.target.value as Role }))} className="h-9 w-full rounded-md border border-input bg-card px-3 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                  <option value="viewer">{i18nT("common.m-0c993301")}</option>
                  <option value="operator">{i18nT("common.m-a2e1d2bc")}</option>
                  <option value="admin">{i18nT("common.m-ef84e765")}</option>
                </select>
              </div>
              <div className="flex items-end">
                <Button type="submit" data-testid="user-create-submit" disabled={createMutation.isPending} className="w-full md:w-auto">
                  {i18nTN("users.m-a19540d7", { p0: (createMutation.isPending ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <UserPlus className="h-4 w-4" />) })} </Button>
              </div>
              {createError ? <p className="rounded-md border border-destructive/30 bg-destructive/5 px-3 py-2 text-xs text-destructive md:col-span-4" role="alert">{createError}</p> : null}
            </form>
          </CardContent>
        </Card>
      ) : null}

      <Card className="mt-4">
        <CardHeader>
          <CardTitle>{i18nT("users.m-682eba2a")}</CardTitle>
          <CardDescription>{i18nT("common.m-3b6ef811")} <span data-testid="users-total">{usersQuery.data?.total ?? 0}</span> {i18nT("users.m-780a5df4")}</CardDescription>
        </CardHeader>
        <CardContent className="p-0">
          {readOnly ? <p className="border-b bg-muted/40 px-5 py-2 text-xs text-muted-foreground">{i18nT("users.m-53766f79")}</p> : null}
          {usersQuery.isLoading ? <LoadingState label={i18nT("users.m-13520ff1")} /> : null}
          {usersQuery.isError ? <ErrorState message={usersQuery.error instanceof Error ? usersQuery.error.message : i18nT("users.m-3e9c3615")} onRetry={() => void usersQuery.refetch()} className="m-4" /> : null}
          {usersQuery.data ? (
            <Table className="min-w-[840px]">
              <TableHeader><TableRow><TableHead>{i18nT("common.m-a1aaf352")}</TableHead><TableHead>{i18nT("common.m-6b26695e")}</TableHead><TableHead>{i18nT("common.m-62e951a6")}</TableHead><TableHead>{i18nT("common.m-84e3802f")}</TableHead><TableHead className="text-right">{i18nT("common.m-f3ea6d34")}</TableHead></TableRow></TableHeader>
              <TableBody>
                {users.map((user) => {
                  const self = user.id === currentUserID;
                  const controlsDisabled = readOnly || self || updateMutation.isPending;
                  const disabledReason = self ? i18nT("users.m-14f64f4a") : readOnly ? i18nT("common.m-c3efee76") : undefined;
                  return (
                    <TableRow key={user.id} data-testid={`user-row-${user.username}`}>
                      <TableCell>
                        <div className="flex items-center gap-2"><Users className="h-4 w-4 text-muted-foreground" /><span className="font-medium">{user.username}</span>{self ? <Badge variant="outline">{i18nT("common.m-922c94aa")}</Badge> : null}</div>
                        <p className="mt-1 font-mono text-[10px] text-muted-foreground">ID {user.id}</p>
                      </TableCell>
                      <TableCell>
                        <select aria-label={i18nT("users.m-c1140bc8", { p0: (user.username) })} value={user.role} disabled={controlsDisabled} title={disabledReason} onChange={(event) => updateUser(user, event.target.value as Role, user.disabled)} className="h-8 rounded-md border border-input bg-card px-2 text-xs shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-60">
                          <option value="viewer">{i18nT("common.m-0c993301")}</option>
                          <option value="operator">{i18nT("common.m-a2e1d2bc")}</option>
                          <option value="admin">{i18nT("common.m-ef84e765")}</option>
                        </select>
                      </TableCell>
                      <TableCell><Badge variant={user.disabled ? "secondary" : "success"}>{user.disabled ? <Ban className="h-3 w-3" /> : <CheckCircle2 className="h-3 w-3" />}{user.disabled ? i18nT("common.m-0fe5a98e") : i18nT("common.m-25d28431")}</Badge></TableCell>
                      <TableCell className="whitespace-nowrap text-xs text-muted-foreground">{formatDate(user.createdAt)}</TableCell>
                      <TableCell className="text-right">
                        <div className="flex justify-end gap-2">
                          <Button variant="outline" size="sm" data-testid={`user-security-${user.username}`} onClick={() => setSecurityUser(user)}>
                            <KeyRound className="h-3.5 w-3.5" />{i18nT("common.m-8e662a56")} </Button>
                          <Button variant="outline" size="sm" data-testid={`user-toggle-${user.username}`} disabled={controlsDisabled} title={disabledReason} onClick={() => updateUser(user, user.role, !user.disabled)}>
                            {user.disabled ? <CheckCircle2 className="h-3.5 w-3.5" /> : <Ban className="h-3.5 w-3.5" />}{user.disabled ? i18nT("common.m-d4e9ca3d") : i18nT("users.m-be70be5a")}
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          ) : null}
        </CardContent>
      </Card>

      <div className="mt-4 flex flex-wrap gap-2 text-xs text-muted-foreground">
        <Badge variant={roleBadgeVariant("viewer")}>{i18nT("users.m-624fb604")}</Badge>
        <Badge variant={roleBadgeVariant("operator")}>{i18nT("users.m-11681203")}</Badge>
        <Badge variant={roleBadgeVariant("admin")}><ShieldCheck className="h-3 w-3" />{i18nT("users.m-5bbef192")}</Badge>
      </div>

      <UserSecurityModal
        user={securityUser}
        readOnly={readOnly}
        currentUserID={currentUserID}
        onClose={() => setSecurityUser(null)}
        onNotice={setActionMessage}
      />
    </>
  );
}

function UserSecurityModal({ user, readOnly, currentUserID, onClose, onNotice }: {
  user: User | null;
  readOnly: boolean;
  currentUserID: number;
  onClose: () => void;
  onNotice: (message: string) => void;
}) {
  const queryClient = useQueryClient();
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const sessionsQuery = useQuery({
    queryKey: queryKeys.userSessions(user?.id),
    queryFn: () => api.userSessions(user!.id),
    enabled: Boolean(user),
  });
  const resetMutation = useMutation({
    mutationFn: () => api.resetUserPassword(user!.id, password),
    onSuccess: async () => {
      setPassword("");
      setError("");
      onNotice(i18nT("users.m-a81e7986", { p0: (user?.username) }));
      await sessionsQuery.refetch();
      void queryClient.invalidateQueries({ queryKey: usersQueryKey });
    },
    onError: (cause) => setError(actionError(cause, i18nT("users.m-eaa87c5c"))),
  });
  const revokeMutation = useMutation({
    mutationFn: (sessionID: string) => api.revokeUserSession(user!.id, sessionID),
    onSuccess: async () => {
      setError("");
      onNotice(i18nT("users.m-0d8f108e", { p0: (user?.username) }));
      await sessionsQuery.refetch();
    },
    onError: (cause) => setError(actionError(cause, i18nT("users.m-5ff093dd"))),
  });
  const self = user?.id === currentUserID;

  return (
    <Modal
      open={Boolean(user)}
      onClose={onClose}
      title={i18nT("users.m-e1879dd3", { p0: (user?.username ?? "") })}
      description={i18nT("users.m-13b97352")}
      testId="user-security-modal"
      footer={<>
        <Button variant="ghost" type="button" onClick={onClose}>{i18nT("common.m-6c14bd7f")}</Button>
        <Button type="submit" form="user-reset-password-form" disabled={!user || self || readOnly || !password || resetMutation.isPending}>
          {i18nTN("users.m-9bfd9c1e", { p0: (resetMutation.isPending ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <KeyRound className="h-4 w-4" />) })} </Button>
      </>}
    >
      <div className="space-y-5">
        <form id="user-reset-password-form" className="space-y-2" onSubmit={(event) => { event.preventDefault(); if (!self && !readOnly) resetMutation.mutate(); }}>
          <Label htmlFor="reset-user-password">{i18nT("users.m-426f6018")}</Label>
          <Input id="reset-user-password" type="password" autoComplete="new-password" minLength={12} value={password} onChange={(event) => setPassword(event.target.value)} disabled={self || readOnly} required />
          <p className="text-xs text-muted-foreground">{self ? i18nT("users.m-eb13ab22") : readOnly ? i18nT("users.m-1f78d98c") : i18nT("users.m-547f4ff7")}</p>
        </form>

        <div>
          <div className="flex items-center justify-between gap-3">
            <p className="flex items-center gap-2 text-sm font-medium"><Monitor className="h-4 w-4 text-primary" />{i18nT("users.m-673610a5")}</p>
            {sessionsQuery.data ? <Badge variant="outline">{i18nT("users.m-32267df7", { p0: (sessionsQuery.data.total) })}</Badge> : null}
          </div>
          {sessionsQuery.isLoading ? <p className="mt-3 text-sm text-muted-foreground">{i18nT("users.m-78316919")}</p> : null}
          {sessionsQuery.isError ? <ErrorState message={sessionsQuery.error instanceof Error ? sessionsQuery.error.message : i18nT("users.m-e5d135c6")} onRetry={() => void sessionsQuery.refetch()} className="mt-3" /> : null}
          {sessionsQuery.data && !sessionsQuery.data.items.length ? <p className="mt-3 text-sm text-muted-foreground">{i18nT("users.m-9ec962c4")}</p> : null}
          {sessionsQuery.data?.items.length ? (
            <div className="mt-3 divide-y rounded-lg border">
              {sessionsQuery.data.items.map((userSession) => (
                <div key={userSession.id} className="flex flex-wrap items-center justify-between gap-3 p-3 text-xs" data-testid={`user-session-${userSession.id}`}>
                  <div>
                    <p className="flex items-center gap-2 font-medium">{i18nT("users.m-fe94e22c", { p0: (userSession.id.slice(0, 8)) })}{userSession.current ? <Badge variant="success">{i18nT("users.m-ea680f83")}</Badge> : null}</p>
                    <p className="mt-1 text-muted-foreground">{i18nT("users.m-32698431", { p0: (formatDate(userSession.createdAt)), p1: (formatDate(userSession.expiresAt)) })}</p>
                  </div>
                  <Button variant="outline" size="sm" disabled={readOnly || userSession.current || revokeMutation.isPending} title={userSession.current ? i18nT("users.m-fe860c8a") : undefined} onClick={() => revokeMutation.mutate(userSession.id)}>
                    <LogOut className="h-3.5 w-3.5" />{i18nT("common.m-9fcefd8d")} </Button>
                </div>
              ))}
            </div>
          ) : null}
        </div>
        {error ? <p className="rounded-md border border-destructive/30 bg-destructive/5 px-3 py-2 text-xs text-destructive" role="alert">{error}</p> : null}
      </div>
    </Modal>
  );
}
