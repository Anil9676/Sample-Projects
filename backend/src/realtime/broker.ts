import type { Response } from 'express';

export interface SseClient {
  id: string;
  res: Response;
  channel: 'catalog' | 'user' | 'admin';
  areaId?: number;
  userId?: number;
}

export class RealtimeBroker {
  private clients = new Map<string, SseClient>();
  private heartbeatTimer: ReturnType<typeof setInterval> | null = null;
  private nextClientId = 1;

  constructor() {
    this.heartbeatTimer = setInterval(() => {
      for (const client of this.clients.values()) {
        try {
          client.res.write(`: heartbeat ${Date.now()}\n\n`);
        } catch {
          this.clients.delete(client.id);
        }
      }
    }, 20000);
    // Do not prevent Node process exit in tests/CLI
    this.heartbeatTimer.unref?.();
  }

  subscribe(
    res: Response,
    options: { channel: 'catalog' | 'user' | 'admin'; areaId?: number; userId?: number }
  ): () => void {
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');
    res.flushHeaders?.();

    const id = `sse-${this.nextClientId++}`;
    this.clients.set(id, {
      id,
      res,
      channel: options.channel,
      areaId: options.areaId,
      userId: options.userId,
    });

    this.writeEvent(res, 'connected', {
      clientId: id,
      channel: options.channel,
      timestamp: new Date().toISOString(),
    });

    return () => {
      this.clients.delete(id);
    };
  }

  private writeEvent(res: Response, event: string, data: unknown): void {
    res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
  }

  broadcastCatalog(areaId: number | null, event: string, payload: unknown): void {
    for (const client of this.clients.values()) {
      if (client.channel === 'catalog') {
        if (!areaId || !client.areaId || client.areaId === areaId) {
          try {
            this.writeEvent(client.res, event, payload);
          } catch {
            this.clients.delete(client.id);
          }
        }
      }
    }
  }

  emitOrderUpdate(userId: number, event: string, orderDto: unknown): void {
    for (const client of this.clients.values()) {
      if (
        (client.channel === 'user' && client.userId === userId) ||
        client.channel === 'admin'
      ) {
        try {
          this.writeEvent(client.res, event, { order: orderDto });
        } catch {
          this.clients.delete(client.id);
        }
      }
    }
  }

  emitAdminEvent(event: string, payload: unknown): void {
    for (const client of this.clients.values()) {
      if (client.channel === 'admin') {
        try {
          this.writeEvent(client.res, event, payload);
        } catch {
          this.clients.delete(client.id);
        }
      }
    }
  }

  getStats(): { total: number; catalog: number; users: number; admins: number } {
    let catalog = 0;
    let users = 0;
    let admins = 0;
    for (const c of this.clients.values()) {
      if (c.channel === 'catalog') catalog++;
      else if (c.channel === 'user') users++;
      else if (c.channel === 'admin') admins++;
    }
    return { total: this.clients.size, catalog, users, admins };
  }

  closeAll(): void {
    if (this.heartbeatTimer) {
      clearInterval(this.heartbeatTimer);
      this.heartbeatTimer = null;
    }
    for (const client of this.clients.values()) {
      try {
        client.res.end();
      } catch {
        // Ignore already-closed streams
      }
    }
    this.clients.clear();
  }
}
