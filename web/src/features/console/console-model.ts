import type { ConsoleKeyAction, ConsoleKind, Graphics, SerialConsole } from "@/api/types";

import { i18nT } from "@/i18n";
export type ConsoleConnectionState = "idle" | "authorizing" | "connecting" | "connected" | "disconnected" | "error";

export type VNCScaleMode = "fit" | "actual" | "remote";

export const consoleStateText: Record<ConsoleConnectionState, string> = {
  idle: i18nT("common.m-f2f3e980"),
  authorizing: i18nT("console.m-f37ea4ec"),
  connecting: i18nT("common.m-50d95770"),
  connected: i18nT("common.m-65fe35c4"),
  disconnected: i18nT("console.m-3ed4150b"),
  error: i18nT("console.m-2c056f18"),
};

export const consoleKeyOptions: Array<{ value: ConsoleKeyAction; label: string }> = [
  { value: "ctrl-alt-del", label: "Ctrl + Alt + Del" },
  { value: "ctrl-alt-backspace", label: "Ctrl + Alt + Backspace" },
  ...Array.from({ length: 12 }, (_, index) => ({
    value: `ctrl-alt-f${index + 1}` as ConsoleKeyAction,
    label: `Ctrl + Alt + F${index + 1}`,
  })),
];

export function hasVNCConsole(graphics: Graphics[] | undefined): boolean {
  return Boolean(graphics?.some((device) => device.type.toLowerCase() === "vnc"));
}

export function defaultConsoleKind(graphics: Graphics[] | undefined, serials: SerialConsole[] | undefined): ConsoleKind | null {
  if (hasVNCConsole(graphics)) return "vnc";
  if (serials?.length) return "serial";
  return null;
}

export function resolveConsoleKind(
  requested: ConsoleKind | undefined,
  graphics: Graphics[] | undefined,
  serials: SerialConsole[] | undefined,
): ConsoleKind | null {
  if (requested === "vnc" && hasVNCConsole(graphics)) return "vnc";
  if (requested === "serial" && serials?.length) return "serial";
  return defaultConsoleKind(graphics, serials);
}

export function consoleWebSocketURL(path: string): string {
  const socketURL = new URL(path, window.location.href);
  socketURL.protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
  return socketURL.toString();
}

export function consolePageURL(uuid: string): string {
  return new URL(`/console/vms/${encodeURIComponent(uuid)}`, window.location.href).toString();
}

export function consoleKindLabel(kind: ConsoleKind): string {
  return kind === "vnc" ? i18nT("console.m-eaac8e4a") : i18nT("console.m-c64a6582");
}
