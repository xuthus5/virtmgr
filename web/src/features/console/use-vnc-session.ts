import { useCallback, useEffect, useRef, useState } from "react";
import type RFB from "@novnc/novnc";
import { ApiError, api } from "@/api/client";
import { analyzeConsoleTextInput, CONSOLE_SHIFT_KEYSYM } from "@/features/console/console-input";
import type { ConsoleConnectionState, VNCScaleMode } from "@/features/console/console-model";
import { consoleWebSocketURL } from "@/features/console/console-model";
import { openRetryingConsoleSocket } from "@/features/console/console-socket";

import { i18nT } from "@/i18n";
type VNCStateEvent = CustomEvent<{ clean?: boolean }>;
type VNCSecurityEvent = CustomEvent<{ reason?: string }>;

const DEFAULT_TYPE_DELAY_MS = 8;
const VNC_HANDSHAKE_TIMEOUT_MS = 30_000;

type TypeTextOptions = {
  signal?: AbortSignal;
  delayMs?: number;
  onProgress?: (sent: number, total: number) => void;
};

function typeDelay(ms: number) {
  return new Promise<void>((resolve) => window.setTimeout(resolve, ms));
}

function typeAbortError() {
  return new DOMException(i18nT("console.m-2310770c"), "AbortError");
}

