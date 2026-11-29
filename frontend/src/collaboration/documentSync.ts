import * as Y from "yjs";

const REMOTE_UPDATE_ORIGIN = {};

type ServerMessage =
  | { type: "sync"; updates: Array<{ sequence: number; update: string }> }
  | { type: "bootstrap"; title: string; content: string }
  | { type: "waiting" }
  | { type: "update"; sequence: number; update: string; ready: boolean }
  | { type: "snapshotSaved"; sequence: number }
  | { type: "error"; message: string };

type SyncCallbacks = {
  onBootstrap: (title: string, content: string) => void;
  onReady: () => void;
  onStatus: (status: string) => void;
};

function encodeUpdate(update: Uint8Array) {
  let binary = "";
  const chunkSize = 0x8000;
  for (let offset = 0; offset < update.length; offset += chunkSize) {
    binary += String.fromCharCode(...update.subarray(offset, offset + chunkSize));
  }
  return btoa(binary);
}

function decodeUpdate(encoded: string) {
  const binary = atob(encoded);
  return Uint8Array.from(binary, (character) => character.charCodeAt(0));
}

export function connectDocumentSync(
  ydoc: Y.Doc,
  documentId: number,
  token: string,
  callbacks: SyncCallbacks
) {
  let socket: WebSocket | null = null;
  let reconnectTimer: number | null = null;
  let updateTimer: number | null = null;
  let ready = false;
  let closed = false;
  let lastSequence = 0;
  let updatesSinceSnapshot = 0;
  const pendingUpdates: Uint8Array[] = [];

  const sendPending = () => {
    if (!ready || socket?.readyState !== WebSocket.OPEN || pendingUpdates.length === 0) return;
    const update = Y.mergeUpdates(pendingUpdates);
    pendingUpdates.length = 0;
    socket.send(JSON.stringify({ type: "update", update: encodeUpdate(update) }));
  };

  const handleLocalUpdate = (update: Uint8Array, origin: unknown) => {
    if (origin === REMOTE_UPDATE_ORIGIN) return;
    pendingUpdates.push(update);
    window.clearTimeout(updateTimer ?? undefined);
    updateTimer = window.setTimeout(sendPending, 40);
  };

  const setReady = () => {
    ready = true;
    callbacks.onReady();
    sendPending();
  };

  const maybeCompact = () => {
    if (
      !ready
      || socket?.readyState !== WebSocket.OPEN
      || lastSequence < 1
      || updatesSinceSnapshot < 100
    ) return;
    updatesSinceSnapshot = 0;
    socket.send(JSON.stringify({
      type: "snapshot",
      throughSequence: lastSequence,
      update: encodeUpdate(Y.encodeStateAsUpdate(ydoc)),
    }));
  };

  const connect = () => {
    if (closed) return;
    callbacks.onStatus("Connecting…");
    const scheme = window.location.protocol === "https:" ? "wss:" : "ws:";
    socket = new WebSocket(`${scheme}//${window.location.host}/ws/documents`);

    socket.onopen = () => {
      socket?.send(JSON.stringify({ type: "join", documentId, token }));
    };

    socket.onmessage = (event: MessageEvent<string>) => {
      let message: ServerMessage;
      try {
        message = JSON.parse(event.data) as ServerMessage;
      } catch {
        callbacks.onStatus("Could not read collaboration update");
        socket?.close();
        return;
      }

      switch (message.type) {
        case "sync":
          message.updates.forEach(({ sequence, update }) => {
            Y.applyUpdate(ydoc, decodeUpdate(update), REMOTE_UPDATE_ORIGIN);
            lastSequence = Math.max(lastSequence, sequence);
          });
          setReady();
          break;
        case "bootstrap":
          callbacks.onBootstrap(message.title, message.content);
          setReady();
          break;
        case "waiting":
          ready = false;
          callbacks.onStatus("Syncing shared document…");
          break;
        case "update":
          Y.applyUpdate(ydoc, decodeUpdate(message.update), REMOTE_UPDATE_ORIGIN);
          lastSequence = Math.max(lastSequence, message.sequence);
          updatesSinceSnapshot += 1;
          if (message.ready) setReady();
          maybeCompact();
          break;
        case "snapshotSaved":
          lastSequence = Math.max(lastSequence, message.sequence);
          break;
        case "error":
          callbacks.onStatus(message.message);
          socket?.close();
          break;
      }
    };

    socket.onerror = () => callbacks.onStatus("Connection problem · retrying");
    socket.onclose = () => {
      ready = false;
      if (!closed) {
        callbacks.onStatus("Offline · reconnecting");
        reconnectTimer = window.setTimeout(connect, 1500);
      }
    };
  };

  ydoc.on("update", handleLocalUpdate);
  connect();

  return () => {
    closed = true;
    window.clearTimeout(reconnectTimer ?? undefined);
    window.clearTimeout(updateTimer ?? undefined);
    ydoc.off("update", handleLocalUpdate);
    socket?.close();
  };
}
