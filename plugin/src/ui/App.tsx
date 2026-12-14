import React, { useEffect, useRef, useState } from "react";

type RequestType =
  | "get_document"
  | "get_selection"
  | "get_node"
  | "get_layout_tree"
  | "get_styles"
  | "get_metadata"
  | "get_design_context"
  | "get_variable_defs"
  | "get_screenshot"
  | "set_node_visibility"
  | "set_text_content"
  | "set_text_properties"
  | "set_node_properties"
  | "set_solid_fill"
  | "set_gradient_fill"
  | "set_effects"
  | "set_stroke_properties"
  | "set_auto_layout"
  | "create_frame"
  | "create_text"
  | "create_shape"
  | "create_image"
  | "duplicate_nodes"
  | "reparent_nodes"
  | "group_nodes"
  | "ungroup_node"
  | "set_selection"
  | "scroll_and_zoom_into_view"
  | "delete_nodes";

type ServerRequest = {
  type: RequestType;
  requestId: string;
  nodeIds?: string[];
  params?: Record<string, unknown>;
};

type PluginResponse = {
  type: RequestType;
  requestId: string;
  data?: unknown;
  error?: string;
};

type LastAction = {
  label: string;
  failed: boolean;
  at: number;
};

type PluginStatus = {
  fileName: string;
  fileKey: string;
  selectionCount: number;
};

// `||` (not `??`) so an empty build-time value falls back to the default.
// A custom endpoint must also be listed in manifest.json's
// networkAccess.allowedDomains or Figma will block the connection.
const WS_BASE_URL = import.meta.env.VITE_FIGMA_BRIDGE_WS || "ws://localhost:1994/ws";

const MAINTAINER_URL = "https://unslop.email";
const HELP_URL = "https://unslop.email/tools/figma-mcp-bridge";

// "get_screenshot" -> "Get screenshot"
const describeRequest = (type: string): string => {
  const words = type.replace(/_/g, " ");
  return words.charAt(0).toUpperCase() + words.slice(1);
};

const timeAgo = (at: number, now: number): string => {
  const seconds = Math.max(0, Math.round((now - at) / 1000));
  if (seconds < 10) return "just now";
  if (seconds < 60) return `${seconds}s ago`;
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `${minutes} min ago`;
  return `${Math.round(minutes / 60)} h ago`;
};

