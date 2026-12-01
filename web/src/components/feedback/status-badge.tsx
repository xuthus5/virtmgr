import { Badge } from "@/components/ui/badge";
import type { VMState } from "@/api/types";
import { cn } from "@/lib/utils";

import { i18nT } from "@/i18n";
const labels: Record<VMState, string> = {
  running: i18nT("common.m-59424970"),
  blocked: i18nT("common.m-a00db105"),
  paused: i18nT("common.m-fcbae46b"),
  "shutting-down": i18nT("common.m-12e71f2c"),
  crashed: i18nT("common.m-5caf2793"),
  suspended: i18nT("common.m-1887916a"),
  shutoff: i18nT("common.m-4ce71639"),
  unknown: i18nT("common.m-d9c32a4c"),
};

function variant(state: VMState): "success" | "warning" | "destructive" | "secondary" | "default" {
  switch (state) {
    case "running":
      return "success";
    case "paused":
    case "suspended":
    case "shutting-down":
    case "blocked":
      return "warning";
    case "crashed":
      return "destructive";
    case "shutoff":
      return "secondary";
    default:
      return "default";
  }
}

export function StatusBadge({ state, className }: { state: VMState; className?: string }) {
  const tone = variant(state);
  return (
    <Badge variant={tone} className={cn("whitespace-nowrap", className)}>
      <span className={cn("h-1.5 w-1.5 rounded-full", {
        "bg-success": tone === "success",
        "bg-warning": tone === "warning",
        "bg-destructive": tone === "destructive",
        "bg-muted-foreground": tone === "secondary",
        "bg-primary": tone === "default",
      })} />
      {labels[state]}
    </Badge>
  );
}

export function stateLabel(state: VMState): string {
  return labels[state];
}