export function useVNCSession({
  uuid,
  enabled,
  scaleMode,
  screenTestId,
}: {
  uuid: string;
  enabled: boolean;
  scaleMode: VNCScaleMode;
  screenTestId: string;
}) {
  const screenRef = useRef<HTMLDivElement>(null);
  const rfbRef = useRef<RFB | null>(null);
  const connectedRef = useRef(false);
  const typingRef = useRef(false);
  const scaleModeRef = useRef(scaleMode);
  scaleModeRef.current = scaleMode;
  const [state, setState] = useState<ConsoleConnectionState>("idle");
  const [error, setError] = useState("");
  const [connectionNote, setConnectionNote] = useState("");
  const [attempt, setAttempt] = useState(0);

  const reconnect = useCallback(() => setAttempt((value) => value + 1), []);
  const disconnect = useCallback(() => {
    connectedRef.current = false;
    try {
      rfbRef.current?.disconnect();
    } catch {
      // The socket may already be closed.
    }
    rfbRef.current = null;
    setState("disconnected");
  }, []);

  const typeText = useCallback(async (text: string, options: TypeTextOptions = {}) => {
    const rfb = rfbRef.current;
    if (!rfb || !connectedRef.current) throw new Error(i18nT("console.m-09f9a5b0"));
    if (typingRef.current) throw new Error(i18nT("console.m-ce28ca39"));
    const analysis = analyzeConsoleTextInput(text);
    if (analysis.unsupported.length > 0) throw new Error(i18nT("console.m-9eebf74b"));
    if (analysis.keystrokes.length === 0) return 0;

    typingRef.current = true;
    const delayMs = Math.max(0, options.delayMs ?? DEFAULT_TYPE_DELAY_MS);
    try {
      for (let index = 0; index < analysis.keystrokes.length; index += 1) {
        if (options.signal?.aborted) throw typeAbortError();
        if (!connectedRef.current) throw new Error(i18nT("console.m-12229322"));
        const keystroke = analysis.keystrokes[index];
        if (keystroke.shift) rfb.sendKey(CONSOLE_SHIFT_KEYSYM, "ShiftLeft", true);
        rfb.sendKey(keystroke.keysym, keystroke.code, true);
        rfb.sendKey(keystroke.keysym, keystroke.code, false);
        if (keystroke.shift) rfb.sendKey(CONSOLE_SHIFT_KEYSYM, "ShiftLeft", false);
        options.onProgress?.(index + 1, analysis.keystrokes.length);
        if (delayMs > 0 && index < analysis.keystrokes.length - 1) await typeDelay(delayMs);
      }
      rfb.focus();
      return analysis.keystrokes.length;
    } finally {
      typingRef.current = false;
    }
  }, []);

  const copyToClipboard = useCallback((text: string) => {
    const rfb = rfbRef.current;
    if (!rfb || !connectedRef.current) return false;
    rfb.clipboardPasteFrom(text);
    rfb.focus();
    return true;
  }, []);

  useEffect(() => {
    if (!enabled) {
      connectedRef.current = false;
      setState("idle");
      setError("");
      setConnectionNote("");
      return;
    }
    let disposed = false;
    let rfb: RFB | null = null;
    let handshakeTimer: number | undefined;
    let vncHandshakeTimedOut = false;
    const controller = new AbortController();

    async function connect() {
      connectedRef.current = false;
      setError("");
      setConnectionNote(i18nT("console.m-fbbfc4a4"));
      setState("authorizing");
      try {
        const { default: RFBClient } = await import("@novnc/novnc");
        if (disposed || !screenRef.current) return;
        const socket = await openRetryingConsoleSocket(async () => {
          const ticket = await api.issueConsoleToken(uuid, { kind: "vnc" });
          const nextSocket = new WebSocket(consoleWebSocketURL(ticket.path));
          nextSocket.binaryType = "arraybuffer";
          return nextSocket;
        }, {
          signal: controller.signal,
          onAttempt: (current, total) => {
            if (disposed) return;
            setState("connecting");
            setConnectionNote(current === 1
              ? i18nT("console.m-012d3629")
              : i18nT("console.m-9ca6932f", { p0: (current), p1: (total) }));
          },
          onRetry: (failedAttempt, total, delayMs) => {
            if (disposed) return;
            setConnectionNote(i18nT("console.m-f9e1442f", { p0: (Math.ceil(delayMs / 1_000)), p1: (failedAttempt + 1), p2: (total) }));
          },
        });
        if (disposed || !screenRef.current) {
          socket.close();
          return;
        }
        setConnectionNote(i18nT("console.m-301eea2d"));
        screenRef.current.replaceChildren();
        rfb = new RFBClient(screenRef.current, socket, { shared: true });
        rfb.scaleViewport = scaleModeRef.current === "fit";
        rfb.resizeSession = scaleModeRef.current === "remote";
        rfb.clipViewport = scaleModeRef.current !== "fit";
        rfb.dragViewport = scaleModeRef.current !== "fit";
        rfb.viewOnly = false;
        rfb.focusOnClick = true;
        rfb.showDotCursor = true;
        rfb.addEventListener("connect", () => {
          connectedRef.current = true;
          if (handshakeTimer) window.clearTimeout(handshakeTimer);
          if (!disposed) {
            setConnectionNote("");
            setState("connected");
          }
        });
        rfb.addEventListener("disconnect", (_event: Event) => {
          connectedRef.current = false;
          if (handshakeTimer) window.clearTimeout(handshakeTimer);
          const event = _event as VNCStateEvent;
          if (disposed || vncHandshakeTimedOut) return;
          setState("disconnected");
          if (!event.detail.clean) setError(i18nT("console.m-db32f24c"));
        });
        rfb.addEventListener("securityfailure", (event: Event) => {
          connectedRef.current = false;
          if (handshakeTimer) window.clearTimeout(handshakeTimer);
          if (disposed) return;
          const failure = event as VNCSecurityEvent;
          setState("error");
          setError(failure.detail.reason || i18nT("console.m-c973495e"));
        });
        handshakeTimer = window.setTimeout(() => {
          if (disposed || connectedRef.current) return;
          vncHandshakeTimedOut = true;
          setState("error");
          setError(i18nT("console.m-5f283487", { p0: (VNC_HANDSHAKE_TIMEOUT_MS / 1_000) }));
          try {
            rfb?.disconnect();
          } catch {
            // noVNC may already have torn down the socket.
          }
        }, VNC_HANDSHAKE_TIMEOUT_MS);
        rfbRef.current = rfb;
      } catch (cause) {
        connectedRef.current = false;
        if (disposed) return;
        setState("error");
        setConnectionNote("");
        setError(cause instanceof ApiError ? cause.message : cause instanceof Error ? cause.message : i18nT("console.m-6003d370"));
      }
    }

    void connect();
    return () => {
      disposed = true;
      connectedRef.current = false;
      controller.abort();
      if (handshakeTimer) window.clearTimeout(handshakeTimer);
      try {
        rfb?.disconnect();
      } catch {
        // noVNC can throw when the socket never opened.
      }
      if (rfbRef.current === rfb) rfbRef.current = null;
      screenRef.current?.replaceChildren();
    };
  }, [attempt, enabled, uuid]);

  useEffect(() => {
    if (!rfbRef.current) return;
    rfbRef.current.scaleViewport = scaleMode === "fit";
    rfbRef.current.resizeSession = scaleMode === "remote";
    rfbRef.current.clipViewport = scaleMode !== "fit";
    rfbRef.current.dragViewport = scaleMode !== "fit";
  }, [scaleMode]);

  return { screenRef, state, error, connectionNote, reconnect, disconnect, typeText, copyToClipboard, screenTestId };
}