export default function App() {
  const [connected, setConnected] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [status, setStatus] = useState<PluginStatus>({
    fileName: "Unknown file",
    fileKey: "",
    selectionCount: 0,
  });
  const [lastAction, setLastAction] = useState<LastAction | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const socketRef = useRef<WebSocket | null>(null);
  const bodyRef = useRef<HTMLDivElement | null>(null);
  const reconnectTimer = useRef<number | null>(null);

  // Keeps "just now" / "2 min ago" current without a re-render per request.
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 15000);
    return () => window.clearInterval(timer);
  }, []);

  // One definition, rendered either in the collapsed bar or in the footer --
  // never both at once, since .body is hidden while collapsed.
  const statusBadge = (
    <span className={`status ${connected ? "connected" : "disconnected"}`}>
      <span className="dot" aria-hidden="true" />
      {connected ? "Connected" : "Not connected"}
    </span>
  );

  useEffect(() => {
    const handleMessage = (event: MessageEvent) => {
      const msg = event.data?.pluginMessage;
      if (!msg) return;

      if (msg.type === "plugin-status") {
        setStatus(msg.payload);
        return;
      }

      if (msg.type === "ui-collapse-state") {
        setCollapsed(msg.payload?.collapsed === true);
        return;
      }

      if (!("requestId" in msg)) {
        return;
      }

      if (typeof msg.type === "string") {
        setLastAction({
          label: describeRequest(msg.type),
          failed: typeof msg.error === "string",
          at: Date.now(),
        });
        setNow(Date.now());
      }

      if (!socketRef.current || socketRef.current.readyState !== WebSocket.OPEN) {
        return;
      }
      socketRef.current.send(JSON.stringify(msg));
    };

    window.addEventListener("message", handleMessage);
    // The main thread reads the persisted state asynchronously, so ask for it
    // on mount rather than relying on a broadcast we may have missed.
    parent.postMessage({ pluginMessage: { type: "request-ui-state" } }, "*");
    return () => {
      window.removeEventListener("message", handleMessage);
    };
  }, []);

  // Report the open view's real height so the window fits its content.
  useEffect(() => {
    const body = bodyRef.current;
    if (!body || collapsed) return;
    const report = () => {
      const height = Math.ceil(body.getBoundingClientRect().height);
      if (height > 0) parent.postMessage({ pluginMessage: { type: "ui-height", height } }, "*");
    };
    report();
    const observer = new ResizeObserver(report);
    observer.observe(body);
    return () => observer.disconnect();
  }, [collapsed]);

  const toggleCollapsed = () => {
    setCollapsed((previous) => {
      const next = !previous;
      parent.postMessage({ pluginMessage: { type: "set-ui-collapsed", collapsed: next } }, "*");
      return next;
    });
  };

  // Connect/reconnect WebSocket when fileKey changes
  useEffect(() => {
    if (!status.fileKey) return;

    let disposed = false;

    const connect = () => {
      if (disposed) return;

      if (socketRef.current) {
        const previousSocket = socketRef.current;
        previousSocket.onopen = null;
        previousSocket.onclose = null;
        previousSocket.onerror = null;
        previousSocket.onmessage = null;
        previousSocket.close();
      }

      const wsUrl = `${WS_BASE_URL}?fileKey=${encodeURIComponent(status.fileKey)}&fileName=${encodeURIComponent(status.fileName)}`;
      const ws = new WebSocket(wsUrl);
      socketRef.current = ws;

      ws.onopen = () => {
        setConnected(true);
        parent.postMessage({ pluginMessage: { type: "ui-ready" } }, "*");
      };

      ws.onclose = () => {
        if (disposed || socketRef.current !== ws) return;
        setConnected(false);
        if (reconnectTimer.current === null) {
          reconnectTimer.current = window.setTimeout(() => {
            reconnectTimer.current = null;
            connect();
          }, 1500);
        }
      };

      ws.onerror = () => {
        if (disposed || socketRef.current !== ws) return;
        setConnected(false);
      };

      ws.onmessage = (event) => {
        if (disposed || socketRef.current !== ws) return;
        const payload = JSON.parse(event.data) as ServerRequest;
        parent.postMessage({ pluginMessage: { type: "server-request", payload } }, "*");
      };
    };

    connect();

    return () => {
      disposed = true;
      if (reconnectTimer.current !== null) {
        window.clearTimeout(reconnectTimer.current);
        reconnectTimer.current = null;
      }
      if (socketRef.current) {
        const ws = socketRef.current;
        ws.onopen = null;
        ws.onclose = null;
        ws.onerror = null;
        ws.onmessage = null;
        ws.close();
        socketRef.current = null;
      }
    };
  }, [status.fileKey, status.fileName]);

  const selectionLabel =
    status.selectionCount === 1 ? "1 layer" : `${status.selectionCount} layers`;

  return (
    <div className={`container ${collapsed ? "collapsed" : ""}`}>
      {collapsed && (
        <div className="titlebar">
          {statusBadge}
          <span className="muted">
            {connected ? "Keep open while Claude works" : "Waiting for the MCP server"}
          </span>
        </div>
      )}

      <button
        type="button"
        className="collapse-toggle"
        onClick={toggleCollapsed}
        title={collapsed ? "Expand" : "Collapse"}
        aria-label={collapsed ? "Expand" : "Collapse"}
        aria-expanded={!collapsed}
      >
        <svg width="12" height="12" viewBox="0 0 10 10" aria-hidden="true">
          <path
            d="M1 3.5 L5 7 L9 3.5"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </button>

      <div className="body" ref={bodyRef}>
        <dl className="info">
          <dt>File</dt>
          <dd title={status.fileName}>{status.fileName}</dd>
          <dt>Selection</dt>
          <dd>{selectionLabel}</dd>
          <dt>Last action</dt>
          <dd className={lastAction?.failed ? "failed" : undefined}>
            {lastAction
              ? `${lastAction.label}${lastAction.failed ? " (failed)" : ""}, ${timeAgo(lastAction.at, now)}`
              : "None yet"}
          </dd>
        </dl>

        <p className="hint">
          {connected
            ? "Keep this open while Claude works. Collapse it if it’s in the way; closing it disconnects."
            : "Start your AI app with the MCP server configured. This window reconnects on its own."}
        </p>

        <div className="footer">
          {statusBadge}
          <span className="muted">
            Maintained by{" "}
            <a href={MAINTAINER_URL} target="_blank" rel="noopener noreferrer">
              unslop.email
            </a>{" "}
            ·{" "}
            <a href={HELP_URL} target="_blank" rel="noopener noreferrer">
              Help
            </a>
          </span>
        </div>
      </div>
    </div>
  );
}
