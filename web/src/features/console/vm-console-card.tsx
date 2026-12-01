import type { Graphics, SerialConsole, VMState } from "@/api/types";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { VMConsolePanel } from "@/features/console/vm-console-panel";

import { i18nT } from "@/i18n";
export function VMConsoleCard({
  uuid,
  graphics,
  serials,
  state,
  canConnect,
  disabledReason,
}: {
  uuid: string;
  graphics: Graphics[];
  serials?: SerialConsole[];
  state: VMState;
  canConnect: boolean;
  disabledReason: string;
}) {
  return (
    <Card className="mt-4 overflow-hidden" data-testid="vm-console-card">
      <CardHeader>
        <CardTitle>{i18nT("console.m-5bd086d2")}</CardTitle>
        <CardDescription>{i18nT("console.m-1ababb1b")}</CardDescription>
      </CardHeader>
      <CardContent className="p-0">
        <VMConsolePanel
          uuid={uuid}
          graphics={graphics}
          serials={serials}
          vmState={state}
          canConnect={canConnect}
          disabledReason={disabledReason}
          autoConnect
        />
      </CardContent>
    </Card>
  );
}
