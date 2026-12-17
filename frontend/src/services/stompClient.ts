import { getAccessToken } from './apiClient';

type MessageHandler = (body: Record<string, unknown>) => void;

interface Subscription {
  id: string;
  destination: string;
  handler: MessageHandler;
}

/**
 * Lightweight STOMP 1.2 client over native WebSocket.
 * Connects to Spring Boot /ws with JWT Authorization header and auto-reconnects cleanly.
 */
export class EduFlowStompClient {
  private ws: WebSocket | null = null;
  private connected = false;
  private closedManually = false;
  private reconnectTimer: number | null = null;
  private subCounter = 0;
  private subscriptions = new Map<string, Subscription>();
  private onConnectionChange?: (connected: boolean) => void;

  constructor(onConnectionChange?: (connected: boolean) => void) {
    this.onConnectionChange = onConnectionChange;
  }

  connect(): void {
    if (typeof window === 'undefined' || typeof WebSocket === 'undefined') return;
    this.closedManually = false;
    this.openSocket();
  }

  subscribe(destination: string, handler: MessageHandler): () => void {
    const id = `sub-${++this.subCounter}`;
    const sub: Subscription = { id, destination, handler };
    this.subscriptions.set(id, sub);

    if (this.connected && this.ws?.readyState === WebSocket.OPEN) {
      this.sendFrame('SUBSCRIBE', { id, destination });
    }

    return () => {
      this.subscriptions.delete(id);
      if (this.connected && this.ws?.readyState === WebSocket.OPEN) {
        this.sendFrame('UNSUBSCRIBE', { id });
      }
    };
  }

  disconnect(): void {
    this.closedManually = true;
    if (this.reconnectTimer !== null) {
      window.clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    if (this.ws) {
      try {
        if (this.connected && this.ws.readyState === WebSocket.OPEN) {
          this.sendFrame('DISCONNECT', {});
        }
        this.ws.close();
      } catch {
        // ignore close errors
      }
      this.ws = null;
    }
    this.connected = false;
    this.onConnectionChange?.(false);
  }

  private openSocket(): void {
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const url = `${protocol}//${window.location.host}/ws`;

    try {
      const ws = new WebSocket(url);
      this.ws = ws;

      ws.onopen = () => {
        const token = getAccessToken();
        const headers: Record<string, string> = {
          'accept-version': '1.2,1.1',
          'heart-beat': '0,0',
        };
        if (token) {
          headers.Authorization = `Bearer ${token}`;
        }
        this.sendFrame('CONNECT', headers);
      };

      ws.onmessage = (event) => {
        if (typeof event.data !== 'string') return;
        this.handleRawFrames(event.data);
      };

      ws.onclose = () => {
        this.connected = false;
        this.onConnectionChange?.(false);
        if (!this.closedManually) {
          this.scheduleReconnect();
        }
      };

      ws.onerror = () => {
        // onclose handles reconnect
      };
    } catch {
      this.scheduleReconnect();
    }
  }

  private scheduleReconnect(): void {
    if (this.reconnectTimer !== null || this.closedManually) return;
    this.reconnectTimer = window.setTimeout(() => {
      this.reconnectTimer = null;
      if (!this.closedManually) {
        this.openSocket();
      }
    }, 3000);
  }

  private sendFrame(command: string, headers: Record<string, string>, body = ''): void {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return;
    const headerLines = Object.entries(headers)
      .map(([k, v]) => `${k}:${v}`)
      .join('\n');
    const frame = `${command}\n${headerLines}\n\n${body}\0`;
    this.ws.send(frame);
  }

  private handleRawFrames(raw: string): void {
    const chunks = raw.split('\0');
    for (const chunk of chunks) {
      const trimmed = chunk.replace(/^\r?\n+/, '');
      if (!trimmed) continue;

      const sepIdx = trimmed.indexOf('\n\n');
      const headerPart = sepIdx >= 0 ? trimmed.slice(0, sepIdx) : trimmed;
      const bodyPart = sepIdx >= 0 ? trimmed.slice(sepIdx + 2) : '';

      const lines = headerPart.split(/\r?\n/);
      const command = lines[0]?.trim();
      const headers: Record<string, string> = {};
      for (let i = 1; i < lines.length; i++) {
        const colonIdx = lines[i].indexOf(':');
        if (colonIdx > 0) {
          headers[lines[i].slice(0, colonIdx).trim()] = lines[i].slice(colonIdx + 1).trim();
        }
      }

      if (command === 'CONNECTED') {
        this.connected = true;
        this.onConnectionChange?.(true);
        for (const sub of this.subscriptions.values()) {
          this.sendFrame('SUBSCRIBE', { id: sub.id, destination: sub.destination });
        }
      } else if (command === 'MESSAGE') {
        const subId = headers.subscription;
        const sub = subId ? this.subscriptions.get(subId) : undefined;
        if (sub && bodyPart) {
          try {
            const parsed = JSON.parse(bodyPart) as Record<string, unknown>;
            sub.handler(parsed);
          } catch {
            // ignore non-JSON frames
          }
        }
      }
    }
  }
}
